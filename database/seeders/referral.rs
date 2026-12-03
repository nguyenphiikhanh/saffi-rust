use laravel::db::{self, col, seeder, values};
use laravel::model::{create, update};
use laravel::time::{Dates, ToSpan};

use crate::http::handlers::{auth::unique_referral_code, order_sync::credit_completed};
use crate::models::User;

const FIXTURE_DOMAIN: &str = "@saffi-referral.test";
const FIXTURE_PREFIX: &str = "saffi-ref-";

#[seeder]
pub async fn referral() -> laravel::Result<()> {
    seed(None, 10, false).await?;
    Ok(())
}

pub async fn seed(code: Option<&str>, count: u32, append: bool) -> laravel::Result<usize> {
    ensure_testing_database()?;
    if count == 0 {
        return Err(laravel::abort_with(422, "--count phải lớn hơn 0."));
    }

    db::transaction_with_attempts(3, async |_| {
        let mut referrer = lock_seed_operations().await?
            .ok_or_else(|| laravel::abort_with(404, "Cần có tài khoản giới thiệu trước khi seeding."))?;
        if let Some(code) = code {
            referrer = User::query()
                .filter(User::referral_code.eq(code) & !fixture_user())
                .lock_for_update()
                .first()
                .await?
                .ok_or_else(|| laravel::abort_with(404, "Không tìm thấy mã giới thiệu."))?;
        }
        if referrer.referral_code.is_empty() {
            let referral_code = unique_referral_code().await?;
            update!(referrer { referral_code }).await?;
        }
        if !append {
            rollback_fixtures().await?;
        }
        db::table("wallets")
            .upsert(
                [values! {user_id: referrer.id, available_balance: 0, pending_balance: 0, total_paid: 0,
                    created_at: laravel::now(), updated_at: laravel::now()}],
                ["user_id"], ["user_id"],
            )
            .await?;

        let now = laravel::now();
        for index in 1..=count {
            let days = if index % 3 == 0 { 380 } else { 3 + (index % 297) as i32 };
            let referred_at = now.minus(days.days()).timestamp();
            let email = format!("{FIXTURE_PREFIX}{index}-{}{FIXTURE_DOMAIN}", laravel::str::random(12).to_ascii_lowercase());
            let user = create!(User {
                name: format!("Bạn Giới Thiệu {index}"),
                email,
                email_order_notifications: false,
                email_verified_at: now.timestamp(),
                password: "password",
                rank: "silver",
                referral_code: unique_referral_code().await?,
                referred_by: Some(referrer.referral_code.as_str()),
                referred_at: Some(referred_at),
                created_at: referred_at,
                updated_at: referred_at,
            }).await?;
            if index % 4 == 0 {
                continue;
            }

            let sub_id = format!("REFSEED-{}", user.id);
            let link = "https://saffi-referral.test/san-pham";
            db::table("link_generations")
                .insert(values! { user_id: user.id, origin_link: link, affiliate_link: link, sub_id: &sub_id,
                    "type": 1, created_at: referred_at, updated_at: referred_at })
                .await?;
            let order_count = if index % 2 == 0 { 2 } else { 1 };
            for number in 1..=order_count {
                let order_id = format!("{sub_id}-{number}");
                let order_time = now.minus((days - number).days()).timestamp();
                let commission = 50_000 + (i64::from(index) * 12_007 + i64::from(number) * 7_003) % 200_001;
                db::table("orders")
                    .insert(values! { order_id: &order_id, sub_id: &sub_id, order_status: "Completed",
                        order_time: order_time, complete_time: order_time, user_commission: commission,
                        product_name: format!("Sản phẩm test #{number} cho bạn {index}"),
                        quantity: 1, user_rank: &user.rank, is_paid: true, created_at: order_time, updated_at: order_time })
                    .await?;
                credit_completed(&user, &order_id, Some(order_time), commission, &format!(" [{order_id}]")).await?;
            }
        }
        Ok(count as usize)
    }).await
}

pub async fn rollback() -> laravel::Result<usize> {
    ensure_testing_database()?;
    db::transaction_with_attempts(3, async |_| {
        lock_seed_operations().await?;
        rollback_fixtures().await
    })
    .await
}

fn ensure_testing_database() -> laravel::Result<()> {
    if laravel::config()
        .section::<laravel::config::app::App>()
        .env
        .is_production()
    {
        return Err(laravel::abort_with(
            403,
            "Seeder referral chỉ chạy ngoài môi trường production.",
        ));
    }
    Ok(())
}

fn fixture_user() -> db::Condition {
    User::email.starts_with(FIXTURE_PREFIX) & User::email.ends_with(FIXTURE_DOMAIN)
}

// All seed and rollback calls lock the first non-fixture user before modifying the fixture set.
async fn lock_seed_operations() -> laravel::Result<Option<User>> {
    User::query()
        .filter(!fixture_user())
        .order_by(User::id.asc())
        .lock_for_update()
        .first()
        .await
}

#[derive(db::FromRow)]
struct WalletCredit {
    id: i64,
    wallet_id: i64,
    amount: i64,
}

#[derive(db::FromRow)]
struct PointCredit {
    id: i64,
    user_id: i64,
    points: i64,
}

async fn rollback_fixtures() -> laravel::Result<usize> {
    let users = User::query().filter(fixture_user()).get().await?;
    for user in &users {
        let sub_id = format!("REFSEED-{}", user.id);
        let orders =
            db::table("orders").filter(col("sub_id").eq(&sub_id) & col("order_id").starts_with(format!("{sub_id}-")));
        for order_id in orders.clone().pluck::<String>("order_id").await? {
            reverse_rewards(&order_id).await?;
        }
        orders.delete().await?;
        db::table("link_generations")
            .filter(col("user_id").eq(user.id) & col("sub_id").eq(&sub_id))
            .delete()
            .await?;

        let wallet = db::table("wallets").filter(col("user_id").eq(user.id));
        if let Some(id) = wallet.clone().value::<i64>("id").await? {
            db::table("wallet_transactions")
                .filter(col("wallet_id").eq(id))
                .delete()
                .await?;
            wallet.delete().await?;
        }
        User::query().filter(User::id.eq(user.id)).delete().await?;
    }
    Ok(users.len())
}

async fn reverse_rewards(order_id: &str) -> laravel::Result<()> {
    let wallet_credits = db::table("wallet_transactions")
        .filter(col("reference_id").eq(order_id) & col("type").eq("referral_commission"))
        .select(("id", "wallet_id", "amount"))
        .lock_for_update()
        .get::<WalletCredit>()
        .await?;
    for credit in wallet_credits {
        db::table("wallets")
            .filter(col("id").eq(credit.wallet_id))
            .decrement("available_balance", credit.amount)
            .await?;
        db::table("wallet_transactions")
            .filter(col("id").eq(credit.id))
            .delete()
            .await?;
    }

    let point_credits = db::table("spoint_transactions")
        .filter(col("type").eq("referral_first_order") & col("description").ends_with(format!(" [{order_id}]")))
        .select(("id", "user_id", "points"))
        .lock_for_update()
        .get::<PointCredit>()
        .await?;
    for credit in point_credits {
        let user = db::table("users")
            .filter(col("id").eq(credit.user_id))
            .lock_for_update();
        for column in ["spoint_balance", "spoint_total"] {
            if let Some(balance) = user.clone().value::<i64>(column).await? {
                user.decrement(column, balance.min(credit.points)).await?;
            }
        }
        db::table("spoint_transactions")
            .filter(col("id").eq(credit.id))
            .delete()
            .await?;
    }
    Ok(())
}

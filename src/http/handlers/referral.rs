use laravel::auth::Auth;
use laravel::db::{self, col};
use laravel::inertia::{self, props};
use laravel::model::update;
use laravel::pagination::Paginator;
use laravel::prelude::*;
use laravel::time::{Dates, Timestamp};
use serde_json::{Value, json};

use crate::config::services::AppTimezone;
use crate::models::{User, Wallet};

const VALID_DAYS: i32 = 365;
const COMMISSION_RATE: i32 = 5;

#[laravel::query]
pub struct ReferralList {
    limit: Option<u64>,
}

#[derive(db::FromRow)]
struct ReferredUser {
    id: i64,
    name: String,
    email: Option<String>,
    image: Option<String>,
    referred_at: Option<Timestamp>,
    created_at: Timestamp,
    completed_orders_count: Option<i64>,
}

pub async fn summary(user: Authenticated<User>) -> laravel::Result<Json<Value>> {
    Ok(success(summary_data(&user).await?))
}

async fn summary_data(user: &User) -> laravel::Result<Value> {
    let code = referral_code(user).await?;
    let referrals = User::query().filter(User::referred_by.eq(code.as_str()));
    let total_referred = referrals.count().await?;
    let cutoff = local_now()?.minus(VALID_DAYS.days()).timestamp();
    let active_referred = User::query()
        .filter(
            User::referred_by.eq(code.as_str())
                & (User::referred_at.ge(cutoff) | (User::referred_at.is_null() & User::created_at.ge(cutoff))),
        )
        .count()
        .await?;
    let total_commission: i64 = match Wallet::first_where(Wallet::user_id.eq(user.id)).await? {
        Some(wallet) => db::table("wallet_transactions")
            .filter(
                col("wallet_id").eq(wallet.id) & col("type").eq("referral_commission") & col("status").eq("success"),
            )
            .sum("amount")
            .await?
            .unwrap_or_default(),
        None => 0,
    };

    Ok(json!({
        "referral_code": code,
        "total_referred": total_referred,
        "active_referred": active_referred,
        "total_commission": total_commission,
        "commission_rate": COMMISSION_RATE,
        "valid_days": VALID_DAYS,
    }))
}

pub async fn index(user: Authenticated<User>, Query(query): Query<ReferralList>) -> laravel::Result<Response> {
    let limit = query.limit.unwrap_or(10);
    if ![10, 20, 50, 100].contains(&limit) {
        return Ok((
            StatusCode::UNPROCESSABLE_ENTITY,
            Json(json!({
                "success": false,
                "message": "The allowed limit values are [10, 20, 50, 100]."
            })),
        )
            .into_response());
    }

    Ok(success(json!(referral_page(&user, limit).await?)).into_response())
}

pub async fn show(auth: Auth<User>, request: Request) -> laravel::Result<Response> {
    let Some(user) = auth.user().await? else {
        return Ok(Redirect::to("/dang-nhap").into_response());
    };
    let summary = summary_data(&user).await?;
    let referrals = referral_page(&user, 10).await?;
    let referral_link = format!(
        "{}/r/{}",
        request.origin(),
        summary["referral_code"].as_str().unwrap_or_default()
    );
    Ok(inertia::render(
        "Referral",
        props! {summary => summary, referrals => referrals, referralLink => referral_link},
    )
    .into_response())
}

pub async fn redirect_link(auth: Auth<User>, request: Request) -> laravel::Result<Redirect> {
    if auth.user().await?.is_some() {
        return Ok(Redirect::to("/"));
    }
    Ok(login_with_code(request.route("code")))
}

pub(super) fn login_with_code(code: Option<&str>) -> Redirect {
    match code
        .map(str::trim)
        .filter(|code| !code.is_empty() && code.bytes().all(|byte| byte.is_ascii_alphanumeric()))
    {
        Some(code) => Redirect::to("/dang-nhap").with_query([("ref", code)]),
        None => Redirect::to("/dang-nhap"),
    }
}

async fn referral_page(user: &User, limit: u64) -> laravel::Result<Paginator<Value>> {
    let now = local_now()?;
    let timezone = now.time_zone().clone();
    let page = db::table("users")
        .select((
            "id",
            "name",
            "email",
            "image",
            "referred_at",
            "created_at",
            "completed_orders_count",
        ))
        .filter(col("referred_by").eq(user.referral_code.as_str()))
        .order_by(col("created_at").desc())
        .order_by(col("id").desc())
        .paginate::<ReferredUser>(limit)
        .await?
        .map(|row| {
            let registered = row
                .referred_at
                .unwrap_or(row.created_at)
                .to_zoned_datetime(timezone.clone());
            let expires = registered.plus(VALID_DAYS.days());
            let seconds = expires.timestamp().as_second() - now.timestamp().as_second();
            json!({
                "id": row.id,
                "name": row.name,
                "email": row.email,
                "image": row.image,
                "registered_at": registered.format("%Y-%m-%d %H:%M:%S"),
                "expires_at": expires.format("%Y-%m-%d %H:%M:%S"),
                "is_active": now <= expires,
                "days_remaining": (seconds.max(0) + 86_399) / 86_400,
                "completed_orders_count": row.completed_orders_count.unwrap_or(0),
            })
        });

    Ok(page)
}

fn local_now() -> laravel::Result<laravel::time::ZonedDateTime> {
    let config = laravel::config();
    let settings = config.section::<AppTimezone>();
    laravel::now()
        .in_tz(&settings.timezone)
        .map_err(|_| laravel::abort(500))
}

async fn referral_code(user: &User) -> laravel::Result<String> {
    if !user.referral_code.is_empty() {
        return Ok(user.referral_code.clone());
    }
    db::transaction(async |_| {
        let mut user = User::query()
            .filter(User::id.eq(user.id))
            .lock_for_update()
            .first()
            .await?
            .ok_or_else(|| laravel::abort(404))?;
        if user.referral_code.is_empty() {
            let referral_code = super::auth::unique_referral_code().await?;
            update!(user { referral_code }).await?;
        }
        Ok(user.referral_code)
    })
    .await
}

fn success(data: Value) -> Json<Value> {
    Json(json!({"success": true, "data": data, "message": "The request has succeeded."}))
}

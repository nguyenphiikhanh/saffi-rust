use laravel::db::{self, col, values};
use laravel::model::{create, update};
use laravel::prelude::*;
use laravel::time::Timestamp;
use laravel::validation::ValidRequest;
use serde::Serialize;
use serde_json::json;

use crate::models::{User, Wallet, WalletTransaction};

#[laravel::input]
#[validate(authenticated)]
pub struct ExchangeInput {
    points: i32,
}

#[derive(db::FromRow, Serialize)]
struct ExchangeTransaction {
    id: i64,
    user_id: i64,
    r#type: String,
    points: i32,
    amount_vnd: i64,
    description: String,
    created_at: Option<Timestamp>,
    updated_at: Option<Timestamp>,
}

pub async fn store(user: Authenticated<User>, form: ValidRequest<ExchangeInput>) -> laravel::Result<Response> {
    let settings = super::checkin_config::load().await?;
    if !settings.enabled {
        return Ok(rejected("Chức năng quy đổi S-Point hiện đang tạm khóa."));
    }
    let points = i64::from(form.points);
    let minimum = settings.exchange_options[0].points;
    if points < minimum {
        return Ok(rejected(&format!("Số S-Point quy đổi tối thiểu là {minimum} S-Point.")));
    }
    let tier = settings
        .exchange_options
        .iter()
        .find(|option| option.points == points)
        .or_else(|| {
            settings
                .exchange_options
                .iter()
                .rev()
                .find(|option| option.points <= points)
        })
        .ok_or_else(|| laravel::abort(422))?;
    let divisor = i128::from(tier.points);
    let amount = i64::try_from((i128::from(points) * i128::from(tier.amount_vnd) + divisor / 2) / divisor)
        .map_err(|_| laravel::abort(422))?;
    let formatted = format_amount(amount);

    db::transaction(async |_| {
        let users = db::table("users").filter(col("id").eq(user.id));
        let balance: Option<i64> = users.clone().lock_for_update().value("spoint_balance").await?;
        let balance = balance.ok_or_else(|| laravel::abort(404))?;
        if balance < points {
            return Ok(rejected("Số dư S-Point của bạn không đủ để thực hiện quy đổi này."));
        }

        db::table("wallets")
            .upsert(
                [values! {
                    user_id: user.id, available_balance: 0, pending_balance: 0, total_paid: 0,
                    created_at: laravel::now(), updated_at: laravel::now(),
                }],
                ["user_id"],
                ["user_id"],
            )
            .await?;
        let mut wallet = Wallet::query()
            .filter(Wallet::user_id.eq(user.id))
            .lock_for_update()
            .first()
            .await?
            .ok_or_else(|| laravel::abort(500))?;
        let available_balance = wallet
            .available_balance
            .checked_add(amount)
            .ok_or_else(|| laravel::abort(500))?;
        let spoint_balance = balance - points;
        users
            .update(values! { spoint_balance: spoint_balance, updated_at: laravel::now() })
            .await?;
        update!(wallet { available_balance }).await?;
        create!(WalletTransaction {
            wallet_id: wallet.id,
            amount,
            r#type: "point",
            status: "success",
            description: Some(format!("Quy đổi {points} S-Point sang {formatted} VNĐ vào ví")),
        })
        .await?;
        let id: i64 = db::table("spoint_transactions")
            .insert_get_id(
                values! {
                    user_id: user.id, "type": "exchange", points: -form.points, amount_vnd: amount,
                    description: format!("Đổi {points} S-Point nhận {formatted} VNĐ"),
                    created_at: laravel::now(), updated_at: laravel::now(),
                },
                "id",
            )
            .await?;
        let transaction: ExchangeTransaction = db::table("spoint_transactions")
            .filter(col("id").eq(id))
            .first()
            .await?
            .ok_or_else(|| laravel::abort(500))?;

        Ok(Json(json!({
            "success": true,
            "message": format!("Đã quy đổi thành công {points} S-Point thành {formatted} VNĐ vào Ví!"),
            "data": {
                "spoint_balance": spoint_balance, "available_balance": available_balance,
                "amount_vnd": amount, "transaction": transaction,
            }
        }))
        .into_response())
    })
    .await
}

fn rejected(message: &str) -> Response {
    (
        StatusCode::UNPROCESSABLE_ENTITY,
        Json(json!({"success": false, "message": message})),
    )
        .into_response()
}

fn format_amount(amount: i64) -> String {
    let digits = amount.to_string();
    let mut result = String::new();
    for (index, digit) in digits.chars().enumerate() {
        if index > 0 && (digits.len() - index).is_multiple_of(3) {
            result.push(',');
        }
        result.push(digit);
    }
    result
}

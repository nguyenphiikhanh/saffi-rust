use laravel::db::{self, col};
use laravel::prelude::*;
use laravel::time::{Dates, civil::Date};
use serde::Serialize;
use serde_json::{Value, json};

use crate::config::services::AppTimezone;

#[laravel::query]
pub struct LeaderboardQuery {
    month: Option<String>,
}

#[derive(db::FromRow, Serialize)]
#[serde(rename_all = "camelCase")]
struct LeaderboardEntry {
    user_id: i64,
    name: String,
    image: Option<String>,
    #[serde(serialize_with = "serialize_commission")]
    total_commission: i64,
    total_orders: i64,
}

pub async fn index(Query(query): Query<LeaderboardQuery>) -> laravel::Result<Json<Value>> {
    Ok(Json(json!({
        "success": true,
        "data": data(query.month.as_deref()).await?,
        "message": "The request has succeeded."
    })))
}

pub(super) async fn data(month: Option<&str>) -> laravel::Result<Value> {
    let config = laravel::config();
    let timezone = &config.section::<AppTimezone>().timezone;
    let now = laravel::now().in_tz(timezone).map_err(|_| laravel::abort(500))?;
    let first_day = match month.filter(|month| !month.is_empty()) {
        Some(month) => Date::strptime("%Y-%m-%d", format!("{month}-01"))
            .map_err(|_| laravel::abort_with(422, "The month must use the YYYY-MM format."))?,
        None => now.date().first_of_month(),
    };
    let start = first_day.in_tz(timezone).map_err(|_| laravel::abort(422))?;
    let end = start.checked_add(1.month()).map_err(|_| laravel::abort(422))?;

    let amount = col("wallet_transactions.amount").sum();
    let rankings = db::table("wallet_transactions")
        .select((
            col("wallets.user_id").alias("user_id"),
            "users.name",
            "users.image",
            amount.clone().alias("total_commission"),
            col("wallet_transactions.id").count().alias("total_orders"),
        ))
        .join("wallets", col("wallet_transactions.wallet_id").eq(col("wallets.id")))
        .join("users", col("wallets.user_id").eq(col("users.id")))
        .filter(col("wallet_transactions.type").eq("commission") & col("wallet_transactions.status").eq("success"))
        .group_by(["wallets.user_id", "users.name", "users.image"])
        .order_by(amount.desc())
        .order_by(col("wallets.user_id").asc())
        .limit(10);

    let all_time: Vec<LeaderboardEntry> = rankings.get().await?;
    let monthly: Vec<LeaderboardEntry> = rankings
        .filter(
            col("wallet_transactions.created_at").ge(start.timestamp())
                & col("wallet_transactions.created_at").lt(end.timestamp()),
        )
        .get()
        .await?;

    Ok(json!({
        "allTime": all_time,
        "monthly": monthly,
        "targetMonth": start.format("%Y-%m"),
    }))
}

fn serialize_commission<S: serde::Serializer>(amount: &i64, serializer: S) -> Result<S::Ok, S::Error> {
    serializer.collect_str(amount)
}

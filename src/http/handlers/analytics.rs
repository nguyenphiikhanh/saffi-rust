use laravel::db::{self, Builder, col, values};
use laravel::prelude::*;
use laravel::time::{Timestamp, ToSpan, civil::Date};
use serde_json::{Value, json};

use super::{commission_config, system_config};
use crate::{config::services::AppTimezone, models::User};

#[laravel::query]
pub struct AnalyticsQuery {
    key: String,
    month: Option<String>,
}

type Period = Option<(Timestamp, Timestamp)>;

pub async fn index(admin: Authenticated<User>, Query(query): Query<AnalyticsQuery>) -> laravel::Result<Json<Value>> {
    system_config::ensure_admin(&admin)?;
    if query.key.trim().is_empty() {
        return Err(laravel::abort_with(422, "The key field is required."));
    }
    let period = query
        .month
        .as_deref()
        .filter(|month| !month.is_empty())
        .map(month_bounds)
        .transpose()?;
    if period.is_some() && query.key == "stat-analytic" {
        return Ok(response(Value::Null));
    }
    let mut data = if period.is_none() {
        snapshot(&query.key).await?
    } else {
        None
    };
    if data.is_none() {
        data = Some(calculate(&query.key, period).await?);
    }
    let mut data = data.unwrap_or(Value::Null);
    if query.key == "commission-analytic" && period.is_none() && data.is_object() {
        let total = amount(&data["total_commission"]);
        let user = amount(&data["total_user_commission"]);
        let (fee, profit) = deductions(total, user).await?;
        data["total_fee"] = json!(fee);
        data["total_profit"] = json!(profit);
    }
    Ok(response(data))
}

pub async fn stat() -> laravel::Result<Json<Value>> {
    let data = match snapshot("stat-analytic").await? {
        Some(data) => data,
        None => calculate("stat-analytic", None).await?,
    };
    Ok(response(data))
}

pub(crate) async fn collect() -> laravel::Result<()> {
    let collected = laravel::cache::lock("saffi:analytics:collect", 30.minutes())?
        .get(async || {
            db::transaction(async |_| {
                let now = laravel::now().timestamp();
                for key in [
                    "user-analytic",
                    "commission-analytic",
                    "order-analytic",
                    "wallet-analytic",
                    "affiliate-analytic",
                    "stat-analytic",
                ] {
                    let value = calculate(key, None).await?.to_string();
                    db::table("analytics")
                        .update_or_insert(values! { key: key }, values! { value: value, updated_at: now })
                        .await?;
                }
                Ok(())
            })
            .await
        })
        .await?;
    collected.ok_or_else(|| laravel::abort_with(409, "Đang chạy một lượt thu thập thống kê."))
}

async fn snapshot(key: &str) -> laravel::Result<Option<Value>> {
    let stored: Option<String> = db::table("analytics").filter(col("key").eq(key)).value("value").await?;
    Ok(stored.and_then(|text| serde_json::from_str(&text).ok()))
}

fn month_bounds(month: &str) -> laravel::Result<(Timestamp, Timestamp)> {
    let config = laravel::config();
    let tz = &config.section::<AppTimezone>().timezone;
    let bounds = || {
        let day = Date::strptime("%Y-%m-%d", format!("{month}-01")).ok()?;
        let start = day.in_tz(tz).ok()?;
        let end = start.checked_add(1.month()).ok()?;
        Some((start.timestamp(), end.timestamp()))
    };
    bounds().ok_or_else(|| laravel::abort_with(422, "The month must use the YYYY-MM format."))
}

fn within(query: Builder, field: &str, period: Period) -> Builder {
    match period {
        Some((start, end)) => query.filter(col(field).ge(start) & col(field).lt(end)),
        None => query,
    }
}

async fn sum(query: &Builder, field: &str) -> laravel::Result<i64> {
    Ok(query.sum::<i64>(field).await?.unwrap_or_default())
}

async fn distinct(query: Builder, field: &str) -> laravel::Result<i64> {
    Ok(query
        .select((col(field).count_distinct().alias("total"),))
        .value("total")
        .await?
        .unwrap_or_default())
}

async fn calculate(key: &str, period: Period) -> laravel::Result<Value> {
    let orders = within(db::table("orders"), "created_at", period);
    let completed = orders.clone().filter(col("order_status").eq("Completed"));
    Ok(match key {
        "commission-analytic" => {
            let total = sum(&completed, "actual_commission").await? as f64;
            let user = sum(&completed, "user_commission").await? as f64;
            let (fee, profit) = deductions(total, user).await?;
            json!({"total_commission":total,"total_user_commission":user,"total_fee":fee,"total_profit":profit})
        }
        "order-analytic" => json!({
            "total_orders": orders.count().await?,
            "completed_orders": completed.count().await?,
            "pending_orders": orders.clone().filter(col("order_status").eq("Pending")).count().await?,
            "cancelled_orders": orders.filter(col("order_status").eq("Cancelled")).count().await?,
        }),
        "wallet-analytic" => {
            let tx = within(db::table("wallet_transactions"), "created_at", period);
            let withdrawals = tx.clone().filter(col("type").eq("withdrawal"));
            let rejected = sum(&withdrawals.clone().filter(col("status").eq("rejected")), "amount").await?;
            let (available, pending, paid) = if period.is_some() {
                let paid = sum(&withdrawals.clone().filter(col("status").eq("success")), "amount").await?;
                let pending = sum(&withdrawals.filter(col("status").eq("pending")), "amount").await?;
                let income = sum(
                    &tx.filter(col("type").ne("withdrawal") & col("status").eq("success")),
                    "amount",
                )
                .await?;
                (income.saturating_sub(paid).max(0), pending, paid)
            } else {
                let wallets = db::table("wallets");
                (
                    sum(&wallets, "available_balance").await?,
                    sum(&wallets, "pending_balance").await?,
                    sum(&wallets, "total_paid").await?,
                )
            };
            json!({"available_balance":available,"pending_balance":pending,"rejected_balance":rejected,"total_paid":paid})
        }
        "user-analytic" => {
            let users = db::table("users");
            let (total, new, buyers) = if let Some((start, end)) = period {
                (
                    users.clone().filter(col("created_at").lt(end)).count().await?,
                    within(users, "created_at", Some((start, end))).count().await?,
                    distinct(joined_orders(period), "lg.user_id").await? as u64,
                )
            } else {
                let config = laravel::config();
                let tz = &config.section::<AppTimezone>().timezone;
                let now = laravel::now().in_tz(tz).map_err(|_| laravel::abort(500))?;
                (
                    users.count().await?,
                    within(
                        users.clone(),
                        "created_at",
                        Some(month_bounds(&format!("{:04}-{:02}", now.year(), now.month()))?),
                    )
                    .count()
                    .await?,
                    users.filter(col("completed_orders_count").gt(0)).count().await?,
                )
            };
            json!({
                "total_users":total,"new_users":new,"users_with_orders":buyers,
                "users_generate_link":distinct(within(db::table("link_generations"),"created_at",period),"user_id").await?,
            })
        }
        "affiliate-analytic" => {
            let links = within(db::table("link_generations"), "created_at", period);
            let linked_orders = joined_orders(period);
            let shopee = if period.is_some() { vec![1, 4] } else { vec![1] };
            let mut metrics = json!({
                "total_links":links.count().await?,
                "total_orders":if period.is_some(){ distinct(linked_orders.clone(),"o.id").await? as u64 }else{ orders.count().await? },
            });
            for (name, kinds) in [("shopee", shopee), ("tiktok", vec![2]), ("lazada", vec![3])] {
                metrics[format!("{name}_links")] =
                    json!(links.clone().filter(col("type").is_in(kinds.clone())).count().await?);
                let selected = linked_orders.clone().filter(col("lg.type").is_in(kinds));
                metrics[format!("{name}_orders")] = if period.is_some() {
                    json!(distinct(selected, "o.id").await?)
                } else {
                    json!(selected.count().await?)
                };
            }
            metrics
        }
        "stat-analytic" => json!({
            "total_users":db::table("users").count().await?,
            "total_paid_commission":sum(&completed,"actual_commission").await?,
            "total_completed_order":completed.count().await?,
        }),
        _ => Value::Null,
    })
}

fn joined_orders(period: Period) -> Builder {
    within(
        db::table("orders as o").join("link_generations as lg", col("lg.sub_id").eq(col("o.sub_id"))),
        "o.created_at",
        period,
    )
}

fn amount(value: &Value) -> f64 {
    value
        .as_f64()
        .or_else(|| value.as_str()?.parse().ok())
        .unwrap_or_default()
}

async fn deductions(total: f64, user: f64) -> laravel::Result<(f64, f64)> {
    let rates = commission_config::load().await?;
    let shopee = &rates["shopee"];
    let rate = amount(&shopee["service_fee"]) + amount(&shopee["tax"]);
    let fee = (total - total * (1.0 - rate / 100.0).max(0.0)).max(0.0).round();
    Ok((fee, (total - user - fee).round()))
}

fn response(data: Value) -> Json<Value> {
    Json(json!({"success":true,"data":data,"message":"The request has succeeded."}))
}

use laravel::db::col;
use laravel::prelude::*;
use laravel::time::civil::Date;
use serde::Serialize;
use serde_json::{Value, json};

use super::system_config::ensure_admin;
use crate::models::{User, Wallet, WalletTransaction};

#[laravel::query]
pub struct HistoryFilters {
    limit: Option<u64>,
    start_date: Option<Date>,
    end_date: Option<Date>,
    status: Option<String>,
    r#type: Option<String>,
}

pub async fn index(admin: Authenticated<User>, Query(filters): Query<HistoryFilters>) -> laravel::Result<Json<Value>> {
    ensure_admin(&admin)?;
    let limit = pagination_limit(filters.limit)?;
    let page = WalletTransaction::query()
        .with(WalletTransaction::wallet.with(Wallet::user))
        .order_by(WalletTransaction::created_at.desc())
        .order_by(WalletTransaction::id.desc())
        .paginate(limit)
        .await?;
    Ok(success(page))
}

pub async fn show(
    admin: Authenticated<User>,
    Query(filters): Query<HistoryFilters>,
    request: Request,
) -> laravel::Result<Json<Value>> {
    ensure_admin(&admin)?;
    let user_id: i64 = request.route_as("user_id")?;
    let limit = pagination_limit(filters.limit)?;
    let mut query = WalletTransaction::query()
        .join("wallets", WalletTransaction::wallet_id.eq(Wallet::id))
        .filter(Wallet::user_id.eq(user_id));
    if let Some(kind) = filters.r#type.as_deref().filter(|kind| !kind.is_empty()) {
        query = query.filter(WalletTransaction::r#type.eq(kind));
    }
    if let Some(status) = filters.status.as_deref().filter(|status| !status.is_empty()) {
        query = query.filter(WalletTransaction::status.eq(status));
    }
    if let Some(date) = filters.start_date {
        query = query.filter(col("wallet_transactions.created_at").date().ge(date));
    }
    if let Some(date) = filters.end_date {
        query = query.filter(col("wallet_transactions.created_at").date().le(date));
    }
    let page = query
        .order_by(WalletTransaction::created_at.desc())
        .order_by(WalletTransaction::id.desc())
        .paginate(limit)
        .await?;
    Ok(success(page))
}

pub async fn overview(admin: Authenticated<User>, request: Request) -> laravel::Result<Json<Value>> {
    ensure_admin(&admin)?;
    let user_id: i64 = request.route_as("user_id")?;
    Ok(success(
        User::query()
            .with(User::wallet)
            .filter(User::id.eq(user_id))
            .first()
            .await?,
    ))
}

fn pagination_limit(limit: Option<u64>) -> laravel::Result<u64> {
    let limit = limit.unwrap_or(10);
    if [10, 20, 50, 100].contains(&limit) {
        Ok(limit)
    } else {
        Err(laravel::abort_with(
            422,
            "The allowed limit values are [10, 20, 50, 100].",
        ))
    }
}

fn success(data: impl Serialize) -> Json<Value> {
    Json(json!({"success": true, "data": data, "message": "The request has succeeded."}))
}

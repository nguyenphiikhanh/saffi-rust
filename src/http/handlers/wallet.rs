use laravel::db::{self, values};
use laravel::prelude::*;
use serde_json::{Value, json};

use crate::models::{User, Wallet, WalletTransaction};

#[laravel::query]
pub struct TransactionFilters {
    limit: Option<u64>,
    r#type: Option<String>,
    search: Option<String>,
    status: Option<String>,
}

pub async fn show(user: Authenticated<User>) -> laravel::Result<Json<Value>> {
    Ok(success(Wallet::first_where(Wallet::user_id.eq(user.id)).await?))
}

pub async fn transactions(
    user: Authenticated<User>,
    Query(filters): Query<TransactionFilters>,
) -> laravel::Result<Response> {
    let Some(limit) = allowed_limit(filters.limit) else {
        return Ok(invalid_limit());
    };
    let wallet = match Wallet::first_where(Wallet::user_id.eq(user.id)).await? {
        Some(wallet) => wallet,
        None => {
            let now = laravel::now();
            db::table("wallets")
                .upsert(
                    [values! {
                        user_id: user.id,
                        available_balance: 0,
                        pending_balance: 0,
                        total_paid: 0,
                        created_at: now.clone(),
                        updated_at: now,
                    }],
                    ["user_id"],
                    ["user_id"],
                )
                .await?;
            Wallet::first_where(Wallet::user_id.eq(user.id))
                .await?
                .ok_or_else(|| laravel::abort(500))?
        }
    };

    let mut query = WalletTransaction::query().filter(WalletTransaction::wallet_id.eq(wallet.id));
    if let Some(kind) = filters
        .r#type
        .as_deref()
        .filter(|value| !value.is_empty() && *value != "all")
    {
        query = query.filter(WalletTransaction::r#type.eq(kind));
    }

    let page = query
        .order_by(WalletTransaction::created_at.desc())
        .order_by(WalletTransaction::id.desc())
        .paginate(limit)
        .await?;
    Ok(success(page).into_response())
}

pub async fn withdrawals(
    user: Authenticated<User>,
    Query(filters): Query<TransactionFilters>,
) -> laravel::Result<Response> {
    let Some(limit) = allowed_limit(filters.limit) else {
        return Ok(invalid_limit());
    };
    let mut query = WalletTransaction::query().filter(WalletTransaction::r#type.eq("withdrawal"));
    if user.role == "admin" {
        query = query.with(WalletTransaction::wallet.with(Wallet::user));
        if let Some(search) = filters.search.as_deref().filter(|value| !value.is_empty()) {
            query = query.filter(WalletTransaction::reference_id.like(format!("%{search}%")));
        }
        if let Some(status) = filters.status.as_deref().filter(|value| !value.is_empty()) {
            query = query.filter(WalletTransaction::status.eq(status));
        }
    } else {
        let wallet = Wallet::first_where(Wallet::user_id.eq(user.id)).await?;
        query = query.filter(WalletTransaction::wallet_id.eq(wallet.ok_or_else(|| laravel::abort(500))?.id));
    }

    let page = query
        .order_by(WalletTransaction::created_at.desc())
        .order_by(WalletTransaction::id.desc())
        .paginate(limit)
        .await?;
    Ok(success(page).into_response())
}

fn allowed_limit(limit: Option<u64>) -> Option<u64> {
    let limit = limit.unwrap_or(10);
    [10, 20, 50, 100].contains(&limit).then_some(limit)
}

fn invalid_limit() -> Response {
    (
        StatusCode::UNPROCESSABLE_ENTITY,
        Json(json!({
            "success": false,
            "message": "The allowed limit values are [10, 20, 50, 100]."
        })),
    )
        .into_response()
}

fn success(data: impl serde::Serialize) -> Json<Value> {
    Json(json!({
        "success": true,
        "data": data,
        "message": "The request has succeeded."
    }))
}

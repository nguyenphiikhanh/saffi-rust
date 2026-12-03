use laravel::db::{self, col, values};
use laravel::prelude::*;
use laravel::validation::ValidRequest;
use serde::Serialize;
use serde_json::{Value, json};

use crate::models::User;

#[derive(db::FromRow, Serialize)]
pub(super) struct BankAccount {
    user_id: String,
    pub(super) bank_id: String,
    bank_name: String,
    pub(super) account_no: String,
    pub(super) account_name: String,
}

#[laravel::input]
#[validate(authenticated)]
pub struct UpdateBankAccount {
    #[validate(required, max_length(255))]
    bank_id: String,
    #[validate(required, max_length(255))]
    bank_name: String,
    #[validate(required, max_length(20))]
    account_no: String,
    #[validate(required, max_length(255))]
    account_name: String,
}

pub async fn show(user: Authenticated<User>, request: Request) -> laravel::Result<Response> {
    let user_id = account_user_id(&request)?;
    if user.id != user_id && user.role != "admin" {
        return Ok(forbidden());
    }

    Ok(success(json!(find(user_id).await?)))
}

pub(super) async fn find(user_id: i64) -> laravel::Result<Option<BankAccount>> {
    db::table("bank_accounts")
        .filter(col("user_id").eq(user_id.to_string()))
        .first()
        .await
}

pub async fn update(user: Authenticated<User>, form: ValidRequest<UpdateBankAccount>) -> laravel::Result<Response> {
    let user_id = account_user_id(form.request())?;
    if user.id != user_id && user.role != "admin" {
        return Ok(forbidden());
    }

    let now = laravel::now();
    db::table("bank_accounts")
        .upsert(
            [values! {
                user_id: user_id.to_string(),
                bank_id: form.bank_id.as_str(),
                bank_name: form.bank_name.as_str(),
                account_no: form.account_no.as_str(),
                account_name: form.account_name.as_str(),
                created_at: now.clone(),
                updated_at: now,
            }],
            ["user_id"],
            ["bank_id", "bank_name", "account_no", "account_name", "updated_at"],
        )
        .await?;

    Ok(success(Value::Null))
}

fn account_user_id(request: &Request) -> laravel::Result<i64> {
    request
        .route("user_id")
        .and_then(|value| value.parse().ok())
        .ok_or_else(|| laravel::abort(404))
}

fn success(data: Value) -> Response {
    Json(json!({
        "success": true,
        "data": data,
        "message": "The request has succeeded."
    }))
    .into_response()
}

fn forbidden() -> Response {
    (
        StatusCode::FORBIDDEN,
        Json(json!({
            "success": false,
            "message": "You do not have permission to access this resource."
        })),
    )
        .into_response()
}

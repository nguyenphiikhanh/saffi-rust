use laravel::db::{self, col, values};
use laravel::prelude::*;
use laravel::time::Timestamp;
use laravel::validation::ValidRequest;
use serde::Serialize;
use serde_json::{Value, json};

use crate::models::User;

#[laravel::query]
pub struct BlacklistFilters {
    limit: Option<u64>,
}

#[laravel::input]
#[validate(authenticated)]
pub struct AddUser {
    user_id: i64,
}

#[derive(db::FromRow, Serialize)]
struct BlacklistedUser {
    id: i64,
    blacklisted_at: Option<Timestamp>,
    user_id: Option<i64>,
    email: Option<String>,
    name: Option<String>,
    image: Option<String>,
    role: Option<String>,
    rank: Option<String>,
    created_at: Option<Timestamp>,
}

pub async fn index(admin: Authenticated<User>, Query(filters): Query<BlacklistFilters>) -> laravel::Result<Response> {
    if admin.role != "admin" {
        return Ok(forbidden());
    }
    let limit = filters.limit.unwrap_or(10);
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
    let page = db::table("commission_blacklist_users")
        .select((
            "commission_blacklist_users.id",
            col("commission_blacklist_users.created_at").alias("blacklisted_at"),
            col("users.id").alias("user_id"),
            "users.email",
            "users.name",
            "users.image",
            "users.role",
            "users.rank",
            "users.created_at",
        ))
        .left_join("users", col("commission_blacklist_users.user_id").eq(col("users.id")))
        .order_by(col("commission_blacklist_users.id").asc())
        .paginate::<BlacklistedUser>(limit)
        .await?;
    Ok(success(page))
}

pub async fn store(admin: Authenticated<User>, form: ValidRequest<AddUser>) -> laravel::Result<Response> {
    if admin.role != "admin" {
        return Ok(forbidden());
    }
    db::transaction(async |_| {
        User::query()
            .filter(User::id.eq(form.user_id))
            .lock_for_update()
            .first()
            .await?
            .ok_or_else(|| laravel::abort_with(422, "The selected user is invalid."))?;
        let exists = db::table("commission_blacklist_users")
            .filter(col("user_id").eq(form.user_id))
            .exists()
            .await?;
        if !exists {
            db::table("commission_blacklist_users")
                .insert(values! { user_id: form.user_id })
                .await?;
        }
        Ok(())
    })
    .await?;
    Ok(success(Value::Null))
}

pub async fn destroy(admin: Authenticated<User>, request: Request) -> laravel::Result<Response> {
    if admin.role != "admin" {
        return Ok(forbidden());
    }
    let id: i64 = request.route_as("id")?;
    db::table("commission_blacklist_users")
        .filter(col("id").eq(id))
        .delete()
        .await?;
    Ok(success(Value::Null))
}

fn forbidden() -> Response {
    (
        StatusCode::FORBIDDEN,
        Json(json!({
            "success": false, "message": "You do not have permission to access this resource."
        })),
    )
        .into_response()
}

fn success(data: impl Serialize) -> Response {
    Json(json!({"success": true, "data": data, "message": "The request has succeeded."})).into_response()
}

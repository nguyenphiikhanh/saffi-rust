use laravel::db::{self, col};
use laravel::prelude::*;
use laravel::time::Timestamp;
use serde::Serialize;
use serde_json::{Value, json};

use crate::models::User;

#[laravel::query]
pub struct OrderFilters {
    limit: Option<u64>,
    status: Option<String>,
    #[serde(rename = "userId")]
    user_id: Option<i64>,
    r#type: Option<i32>,
    order_id: Option<String>,
}

#[derive(db::FromRow, Serialize)]
struct OrderRow {
    id: i64,
    order_id: String,
    order_status: Option<String>,
    order_time: Option<Timestamp>,
    complete_time: Option<Timestamp>,
    click_time: Option<Timestamp>,
    shop_name: Option<String>,
    product_id: Option<String>,
    product_name: Option<String>,
    quantity: i32,
    currency: Option<String>,
    purchase_value: Option<i64>,
    actual_commission: Option<i64>,
    sub_id: Option<String>,
    sub1: Option<String>,
    user_rank: Option<String>,
    commission_rate: Option<i32>,
    user_commission: Option<i64>,
    is_paid: bool,
    sub_order_id: Option<String>,
    created_at: Option<Timestamp>,
    updated_at: Option<Timestamp>,
    r#type: Option<i32>,
    user_id: Option<i64>,
    user_name: Option<String>,
    user_email: Option<String>,
}

pub async fn index(user: Authenticated<User>, Query(filters): Query<OrderFilters>) -> laravel::Result<Json<Value>> {
    let limit = filters.limit.unwrap_or(10);
    if ![10, 20, 50, 100].contains(&limit) {
        return Err(laravel::abort_with(
            422,
            "The allowed limit values are [10, 20, 50, 100].",
        ));
    }

    let admin = user.role == "admin";
    let mut query = db::table("orders")
        .select((
            "orders.*",
            "link_generations.type",
            col("users.id").alias("user_id"),
            col("users.name").alias("user_name"),
            col("users.email").alias("user_email"),
        ))
        .left_join(
            "link_generations",
            col("orders.sub_id").eq(col("link_generations.sub_id")),
        )
        .left_join("users", col("link_generations.user_id").eq(col("users.id")));
    if let Some(status) = filters.status.as_deref().filter(|value| !value.is_empty()) {
        query = query.filter(col("orders.order_status").eq(status));
    }
    if admin {
        if let Some(id) = filters.user_id.filter(|id| *id != 0) {
            query = query.filter(col("link_generations.user_id").eq(id));
        }
        if let Some(kind) = filters.r#type.filter(|kind| *kind != 0) {
            query = query.filter(col("link_generations.type").eq(kind));
        }
        if let Some(id) = filters.order_id.as_deref().filter(|id| !id.is_empty()) {
            query = query.filter(col("orders.order_id").eq(id));
        }
    } else {
        query = query.filter(col("link_generations.user_id").eq(user.id));
    }
    let page = query
        .order_by(col("orders.order_time").desc())
        .order_by(col("orders.id").desc())
        .paginate::<OrderRow>(limit)
        .await?
        .map(|row| {
            let mut value = json!(row);
            if !admin {
                if let Some(data) = value.as_object_mut() {
                    for key in ["user_id", "user_name", "user_email"] {
                        data.remove(key);
                    }
                }
            }
            value
        });
    Ok(Json(
        json!({"success":true,"data":page,"message":"The request has succeeded."}),
    ))
}

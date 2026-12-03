use laravel::db::col;
use laravel::prelude::*;
use laravel::time::civil::Date;
use serde_json::json;

use crate::models::{LinkGeneration, User};

#[laravel::query]
pub struct HistoryFilters {
    limit: Option<u64>,
    #[serde(rename = "startDate")]
    start_date: Option<Date>,
    #[serde(rename = "endDate")]
    end_date: Option<Date>,
    #[serde(rename = "userId")]
    user_id: Option<i64>,
    #[serde(rename = "subId")]
    sub_id: Option<String>,
    r#type: Option<i32>,
}

pub async fn index(admin: Authenticated<User>, Query(filters): Query<HistoryFilters>) -> laravel::Result<Response> {
    if admin.role != "admin" {
        return Ok((
            StatusCode::FORBIDDEN,
            Json(json!({
                "success": false,
                "message": "You do not have permission to access this resource."
            })),
        )
            .into_response());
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

    let mut links = LinkGeneration::query().with(LinkGeneration::user);
    if let Some(date) = filters.start_date {
        links = links.filter(col("link_generations.created_at").date().ge(date));
    }
    if let Some(date) = filters.end_date {
        links = links.filter(col("link_generations.created_at").date().le(date));
    }
    if let Some(id) = filters.user_id.filter(|id| *id != 0) {
        links = links.filter(LinkGeneration::user_id.eq(id));
    }
    if let Some(sub_id) = filters.sub_id.as_deref().filter(|id| !id.is_empty() && *id != "0") {
        links = links.filter(LinkGeneration::sub_id.eq(sub_id));
    }
    if let Some(kind) = filters.r#type.filter(|kind| *kind != 0) {
        links = links.filter(LinkGeneration::r#type.eq(kind));
    }
    let page = links
        .order_by(LinkGeneration::created_at.desc())
        .order_by(LinkGeneration::id.desc())
        .paginate(limit)
        .await?;

    Ok(Json(json!({
        "success": true,
        "data": page,
        "message": "The request has succeeded."
    }))
    .into_response())
}

use laravel::db::{self, col};
use laravel::prelude::*;
use laravel::time::Timestamp;
use serde::Serialize;
use serde_json::{Value, json};

use super::system_config::ensure_admin;
use crate::models::User;

#[derive(db::FromRow, Serialize)]
struct PointTransaction {
    id: i64,
    user_id: i64,
    r#type: String,
    points: i32,
    amount_vnd: Option<i64>,
    description: Option<String>,
    created_at: Option<Timestamp>,
    updated_at: Option<Timestamp>,
}

#[derive(db::FromRow, Serialize)]
struct RankedUser {
    id: i64,
    name: String,
    email: String,
    image: Option<String>,
    rank: String,
    points: i64,
}

pub async fn leaderboard(_user: Authenticated<User>) -> laravel::Result<Json<Value>> {
    let points = db::raw!("GREATEST(COALESCE(spoint_total, 0), COALESCE(spoint_balance, 0))");
    let users: Vec<RankedUser> = db::table("users")
        .select(("id", "name", "email", "image", "rank", points.alias("points")))
        .filter(col("spoint_total").ge(1) | col("spoint_balance").ge(1))
        .order_by(col("points").desc())
        .order_by(col("id").asc())
        .limit(10)
        .get()
        .await?;
    let data: Vec<_> = users
        .into_iter()
        .map(|user| {
            json!({
                "id": user.id, "name": user.name, "email": user.email, "image": user.image,
                "rank": user.rank, "spoint_balance": user.points, "spoint_total": user.points,
            })
        })
        .collect();
    Ok(success(data))
}

pub async fn history(user: Authenticated<User>) -> laravel::Result<Json<Value>> {
    ledger(user.id, &["checkin", "early_bird", "referral_first_order"]).await
}

pub async fn exchanges(user: Authenticated<User>) -> laravel::Result<Json<Value>> {
    ledger(user.id, &["exchange"]).await
}

async fn ledger(user_id: i64, kinds: &[&str]) -> laravel::Result<Json<Value>> {
    let page = db::table("spoint_transactions")
        .filter(col("user_id").eq(user_id) & col("type").is_in(kinds.to_vec()))
        .order_by(col("id").desc())
        .paginate::<PointTransaction>(15)
        .await?;
    Ok(success(page))
}

#[laravel::query]
pub struct AdminLedgerFilters {
    r#type: Option<String>,
    user_id: Option<i64>,
    search: Option<String>,
    per_page: Option<u64>,
}

#[derive(db::FromRow)]
struct AdminPointTransaction {
    id: i64,
    user_id: i64,
    r#type: String,
    points: i32,
    amount_vnd: Option<i64>,
    description: Option<String>,
    created_at: Option<Timestamp>,
    updated_at: Option<Timestamp>,
    member_id: Option<i64>,
    member_name: Option<String>,
    member_email: Option<String>,
    member_image: Option<String>,
}

pub async fn admin_history(
    admin: Authenticated<User>,
    Query(filters): Query<AdminLedgerFilters>,
) -> laravel::Result<Json<Value>> {
    ensure_admin(&admin)?;
    let mut query = db::table("spoint_transactions as s")
        .left_join("users as u", col("s.user_id").eq(col("u.id")))
        .select((
            "s.id",
            "s.user_id",
            "s.type",
            "s.points",
            "s.amount_vnd",
            "s.description",
            "s.created_at",
            "s.updated_at",
            col("u.id").alias("member_id"),
            col("u.name").alias("member_name"),
            col("u.email").alias("member_email"),
            col("u.image").alias("member_image"),
        ));
    if let Some(kind) = filters
        .r#type
        .as_deref()
        .filter(|kind| !kind.is_empty() && *kind != "all")
    {
        query = query.filter(col("s.type").eq(kind));
    }
    if let Some(id) = filters.user_id {
        query = query.filter(col("s.user_id").eq(id));
    }
    if let Some(text) = filters.search.as_deref().filter(|text| !text.is_empty()) {
        let pattern = format!("%{text}%");
        query = query
            .filter(col("u.name").like(&pattern) | col("u.email").like(&pattern) | col("s.description").like(&pattern));
    }
    let page = query
        .order_by(col("s.id").desc())
        .paginate::<AdminPointTransaction>(filters.per_page.unwrap_or(15).clamp(1, 100))
        .await?
        .map(|row| {
            json!({
                "id": row.id, "user_id": row.user_id, "type": row.r#type, "points": row.points,
                "amount_vnd": row.amount_vnd, "description": row.description, "created_at": row.created_at,
                "updated_at": row.updated_at, "user": row.member_id.map(|id| json!({
                    "id": id, "name": row.member_name, "email": row.member_email, "image": row.member_image,
                })),
            })
        });
    Ok(success(page))
}

fn success(data: impl Serialize) -> Json<Value> {
    Json(json!({"success":true,"data":data,"message":"The request has succeeded."}))
}

#[derive(db::FromRow)]
struct PointBalance {
    spoint_balance: i64,
    spoint_total: Option<i64>,
}

#[derive(db::FromRow, Serialize)]
pub(super) struct DailyCheckin {
    id: i64,
    user_id: i64,
    checkin_date: laravel::time::civil::Date,
    streak_count: i32,
    base_points: i32,
    early_bird_rank: Option<i32>,
    early_bird_points: i32,
    total_points: i32,
    created_at: Option<Timestamp>,
    updated_at: Option<Timestamp>,
}

pub async fn status(user: Authenticated<User>) -> laravel::Result<Response> {
    let settings = super::checkin_config::load().await?;
    if !settings.enabled {
        return Ok((
            StatusCode::FORBIDDEN,
            Json(json!({
                "success": false, "message": "Chức năng quà điểm danh hiện đang tạm tắt."
            })),
        )
            .into_response());
    }
    let balance: PointBalance = db::table("users")
        .select(("spoint_balance", "spoint_total"))
        .filter(col("id").eq(user.id))
        .first()
        .await?
        .ok_or_else(|| laravel::abort(404))?;
    let today = laravel::now()
        .in_tz("Asia/Ho_Chi_Minh")
        .map_err(|_| laravel::abort(500))?
        .date();
    let yesterday = today.checked_sub(1.days()).map_err(|_| laravel::abort(500))?;
    let latest: Option<DailyCheckin> = db::table("daily_checkins")
        .filter(col("user_id").eq(user.id) & col("checkin_date").is_in([today, yesterday]))
        .order_by(col("checkin_date").desc())
        .first()
        .await?;
    let streak = latest.as_ref().map_or(0, |row| row.streak_count);
    let today_checkin = latest.filter(|row| row.checkin_date == today);
    let birds: Vec<DailyCheckin> = db::table("daily_checkins")
        .filter(col("checkin_date").eq(today) & col("early_bird_rank").eq(1))
        .get()
        .await?;
    let mut early_birds = Vec::with_capacity(birds.len());
    for row in birds {
        let member: Option<EarlyBirdUser> = db::table("users")
            .select(("id", "name", "email", "image"))
            .filter(col("id").eq(row.user_id))
            .first()
            .await?;
        let mut entry = json!(row);
        entry["user"] = json!(member);
        early_birds.push(entry);
    }
    let config = laravel::config();
    let site_key = &config.section::<crate::config::services::Turnstile>().site_key;
    Ok(success(json!({
        "spoint_balance": balance.spoint_balance,
        "spoint_total": balance.spoint_total.unwrap_or(balance.spoint_balance),
        "spoint_streak": streak,
        "checked_in_today": today_checkin.is_some(),
        "today_checkin": today_checkin,
        "early_birds_today": early_birds,
        "first_checkin_points": settings.first_checkin_points,
        "exchange_options": settings.exchange_options,
        "checkin_gift_enabled": settings.enabled,
        "turnstile_site_key": site_key,
    }))
    .into_response())
}

#[derive(db::FromRow, Serialize)]
struct EarlyBirdUser {
    id: i64,
    name: String,
    email: String,
    image: Option<String>,
}

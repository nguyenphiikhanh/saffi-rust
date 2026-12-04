use laravel::db::{self, col, values};
use laravel::prelude::*;
use laravel::time::{Dates, Timestamp, civil::Date};
use laravel::validation::ValidRequest;
use serde_json::{Value, json};

use super::checkin_config::{self, Settings};
use super::spoint::DailyCheckin;
use super::system_config::ensure_admin;
use crate::{config::services::Turnstile, models::User};

#[laravel::input]
#[validate(authenticated)]
pub struct CheckinInput {
    cf_turnstile_response: Option<String>,
    turnstile_token: Option<String>,
}

pub async fn store(user: Authenticated<User>, form: ValidRequest<CheckinInput>) -> laravel::Result<Response> {
    let settings = checkin_config::load().await?;
    if !settings.enabled {
        return Ok(fail(
            StatusCode::FORBIDDEN,
            "Chức năng quà điểm danh hiện đang tạm tắt.",
        ));
    }
    let now = laravel::now()
        .in_tz("Asia/Ho_Chi_Minh")
        .map_err(|_| laravel::abort(500))?;
    if settings.blocks(user.id, &now.format("%H:%M")) {
        return Ok(fail(StatusCode::FORBIDDEN, "Đã xảy ra lỗi, vui lòng thử lại."));
    }
    let config = laravel::config();
    if let Some(secret) = config
        .section::<Turnstile>()
        .secret_key
        .as_deref()
        .filter(|secret| !secret.is_empty())
    {
        let Some(token) = form
            .cf_turnstile_response
            .as_deref()
            .or(form.turnstile_token.as_deref())
            .filter(|token| !token.is_empty())
        else {
            return Ok(fail(
                StatusCode::BAD_REQUEST,
                "Vui lòng hoàn thành xác thực chống bot (Captcha) trước khi điểm danh!",
            ));
        };
        let response = laravel::http::client::post("https://challenges.cloudflare.com/turnstile/v0/siteverify")
            .form(json!({"secret":secret,"response":token,"remoteip":form.request().ip().to_string()}))
            .await
            .map_err(|_| laravel::abort(502))?;
        if !response.successful() || response.json::<Value>()?.get("success").and_then(Value::as_bool) != Some(true) {
            return Ok(fail(StatusCode::BAD_REQUEST, "Request không hợp lệ. Vui lòng thử lại!"));
        }
    }

    db::transaction(async |_| {
        let today = now.date();
        let mut rank = lock_counter(today).await?;
        if already_checked_in(user.id, today).await? {
            return Ok(fail(StatusCode::BAD_REQUEST, "Bạn đã điểm danh ngày hôm nay rồi!"));
        }
        if rank == 0 && !settings.priority_ids().contains(&user.id) {
            if let Some(winner) = pick_priority(&settings, today).await? {
                apply(winner.id, today, now.timestamp(), 1, &settings).await?;
                rank = 1;
            }
        }
        let result = apply(user.id, today, now.timestamp(), rank + 1, &settings).await?;
        let points = &result["total_points"];
        Ok(success(
            &result,
            &format!("Điểm danh thành công! Bạn nhận được +{points} S-Point."),
        ))
    })
    .await
}

pub async fn trigger(admin: Authenticated<User>) -> laravel::Result<Response> {
    ensure_admin(&admin)?;
    if let Some((winner, result)) = auto_early_bird().await? {
        return Ok(success(
            &result,
            &format!("Đã tự động gán điểm danh sớm nhất thành công cho {winner}!"),
        ));
    }
    Ok(fail(
        StatusCode::BAD_REQUEST,
        "Không thể kích hoạt tự động điểm danh sớm nhất (tính năng chưa bật, nhóm trống hoặc hôm nay đã có người nhận).",
    ))
}

pub(crate) async fn auto_early_bird() -> laravel::Result<Option<(String, Value)>> {
    let settings = checkin_config::load().await?;
    let now = laravel::now()
        .in_tz("Asia/Ho_Chi_Minh")
        .map_err(|_| laravel::abort(500))?;
    db::transaction(async |_| {
        if !settings.priority_ids().is_empty() && lock_counter(now.date()).await? == 0 {
            if let Some(winner) = pick_priority(&settings, now.date()).await? {
                let mut result = apply(winner.id, now.date(), now.timestamp(), 1, &settings).await?;
                result["checkin"]["user"] = json!(&winner);
                return Ok(Some((winner.name, result)));
            }
        }
        Ok(None)
    })
    .await
}

pub(crate) async fn reset_spoint(seed: u32) -> laravel::Result<()> {
    let settings = checkin_config::load().await?;
    let now = laravel::now()
        .in_tz("Asia/Ho_Chi_Minh")
        .map_err(|_| laravel::abort(500))?;
    db::transaction(async |_| {
        db::table("daily_checkins").delete().await?;
        db::table("daily_checkin_counters").delete().await?;
        db::table("spoint_transactions")
            .filter(col("type").is_in(["checkin", "early_bird"]))
            .delete()
            .await?;
        db::table("users")
            .update(values! {
                spoint_balance: 0, spoint_streak: 0, last_checkin_at: Option::<Timestamp>::None,
            })
            .await?;
        if seed == 0 {
            return Ok(());
        }
        lock_counter(now.date()).await?;
        for index in 1..=seed {
            let email = format!("earlybird{index}@saffi.vn");
            let user = match User::first_where(User::email.eq(&email)).await? {
                Some(user) => user,
                None => {
                    laravel::model::create!(User {
                        name: format!("EarlyBird #{index}"),
                        email,
                        password: laravel::str::random(32).to_ascii_uppercase(),
                        referral_code: laravel::str::random(8).to_ascii_uppercase(),
                        email_order_notifications: false,
                    })
                    .await?
                }
            };
            apply(user.id, now.date(), now.timestamp(), i64::from(index), &settings).await?;
        }
        Ok(())
    })
    .await
}

async fn lock_counter(today: Date) -> laravel::Result<i64> {
    db::table("daily_checkin_counters")
        .upsert(
            [values! {
                checkin_date: today, checkin_count: 0, created_at: laravel::now(), updated_at: laravel::now(),
            }],
            ["checkin_date"],
            ["checkin_date"],
        )
        .await?;
    db::table("daily_checkin_counters")
        .filter(col("checkin_date").eq(today))
        .lock_for_update()
        .value("checkin_count")
        .await?
        .ok_or_else(|| laravel::abort(500))
}

async fn already_checked_in(id: i64, today: Date) -> laravel::Result<bool> {
    db::table("daily_checkins")
        .filter(col("user_id").eq(id) & col("checkin_date").eq(today))
        .exists()
        .await
}

async fn pick_priority(settings: &Settings, today: Date) -> laravel::Result<Option<User>> {
    let ids = settings.priority_ids();
    if ids.is_empty() {
        return Ok(None);
    }
    User::query()
        .filter(
            User::id.is_in(ids.to_vec())
                & col("users.id").is_not_in(
                    db::table("daily_checkins")
                        .select(["user_id"])
                        .filter(col("checkin_date").eq(today)),
                ),
        )
        .order_by(db::random())
        .first()
        .await
}

#[derive(db::FromRow)]
struct Balance {
    spoint_balance: i64,
    spoint_total: Option<i64>,
}

async fn apply(id: i64, today: Date, now: Timestamp, rank: i64, settings: &Settings) -> laravel::Result<Value> {
    let users = db::table("users").filter(col("id").eq(id));
    let balance: Balance = users
        .clone()
        .lock_for_update()
        .first()
        .await?
        .ok_or_else(|| laravel::abort(404))?;
    let yesterday = today.checked_sub(1.days()).map_err(|_| laravel::abort(500))?;
    let previous: Option<i32> = db::table("daily_checkins")
        .filter(col("user_id").eq(id) & col("checkin_date").eq(yesterday))
        .value("streak_count")
        .await?;
    let streak = previous.unwrap_or_default() % 5 + 1;
    let base = if streak == 5 { 2 } else { 1 };
    let early = if rank == 1 { settings.first_checkin_points } else { 0 };
    let early_rank = (rank == 1).then_some(1);
    let points = base + early;
    let spoint_balance = balance
        .spoint_balance
        .checked_add(points)
        .ok_or_else(|| laravel::abort(500))?;
    let spoint_total = balance
        .spoint_total
        .unwrap_or_default()
        .checked_add(points)
        .ok_or_else(|| laravel::abort(500))?;
    let checkin_id = db::table("daily_checkins")
        .insert_get_id(
            values! {
                user_id: id, checkin_date: today, streak_count: streak, base_points: base,
                early_bird_rank: early_rank, early_bird_points: early, total_points: points,
                created_at: now, updated_at: now,
            },
            "id",
        )
        .await?;
    db::table("daily_checkin_counters")
        .filter(col("checkin_date").eq(today))
        .update(values! { checkin_count: rank, updated_at: now })
        .await?;
    users
        .update(values! { spoint_balance: spoint_balance, spoint_total: spoint_total,
        spoint_streak: streak, last_checkin_at: now, updated_at: now })
        .await?;
    let label = if streak == 5 {
        "Điểm danh Ngày 5 (Thưởng chuỗi 5 ngày +2 S-Point)".to_owned()
    } else {
        format!("Điểm danh hàng ngày (Ngày {streak}/5)")
    };
    record(id, "checkin", base, label, now).await?;
    if early > 0 {
        record(
            id,
            "early_bird",
            early,
            format!("Thưởng người điểm danh sớm nhất (+{early} S-Point)"),
            now,
        )
        .await?;
    }
    let row: DailyCheckin = db::table("daily_checkins")
        .find(checkin_id)
        .await?
        .ok_or_else(|| laravel::abort(500))?;
    Ok(json!({
        "checkin":row, "spoint_balance":spoint_balance, "spoint_total":spoint_total,
        "spoint_streak":streak, "total_points":points, "early_bird_rank":early_rank, "early_bird_points":early,
    }))
}

async fn record(id: i64, kind: &str, points: i64, description: String, now: Timestamp) -> laravel::Result<()> {
    db::table("spoint_transactions")
        .insert(values! {
            user_id: id, "type": kind, points: points, amount_vnd: 0, description: description,
            created_at: now, updated_at: now,
        })
        .await?;
    Ok(())
}

fn fail(status: StatusCode, message: &str) -> Response {
    (status, Json(json!({"success":false,"message":message}))).into_response()
}

fn success(data: &Value, message: &str) -> Response {
    Json(json!({"success":true,"data":data,"message":message})).into_response()
}

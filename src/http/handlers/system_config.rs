use std::time::{Duration, SystemTime, UNIX_EPOCH};

use laravel::cache::Repository;
use laravel::db::{self, col, values};
use laravel::prelude::*;
use laravel::time::Timestamp;
use laravel::validation::ValidRequest;
use serde_json::{Value, json};

use crate::models::User;

#[laravel::input]
#[validate(authenticated)]
pub struct UpdateShopeeCookie {
    shopee_cookies: Option<String>,
    blacklist: Option<bool>,
    telegram_notify_on_expired: Option<bool>,
}

pub async fn get_shopee_cookie(Authenticated(admin): Authenticated<User>) -> laravel::Result<Json<Value>> {
    ensure_admin(&admin)?;
    let cache = laravel::cache::memo()?;
    let regular = read_cookie(&cache, false).await;
    let blacklist = read_cookie(&cache, true).await;
    let notify_config: Option<String> = db::table("system_configs")
        .filter(col("key").eq("shopee_cookie_notify"))
        .value("value")
        .await?;
    let telegram_notify = notify_config
        .and_then(|value| serde_json::from_str::<Value>(&value).ok())
        .and_then(|value| value.get("telegram_notify_on_expired").and_then(Value::as_bool))
        .unwrap_or(true);

    Ok(Json(json!({
        "success": true,
        "data": {
            "shopee_cookies": cookie_status(regular.as_ref()),
            "shopee_blacklist_cookies": cookie_status(blacklist.as_ref()),
            "telegram_notify_on_expired": telegram_notify,
        },
        "message": "The request has succeeded."
    })))
}

pub async fn update_shopee_cookie(
    Authenticated(admin): Authenticated<User>,
    form: ValidRequest<UpdateShopeeCookie>,
) -> laravel::Result<Json<Value>> {
    ensure_admin(&admin)?;

    if let Some(enabled) = form.telegram_notify_on_expired {
        db::table("system_configs")
            .upsert(
                [values! {
                    key: "shopee_cookie_notify",
                    value: json!({"telegram_notify_on_expired": enabled}).to_string(),
                    description: "Cấu hình thông báo Telegram khi Shopee Cookie hết hạn",
                    created_at: laravel::now(),
                    updated_at: laravel::now(),
                }],
                ["key"],
                ["value", "description", "updated_at"],
            )
            .await?;
    }

    if let Some(cookie) = form.shopee_cookies.as_deref().filter(|value| !value.trim().is_empty()) {
        let now = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap_or_default()
            .as_secs();
        let key = if form.blacklist.unwrap_or(false) {
            "saffi-rust:shopee-blacklist:cookie"
        } else {
            "saffi-rust:shopee:cookie"
        };
        let cache = laravel::cache::memo()?;
        cache
            .put(
                key,
                json!({
                    "cookie": cookie,
                    "updated_at": laravel::now().to_string(),
                    "expires_at": now + 7 * 24 * 60 * 60,
                }),
                Duration::from_secs(7 * 24 * 60 * 60),
            )
            .await?;
        // Keep the existing PHP Telegram notifier lifecycle in sync. `forget` works on the
        // shared cache key without decoding PHP's serialized cache value.
        cache.forget("shopee_cookie_expired_notified").await?;
    }

    Ok(Json(json!({
        "success": true,
        "data": null,
        "message": "The request has succeeded."
    })))
}

pub(super) async fn read_cookie(cache: &Repository, blacklist: bool) -> Option<Value> {
    let key = if blacklist {
        "saffi-rust:shopee-blacklist:cookie"
    } else {
        "saffi-rust:shopee:cookie"
    };
    if let Some(value) = cache.get::<Value>(key).await.ok().flatten() {
        return Some(value);
    }

    // Legacy keys are readable only when PHP used a JSON-backed cache. Default PHP serialized
    // cache values cannot be decoded as Rust JSON, so the Rust admin endpoint writes namespaced keys.
    let legacy_key = if blacklist {
        "shopee-blacklist:cookie"
    } else {
        "shopee:cookie"
    };
    cache.get::<Value>(legacy_key).await.ok().flatten()
}

fn cookie_status(cookie: Option<&Value>) -> String {
    let Some(cookie) = cookie.filter(|value| {
        value
            .get("cookie")
            .and_then(Value::as_str)
            .is_some_and(|s| !s.is_empty())
    }) else {
        return "Cookie not set.".to_owned();
    };
    let now = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs() as i64;
    let expires_at = cookie.get("expires_at").and_then(Value::as_i64).or_else(|| {
        let updated_at = cookie.get("updated_at")?.as_str()?.parse::<Timestamp>().ok()?;
        Some(updated_at.as_second().saturating_add(7 * 24 * 60 * 60))
    });
    let Some(expires_at) = expires_at else {
        return "Cookie set. Remaining days unavailable.".to_owned();
    };
    let remaining_days = (expires_at - now) / (24 * 60 * 60);
    if remaining_days > 0 {
        format!("Cookie set. Remaining {remaining_days} day(s).")
    } else {
        "Cookie expired. Please update a new cookie.".to_owned()
    }
}

pub(super) fn ensure_admin(user: &User) -> laravel::Result<()> {
    if user.role == "admin" {
        Ok(())
    } else {
        Err(laravel::abort(403))
    }
}

#[cfg(test)]
mod tests {
    use super::cookie_status;
    use serde_json::json;

    #[test]
    fn reports_missing_cookie_without_leaking_values() {
        assert_eq!(cookie_status(None), "Cookie not set.");
        assert_eq!(cookie_status(Some(&json!({"cookie": ""}))), "Cookie not set.");
    }

    #[test]
    fn reports_an_expired_cookie() {
        assert_eq!(
            cookie_status(Some(&json!({
                "cookie": "secret",
                "expires_at": 1,
            }))),
            "Cookie expired. Please update a new cookie."
        );
    }
}

#[derive(db::FromRow, serde::Serialize)]
struct PlatformConfig {
    id: i64,
    key: String,
    value: String,
    description: Option<String>,
    created_at: Option<Timestamp>,
    updated_at: Option<Timestamp>,
}

#[laravel::input]
#[validate(authenticated)]
pub struct UpdatePlatforms {
    platforms: String,
}

pub async fn show_platforms(Authenticated(admin): Authenticated<User>) -> laravel::Result<Json<Value>> {
    ensure_admin(&admin)?;
    let config: Option<PlatformConfig> = db::table("system_configs")
        .filter(col("key").eq("platforms_status"))
        .first()
        .await?;
    Ok(platform_response(json!(config)))
}

pub async fn update_platforms(
    Authenticated(admin): Authenticated<User>,
    form: ValidRequest<UpdatePlatforms>,
) -> laravel::Result<Json<Value>> {
    ensure_admin(&admin)?;
    let parsed: Value =
        serde_json::from_str(&form.platforms).map_err(|_| laravel::abort_with(422, "Invalid platforms JSON."))?;
    if !parsed
        .as_object()
        .is_some_and(|platforms| platforms.values().all(Value::is_boolean))
    {
        return Err(laravel::abort_with(422, "Invalid platforms JSON."));
    }
    db::table("system_configs")
        .upsert(
            [values! {
                key: "platforms_status",
                value: form.platforms.as_str(),
                description: "Trạng thái hoạt động của các sàn affiliate",
                created_at: laravel::now(),
                updated_at: laravel::now(),
            }],
            ["key"],
            ["value"],
        )
        .await?;
    Ok(platform_response(Value::Null))
}

fn platform_response(data: Value) -> Json<Value> {
    Json(json!({"success": true, "data": data, "message": "The request has succeeded."}))
}

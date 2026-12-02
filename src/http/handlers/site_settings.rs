use laravel::db::{self, col};
use laravel::prelude::*;
use serde_json::{Value, json};

pub async fn show() -> laravel::Result<Json<Value>> {
    Ok(Json(json!({
        "success": true,
        "data": settings().await?,
        "message": "The request has succeeded."
    })))
}

pub async fn settings() -> laravel::Result<Value> {
    let mut settings = json!({
        "contact_zalo": "https://zalo.me/",
        "contact_email": "support@saffi.vn",
        "site_name": "Saffi",
        "seo_description": "Hoàn tiền mua sắm tự động Shopee, TikTok Shop, Lazada. Tiết kiệm thông minh với mỗi đơn hàng.",
        "logo_light": "/saffi_logo.webp",
        "favicon": "/saficon.webp",
        "social_share_image": "/saffi_gold.webp",
        "loading_image": "/saffi_gold.webp"
    });
    let stored: Option<String> = db::table("system_configs")
        .filter(col("key").eq("site_settings"))
        .value("value")
        .await?;

    if let Some(stored) = stored.and_then(|value| serde_json::from_str::<Value>(&value).ok()) {
        for (key, default) in settings.as_object_mut().expect("site settings are an object") {
            if let Some(value) = stored.get(key).and_then(Value::as_str) {
                *default = Value::String(value.to_owned());
            }
        }
    }

    Ok(settings)
}

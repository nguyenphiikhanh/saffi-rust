use laravel::db::{self, col, values};
use laravel::prelude::*;
use laravel::validation::ValidRequest;

use crate::models::User;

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

#[laravel::input]
#[validate(authenticated)]
pub struct UpdateSiteSettings {
    #[validate(required, url, max_length(2048))]
    contact_zalo: String,
    #[validate(required, email, max_length(255))]
    contact_email: String,
    #[validate(required, max_length(100))]
    site_name: String,
    #[validate(required, max_length(320))]
    seo_description: String,
}

pub async fn update(
    admin: Authenticated<User>,
    form: ValidRequest<UpdateSiteSettings>,
) -> laravel::Result<Json<Value>> {
    super::system_config::ensure_admin(&admin)?;
    let mut settings = settings().await?;
    settings["contact_zalo"] = json!(form.contact_zalo.trim());
    settings["contact_email"] = json!(form.contact_email.trim());
    settings["site_name"] = json!(form.site_name.trim());
    settings["seo_description"] = json!(form.seo_description.trim());

    db::table("system_configs")
        .upsert(
            [values! {
                key: "site_settings",
                value: settings.to_string(),
                description: "Cấu hình liên hệ và thông tin website",
                created_at: laravel::now(),
                updated_at: laravel::now(),
            }],
            ["key"],
            ["value", "description", "updated_at"],
        )
        .await?;

    Ok(Json(
        json!({"success": true, "data": settings, "message": "The request has succeeded."}),
    ))
}

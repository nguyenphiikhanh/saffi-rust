use laravel::db::{self, col, values};
use laravel::http::UploadedFile;
use laravel::prelude::*;
use laravel::storage;
use laravel::time::Dates;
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
    let stored: Option<String> = db::table("system_configs")
        .filter(col("key").eq("site_settings"))
        .value("value")
        .await?;

    Ok(decode(stored.as_deref()))
}

fn decode(stored: Option<&str>) -> Value {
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
    if let Some(stored) = stored.and_then(|value| serde_json::from_str::<Value>(value).ok()) {
        for (key, default) in settings.as_object_mut().expect("site settings are an object") {
            if let Some(value) = stored.get(key).and_then(Value::as_str) {
                *default = Value::String(value.to_owned());
            }
        }
    }

    settings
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
    let settings = edit(|settings| {
        settings["contact_zalo"] = json!(form.contact_zalo.trim());
        settings["contact_email"] = json!(form.contact_email.trim());
        settings["site_name"] = json!(form.site_name.trim());
        settings["seo_description"] = json!(form.seo_description.trim());
    })
    .await?
    .0;
    Ok(response(settings))
}

#[laravel::input]
#[validate(authenticated)]
pub struct UploadImage {
    #[validate(required, image, max_kilobytes(5120))]
    image: UploadedFile,
}

pub async fn upload(admin: Authenticated<User>, form: ValidRequest<UploadImage>) -> laravel::Result<Json<Value>> {
    super::system_config::ensure_admin(&admin)?;
    let asset = form.request().route("asset").unwrap_or_default();
    if !["logo_light", "favicon", "social_share_image", "loading_image"].contains(&asset) {
        return Err(laravel::abort_with(400, "Loại hình ảnh không hợp lệ."));
    }
    let ext = form
        .image
        .extension()
        .filter(|ext| ["jpg", "jpeg", "png", "webp", "gif"].contains(ext))
        .ok_or_else(|| laravel::abort_with(422, "Định dạng hình ảnh không hợp lệ."))?;
    let filename = format!(
        "{asset}_{}_{}.{ext}",
        laravel::now().format("%Y%m%d%H%M%S"),
        laravel::str::random(10)
    );
    let disk = storage::disk("public")?;
    let path = form.image.store_as("branding", filename).disk("public").await?;
    let updated = edit(|settings| settings[asset] = json!(format!("/storage/{path}"))).await;
    let (settings, previous) = match updated {
        Ok(values) => values,
        Err(error) => {
            if let Err(cleanup) = disk.delete(&path).await {
                laravel::report(cleanup);
            }
            return Err(error);
        }
    };
    if let Some(filename) = previous[asset]
        .as_str()
        .and_then(|url| url.strip_prefix("/storage/branding/"))
        .filter(|filename| {
            !filename.is_empty()
                && filename
                    .bytes()
                    .all(|byte| byte.is_ascii_alphanumeric() || b"_.-".contains(&byte))
                && !filename.starts_with('.')
        })
    {
        if let Err(error) = disk.delete(&format!("branding/{filename}")).await {
            laravel::report(error);
        }
    }
    Ok(response(settings))
}

async fn edit(change: impl FnOnce(&mut Value) + Send) -> laravel::Result<(Value, Value)> {
    db::transaction(async |_| {
        db::table("system_configs")
            .upsert(
                [values! {
                    key: "site_settings", value: "{}",
                    description: "Cấu hình liên hệ và thông tin website",
                    created_at: laravel::now(), updated_at: laravel::now(),
                }],
                ["key"],
                ["key"],
            )
            .await?;
        let row = db::table("system_configs").filter(col("key").eq("site_settings"));
        let stored: Option<String> = row.clone().lock_for_update().value("value").await?;
        let previous = decode(stored.as_deref());
        let mut settings = previous.clone();
        change(&mut settings);
        row.update(values! { value: settings.to_string(), updated_at: laravel::now() })
            .await?;
        Ok((settings, previous))
    })
    .await
}

fn response(settings: Value) -> Json<Value> {
    Json(json!({"success": true, "data": settings, "message": "The request has succeeded."}))
}

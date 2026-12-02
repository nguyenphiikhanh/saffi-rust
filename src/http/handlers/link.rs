use laravel::db::{self, Json as DbJson, col};
use laravel::model::create;
use laravel::prelude::*;
use laravel::validation::ValidRequest;
use serde_json::{Value, json};

use crate::models::{LinkGeneration, User};

#[laravel::input]
#[validate(authenticated)]
pub struct LinkConvert {
    #[serde(rename = "originalLink")]
    #[validate(required)]
    original_link: String,
    #[serde(rename = "type")]
    link_type: Option<i32>,
}

pub async fn convert(
    Authenticated(user): Authenticated<User>,
    form: ValidRequest<LinkConvert>,
) -> laravel::Result<Json<Value>> {
    let link_type = form.link_type.unwrap_or(1);
    if !(1..=4).contains(&link_type) {
        return Err(laravel::abort(422));
    }
    if link_type != 2 {
        // Shopee and ShopeeFood are ported separately because they use Shopee's admin cookie.
        return Err(laravel::abort(501));
    }

    let app_config = laravel::config();
    let config = app_config.section::<crate::config::services::TikTokAffiliate>();
    let (Some(base_api), Some(creator), Some(api_key)) = (
        config.base_api.as_deref().filter(|value| !value.trim().is_empty()),
        config.creator.as_deref().filter(|value| !value.trim().is_empty()),
        config.api_key.as_deref().filter(|value| !value.trim().is_empty()),
    ) else {
        return Err(laravel::abort(503));
    };

    let sub_id = unique_sub_id().await?;
    let base_api = base_api.trim_end_matches('/');
    let endpoint = if base_api.ends_with("/partner/tiktok/affiliate") {
        format!("{base_api}/product-links")
    } else {
        format!("{base_api}/partner/tiktok/affiliate/product-links")
    };
    let response = laravel::http::client::post(endpoint)
        .header("Accept", "application/json")
        .header("X-Riohub-Api-Key", api_key)
        .json(&json!({
            "product_url": form.original_link,
            "creator_username": creator,
            "sub_id": sub_id,
        }))
        .await?;
    if !response.successful() {
        return Err(laravel::abort(502));
    }

    let payload = response.json::<Value>()?;
    let Some(affiliate_link) = payload.get("affiliate_link").and_then(Value::as_str) else {
        return Err(laravel::abort(502));
    };
    let affiliate_link = affiliate_link.to_owned();
    let sub_id = payload
        .get("sub_id")
        .and_then(Value::as_str)
        .filter(|value| !value.trim().is_empty())
        .unwrap_or(&sub_id)
        .to_owned();
    let product = payload.get("product").cloned().filter(|value| !value.is_null());
    let product_info = product.clone().unwrap_or_else(|| json!({}));
    let commission = product
        .as_ref()
        .and_then(|product| product.pointer("/commission/amount"))
        .and_then(commission_amount)
        .unwrap_or(0);
    let product_link = product
        .as_ref()
        .and_then(|product| product.get("detail_link"))
        .and_then(Value::as_str)
        .unwrap_or(&affiliate_link);
    let product_name = product
        .as_ref()
        .and_then(|product| product.get("title"))
        .and_then(Value::as_str)
        .unwrap_or("");
    let image_url = product
        .as_ref()
        .and_then(|product| product.get("main_image_url"))
        .and_then(Value::as_str)
        .unwrap_or("");
    let (commission_min_rate, commission_max_rate) = tiktok_commission_range().await?;

    create!(LinkGeneration {
        user_id: user.id,
        origin_link: form.original_link.clone(),
        affiliate_link: affiliate_link.clone(),
        sub_id: Some(sub_id),
        r#type: 2,
        product_info: Some(DbJson(product_info)),
    })
    .await?;

    Ok(Json(json!({
        "success": true,
        "data": {
            "originalLink": form.original_link,
            "affiliateLink": affiliate_link,
            "productInfo": {
                "productLink": product_link,
                "productName": product_name,
                "imageUrl": image_url,
                "commission": commission,
                "commission_min_rate": commission_min_rate,
                "commission_max_rate": commission_max_rate,
            }
        },
        "message": "The request has succeeded."
    })))
}

fn commission_amount(value: &Value) -> Option<i64> {
    let amount = value
        .as_str()
        .map(str::to_owned)
        .or_else(|| value.as_f64().map(|n| n.to_string()))?;
    amount
        .split('-')
        .next_back()
        .map(str::trim)
        .and_then(|value| value.trim_end_matches('%').parse::<f64>().ok())
        .map(|value| value.round() as i64)
}

async fn tiktok_commission_range() -> laravel::Result<(f64, f64)> {
    let stored: Option<String> = db::table("system_configs")
        .filter(col("key").eq("commission_settings"))
        .value("value")
        .await?;
    let settings = stored
        .and_then(|value| serde_json::from_str::<Value>(&value).ok())
        .unwrap_or(Value::Null);
    let min_rate = settings
        .pointer("/tiktok/rank_rates/silver")
        .and_then(Value::as_f64)
        .unwrap_or(60.0);
    let max_rate = settings
        .pointer("/tiktok/rank_rates/obsidian")
        .and_then(Value::as_f64)
        .unwrap_or(80.0)
        + settings
            .pointer("/tiktok/sale_day_bonus")
            .and_then(Value::as_f64)
            .unwrap_or(10.0);
    Ok((min_rate, max_rate))
}

async fn unique_sub_id() -> laravel::Result<String> {
    loop {
        let candidate = laravel::str::random(8);
        if LinkGeneration::first_where(LinkGeneration::sub_id.eq(Some(candidate.clone())))
            .await?
            .is_none()
        {
            return Ok(candidate);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::commission_amount;
    use serde_json::json;

    #[test]
    fn commission_uses_the_maximum_range_value() {
        assert_eq!(commission_amount(&json!("5%-12.4%")), Some(12));
        assert_eq!(commission_amount(&json!("8.5")), Some(9));
        assert_eq!(commission_amount(&json!("")), None);
    }
}

use std::collections::BTreeMap;
use std::fmt::Write as _;
use std::time::Duration;

use laravel::db::Json as DbJson;
use laravel::http::client;
use laravel::model::create;
use laravel::prelude::*;
use ring::hmac;
use serde_json::{Value, json};

use super::{commission_config::range as commission_range, link::unique_sub_id};
use crate::config::services::LazadaAffiliate;
use crate::models::LinkGeneration;

const SDK: &str = "lazop-sdk-php-20180422";

pub(super) async fn convert(user_id: i64, original_link: &str) -> laravel::Result<Json<Value>> {
    let app_config = laravel::config();
    let config = app_config.section::<LazadaAffiliate>();
    let sub_id = unique_sub_id().await?;
    let links = request(
        config,
        "/marketing/getlink",
        [
            ("inputType", "url".to_owned()),
            ("inputValue", original_link.to_owned()),
            ("subAffId", sub_id.clone()),
        ],
        true,
    )
    .await?;
    let item = links
        .pointer("/result/data/urlBatchGetLinkInfoList/0")
        .ok_or_else(|| laravel::abort_with(422, "Lazada chưa trả về liên kết hoàn tiền."))?;
    let product_id = item
        .get("productId")
        .and_then(product_id_value)
        .or_else(|| product_id_from_url(original_link).map(str::to_owned))
        .ok_or_else(|| laravel::abort_with(422, "Không tìm thấy sản phẩm Lazada."))?;
    let affiliate_link = ["regularPromotionLink", "offerPromotionLink"]
        .iter()
        .find_map(|field| item.get(*field).and_then(Value::as_str).filter(|link| !link.is_empty()))
        .ok_or_else(|| laravel::abort(502))?;

    let cache = laravel::cache::memo()?;
    let product: Value = cache
        .remember(
            &format!("saffi-rust:lazada:product:{product_id}"),
            Duration::from_secs(3 * 60 * 60),
            async || {
                let feed = request(
                    config,
                    "/marketing/product/feed",
                    [
                        ("offerType", "1".to_owned()),
                        ("productIds", json!([product_id]).to_string()),
                        ("page", "1".to_owned()),
                        ("limit", "10".to_owned()),
                    ],
                    false,
                )
                .await?;
                Ok(feed.pointer("/result/data/0").cloned().unwrap_or(Value::Null))
            },
        )
        .await?;

    let (commission_min_rate, commission_max_rate) = commission_range("lazada").await?;
    create!(LinkGeneration {
        user_id,
        sub_id: Some(sub_id),
        r#type: 3,
        origin_link: original_link,
        affiliate_link,
        product_info: (!product.is_null()).then(|| DbJson(product.clone())),
    })
    .await?;

    Ok(Json(json!({
        "success": true,
        "data": {
            "originalLink": original_link,
            "affiliateLink": affiliate_link,
            "productInfo": {
                "productLink": affiliate_link,
                "productName": product.get("productName").and_then(Value::as_str).unwrap_or(""),
                "imageUrl": product.pointer("/pictures/0").and_then(Value::as_str).unwrap_or(""),
                "commission": product.get("totalCommissionAmount").filter(|value| !value.is_null()).cloned().unwrap_or(json!(0)),
                "commission_min_rate": commission_min_rate,
                "commission_max_rate": commission_max_rate,
            }
        },
        "message": "The request has succeeded."
    })))
}

pub(super) async fn request<const N: usize>(
    config: &LazadaAffiliate,
    path: &str,
    fields: [(&str, String); N],
    post: bool,
) -> laravel::Result<Value> {
    let (Some(api_url), Some(app_key), Some(secret), Some(token)) = (
        configured(&config.api_url),
        configured(&config.app_key),
        configured(&config.app_secret),
        configured(&config.user_token),
    ) else {
        return Err(laravel::abort(503));
    };

    let mut fields = BTreeMap::from(fields);
    fields.insert("userToken", token.to_owned());
    let mut system = BTreeMap::from([
        ("app_key", app_key.to_owned()),
        ("sign_method", "sha256".to_owned()),
        ("timestamp", laravel::now().timestamp().as_millisecond().to_string()),
        ("partner_id", SDK.to_owned()),
    ]);
    let mut signed = system.clone();
    signed.extend(fields.clone());
    system.insert("sign", sign(path, &signed, secret));
    let endpoint = format!("{}{path}", api_url.trim_end_matches('/'));
    let response = if post {
        let boundary = format!("saffi-{}", laravel::str::random(32));
        let mut body = String::new();
        for (name, value) in fields {
            let _ = write!(
                body,
                "--{boundary}\r\nContent-Disposition: form-data; name=\"{name}\"\r\n\r\n{value}\r\n"
            );
        }
        let _ = write!(body, "--{boundary}--\r\n");
        client::post(endpoint)
            .user_agent(SDK)
            .query(system)
            .body(body, format!("multipart/form-data; boundary={boundary}"))
            .await
    } else {
        system.extend(fields);
        client::get(endpoint).user_agent(SDK).query(system).await
    }
    .map_err(|_| laravel::abort(502))?;
    if !response.successful() {
        return Err(laravel::abort(502));
    }
    let payload = response.json::<Value>().map_err(|_| laravel::abort(502))?;
    if let Some(code) = payload.get("code") {
        if code.as_str() != Some("0") && code.as_i64() != Some(0) {
            return Err(laravel::abort(502));
        }
    }
    Ok(payload)
}

fn configured(value: &Option<String>) -> Option<&str> {
    value.as_deref().map(str::trim).filter(|value| !value.is_empty())
}

fn sign(path: &str, fields: &BTreeMap<&str, String>, secret: &str) -> String {
    let mut input = path.to_owned();
    for (key, value) in fields {
        input.push_str(key);
        input.push_str(value);
    }
    let key = hmac::Key::new(hmac::HMAC_SHA256, secret.as_bytes());
    let digest = hmac::sign(&key, input.as_bytes());
    let mut signature = String::new();
    for byte in digest.as_ref() {
        let _ = write!(signature, "{byte:02X}");
    }
    signature
}

fn product_id_value(value: &Value) -> Option<String> {
    value
        .as_str()
        .filter(|value| !value.is_empty() && *value != "0")
        .map(str::to_owned)
        .or_else(|| value.as_u64().filter(|value| *value > 0).map(|value| value.to_string()))
}

fn product_id_from_url(url: &str) -> Option<&str> {
    for (index, _) in url.match_indices('i') {
        let rest = &url[index + 1..];
        let product_len = rest.bytes().take_while(u8::is_ascii_digit).count();
        if product_len == 0 {
            continue;
        }
        if let Some(sku) = rest[product_len..].strip_prefix("-s") {
            let sku_len = sku.bytes().take_while(u8::is_ascii_digit).count();
            if sku_len > 0 && sku[sku_len..].starts_with(".html") {
                return Some(&rest[..product_len]);
            }
        }
    }
    None
}

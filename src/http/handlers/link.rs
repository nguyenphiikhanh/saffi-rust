use std::time::Duration;

use laravel::cache::Repository;
use laravel::db::{self, Json as DbJson, col};
use laravel::model::create;
use laravel::prelude::*;
use laravel::validation::ValidRequest;
use serde_json::{Value, json};

use super::commission_config::range as commission_range;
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
    convert_for_user(&user, &form).await
}

pub async fn convert_web(user: Authenticated<User>, form: ValidRequest<LinkConvert>) -> laravel::Result<Json<Value>> {
    convert_for_user(&user, &form).await
}

pub(super) async fn enabled_platforms() -> laravel::Result<Value> {
    let stored: Option<String> = db::table("system_configs")
        .filter(col("key").eq("platforms_status"))
        .value("value")
        .await?;
    Ok(stored
        .and_then(|value| serde_json::from_str(&value).ok())
        .unwrap_or_else(|| json!({"shopee": true, "tiktok": true, "lazada": false, "shopeefood": true})))
}

async fn convert_for_user(user: &User, form: &LinkConvert) -> laravel::Result<Json<Value>> {
    let link_type = form.link_type.unwrap_or(1);
    if !(1..=4).contains(&link_type) {
        return Err(laravel::abort(422));
    }
    let platform = match link_type {
        1 => "shopee",
        2 => "tiktok",
        3 => "lazada",
        4 => "shopeefood",
        _ => unreachable!(),
    };
    let enabled = enabled_platforms().await?;
    if !enabled.get(platform).and_then(Value::as_bool).unwrap_or(false) {
        return Err(laravel::abort_with(422, "Sàn hiện chưa mở chuyển đổi liên kết."));
    }
    if link_type == 1 {
        return convert_shopee(user.id, &form.original_link).await;
    }
    if link_type == 4 {
        return convert_shopeefood(user.id, &form.original_link).await;
    }
    if link_type == 3 {
        return super::lazada::convert(user.id, &form.original_link).await;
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
    let (commission_min_rate, commission_max_rate) = commission_range("tiktok").await?;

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

async fn convert_shopee(user_id: i64, original_link: &str) -> laravel::Result<Json<Value>> {
    let app_config = laravel::config();
    let config = app_config.section::<crate::config::services::ShopeeAffiliate>();
    let Some(fetch_api) = config
        .fetch_product_api
        .as_deref()
        .filter(|value| !value.trim().is_empty())
    else {
        return Err(laravel::abort(503));
    };
    let Some(fetch_api_key) = config
        .fetch_product_api_key
        .as_deref()
        .filter(|value| !value.trim().is_empty())
    else {
        return Err(laravel::abort(503));
    };
    let Some(affiliate_id) = config.affiliate_id.as_deref().filter(|value| !value.trim().is_empty()) else {
        return Err(laravel::abort(503));
    };

    let cache = laravel::cache::memo()?;
    let product_info = shopee_product_info(&cache, fetch_api, fetch_api_key, original_link).await?;
    let product_link = product_info
        .get("productLink")
        .and_then(Value::as_str)
        .unwrap_or(original_link);
    let Some((shop_id, product_id)) = parse_shopee_url(product_link) else {
        return Err(laravel::abort(422));
    };
    let sub_id = unique_sub_id().await?;
    let blacklist = is_blacklisted(user_id).await?;
    let fallback_affiliate_id = if blacklist {
        config.blacklist_affiliate_id.as_deref().unwrap_or_default()
    } else {
        affiliate_id
    };
    let fallback_link = format!(
        "https://s.shopee.vn/an_redir?origin_link={}&affiliate_id={}&sub_id={}",
        url_encode(&format!("https://shopee.vn/opaanlp/{shop_id}/{product_id}")),
        url_encode(fallback_affiliate_id),
        url_encode(&sub_id),
    );
    // PHP prefers Shopee's short link, but falls back to an an_redir URL on any batch failure.
    let affiliate_link = batch_shopee_link(&cache, original_link, &sub_id, blacklist)
        .await
        .ok()
        .flatten()
        .unwrap_or(fallback_link);
    let (commission_min_rate, commission_max_rate) = commission_range("shopee").await?;

    create!(LinkGeneration {
        user_id,
        origin_link: original_link.to_owned(),
        affiliate_link: affiliate_link.clone(),
        sub_id: Some(sub_id),
        r#type: 1,
        product_info: Some(DbJson(product_info.clone())),
    })
    .await?;

    Ok(Json(json!({
        "success": true,
        "data": {
            "originalLink": original_link,
            "affiliateLink": affiliate_link,
            "productInfo": {
                "productLink": product_info.get("productLink").and_then(Value::as_str).unwrap_or(""),
                "productName": product_info.get("productName").and_then(Value::as_str).unwrap_or(""),
                "imageUrl": product_info.get("imageUrl").and_then(Value::as_str).unwrap_or(""),
                "commission": product_info.get("commission").cloned().unwrap_or(json!(0)),
                "commission_min_rate": commission_min_rate,
                "commission_max_rate": commission_max_rate,
            }
        },
        "message": "The request has succeeded."
    })))
}

async fn convert_shopeefood(user_id: i64, original_link: &str) -> laravel::Result<Json<Value>> {
    let cache = laravel::cache::memo()?;
    let sub_id = unique_sub_id().await?;
    let blacklist = is_blacklisted(user_id).await?;
    let Some(affiliate_link) = batch_shopee_link(&cache, original_link, &sub_id, blacklist).await? else {
        return Err(laravel::abort(503));
    };

    create!(LinkGeneration {
        user_id,
        origin_link: original_link.to_owned(),
        affiliate_link: affiliate_link.clone(),
        sub_id: Some(sub_id),
        r#type: 4,
        product_info: None,
    })
    .await?;

    Ok(Json(json!({
        "success": true,
        "data": {
            "originalLink": original_link,
            "affiliateLink": affiliate_link,
            "productInfo": null,
        },
        "message": "The request has succeeded."
    })))
}

async fn shopee_product_info(
    cache: &Repository,
    endpoint: &str,
    api_key: &str,
    original_link: &str,
) -> laravel::Result<Value> {
    let request = || async {
        let response = laravel::http::client::get(endpoint)
            .header("Accept", "application/json")
            .header("X-API-Key", api_key)
            .query([("url", original_link)])
            .await?;
        if !response.successful() {
            return Err(laravel::abort(502));
        }
        let payload = response.json::<Value>()?;
        payload.get("productInfo").cloned().ok_or_else(|| laravel::abort(502))
    };

    if let Some((shop_id, product_id)) = parse_shopee_url(original_link) {
        // Keep Rust's JSON cache representation separate from PHP's serialized values.
        let key = format!("saffi-rust:shopee:{shop_id}:{product_id}");
        return cache.remember(&key, Duration::from_secs(3 * 60 * 60), request).await;
    }
    request().await
}

async fn batch_shopee_link(
    cache: &Repository,
    original_link: &str,
    sub_id: &str,
    blacklist: bool,
) -> laravel::Result<Option<String>> {
    let app_config = laravel::config();
    let config = app_config.section::<crate::config::services::ShopeeAffiliate>();
    let Some(base_api) = config.base_api.as_deref().filter(|value| !value.trim().is_empty()) else {
        return Ok(None);
    };
    let rust_cookie_key = if blacklist {
        "saffi-rust:shopee-blacklist:cookie"
    } else {
        "saffi-rust:shopee:cookie"
    };
    let legacy_cookie_key = if blacklist {
        "shopee-blacklist:cookie"
    } else {
        "shopee:cookie"
    };
    let mut cookie_data = cache.get::<Value>(rust_cookie_key).await.ok().flatten();
    if cookie_data.is_none() {
        // A legacy cookie can be read only when its cache driver stored JSON, not PHP serialize().
        cookie_data = cache.get::<Value>(legacy_cookie_key).await.ok().flatten();
    }
    if cookie_data
        .as_ref()
        .and_then(|value| value.get("cookie"))
        .and_then(Value::as_str)
        .is_none_or(str::is_empty)
    {
        cookie_data = cache.get::<Value>("saffi-rust:shopee:cookie").await.ok().flatten();
        if cookie_data.is_none() {
            cookie_data = cache.get::<Value>("shopee:cookie").await.ok().flatten();
        }
    }
    let Some(cookie) = cookie_data
        .as_ref()
        .and_then(|value| value.get("cookie"))
        .and_then(Value::as_str)
        .filter(|value| !value.is_empty())
    else {
        return Ok(None);
    };

    let params = [json!({"originalLink": original_link, "advancedLinkParams": {"subId1": sub_id}})];
    let Some(payload) = send_shopee_batch(base_api, cookie, &params).await? else {
        return Ok(None);
    };
    let Some(item) = payload.pointer("/data/batchCustomLink/0") else {
        return Ok(None);
    };
    if item.get("failCode").and_then(Value::as_i64) != Some(0) {
        return Ok(None);
    }
    Ok(item.get("shortLink").and_then(Value::as_str).map(str::to_owned))
}

pub(super) async fn batch_replace(params: &[Value]) -> laravel::Result<Vec<Value>> {
    let cache = laravel::cache::memo()?;
    let mut cookie_data = super::system_config::read_cookie(&cache, true).await;
    if cookie_data.is_none() {
        cookie_data = super::system_config::read_cookie(&cache, false).await;
    }
    let cookie = cookie_data
        .as_ref()
        .filter(|data| {
            data.get("expires_at")
                .and_then(Value::as_i64)
                .is_none_or(|expires| expires > laravel::now().timestamp().as_second() + 86400)
        })
        .and_then(|data| data.get("cookie"))
        .and_then(Value::as_str)
        .filter(|value| !value.is_empty())
        .ok_or_else(|| {
            laravel::abort_with(
                500,
                "Không thể thay link Shopee. Cookie chưa được cài đặt hoặc đã hết hạn.",
            )
        })?;
    let app = laravel::config();
    let base_api = app
        .section::<crate::config::services::ShopeeAffiliate>()
        .base_api
        .as_deref()
        .filter(|value| !value.trim().is_empty())
        .ok_or_else(|| laravel::abort(503))?;
    send_shopee_batch(base_api, cookie, params)
        .await?
        .and_then(|payload| {
            payload
                .pointer("/data/batchCustomLink")
                .and_then(Value::as_array)
                .cloned()
        })
        .ok_or_else(|| laravel::abort(500))
}

async fn send_shopee_batch(base_api: &str, cookie: &str, params: &[Value]) -> laravel::Result<Option<Value>> {
    let endpoint = format!("{}/gql?q=batchCustomLink", base_api.trim_end_matches('/'));
    let graphql = "query batchGetCustomLink($linkParams: [CustomLinkParam!], $sourceCaller: SourceCaller) { batchCustomLink(linkParams: $linkParams, sourceCaller: $sourceCaller) { shortLink longLink failCode } }";
    let response = laravel::http::client::post(endpoint)
        .header("accept", "*/*")
        .header("user-agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Safari/537.36")
        .header("sec-fetch-dest", "empty")
        .header("sec-fetch-site", "same-origin")
        .header("sec-ch-ua", "\"Google Chrome\";v=\"149\", \"Chromium\";v=\"149\", \"Not)A;Brand\";v=\"24\"")
        .header("content-type", "application/json")
        .header("cookie", cookie)
        .json(&json!({
            "operationName": "batchGetCustomLink",
            "query": graphql,
            "variables": {
                "linkParams": params,
                "sourceCaller": "CUSTOM_LINK_CALLER",
            }
        }))
        .await?;
    if !response.successful() {
        return Ok(None);
    }
    Ok(Some(response.json::<Value>()?))
}

async fn is_blacklisted(user_id: i64) -> laravel::Result<bool> {
    let user_id: Option<i64> = db::table("commission_blacklist_users")
        .filter(col("user_id").eq(user_id))
        .value("user_id")
        .await?;
    Ok(user_id.is_some())
}

fn parse_shopee_url(url: &str) -> Option<(String, String)> {
    let lower = url.to_ascii_lowercase();
    if let Some(start) = lower.find("/product/") {
        let ids = lower[start + "/product/".len()..]
            .split('/')
            .take(2)
            .collect::<Vec<_>>();
        if ids.len() == 2 && ids[0].chars().all(|ch| ch.is_ascii_digit()) {
            return Some((ids[0].to_owned(), digit_prefix(ids[1])?.to_owned()));
        }
    }
    let marker = lower.find("-i.")? + 3;
    let ids = lower[marker..].split('.').take(2).collect::<Vec<_>>();
    let shop_id = ids.first()?;
    let product_id = digit_prefix(ids.get(1).copied()?)?;
    if shop_id.is_empty() || !shop_id.chars().all(|ch| ch.is_ascii_digit()) {
        return None;
    }
    Some(((*shop_id).to_owned(), product_id.to_owned()))
}

fn digit_prefix(value: &str) -> Option<&str> {
    let length = value
        .chars()
        .take_while(|ch| ch.is_ascii_digit())
        .map(char::len_utf8)
        .sum::<usize>();
    (length > 0).then_some(&value[..length])
}

pub(super) fn url_encode(value: &str) -> String {
    let mut encoded = String::with_capacity(value.len());
    for byte in value.bytes() {
        if byte.is_ascii_alphanumeric() || matches!(byte, b'-' | b'_' | b'.' | b'~') {
            encoded.push(byte as char);
        } else {
            use std::fmt::Write as _;
            let _ = write!(encoded, "%{byte:02X}");
        }
    }
    encoded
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

pub(super) async fn unique_sub_id() -> laravel::Result<String> {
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
    use super::{commission_amount, parse_shopee_url, url_encode};
    use serde_json::json;

    #[test]
    fn commission_uses_the_maximum_range_value() {
        assert_eq!(commission_amount(&json!("5%-12.4%")), Some(12));
        assert_eq!(commission_amount(&json!("8.5")), Some(9));
        assert_eq!(commission_amount(&json!("")), None);
    }

    #[test]
    fn parses_both_supported_shopee_product_urls() {
        assert_eq!(
            parse_shopee_url("https://shopee.vn/product/1499299156/50363679438?x=1"),
            Some(("1499299156".to_owned(), "50363679438".to_owned()))
        );
        assert_eq!(
            parse_shopee_url("https://shopee.vn/name-i.1499299156.50363679438?x=1"),
            Some(("1499299156".to_owned(), "50363679438".to_owned()))
        );
    }

    #[test]
    fn fallback_query_values_are_percent_encoded() {
        assert_eq!(
            url_encode("https://shopee.vn/opaanlp/1/2"),
            "https%3A%2F%2Fshopee.vn%2Fopaanlp%2F1%2F2"
        );
    }
}

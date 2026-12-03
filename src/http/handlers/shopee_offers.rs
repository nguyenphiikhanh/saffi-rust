use laravel::http::client;
use laravel::prelude::*;
use serde_json::{Value, json};

use crate::config::services::ShopeeAffiliate;

#[laravel::query]
pub struct OfferQuery {
    page: Option<u64>,
    keyword: Option<String>,
}

pub async fn index(Query(query): Query<OfferQuery>) -> laravel::Result<Json<Value>> {
    let config = laravel::config();
    let endpoint = config
        .section::<ShopeeAffiliate>()
        .api_handle_url
        .as_deref()
        .filter(|url| !url.trim().is_empty())
        .ok_or_else(|| laravel::abort(503))?;

    let response = client::post(endpoint)
        .header("Accept", "application/json")
        .json(&json!({
            "api_type": "productOfferV2",
            "params": {
                "page": query.page.unwrap_or(1),
                "limit": 20,
                "keyword": query.keyword,
                "sortType": 5,
                "listType": 1,
            }
        }))
        .await
        .map_err(|_| laravel::abort(500))?;
    let offers = if response.successful() {
        response.json::<Value>()?.pointer("/data/data/productOfferV2").cloned()
    } else {
        None
    };

    Ok(Json(json!({
        "success": true,
        "data": offers,
        "message": "The request has succeeded."
    })))
}

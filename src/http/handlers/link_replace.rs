use laravel::prelude::*;
use laravel::validation::{Valid, ValidRequest};
use serde_json::{Value, json};

use super::{link, system_config};
use crate::{config::services::ZaloBot, models::User};

#[laravel::input]
#[validate(anyone)]
pub struct ReplaceText {
    text: String,
}

pub async fn admin(admin: Authenticated<User>, Valid(form): Valid<ReplaceText>) -> laravel::Result<Json<Value>> {
    system_config::ensure_admin(&admin)?;
    replace(&form.text).await
}

pub async fn bot(form: ValidRequest<ReplaceText>) -> laravel::Result<Response> {
    let app = laravel::config();
    let configured = app
        .section::<ZaloBot>()
        .api_key
        .as_deref()
        .filter(|key| !key.is_empty());
    let supplied = form.request().header("X-API-KEY");
    let valid = match (configured, supplied) {
        (Some(key), Some(value)) => {
            let comparison = ring::hmac::Key::new(ring::hmac::HMAC_SHA256, key.as_bytes());
            let expected = ring::hmac::sign(&comparison, key.as_bytes());
            ring::hmac::verify(&comparison, value.as_bytes(), expected.as_ref()).is_ok()
        }
        _ => false,
    };
    if !valid {
        return Ok((
            StatusCode::UNAUTHORIZED,
            Json(json!({
                "success": false, "message": "Unauthorized: Invalid or missing API Key"
            })),
        )
            .into_response());
    }
    Ok(replace(&form.text).await?.into_response())
}

async fn replace(text: &str) -> laravel::Result<Json<Value>> {
    const PREFIX: &str = "https://s.shopee.vn/";
    let mut matches = Vec::new();
    for (offset, _) in text.match_indices(PREFIX) {
        let suffix = &text[offset + PREFIX.len()..];
        let len = suffix.bytes().take_while(u8::is_ascii_alphanumeric).count();
        if len > 0 {
            matches.push((offset, offset + PREFIX.len() + len));
        }
    }

    let mut output = String::with_capacity(text.len());
    let mut start = 0;
    for batch in matches.chunks(5) {
        let params: Vec<_> = batch
            .iter()
            .map(|&(from, to)| json!({"originalLink": &text[from..to], "advancedLinkParams": {}}))
            .collect();
        let replacements = link::batch_replace(&params).await?;
        for (index, &(from, to)) in batch.iter().enumerate() {
            output.push_str(&text[start..from]);
            let replacement = replacements
                .get(index)
                .and_then(|item| item.get("shortLink"))
                .and_then(Value::as_str)
                .filter(|value| !value.is_empty())
                .unwrap_or(&text[from..to]);
            output.push_str(replacement);
            start = to;
        }
    }
    output.push_str(&text[start..]);
    Ok(Json(
        json!({"success":true,"data":{"text":output},"message":"The request has succeeded."}),
    ))
}

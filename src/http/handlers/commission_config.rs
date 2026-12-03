use laravel::db::{self, col, values};
use laravel::prelude::*;
use laravel::validation::ValidRequest;
use serde_json::{Map, Value, json};

use super::system_config::ensure_admin;
use crate::models::User;

const KEY: &str = "commission_settings";
const PLATFORMS: [&str; 3] = ["shopee", "tiktok", "lazada"];
const RATES: [(&str, f64); 3] = [("silver", 60.0), ("gold", 70.0), ("obsidian", 80.0)];

#[laravel::input]
#[validate(authenticated)]
pub struct CommissionInput {
    settings: Value,
}

pub async fn show(admin: Authenticated<User>) -> laravel::Result<Json<Value>> {
    ensure_admin(&admin)?;
    Ok(response(load().await?))
}

pub async fn update(admin: Authenticated<User>, input: ValidRequest<CommissionInput>) -> laravel::Result<Response> {
    ensure_admin(&admin)?;
    let (settings, errors) = normalize(&input.settings, true);
    if !errors.is_empty() {
        return Ok((
            StatusCode::UNPROCESSABLE_ENTITY,
            Json(json!({
                "message": "The given data was invalid.",
                "errors": errors,
            })),
        )
            .into_response());
    }

    db::table("system_configs")
        .upsert(
            [values! {
                key: KEY,
                value: settings.to_string(),
                description: "Cấu hình tỷ lệ hoàn tiền theo từng sàn",
                created_at: laravel::now(),
                updated_at: laravel::now(),
            }],
            ["key"],
            ["value", "description", "updated_at"],
        )
        .await?;
    Ok(response(settings).into_response())
}

pub(super) async fn range(platform: &str) -> laravel::Result<(f64, f64)> {
    let settings = load().await?;
    let config = settings.get(platform).unwrap_or(&settings["shopee"]);
    Ok((
        config["rank_rates"]["silver"].as_f64().unwrap_or(60.0),
        config["rank_rates"]["obsidian"].as_f64().unwrap_or(80.0) + config["sale_day_bonus"].as_f64().unwrap_or(10.0),
    ))
}

pub(super) async fn load() -> laravel::Result<Value> {
    let stored: Option<String> = db::table("system_configs")
        .filter(col("key").eq(KEY))
        .value("value")
        .await?;
    let settings = stored
        .and_then(|json| serde_json::from_str(&json).ok())
        .unwrap_or(Value::Null);
    Ok(normalize(&settings, false).0)
}

fn normalize(settings: &Value, validate: bool) -> (Value, Map<String, Value>) {
    let mut output = Map::new();
    let mut errors = Map::new();
    for platform in PLATFORMS {
        let mut normalized = Map::new();
        let mut rates = Map::new();
        for (rank, default) in RATES {
            let path = format!("/{platform}/rank_rates/{rank}");
            rates.insert(
                rank.to_owned(),
                percent(settings, &path, default, validate, &mut errors),
            );
        }
        normalized.insert("rank_rates".to_owned(), Value::Object(rates));
        let (fee, tax) = if platform == "shopee" { (0.98, 10.0) } else { (0.0, 0.0) };
        for (field, default) in [("sale_day_bonus", 10.0), ("service_fee", fee), ("tax", tax)] {
            let path = format!("/{platform}/{field}");
            normalized.insert(
                field.to_owned(),
                percent(settings, &path, default, validate, &mut errors),
            );
        }
        output.insert(platform.to_owned(), Value::Object(normalized));
    }
    (Value::Object(output), errors)
}

fn percent(settings: &Value, path: &str, default: f64, validate: bool, errors: &mut Map<String, Value>) -> Value {
    let number = settings
        .pointer(path)
        .and_then(|value| value.as_f64().or_else(|| value.as_str()?.trim().parse::<f64>().ok()))
        .filter(|number| number.is_finite());

    if validate && !number.is_some_and(|number| (0.0..=100.0).contains(&number)) {
        let key = format!("settings{}", path.replace('/', "."));
        errors.insert(
            key.clone(),
            json!([format!("The {key} field must be a number between 0 and 100.")]),
        );
    }
    json!(number.unwrap_or(default))
}

fn response(data: Value) -> Json<Value> {
    Json(json!({"success": true, "data": data, "message": "The request has succeeded."}))
}

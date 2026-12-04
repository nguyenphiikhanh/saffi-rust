use std::collections::BTreeMap;

use laravel::db::{self, col, values};
use laravel::model::create;
use laravel::prelude::*;
use laravel::queue::{Queueable, job};
use laravel::time::{
    Dates, Timestamp,
    civil::{Date, DateTime},
};
use laravel::validation::ValidRequest;
use ring::hmac;
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};

use super::{commission_config, lazada, system_config};
use crate::{
    config::services::{AppTimezone, LazadaAffiliate, ResendTracking, TikTokAffiliate},
    models::{EmailTemplate, LinkGeneration, User, Wallet, WalletTransaction},
};

#[laravel::input]
#[validate(authenticated)]
pub struct ImportOrders {
    data: Option<Vec<Value>>,
}

#[laravel::input]
#[validate(authenticated)]
pub struct SyncMonth {
    month: String,
}

pub async fn import(admin: Authenticated<User>, form: ValidRequest<ImportOrders>) -> laravel::Result<Json<Value>> {
    system_config::ensure_admin(&admin)?;
    let mut dedup = BTreeMap::new();
    for entry in form.data.iter().flatten() {
        if let Some(id) = text(entry, "orderId") {
            if !dedup.contains_key(&id) || number(entry, "totalOrderCommission").unwrap_or(0.0) > 0.0 {
                dedup.insert(id, entry.clone());
            }
        }
    }
    SyncOrders {
        source: Source::Shopee(dedup.into_values().collect()),
    }
    .dispatch()
    .await?;
    Ok(success(Value::Null, "The request has succeeded."))
}

pub async fn manual_tiktok(admin: Authenticated<User>, request: Request) -> laravel::Result<Json<Value>> {
    system_config::ensure_admin(&admin)?;
    let data = payload(&request)?;
    enqueue_tiktok(&data).await
}

pub async fn tiktok_callback(request: Request) -> laravel::Result<Response> {
    let Some(header) = request.header("X-Riohub-Signature") else {
        return Ok(forbidden("Missing signature"));
    };
    let config = laravel::config();
    let secret = config
        .section::<TikTokAffiliate>()
        .signing_secret
        .as_deref()
        .filter(|value| !value.is_empty());
    if !verified(header, request.content().map_or(&[], |bytes| bytes.as_ref()), secret) {
        return Ok(forbidden("Invalid signature."));
    }
    Ok(enqueue_tiktok(&payload(&request)?).await?.into_response())
}

#[laravel::query]
#[derive(Serialize)]
pub struct LazadaCallback {
    order_id: String,
    sub_order_id: String,
    sub_id: String,
    status: String,
    time_created: String,
    time_delivered: Option<String>,
    click_time: Option<String>,
    purchase_value: String,
}

pub async fn lazada_callback(Query(query): Query<LazadaCallback>) -> laravel::Result<Json<Value>> {
    let data = json!(query);
    let input = lazada_event(&data).ok_or_else(|| laravel::abort_with(422, "Dữ liệu đơn Lazada không hợp lệ."))?;
    SyncOrders {
        source: Source::Lazada(input, None),
    }
    .dispatch()
    .await?;
    Ok(success(Value::Null, "The request has succeeded."))
}

pub async fn lazada_month(admin: Authenticated<User>, form: ValidRequest<SyncMonth>) -> laravel::Result<Json<Value>> {
    system_config::ensure_admin(&admin)?;
    let queued = queue_lazada_month(&form.month).await?;
    let message = if queued > 0 {
        format!("Đã đưa {queued} đơn Lazada vào hàng đợi đồng bộ.")
    } else {
        "Tháng đã chọn không có đơn Lazada đủ dữ liệu để đồng bộ.".to_owned()
    };
    Ok(success(json!({"queued":queued}), &message))
}

pub(crate) async fn queue_lazada_month(month: &str) -> laravel::Result<usize> {
    if month.len() != 7 || !month.as_bytes()[0].is_ascii_digit() || month.starts_with('0') {
        return Err(laravel::abort_with(422, "Tháng đồng bộ phải có định dạng YYYY-MM."));
    }
    let start = Date::strptime("%Y-%m-%d", format!("{month}-01"))
        .map_err(|_| laravel::abort_with(422, "Tháng đồng bộ phải có định dạng YYYY-MM."))?;
    let end = start.last_of_month();
    let report = lazada_report(start, end).await?;
    let mut queued = 0;
    for row in report {
        let input = json!({
            "order_id":row["orderId"], "sub_order_id":row["subOrderId"], "sub_id":row["affiliateSubId"],
            "status":row["status"], "time_created":row["conversionTime"], "time_delivered":row["deliveredTime"],
            "purchase_value":row["orderAmt"],
        });
        if let Some(input) = lazada_event(&input) {
            if number(&row, "estPayout").is_some() {
                SyncOrders {
                    source: Source::Lazada(input, Some(row)),
                }
                .dispatch()
                .await?;
                queued += 1;
            }
        }
    }
    Ok(queued)
}

pub(crate) async fn queue_shopee(rows: Vec<Value>) -> laravel::Result<usize> {
    let count = rows.len();
    if count > 0 {
        SyncOrders {
            source: Source::Shopee(rows),
        }
        .dispatch()
        .await?;
    }
    Ok(count)
}

async fn enqueue_tiktok(data: &Value) -> laravel::Result<Json<Value>> {
    let id = data
        .get("data")
        .and_then(|info| text(info, "order_id"))
        .ok_or_else(|| laravel::abort_with(422, "Thiếu mã đơn hàng TikTok."))?;
    SyncOrders {
        source: Source::TikTok(id),
    }
    .dispatch()
    .await?;
    Ok(success(Value::Null, "The request has succeeded."))
}

fn payload(request: &Request) -> laravel::Result<Value> {
    serde_json::from_slice(request.content().map_or(&[], |bytes| bytes.as_ref())).map_err(|_| laravel::abort(400))
}

fn verified(header: &str, body: &[u8], secret: Option<&str>) -> bool {
    let Some(secret) = secret else {
        return false;
    };
    let parts: BTreeMap<_, _> = header
        .split(',')
        .filter_map(|pair| pair.trim().split_once('='))
        .collect();
    let (Some(timestamp), Some(signature)) = (parts.get("t"), parts.get("v1")) else {
        return false;
    };
    if timestamp.parse::<u64>().is_err()
        || signature.len() != 64
        || !signature.bytes().all(|byte| byte.is_ascii_hexdigit())
    {
        return false;
    }
    let Some(signature): Option<Vec<_>> = (0..64)
        .step_by(2)
        .map(|i| u8::from_str_radix(&signature[i..i + 2], 16).ok())
        .collect()
    else {
        return false;
    };
    let mut input = format!("{timestamp}.").into_bytes();
    input.extend_from_slice(body);
    hmac::verify(
        &hmac::Key::new(hmac::HMAC_SHA256, secret.as_bytes()),
        &input,
        &signature,
    )
    .is_ok()
}

#[derive(Serialize, Deserialize)]
enum Source {
    Shopee(Vec<Value>),
    TikTok(String),
    Lazada(Order, Option<Value>),
}

#[derive(Queueable)]
struct SyncOrders {
    source: Source,
}

#[job(queue = "sync-order")]
impl SyncOrders {
    async fn handle(self) -> laravel::Result<()> {
        match self.source {
            Source::Shopee(rows) => {
                for row in rows {
                    if let Some(order) = shopee_order(&row) {
                        save(order, "shopee").await?;
                    }
                }
            }
            Source::TikTok(id) => {
                let config = laravel::config();
                let config = config.section::<TikTokAffiliate>();
                let endpoint = format!(
                    "{}/orders",
                    config
                        .base_api
                        .as_deref()
                        .ok_or_else(|| laravel::abort(503))?
                        .trim_end_matches('/')
                );
                let reply = laravel::http::client::get(endpoint)
                    .header("Accept", "application/json")
                    .header(
                        "X-Riohub-Api-Key",
                        config.api_key.as_deref().ok_or_else(|| laravel::abort(503))?,
                    )
                    .query([
                        (
                            "creator_username",
                            config.creator.as_deref().ok_or_else(|| laravel::abort(503))?,
                        ),
                        ("order_id", id.as_str()),
                    ])
                    .await
                    .map_err(|_| laravel::abort(502))?;
                if !reply.successful() {
                    return Err(laravel::abort(502));
                }
                if let Some(order) = reply.json::<Value>()?.pointer("/orders/0").and_then(tiktok_order) {
                    save(order, "tiktok").await?;
                }
            }
            Source::Lazada(mut order, info) => {
                if LinkGeneration::first_where(LinkGeneration::sub_id.eq(order.sub_id.as_str()))
                    .await?
                    .is_none()
                {
                    return Ok(());
                }
                let detail = match info {
                    Some(value) => Some(value),
                    None => {
                        let date = order
                            .order_time
                            .ok_or_else(|| laravel::abort(422))?
                            .in_tz("Asia/Ho_Chi_Minh")
                            .map_err(|_| laravel::abort(500))?
                            .date();
                        let detail = lazada_report(date, date).await?.into_iter().find(|row| {
                            text(row, "subOrderId") == order.sub_order_id
                                && text(row, "orderId").as_deref() == Some(order.order_id.as_str())
                                && text(row, "affiliateSubId").as_deref() == Some(order.sub_id.as_str())
                        });
                        if let Some(row) = &detail {
                            let verified = json!({
                                "order_id":row["orderId"], "sub_order_id":row["subOrderId"],
                                "sub_id":row["affiliateSubId"], "status":row["status"],
                                "time_created":row["conversionTime"], "time_delivered":row["deliveredTime"],
                                "purchase_value":row["orderAmt"],
                            });
                            let Some(verified_order) = lazada_event(&verified) else {
                                return Ok(());
                            };
                            order = verified_order;
                        }
                        detail
                    }
                };
                if let Some(detail) = detail {
                    order.actual_commission =
                        number(&detail, "estPayout").ok_or_else(|| laravel::abort(502))?.round() as i64;
                    order.shop_name = text(&detail, "sellerName");
                    order.product_id = text(&detail, "sku");
                    order.product_name = text(&detail, "skuName");
                    save(order, "lazada").await?;
                }
            }
        }
        Ok(())
    }
}

#[derive(Serialize, Deserialize)]
struct Order {
    order_id: String,
    sub_id: String,
    sub_order_id: Option<String>,
    status: String,
    order_time: Option<Timestamp>,
    complete_time: Option<Timestamp>,
    click_time: Option<Timestamp>,
    shop_name: Option<String>,
    product_id: Option<String>,
    product_name: Option<String>,
    quantity: i64,
    purchase_value: i64,
    actual_commission: i64,
}

fn shopee_order(row: &Value) -> Option<Order> {
    Some(Order {
        order_id: text(row, "orderId")?,
        sub_id: text(row, "subId1")?,
        sub_order_id: None,
        status: text(row, "orderStatus")?,
        order_time: date(row, "orderTime"),
        complete_time: date(row, "completeTime"),
        click_time: date(row, "clickTime"),
        shop_name: text(row, "shopName"),
        product_id: text(row, "itemId"),
        product_name: text(row, "itemName"),
        quantity: number(row, "qty").unwrap_or(1.0) as i64,
        purchase_value: number(row, "purchaseValue").unwrap_or_default().round() as i64,
        actual_commission: number(row, "totalOrderCommission")?.round() as i64,
    })
}

fn tiktok_order(row: &Value) -> Option<Order> {
    let status = match number(row, "status")? as i64 {
        1 => "Pending",
        2 => "Completed",
        3 => "Cancelled",
        _ => return None,
    };
    Some(Order {
        order_id: text(row, "order_id")?,
        sub_id: text(row, "sub_id")?,
        sub_order_id: None,
        status: status.into(),
        order_time: Timestamp::from_second(number(row, "create_time")? as i64).ok(),
        complete_time: date(row, "time_delivered"),
        click_time: None,
        shop_name: text(row, "shop_name"),
        product_id: text(row, "product_id"),
        product_name: text(row, "product_name"),
        quantity: number(row, "quantity").unwrap_or(1.0) as i64,
        purchase_value: number(row, "price").unwrap_or_default().round() as i64,
        actual_commission: number(row, "actual_commission")
            .filter(|value| *value != 0.0)
            .or_else(|| number(row, "est_commission"))
            .unwrap_or_default()
            .round() as i64,
    })
}

fn lazada_event(row: &Value) -> Option<Order> {
    let status = match text(row, "status")?.as_str() {
        "Fulfilled" => "Pending",
        "Delivered" => "Completed",
        "Returned" => "Cancelled",
        _ => return None,
    };
    Some(Order {
        order_id: text(row, "order_id")?,
        sub_id: text(row, "sub_id")?,
        sub_order_id: Some(text(row, "sub_order_id")?),
        status: status.into(),
        order_time: Some(date(row, "time_created")?),
        complete_time: date(row, "time_delivered"),
        click_time: date(row, "click_time"),
        shop_name: None,
        product_id: None,
        product_name: None,
        quantity: 0,
        purchase_value: number(row, "purchase_value")?.round() as i64,
        actual_commission: 0,
    })
}

async fn lazada_report(start: Date, end: Date) -> laravel::Result<Vec<Value>> {
    let config = laravel::config();
    let data = lazada::request(
        config.section::<LazadaAffiliate>(),
        "/marketing/conversion/report",
        [
            ("dateStart", start.to_string()),
            ("dateEnd", end.to_string()),
            ("page", "1".into()),
            ("limit", "100".into()),
        ],
        false,
    )
    .await
    .map_err(|_| laravel::abort_with(500, "Không thể đồng bộ đơn Lazada. Vui lòng thử lại."))?;
    if data.pointer("/result/success").and_then(Value::as_bool) != Some(true) {
        return Err(laravel::abort_with(
            500,
            "Không thể đồng bộ đơn Lazada. Vui lòng thử lại.",
        ));
    }
    data.pointer("/result/data")
        .and_then(Value::as_array)
        .cloned()
        .ok_or_else(|| laravel::abort_with(500, "Không thể đồng bộ đơn Lazada. Vui lòng thử lại."))
}

#[derive(db::FromRow)]
struct Existing {
    id: i64,
    is_paid: bool,
}

async fn save(order: Order, platform: &str) -> laravel::Result<()> {
    let Some(link) = LinkGeneration::first_where(LinkGeneration::sub_id.eq(order.sub_id.as_str())).await? else {
        return Ok(());
    };
    let rates = commission_config::load().await?;
    let notify = db::transaction_with_attempts(3, async |_| {
        let Some(user) = User::query()
            .filter(User::id.eq(link.user_id))
            .lock_for_update()
            .first()
            .await?
        else {
            return Ok(None);
        };
        let query = db::table("orders").filter(col("order_id").eq(&order.order_id) & col("sub_id").eq(&order.sub_id));
        let query = if let Some(sub_order_id) = &order.sub_order_id {
            query.filter(col("sub_order_id").eq(sub_order_id))
        } else {
            query
        };
        let existing: Option<Existing> = query
            .clone()
            .select(("id", "is_paid"))
            .lock_for_update()
            .first()
            .await?;
        if existing.as_ref().is_some_and(|row| row.is_paid) {
            return Ok(None);
        }

        let commission = &rates[platform];
        let rank = match user.rank.as_str() {
            "gold" | "obsidian" => user.rank.as_str(),
            _ => "silver",
        };
        let sale = order
            .order_time
            .and_then(|stamp| stamp.in_tz("Asia/Ho_Chi_Minh").ok())
            .is_some_and(|date| date.day() == date.month() || [1, 15, 25].contains(&date.day()));
        let gross = commission["rank_rates"][rank].as_f64().unwrap_or(60.0)
            + if sale {
                commission["sale_day_bonus"].as_f64().unwrap_or_default()
            } else {
                0.0
            };
        let fee =
            commission["service_fee"].as_f64().unwrap_or_default() + commission["tax"].as_f64().unwrap_or_default();
        let net = (gross * (1.0 - fee / 100.0)).max(0.0);
        let paid = order.status == "Completed";
        let user_amount = if order.status == "Cancelled" {
            0
        } else {
            (order.actual_commission as f64 * net / 100.0).round() as i64
        };
        let row = values! {
            order_status: &order.status, order_time: order.order_time, complete_time: order.complete_time,
            click_time: order.click_time, shop_name: order.shop_name.as_deref(),
            product_id: order.product_id.as_deref(), product_name: order.product_name.as_deref(),
            quantity: order.quantity, purchase_value: order.purchase_value, actual_commission: order.actual_commission,
            user_rank: &user.rank, commission_rate: gross.round() as i64, user_commission: user_amount,
            is_paid: paid, updated_at: laravel::now(),
        };
        let is_new = existing.is_none();
        if let Some(existing) = existing {
            db::table("orders")
                .filter(col("id").eq(existing.id))
                .update(row)
                .await?;
        } else {
            let row = row
                .set("order_id", order.order_id.as_str())
                .set("sub_id", order.sub_id.as_str())
                .set("sub_order_id", order.sub_order_id.as_deref())
                .set("created_at", laravel::now());
            db::table("orders").insert(row).await?;
        }
        if paid {
            credit_completed(&user, &order.order_id, order.order_time, user_amount, "").await?;
        }
        Ok((paid || (is_new && order.status == "Pending")).then_some((user, user_amount, paid)))
    })
    .await?;
    if let Some((user, amount, paid)) = notify {
        if let Err(error) = send_notice(&user, &order.order_id, amount, paid).await {
            laravel::report(error);
        }
    }
    Ok(())
}

pub(crate) async fn credit_completed(
    user: &User,
    order_id: &str,
    order_time: Option<Timestamp>,
    commission: i64,
    point_suffix: &str,
) -> laravel::Result<()> {
    let users = db::table("users").filter(col("id").eq(user.id));
    let previous: Option<i64> = users.value("completed_orders_count").await?;
    let count = previous.unwrap_or_default() + 1;
    let remaining = match user.rank.as_str() {
        "obsidian" => 0,
        "gold" => 50 - count,
        _ => 10 - count,
    };
    let rank = match (count, user.rank.as_str()) {
        (10 | 50, "silver") => "gold",
        (10 | 50, "gold") => "obsidian",
        (_, rank) => rank,
    };
    users.update(values! { completed_orders_count: count, orders_to_next_rank: remaining, rank: rank, updated_at: laravel::now() }).await?;
    credit_wallet(
        user.id,
        order_id,
        commission,
        "commission",
        format!("Hoa hồng đơn hàng #{order_id}"),
    )
    .await?;

    if let Some(code) = user.referred_by.as_deref().filter(|code| !code.is_empty()) {
        if let Some(referrer) = User::first_where(User::referral_code.eq(code))
            .await?
            .filter(|owner| owner.id != user.id)
        {
            let referred = user.referred_at.unwrap_or(user.created_at);
            let expiry = referred
                .in_tz("Asia/Ho_Chi_Minh")
                .map_err(|_| laravel::abort(500))?
                .plus(365.days())
                .timestamp();
            let fee = (commission as f64 * 0.05).round() as i64;
            if expiry > order_time.unwrap_or_else(|| laravel::now().timestamp()) && fee > 0 {
                credit_wallet(
                    referrer.id,
                    order_id,
                    fee,
                    "referral_commission",
                    format!("Hoa hồng từ đơn hàng của {}", user.name),
                )
                .await?;
            }
            if count == 1 {
                add_referral_points(
                    user.id,
                    format!("Thưởng 5 S-Point từ đơn hàng đầu tiên (Chương trình giới thiệu){point_suffix}"),
                )
                .await?;
                add_referral_points(
                    referrer.id,
                    format!(
                        "Thưởng 5 S-Point khi bạn bè ({}) hoàn thành đơn hàng đầu tiên{point_suffix}",
                        user.name
                    ),
                )
                .await?;
            }
        }
    }
    Ok(())
}

async fn credit_wallet(id: i64, order: &str, amount: i64, kind: &str, description: String) -> laravel::Result<()> {
    db::table("wallets")
        .upsert(
            [values! {
                user_id: id, available_balance: 0, pending_balance: 0, total_paid: 0,
                created_at: laravel::now(), updated_at: laravel::now(),
            }],
            ["user_id"],
            ["user_id"],
        )
        .await?;
    let wallet = Wallet::first_where(Wallet::user_id.eq(id))
        .await?
        .ok_or_else(|| laravel::abort(500))?;
    db::table("wallets")
        .filter(col("id").eq(wallet.id))
        .increment("available_balance", amount)
        .await?;
    create!(WalletTransaction {
        wallet_id: wallet.id,
        r#type: kind,
        amount,
        status: "success",
        reference_id: Some(order),
        description: Some(description),
    })
    .await?;
    Ok(())
}

async fn add_referral_points(id: i64, description: String) -> laravel::Result<()> {
    let row = db::table("users").filter(col("id").eq(id));
    row.increment("spoint_balance", 5).await?;
    row.increment("spoint_total", 5).await?;
    db::table("spoint_transactions")
        .insert(values! {
            user_id:id,"type":"referral_first_order",points:5,amount_vnd:0,description:description,
            created_at:laravel::now(),updated_at:laravel::now(),
        })
        .await?;
    Ok(())
}

async fn send_notice(user: &User, order: &str, amount: i64, paid: bool) -> laravel::Result<()> {
    if !user.email_order_notifications {
        return Ok(());
    }
    let config = laravel::config();
    let config = config.section::<ResendTracking>();
    let (Some(key), Some(sender)) = (
        config.api_key.as_deref().filter(|v| !v.is_empty()),
        config.sender.as_deref().filter(|v| !v.is_empty()),
    ) else {
        return Ok(());
    };
    let key_name = if paid { "complete_order" } else { "new_order" };
    if let Some(template) = EmailTemplate::first_where(EmailTemplate::key.eq(key_name))
        .await?
        .filter(|item| item.is_active)
    {
        let amount = amount.to_string();
        let vars = [
            ("name", user.name.as_str()),
            ("order_id", order),
            ("amount", amount.as_str()),
        ];
        let render = super::email_templates::substitute;
        let html_name = user
            .name
            .replace('&', "&amp;")
            .replace('<', "&lt;")
            .replace('>', "&gt;")
            .replace('"', "&quot;")
            .replace('\'', "&#39;");
        let html_order = order
            .replace('&', "&amp;")
            .replace('<', "&lt;")
            .replace('>', "&gt;")
            .replace('"', "&quot;")
            .replace('\'', "&#39;");
        let result = laravel::http::client::post("https://api.resend.com/emails")
            .header("Authorization", format!("Bearer {key}"))
            .json(
                &json!({"from":sender,"to":[&user.email],"subject":render(&template.subject,&vars),
                "html":render(&template.body_html,&[("name",&html_name),("order_id",&html_order),("amount",&amount)])}),
            )
            .await
            .map_err(|_| laravel::abort(502))?;
        if !result.successful() {
            return Err(laravel::abort(502));
        }
    }
    Ok(())
}

fn text(row: &Value, key: &str) -> Option<String> {
    let value = row.get(key)?;
    match value {
        Value::String(text) if !text.is_empty() => Some(text.clone()),
        Value::Number(number) => Some(number.to_string()),
        _ => None,
    }
}

fn number(row: &Value, key: &str) -> Option<f64> {
    let value = row.get(key)?;
    value
        .as_f64()
        .or_else(|| value.as_str()?.trim().parse().ok())
        .filter(|value| value.is_finite())
}

fn date(row: &Value, key: &str) -> Option<Timestamp> {
    let value = text(row, key)?;
    if let Ok(timestamp) = value.parse() {
        return Some(timestamp);
    }
    let cleaned = value.split_whitespace().collect::<Vec<_>>().join(" ");
    let parsed = cleaned
        .parse::<DateTime>()
        .ok()
        .or_else(|| DateTime::strptime("%Y%m%d%H%M%S", &cleaned).ok())?;
    let config = laravel::config();
    let tz = &config.section::<AppTimezone>().timezone;
    parsed.in_tz(tz).ok().map(|local| local.timestamp())
}

fn forbidden(message: &str) -> Response {
    (StatusCode::FORBIDDEN, Json(json!({"success":false,"message":message}))).into_response()
}

fn success(data: Value, message: &str) -> Json<Value> {
    Json(json!({"success":true,"data":data,"message":message}))
}

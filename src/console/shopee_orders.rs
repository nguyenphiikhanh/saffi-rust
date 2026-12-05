use std::collections::{BTreeSet, HashSet};

use laravel::console::{Console, command};
use laravel::db::{self, col};
use laravel::http::client;
use laravel::time::{Timestamp, ToSpan, civil::Date};
use serde_json::{Value, json};

use crate::config::services::ShopeeAffiliate;
use crate::http::handlers::{order_sync, system_config};

const TZ: &str = "Asia/Ho_Chi_Minh";
const PAGE_SIZE: usize = 100;

#[derive(Clone, Copy)]
enum Shop {
    Shopee,
    ShopeeFood,
}

#[derive(db::FromRow)]
struct PendingDay {
    order_date: Date,
    user_id: i64,
}

/// Lấy đơn Shopee của ngày hôm qua.
#[command("shopee:sync-order")]
async fn shopee(console: &mut Console) -> laravel::Result<()> {
    let day = today()?.checked_sub(1.days()).map_err(|_| laravel::abort(500))?;
    let (from, to) = day_bounds(day)?;
    let mut total = scan(Shop::Shopee, false, Some(&from), Some(&to)).await?;
    if has_blacklist_source().await? {
        total += scan(Shop::Shopee, true, Some(&from), Some(&to)).await?;
    }
    console.line(format!("Đã đưa {total} đơn Shopee vào hàng đợi."));
    Ok(())
}

/// Quét lại những ngày có đơn Shopee đang chờ.
#[command("shopee:sync-order-old")]
async fn shopee_old(console: &mut Console) -> laravel::Result<()> {
    sync_days(console, Shop::Shopee, pending_days(1).await?).await
}

/// Đồng bộ ShopeeFood theo khoảng thời gian hoặc quét lại đơn chờ và ba ngày gần nhất.
#[command("shopeefood:sync-order")]
async fn shopee_food(
    console: &mut Console,
    #[arg(long)] from: Option<String>,
    #[arg(long)] to: Option<String>,
) -> laravel::Result<()> {
    if from.is_some() || to.is_some() {
        for value in [from.as_deref(), to.as_deref()].into_iter().flatten() {
            if value.parse::<Date>().is_err() && value.parse::<i64>().ok().is_none_or(|n| n < 0) {
                return Err(laravel::abort_with(
                    422,
                    "Ngày phải có dạng YYYY-MM-DD hoặc Unix timestamp.",
                ));
            }
        }
        let mut total = scan(Shop::ShopeeFood, false, from.as_deref(), to.as_deref()).await?;
        if has_blacklist_source().await? {
            total += scan(Shop::ShopeeFood, true, from.as_deref(), to.as_deref()).await?;
        }
        console.line(format!("Đã đưa {total} đơn ShopeeFood vào hàng đợi."));
        return Ok(());
    }
    let mut days = pending_days(4).await?;
    let today = today()?;
    let has_blacklist = has_blacklist_source().await?;
    for offset in 0..3 {
        let day = today.checked_sub(offset.days()).map_err(|_| laravel::abort(500))?;
        days.insert((false, day));
        if has_blacklist {
            days.insert((true, day));
        }
    }
    sync_days(console, Shop::ShopeeFood, days).await
}

async fn has_blacklist_source() -> laravel::Result<bool> {
    let cache = laravel::cache::memo()?;
    if system_config::read_cookie(&cache, true).await.is_some() {
        return Ok(true);
    }
    db::table("commission_blacklist_users").exists().await
}

async fn blacklisted_users() -> laravel::Result<HashSet<i64>> {
    let ids: Vec<i64> = db::table("commission_blacklist_users").pluck("user_id").await?;
    Ok(ids.into_iter().collect())
}

async fn pending_days(kind: i32) -> laravel::Result<BTreeSet<(bool, Date)>> {
    let users = blacklisted_users().await?;
    let order_date = col("orders.order_time").date();
    let rows: Vec<PendingDay> = db::table("orders")
        .join(
            "link_generations",
            col("orders.sub_id").eq(col("link_generations.sub_id")),
        )
        .filter(
            col("orders.order_status").eq("Pending")
                & col("link_generations.type").eq(kind)
                & col("orders.order_time").is_not_null(),
        )
        .select((order_date.clone().alias("order_date"), "link_generations.user_id"))
        .group_by([order_date, col("link_generations.user_id")])
        .get()
        .await?;
    Ok(rows
        .into_iter()
        .map(|row| (users.contains(&row.user_id), row.order_date))
        .collect())
}

async fn sync_days(console: &mut Console, shop: Shop, days: BTreeSet<(bool, Date)>) -> laravel::Result<()> {
    let mut first_error = None;
    let mut total = 0;
    for (index, (blacklist, day)) in days.into_iter().enumerate() {
        if index > 0 {
            tokio::time::sleep(std::time::Duration::from_secs(1)).await;
        }
        let (from, to) = match shop {
            Shop::Shopee => day_bounds(day)?,
            Shop::ShopeeFood => (day.to_string(), day.to_string()),
        };
        match scan(shop, blacklist, Some(&from), Some(&to)).await {
            Ok(count) => total += count,
            Err(error) if first_error.is_none() => first_error = Some(error),
            Err(error) => laravel::report(error),
        }
    }
    console.line(format!("Đã đưa {total} đơn vào hàng đợi."));
    first_error.map_or(Ok(()), Err)
}

fn today() -> laravel::Result<Date> {
    laravel::now()
        .in_tz(TZ)
        .map(|time| time.date())
        .map_err(|_| laravel::abort(500))
}

fn day_bounds(day: Date) -> laravel::Result<(String, String)> {
    let start = day.in_tz(TZ).map_err(|_| laravel::abort(500))?.timestamp().as_second();
    Ok((start.to_string(), (start + 86_399).to_string()))
}

async fn scan(shop: Shop, blacklist: bool, from: Option<&str>, to: Option<&str>) -> laravel::Result<usize> {
    let config = laravel::config();
    let settings = config.section::<ShopeeAffiliate>();
    let cache = laravel::cache::memo()?;
    let cookie_data = system_config::read_cookie(&cache, blacklist).await;
    // The ShopeeFood service uses the regular account when the blacklist cookie was not configured.
    let regular = if blacklist && matches!(shop, Shop::ShopeeFood) && cookie_data.is_none() {
        system_config::read_cookie(&cache, false).await
    } else {
        None
    };
    let action = match shop {
        Shop::Shopee => "Lấy thông tin đơn hàng Shopee",
        Shop::ShopeeFood => "Lấy thông tin đơn hàng ShopeeFood",
    };
    let result = match cookie_data
        .as_ref()
        .or(regular.as_ref())
        .and_then(system_config::usable_cookie)
    {
        Some(cookie) => fetch(shop, settings, cookie, from, to).await,
        None => Err(laravel::abort_with(
            503,
            format!("{action}: cookie chưa được cài đặt hoặc đã hết hạn."),
        )),
    };
    let rows = match result {
        Ok(rows) => rows,
        Err(error) => {
            system_config::warn_cookie_problem(&cache, action).await;
            return Err(error);
        }
    };
    let orders = rows.iter().filter_map(|row| format_order(shop, row)).collect();
    order_sync::queue_shopee(orders).await
}

async fn fetch(
    shop: Shop,
    config: &ShopeeAffiliate,
    cookie: &str,
    from: Option<&str>,
    to: Option<&str>,
) -> laravel::Result<Vec<Value>> {
    let mut rows = Vec::new();
    let endpoint = match shop {
        Shop::Shopee => {
            let base = config
                .base_api
                .as_deref()
                .ok_or_else(|| laravel::abort_with(503, "Thiếu SHOPEE_BASE_API."))?;
            format!("{}/report/list", base.trim_end_matches('/'))
        }
        Shop::ShopeeFood => config.food_orders_api.clone(),
    };
    for page in 1..=if matches!(shop, Shop::Shopee) { 1 } else { 50 } {
        let size = PAGE_SIZE.to_string();
        let page = page.to_string();
        let mut params = vec![("page_size", size.as_str())];
        match shop {
            Shop::Shopee => {
                params.extend([
                    ("page_num", page.as_str()),
                    ("purchase_time_s", from.unwrap_or_default()),
                    ("purchase_time_e", to.unwrap_or_default()),
                    ("version", "1"),
                ]);
            }
            Shop::ShopeeFood => {
                params.push(("page", page.as_str()));
                params.extend(
                    [("from", from), ("to", to)]
                        .into_iter()
                        .filter_map(|(name, value)| value.map(|value| (name, value))),
                );
            }
        }
        let request = match shop {
            Shop::Shopee => client::get(&endpoint)
                .header("accept", "*/*")
                .header(
                    "user-agent",
                    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Safari/537.36",
                )
                .header("sec-fetch-dest", "empty")
                .header("sec-fetch-site", "same-origin")
                .header(
                    "sec-ch-ua",
                    "\"Google Chrome\";v=\"149\", \"Chromium\";v=\"149\", \"Not)A;Brand\";v=\"24\"",
                )
                .header("content-type", "application/json")
                .header("cookie", cookie),
            Shop::ShopeeFood => client::get(&endpoint)
                .header("Accept", "application/json")
                .header("X-SPF-Cookie", cookie)
                .header(
                    "User-Agent",
                    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Safari/537.36",
                ),
        };
        let response = request
            .timeout(60.seconds())
            .query(&params)
            .await
            .map_err(|_| laravel::abort_with(502, "Không thể kết nối đến nguồn đơn Shopee."))?;
        if !response.successful() {
            return Err(laravel::abort_with(502, "Nguồn đơn Shopee trả về lỗi."));
        }
        let payload: Value = response
            .json()
            .map_err(|_| laravel::abort_with(502, "Phản hồi đơn Shopee không hợp lệ."))?;
        let list = match payload.pointer("/data/list") {
            None | Some(Value::Null) => &[][..],
            Some(Value::Array(list)) => list.as_slice(),
            Some(_) => {
                return Err(laravel::abort_with(
                    502,
                    "Phản hồi đơn Shopee có danh sách đơn không hợp lệ.",
                ));
            }
        };
        rows.extend(list.iter().cloned());
        let total = number(&payload["data"], "total_count");
        if list.len() < PAGE_SIZE || total.is_some_and(|total| total > 0.0 && rows.len() as f64 >= total) {
            break;
        }
        if matches!(shop, Shop::ShopeeFood) {
            tokio::time::sleep(std::time::Duration::from_millis(250)).await;
        }
    }
    Ok(rows)
}

fn format_order(shop: Shop, checkout: &Value) -> Option<Value> {
    let order = checkout.pointer("/orders/0").unwrap_or(&Value::Null);
    let items = order["items"].as_array().map_or(&[][..], Vec::as_slice);
    let item = items.first().unwrap_or(&Value::Null);
    let utm = checkout["utm_content"].as_str()?;
    let (sub, id, status, commission, shop_name, product) = match shop {
        Shop::Shopee => (
            utm.replace('-', ""),
            text(order, "order_sn")?,
            match number(order, "display_order_status")? as i64 {
                1 => "Pending",
                2 => "Completed",
                3 => "Cancelled",
                4 => "Unpaid",
                _ => return None,
            },
            number(checkout, "estimated_total_commission").unwrap_or_default(),
            text(item, "shop_name"),
            text(item, "item_name"),
        ),
        Shop::ShopeeFood => {
            if utm.contains("-AppS-") || utm.contains("-AccS-") {
                return None;
            }
            let status = match number(checkout, "conversion_status").unwrap_or(1.0) as i64 {
                2 => "Completed",
                3 => "Cancelled",
                _ => "Pending",
            };
            let mut product = text(item, "item_name").unwrap_or_else(|| "Món ăn ShopeeFood".into());
            if items.len() > 1 {
                product.push_str(&format!(" (+ {} món khác)", items.len() - 1));
            }
            (
                utm.split('-').next()?.trim().to_owned(),
                text(checkout, "checkout_id").or_else(|| text(order, "order_id"))?,
                status,
                if status == "Cancelled" {
                    0.0
                } else {
                    number(checkout, "affiliate_net_commission")
                        .or_else(|| number(checkout, "capped_commission"))
                        .unwrap_or_default()
                },
                Some(
                    text(item, "shop_name")
                        .or_else(|| text(order, "shop_name"))
                        .unwrap_or_else(|| "ShopeeFood".into()),
                ),
                Some(product),
            )
        }
    };
    if sub.is_empty() || id.is_empty() {
        return None;
    }
    let purchase = items
        .iter()
        .filter_map(|item| number(item, "actual_amount"))
        .sum::<f64>()
        / 100_000.0;
    let purchase_time = timestamp(checkout, "purchase_time")
        .or_else(|| matches!(shop, Shop::ShopeeFood).then(|| laravel::now().timestamp()));
    let id_item = text(item, "item_id").or_else(|| matches!(shop, Shop::ShopeeFood).then(|| id.clone()));
    Some(json!({
        "subId1": sub, "orderId": id, "orderStatus": status, "orderTime": purchase_time,
        "completeTime": timestamp(order, "complete_time").or_else(|| timestamp(checkout, "complete_time")),
        "clickTime": timestamp(checkout, "click_time"), "shopName": shop_name, "itemId": id_item,
        "itemName": product, "qty": 1, "purchaseValue": purchase.round(),
        "totalOrderCommission": (commission / 100_000.0).round(),
    }))
}

fn text(row: &Value, key: &str) -> Option<String> {
    let value = row.get(key)?;
    value
        .as_str()
        .map(str::to_owned)
        .or_else(|| value.as_number().map(ToString::to_string))
}

fn number(row: &Value, key: &str) -> Option<f64> {
    let value = row.get(key)?;
    value
        .as_f64()
        .or_else(|| value.as_str()?.parse().ok())
        .filter(|n| n.is_finite())
}

fn timestamp(row: &Value, key: &str) -> Option<Timestamp> {
    let seconds: i64 = text(row, key)?.parse().ok()?;
    (seconds > 0)
        .then_some(seconds)
        .and_then(|seconds| Timestamp::from_second(seconds).ok())
}

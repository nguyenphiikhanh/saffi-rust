use laravel::console::{Console, command};
use laravel::db::{self, col};
use laravel::http::client;
use laravel::time::{ToSpan, civil::Date};
use serde_json::json;

use crate::config::services::ResendTracking;

#[derive(db::FromRow)]
struct Recipient {
    id: i64,
    email: String,
}

/// Gửi email nhắc thành viên có đơn hoàn thành về chương trình hoa hồng ngày mai.
#[command("more-commission-push")]
async fn push(console: &mut Console) -> laravel::Result<()> {
    let today = laravel::now()
        .in_tz("Asia/Ho_Chi_Minh")
        .map_err(|_| laravel::abort(500))?
        .date();
    let tomorrow = today.checked_add(1.days()).map_err(|_| laravel::abort(500))?;
    let Some((subjects, template)) = campaign(tomorrow) else {
        console.line("Ngày mai không có chương trình hoa hồng.");
        return Ok(());
    };

    let app = laravel::config();
    let settings = app.section::<ResendTracking>();
    let (Some(key), Some(sender)) = (settings.api_key.as_deref(), settings.commission_sender.as_deref()) else {
        return Err(laravel::abort_with(
            503,
            "Thiếu RESEND_API_KEY hoặc RESEND_COMMISSION_EMAIL.",
        ));
    };
    let subject = subjects[tomorrow.year().rem_euclid(2) as usize];
    let html = template
        .replace("{month}", &tomorrow.month().to_string())
        .replace("{year}", &today.year().to_string());

    let mut last_id = 0;
    let mut sent = 0;
    loop {
        let recipients: Vec<Recipient> = db::table("users")
            .select(("id", "email"))
            .filter(col("id").gt(last_id) & col("completed_orders_count").gt(0) & col("email").ne(""))
            .order_by(col("id").asc())
            .limit(100)
            .get()
            .await?;
        let Some(last) = recipients.last() else { break };
        let messages: Vec<_> = recipients
            .iter()
            .map(|user| {
                json!({
                    "from": sender, "to": [&user.email], "subject": subject, "html": &html,
                })
            })
            .collect();
        let response = client::post("https://api.resend.com/emails/batch")
            .header("Authorization", format!("Bearer {key}"))
            .header("Idempotency-Key", format!("commission-{tomorrow}-{last_id}"))
            .timeout(30.seconds())
            .json(&messages)
            .await
            .map_err(|_| laravel::abort_with(502, "Không thể kết nối Resend để gửi email ưu đãi."))?;
        if !response.successful() {
            return Err(laravel::abort_with(
                502,
                format!("Resend từ chối gửi email ưu đãi sau {sent} email."),
            ));
        }
        last_id = last.id;
        sent += recipients.len();
    }
    console.line(format!("Đã gửi {sent} email ưu đãi hoa hồng."));
    Ok(())
}

fn campaign(day: Date) -> Option<([&'static str; 2], &'static str)> {
    let campaign = match day.day() {
        n if n == day.month() => (
            [
                "SĂN SALE NGÀY ĐÔI,NHẬN HOÀN TIỀN VỘI",
                "SALE NGÀY ĐÔI, DÁN LINK SAFFI THÔI",
            ],
            include_str!("../../resources/views/emails/more-commission/double-day.html"),
        ),
        1 => (
            [
                "ĐẦU THÁNG MUA THẢ GA, HOÀN TIỀN CỰC ĐÃ",
                "ĐẦU THÁNG MUA SẮM, NHẬN HOÀN TIỀN ĐẬM",
            ],
            include_str!("../../resources/views/emails/more-commission/begin-month.html"),
        ),
        15 => (
            [
                "GIỮA THÁNG LƯƠNG VỀ, CHỐT ĐƠN CỰC MÊ",
                "SĂN SALE GIỮA THÁNG, HOÀN TIỀN NGẬP TRÀN",
            ],
            include_str!("../../resources/views/emails/more-commission/mid-month.html"),
        ),
        25 => (
            [
                "HẾT THÁNG TIÊU TIỀN, HOÀN TIỀN LẠI LIỀN",
                "SALE CUỐI THÁNG, TIỀN VỀ NHẸ NHÀNG",
            ],
            include_str!("../../resources/views/emails/more-commission/end-month.html"),
        ),
        _ => return None,
    };
    Some(campaign)
}

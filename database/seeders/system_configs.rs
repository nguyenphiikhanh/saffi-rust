use laravel::db::{self, seeder, values};

#[seeder]
pub async fn system_configs() -> laravel::Result<()> {
    db::table("system_configs")
        .insert_or_ignore([
            values! {
                key: "platforms_status",
                value: r#"{"shopee":true,"tiktok":false,"shopeefood":false}"#,
                description: "Trạng thái hoạt động của các sàn affiliate",
                created_at: laravel::now(),
                updated_at: laravel::now(),
            },
            values! {
                key: "commission_settings",
                value: r#"{"shopee":{"rank_rates":{"silver":60,"gold":70,"obsidian":80},"sale_day_bonus":10,"service_fee":0.98,"tax":10},"tiktok":{"rank_rates":{"silver":60,"gold":70,"obsidian":80},"sale_day_bonus":10,"service_fee":0,"tax":0}}"#,
                description: "Cấu hình tỷ lệ hoàn tiền theo từng sàn",
                created_at: laravel::now(),
                updated_at: laravel::now(),
            },
            values! {
                key: "checkin_gift",
                value: r#"{"enabled":true,"first_checkin_points":2,"exchange_options":[{"points":6,"amount_vnd":2000},{"points":12,"amount_vnd":4000},{"points":30,"amount_vnd":12000},{"points":60,"amount_vnd":24000}],"priority_group":{"enabled":false,"user_ids":[]},"blocked_group":{"enabled":false,"start_time":"00:00","end_time":"00:05","user_ids":[]}}"#,
                description: "Cấu hình chức năng quà điểm danh",
                created_at: laravel::now(),
                updated_at: laravel::now(),
            },
            values! {
                key: "site_settings",
                value: r#"{"contact_zalo":"https://zalo.me/","contact_email":"support@saffi.vn","site_name":"Saffi","seo_description":"Hoàn tiền mua sắm tự động Shopee, TikTok Shop. Tiết kiệm thông minh với mỗi đơn hàng.","logo_light":"/saffi_logo.webp","favicon":"/saficon.webp","social_share_image":"/saffi_gold.webp","loading_image":"/saffi_gold.webp"}"#,
                description: "Cấu hình liên hệ và thông tin website",
                created_at: laravel::now(),
                updated_at: laravel::now(),
            },
        ])
        .await?;

    Ok(())
}

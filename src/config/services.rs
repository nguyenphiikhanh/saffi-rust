use laravel::config::Section;

#[derive(Debug, Clone, Section)]
pub struct Sentry {
    #[env("SENTRY_DSN")]
    pub dsn: Option<String>,
}

#[derive(Debug, Clone, Section)]
pub struct TikTokAffiliate {
    #[env("TIKTOK_POSTBACK_SECRET")]
    pub signing_secret: Option<String>,
    #[env("TIKTOK_BASE_API")]
    pub base_api: Option<String>,
    #[env("TIKTOK_BASE_API_CREATOR")]
    pub creator: Option<String>,
    #[env("TIKTOK_BASE_API_KEY")]
    pub api_key: Option<String>,
}

#[derive(Debug, Clone, Section)]
pub struct ShopeeAffiliate {
    #[env("SHOPEE_BASE_API_HANDLE")]
    pub api_handle_url: Option<String>,
    #[env("SHOPEE_BASE_API")]
    pub base_api: Option<String>,
    #[env("SHOPEE_AFFILIATE_ID")]
    pub affiliate_id: Option<String>,
    #[env("SHOPEE_BLACKLIST_AFFILIATE_ID")]
    pub blacklist_affiliate_id: Option<String>,
    #[env("SHOPEE_FETCH_PRODUCT_API")]
    pub fetch_product_api: Option<String>,
    #[env(
        "SHOPEEFOOD_ORDERS_API",
        default = "https://data.addlivetag.com/shopeefood/orders.php"
    )]
    pub food_orders_api: String,
    #[env("SHOPEE_FETCH_PRODUCT_API_KEY")]
    pub fetch_product_api_key: Option<String>,
}

#[derive(Clone, Section)]
pub struct ResendTracking {
    #[env("RESEND_API_KEY")]
    pub api_key: Option<String>,
    #[env("RESEND_TRACKING_EMAIL")]
    pub sender: Option<String>,
    #[env("RESEND_TRACKING_ADMIN_EMAIL")]
    pub recipients: Option<String>,
    #[env("RESEND_COMMISSION_EMAIL")]
    pub commission_sender: Option<String>,
}

#[derive(Clone, Section)]
pub struct AppTimezone {
    #[env("APP_TIMEZONE", default = "Asia/Ho_Chi_Minh")]
    pub timezone: String,
}

#[derive(Clone, Section)]
pub struct LazadaAffiliate {
    #[env("LAZADA_API_URL")]
    pub api_url: Option<String>,
    #[env("LAZADA_APP_KEY")]
    pub app_key: Option<String>,
    #[env("LAZADA_APP_SECRET")]
    pub app_secret: Option<String>,
    #[env("LAZADA_USER_TOKEN")]
    pub user_token: Option<String>,
}

#[derive(Clone, Section)]
pub struct Turnstile {
    #[env("TURNSTILE_SECRET_KEY")]
    pub secret_key: Option<String>,
    #[env("TURNSTILE_SITE_KEY")]
    pub site_key: Option<String>,
}

#[derive(Clone, Section)]
pub struct ZaloBot {
    #[env("ZALO_BOT_API_KEY")]
    pub api_key: Option<String>,
}

#[derive(Clone, Section)]
pub struct Telegram {
    #[env("TELEGRAM_BOT_TOKEN")]
    pub bot_token: Option<String>,
    #[env("TELEGRAM_CHAT_ID")]
    pub chat_id: Option<String>,
    #[env("TELEGRAM_POST_MESSAGE_API")]
    pub post_url: Option<String>,
    #[env("TELEGRAM_SEND_MESSAGE_API")]
    pub legacy_post_url: Option<String>,
}

#[derive(Clone, Section)]
pub struct BackupStorage {
    #[env("R2_ACCESS_KEY_ID")]
    pub access_key: Option<String>,
    #[env("R2_SECRET_ACCESS_KEY")]
    pub secret_key: Option<String>,
    #[env("R2_ENDPOINT")]
    pub endpoint: Option<String>,
    #[env("R2_REGION", default = "auto")]
    pub region: String,
    #[env("R2_BUCKET")]
    pub bucket: Option<String>,
}

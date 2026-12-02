use laravel::config::Section;

#[derive(Debug, Clone, Section)]
pub struct Sentry {
    #[env("SENTRY_DSN")]
    pub dsn: Option<String>,
}

#[derive(Debug, Clone, Section)]
pub struct TikTokAffiliate {
    #[env("TIKTOK_BASE_API")]
    pub base_api: Option<String>,
    #[env("TIKTOK_BASE_API_CREATOR")]
    pub creator: Option<String>,
    #[env("TIKTOK_BASE_API_KEY")]
    pub api_key: Option<String>,
}

#[derive(Debug, Clone, Section)]
pub struct ShopeeAffiliate {
    #[env("SHOPEE_BASE_API")]
    pub base_api: Option<String>,
    #[env("SHOPEE_AFFILIATE_ID")]
    pub affiliate_id: Option<String>,
    #[env("SHOPEE_BLACKLIST_AFFILIATE_ID")]
    pub blacklist_affiliate_id: Option<String>,
    #[env("SHOPEE_FETCH_PRODUCT_API")]
    pub fetch_product_api: Option<String>,
    #[env("SHOPEE_FETCH_PRODUCT_API_KEY")]
    pub fetch_product_api_key: Option<String>,
}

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

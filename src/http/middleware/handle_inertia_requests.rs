use laravel::inertia::{self, Props, props};
use laravel::prelude::*;

pub struct HandleInertiaRequests;

impl inertia::Middleware for HandleInertiaRequests {
    async fn share(&self, request: &Request) -> laravel::Result<Props> {
        let mut branding = crate::http::handlers::site_settings::settings().await?;
        if let Some(image) = branding["social_share_image"]
            .as_str()
            .filter(|image| image.starts_with('/'))
        {
            branding["social_share_image"] = serde_json::json!(format!("{}{image}", request.origin()));
        }
        Ok(props! {
            siteBranding => branding,
            signedIn => request.user::<crate::models::User>().await?.is_some(),
            pageUrl => request.url(),
            name => laravel::config().app.name.clone(),
            status => request.session().ok().and_then(|session| session.get::<String>("status")),
        })
    }

    fn error_page(&self) -> Option<&str> {
        Some("Error")
    }
}

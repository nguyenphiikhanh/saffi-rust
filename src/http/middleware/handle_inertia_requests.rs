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
        let account = request.user::<crate::models::User>().await?;
        let navigation_account = account.as_ref().map(|user| {
            serde_json::json!({
                "name": user.name, "email": user.email, "image": user.image, "rank": user.rank,
            })
        });
        let show_gifts = if account.is_some() {
            crate::http::handlers::checkin_config::is_enabled().await?
        } else {
            true
        };
        Ok(props! {
            siteBranding => branding,
            signedIn => account.is_some(),
            navigationAccount => navigation_account,
            navigationGiftsEnabled => show_gifts,
            pageUrl => request.url(),
            name => laravel::config().app.name.clone(),
            status => request.session().ok().and_then(|session| session.get::<String>("status")),
        })
    }

    fn error_page(&self) -> Option<&str> {
        Some("Error")
    }
}

use laravel::inertia::{self, Page, props};

use super::site_settings;

pub async fn guide() -> Page {
    inertia::render("Guide", props! {})
}

pub async fn support() -> laravel::Result<Page> {
    Ok(inertia::render(
        "Support",
        props! { settings => site_settings::settings().await? },
    ))
}

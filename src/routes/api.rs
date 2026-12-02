use laravel::auth::Authenticate;
use laravel::prelude::*;
use serde_json::json;

use crate::http::{guards::SanctumTokens, handlers::auth};

pub fn routes(route: &mut Router) {
    route.get("/version", async || Json(json!({ "laravel": laravel::VERSION })));
    route.get("/site-settings", crate::http::handlers::site_settings::show);
    route.post("/auth/login", auth::api_login);

    route.middleware(Authenticate::via::<SanctumTokens>()).group(|route| {
        route.get("/auth/user", auth::api_user);
        route.post("/auth/logout", auth::api_logout);
        route.post("/user/password", auth::api_update_password);
    });
}

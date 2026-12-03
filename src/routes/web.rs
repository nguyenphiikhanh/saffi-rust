use laravel::auth::{Authenticate, RedirectIfAuthenticated};
use laravel::prelude::*;

use crate::http::handlers::{account_pages, admin_pages, auth, home, link, public_pages, referral};

pub fn routes(route: &mut Router) {
    route.middleware(RedirectIfAuthenticated).group(|route| {
        route.get("/dang-nhap", auth::show);
        route.post("/dang-nhap", auth::login);
        route.get("/quen-mat-khau", auth::show_forgot_password);
        route.post("/quen-mat-khau", auth::send_reset_link);
        route.get("/reset-password", auth::show_reset_password);
        route.post("/reset-password", auth::reset_password);
        route.get("/auth/google/redirect", auth::google_redirect);
        route.get("/auth/google/callback", auth::google_callback);
    });

    route.post("/dang-xuat", auth::logout).middleware(Authenticate);
    route.get("/", home::show);
    route.get("/don-hang", account_pages::orders);
    route.get("/ho-so", account_pages::profile);
    route.get("/tai-chinh", account_pages::finance);
    route.get("/qua-tang", account_pages::gifts);
    route.get("/hoan-tien", account_pages::cashback);
    route
        .middleware(Authenticate)
        .prefix("/app-data")
        .group(super::api::authenticated);

    route.post("/chuyen-link", link::convert_web).middleware(Authenticate);
    route
        .get("/uu-dai-shopee", crate::http::handlers::shopee_offers::index)
        .middleware(Authenticate);
    route.get("/huong-dan", public_pages::guide);
    route.get("/ho-tro", public_pages::support);
    route.get("/gioi-thieu", referral::show);
    route.get("/r/{code}", referral::redirect_link);

    for path in admin_pages::PAGES {
        route.get(*path, admin_pages::show);
    }

    route.fallback(async || laravel::abort(404));
}

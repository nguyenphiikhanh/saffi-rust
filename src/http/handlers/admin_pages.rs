use laravel::auth::Auth;
use laravel::inertia::{self, props};
use laravel::prelude::*;

use crate::models::User;

pub const PAGES: &[&str] = &[
    "/admin",
    "/admin/analytics",
    "/admin/orders",
    "/admin/withdrawals",
    "/admin/users",
    "/admin/blacklist",
    "/admin/transaction-history",
    "/admin/link-history",
    "/admin/tools",
    "/admin/checkin-gifts",
    "/admin/settings",
    "/admin/settings/shopee",
    "/admin/settings/tiktok-shop",
    "/admin/settings/lazada",
    "/admin/settings/email-templates",
    "/admin/settings/checkin-gift",
    "/admin/email-templates",
];

pub async fn show(auth: Auth<User>, request: Request) -> laravel::Result<Response> {
    let Some(user) = auth.user().await? else {
        return Ok(Redirect::to("/dang-nhap").into_response());
    };
    if user.role != "admin" {
        return Ok(Redirect::to("/").into_response());
    }
    let path = request.path();
    if path == "/admin/settings/checkin-gift" {
        return Ok(Redirect::to("/admin/checkin-gifts").into_response());
    }
    if path == "/admin/email-templates" {
        return Ok(Redirect::to("/admin/settings/email-templates").into_response());
    }
    Ok(inertia::render("Admin", props! { section => path, accountName => user.name }).into_response())
}

use laravel::auth::Auth;
use laravel::inertia::{self, props};
use laravel::prelude::*;

use crate::models::User;

pub async fn orders(auth: Auth<User>) -> laravel::Result<Response> {
    render(auth, "Orders").await
}

pub async fn profile(auth: Auth<User>) -> laravel::Result<Response> {
    render(auth, "Profile").await
}

pub async fn finance(auth: Auth<User>) -> laravel::Result<Response> {
    render(auth, "Finance").await
}

pub async fn gifts(auth: Auth<User>) -> laravel::Result<Response> {
    render(auth, "Gifts").await
}

pub async fn cashback(auth: Auth<User>) -> laravel::Result<Response> {
    render(auth, "Cashback").await
}

async fn render(auth: Auth<User>, component: &'static str) -> laravel::Result<Response> {
    let Some(user) = auth.user().await? else {
        return Ok(Redirect::to("/dang-nhap").into_response());
    };
    if user.role == "admin" {
        return Ok(Redirect::to("/admin").into_response());
    }
    if component == "Gifts" && !super::checkin_config::is_enabled().await? {
        return Ok(Redirect::to("/tai-chinh").into_response());
    }
    let platforms = if component == "Cashback" {
        super::link::enabled_platforms().await?
    } else {
        serde_json::Value::Null
    };
    let has_password = user.password.is_some();
    let email_verified = user.email_verified_at.is_some();
    Ok(inertia::render(
        component,
        props! { account => user, hasPassword => has_password, emailVerified => email_verified, platforms => platforms },
    )
    .into_response())
}

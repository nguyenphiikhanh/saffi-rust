use std::collections::HashMap;

use laravel::auth::social::{self, Provider};
use laravel::auth::{Auth, Authenticated, Passwords};
use laravel::db::{self, col};
use laravel::hash::{self, Password};
use laravel::inertia::{self, Inertia, Page, props};
use laravel::mail::{self, Message};
use laravel::model::{create, update};
use laravel::prelude::*;
use laravel::rate_limit::{self, Limit};
use laravel::validation::ValidRequest;

use crate::http::handlers::{home, site_settings};
use crate::models::{PersonalAccessToken, SocialAccount, User, Wallet};

#[laravel::query]
pub struct GoogleRedirectQuery {
    #[serde(rename = "ref")]
    ref_code: Option<String>,
}

#[laravel::query]
pub struct LoginQuery {
    code: Option<String>,
    error: Option<String>,
}

#[laravel::input]
#[validate(anyone)]
pub struct ForgotPassword {
    #[validate(required, email)]
    email: String,
}

#[laravel::query]
pub struct ResetPasswordQuery {
    token: String,
    email: String,
}

#[laravel::input]
#[validate(anyone)]
pub struct ResetPassword {
    #[validate(required)]
    token: String,
    #[validate(required, email)]
    email: String,
    #[validate(required, password(min = 6), confirmed)]
    password: Password,
}

#[laravel::input]
#[validate(anyone)]
pub struct ApiLogin {
    #[transform(lowercase)]
    #[validate(required, email)]
    email: String,
    #[validate(required)]
    password: Password,
}

#[laravel::input]
#[validate(anyone)]
pub struct ApiGoogleLogin {
    code: Option<String>,
    id_token: Option<String>,
    #[serde(rename = "ref")]
    ref_alias: Option<String>,
    ref_code: Option<String>,
}

#[laravel::query]
pub struct ApiUserListQuery {
    search: Option<String>,
    rank: Option<String>,
    limit: Option<u64>,
    sort: Option<String>,
    referred: Option<bool>,
}

#[derive(db::FromRow)]
struct UserListReferrer {
    referral_code: String,
    name: String,
    email: String,
}

#[laravel::input]
#[validate(authenticated)]
pub struct ApiPasswordUpdate {
    current_password: Option<Password>,
    #[validate(required, password(min = 6), confirmed)]
    password: Password,
}

#[laravel::input]
#[validate(authenticated)]
pub struct ApiUserUpdate {
    name: Option<String>,
    email_order_notifications: Option<bool>,
}

#[laravel::input]
#[validate(anyone)]
pub struct Login {
    #[transform(lowercase)]
    #[validate(required, email)]
    email: String,
    #[validate(required)]
    password: Password,
}

#[laravel::auth::page(login)]
pub async fn show(auth: Auth<User>, session: Session, Query(query): Query<LoginQuery>) -> laravel::Result<Response> {
    // PHP deployments can have the login page itself registered as the OAuth callback.
    if query.code.is_some() || query.error.is_some() {
        return Ok(google_callback(auth, session).await?.into_response());
    }

    Ok(inertia::render(
        "Login",
        props! {
            settings => site_settings::settings().await?,
            google_error => session.pull::<String>("google_login_error"),
            status => session.pull::<String>("auth_status"),
        },
    )
    .into_response())
}

pub async fn show_forgot_password(session: Session) -> laravel::Result<Page> {
    Ok(inertia::render(
        "ForgotPassword",
        props! {
            settings => site_settings::settings().await?,
            status => session.pull::<String>("auth_status"),
        },
    ))
}

pub async fn send_reset_link(
    passwords: Passwords<User>,
    form: ValidRequest<ForgotPassword>,
) -> laravel::Result<Redirect> {
    let key = format!("password-reset:{}", form.request().ip());
    let limit = Limit::per_minute(5);
    rate_limit::check(&key, limit).await??;
    rate_limit::hit(&key, limit).await?;

    passwords
        .send_reset_link_with(&form.email, async |user, token| {
            let url = route!(show_reset_password, token = &token, email = &form.email)?;
            let (subject, html) = reset_email_content(&user.name, &form.email, &url).await?;

            mail::to(&user).queue(Message::new().subject(subject).html(html)).await
        })
        .await?;

    Ok(Redirect::back().with(
        "auth_status",
        "Nếu email này có tài khoản, hướng dẫn đặt lại mật khẩu sẽ được gửi đến hộp thư.",
    ))
}

pub async fn show_reset_password(
    passwords: Passwords<User>,
    Query(query): Query<ResetPasswordQuery>,
) -> laravel::Result<Page> {
    let reset_valid = passwords.validate(&query.email, &query.token).await?.is_some();

    Ok(inertia::render(
        "ResetPassword",
        props! {
            settings => site_settings::settings().await?,
            token => query.token,
            email => query.email,
            reset_valid,
        },
    ))
}

pub async fn reset_password(
    passwords: Passwords<User>,
    form: ValidRequest<ResetPassword>,
) -> laravel::Result<Redirect> {
    let key = format!("password-reset-submit:{}", form.request().ip());
    let limit = Limit::per_minute(10);
    rate_limit::check(&key, limit).await??;
    rate_limit::hit(&key, limit).await?;

    passwords.reset(&form.email, &form.token, &form.password).await?;

    Ok(Redirect::to("/dang-nhap").with(
        "auth_status",
        "Mật khẩu đã được đặt lại. Bạn có thể đăng nhập bằng mật khẩu mới.",
    ))
}

async fn reset_email_content(name: &str, email: &str, reset_url: &str) -> laravel::Result<(String, String)> {
    let template =
        crate::models::EmailTemplate::first_where(crate::models::EmailTemplate::key.eq("reset_password")).await?;

    let year = laravel::now().year().to_string();
    let mut subject = template
        .as_ref()
        .filter(|template| template.is_active)
        .map(|template| template.subject.clone())
        .unwrap_or_else(|| "Đặt lại mật khẩu tài khoản Saffi".to_owned());
    let mut html = template
        .as_ref()
        .filter(|template| template.is_active)
        .map(|template| template.body_html.clone())
        .unwrap_or_else(|| {
            "<p>Xin chào {name},</p><p>Hãy đặt lại mật khẩu tại <a href=\"{reset_url}\">liên kết này</a>. Liên kết có hiệu lực trong 60 phút.</p>"
                .to_owned()
        });

    for (key, value) in [
        ("name", escape_html(name)),
        ("email", escape_html(email)),
        ("reset_url", escape_html(reset_url)),
        ("year", year),
    ] {
        subject = subject.replace(&format!("{{{key}}}"), &value);
        subject = subject.replace(&format!("{{${key}}}"), &value);
        html = html.replace(&format!("{{{key}}}"), &value);
        html = html.replace(&format!("{{${key}}}"), &value);
    }

    Ok((subject, html))
}

fn escape_html(value: &str) -> String {
    value
        .replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
        .replace('\'', "&#39;")
}

pub async fn google_redirect(Query(query): Query<GoogleRedirectQuery>, session: Session) -> laravel::Result<Redirect> {
    let ref_code = query
        .ref_code
        .filter(|code| !code.trim().is_empty() && code.len() <= 64);
    session.put("auth.google.ref_code", ref_code);

    social::provider(Provider::GOOGLE)
        .with([("prompt", "select_account")])
        .redirect()
}

pub async fn google_callback(auth: Auth<User>, session: Session) -> laravel::Result<Redirect> {
    let profile = match social::user(Provider::GOOGLE).await {
        Ok(profile) => profile,
        Err(social::Error::Denied) => {
            session.flash("google_login_error", "Bạn đã huỷ đăng nhập bằng Google.");
            return Ok(Redirect::to("/dang-nhap"));
        }
        Err(social::Error::InvalidState) => {
            session.flash(
                "google_login_error",
                "Phiên đăng nhập Google đã hết hạn. Vui lòng thử lại.",
            );
            return Ok(Redirect::to("/dang-nhap"));
        }
        Err(error) => return Err(error.into()),
    };

    let ref_code: Option<String> = session.pull("auth.google.ref_code");
    let Some(user) = find_or_create_google_user(
        &profile.id,
        profile.verified_email(),
        profile.name.as_deref(),
        ref_code.as_deref(),
    )
    .await?
    else {
        session.flash(
            "google_login_error",
            "Không thể xác minh email Google. Vui lòng thử tài khoản khác hoặc liên hệ hỗ trợ.",
        );
        return Ok(Redirect::to("/dang-nhap"));
    };

    auth.login(&user).remember(true).await?;

    if user.role == "admin" {
        return Ok(Redirect::to("/admin"));
    }
    Ok(Redirect::intended(home::show, ()))
}

async fn find_or_create_google_user(
    social_id: &str,
    verified_email: Option<&str>,
    profile_name: Option<&str>,
    ref_code: Option<&str>,
) -> laravel::Result<Option<User>> {
    let linked_account = SocialAccount::first_where(
        SocialAccount::social_provider.eq("google") & SocialAccount::social_id.eq(social_id),
    )
    .await?;

    if let Some(linked_account) = linked_account {
        if let Some(user) = User::first_where(User::id.eq(linked_account.user_id)).await? {
            ensure_wallet(&user).await?;
            return Ok(Some(user));
        }
    }

    let Some(email) = verified_email else {
        return Ok(None);
    };

    let user = if let Some(mut user) = User::first_where(User::email.eq(email)).await? {
        if user.email_verified_at.is_none() {
            update!(user {
                password: None,
                email_verified_at: laravel::now()
            })
            .await?;
        }
        user
    } else {
        let referrer = if let Some(code) = ref_code {
            User::first_where(User::referral_code.eq(code)).await?
        } else {
            None
        };
        let name = profile_name
            .filter(|name| !name.trim().is_empty())
            .unwrap_or(email)
            .to_owned();
        let referral_code = unique_referral_code().await?;
        let referred_by = referrer.as_ref().map(|user| user.referral_code.clone());
        let referred_at = referred_by.as_ref().map(|_| laravel::now());

        create!(User {
            name,
            email: email.to_owned(),
            email_order_notifications: true,
            email_verified_at: laravel::now(),
            password: None,
            referral_code,
            referred_by,
            referred_at,
        })
        .await?
    };

    ensure_wallet(&user).await?;

    if SocialAccount::first_where(SocialAccount::social_provider.eq("google") & SocialAccount::social_id.eq(social_id))
        .await?
        .is_none()
    {
        create!(SocialAccount {
            user_id: user.id,
            social_id: social_id.to_owned(),
            social_provider: "google",
            social_name: "Google",
        })
        .await?;
    }

    Ok(Some(user))
}

async fn ensure_wallet(user: &User) -> laravel::Result<()> {
    if Wallet::first_where(Wallet::user_id.eq(user.id)).await?.is_none() {
        create!(Wallet { user_id: user.id }).await?;
    }
    Ok(())
}

pub(crate) async fn unique_referral_code() -> laravel::Result<String> {
    loop {
        let code = laravel::str::random(6).to_ascii_uppercase();
        if User::first_where(User::referral_code.eq(&code)).await?.is_none() {
            return Ok(code);
        }
    }
}

pub async fn login(auth: Auth<User>, login: ValidRequest<Login>) -> laravel::Result<Redirect> {
    let limit = Limit::per_minute(5);
    let key = format!("login:{}|{}", login.email.to_lowercase(), login.request().ip());

    rate_limit::check(&key, limit).await??;

    if let Err(error) = auth.attempt(&login.email, &login.password).await {
        rate_limit::hit(&key, limit).await?;
        return Err(error);
    }

    rate_limit::clear(&key).await?;

    if auth.user().await?.is_some_and(|user| user.role == "admin") {
        return Ok(Redirect::to("/admin"));
    }
    Ok(Redirect::intended(home::show, ()))
}

pub async fn logout(auth: Auth<User>, inertia: Inertia) -> laravel::Result<Redirect> {
    auth.logout().await?;
    inertia.clear_history();

    Ok(Redirect::to("/"))
}

pub async fn api_login(form: ValidRequest<ApiLogin>) -> laravel::Result<Json<serde_json::Value>> {
    let key = format!("api-login:{}", form.request().ip());
    let limit = Limit::per_minute(5);
    rate_limit::check(&key, limit).await??;

    let Some(user) = User::first_where(User::email.eq(&form.email)).await? else {
        rate_limit::hit(&key, limit).await?;
        return Err(laravel::abort(422));
    };
    let Some(password_hash) = user.password.as_ref() else {
        rate_limit::hit(&key, limit).await?;
        return Err(laravel::abort(422));
    };
    if !hash::check(&form.password, password_hash).await {
        rate_limit::hit(&key, limit).await?;
        return Err(laravel::abort(422));
    }

    rate_limit::clear(&key).await?;
    let token = issue_api_token(&user).await?;

    Ok(Json(serde_json::json!({
        "success": true,
        "data": {
            "token": token,
            "user": user,
        },
        "message": "The request has succeeded."
    })))
}

pub async fn api_google_login(form: ValidRequest<ApiGoogleLogin>) -> laravel::Result<Json<serde_json::Value>> {
    let key = format!("api-google-login:{}", form.request().ip());
    let limit = Limit::per_minute(5);
    rate_limit::check(&key, limit).await??;

    let id_token = match (
        form.id_token.as_deref().filter(|token| !token.trim().is_empty()),
        form.code.as_deref().filter(|code| !code.trim().is_empty()),
    ) {
        (Some(token), None) => Some(token.to_owned()),
        (None, Some(code)) => crate::http::google_identity::exchange_code(code).await?,
        _ => None,
    };
    let Some(id_token) = id_token else {
        rate_limit::hit(&key, limit).await?;
        return Err(laravel::abort(422));
    };
    let Some(identity) = crate::http::google_identity::verify_id_token(&id_token).await? else {
        rate_limit::hit(&key, limit).await?;
        return Err(laravel::abort(401));
    };

    let ref_code = form.ref_alias.as_deref().or(form.ref_code.as_deref());
    let Some(user) = find_or_create_google_user(
        &identity.subject,
        Some(&identity.email),
        identity.name.as_deref(),
        ref_code,
    )
    .await?
    else {
        rate_limit::hit(&key, limit).await?;
        return Err(laravel::abort(401));
    };

    rate_limit::clear(&key).await?;
    let token = issue_api_token(&user).await?;
    Ok(Json(serde_json::json!({
        "success": true,
        "data": { "token": token, "user": user },
        "message": "The request has succeeded."
    })))
}

async fn issue_api_token(user: &User) -> laravel::Result<String> {
    let secret = laravel::str::random(40);
    let token_hash = crate::http::guards::sanctum_token_hash(&secret);
    let access_token = create!(PersonalAccessToken {
        tokenable_type: "App\\Models\\User",
        tokenable_id: user.id,
        name: "saffi_auth_token",
        token: token_hash,
        abilities: Some("[\"*\"]".to_owned()),
        last_used_at: None,
        expires_at: None,
    })
    .await?;
    Ok(format!("{}|{}", access_token.id, secret))
}

pub async fn api_user(Authenticated(user): Authenticated<User>) -> Json<serde_json::Value> {
    Json(serde_json::json!({
        "success": true,
        "data": user,
        "message": "The request has succeeded."
    }))
}

pub async fn api_update_user(
    Authenticated(mut user): Authenticated<User>,
    form: ValidRequest<ApiUserUpdate>,
) -> laravel::Result<Json<serde_json::Value>> {
    if form.name.is_none() && form.email_order_notifications.is_none() {
        return Err(laravel::abort(422));
    }
    if let Some(name) = form.name.as_deref() {
        if name.is_empty() || name.chars().count() > 35 {
            return Err(laravel::abort(422));
        }
    }

    let name = form.name.clone().unwrap_or_else(|| user.name.clone());
    let email_order_notifications = form.email_order_notifications.unwrap_or(user.email_order_notifications);
    update!(user {
        name,
        email_order_notifications
    })
    .await?;

    Ok(Json(serde_json::json!({
        "success": true,
        "data": user,
        "message": "The request has succeeded."
    })))
}

pub async fn api_user_list(
    Authenticated(admin): Authenticated<User>,
    Query(query): Query<ApiUserListQuery>,
) -> laravel::Result<Json<serde_json::Value>> {
    if admin.role != "admin" {
        return Err(laravel::abort(403));
    }

    let limit = query.limit.unwrap_or(10);
    if ![10, 20, 50, 100].contains(&limit) {
        return Err(laravel::abort(422));
    }

    let mut users = User::query()
        .left_join("wallets", User::id.eq(Wallet::user_id))
        .with(User::wallet)
        .filter(User::role.ne("admin"));
    users = match query.sort.as_deref() {
        Some("newest") => users.order_by(User::created_at.desc()).order_by(User::id.desc()),
        Some("oldest") => users.order_by(User::created_at.asc()).order_by(User::id.asc()),
        Some("balance_asc") => users
            .order_by(db::raw!("coalesce(wallets.available_balance, 0)").asc())
            .order_by(User::created_at.desc())
            .order_by(User::id.desc()),
        _ => users
            .order_by(Wallet::available_balance.desc())
            .order_by(User::created_at.desc())
            .order_by(User::id.desc()),
    };
    if query.referred == Some(true) {
        users = users.filter(User::referred_by.ne(""));
    }
    if let Some(search) = query.search.as_deref().filter(|value| !value.is_empty()) {
        let pattern = format!("%{search}%");
        users = users.filter(User::name.like(&pattern) | User::email.like(&pattern));
    }
    if let Some(rank) = query.rank.as_deref().filter(|value| !value.is_empty()) {
        users = users.filter(User::rank.eq(rank));
    }

    let page = users.paginate(limit).await?.with_query_string();
    let codes: Vec<_> = page
        .items()
        .iter()
        .filter_map(|user| user.referred_by.as_deref().filter(|code| !code.is_empty()))
        .collect();
    let referrers: Vec<UserListReferrer> = if codes.is_empty() {
        Vec::new()
    } else {
        db::table("users")
            .select(("referral_code", "name", "email"))
            .filter(col("referral_code").is_in(codes))
            .get()
            .await?
    };
    let referrers: HashMap<_, _> = referrers
        .into_iter()
        .map(|referrer| {
            (
                referrer.referral_code,
                serde_json::json!({"name": referrer.name, "email": referrer.email}),
            )
        })
        .collect();
    let page = page.map(|user| {
        let mut value = serde_json::to_value(&user).unwrap_or(serde_json::Value::Null);
        if let Some(wallet) = value.get_mut("wallet") {
            let available_balance = wallet
                .get("available_balance")
                .cloned()
                .unwrap_or(serde_json::Value::Null);
            *wallet = serde_json::json!({
                "user_id": user.id,
                "availableBalance": available_balance,
            });
        }
        if let Some(referrer) = user.referred_by.as_ref().and_then(|code| referrers.get(code)) {
            value["referrer"] = referrer.clone();
        }
        value
    });

    Ok(Json(serde_json::json!({
        "success": true,
        "data": page,
        "message": "The request has succeeded."
    })))
}

pub async fn api_logout(
    Authenticated(user): Authenticated<User>,
    request: Request,
) -> laravel::Result<Json<serde_json::Value>> {
    if let Some((id, secret)) = request.bearer_token().and_then(|token| token.split_once('|')) {
        if let Ok(id) = id.parse::<i64>() {
            let token_hash = crate::http::guards::sanctum_token_hash(secret);
            if let Some(access_token) = PersonalAccessToken::first_where(
                PersonalAccessToken::id.eq(id)
                    & PersonalAccessToken::tokenable_id.eq(user.id)
                    & PersonalAccessToken::tokenable_type.eq("App\\Models\\User")
                    & PersonalAccessToken::token.eq(token_hash),
            )
            .await?
            {
                access_token.delete().await?;
            }
        }
    }

    Ok(Json(serde_json::json!({
        "success": true,
        "data": null,
        "message": "The request has succeeded."
    })))
}

pub async fn api_update_password(
    Authenticated(mut user): Authenticated<User>,
    form: ValidRequest<ApiPasswordUpdate>,
) -> laravel::Result<Json<serde_json::Value>> {
    if let Some(password_hash) = user.password.as_ref() {
        let Some(current_password) = form.current_password.as_ref() else {
            return Err(laravel::abort(422));
        };
        if !hash::check(current_password, password_hash).await {
            return Err(laravel::abort(400));
        }
    }

    let password_hash = hash::make(&form.password).await?;
    update!(user {
        password: Some(password_hash)
    })
    .await?;

    Ok(Json(serde_json::json!({
        "success": true,
        "data": null,
        "message": "Cập nhật mật khẩu thành công."
    })))
}

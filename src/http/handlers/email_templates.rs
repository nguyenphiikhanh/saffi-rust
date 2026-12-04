use laravel::http::client;
use laravel::model::update;
use laravel::prelude::*;
use laravel::validation::{Sometimes, ValidRequest};
use serde::Serialize;
use serde_json::{Value, json};

use super::system_config::ensure_admin;
use crate::config::services::ResendTracking;
use crate::models::{EmailTemplate, User};

#[laravel::input]
#[validate(authenticated)]
pub struct TemplateUpdate {
    #[validate(required, max_length(255))]
    subject: Sometimes<String>,
    #[validate(required)]
    body_html: Sometimes<String>,
    is_active: Sometimes<bool>,
}

#[laravel::input]
#[validate(authenticated)]
pub struct TemplatePreview {
    subject: Option<String>,
    body_html: Option<String>,
}

#[laravel::input]
#[validate(authenticated)]
pub struct TestEmail {
    #[validate(required, email)]
    to_email: String,
    #[validate(required, max_length(255))]
    subject: Sometimes<String>,
    #[validate(required)]
    body_html: Sometimes<String>,
}

pub async fn index(admin: Authenticated<User>) -> laravel::Result<Json<Value>> {
    ensure_admin(&admin)?;
    Ok(response(templates().await?, "Lấy danh sách email template thành công"))
}

pub async fn show(admin: Authenticated<User>, request: Request) -> laravel::Result<Json<Value>> {
    ensure_admin(&admin)?;
    Ok(response(
        required_template(key(&request)?).await?,
        "Lấy chi tiết email template thành công",
    ))
}

pub async fn update(admin: Authenticated<User>, form: ValidRequest<TemplateUpdate>) -> laravel::Result<Json<Value>> {
    ensure_admin(&admin)?;
    let mut template = required_template(key(form.request())?).await?;
    let subject = form
        .subject
        .present()
        .map(String::as_str)
        .unwrap_or(&template.subject)
        .to_owned();
    let body_html = form
        .body_html
        .present()
        .map(String::as_str)
        .unwrap_or(&template.body_html)
        .to_owned();
    let is_active = form.is_active.present().copied().unwrap_or(template.is_active);
    update!(template {
        subject,
        body_html,
        is_active
    })
    .await?;
    Ok(response(template, "Cập nhật email template thành công"))
}

pub async fn preview(admin: Authenticated<User>, form: ValidRequest<TemplatePreview>) -> laravel::Result<Json<Value>> {
    ensure_admin(&admin)?;
    let key = key(form.request())?;
    let template = lookup(key).await?;
    let preview = render(
        key,
        template.as_ref(),
        form.subject.as_deref(),
        form.body_html.as_deref(),
    );
    Ok(response(preview, "Render preview email template thành công"))
}

pub async fn send_test(admin: Authenticated<User>, form: ValidRequest<TestEmail>) -> laravel::Result<Json<Value>> {
    ensure_admin(&admin)?;
    let key = key(form.request())?;
    let template = required_template(key).await?;
    let preview = render(
        key,
        Some(&template),
        form.subject.present().map(String::as_str),
        form.body_html.present().map(String::as_str),
    );

    let config = laravel::config();
    let resend = config.section::<ResendTracking>();
    let api_key = resend
        .api_key
        .as_deref()
        .filter(|key| !key.is_empty())
        .ok_or_else(|| laravel::abort_with(500, "Không thể gửi email thử nghiệm: thiếu cấu hình Resend."))?;
    let sender = resend
        .sender
        .as_deref()
        .filter(|email| !email.is_empty())
        .unwrap_or("noreply@saffi.vn");
    let response = client::post("https://api.resend.com/emails")
        .header("Authorization", format!("Bearer {api_key}"))
        .json(&json!({
            "from": sender,
            "to": [&form.to_email],
            "subject": format!("[TEST] {}", preview.subject),
            "html": preview.html,
        }))
        .await
        .map_err(|_| laravel::abort_with(500, "Không thể gửi email thử nghiệm qua Resend."))?;
    if !response.successful() {
        return Err(laravel::abort_with(500, "Không thể gửi email thử nghiệm qua Resend."));
    }
    Ok(Json(json!({
        "success": true,
        "message": format!("Đã gửi email thử nghiệm mẫu [{}] đến {}", template.name, form.to_email),
    })))
}

pub async fn seed(admin: Authenticated<User>) -> laravel::Result<Json<Value>> {
    ensure_admin(&admin)?;
    crate::seeders::email_templates().await?;
    Ok(response(
        templates().await?,
        "Khởi tạo danh sách mẫu email mặc định thành công!",
    ))
}

pub async fn reset(admin: Authenticated<User>, request: Request) -> laravel::Result<Json<Value>> {
    ensure_admin(&admin)?;
    let key = key(&request)?;
    required_template(key).await?;
    crate::seeders::reset_email_template(key).await?;
    Ok(response(
        required_template(key).await?,
        "Khôi phục email template về mặc định thành công",
    ))
}

fn key(request: &Request) -> laravel::Result<&str> {
    request.route("key").ok_or_else(|| laravel::abort(404))
}

async fn lookup(key: &str) -> laravel::Result<Option<EmailTemplate>> {
    EmailTemplate::first_where(EmailTemplate::key.eq(key)).await
}

async fn required_template(key: &str) -> laravel::Result<EmailTemplate> {
    lookup(key)
        .await?
        .ok_or_else(|| laravel::abort_with(404, format!("Không tìm thấy email template với key: {key}")))
}

async fn templates() -> laravel::Result<Vec<EmailTemplate>> {
    EmailTemplate::query().order_by(EmailTemplate::id.asc()).get().await
}

#[derive(Serialize)]
struct RenderedTemplate<'a> {
    key: &'a str,
    subject: String,
    html: String,
    available_variables: &'a [String],
}

fn render<'a>(
    key: &'a str,
    template: Option<&'a EmailTemplate>,
    subject: Option<&str>,
    body: Option<&str>,
) -> RenderedTemplate<'a> {
    let app = laravel::config();
    let app_url = app.app.url.to_string();
    let reset_url = format!(
        "{}/dat-lai-mat-khau?token=TEST_RESET_TOKEN",
        app_url.trim_end_matches('/')
    );
    let year = laravel::now().year().to_string();
    let variables = [
        ("name", "Nguyễn Văn A"),
        ("email", "nguyenvana@example.com"),
        ("order_id", "2407289999"),
        ("amount", "150000"),
        ("commission", "150000"),
        ("reset_url", reset_url.as_str()),
        ("year", year.as_str()),
    ];

    RenderedTemplate {
        key,
        subject: substitute(
            subject
                .or_else(|| template.map(|item| item.subject.as_str()))
                .unwrap_or(""),
            &variables,
        ),
        html: substitute(
            body.or_else(|| template.map(|item| item.body_html.as_str()))
                .unwrap_or(""),
            &variables,
        ),
        available_variables: template
            .and_then(|item| item.available_variables.as_ref())
            .map(|value| value.0.as_slice())
            .unwrap_or_default(),
    }
}

pub(super) fn substitute(template: &str, variables: &[(&str, &str)]) -> String {
    let mut result = template.to_owned();
    for (key, value) in variables {
        for marker in [
            format!("{{{{ ${key} }}}}"),
            format!("{{{{${key}}}}}"),
            format!("{{${key}}}"),
            format!("{{{key}}}"),
        ] {
            result = result.replace(&marker, value);
        }
    }
    result
}

fn response(data: impl Serialize, message: &str) -> Json<Value> {
    Json(json!({"success": true, "data": data, "message": message}))
}

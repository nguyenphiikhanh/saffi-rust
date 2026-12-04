use app::models::User;
use laravel::http::client;
use laravel::model::update;
use laravel::testing::prelude::*;

fn app_with_resend() -> Application {
    app::testing::configure()
        .with_envs([
            ("RESEND_API_KEY", "test-key"),
            ("RESEND_TRACKING_EMAIL", "sender@example.test"),
        ])
        .create()
}

#[laravel::test(app = app_with_resend)]
async fn admins_can_manage_preview_and_send_test_templates(app: Application) {
    let regular = User::factory().create().await.unwrap();
    let mut admin = User::factory().create().await.unwrap();
    update!(admin { role: "admin" }).await.unwrap();
    let token = login(&app, &admin).await;
    let regular_token = login(&app, &regular).await;
    let root = "/api/admin/email-templates";
    let url = format!("{root}/new_order");
    let http = client::fake().with("api.resend.com/emails", json!({"id":"test-id"}));

    app.get(root).token(&regular_token).await.assert_forbidden();
    app.post(&format!("{root}/seed")).token(&token).await.assert_ok();
    app.get(root)
        .token(&token)
        .await
        .assert_ok()
        .assert_json_count_at("data", 4);
    app.get(&url)
        .token(&token)
        .await
        .assert_ok()
        .assert_json_path("data.available_variables.0", "name");
    app.put(&url)
        .token(&token)
        .json(json!({"subject": "Đơn {order_id}"}))
        .await
        .assert_ok()
        .assert_json_path("data.subject", "Đơn {order_id}");
    app.post(&format!("{url}/preview"))
        .token(&token)
        .json(json!({"body_html": "<p>{{ $name }}: {amount}</p>"}))
        .await
        .assert_ok()
        .assert_json_path("data.subject", "Đơn 2407289999")
        .assert_json_path("data.html", "<p>Nguyễn Văn A: 150000</p>");
    app.post(&format!("{url}/send-test"))
        .token(&token)
        .json(json!({"to_email":"recipient@example.com"}))
        .await
        .assert_ok()
        .assert_json_path("success", true);
    http.assert_sent_count(1);
    http.assert_sent(|request| {
        request.data()["subject"] == "[TEST] Đơn 2407289999" && request.data()["to"][0] == "recipient@example.com"
    });
    let other = format!("{root}/complete_order");
    app.put(&other)
        .token(&token)
        .json(json!({"subject": "Mẫu hoàn tiền đã chỉnh sửa"}))
        .await
        .assert_ok();
    app.post(&format!("{url}/reset"))
        .token(&token)
        .await
        .assert_ok()
        .assert_json_path("data.subject", "[SAFFI] ĐƠN HÀNG #{order_id} ĐÃ ĐƯỢC GHI NHẬN");
    app.get(&other)
        .token(&token)
        .await
        .assert_ok()
        .assert_json_path("data.subject", "Mẫu hoàn tiền đã chỉnh sửa");
    app.get(&format!("{root}/missing"))
        .token(&token)
        .await
        .assert_not_found();
}

async fn login(app: &Application, user: &User) -> String {
    let response = app
        .post("/api/auth/login")
        .json(json!({"email": user.email, "password": "password"}))
        .await;
    response.assert_ok();
    response.json()["data"]["token"].as_str().unwrap().to_owned()
}

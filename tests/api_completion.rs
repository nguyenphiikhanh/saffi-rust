use app::models::{LinkGeneration, User};
use laravel::db::{self, values};
use laravel::http::client;
use laravel::http::client::Attachment;
use laravel::model::{create, update};
use laravel::storage;
use laravel::testing::prelude::*;
use laravel::time::Timestamp;

fn app_with_integrations() -> Application {
    app::testing::configure()
        .with_envs([
            ("SHOPEE_BASE_API", "https://shopee-batch.example.test"),
            ("ZALO_BOT_API_KEY", "test-zalo"),
            ("TURNSTILE_SECRET_KEY", ""),
        ])
        .create()
}

#[laravel::test(app = app_with_integrations)]
async fn checkin_awards_one_early_bird_and_rejects_duplicates(app: Application) {
    let (user, regular, admin) = setup(&app).await;
    let first = app.post("/api/spoint/checkin").token(&regular).json(json!({})).await;
    first
        .assert_ok()
        .assert_json_path("data.total_points", 3)
        .assert_json_path("data.early_bird_rank", 1);
    app.post("/api/spoint/checkin")
        .token(&regular)
        .json(json!({}))
        .await
        .assert_status(400);

    let second = User::factory().create().await.unwrap();
    let second_token = login(&app, &second).await;
    app.post("/api/spoint/checkin")
        .token(&second_token)
        .json(json!({}))
        .await
        .assert_ok()
        .assert_json_path("data.total_points", 1);
    app.get("/api/spoint/status")
        .token(&regular)
        .await
        .assert_ok()
        .assert_json_path("data.early_birds_today.0.user.id", user.id);

    app.put("/api/admin/system-config/checkin-gift/priority-users")
        .token(&admin)
        .json(json!({"enabled":true,"user_ids":[second.id]}))
        .await
        .assert_ok();
    app.post("/api/admin/system-config/checkin-gift/trigger-auto-early-bird")
        .token(&admin)
        .await
        .assert_status(400);
}

#[laravel::test(app = app_with_integrations)]
async fn admins_can_award_the_daily_first_prize_to_the_priority_group(app: Application) {
    let (user, regular, admin) = setup(&app).await;
    app.put("/api/admin/system-config/checkin-gift/priority-users")
        .token(&admin)
        .json(json!({"enabled":true,"user_ids":[user.id]}))
        .await
        .assert_ok();
    let path = "/api/admin/system-config/checkin-gift/trigger-auto-early-bird";
    app.post(path).token(&regular).await.assert_forbidden();
    app.post(path)
        .token(&admin)
        .await
        .assert_ok()
        .assert_json_path("data.checkin.user.id", user.id)
        .assert_json_path("data.early_bird_points", 2);
    app.post(path).token(&admin).await.assert_status(400);
}

#[laravel::test]
async fn branding_upload_replaces_public_assets(app: Application) {
    let (_, regular, admin) = setup(&app).await;
    let disk = storage::fake("public").unwrap();
    let path = "/api/admin/system-config/site-settings/assets/favicon";
    app.post(path)
        .token(&regular)
        .attach("image", Attachment::fake_image("icon.png", 32, 32))
        .await
        .assert_forbidden();
    let first = app
        .post(path)
        .token(&admin)
        .attach("image", Attachment::fake_image("icon.png", 32, 32))
        .await;
    first.assert_ok();
    let previous = first.json()["data"]["favicon"].as_str().unwrap().to_owned();
    let previous = previous.strip_prefix("/storage/").unwrap();
    disk.assert_exists(previous).await;

    let second = app
        .post(path)
        .token(&admin)
        .attach("image", Attachment::fake_image("icon.png", 32, 32))
        .await;
    second.assert_ok();
    let current = second.json()["data"]["favicon"].as_str().unwrap().to_owned();
    disk.assert_missing(previous).await;
    disk.assert_exists(current.strip_prefix("/storage/").unwrap()).await;
    app.get("/api/site-settings")
        .await
        .assert_ok()
        .assert_json_path("data.favicon", current);
}

#[laravel::test(app = app_with_integrations)]
async fn administrators_and_the_zalo_bot_can_replace_shopee_links(app: Application) {
    let (_, regular, admin) = setup(&app).await;
    let http = client::fake().with(
        "shopee-batch.example.test/gql*",
        json!({
            "data":{"batchCustomLink":[{"shortLink":"https://s.shopee.vn/converted"},{}]}
        }),
    );
    app.put("/api/admin/system-config/shopee_cookie")
        .token(&admin)
        .json(json!({"shopee_cookies":"test-cookie","blacklist":true}))
        .await
        .assert_ok();
    let request = json!({"text":"Mua https://s.shopee.vn/abc, hoặc https://s.shopee.vn/xyz."});
    let expected = "Mua https://s.shopee.vn/converted, hoặc https://s.shopee.vn/xyz.";
    app.post("/api/link/replace").json(&request).await.assert_unauthorized();
    app.post("/api/admin/link/replace")
        .token(&regular)
        .json(&request)
        .await
        .assert_forbidden();
    app.post("/api/link/replace")
        .header("X-API-KEY", "test-zalo")
        .json(&request)
        .await
        .assert_ok()
        .assert_json_path("data.text", expected);
    app.post("/api/admin/link/replace")
        .token(&admin)
        .json(&request)
        .await
        .assert_ok()
        .assert_json_path("data.text", expected);
    http.assert_sent_count(2);
}

#[laravel::test]
async fn order_listing_and_analytics_apply_scope_and_month(app: Application) {
    let (user, regular, admin) = setup(&app).await;
    create!(LinkGeneration {
        user_id: user.id,
        sub_id: Some("ref-123"),
        r#type: 3,
        origin_link: "https://lazada.vn/example",
        affiliate_link: "https://lazada.vn/affiliate",
    })
    .await
    .unwrap();
    for (id, sub, time, commission) in [
        ("A", "ref-123", "2026-10-01T02:00:00Z", 10000),
        ("B", "unlinked", "2026-11-02T02:00:00Z", 20000),
    ] {
        let date: Timestamp = time.parse().unwrap();
        db::table("orders")
            .insert(values! {
                order_id:id, sub_id:sub, order_time:date, order_status:"Completed",
                actual_commission:commission, user_commission:1000, created_at:date,
            })
            .await
            .unwrap();
    }
    app.get("/api/order")
        .token(&regular)
        .await
        .assert_ok()
        .assert_json_path("data.total", 1)
        .assert_json_path("data.data.0.order_id", "A")
        .assert_json_missing_path("data.data.0.user_email");
    app.get("/api/order?type=3")
        .token(&admin)
        .await
        .assert_ok()
        .assert_json_path("data.total", 1)
        .assert_json_path("data.data.0.user_id", user.id);
    app.get("/api/analytics/stat")
        .await
        .assert_ok()
        .assert_json_path("data.total_paid_commission", 30000);
    app.get("/api/admin/analytics?key=commission-analytic&month=2026-10")
        .token(&admin)
        .await
        .assert_ok()
        .assert_json_path("data.total_commission", 10000.0)
        .assert_json_path("data.total_fee", 1098.0);
    app.get("/api/admin/analytics?key=affiliate-analytic&month=2026-10")
        .token(&admin)
        .await
        .assert_ok()
        .assert_json_path("data.lazada_orders", 1);
    app.get("/api/admin/analytics?key=order-analytic")
        .token(&regular)
        .await
        .assert_forbidden();
}

async fn setup(app: &Application) -> (User, String, String) {
    let user = User::factory().create().await.unwrap();
    let mut admin = User::factory().create().await.unwrap();
    update!(admin { role: "admin" }).await.unwrap();
    let regular_token = login(app, &user).await;
    let admin_token = login(app, &admin).await;
    (user, regular_token, admin_token)
}

async fn login(app: &Application, user: &User) -> String {
    let response = app
        .post("/api/auth/login")
        .json(json!({"email":user.email,"password":"password"}))
        .await;
    response.assert_ok();
    response.json()["data"]["token"].as_str().unwrap().to_owned()
}

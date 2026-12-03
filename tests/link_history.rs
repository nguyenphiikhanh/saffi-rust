use app::models::{LinkGeneration, User};
use laravel::model::{create, update};
use laravel::testing::prelude::*;
use laravel::time::Timestamp;

#[laravel::test]
async fn admins_can_filter_link_history_and_regular_users_cannot_read_it(app: Application) {
    let owner = User::factory().create().await.unwrap();
    let mut admin = User::factory().create().await.unwrap();
    update!(admin { role: "admin" }).await.unwrap();

    for (kind, code, date) in [
        (1, "shop-old", "2026-10-09T23:59:59Z"),
        (1, "shop-target", "2026-10-10T23:59:59Z"),
        (2, "tik-target", "2026-10-10T21:00:00Z"),
    ] {
        let created_at: Timestamp = date.parse().unwrap();
        create!(LinkGeneration {
            user_id: owner.id,
            r#type: kind,
            sub_id: Some(code),
            origin_link: "https://shopee.vn/product/1/2",
            affiliate_link: "https://shopee.vn/affiliate",
            created_at,
        })
        .await
        .unwrap();
    }

    let user_token = login(&app, &owner).await;
    let admin_token = login(&app, &admin).await;
    app.get("/api/admin/link-history")
        .token(&user_token)
        .await
        .assert_forbidden()
        .assert_json_path("success", false);
    app.get(&format!(
        "/api/admin/link-history?userId={}&type=1&startDate=2026-10-10&endDate=2026-10-10&limit=20",
        owner.id
    ))
    .token(&admin_token)
    .await
    .assert_ok()
    .assert_json_path("data.total", 1)
    .assert_json_path("data.per_page", 20)
    .assert_json_path("data.data.0.sub_id", "shop-target")
    .assert_json_path("data.data.0.user.id", owner.id)
    .assert_json_missing_path("data.data.0.user.password");
    app.get("/api/admin/link-history?subId=shop-old")
        .token(&admin_token)
        .await
        .assert_ok()
        .assert_json_path("data.total", 1);
    app.get("/api/admin/link-history?limit=11")
        .token(&admin_token)
        .await
        .assert_status(422);
}

async fn login(app: &Application, user: &User) -> String {
    let response = app
        .post("/api/auth/login")
        .json(json!({"email": user.email, "password": "password"}))
        .await;
    response.assert_ok();
    response.json()["data"]["token"].as_str().unwrap().to_owned()
}

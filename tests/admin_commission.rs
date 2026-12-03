use app::models::User;
use laravel::model::update;
use laravel::testing::prelude::*;

#[laravel::test]
async fn admins_can_manage_commission_blacklist_and_platforms(app: Application) {
    let user = User::factory().create().await.unwrap();
    let mut admin = User::factory().create().await.unwrap();
    update!(admin { role: "admin" }).await.unwrap();
    let token = login(&app, &admin).await;
    let user_token = login(&app, &user).await;
    let blacklist = "/api/admin/blacklist-commission";
    let config = "/api/admin/system-config";

    app.get(blacklist).token(&user_token).await.assert_forbidden();
    app.get(config).token(&user_token).await.assert_forbidden();
    for _ in 0..2 {
        app.post(blacklist)
            .token(&token)
            .json(json!({"user_id": user.id}))
            .await
            .assert_ok();
    }
    let list = app.get(blacklist).token(&token).await;
    list.assert_ok()
        .assert_json_path("data.total", 1)
        .assert_json_path("data.data.0.user_id", user.id)
        .assert_json_path("data.data.0.email", &user.email);
    let id = list.json()["data"]["data"][0]["id"].as_i64().unwrap();
    app.delete(&format!("{blacklist}/{id}")).token(&token).await.assert_ok();
    app.get(blacklist)
        .token(&token)
        .await
        .assert_ok()
        .assert_json_path("data.total", 0);

    let platforms = r#"{"shopee":true,"tiktok":false,"lazada":true,"shopeefood":false}"#;
    app.post(config)
        .token(&token)
        .json(json!({"platforms":platforms}))
        .await
        .assert_ok();
    app.get(config)
        .token(&token)
        .await
        .assert_ok()
        .assert_json_path("data.key", "platforms_status")
        .assert_json_path("data.value", platforms);
    app.get("/hoan-tien")
        .acting_as(&user)
        .await
        .assert_inertia()
        .component("Cashback")
        .equals("platforms.lazada", true);
}

async fn login(app: &Application, user: &User) -> String {
    let response = app
        .post("/api/auth/login")
        .json(json!({"email": user.email, "password": "password"}))
        .await;
    response.assert_ok();
    response.json()["data"]["token"].as_str().unwrap().to_owned()
}

#[laravel::test]
async fn commission_settings_apply_php_defaults_and_validate_updates(app: Application) {
    let user = User::factory().create().await.unwrap();
    let mut admin = User::factory().create().await.unwrap();
    update!(admin { role: "admin" }).await.unwrap();
    let token = login(&app, &admin).await;
    let user_token = login(&app, &user).await;
    let path = "/api/admin/system-config/commission";

    app.get(path).token(&user_token).await.assert_forbidden();
    let initial = app.get(path).token(&token).await;
    initial
        .assert_ok()
        .assert_json_path("data.shopee.service_fee", 0.98)
        .assert_json_path("data.lazada.rank_rates.obsidian", 80.0);
    let mut settings = initial.json()["data"].clone();
    settings["shopee"]["tax"] = json!(101);
    app.put(path)
        .token(&token)
        .json(json!({"settings": settings}))
        .await
        .assert_status(422);

    settings["shopee"]["tax"] = json!("9.5");
    settings["lazada"]["rank_rates"]["silver"] = json!("65");
    app.put(path)
        .token(&token)
        .json(json!({"settings": settings}))
        .await
        .assert_ok()
        .assert_json_path("data.shopee.tax", 9.5)
        .assert_json_path("data.lazada.rank_rates.silver", 65.0);
    app.get(path)
        .token(&token)
        .await
        .assert_ok()
        .assert_json_path("data.lazada.rank_rates.silver", 65.0);
}

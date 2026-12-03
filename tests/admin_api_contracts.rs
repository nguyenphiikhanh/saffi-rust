use app::models::{User, Wallet, WalletTransaction};
use laravel::model::{create, update};
use laravel::testing::prelude::*;
use laravel::time::Timestamp;

#[laravel::test]
async fn admin_history_lists_wallet_owners_and_filters_member_transactions(app: Application) {
    let (owner, token, regular) = setup(&app).await;
    let wallet = create!(Wallet {
        user_id: owner.id,
        available_balance: 15000
    })
    .await
    .unwrap();
    for (kind, status, date) in [
        ("commission", "success", "2026-10-10T19:00:00Z"),
        ("withdrawal", "pending", "2026-10-10T20:00:00Z"),
        ("commission", "success", "2026-10-11T00:00:00Z"),
    ] {
        let created_at: Timestamp = date.parse().unwrap();
        create!(WalletTransaction {
            wallet_id: wallet.id,
            r#type: kind,
            status,
            amount: 15000,
            created_at
        })
        .await
        .unwrap();
    }

    let root = "/api/admin/history-transaction";
    app.get(root).token(&regular).await.assert_forbidden();
    app.get(root)
        .token(&token)
        .await
        .assert_ok()
        .assert_json_path("data.total", 3)
        .assert_json_path("data.data.0.wallet.user.id", owner.id);
    app.get(&format!(
        "{root}/{}?start_date=2026-10-10&end_date=2026-10-10&type=commission&status=success&limit=20",
        owner.id
    ))
    .token(&token)
    .await
    .assert_ok()
    .assert_json_path("data.total", 1)
    .assert_json_path("data.per_page", 20)
    .assert_json_path("data.data.0.type", "commission");
    app.get(&format!("{root}/{}/overview", owner.id))
        .token(&token)
        .await
        .assert_ok()
        .assert_json_path("data.wallet.available_balance", 15000);
    app.get(&format!("{root}/0/overview"))
        .token(&token)
        .await
        .assert_ok()
        .assert_json_path("data", serde_json::Value::Null);
}

#[laravel::test]
async fn admins_can_update_site_settings_without_changing_branding_assets(app: Application) {
    let (_, token, regular) = setup(&app).await;
    let url = "/api/admin/system-config/site-settings";
    let input = json!({
        "site_name":"Saffi thử nghiệm",
        "seo_description":"Hoàn tiền",
        "contact_email":"test@example.com",
        "contact_zalo":"https://zalo.me/saffi",
        "favicon":"/user-input.webp"
    });
    app.put(url).token(&regular).json(&input).await.assert_forbidden();
    app.put(url)
        .token(&token)
        .json(&input)
        .await
        .assert_ok()
        .assert_json_path("data.site_name", "Saffi thử nghiệm")
        .assert_json_path("data.favicon", "/saficon.webp");
    app.get("/api/site-settings")
        .await
        .assert_ok()
        .assert_json_path("data.contact_email", "test@example.com");
    let mut invalid = input;
    invalid["contact_zalo"] = json!("invalid");
    app.put(url).token(&token).json(invalid).await.assert_status(422);
}

async fn setup(app: &Application) -> (User, String, String) {
    let user = User::factory().create().await.unwrap();
    let mut admin = User::factory().create().await.unwrap();
    update!(admin { role: "admin" }).await.unwrap();
    let token = login(app, &admin).await;
    let regular = login(app, &user).await;
    (user, token, regular)
}

async fn login(app: &Application, user: &User) -> String {
    let response = app
        .post("/api/auth/login")
        .json(json!({"email": user.email, "password": "password"}))
        .await;
    response.assert_ok();
    response.json()["data"]["token"].as_str().unwrap().to_owned()
}

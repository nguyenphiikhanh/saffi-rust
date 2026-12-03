use app::models::User;
use laravel::testing::prelude::*;

#[laravel::test]
async fn owners_can_save_and_read_bank_accounts(app: Application) {
    let user = User::factory().create().await.unwrap();
    let response = app
        .post("/api/auth/login")
        .json(json!({"email": user.email, "password": "password"}))
        .await;
    response.assert_ok();
    let body = response.json();
    let token = body["data"]["token"].as_str().unwrap();
    let path = format!("/api/bank-account/{}", user.id);

    app.get(&path)
        .token(token)
        .await
        .assert_ok()
        .assert_json_path("data", serde_json::Value::Null);

    for account_no in ["000123", "000456"] {
        app.put(&path)
            .token(token)
            .json(json!({
                "bank_id": "970436",
                "bank_name": "Vietcombank",
                "account_no": account_no,
                "account_name": "NGUYEN VAN A"
            }))
            .await
            .assert_ok()
            .assert_json_path("data", serde_json::Value::Null);
    }

    app.get(&path)
        .token(token)
        .await
        .assert_ok()
        .assert_json_path("data.account_no", "000456")
        .assert_json_missing_path("data.id");

    app.get(&format!("/api/bank-account/{}", user.id + 1))
        .token(token)
        .await
        .assert_forbidden()
        .assert_json_path("success", false);
}

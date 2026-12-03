use app::models::{User, Wallet, WalletTransaction};
use laravel::model::create;
use laravel::testing::prelude::*;
use laravel::time::Timestamp;

#[laravel::test]
async fn leaderboard_counts_successful_order_commissions_for_the_requested_month(app: Application) {
    let first = User::factory().create().await.unwrap();
    let second = User::factory().create().await.unwrap();
    let first_wallet = create!(Wallet { user_id: first.id }).await.unwrap();
    let second_wallet = create!(Wallet { user_id: second.id }).await.unwrap();

    for (wallet_id, kind, status, amount, date) in [
        (first_wallet.id, "commission", "success", 60, "2026-10-01T01:00:00Z"),
        (first_wallet.id, "commission", "success", 20, "2026-10-31T12:00:00Z"),
        (first_wallet.id, "commission", "success", 900, "2026-11-01T01:00:00Z"),
        (first_wallet.id, "commission", "pending", 1000, "2026-10-02T01:00:00Z"),
        (
            first_wallet.id,
            "referral_commission",
            "success",
            2000,
            "2026-10-02T01:00:00Z",
        ),
        (second_wallet.id, "commission", "success", 100, "2026-10-02T01:00:00Z"),
    ] {
        let created_at: Timestamp = date.parse().unwrap();
        create!(WalletTransaction {
            wallet_id,
            r#type: kind,
            status,
            amount,
            created_at
        })
        .await
        .unwrap();
    }

    let login = app
        .post("/api/auth/login")
        .json(json!({"email": first.email, "password": "password"}))
        .await;
    login.assert_ok();
    let body = login.json();
    let token = body["data"]["token"].as_str().unwrap();

    app.get("/api/stat/leaderboard?month=2026-10")
        .token(token)
        .await
        .assert_ok()
        .assert_json_path("data.targetMonth", "2026-10")
        .assert_json_path("data.allTime.0.userId", first.id)
        .assert_json_path("data.allTime.0.totalCommission", "980")
        .assert_json_path("data.allTime.0.totalOrders", 3)
        .assert_json_path("data.monthly.0.userId", second.id)
        .assert_json_path("data.monthly.1.totalCommission", "80")
        .assert_json_path("data.monthly.1.totalOrders", 2);

    app.get("/api/stat/leaderboard?month=invalid")
        .token(token)
        .await
        .assert_status(422);
}

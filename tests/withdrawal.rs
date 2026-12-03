use app::models::{User, Wallet, WalletTransaction};
use laravel::model::{create, update};
use laravel::testing::prelude::*;

#[laravel::test]
async fn withdrawals_move_funds_once_and_allow_admin_to_reject_or_approve(app: Application) {
    let owner = User::factory().create().await.unwrap();
    let mut admin = User::factory().create().await.unwrap();
    update!(admin { role: "admin" }).await.unwrap();
    let wallet = create!(Wallet {
        user_id: owner.id,
        available_balance: 100000,
    })
    .await
    .unwrap();
    let token = login(&app, &owner).await;
    let admin_token = login(&app, &admin).await;

    app.post("/api/wallet/withdraw")
        .token(&token)
        .json(json!({"amount": 10000}))
        .await
        .assert_status(422)
        .assert_json_path("message", "Bank account is not exist!");

    app.put(&format!("/api/bank-account/{}", owner.id))
        .token(&token)
        .json(json!({
            "bank_id": "970436",
            "bank_name": "Vietcombank",
            "account_no": "000123",
            "account_name": "Nguyễn Văn A"
        }))
        .await
        .assert_ok();

    app.post("/api/wallet/withdraw")
        .token(&token)
        .json(json!({"amount": "60000.50"}))
        .await
        .assert_ok();
    app.post("/api/wallet/withdraw")
        .token(&token)
        .json(json!({"amount": 60000}))
        .await
        .assert_status(422)
        .assert_json_path("message", "Insufficient balance!");

    let transaction = WalletTransaction::first_where(WalletTransaction::wallet_id.eq(wallet.id))
        .await
        .unwrap()
        .unwrap();
    assert_eq!(transaction.amount, -60000);
    assert_eq!(transaction.status, "pending");
    assert!(transaction.reference_id.as_deref().unwrap().starts_with("WD"));
    assert!(
        transaction
            .qr_code_url
            .as_deref()
            .unwrap()
            .contains("accountName=Nguy%E1%BB%85n%20V%C4%83n%20A")
    );
    assert_balances(&app, &token, 40000, 60000, 0).await;

    let path = format!("/api/wallet/withdrawals/{}/status", transaction.id);
    app.put(&path)
        .token(&token)
        .json(json!({"status": "success"}))
        .await
        .assert_forbidden();

    for _ in 0..2 {
        app.put(&path)
            .token(&admin_token)
            .json(json!({"status": "rejected", "rejectReason": "Sai số tài khoản"}))
            .await
            .assert_ok();
    }
    let rejected = WalletTransaction::find(transaction.id).await.unwrap().unwrap();
    assert_eq!(rejected.reject_reason.as_deref(), Some("Sai số tài khoản"));
    assert_balances(&app, &token, 100000, 0, 0).await;

    app.put(&path)
        .token(&admin_token)
        .json(json!({"status": "success"}))
        .await
        .assert_status(422);

    app.post("/api/wallet/withdraw")
        .token(&token)
        .json(json!({"amount": 25000}))
        .await
        .assert_ok();
    let pending = WalletTransaction::first_where(
        WalletTransaction::wallet_id.eq(wallet.id) & WalletTransaction::status.eq("pending"),
    )
    .await
    .unwrap()
    .unwrap();
    for _ in 0..2 {
        app.put(&format!("/api/wallet/withdrawals/{}/status", pending.id))
            .token(&admin_token)
            .json(json!({"status": "success"}))
            .await
            .assert_ok();
    }
    assert_balances(&app, &token, 75000, 0, 25000).await;
}

async fn login(app: &Application, user: &User) -> String {
    let response = app
        .post("/api/auth/login")
        .json(json!({"email": user.email, "password": "password"}))
        .await;
    response.assert_ok();
    response.json()["data"]["token"].as_str().unwrap().to_owned()
}

async fn assert_balances(app: &Application, token: &str, available: i64, pending: i64, paid: i64) {
    app.get("/api/wallet")
        .token(token)
        .await
        .assert_ok()
        .assert_json_path("data.available_balance", available)
        .assert_json_path("data.pending_balance", pending)
        .assert_json_path("data.total_paid", paid);
}

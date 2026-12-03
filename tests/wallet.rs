use app::models::{User, Wallet, WalletTransaction};
use laravel::model::{create, update};
use laravel::testing::prelude::*;

#[laravel::test]
async fn wallet_reads_are_scoped_and_paginated(app: Application) {
    let user = User::factory().create().await.unwrap();
    let login = app
        .post("/api/auth/login")
        .json(json!({"email": user.email, "password": "password"}))
        .await;
    login.assert_ok();
    let body = login.json();
    let token = body["data"]["token"].as_str().unwrap();

    app.get("/api/wallet")
        .token(token)
        .await
        .assert_ok()
        .assert_json_path("data", serde_json::Value::Null);

    app.get("/api/wallet/transactions")
        .token(token)
        .await
        .assert_ok()
        .assert_json_path("data.total", 0);
    let wallet = Wallet::first_where(Wallet::user_id.eq(user.id)).await.unwrap().unwrap();
    for (wallet_id, kind, amount) in [
        (wallet.id, "withdrawal", -50000),
        (wallet.id, "commission", 100000),
        (wallet.id + 1, "withdrawal", -25000),
    ] {
        create!(WalletTransaction {
            wallet_id,
            r#type: kind,
            amount,
            status: "pending"
        })
        .await
        .unwrap();
    }

    app.get("/api/wallet/withdrawals")
        .token(token)
        .await
        .assert_ok()
        .assert_json_path("data.total", 1)
        .assert_json_path("data.data.0.amount", -50000);
    app.get("/api/wallet/transactions?type=commission&limit=20")
        .token(token)
        .await
        .assert_ok()
        .assert_json_path("data.per_page", 20)
        .assert_json_path("data.total", 1)
        .assert_json_path("data.data.0.type", "commission");
    app.get("/api/wallet/transactions?limit=11")
        .token(token)
        .await
        .assert_status(422)
        .assert_json_path("success", false);
}

#[laravel::test]
async fn admins_can_filter_withdrawals_and_see_wallet_owners(app: Application) {
    let mut admin = User::factory().create().await.unwrap();
    update!(admin { role: "admin" }).await.unwrap();
    let owner = User::factory().create().await.unwrap();
    let wallet = create!(Wallet { user_id: owner.id }).await.unwrap();

    for (kind, status, reference) in [
        ("withdrawal", "pending", "WD123"),
        ("withdrawal", "success", "WD124"),
        ("commission", "pending", "WD125"),
    ] {
        create!(WalletTransaction {
            wallet_id: wallet.id,
            r#type: kind,
            amount: -50000,
            status,
            reference_id: Some(reference),
        })
        .await
        .unwrap();
    }

    let login = app
        .post("/api/auth/login")
        .json(json!({"email": admin.email, "password": "password"}))
        .await;
    login.assert_ok();
    let body = login.json();
    let token = body["data"]["token"].as_str().unwrap();

    app.get("/api/wallet/withdrawals?search=WD12&status=pending")
        .token(token)
        .await
        .assert_ok()
        .assert_json_path("data.total", 1)
        .assert_json_path("data.data.0.reference_id", "WD123")
        .assert_json_path("data.data.0.wallet.user.id", owner.id);
}

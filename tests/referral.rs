use app::models::{User, Wallet, WalletTransaction};
use laravel::model::{create, update};
use laravel::testing::prelude::*;
use laravel::time::{Dates, ToSpan};

#[laravel::test]
async fn referral_reads_count_only_the_owners_referrals_and_successful_commissions(app: Application) {
    let owner = User::factory().create().await.unwrap();
    let mut active = User::factory().create().await.unwrap();
    let mut expired = User::factory().create().await.unwrap();
    let mut legacy = User::factory().create().await.unwrap();
    let now = laravel::now();
    update!(active {
        referred_by: Some(owner.referral_code.clone()),
        referred_at: Some(now.minus(2.days())),
    })
    .await
    .unwrap();
    update!(expired {
        referred_by: Some(owner.referral_code.clone()),
        referred_at: Some(now.minus(366.days())),
    })
    .await
    .unwrap();
    update!(legacy {
        referred_by: Some(owner.referral_code.clone())
    })
    .await
    .unwrap();

    let wallet = create!(Wallet { user_id: owner.id }).await.unwrap();
    for (kind, status, amount) in [
        ("referral_commission", "success", 15000),
        ("referral_commission", "pending", 3000),
        ("commission", "success", 20000),
    ] {
        create!(WalletTransaction {
            wallet_id: wallet.id,
            r#type: kind,
            status,
            amount
        })
        .await
        .unwrap();
    }

    let login = app
        .post("/api/auth/login")
        .json(json!({"email": owner.email, "password": "password"}))
        .await;
    login.assert_ok();
    let body = login.json();
    let token = body["data"]["token"].as_str().unwrap();

    app.get("/api/referral/summary")
        .token(token)
        .await
        .assert_ok()
        .assert_json_path("data.referral_code", &owner.referral_code)
        .assert_json_path("data.total_referred", 3)
        .assert_json_path("data.active_referred", 2)
        .assert_json_path("data.total_commission", 15000)
        .assert_json_path("data.commission_rate", 5)
        .assert_json_path("data.valid_days", 365);

    let list = app.get("/api/referral/list?limit=20").token(token).await;
    list.assert_ok()
        .assert_json_path("data.per_page", 20)
        .assert_json_path("data.total", 3);
    let body = list.json();
    let entries = body["data"]["data"].as_array().unwrap();
    let find = |id| entries.iter().find(|entry| entry["id"] == json!(id)).unwrap();
    assert_eq!(find(expired.id)["is_active"], false);
    assert_eq!(find(expired.id)["days_remaining"], 0);
    assert_eq!(find(active.id)["is_active"], true);
    assert_eq!(find(legacy.id)["is_active"], true);
    assert_eq!(find(legacy.id)["completed_orders_count"], 0);
    assert!(find(active.id)["registered_at"].as_str().unwrap().contains(' '));

    app.get("/api/referral/list?limit=11")
        .token(token)
        .await
        .assert_status(422);
}

#[laravel::test]
async fn referral_page_requires_a_session_and_invite_links_preserve_the_code(app: Application) {
    let owner = User::factory().create().await.unwrap();

    app.get("/gioi-thieu").await.assert_redirect_to("/dang-nhap");
    app.get("/r/ABC234").await.assert_redirect_to("/dang-nhap?ref=ABC234");
    app.get("/r/ABC234").acting_as(&owner).await.assert_redirect_to("/");
    app.get("/gioi-thieu")
        .acting_as(&owner)
        .await
        .assert_inertia()
        .component("Referral")
        .equals("summary.referral_code", &owner.referral_code)
        .equals("referrals.total", 0);
}

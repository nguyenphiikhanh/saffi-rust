use app::models::{LinkGeneration, User, Wallet};
use laravel::db::{self, col};
use laravel::http::client;
use laravel::model::{create, update};
use laravel::testing::prelude::*;
use laravel::time::{Dates, ToSpan};
use ring::hmac;

fn partners() -> Application {
    app::testing::configure()
        .with_envs([
            ("TIKTOK_BASE_API", "https://riohub.example.test"),
            ("TIKTOK_BASE_API_KEY", "test-tiktok"),
            ("TIKTOK_BASE_API_CREATOR", "test-creator"),
            ("TIKTOK_POSTBACK_SECRET", "test-signature"),
            ("LAZADA_API_URL", "https://lazada.example.test/rest"),
            ("LAZADA_APP_KEY", "test-app"),
            ("LAZADA_APP_SECRET", "test-secret"),
            ("LAZADA_USER_TOKEN", "test-token"),
            ("RESEND_API_KEY", ""),
        ])
        .create()
}

#[laravel::test(app = partners)]
async fn shopee_import_deduplicates_and_credits_a_completed_order_once(app: Application) {
    let (owner, token) = setup(&app).await;
    link(&owner, "shopee-abc", 1).await;
    let path = "/api/order/import";
    let mut order = json!({
        "orderId":"S1", "subId1":"shopee-abc", "orderStatus":"Completed",
        "orderTime":"2026-10-09 13:00:00", "totalOrderCommission":10000, "purchaseValue":30000,
    });
    let completed = order.clone();
    order["totalOrderCommission"] = json!(0);
    for _ in 0..2 {
        app.post(path)
            .token(&token)
            .json(json!({"data":[&completed,&order]}))
            .await
            .assert_ok();
    }

    assert_eq!(
        db::table("orders")
            .filter(col("order_id").eq("S1"))
            .count()
            .await
            .unwrap(),
        1
    );
    let wallet = Wallet::first_where(Wallet::user_id.eq(owner.id))
        .await
        .unwrap()
        .unwrap();
    assert_eq!(wallet.available_balance, 5341);
    assert_eq!(
        db::table("wallet_transactions")
            .filter(col("wallet_id").eq(wallet.id))
            .count()
            .await
            .unwrap(),
        1
    );
}

#[laravel::test(app = partners)]
async fn tiktok_manual_sync_and_signed_webhook_do_not_duplicate_credit(app: Application) {
    let (owner, token) = setup(&app).await;
    link(&owner, "tiktok-abc", 2).await;
    let http = client::fake().with(
        "riohub.example.test/orders*",
        json!({
            "orders":[{
                "order_id":"T1","sub_id":"tiktok-abc","status":2,"create_time":1791550800,
                "time_created":"2026-10-09 15:00:00","actual_commission":10000,"price":30000
            }]
        }),
    );
    let body = r#"{"data":{"order_id":"T1"}}"#;
    let digest = hmac::sign(
        &hmac::Key::new(hmac::HMAC_SHA256, b"test-signature"),
        format!("123.{body}").as_bytes(),
    );
    let signature: String = digest.as_ref().iter().map(|byte| format!("{byte:02x}")).collect();
    let path = "/api/postback/sync/tiktok";
    app.post(path)
        .json(json!({"data":{"order_id":"T1"}}))
        .await
        .assert_forbidden();
    app.post(path)
        .header("X-Riohub-Signature", "t=123,v1=wrong")
        .json(json!({"data":{"order_id":"T1"}}))
        .await
        .assert_forbidden();
    app.post(path)
        .header("X-Riohub-Signature", format!("t=123,v1={signature}"))
        .header("Content-Type", "application/json")
        .body(body)
        .await
        .assert_ok();
    app.post("/api/order/manual-sync")
        .token(&token)
        .json(json!({"data":{"order_id":"T1"}}))
        .await
        .assert_ok();
    http.assert_sent_count(2);
    assert_eq!(
        db::table("wallet_transactions")
            .filter(col("reference_id").eq("T1"))
            .count()
            .await
            .unwrap(),
        1
    );
}

#[laravel::test(app = partners)]
async fn lazada_month_and_callback_use_the_signed_partner_report(app: Application) {
    let (owner, token) = setup(&app).await;
    link(&owner, "lazada-abc", 3).await;
    let http = client::fake().with(
        "lazada.example.test/rest/marketing/conversion/report*",
        json!({
            "code":"0","result":{"success":true,"data":[{
                "orderId":"L1","subOrderId":"sub-L1","affiliateSubId":"lazada-abc","status":"Delivered",
                "conversionTime":"2026-10-09 12:00:00","orderAmt":20000,"estPayout":10000,"sku":"123"
            }]}
        }),
    );
    app.post("/api/order/lazada/sync")
        .token(&token)
        .json(json!({"month":"2026-10"}))
        .await
        .assert_ok()
        .assert_json_path("data.queued", 1);
    app.get("/api/postback/sync/lazada?order_id=L1&sub_order_id=sub-L1&sub_id=lazada-abc&status=Returned&time_created=2026-10-09T12%3A00%3A00%2B07%3A00&purchase_value=1")
        .await.assert_ok();
    http.assert_sent_count(2);
    http.assert_sent(|request| request.url().contains("dateEnd=2026-10-31") && request.url().contains("sign="));
    assert_eq!(
        db::table("wallet_transactions")
            .filter(col("reference_id").eq("L1"))
            .count()
            .await
            .unwrap(),
        1
    );
    let status: Option<String> = db::table("orders")
        .filter(col("order_id").eq("L1"))
        .value("order_status")
        .await
        .unwrap();
    assert_eq!(status.as_deref(), Some("Completed"));
}

async fn link(user: &User, sub: &str, kind: i32) {
    create!(LinkGeneration {
        user_id: user.id,
        r#type: kind,
        sub_id: Some(sub),
        origin_link: "https://example.test/product",
        affiliate_link: "https://example.test/affiliate",
    })
    .await
    .unwrap();
}

async fn setup(app: &Application) -> (User, String) {
    let owner = User::factory().create().await.unwrap();
    let mut admin = User::factory().create().await.unwrap();
    update!(admin { role: "admin" }).await.unwrap();
    let response = app
        .post("/api/auth/login")
        .json(json!({"email":admin.email,"password":"password"}))
        .await;
    response.assert_ok();
    (owner, response.json()["data"]["token"].as_str().unwrap().to_owned())
}

#[laravel::test(app = partners)]
async fn completed_referral_orders_credit_the_first_bonus_once_and_commission_only_during_the_valid_period(
    app: Application,
) {
    let (referrer, token) = setup(&app).await;
    let mut active = User::factory().create().await.unwrap();
    let mut expired = User::factory().create().await.unwrap();
    let now = laravel::now();
    update!(active {
        referred_by: Some(referrer.referral_code.clone()),
        referred_at: Some(now.minus(2.days()))
    })
    .await
    .unwrap();
    update!(expired {
        referred_by: Some(referrer.referral_code.clone()),
        referred_at: Some(now.minus(366.days()))
    })
    .await
    .unwrap();
    link(&active, "ref-active", 1).await;
    link(&expired, "ref-expired", 1).await;

    let order_time = now
        .in_tz("Asia/Ho_Chi_Minh")
        .unwrap()
        .format("%Y-%m-%d %H:%M:%S")
        .to_string();
    let completed = [("RA-1", "ref-active"), ("RA-2", "ref-active"), ("RE-1", "ref-expired")].map(|(id, sub)| {
        json!({
            "orderId": id, "subId1": sub, "orderStatus": "Completed", "orderTime": order_time,
            "totalOrderCommission": 10000, "purchaseValue": 30000
        })
    });
    for _ in 0..2 {
        app.post("/api/order/import")
            .token(&token)
            .json(json!({"data": completed}))
            .await
            .assert_ok();
    }
    let points = |id| {
        db::table("users")
            .filter(col("id").eq(id))
            .value::<i64>("spoint_balance")
    };
    assert_eq!(points(active.id).await.unwrap(), Some(5));
    assert_eq!(points(expired.id).await.unwrap(), Some(5));
    assert_eq!(points(referrer.id).await.unwrap(), Some(10));
    app.assert_database_count("spoint_transactions", 4).await;

    let wallet = Wallet::first_where(Wallet::user_id.eq(referrer.id))
        .await
        .unwrap()
        .unwrap();
    let credits = db::table("wallet_transactions").filter(col("wallet_id").eq(wallet.id));
    assert_eq!(credits.clone().count().await.unwrap(), 2);
    assert_eq!(credits.filter(col("reference_id").eq("RE-1")).count().await.unwrap(), 0);
    let paid: i64 = db::table("orders")
        .filter(col("order_id").eq("RA-1"))
        .value("user_commission")
        .await
        .unwrap()
        .unwrap();
    assert_eq!(wallet.available_balance, 2 * (paid as f64 * 0.05).round() as i64);
    app.get("/gioi-thieu")
        .acting_as(&referrer)
        .await
        .assert_inertia()
        .component("Referral")
        .equals("summary.total_referred", 2)
        .equals("summary.active_referred", 1)
        .equals("summary.total_commission", wallet.available_balance);
}

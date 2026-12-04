use app::models::{LinkGeneration, User};
use laravel::db::{self, col, values};
use laravel::http::client;
use laravel::model::create;
use laravel::testing::prelude::*;
use laravel::time::Timestamp;

fn partners() -> Application {
    app::testing::configure()
        .with_envs([
            ("SHOPEE_BASE_API", "https://shopee.example.test"),
            ("SHOPEEFOOD_ORDERS_API", "https://food.example.test/orders"),
            ("LAZADA_API_URL", "https://lazada.example.test/rest"),
            ("LAZADA_APP_KEY", "test-app"),
            ("LAZADA_APP_SECRET", "test-secret"),
            ("LAZADA_USER_TOKEN", "test-token"),
            ("RESEND_API_KEY", "test-key"),
            ("RESEND_COMMISSION_EMAIL", "sender@example.test"),
        ])
        .create()
}

#[laravel::test(app = partners)]
async fn order_commands_load_partner_reports_and_process_queued_orders(app: Application) {
    let owner = User::factory().create().await.unwrap();
    for (kind, sub_id) in [(1, "shopeesub"), (4, "foodsub"), (3, "lazadasub")] {
        create!(LinkGeneration {
            user_id: owner.id,
            r#type: kind,
            sub_id: Some(sub_id),
            origin_link: "https://example.test/product",
            affiliate_link: "https://example.test/affiliate",
        })
        .await
        .unwrap();
    }
    laravel::cache::put(
        "saffi-rust:shopee:cookie",
        json!({"cookie":"test-cookie"}),
        std::time::Duration::from_secs(60),
    )
    .await
    .unwrap();
    let http = client::fake()
        .with("shopee.example.test/report/list*", json!({"data":{"list":[{
            "utm_content":"shopeesub----", "purchase_time":1796173200, "estimated_total_commission":25000000,
            "orders":[{"order_sn":"CMD-SHOPEE","display_order_status":1,"items":[{"actual_amount":1000000000}]}]
        }]}}))
        .with("food.example.test/orders*", json!({"data":{"list":[{
            "utm_content":"foodsub----","checkout_id":"CMD-FOOD","conversion_status":1,
            "affiliate_net_commission":"25000000","purchase_time":1796173200,
            "orders":[{"items":[{"item_name":"Món 1","actual_amount":700000000},{"item_name":"Món 2","actual_amount":300000000}]}]
        }],"total_count":1}}))
        .with("lazada.example.test/rest/marketing/conversion/report*", json!({"code":"0","result":{"success":true,"data":[{
            "orderId":"CMD-LAZADA","subOrderId":"SUB-LAZADA","affiliateSubId":"lazadasub","status":"Delivered",
            "conversionTime":"2026-12-01 10:00:00","orderAmt":20000,"estPayout":1000
        }]}}));

    app.command("shopee:sync-order").await.assert_successful();
    app.command("shopee:sync-order-old").await.assert_successful();
    app.command("shopeefood:sync-order --from=2026-12-01 --to=2026-12-02")
        .await
        .assert_successful();
    app.command("lazada:sync-order 2026-12")
        .await
        .assert_successful()
        .assert_output_contains("1 đơn Lazada");
    http.assert_sent_count(4);
    http.assert_sent(|request| request.url().contains("from=2026-12-01") && request.url().contains("to=2026-12-02"));
    http.assert_sent(|request| request.url().contains("dateEnd=2026-12-31"));
    for order in ["CMD-SHOPEE", "CMD-FOOD", "CMD-LAZADA"] {
        assert_eq!(
            db::table("orders")
                .filter(col("order_id").eq(order))
                .count()
                .await
                .unwrap(),
            1
        );
    }
    let commission: Option<i64> = db::table("orders")
        .filter(col("order_id").eq("CMD-FOOD"))
        .value("actual_commission")
        .await
        .unwrap();
    assert_eq!(commission, Some(250));
}

#[laravel::test]
async fn analytics_refreshes_snapshots_and_reset_seeds_the_first_checkin(app: Application) {
    app.command("collect-analytic").await.assert_successful();
    app.command("collect-analytic").await.assert_successful();
    assert_eq!(db::table("analytics").count().await.unwrap(), 6);

    let user = User::factory().create().await.unwrap();
    db::table("system_configs").insert(values! {
        key: "checkin_gift",
        value: json!({"enabled":true,"first_checkin_points":2,"priority_group":{"enabled":true,"user_ids":[user.id]}}).to_string(),
    }).await.unwrap();
    app.command("spoint:auto-early-bird").await.assert_successful();
    app.command("spoint:auto-early-bird").await.assert_successful();
    assert_eq!(db::table("daily_checkins").count().await.unwrap(), 1);
    app.command("spoint:reset --seed=2").await.assert_successful();
    assert_eq!(db::table("daily_checkins").count().await.unwrap(), 2);
    assert_eq!(
        db::table("daily_checkins")
            .filter(col("early_bird_rank").eq(1))
            .count()
            .await
            .unwrap(),
        1
    );
}

#[laravel::test(app = partners)]
async fn commission_email_sends_a_campaign_only_to_members_with_completed_orders(app: Application) {
    let date: Timestamp = "2026-12-11T13:30:00Z".parse().unwrap();
    app.travel_to(date);
    let eligible = User::factory().create().await.unwrap();
    User::factory().create().await.unwrap();
    db::table("users")
        .filter(col("id").eq(eligible.id))
        .update(values! { completed_orders_count: 1 })
        .await
        .unwrap();
    let http = client::fake().with("api.resend.com/emails/batch", json!({"data":[{"id":"test"}]}));

    app.command("more-commission-push")
        .await
        .assert_successful()
        .assert_output_contains("1 email");
    http.assert_sent_count(1);
    http.assert_sent(|request| {
        request.data().as_array().is_some_and(|items| items.len() == 1)
            && request.data()[0]["to"][0] == eligible.email
            && request.data()[0]["html"]
                .as_str()
                .is_some_and(|html| html.contains("Big Sale Tháng 12"))
    });
}

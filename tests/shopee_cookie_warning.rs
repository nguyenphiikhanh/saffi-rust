use app::models::User;
use laravel::http::client;
use laravel::model::update;
use laravel::testing::prelude::*;

fn with_telegram() -> Application {
    app::testing::configure()
        .with_envs([
            ("SHOPEE_BASE_API", "https://shopee-cookie-test.example.test"),
            (
                "TELEGRAM_POST_MESSAGE_API",
                "https://telegram-cookie-test.example.test/sendMessage",
            ),
            ("TELEGRAM_CHAT_ID", "test-chat"),
        ])
        .create()
}

#[laravel::test(app = with_telegram)]
async fn shopee_cookie_alerts_respect_the_toggle_and_send_once_until_cookie_update(app: Application) {
    let mut admin = User::factory().create().await.unwrap();
    update!(admin { role: "admin" }).await.unwrap();
    let http = client::fake()
        .with("telegram-cookie-test.example.test/sendMessage", json!({"ok": true}))
        .with(
            "shopee-cookie-test.example.test/gql*",
            json!({"errors":[{"message":"login required"}]}),
        );
    let replace = "/api/admin/link/replace";
    let config = "/api/admin/system-config/shopee_cookie";

    for _ in 0..2 {
        app.post(replace)
            .acting_as(&admin)
            .json(json!({"text":"https://s.shopee.vn/test"}))
            .await
            .assert_status(500);
    }
    http.assert_sent_count(1);
    http.assert_sent(|request| {
        let data = request.data();
        request.url().contains("telegram-cookie-test")
            && data["chat_id"] == "test-chat"
            && data["text"]
                .as_str()
                .is_some_and(|text| text.contains("Batch replace link Shopee"))
    });

    app.put(config)
        .acting_as(&admin)
        .json(json!({"telegram_notify_on_expired": false,"shopee_cookies":"mock-cookie","blacklist":true}))
        .await
        .assert_ok();
    app.post(replace)
        .acting_as(&admin)
        .json(json!({"text":"https://s.shopee.vn/test"}))
        .await
        .assert_status(500);
    http.assert_sent_count(2);

    app.put(config)
        .acting_as(&admin)
        .json(json!({"telegram_notify_on_expired": true}))
        .await
        .assert_ok();
    for _ in 0..2 {
        app.post(replace)
            .acting_as(&admin)
            .json(json!({"text":"https://s.shopee.vn/test"}))
            .await
            .assert_status(500);
    }
    http.assert_sent_count(5);
}

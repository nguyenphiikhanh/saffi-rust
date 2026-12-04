use app::models::{LinkGeneration, User};
use laravel::http::client;
use laravel::testing::prelude::*;

fn app_with_tiktok() -> Application {
    app::testing::configure()
        .with_envs([
            ("TIKTOK_BASE_API", "https://affiliate.example.test"),
            ("TIKTOK_BASE_API_CREATOR", "saffi"),
            ("TIKTOK_BASE_API_KEY", "test-key"),
        ])
        .create()
}

#[laravel::test(app = app_with_tiktok)]
async fn home_converter_uses_session_and_records_the_affiliate_link(app: Application) {
    let user = User::factory().create().await.unwrap();
    use laravel::db::{self, values};
    db::table("system_configs").upsert(
        [values! { key: "commission_settings", value: r#"{"tiktok":{"rank_rates":{"silver":65,"obsidian":86},"sale_day_bonus":5}}"# }],
        ["key"], ["value"],
    ).await.unwrap();
    let http = client::fake().with(
        "affiliate.example.test/partner/tiktok/affiliate/product-links",
        json!({
            "affiliate_link": "https://www.tiktok.com/t/converted",
            "product": { "title": "Sản phẩm mẫu", "commission": {"amount": 1000} }
        }),
    );
    let input = json!({"type": 2, "originalLink": "https://www.tiktok.com/t/product"});

    app.post("/app-data/link/convert")
        .json(&input)
        .await
        .assert_unauthorized();
    app.post("/app-data/link/convert")
        .acting_as(&user)
        .json(json!({"type": 3, "originalLink": "https://www.lazada.vn/item"}))
        .await
        .assert_status(422);
    app.post("/app-data/link/convert")
        .acting_as(&user)
        .json(input)
        .await
        .assert_ok()
        .assert_json_path("data.affiliateLink", "https://www.tiktok.com/t/converted")
        .assert_json_path("data.productInfo.productName", "Sản phẩm mẫu")
        .assert_json_path("data.productInfo.commission_min_rate", 65.0)
        .assert_json_path("data.productInfo.commission_max_rate", 91.0);
    http.assert_sent_count(1);
    assert_eq!(
        LinkGeneration::query()
            .filter(LinkGeneration::user_id.eq(user.id))
            .count()
            .await
            .unwrap(),
        1
    );
}

fn app_with_lazada() -> Application {
    app::testing::configure()
        .with_envs([
            ("LAZADA_API_URL", "https://lazada.example.test/rest/"),
            ("LAZADA_APP_KEY", "test-app"),
            ("LAZADA_APP_SECRET", "test-secret"),
            ("LAZADA_USER_TOKEN", "test-token"),
        ])
        .create()
}

#[laravel::test(app = app_with_lazada)]
async fn lazada_links_use_signed_requests_and_reuse_the_product_feed(app: Application) {
    use laravel::db::{self, values};
    use laravel::http::Method;

    let user = User::factory().create().await.unwrap();
    db::table("system_configs")
        .upsert(
            [values! { key: "platforms_status", value: r#"{"lazada":true}"# }],
            ["key"],
            ["value"],
        )
        .await
        .unwrap();

    let http = client::fake()
        .with(
            "lazada.example.test/rest/marketing/getlink*",
            json!({"code": "0", "result": {"data": {"urlBatchGetLinkInfoList": [{
                "offerPromotionLink": "https://s.lazada.vn/converted"
            }]}}}),
        )
        .with(
            "lazada.example.test/rest/marketing/product/feed*",
            json!({"code": 0, "result": {"data": [{
                "productName": "Sản phẩm Lazada",
                "pictures": ["https://example.test/product.webp"],
                "totalCommissionAmount": "2500"
            }]}}),
        );

    for _ in 0..2 {
        app.post("/app-data/link/convert")
            .acting_as(&user)
            .json(json!({"type": 3, "originalLink": "https://www.lazada.vn/products/item-i123-s456.html"}))
            .await
            .assert_ok()
            .assert_json_path("data.affiliateLink", "https://s.lazada.vn/converted")
            .assert_json_path("data.productInfo.productName", "Sản phẩm Lazada")
            .assert_json_path("data.productInfo.commission", "2500")
            .assert_json_path("data.productInfo.commission_max_rate", 90.0);
    }

    http.assert_sent_count(3);
    http.assert_sent(|request| {
        let body = String::from_utf8_lossy(request.body());
        request.method() == Method::POST
            && request.url().contains("sign_method=sha256")
            && request.url().contains("sign=")
            && body.contains("name=\"userToken\"\r\n\r\ntest-token")
            && body.contains("name=\"inputType\"\r\n\r\nurl")
    });
    http.assert_sent(|request| {
        request.method() == Method::GET
            && request.url().contains("/marketing/product/feed")
            && request.url().contains("productIds=%5B%22123%22%5D")
    });
    assert_eq!(
        LinkGeneration::query()
            .filter(LinkGeneration::user_id.eq(user.id))
            .count()
            .await
            .unwrap(),
        2
    );
}

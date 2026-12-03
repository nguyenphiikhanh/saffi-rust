use app::models::User;
use laravel::http::client;
use laravel::testing::prelude::*;

fn app_with_shopee() -> Application {
    app::testing::configure()
        .with_env("SHOPEE_BASE_API_HANDLE", "https://offers.example.test")
        .create()
}

#[laravel::test(app = app_with_shopee)]
async fn offers_preserve_the_php_request_and_response_contract(app: Application) {
    let user = User::factory().create().await.unwrap();
    let http = client::fake().with(
        "offers.example.test",
        json!({"data":{"data":{"productOfferV2":{
            "nodes":[{"productName":"Sản phẩm mẫu","productLink":"https://shopee.vn/product/1/2"}],
            "pageInfo":{"hasNextPage":true}
        }}}}),
    );

    app.get("/app-data/link/product/list?page=2&keyword=giay")
        .acting_as(&user)
        .await
        .assert_ok()
        .assert_json_path("data.nodes.0.productName", "Sản phẩm mẫu")
        .assert_json_path("data.pageInfo.hasNextPage", true);

    let login = app
        .post("/api/auth/login")
        .json(json!({"email": user.email, "password": "password"}))
        .await;
    login.assert_ok();
    let body = login.json();
    let token = body["data"]["token"].as_str().unwrap();
    app.get("/api/link/product/list")
        .token(token)
        .await
        .assert_ok()
        .assert_json_path("data.pageInfo.hasNextPage", true);

    http.assert_sent_count(2);
    http.assert_sent(|request| {
        request.data()
            == json!({
                "api_type": "productOfferV2",
                "params": {"page":2,"limit":20,"keyword":"giay","sortType":5,"listType":1}
            })
    });
    http.assert_sent(|request| {
        request.data()
            == json!({
                "api_type": "productOfferV2",
                "params": {"page":1,"limit":20,"keyword":null,"sortType":5,"listType":1}
            })
    });
}

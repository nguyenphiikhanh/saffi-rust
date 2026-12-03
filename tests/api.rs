use laravel::testing::prelude::*;

#[laravel::test]
async fn removed_route_aliases_are_not_registered(app: Application) {
    app.get("/api/version").await.assert_not_found();
    app.get("/uu-dai-shopee").await.assert_not_found();
    app.post("/chuyen-link").json(json!({})).await.assert_not_found();
}

#[laravel::test]
async fn authenticated_api_enforces_the_php_limit_rules(app: Application) {
    let user = app::models::User::factory().create().await.unwrap();
    app.get("/api/auth/user?limit=11")
        .acting_as(&user)
        .await
        .assert_status(422)
        .assert_json_path("message", "The allowed limit values are [10, 20, 50, 100].");
    app.get("/api/auth/user?limit=20").acting_as(&user).await.assert_ok();
}

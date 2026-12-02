use laravel::testing::prelude::*;

#[laravel::test]
async fn site_settings_match_the_public_saffi_contract(app: Application) {
    app.get("/api/site-settings")
        .await
        .assert_ok()
        .assert_json_path("success", true)
        .assert_json_path("data.site_name", "Saffi")
        .assert_json_path("data.contact_email", "support@saffi.vn");
}

#[laravel::test]
async fn the_public_guide_and_support_are_accessible(app: Application) {
    app.get("/huong-dan").await.assert_ok();
    app.get("/ho-tro").await.assert_ok();
}

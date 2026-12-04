use app::models::User;
use laravel::model::update;
use laravel::testing::prelude::*;

#[laravel::test]
async fn members_can_open_all_account_pages_and_use_session_data(app: Application) {
    let user = User::factory().create().await.unwrap();
    for (path, page) in [
        ("/hoan-tien", "Cashback"),
        ("/don-hang", "Orders"),
        ("/ho-so", "Profile"),
        ("/tai-chinh", "Finance"),
        ("/qua-tang", "Gifts"),
    ] {
        app.get(path).await.assert_redirect_to("/dang-nhap");
        app.get(path)
            .acting_as(&user)
            .await
            .assert_ok()
            .assert_inertia()
            .component(page);
    }
    app.get("/app-data/order")
        .header("Accept", "application/json")
        .await
        .assert_unauthorized();
    app.get("/app-data/order")
        .acting_as(&user)
        .await
        .assert_ok()
        .assert_json_path("data.total", 0);
    app.put("/app-data/user/update")
        .acting_as(&user)
        .json(json!({"name":"Tên mới"}))
        .await
        .assert_ok()
        .assert_json_path("data.name", "Tên mới");
    app.get("/api/order")
        .header("Accept", "application/json")
        .await
        .assert_unauthorized();
}

#[laravel::test]
async fn login_and_admin_navigation_follow_the_users_role(app: Application) {
    let user = User::factory().create().await.unwrap();
    let mut admin = User::factory().create().await.unwrap();
    update!(admin { role: "admin" }).await.unwrap();

    app.post("/dang-nhap")
        .form([("email", user.email.as_str()), ("password", "password")])
        .await
        .assert_redirect_to("/");
    app.post("/dang-nhap")
        .form([("email", admin.email.as_str()), ("password", "password")])
        .await
        .assert_redirect_to("/admin");
    app.get("/admin").await.assert_redirect_to("/dang-nhap");
    app.get("/admin").acting_as(&user).await.assert_redirect_to("/");
    app.get("/").acting_as(&admin).await.assert_redirect_to("/admin");

    for path in [
        "/admin",
        "/admin/analytics",
        "/admin/orders",
        "/admin/withdrawals",
        "/admin/users",
        "/admin/blacklist",
        "/admin/transaction-history",
        "/admin/link-history",
        "/admin/tools",
        "/admin/checkin-gifts",
        "/admin/settings",
        "/admin/settings/shopee",
        "/admin/settings/tiktok-shop",
        "/admin/settings/lazada",
        "/admin/settings/email-templates",
    ] {
        app.get(path)
            .acting_as(&admin)
            .await
            .assert_ok()
            .assert_inertia()
            .component("Admin")
            .equals("section", path);
    }
    app.get("/app-data/site-settings")
        .acting_as(&admin)
        .await
        .assert_ok()
        .assert_json_path("success", true)
        .assert_json_path("data.site_name", "Saffi");
    app.get("/app-data/admin/system-config")
        .acting_as(&user)
        .await
        .assert_forbidden();
}

#[laravel::test]
async fn branding_metadata_and_manifest_are_present(app: Application) {
    app.get("/huong-dan")
        .await
        .assert_ok()
        .assert_see("og:description")
        .assert_see("/manifest.json")
        .assert_see("/saficon.webp");
    app.get("/manifest.json")
        .await
        .assert_ok()
        .assert_json_path("display", "standalone");
    app.get("/khong-ton-tai").await.assert_not_found();
}

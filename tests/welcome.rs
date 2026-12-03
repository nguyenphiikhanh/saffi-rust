use app::models::User;
use laravel::testing::prelude::*;

#[laravel::test]
async fn home_displays_rankings_for_signed_in_users(app: Application) {
    let user = User::factory().create().await.unwrap();

    app.get("/").await.assert_redirect_to("/dang-nhap");
    app.get("/?ref=ABC234")
        .await
        .assert_redirect_to("/dang-nhap?ref=ABC234");
    app.get("/")
        .acting_as(&user)
        .await
        .assert_inertia()
        .component("Home")
        .has("leaderboard.allTime")
        .has("leaderboard.monthly");
}

use app::models::User;
use laravel::auth::social::{self, Provider};
use laravel::db::{self, values};
use laravel::testing::prelude::*;

#[laravel::test]
async fn google_callbacks_create_a_session_from_both_supported_paths(app: Application) {
    let referrer = User::factory().create().await.unwrap();
    for (index, callback) in ["/dang-nhap", "/auth/google/callback"].into_iter().enumerate() {
        let id = format!("google-user-{index}");
        let email = format!("{id}@example.test");
        let fake = social::fake().with(
            Provider::GOOGLE,
            social::User::fake(&id).name("Google Member").verified_email(&email),
        );
        let redirect = app
            .get(format!("/auth/google/redirect?ref={}", referrer.referral_code))
            .await;
        redirect.assert_redirect();
        fake.assert_redirected(Provider::GOOGLE);

        let response = app
            .get(format!("{callback}?code=example&state=example"))
            .with_cookies_from(&redirect)
            .await;
        response.assert_redirect_to("/");
        app.get("/ho-so").with_cookies_from(&response).await.assert_ok();
        app.assert_database_has("users", json!({"email": email, "referred_by": referrer.referral_code}))
            .await;
        let user = User::first_where(User::email.eq(&email)).await.unwrap().unwrap();
        app.assert_database_has("social_accounts", json!({"user_id": user.id, "social_id": id}))
            .await;
        app.assert_database_has("wallets", json!({"user_id": user.id})).await;
    }
}

fn app_with_legacy_google_callback() -> Application {
    app::testing::configure()
        .with_envs([
            ("GOOGLE_CLIENT_ID", "test-client"),
            ("GOOGLE_CLIENT_SECRET", "test-secret"),
            ("GOOGLE_REDIRECT_URI", "http://localhost:8000/dang-nhap"),
        ])
        .create()
}

#[laravel::test(app = app_with_legacy_google_callback)]
async fn google_callback_with_expired_state_returns_to_login_without_an_authenticated_session(app: Application) {
    let redirect = app.get("/auth/google/redirect").await;
    redirect
        .assert_redirect()
        .assert_header_contains("location", "redirect_uri=http%3A%2F%2Flocalhost%3A8000%2Fdang-nhap")
        .assert_header_contains("location", "state=");
    let response = app
        .get("/dang-nhap?code=example&state=expired")
        .with_cookies_from(&redirect)
        .await;
    response.assert_redirect_to("/dang-nhap");
    app.get("/dang-nhap")
        .with_cookies_from(&response)
        .await
        .assert_inertia()
        .component("Login")
        .equals("google_error", "Phiên đăng nhập Google đã hết hạn. Vui lòng thử lại.");
    app.get("/ho-so")
        .with_cookies_from(&response)
        .await
        .assert_redirect_to("/dang-nhap");
}

#[laravel::test]
async fn linked_google_accounts_can_sign_in_with_null_legacy_timestamps(app: Application) {
    let user = User::factory().create().await.unwrap();
    let _google = social::fake().with(Provider::GOOGLE, social::User::fake("legacy-google-user"));
    db::table("social_accounts")
        .insert(values! {
            user_id: user.id,
            social_id: "legacy-google-user",
            social_provider: "google",
            social_name: "Google",
            created_at: None::<laravel::time::Timestamp>,
            updated_at: None::<laravel::time::Timestamp>,
        })
        .await
        .unwrap();

    let login = app.get("/dang-nhap?code=example&state=example").await;
    login.assert_redirect_to("/");
    app.get("/ho-so").with_cookies_from(&login).await.assert_ok();
    app.assert_database_count("social_accounts", 1).await;
    app.assert_database_has("wallets", json!({"user_id": user.id})).await;
}

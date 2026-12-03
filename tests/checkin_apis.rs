use app::models::User;
use laravel::db::{self, col, values};
use laravel::model::update;
use laravel::testing::prelude::*;

#[laravel::test]
async fn admins_manage_gift_settings_and_checkin_groups(app: Application) {
    let (user, regular, admin) = setup(&app).await;
    let gift = "/api/admin/system-config/checkin-gift";
    let priority = format!("{gift}/priority-users");
    let blocked = format!("{gift}/blocked-users");

    app.get(gift).token(&regular).await.assert_forbidden();
    app.get(gift)
        .token(&admin)
        .await
        .assert_ok()
        .assert_json_path("data.first_checkin_points", 2);
    app.put(gift)
        .token(&admin)
        .json(json!({
            "enabled":true,"first_checkin_points":7,
            "exchange_options":[{"points":20,"amount_vnd":5000},{"points":8,"amount_vnd":1000}]
        }))
        .await
        .assert_ok()
        .assert_json_path("data.exchange_options.0.points", 8);

    app.put(&priority)
        .token(&admin)
        .json(json!({"enabled":true,"user_ids":[user.id,user.id]}))
        .await
        .assert_ok()
        .assert_json_count_at("data.users", 1);
    app.get(&priority)
        .token(&admin)
        .await
        .assert_ok()
        .assert_json_path("data.users.0.early_bird_count", 0)
        .assert_json_path("data.today_early_bird", serde_json::Value::Null);

    app.put(&blocked)
        .token(&admin)
        .json(json!({"enabled":true,"start_time":"23:55","end_time":"00:05","user_ids":[user.id]}))
        .await
        .assert_ok()
        .assert_json_path("data.start_time", "23:55");
    app.get(&blocked)
        .token(&admin)
        .await
        .assert_ok()
        .assert_json_path("data.users.0.id", user.id);
    app.get(gift)
        .token(&admin)
        .await
        .assert_ok()
        .assert_json_path("data.first_checkin_points", 7)
        .assert_json_path("data.priority_group.user_ids.0", user.id)
        .assert_json_path("data.blocked_group.user_ids.0", user.id);
    app.put(&blocked)
        .token(&admin)
        .json(json!({"enabled":true,"start_time":"25:00","user_ids":[]}))
        .await
        .assert_status(422);
}

#[laravel::test]
async fn point_ledgers_and_rankings_preserve_the_php_filters(app: Application) {
    let (user, regular, admin) = setup(&app).await;
    db::table("users")
        .filter(col("id").eq(user.id))
        .update(values! { spoint_total: 50, spoint_balance: 20 })
        .await
        .unwrap();
    for (kind, points, description) in [
        ("checkin", 1, "Điểm danh"),
        ("exchange", -6, "Đổi thưởng"),
        ("referral_first_order", 5, "Giới thiệu"),
    ] {
        db::table("spoint_transactions")
            .insert(values! { user_id: user.id, "type": kind, points: points, description: description })
            .await
            .unwrap();
    }

    app.get("/api/spoint/status")
        .token(&regular)
        .await
        .assert_ok()
        .assert_json_path("data.spoint_balance", 20)
        .assert_json_path("data.checked_in_today", false)
        .assert_json_path("data.first_checkin_points", 2);
    app.get("/api/spoint/leaderboard")
        .token(&regular)
        .await
        .assert_ok()
        .assert_json_path("data.0.spoint_balance", 50);
    app.get("/api/spoint/history")
        .token(&regular)
        .await
        .assert_ok()
        .assert_json_path("data.total", 2)
        .assert_json_path("data.data.0.type", "referral_first_order");
    app.get("/api/spoint/exchanges")
        .token(&regular)
        .await
        .assert_ok()
        .assert_json_path("data.total", 1)
        .assert_json_path("data.data.0.type", "exchange");
    app.get("/api/admin/spoint-transactions")
        .token(&regular)
        .await
        .assert_forbidden();
    app.get(&format!(
        "/api/admin/spoint-transactions?type=exchange&user_id={}&search=th%C6%B0%E1%BB%9Fng",
        user.id
    ))
    .token(&admin)
    .await
    .assert_ok()
    .assert_json_path("data.total", 1)
    .assert_json_path("data.data.0.user.id", user.id);
}

async fn setup(app: &Application) -> (User, String, String) {
    let user = User::factory().create().await.unwrap();
    let mut admin = User::factory().create().await.unwrap();
    update!(admin { role: "admin" }).await.unwrap();
    let regular_token = login(app, &user).await;
    let admin_token = login(app, &admin).await;
    (user, regular_token, admin_token)
}

async fn login(app: &Application, user: &User) -> String {
    let response = app
        .post("/api/auth/login")
        .json(json!({"email":user.email,"password":"password"}))
        .await;
    response.assert_ok();
    response.json()["data"]["token"].as_str().unwrap().to_owned()
}

#[laravel::test]
async fn exchanges_debit_points_and_credit_the_wallet_atomically(app: Application) {
    let (user, token, _) = setup(&app).await;
    db::table("users")
        .filter(col("id").eq(user.id))
        .update(values! {spoint_balance: 20, spoint_total: 30})
        .await
        .unwrap();

    let path = "/api/spoint/exchange";
    app.post(path)
        .token(&token)
        .json(json!({"points": 7}))
        .await
        .assert_ok()
        .assert_json_path("data.amount_vnd", 2333)
        .assert_json_path("data.available_balance", 2333)
        .assert_json_path("data.spoint_balance", 13)
        .assert_json_path("data.transaction.points", -7);
    app.post(path)
        .token(&token)
        .json(json!({"points": 12}))
        .await
        .assert_ok()
        .assert_json_path("data.amount_vnd", 4000);
    app.post(path)
        .token(&token)
        .json(json!({"points": 6}))
        .await
        .assert_status(422);
    app.get("/api/wallet/transactions?type=point")
        .token(&token)
        .await
        .assert_ok()
        .assert_json_path("data.total", 2);
    app.get("/api/spoint/status")
        .token(&token)
        .await
        .assert_ok()
        .assert_json_path("data.spoint_balance", 1)
        .assert_json_path("data.spoint_total", 30);
}

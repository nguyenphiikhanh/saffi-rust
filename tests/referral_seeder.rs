use app::{models::User, seeders::referral};
use laravel::db::{self, col, values};
use laravel::testing::prelude::*;

#[laravel::test]
async fn referral_fixtures_use_order_rewards_and_rollback_preserves_existing_rewards(
    app: Application,
) -> laravel::Result<()> {
    let referrer = User::factory().create().await?;
    let referrer_row = db::table("users").filter(col("id").eq(referrer.id));
    referrer_row
        .update(values! {spoint_balance: 9, spoint_total: 20})
        .await?;
    db::table("spoint_transactions")
        .insert(values! {
            user_id: referrer.id, "type": "referral_first_order", points: 9,
            amount_vnd: 0, description: "Thưởng từ giao dịch có sẵn",
            created_at: laravel::now(), updated_at: laravel::now(),
        })
        .await?;
    let wallet = db::table("wallets").filter(col("user_id").eq(referrer.id));
    db::table("wallets")
        .insert(values! {
            user_id: referrer.id, available_balance: 12_000, pending_balance: 0, total_paid: 0,
            created_at: laravel::now(), updated_at: laravel::now(),
        })
        .await?;

    app.seed(app::seeders::database).await;
    app.assert_database_count("orders", 0).await;

    let code = Some(referrer.referral_code.as_str());
    assert_eq!(referral::seed(code, 4, false).await?, 4);
    app.get("/api/referral/summary")
        .acting_as(&referrer)
        .await
        .assert_ok()
        .assert_json_path("data.total_referred", 4)
        .assert_json_path("data.active_referred", 3);
    app.assert_database_count("orders", 4).await;
    let balance: i64 = wallet.clone().value("available_balance").await?.unwrap();
    assert!(balance > 12_000);
    assert_eq!(referrer_row.clone().value::<i64>("spoint_balance").await?, Some(24));

    assert!(referral::seed(Some("INVALID"), 2, false).await.is_err());
    app.assert_database_count("orders", 4).await;
    assert_eq!(referral::seed(code, 2, true).await?, 2);
    app.assert_database_count("orders", 7).await;
    assert_eq!(referral::seed(code, 1, false).await?, 1);
    app.assert_database_count("orders", 1).await;

    assert_eq!(referral::rollback().await?, 1);
    assert_eq!(referral::rollback().await?, 0);
    app.assert_database_count("users", 1).await;
    app.assert_database_count("orders", 0).await;
    app.assert_database_count("link_generations", 0).await;
    app.assert_database_count("wallets", 1).await;
    app.assert_database_count("wallet_transactions", 0).await;
    app.assert_database_count("spoint_transactions", 1).await;
    assert_eq!(wallet.value::<i64>("available_balance").await?, Some(12_000));
    assert_eq!(referrer_row.clone().value::<i64>("spoint_balance").await?, Some(9));
    assert_eq!(referrer_row.value::<i64>("spoint_total").await?, Some(20));
    Ok(())
}

use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    if !tx.schema().has_table("users").await? {
        tx.schema()
            .create("users", |table| {
                table.id();
                table.string("name");
                table.string("email").nullable().unique();
                table.timestamp("email_verified_at").nullable();
                table.string("password").nullable();
                table.string("image").nullable();
                table.boolean("email_order_notifications").default(true);
                table.big_integer("spoint_balance").default(0);
                table.big_integer("spoint_total").default(0);
                table.integer("spoint_streak").default(0);
                table.timestamp("last_checkin_at").nullable();
                table.string("role").default("user");
                table.string("rank").default("silver");
                table.integer("completed_orders_count").default(0);
                table.integer("orders_to_next_rank").default(10);
                table.string("referral_code").unique();
                table.string("referred_by").nullable();
                table.timestamp("referred_at").nullable();
                table.remember_token();
                table.timestamps();
            })
            .await?;
    }

    if !tx.schema().has_table("sessions").await? {
        tx.schema()
            .create("sessions", |table| {
                table.string("id").primary();
                table.big_integer("user_id").nullable().index();
                table.string("ip_address").length(45).nullable();
                table.text("user_agent").nullable();
                table.long_text("payload");
                table.timestamp("last_activity").index();
            })
            .await?;
    }

    Ok(())
}

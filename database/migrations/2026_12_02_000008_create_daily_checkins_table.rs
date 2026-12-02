use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    if !tx.schema().has_table("daily_checkins").await? {
        tx.schema()
            .create("daily_checkins", |table| {
                table.id();
                table.big_integer("user_id").index();
                table.date("checkin_date");
                table.integer("streak_count").default(1);
                table.integer("base_points").default(1);
                table.integer("early_bird_rank").nullable();
                table.integer("early_bird_points").default(0);
                table.integer("total_points").default(1);
                table.timestamps();
                table.unique(["user_id", "checkin_date"]);
            })
            .await?;
    }

    Ok(())
}

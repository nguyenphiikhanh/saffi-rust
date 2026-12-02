use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    if !tx.schema().has_table("daily_checkin_counters").await? {
        tx.schema()
            .create("daily_checkin_counters", |table| {
                table.id();
                table.date("checkin_date").unique();
                table.big_integer("checkin_count").default(0);
                table.timestamps();
            })
            .await?;
    }

    Ok(())
}

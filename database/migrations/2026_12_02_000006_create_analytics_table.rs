use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    if !tx.schema().has_table("analytics").await? {
        tx.schema()
            .create("analytics", |table| {
                table.id();
                table.string("key").index();
                table.long_text("value");
                table.timestamps();
            })
            .await?;
    }

    Ok(())
}

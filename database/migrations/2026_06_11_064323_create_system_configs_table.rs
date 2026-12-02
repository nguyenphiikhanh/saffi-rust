use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    if !tx.schema().has_table("system_configs").await? {
        tx.schema()
            .create("system_configs", |table| {
                table.id();
                table.string("key").unique();
                table.text("value");
                table.string("description").nullable();
                table.timestamps();
            })
            .await?;
    }

    Ok(())
}

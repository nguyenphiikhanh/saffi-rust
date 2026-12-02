use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    if !tx.schema().has_table("commission_blacklist_users").await? {
        tx.schema()
            .create("commission_blacklist_users", |table| {
                table.id();
                table.big_integer("user_id").index();
                table.timestamps();
            })
            .await?;
    }

    Ok(())
}

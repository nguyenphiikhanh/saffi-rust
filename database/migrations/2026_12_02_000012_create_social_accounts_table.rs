use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    if !tx.schema().has_table("social_accounts").await? {
        tx.schema()
            .create("social_accounts", |table| {
                table.id();
                table.integer("user_id");
                table.string("social_id");
                table.string("social_provider");
                table.string("social_name");
                table.timestamps();
            })
            .await?;
    }

    Ok(())
}

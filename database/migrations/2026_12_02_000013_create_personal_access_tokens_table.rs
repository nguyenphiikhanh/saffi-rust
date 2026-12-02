use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    if !tx.schema().has_table("personal_access_tokens").await? {
        tx.schema()
            .create("personal_access_tokens", |table| {
                table.id();
                table.string("tokenable_type").index();
                table.big_integer("tokenable_id").index();
                table.string("name");
                table.string("token").length(64).unique();
                table.text("abilities").nullable();
                table.timestamp("last_used_at").nullable();
                table.timestamp("expires_at").nullable();
                table.timestamps();
            })
            .await?;
    }

    Ok(())
}

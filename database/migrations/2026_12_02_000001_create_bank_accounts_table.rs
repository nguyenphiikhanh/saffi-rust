use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    if !tx.schema().has_table("bank_accounts").await? {
        tx.schema()
            .create("bank_accounts", |table| {
                table.id();
                table.string("bank_id");
                table.string("bank_name");
                table.string("account_no").length(20);
                table.string("account_name");
                table.string("user_id").unique();
                table.timestamps();
            })
            .await?;
    }

    Ok(())
}

use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    if !tx.schema().has_table("wallets").await? {
        tx.schema()
            .create("wallets", |table| {
                table.id();
                table.big_integer("user_id").unique();
                table.big_integer("available_balance").default(0);
                table.big_integer("pending_balance").default(0);
                table.big_integer("total_paid").default(0);
                table.timestamps();
            })
            .await?;
    }

    Ok(())
}

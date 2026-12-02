use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    if !tx.schema().has_table("spoint_transactions").await? {
        tx.schema()
            .create("spoint_transactions", |table| {
                table.id();
                table.big_integer("user_id").index();
                table.string("type");
                table.integer("points");
                table.big_integer("amount_vnd").default(0);
                table.text("description").nullable();
                table.timestamps();
            })
            .await?;
    }

    Ok(())
}

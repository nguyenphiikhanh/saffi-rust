use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    if !tx.schema().has_table("wallet_transactions").await? {
        tx.schema()
            .create("wallet_transactions", |table| {
                table.id();
                table.big_integer("wallet_id").index();
                table.big_integer("amount");
                table.string("type");
                table.string("status").default("pending");
                table.string("reference_id").nullable();
                table.text("description").nullable();
                table.text("qr_code_url").nullable();
                table.text("reject_reason").nullable();
                table.timestamps();
            })
            .await?;
    }

    Ok(())
}

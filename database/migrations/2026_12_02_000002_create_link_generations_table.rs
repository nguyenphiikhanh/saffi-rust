use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    if !tx.schema().has_table("link_generations").await? {
        tx.schema()
            .create("link_generations", |table| {
                table.id();
                table.big_integer("user_id");
                table.text("origin_link");
                table.text("affiliate_link");
                table.string("sub_id").nullable().index();
                table.integer("type").default(1);
                table.json("product_info").nullable();
                table.timestamps();
            })
            .await?;
    }

    Ok(())
}

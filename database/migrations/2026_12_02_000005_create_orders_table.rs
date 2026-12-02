use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    if !tx.schema().has_table("orders").await? {
        tx.schema()
            .create("orders", |table| {
                table.id();
                table.string("order_id");
                table.string("order_status").nullable();
                table.timestamp("order_time").nullable();
                table.timestamp("complete_time").nullable();
                table.timestamp("click_time").nullable();
                table.string("shop_name").nullable();
                table.string("product_id").nullable();
                table.text("product_name").nullable();
                table.integer("quantity").default(0);
                table.string("currency").nullable().default("VND");
                table.big_integer("purchase_value").nullable();
                table.big_integer("actual_commission").nullable();
                table.string("sub_id").nullable().index();
                table.string("sub1").nullable();
                table.string("user_rank").nullable();
                table.integer("commission_rate").nullable().default(0);
                table.big_integer("user_commission").nullable().default(0);
                table.boolean("is_paid").default(false);
                table.string("sub_order_id").nullable();
                table.timestamps();
                table.index(["order_id", "sub_id"]);
            })
            .await?;
    }

    Ok(())
}

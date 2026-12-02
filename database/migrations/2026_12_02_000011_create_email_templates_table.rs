use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    if !tx.schema().has_table("email_templates").await? {
        tx.schema()
            .create("email_templates", |table| {
                table.id();
                table.string("key").unique();
                table.string("name");
                table.string("subject");
                table.long_text("body_html");
                table.json("available_variables").nullable();
                table.boolean("is_active").default(true);
                table.timestamps();
            })
            .await?;
    }

    Ok(())
}

use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    // PHP stores serialized jobs with integer timestamps and uses a different failed-job schema.
    if !tx.schema().has_column("failed_jobs", "exception").await? {
        return Ok(());
    }

    if !tx.schema().has_table("rust_jobs").await? {
        tx.schema()
            .create("rust_jobs", |table| {
                table.id();
                table.string("queue").index();
                table.long_text("payload");
                table.integer("attempts");
                table.timestamp("reserved_at").nullable();
                table.timestamp("available_at");
                table.timestamp("created_at");
            })
            .await?;
    }

    if !tx.schema().has_table("rust_failed_jobs").await? {
        tx.schema()
            .create("rust_failed_jobs", |table| {
                table.id();
                table.string("job_id").length(36).unique();
                table.string("connection");
                table.string("queue");
                table.long_text("payload");
                table.long_text("error");
                table.timestamp("failed_at").use_current();
                table.index(["connection", "queue", "failed_at"]);
            })
            .await?;
    }

    Ok(())
}

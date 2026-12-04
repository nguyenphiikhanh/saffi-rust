use std::{path::Path, process::Stdio, time::Duration};

use laravel::config::database::Source;
use laravel::config::filesystems::S3Disk;
use laravel::console::{Console, command};
use laravel::storage;
use laravel::time::Dates;
use percent_encoding::percent_decode_str;
use tokio::process::Command;
use tokio_util::io::ReaderStream;
use url::Url;

use crate::config::services::BackupStorage;

/// Sao lưu MySQL/MariaDB và tải tệp SQL gzip vào Cloudflare R2.
#[command("data:backup")]
async fn backup(console: &mut Console) -> laravel::Result<()> {
    let app = laravel::config();
    let config = app.section::<BackupStorage>();
    let (Some(bucket), Some(endpoint), Some(access), Some(secret)) = (
        config.bucket.as_deref(),
        config.endpoint.as_deref(),
        config.access_key.as_deref(),
        config.secret_key.as_deref(),
    ) else {
        return Err(laravel::abort_with(503, "Thiếu cấu hình R2 để sao lưu database."));
    };
    let connection = app
        .database
        .connections
        .get(&app.database.default)
        .ok_or_else(|| laravel::abort_with(503, "Thiếu cấu hình kết nối database."))?;
    let Source::Url(database_url) = &connection.source else {
        return Err(laravel::abort_with(
            422,
            "data:backup yêu cầu kết nối MySQL/MariaDB qua DATABASE_URL.",
        ));
    };
    let url = Url::parse(database_url).map_err(|_| laravel::abort_with(422, "DATABASE_URL không hợp lệ."))?;
    if !matches!(url.scheme(), "mysql" | "mariadb") {
        return Err(laravel::abort_with(
            422,
            "data:backup chỉ hỗ trợ MySQL/MariaDB như bản PHP.",
        ));
    }
    let database = decode(url.path().trim_start_matches('/'))?;
    if database.is_empty() || database.contains(['/', '\\']) || database.starts_with('-') {
        return Err(laravel::abort_with(422, "Tên database không hợp lệ."));
    }
    let now = laravel::now()
        .in_tz("Asia/Ho_Chi_Minh")
        .map_err(|_| laravel::abort(500))?;
    let key = format!(
        "{}/{}_{}.sql.gz",
        now.format("%Y/%m/%d"),
        database,
        now.format("%Y%m%d_%H%M%S")
    );
    let disk = storage::build(
        S3Disk::new(bucket, &config.region)
            .credentials(access, secret)
            .endpoint(endpoint)
            .path_style(),
    )?;
    let temp = tempfile::tempdir()?;
    let dump = temp.path().join("backup.sql");
    let compressed = temp.path().join("backup.sql.gz");
    tokio::time::timeout(
        Duration::from_secs(3600),
        create_dump(&url, &database, &dump, &compressed),
    )
    .await
    .map_err(|_| laravel::abort_with(504, "Sao lưu database vượt quá một giờ."))??;
    let file = tokio::fs::File::open(compressed).await?;
    disk.write_stream(&key, ReaderStream::new(file)).await?;
    console.line(format!("Đã tải bản sao lưu lên R2: {key}"));
    Ok(())
}

async fn create_dump(url: &Url, database: &str, dump: &Path, compressed: &Path) -> laravel::Result<()> {
    let user = decode(url.username())?;
    let password = decode(url.password().unwrap_or_default())?;
    let host = url.host_str().unwrap_or("127.0.0.1");
    let port = url.port().unwrap_or(3306).to_string();
    let dump_args = [
        "--single-transaction",
        "--quick",
        "--lock-tables=false",
        "--protocol=TCP",
        "--host",
        host,
        "--port",
        &port,
        "--user",
        &user,
        "--",
        database,
    ];
    let mut command = Command::new("mysqldump");
    let output = std::fs::File::create(dump)?;
    command
        .args(dump_args)
        .env("MYSQL_PWD", &password)
        .kill_on_drop(true)
        .stdin(Stdio::null())
        .stdout(output)
        .stderr(Stdio::null());
    let result = match command.status().await {
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => {
            Command::new("mariadb-dump")
                .args(dump_args)
                .env("MYSQL_PWD", &password)
                .kill_on_drop(true)
                .stdin(Stdio::null())
                .stdout(std::fs::File::create(dump)?)
                .stderr(Stdio::null())
                .status()
                .await?
        }
        result => result?,
    };
    if !result.success() {
        return Err(laravel::abort_with(
            500,
            "mysqldump/mariadb-dump không tạo được bản sao lưu.",
        ));
    }

    let output = std::fs::File::create(compressed)?;
    let status = Command::new("gzip")
        .arg("-c")
        .arg(dump)
        .kill_on_drop(true)
        .stdin(Stdio::null())
        .stdout(output)
        .status()
        .await?;
    if !status.success() {
        return Err(laravel::abort_with(500, "Không thể nén bản sao lưu bằng gzip."));
    }
    Ok(())
}

fn decode(value: &str) -> laravel::Result<String> {
    Ok(percent_decode_str(value).decode_utf8()?.into_owned())
}

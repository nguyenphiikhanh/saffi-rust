use laravel::console::{Console, command};
use laravel::time::Dates;

use crate::http::handlers::{analytics, checkin, order_sync};

/// Tính và lưu các snapshot thống kê.
#[command("collect-analytic")]
async fn collect_analytics(console: &mut Console) -> laravel::Result<()> {
    analytics::collect().await?;
    console.line("Đã cập nhật thống kê.");
    Ok(())
}

/// Đưa báo cáo đơn Lazada trong tháng vào hàng đợi.
#[command("lazada:sync-order")]
async fn sync_lazada(console: &mut Console, month: Option<String>) -> laravel::Result<()> {
    let now = laravel::now()
        .in_tz("Asia/Ho_Chi_Minh")
        .map_err(|_| laravel::abort(500))?;
    let month = month.unwrap_or_else(|| now.format("%Y-%m"));
    let queued = order_sync::queue_lazada_month(&month).await?;
    console.line(format!("Đã đưa {queued} đơn Lazada tháng {month} vào hàng đợi."));
    Ok(())
}

/// Chọn một thành viên trong nhóm ưu tiên làm người điểm danh đầu tiên.
#[command("spoint:auto-early-bird")]
async fn early_bird(console: &mut Console) -> laravel::Result<()> {
    match checkin::auto_early_bird().await? {
        Some((name, result)) => console.line(format!(
            "Đã trao Early Bird cho {name} (+{} S-Point).",
            result["total_points"]
        )),
        None => console.line("Không có lượt Early Bird để xử lý."),
    }
    Ok(())
}

/// Xóa dữ liệu điểm danh và đặt lại số dư S-Point của thành viên.
#[command("spoint:reset")]
async fn reset_spoint(console: &mut Console, #[arg(long, default_value_t = 0)] seed: u32) -> laravel::Result<()> {
    checkin::reset_spoint(seed).await?;
    console.line(format!(
        "Đã đặt lại dữ liệu điểm danh và tạo {seed} lượt điểm danh thử."
    ));
    Ok(())
}

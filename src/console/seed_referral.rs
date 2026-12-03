use laravel::console::{Console, command};

use crate::seeders::referral;

/// Tạo hoặc hoàn tác dữ liệu referral thử nghiệm.
#[command("ref:seed")]
async fn seed_referral(
    console: &mut Console,
    /// Mã giới thiệu của tài khoản nhận thưởng. Mặc định dùng tài khoản đầu tiên.
    referral_code: Option<String>,
    /// Số tài khoản cần tạo.
    #[arg(long, default_value_t = 10)]
    count: u32,
    /// Hoàn tác dữ liệu thử nghiệm đã tạo.
    #[arg(long, conflicts_with_all = ["referral_code", "append"])]
    rollback: bool,
    /// Tạo thêm và giữ các đợt thử nghiệm cũ.
    #[arg(long)]
    append: bool,
) -> laravel::Result<()> {
    let affected = if rollback {
        referral::rollback().await?
    } else {
        referral::seed(referral_code.as_deref(), count, append).await?
    };
    let action = if rollback { "Đã hoàn tác" } else { "Đã tạo" };
    console.line(format!("{action} {affected} tài khoản referral thử nghiệm."));
    Ok(())
}

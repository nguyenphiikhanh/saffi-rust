use laravel::db::seeder;

mod email_templates;
pub mod referral;
mod system_configs;

pub use email_templates::{email_templates, reset_email_template};
pub use system_configs::system_configs;

#[seeder(default, without_events)]
pub async fn database() -> laravel::Result<()> {
    system_configs().await?;

    Ok(())
}

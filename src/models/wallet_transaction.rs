use laravel::model::{BelongsTo, model};
use laravel::time::Timestamp;

use super::Wallet;

#[model]
pub struct WalletTransaction {
    pub id: i64,
    pub wallet_id: i64,
    pub amount: i64,
    pub r#type: String,
    pub status: String,
    pub reference_id: Option<String>,
    pub description: Option<String>,
    pub qr_code_url: Option<String>,
    pub reject_reason: Option<String>,
    pub created_at: Option<Timestamp>,
    pub updated_at: Option<Timestamp>,
    #[belongs_to]
    pub wallet: BelongsTo<Wallet>,
}

use laravel::model::{BelongsTo, model};

use super::User;
use laravel::time::Timestamp;

#[model]
pub struct Wallet {
    pub id: i64,
    pub user_id: i64,
    #[default]
    pub available_balance: i64,
    #[default]
    pub pending_balance: i64,
    #[default]
    pub total_paid: i64,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
    #[belongs_to]
    pub user: BelongsTo<User>,
}

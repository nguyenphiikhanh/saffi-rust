use laravel::db::Json;
use laravel::model::{BelongsTo, model};

use super::User;
use laravel::time::Timestamp;

#[model]
pub struct LinkGeneration {
    pub id: i64,
    pub user_id: i64,
    pub origin_link: String,
    pub affiliate_link: String,
    pub sub_id: Option<String>,
    pub r#type: i32,
    pub product_info: Option<Json<serde_json::Value>>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
    #[belongs_to]
    pub user: BelongsTo<User>,
}

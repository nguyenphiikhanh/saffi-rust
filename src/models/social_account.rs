use laravel::model::model;
use laravel::time::Timestamp;

#[model]
pub struct SocialAccount {
    pub id: i64,
    pub user_id: i64,
    pub social_id: String,
    pub social_provider: String,
    pub social_name: String,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

use laravel::db::Json;
use laravel::model::model;
use laravel::time::Timestamp;

#[model]
pub struct EmailTemplate {
    pub id: i64,
    pub key: String,
    pub name: String,
    pub subject: String,
    pub body_html: String,
    pub available_variables: Option<Json<Vec<String>>>,
    pub is_active: bool,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

use std::collections::{HashMap, HashSet};

use laravel::db::{self, col, values};
use laravel::prelude::*;
use laravel::time::{Timestamp, civil::Time};
use laravel::validation::ValidRequest;
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};

use super::system_config::ensure_admin;
use crate::models::User;

const KEY: &str = "checkin_gift";

#[derive(Clone, Deserialize, Serialize, laravel::validation::Validate)]
pub(super) struct ExchangeOption {
    pub points: i64,
    pub amount_vnd: i64,
}

#[derive(Default, Deserialize, Serialize)]
#[serde(default)]
struct PriorityGroup {
    enabled: bool,
    user_ids: Vec<i64>,
}

#[derive(Deserialize, Serialize)]
#[serde(default)]
struct BlockedGroup {
    enabled: bool,
    start_time: String,
    end_time: String,
    user_ids: Vec<i64>,
}

impl Default for BlockedGroup {
    fn default() -> Self {
        Self {
            enabled: false,
            start_time: "00:00".into(),
            end_time: "00:05".into(),
            user_ids: vec![],
        }
    }
}

#[derive(Deserialize, Serialize)]
#[serde(default)]
pub(super) struct Settings {
    pub enabled: bool,
    pub first_checkin_points: i64,
    pub exchange_options: Vec<ExchangeOption>,
    priority_group: PriorityGroup,
    blocked_group: BlockedGroup,
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            enabled: true,
            first_checkin_points: 2,
            exchange_options: default_options(),
            priority_group: PriorityGroup::default(),
            blocked_group: BlockedGroup::default(),
        }
    }
}

#[laravel::input]
#[validate(authenticated)]
pub struct UpdateGift {
    enabled: bool,
    first_checkin_points: i64,
    exchange_options: Option<Vec<ExchangeOption>>,
}

#[laravel::input]
#[validate(authenticated)]
pub struct UpdatePriority {
    enabled: bool,
    user_ids: Vec<i64>,
}

#[laravel::input]
#[validate(authenticated)]
pub struct UpdateBlocked {
    enabled: bool,
    start_time: Option<String>,
    end_time: Option<String>,
    user_ids: Vec<i64>,
}

#[derive(db::FromRow, Serialize)]
struct Member {
    id: i64,
    name: String,
    email: String,
    image: Option<String>,
}

#[derive(db::FromRow)]
struct EarlyBirdStats {
    user_id: i64,
    early_bird_count: i64,
    last_early_bird_at: Option<Timestamp>,
}

#[derive(db::FromRow, Serialize)]
struct TodayEarlyBird {
    id: i64,
    name: String,
    email: String,
    image: Option<String>,
    checkin_at: Option<Timestamp>,
    points: i32,
}

pub async fn show(admin: Authenticated<User>) -> laravel::Result<Json<Value>> {
    ensure_admin(&admin)?;
    Ok(success(load().await?))
}

pub async fn update(admin: Authenticated<User>, input: ValidRequest<UpdateGift>) -> laravel::Result<Json<Value>> {
    ensure_admin(&admin)?;
    if !(0..=100000).contains(&input.first_checkin_points)
        || input.exchange_options.as_ref().is_some_and(|options| {
            options
                .iter()
                .any(|option| !(1..=1000000).contains(&option.points) || !(0..=1000000000).contains(&option.amount_vnd))
        })
    {
        return Err(laravel::abort_with(
            422,
            "Cấu hình điểm thưởng hoặc mức quy đổi không hợp lệ.",
        ));
    }
    Ok(success(
        change(|settings| {
            settings.enabled = input.enabled;
            settings.first_checkin_points = input.first_checkin_points;
            if let Some(options) = &input.exchange_options {
                settings.exchange_options = normalize_options(options.clone());
            }
        })
        .await?,
    ))
}

pub async fn priority(admin: Authenticated<User>) -> laravel::Result<Json<Value>> {
    ensure_admin(&admin)?;
    Ok(success(priority_details(load().await?.priority_group).await?))
}

pub async fn update_priority(
    admin: Authenticated<User>,
    input: ValidRequest<UpdatePriority>,
) -> laravel::Result<Json<Value>> {
    ensure_admin(&admin)?;
    let user_ids = validate_users(&input.user_ids).await?;
    let updated = change(|settings| {
        settings.priority_group = PriorityGroup {
            enabled: input.enabled,
            user_ids,
        };
    })
    .await?;
    Ok(success(priority_details(updated.priority_group).await?))
}

pub async fn blocked(admin: Authenticated<User>) -> laravel::Result<Json<Value>> {
    ensure_admin(&admin)?;
    Ok(success(blocked_details(load().await?.blocked_group).await?))
}

pub async fn update_blocked(
    admin: Authenticated<User>,
    input: ValidRequest<UpdateBlocked>,
) -> laravel::Result<Json<Value>> {
    ensure_admin(&admin)?;
    let start_time = check_time(input.start_time.as_deref(), "00:00")?;
    let end_time = check_time(input.end_time.as_deref(), "00:05")?;
    let user_ids = validate_users(&input.user_ids).await?;
    let updated = change(|settings| {
        settings.blocked_group = BlockedGroup {
            enabled: input.enabled,
            start_time,
            end_time,
            user_ids,
        };
    })
    .await?;
    Ok(success(blocked_details(updated.blocked_group).await?))
}

pub(crate) async fn is_enabled() -> laravel::Result<bool> {
    Ok(load().await?.enabled)
}

pub(super) async fn load() -> laravel::Result<Settings> {
    let stored: Option<String> = db::table("system_configs")
        .filter(col("key").eq(KEY))
        .value("value")
        .await?;
    Ok(decode(stored.as_deref()))
}

fn decode(stored: Option<&str>) -> Settings {
    let mut settings: Settings = stored
        .and_then(|json| serde_json::from_str(json).ok())
        .unwrap_or_default();
    settings.exchange_options = normalize_options(settings.exchange_options);
    settings.priority_group.user_ids.retain(|id| *id != 0);
    settings.blocked_group.user_ids.retain(|id| *id != 0);
    settings
}

async fn change(edit: impl FnOnce(&mut Settings) + Send) -> laravel::Result<Settings> {
    db::transaction(async |_| {
        db::table("system_configs")
            .upsert(
                [values! {
                    key: KEY,
                    value: json!(Settings::default()).to_string(),
                    description: "Cấu hình chức năng quà điểm danh",
                    created_at: laravel::now(),
                    updated_at: laravel::now(),
                }],
                ["key"],
                ["key"],
            )
            .await?;
        let row = db::table("system_configs").filter(col("key").eq(KEY));
        let stored: Option<String> = row.clone().lock_for_update().value("value").await?;
        let mut settings = decode(stored.as_deref());
        edit(&mut settings);
        row.update(values! {
            value: json!(&settings).to_string(),
            updated_at: laravel::now(),
        })
        .await?;
        Ok(settings)
    })
    .await
}

fn default_options() -> Vec<ExchangeOption> {
    [(6, 2000), (12, 4000), (30, 12000), (60, 24000)]
        .into_iter()
        .map(|(points, amount_vnd)| ExchangeOption { points, amount_vnd })
        .collect()
}

fn normalize_options(mut options: Vec<ExchangeOption>) -> Vec<ExchangeOption> {
    options.retain(|row| row.points > 0 && row.amount_vnd >= 0);
    if options.is_empty() {
        return default_options();
    }
    options.sort_by_key(|row| row.points);
    options
}

fn check_time(value: Option<&str>, fallback: &str) -> laravel::Result<String> {
    let value = value.filter(|value| !value.is_empty()).unwrap_or(fallback);
    if value.len() == 5 && Time::strptime("%H:%M", value).is_ok() {
        Ok(value.to_owned())
    } else {
        Err(laravel::abort_with(422, "Thời gian phải có định dạng HH:MM."))
    }
}

async fn validate_users(ids: &[i64]) -> laravel::Result<Vec<i64>> {
    let mut seen = HashSet::new();
    let ids: Vec<_> = ids.iter().copied().filter(|id| seen.insert(*id)).collect();
    if !ids.is_empty() && User::query().filter(User::id.is_in(ids.clone())).count().await? != ids.len() as u64 {
        return Err(laravel::abort_with(422, "Danh sách có người dùng không tồn tại."));
    }
    Ok(ids)
}

async fn members(ids: &[i64]) -> laravel::Result<Vec<Member>> {
    if ids.is_empty() {
        return Ok(vec![]);
    }
    db::table("users")
        .select(("id", "name", "email", "image"))
        .filter(col("id").is_in(ids.to_vec()))
        .order_by(col("id").asc())
        .get()
        .await
}

async fn blocked_details(group: BlockedGroup) -> laravel::Result<Value> {
    Ok(json!({
        "enabled": group.enabled,
        "start_time": group.start_time,
        "end_time": group.end_time,
        "users": members(&group.user_ids).await?,
    }))
}

async fn priority_details(group: PriorityGroup) -> laravel::Result<Value> {
    let mut counts = HashMap::new();
    if !group.user_ids.is_empty() {
        let stats: Vec<EarlyBirdStats> = db::table("spoint_transactions")
            .select((
                "user_id",
                col("*").count().alias("early_bird_count"),
                col("created_at").max().alias("last_early_bird_at"),
            ))
            .filter(col("type").eq("early_bird") & col("user_id").is_in(group.user_ids.clone()))
            .group_by(["user_id"])
            .get()
            .await?;
        counts.extend(stats.into_iter().map(|row| (row.user_id, row)));
    }
    let users: Vec<_> = members(&group.user_ids)
        .await?
        .into_iter()
        .map(|user| {
            let stats = counts.get(&user.id);
            json!({
                "id": user.id, "name": user.name, "email": user.email, "image": user.image,
                "early_bird_count": stats.map_or(0, |row| row.early_bird_count),
                "last_early_bird_at": stats.and_then(|row| row.last_early_bird_at),
            })
        })
        .collect();
    let today = laravel::now()
        .in_tz("Asia/Ho_Chi_Minh")
        .map_err(|_| laravel::abort(500))?
        .date();
    let winner: Option<TodayEarlyBird> = db::table("daily_checkins")
        .join("users", col("users.id").eq(col("daily_checkins.user_id")))
        .select((
            "users.id",
            "users.name",
            "users.email",
            "users.image",
            col("daily_checkins.created_at").alias("checkin_at"),
            col("early_bird_points").alias("points"),
        ))
        .filter(col("checkin_date").eq(today) & col("early_bird_rank").eq(1))
        .order_by(col("daily_checkins.id").asc())
        .first()
        .await?;
    Ok(json!({"enabled": group.enabled, "users": users, "today_early_bird": winner}))
}

fn success(data: impl Serialize) -> Json<Value> {
    Json(json!({"success": true, "data": data, "message": "The request has succeeded."}))
}

impl Settings {
    pub(super) fn priority_ids(&self) -> &[i64] {
        if self.priority_group.enabled {
            &self.priority_group.user_ids
        } else {
            &[]
        }
    }

    pub(super) fn blocks(&self, id: i64, time: &str) -> bool {
        let group = &self.blocked_group;
        if !group.enabled || !group.user_ids.contains(&id) {
            return false;
        }
        let (start, end) = (group.start_time.as_str(), group.end_time.as_str());
        if start <= end {
            start <= time && time <= end
        } else {
            start <= time || time <= end
        }
    }
}

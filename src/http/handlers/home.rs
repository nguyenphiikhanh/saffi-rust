use laravel::auth::Auth;
use laravel::inertia::{self, props};
use laravel::prelude::*;

use super::{leaderboard, link, referral};
use crate::models::User;

#[laravel::query]
pub struct HomeQuery {
    #[serde(rename = "ref")]
    referral_code: Option<String>,
}

pub async fn show(auth: Auth<User>, Query(query): Query<HomeQuery>) -> laravel::Result<Response> {
    if auth.user().await?.is_none() {
        return Ok(referral::login_with_code(query.referral_code.as_deref()).into_response());
    }

    Ok(inertia::render(
        "Home",
        props! {
            leaderboard => leaderboard::data(None).await?,
            platforms => link::enabled_platforms().await?,
        },
    )
    .into_response())
}

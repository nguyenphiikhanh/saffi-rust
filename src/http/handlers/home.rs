use laravel::auth::Auth;
use laravel::inertia::{self, props};
use laravel::prelude::*;

use super::{leaderboard, referral};
use crate::models::User;

#[laravel::query]
pub struct HomeQuery {
    #[serde(rename = "ref")]
    referral_code: Option<String>,
}

pub async fn show(auth: Auth<User>, Query(query): Query<HomeQuery>) -> laravel::Result<Response> {
    let Some(user) = auth.user().await? else {
        return Ok(referral::login_with_code(query.referral_code.as_deref()).into_response());
    };
    if user.role == "admin" {
        return Ok(Redirect::to("/admin").into_response());
    }

    Ok(inertia::render(
        "Home",
        props! {
            leaderboard => leaderboard::data(None).await?,
            member => serde_json::json!({
                "name": user.name, "image": user.image, "rank": user.rank,
                "completedOrders": user.completed_orders_count,
            }),
        },
    )
    .into_response())
}

use laravel::auth::Authenticate;
use laravel::http::middleware::Throttle;
use laravel::http::{Next, middleware};
use laravel::prelude::*;

use crate::http::{
    guards::SanctumTokens,
    handlers::{auth, bank_account, commission_blacklist, leaderboard, referral, system_config, wallet, withdrawal},
};

pub fn routes(route: &mut Router) {
    route.get("/site-settings", crate::http::handlers::site_settings::show);
    route.post("/auth/login", auth::api_login);
    route.post("/auth/google", auth::api_google_login);
    route.middleware(Throttle::per_minute(60)).group(|route| {
        route.get("/analytics/stat", crate::http::handlers::analytics::stat);
        route.post("/link/replace", crate::http::handlers::link_replace::bot);
        route.post(
            "/postback/sync/tiktok",
            crate::http::handlers::order_sync::tiktok_callback,
        );
        route.get(
            "/postback/sync/lazada",
            crate::http::handlers::order_sync::lazada_callback,
        );
    });

    route
        .middleware(Authenticate::via::<SanctumTokens>())
        .middleware(Throttle::per_minute(60))
        .middleware(validate_limit)
        .group(authenticated);
}

fn authenticated(route: &mut Router) {
    route.post("/link/convert", crate::http::handlers::link::convert);
    account_routes(route);
}

pub(super) fn account_routes(route: &mut Router) {
    route.get("/auth/user", auth::api_user);
    route.post("/auth/logout", auth::api_logout);
    route.put("/user/update", auth::api_update_user);
    route.post("/user/password", auth::api_update_password);
    route.get("/user/list", auth::api_user_list);
    route.get("/admin/link-history", crate::http::handlers::link_history::index);
    route.get("/referral/summary", referral::summary);
    route.get("/referral/list", referral::index);
    route.get("/stat/leaderboard", leaderboard::index);
    route.get("/admin/analytics", crate::http::handlers::analytics::index);
    route.get("/order", crate::http::handlers::orders::index);
    route.post("/order/import", crate::http::handlers::order_sync::import);
    route.post("/order/manual-sync", crate::http::handlers::order_sync::manual_tiktok);
    route.post("/order/lazada/sync", crate::http::handlers::order_sync::lazada_month);
    route.get("/bank-account/{user_id}", bank_account::show);
    route.put("/bank-account/{user_id}", bank_account::update);
    route.get("/spoint/leaderboard", crate::http::handlers::spoint::leaderboard);
    route.get("/spoint/history", crate::http::handlers::spoint::history);
    route.get("/spoint/status", crate::http::handlers::spoint::status);
    route.post("/spoint/checkin", crate::http::handlers::checkin::store);
    route.post(
        "/admin/system-config/checkin-gift/trigger-auto-early-bird",
        crate::http::handlers::checkin::trigger,
    );
    route.post("/spoint/exchange", crate::http::handlers::spoint_exchange::store);
    route.get("/spoint/exchanges", crate::http::handlers::spoint::exchanges);
    route.get(
        "/admin/spoint-transactions",
        crate::http::handlers::spoint::admin_history,
    );
    route.get("/wallet", wallet::show);
    route.get("/wallet/transactions", wallet::transactions);
    route.get("/wallet/withdrawals", wallet::withdrawals);
    route.post("/wallet/withdraw", withdrawal::store);
    route.put(
        "/wallet/withdrawals/{wallet_trans_id}/status",
        withdrawal::update_status,
    );
    route.get("/link/product/list", crate::http::handlers::shopee_offers::index);
    route.post("/admin/link/replace", crate::http::handlers::link_replace::admin);
    route.get("/admin/blacklist-commission", commission_blacklist::index);
    route.post("/admin/blacklist-commission", commission_blacklist::store);
    route.delete("/admin/blacklist-commission/{id}", commission_blacklist::destroy);
    route.get(
        "/admin/history-transaction",
        crate::http::handlers::transaction_history::index,
    );
    route.get(
        "/admin/history-transaction/{user_id}",
        crate::http::handlers::transaction_history::show,
    );
    route.get(
        "/admin/history-transaction/{user_id}/overview",
        crate::http::handlers::transaction_history::overview,
    );
    route.put(
        "/admin/system-config/site-settings",
        crate::http::handlers::site_settings::update,
    );
    route.get("/admin/email-templates", crate::http::handlers::email_templates::index);
    route.post(
        "/admin/email-templates/seed",
        crate::http::handlers::email_templates::seed,
    );
    route.get(
        "/admin/email-templates/{key}",
        crate::http::handlers::email_templates::show,
    );
    route.put(
        "/admin/email-templates/{key}",
        crate::http::handlers::email_templates::update,
    );
    route.post(
        "/admin/email-templates/{key}/preview",
        crate::http::handlers::email_templates::preview,
    );
    route.post(
        "/admin/email-templates/{key}/send-test",
        crate::http::handlers::email_templates::send_test,
    );
    route.post(
        "/admin/email-templates/{key}/reset",
        crate::http::handlers::email_templates::reset,
    );
    route.get(
        "/admin/system-config/checkin-gift",
        crate::http::handlers::checkin_config::show,
    );
    route.put(
        "/admin/system-config/checkin-gift",
        crate::http::handlers::checkin_config::update,
    );
    route.get(
        "/admin/system-config/checkin-gift/priority-users",
        crate::http::handlers::checkin_config::priority,
    );
    route.put(
        "/admin/system-config/checkin-gift/priority-users",
        crate::http::handlers::checkin_config::update_priority,
    );
    route.get(
        "/admin/system-config/checkin-gift/blocked-users",
        crate::http::handlers::checkin_config::blocked,
    );
    route.put(
        "/admin/system-config/checkin-gift/blocked-users",
        crate::http::handlers::checkin_config::update_blocked,
    );
    route.post(
        "/admin/system-config/site-settings/assets/{asset}",
        crate::http::handlers::site_settings::upload,
    );
    route.get("/admin/system-config", system_config::show_platforms);
    route.post("/admin/system-config", system_config::update_platforms);
    route.get(
        "/admin/system-config/commission",
        crate::http::handlers::commission_config::show,
    );
    route.put(
        "/admin/system-config/commission",
        crate::http::handlers::commission_config::update,
    );
    route.get(
        "/admin/system-config/shopee_cookie",
        crate::http::handlers::system_config::get_shopee_cookie,
    );
    route.put(
        "/admin/system-config/shopee_cookie",
        crate::http::handlers::system_config::update_shopee_cookie,
    );
}

#[laravel::query]
struct ApiPagination {
    limit: Option<String>,
}

#[middleware]
async fn validate_limit(Query(query): Query<ApiPagination>, request: Request, next: Next) -> Response {
    if let Some(limit) = query.limit {
        if !matches!(limit.parse::<u64>(), Ok(10 | 20 | 50 | 100)) {
            return (
                StatusCode::UNPROCESSABLE_ENTITY,
                Json(serde_json::json!({
                    "success": false,
                    "message": "The allowed limit values are [10, 20, 50, 100]."
                })),
            )
                .into_response();
        }
    }
    next.run(request).await
}

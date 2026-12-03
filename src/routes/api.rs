use laravel::auth::Authenticate;
use laravel::prelude::*;
use serde_json::json;

use crate::http::{
    guards::SanctumTokens,
    handlers::{auth, bank_account, commission_blacklist, leaderboard, referral, system_config, wallet, withdrawal},
};

pub fn routes(route: &mut Router) {
    route.get("/version", async || Json(json!({ "laravel": laravel::VERSION })));
    route.get("/site-settings", crate::http::handlers::site_settings::show);
    route.post("/auth/login", auth::api_login);
    route.post("/auth/google", auth::api_google_login);

    route.middleware(Authenticate::via::<SanctumTokens>()).group(|route| {
        route.get("/auth/user", auth::api_user);
        route.post("/auth/logout", auth::api_logout);
        route.put("/user/update", auth::api_update_user);
        route.post("/user/password", auth::api_update_password);
        route.get("/user/list", auth::api_user_list);
        route.get("/admin/link-history", crate::http::handlers::link_history::index);
        route.get("/referral/summary", referral::summary);
        route.get("/referral/list", referral::index);
        route.get("/stat/leaderboard", leaderboard::index);
        route.get("/bank-account/{user_id}", bank_account::show);
        route.put("/bank-account/{user_id}", bank_account::update);
        route.get("/wallet", wallet::show);
        route.get("/wallet/transactions", wallet::transactions);
        route.get("/wallet/withdrawals", wallet::withdrawals);
        route.post("/wallet/withdraw", withdrawal::store);
        route.put(
            "/wallet/withdrawals/{wallet_trans_id}/status",
            withdrawal::update_status,
        );
        route.get("/link/product/list", crate::http::handlers::shopee_offers::index);
        route.post("/link/convert", crate::http::handlers::link::convert);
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
    });
}

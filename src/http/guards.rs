use laravel::auth::RequestGuard;
use laravel::container::singleton;
use laravel::prelude::*;
use sha2::{Digest, Sha256};

use crate::models::{PersonalAccessToken, User};

const USER_MORPH_TYPE: &str = "App\\Models\\User";

#[singleton]
pub struct SanctumTokens;

impl RequestGuard for SanctumTokens {
    type User = User;

    async fn user(&self, request: &Request) -> laravel::Result<Option<User>> {
        let Some(token) = request.bearer_token() else {
            return Ok(None);
        };
        let Some((id, secret)) = token.split_once('|') else {
            return Ok(None);
        };
        let Ok(id) = id.parse::<i64>() else {
            return Ok(None);
        };

        let token_hash = sanctum_token_hash(secret);
        let Some(access_token) = PersonalAccessToken::first_where(
            PersonalAccessToken::id.eq(id)
                & PersonalAccessToken::tokenable_type.eq(USER_MORPH_TYPE)
                & PersonalAccessToken::token.eq(&token_hash),
        )
        .await?
        else {
            return Ok(None);
        };

        if access_token
            .expires_at
            .is_some_and(|expires_at| expires_at <= laravel::now().into())
        {
            return Ok(None);
        }

        User::first_where(User::id.eq(access_token.tokenable_id)).await
    }
}

pub fn sanctum_token_hash(secret: &str) -> String {
    let mut hash = String::with_capacity(64);
    for byte in Sha256::digest(secret.as_bytes()) {
        use std::fmt::Write as _;
        let _ = write!(hash, "{byte:02x}");
    }
    hash
}

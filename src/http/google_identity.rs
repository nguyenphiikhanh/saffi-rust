use std::collections::HashMap;
use std::sync::{LazyLock, Mutex};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use base64::Engine;
use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use ring::signature::{RSA_PKCS1_2048_8192_SHA256, RsaPublicKeyComponents};
use serde::Deserialize;

const GOOGLE_CERTS_URL: &str = "https://www.googleapis.com/oauth2/v3/certs";
const GOOGLE_TOKEN_URL: &str = "https://oauth2.googleapis.com/token";

#[derive(Clone, Debug)]
pub struct GoogleIdentity {
    pub subject: String,
    pub email: String,
    pub name: Option<String>,
}

#[derive(Clone, Deserialize)]
struct JwkSet {
    keys: Vec<Jwk>,
}

#[derive(Clone, Deserialize)]
struct Jwk {
    kid: String,
    kty: String,
    n: String,
    e: String,
}

#[derive(Clone)]
struct CachedKeys {
    expires_at: Instant,
    keys: HashMap<String, Jwk>,
}

static GOOGLE_KEYS: LazyLock<Mutex<Option<CachedKeys>>> = LazyLock::new(|| Mutex::new(None));

#[derive(Deserialize)]
struct JwtHeader {
    alg: String,
    kid: String,
}

#[derive(Deserialize)]
#[serde(untagged)]
enum Audience {
    One(String),
    Many(Vec<String>),
}

impl Audience {
    fn contains(&self, client_id: &str) -> bool {
        match self {
            Self::One(value) => value == client_id,
            Self::Many(values) => values.iter().any(|value| value == client_id),
        }
    }

    fn has_multiple(&self) -> bool {
        matches!(self, Self::Many(values) if values.len() > 1)
    }
}

#[derive(Deserialize)]
struct Claims {
    iss: String,
    aud: Audience,
    exp: i64,
    #[serde(default)]
    iat: Option<i64>,
    #[serde(default)]
    azp: Option<String>,
    sub: String,
    email: String,
    email_verified: bool,
    name: Option<String>,
}

#[derive(Deserialize)]
struct CodeTokenResponse {
    id_token: Option<String>,
}

pub async fn exchange_code(code: &str) -> laravel::Result<Option<String>> {
    let config = laravel::config();
    let Some(credentials) = config.social.client("google") else {
        return Ok(None);
    };
    let redirect_uri = credentials
        .redirect
        .as_deref()
        .map(|redirect| {
            if redirect.starts_with("http://") || redirect.starts_with("https://") {
                redirect.to_owned()
            } else {
                format!(
                    "{}{}{}",
                    config.app.url,
                    if redirect.starts_with('/') { "" } else { "/" },
                    redirect
                )
            }
        })
        .unwrap_or_else(|| format!("{}/auth/google/callback", config.app.url.trim_end_matches('/')));

    let response = laravel::http::client::post(GOOGLE_TOKEN_URL)
        .form([
            ("code", code),
            ("client_id", credentials.client_id.as_str()),
            ("client_secret", credentials.client_secret.as_str()),
            ("redirect_uri", redirect_uri.as_str()),
            ("grant_type", "authorization_code"),
        ])
        .await?;
    if !response.successful() {
        return Ok(None);
    }

    Ok(response.json::<CodeTokenResponse>()?.id_token)
}

pub async fn verify_id_token(token: &str) -> laravel::Result<Option<GoogleIdentity>> {
    let Some(credentials) = laravel::config().social.client("google").cloned() else {
        return Ok(None);
    };
    let mut pieces = token.split('.');
    let (Some(header), Some(payload), Some(signature), None) =
        (pieces.next(), pieces.next(), pieces.next(), pieces.next())
    else {
        return Ok(None);
    };
    let signing_input = format!("{header}.{payload}");
    let (Ok(header_bytes), Ok(payload_bytes), Ok(signature_bytes)) = (
        URL_SAFE_NO_PAD.decode(header),
        URL_SAFE_NO_PAD.decode(payload),
        URL_SAFE_NO_PAD.decode(signature),
    ) else {
        return Ok(None);
    };
    let (Ok(header), Ok(claims)) = (
        serde_json::from_slice::<JwtHeader>(&header_bytes),
        serde_json::from_slice::<Claims>(&payload_bytes),
    ) else {
        return Ok(None);
    };
    if header.alg != "RS256" {
        return Ok(None);
    }

    let keys = google_keys().await?;
    let Some(jwk) = keys.get(&header.kid).filter(|key| key.kty == "RSA") else {
        return Ok(None);
    };
    let (Ok(modulus), Ok(exponent)) = (URL_SAFE_NO_PAD.decode(&jwk.n), URL_SAFE_NO_PAD.decode(&jwk.e)) else {
        return Ok(None);
    };
    if (RsaPublicKeyComponents {
        n: &modulus,
        e: &exponent,
    })
    .verify(&RSA_PKCS1_2048_8192_SHA256, signing_input.as_bytes(), &signature_bytes)
    .is_err()
    {
        return Ok(None);
    }

    let now = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs() as i64;
    if !matches!(
        claims.iss.as_str(),
        "accounts.google.com" | "https://accounts.google.com"
    ) || !claims.aud.contains(&credentials.client_id)
        || claims.azp.as_deref().is_some_and(|azp| azp != credentials.client_id)
        || (claims.aud.has_multiple() && claims.azp.as_deref() != Some(credentials.client_id.as_str()))
        || claims.exp <= now
        || claims.iat.is_some_and(|iat| iat > now + 60)
        || !claims.email_verified
        || claims.sub.trim().is_empty()
        || claims.email.trim().is_empty()
    {
        return Ok(None);
    }

    Ok(Some(GoogleIdentity {
        subject: claims.sub,
        email: claims.email.to_ascii_lowercase(),
        name: claims.name.filter(|name| !name.trim().is_empty()),
    }))
}

async fn google_keys() -> laravel::Result<HashMap<String, Jwk>> {
    if let Some(cached) = GOOGLE_KEYS.lock().ok().and_then(|cache| cache.clone()) {
        if cached.expires_at > Instant::now() {
            return Ok(cached.keys);
        }
    }

    let response = laravel::http::client::get(GOOGLE_CERTS_URL)
        .await?
        .ensure_successful()?;
    let max_age = response
        .header("cache-control")
        .and_then(|value| {
            value
                .split(',')
                .map(str::trim)
                .find_map(|part| part.strip_prefix("max-age="))
        })
        .and_then(|value| value.parse::<u64>().ok())
        .unwrap_or(3600)
        .clamp(60, 24 * 60 * 60);
    let keys = response
        .json::<JwkSet>()?
        .keys
        .into_iter()
        .map(|key| (key.kid.clone(), key))
        .collect::<HashMap<_, _>>();
    *GOOGLE_KEYS.lock().unwrap_or_else(std::sync::PoisonError::into_inner) = Some(CachedKeys {
        expires_at: Instant::now() + Duration::from_secs(max_age),
        keys: keys.clone(),
    });
    Ok(keys)
}

#[cfg(test)]
mod tests {
    use super::Audience;

    #[test]
    fn audience_accepts_string_or_list() {
        assert!(Audience::One("client".to_owned()).contains("client"));
        assert!(Audience::Many(vec!["other".to_owned(), "client".to_owned()]).contains("client"));
        assert!(!Audience::One("other".to_owned()).contains("client"));
    }
}

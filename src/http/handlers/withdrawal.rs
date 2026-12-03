use laravel::db;
use laravel::model::{create, update};
use laravel::prelude::*;
use laravel::validation::ValidRequest;
use ring::rand::{SecureRandom, SystemRandom};
use serde_json::{Value, json};

use super::{bank_account, link::url_encode};
use crate::config::services::WithdrawalMail;
use crate::models::{EmailTemplate, User, Wallet, WalletTransaction};

#[laravel::input]
#[validate(authenticated)]
pub struct WithdrawalAmount {
    amount: Value,
}

#[laravel::input]
#[validate(authenticated)]
pub struct WithdrawalStatus {
    #[validate(required, one_of("success", "rejected"))]
    status: String,
    #[serde(rename = "rejectReason")]
    #[validate(max_length(255))]
    reject_reason: Option<String>,
}

pub async fn store(user: Authenticated<User>, form: ValidRequest<WithdrawalAmount>) -> laravel::Result<Response> {
    let Some(amount) = withdrawal_amount(&form.amount) else {
        return Ok(error(
            StatusCode::UNPROCESSABLE_ENTITY,
            "The amount must be at least 10000.",
        ));
    };
    let failure = db::transaction(async |_| {
        let Some(mut wallet) = Wallet::query()
            .filter(Wallet::user_id.eq(user.id))
            .lock_for_update()
            .first()
            .await?
        else {
            return Ok(Some("Wallet is not exist!"));
        };
        if wallet.available_balance < amount {
            return Ok(Some("Insufficient balance!"));
        }
        let Some(bank) = bank_account::find(user.id).await? else {
            return Ok(Some("Bank account is not exist!"));
        };

        let mut random = [0u8; 3];
        SystemRandom::new().fill(&mut random).map_err(|_| laravel::abort(500))?;
        let [a, b, c] = random;
        let reference = format!("WD{a:02X}{b:02X}{c:02X}");
        let description = format!("cashback SAFFI {reference}");
        let qr = format!(
            "https://img.vietqr.io/image/{}-{}-compact.png?amount={amount}&addInfo={}&accountName={}",
            url_encode(&bank.bank_id),
            url_encode(&bank.account_no),
            url_encode(&description),
            url_encode(&bank.account_name),
        );

        let available_balance = wallet.available_balance - amount;
        let pending_balance = wallet
            .pending_balance
            .checked_add(amount)
            .ok_or_else(|| laravel::abort(500))?;
        update!(wallet {
            available_balance,
            pending_balance
        })
        .await?;
        create!(WalletTransaction {
            wallet_id: wallet.id,
            r#type: "withdrawal",
            status: "pending",
            amount: -amount,
            reference_id: Some(reference),
            description: Some(description),
            qr_code_url: Some(qr),
        })
        .await?;
        Ok(None)
    })
    .await?;

    if let Some(message) = failure {
        return Ok(error(StatusCode::UNPROCESSABLE_ENTITY, message));
    }
    if let Err(error) = notify_admin(&user).await {
        laravel::report(error);
    }
    Ok(success())
}

pub async fn update_status(
    admin: Authenticated<User>,
    form: ValidRequest<WithdrawalStatus>,
) -> laravel::Result<Response> {
    if admin.role != "admin" {
        return Ok(error(
            StatusCode::FORBIDDEN,
            "You do not have permission to access this resource.",
        ));
    }
    let id = form
        .request()
        .route("wallet_trans_id")
        .and_then(|value| value.parse::<i64>().ok());
    let Some(id) = id else {
        return Ok(error(StatusCode::UNPROCESSABLE_ENTITY, "Transaction not found!"));
    };

    let result = db::transaction(async |_| {
        let Some(mut transaction) = WalletTransaction::query()
            .filter(WalletTransaction::id.eq(id) & WalletTransaction::r#type.eq("withdrawal"))
            .lock_for_update()
            .first()
            .await?
        else {
            return Ok(Some("Transaction not found!"));
        };
        if transaction.status == form.status {
            return Ok(None);
        }
        if transaction.status != "pending" {
            return Ok(Some("Transaction has already been processed!"));
        }

        let mut wallet = Wallet::query()
            .filter(Wallet::id.eq(transaction.wallet_id))
            .lock_for_update()
            .first()
            .await?
            .ok_or_else(|| laravel::abort(500))?;
        let amount = transaction
            .amount
            .checked_neg()
            .filter(|amount| *amount > 0)
            .ok_or_else(|| laravel::abort(500))?;
        if wallet.pending_balance < amount {
            return Ok(Some("Insufficient pending balance!"));
        }
        let pending_balance = wallet.pending_balance - amount;
        let reject_reason = if form.status == "rejected" {
            let available_balance = wallet
                .available_balance
                .checked_add(amount)
                .ok_or_else(|| laravel::abort(500))?;
            update!(wallet {
                available_balance,
                pending_balance
            })
            .await?;
            form.reject_reason.clone()
        } else {
            let total_paid = wallet
                .total_paid
                .checked_add(amount)
                .ok_or_else(|| laravel::abort(500))?;
            update!(wallet {
                total_paid,
                pending_balance
            })
            .await?;
            None
        };
        update!(transaction {
            status: form.status.clone(),
            reject_reason
        })
        .await?;
        Ok(None)
    })
    .await?;

    Ok(match result {
        Some(message) => error(StatusCode::UNPROCESSABLE_ENTITY, message),
        None => success(),
    })
}

fn withdrawal_amount(value: &Value) -> Option<i64> {
    if let Some(amount) = value.as_i64() {
        return (amount >= 10000).then_some(amount);
    }
    let amount = value.as_f64().or_else(|| value.as_str()?.trim().parse().ok())?;
    (amount >= 10000.0 && amount < i64::MAX as f64).then(|| amount as i64)
}

async fn notify_admin(user: &User) -> laravel::Result<()> {
    let config = laravel::config();
    let config = config.section::<WithdrawalMail>();
    let recipients: Vec<_> = config
        .recipients
        .as_deref()
        .unwrap_or_default()
        .split(',')
        .map(str::trim)
        .filter(|email| !email.is_empty())
        .collect();
    let (Some(sender), Some(key)) = (config.sender.as_deref(), config.api_key.as_deref()) else {
        return Ok(());
    };
    if recipients.is_empty() || key.is_empty() || sender.is_empty() {
        return Ok(());
    }
    let Some(template) = EmailTemplate::first_where(EmailTemplate::key.eq("new_withdrawal")).await? else {
        return Ok(());
    };
    if !template.is_active {
        return Ok(());
    }
    let name = user
        .name
        .replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
        .replace('\'', "&#39;");
    let html = template
        .body_html
        .replace("{{ $name }}", &name)
        .replace("{name}", &name)
        .replace("{$name}", &name);
    let subject = template
        .subject
        .replace("{name}", &user.name)
        .replace("{$name}", &user.name);
    let response = laravel::http::client::post("https://api.resend.com/emails")
        .header("Authorization", format!("Bearer {key}"))
        .json(&json!({"from": sender, "to": recipients, "subject": subject, "html": html}))
        .await?;
    if !response.successful() {
        return Err(laravel::abort_with(502, "Withdrawal notification failed."));
    }
    Ok(())
}

fn error(status: StatusCode, message: &str) -> Response {
    (status, Json(json!({"success": false, "message": message}))).into_response()
}

fn success() -> Response {
    Json(json!({"success": true, "data": null, "message": "The request has succeeded."})).into_response()
}

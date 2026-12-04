mod backup;
mod commission_push;
mod inspire;
mod maintenance;
mod seed_referral;
mod shopee_orders;

use laravel::schedule::{self, Schedule};

#[schedule::tasks]
fn schedule(schedule: &mut Schedule) {
    // The scheduler evaluates cron in UTC. Vietnam is UTC+7 all year.
    schedule
        .command("data:backup")
        .cron("*/30 * * * *")
        .without_overlapping();
    schedule
        .command("more-commission-push")
        .daily_at("13:30")
        .without_overlapping();
    schedule
        .command("collect-analytic")
        .cron("0 5,11,17,23 * * *")
        .without_overlapping();
    schedule
        .command("shopee:sync-order")
        .cron("0 2 * * *")
        .without_overlapping();
    schedule
        .command("shopee:sync-order")
        .cron("30 5 * * *")
        .without_overlapping();
    schedule
        .command("lazada:sync-order")
        .daily_at("02:15")
        .without_overlapping();
    for time in ["02:01", "08:01", "13:01"] {
        schedule
            .command("shopee:sync-order-old")
            .daily_at(time)
            .without_overlapping();
    }
    for time in ["02:01", "08:01", "13:01"] {
        schedule
            .command("shopeefood:sync-order")
            .daily_at(time)
            .without_overlapping();
    }
    schedule
        .command("spoint:auto-early-bird")
        .daily_at("17:00")
        .without_overlapping();
}

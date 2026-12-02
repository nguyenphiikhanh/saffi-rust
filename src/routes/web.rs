use laravel::prelude::*;

use crate::http::handlers::{public_pages, welcome};

pub fn routes(route: &mut Router) {
    route.get("/", welcome::show);
    route.get("/huong-dan", public_pages::guide);
    route.get("/ho-tro", public_pages::support);

    route.fallback(async || laravel::abort(404));
}

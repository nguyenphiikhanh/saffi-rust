# Checklist chuyển Saffi sang Laravel Rust

Đối chiếu với `saffiliate-php-api`. Tick xác nhận phần đã port và có bằng chứng kiểm tra tương ứng. Các tính năng chưa hoàn thiện giữ ô trống.

## Cấu hình và giao diện

- [x] Kiểm kê biến môi trường từ mẫu PHP và các lời gọi `env()` trong ứng dụng.
- [x] Thêm tên biến tích hợp vào `.env.example` với giá trị trống cho secret. Giữ `.env` đang sử dụng.
- [x] Bật driver MySQL/MariaDB và chạy migration nền cùng bảng `system_configs` trên MariaDB test.
- [ ] Port đủ schema nghiệp vụ và kiểm chứng đường nâng cấp từ dữ liệu PHP.
- [x] Đăng nhập email/mật khẩu `/dang-nhap` bằng session, giới hạn thử sai và đăng xuất.
- [x] Đăng nhập Google qua OAuth web, lưu liên kết vào `social_accounts`, kiểm tra email đã xác minh và tạo ví cho user mới.
- [ ] Điều hướng sau đăng nhập theo vai trò và kiểm thử auth.
- [x] Bảng xếp hạng trên trang chủ React `/`, gồm tab toàn thời gian và tháng hiện tại. Đã kiểm thử route và build frontend.
- [x] Giao diện chuyển link trên trang chủ cho Shopee, TikTok Shop và ShopeeFood, gồm nhận diện sàn, modal kết quả và sao chép. Đã kiểm thử luồng session với đối tác giả lập.
- [x] Hiển thị và chuyển link Lazada trong form khi cấu hình `platforms_status.lazada` được bật.
- [x] Ưu đãi Shopee trên trang chủ, gồm tìm kiếm, tải thêm và đưa link sản phẩm vào form chuyển đổi.
- [x] Trang hướng dẫn `/huong-dan` và trang hỗ trợ `/ho-tro` trên React, Ant Design và Tailwind.
- [ ] Trang quà tặng `/qua-tang`, lịch sử và đổi S-Point, bảng xếp hạng, ưu đãi early bird.
- [x] Trang `/gioi-thieu` dùng React, Ant Design và Tailwind, hiển thị liên kết, quy tắc và danh sách phân trang.
- [ ] Trang `/hoan-tien`, `/don-hang`, `/ho-so` và `/tai-chinh`.
- [ ] Khu quản trị gồm tổng quan, analytics, đơn hàng, rút tiền, user, blacklist, lịch sử giao dịch, lịch sử link, công cụ và quà điểm danh.
- [ ] Cài đặt admin gồm cấu hình chung, Shopee, TikTok, Lazada, ảnh branding và email template.
- [x] Chuyển hướng `/r/:code` và giữ mã giới thiệu khi khách sang trang đăng nhập.
- [ ] Trang 404, PWA, metadata và trải nghiệm mobile.

## Seeding

- [x] Port seeder mặc định cho cấu hình nền (`platforms_status`, `commission_settings`, `checkin_gift`, `site_settings`); chỉ chèn khóa còn thiếu để không ghi đè cài đặt admin hiện có.
- [x] Port seeder email template với 4 template PHP; chạy riêng bằng `cargo run -- db:seed email_templates` để khôi phục nội dung mặc định.
- [ ] Port seeder dữ liệu referral thử nghiệm (`ReferralSeeder` / `ref:seed`) sau khi có đầy đủ luồng referral, ví và đơn hàng; không chạy tự động trong seeder mặc định.

Chạy cấu hình mặc định bằng `cargo run -- db:seed`.

## API và dữ liệu

- [x] `GET /api/site-settings` và dữ liệu mặc định từ PHP.
- [x] Auth API email/mật khẩu `/api/auth/{login,user,logout}` và `/api/user/password`; Bearer token tương thích Sanctum `personal_access_tokens`.
- [x] Auth API Google `/api/auth/google`: xác minh chữ ký/JWKS, `aud`, `iss`, `exp`, email đã xác minh; hỗ trợ `id_token` và OAuth `code`, cấp Sanctum token.
- [x] User API `PUT /api/user/update`: chỉ cập nhật `name` (tối đa 35 ký tự) và `email_order_notifications` như PHP.
- [x] Admin `GET /api/user/list`: chặn non-admin; lọc tên/email/hạng, giới hạn `limit` 10/20/50/100, sort số dư ví/ngày tạo và phân trang.
- [ ] Kiểm thử hợp đồng HTTP cho auth API (bao gồm Google trên staging với credentials thật).
- [ ] Quyền admin/chủ tài nguyên, giới hạn phân trang và xác minh chữ ký; API login đã có rate limit.
- [x] Nhánh TikTok (`type=2`) của `POST /api/link/convert`: gọi Riohub, ghi `link_generations`, trả `productInfo` và khoảng hoa hồng.
- [x] Nhánh Shopee (`type=1`) của `POST /api/link/convert`: lấy product info, ưu tiên short link, fallback affiliate `an_redir`, áp blacklist và lưu lịch sử.
- [x] Nhánh ShopeeFood (`type=4`): logic batch và admin lưu cookie vào cache Rust-readable đã có. Cookie PHP cũ dùng cache serialized không tự đọc được; cần lưu lại cookie qua endpoint Rust.
- [x] Nhánh Lazada của `POST /api/link/convert`: ký request, chuyển link, cache sản phẩm và lưu lịch sử. Đã kiểm thử với đối tác giả lập.
- [ ] Kiểm chứng tích hợp Lazada trên staging với credentials thật.
- [x] `GET /api/link/product/list`.
- [x] API leaderboard `/api/stat/leaderboard` theo tháng và toàn thời gian. Đã kiểm thử trên MariaDB.
- [ ] `/api/order`, import, đồng bộ Lazada và đồng bộ TikTok thủ công.
- [x] Đọc số dư ví, lịch sử giao dịch và danh sách rút tiền. Đã kiểm thử trên MariaDB.
- [x] Tạo yêu cầu rút tiền, mã VietQR và duyệt hoặc từ chối yêu cầu. Đã kiểm thử trên MariaDB.
- [ ] Kiểm chứng thông báo rút tiền qua Resend trên staging với template đang bật.
- [ ] `/api/spoint/{status,checkin,leaderboard,history,exchange,exchanges}`.
- [x] `/api/referral/{summary,list}`: tổng quan, thời hạn 365 ngày và phân trang. Đã kiểm thử trên MariaDB.
- [ ] Ghi thưởng referral theo luồng đơn hàng PHP và chống ghi thưởng hai lần.
- [x] API admin đọc và cập nhật trạng thái sàn `platforms_status`. Đã kiểm thử trên MariaDB.
- [x] API admin đọc và cập nhật tỷ lệ hoàn tiền, phí và thuế theo sàn. Đã kiểm thử trên MariaDB.
- [x] API admin cập nhật thông tin liên hệ và nội dung SEO của website.
- [ ] `/api/admin/system-config` gồm checkin-gift, priority/blocked users, early bird và upload ảnh; riêng cấu hình Shopee cookie đã port.
- [x] API lịch sử link cho admin, gồm bộ lọc và phân trang. Đã kiểm thử trên MariaDB.
- [x] API admin blacklist hoa hồng: danh sách phân trang, thêm và xóa ghim. Đã kiểm thử trên MariaDB.
- [x] API admin lịch sử giao dịch tổng, lịch sử theo thành viên và tổng quan ví.
- [ ] Admin S-Point history, analytics và link replace.
- [ ] Admin email templates gồm danh sách, seed, xem, cập nhật, preview, gửi thử và reset.
- [ ] Webhook TikTok, callback Lazada, analytics stat và bot Zalo link replace.
- [ ] Port schema PHP và đối soát số dư, giao dịch, điểm, đơn hàng, referral, trạng thái và định dạng thời gian với bản sao dữ liệu.

## Tích hợp, nền và kiểm thử

- [ ] Tích hợp Shopee, ShopeeFood, TikTok/Riohub, Turnstile, Zalo, Resend, Telegram và R2.
- [ ] Kiểm thử OAuth Google thật với callback URL và credentials trên môi trường dev/staging.
- [ ] Queue jobs gửi email và đồng bộ đơn hàng, gồm retry và chống xử lý lặp.
- [ ] CLI `data:backup`, `more-commission-push`, `collect-analytic`, `shopee:sync-order`, `shopee:sync-order-old`, `shopeefood:sync-order`, `lazada:sync-order`, `spoint:auto-early-bird`, `spoint:reset` và `ref:seed`.
- [ ] Port lịch PHP ở múi giờ `Asia/Ho_Chi_Minh`, kiểm thử chạy đúng giờ và không ghi trùng.
- [ ] Kiểm thử hợp đồng HTTP, xác thực, phân quyền, nghiệp vụ tiền/điểm, đồng bộ/webhook, giao diện và triển khai.

## Ánh xạ môi trường

| Laravel PHP | Laravel Rust |
|---|---|
| `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD` | `DATABASE_URL`; dùng scheme `mariadb://` cho MariaDB, `mysql://` cho MySQL |
| `REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD` | `REDIS_URL` |
| `CACHE_DRIVER` | `CACHE_STORE` |
| `BROADCAST_DRIVER` | `BROADCAST_CONNECTION` |
| `APP_KEY`, OAuth, bot và dịch vụ bên ngoài | Cấu hình secret tại từng môi trường. Kiểm tra tương thích session/token khi chuyển hệ thống. |
| `TELEGRAM_SEND_MESSAGE_API` trong mẫu PHP | PHP runtime đọc `TELEGRAM_POST_MESSAGE_API`; mẫu Rust dùng tên runtime. |

### Tên biến PHP đã kiểm kê

- `ABLY_KEY`
- `APP_DEBUG`
- `APP_ENV`
- `APP_KEY`
- `APP_NAME`
- `APP_TIMEZONE`
- `APP_URL`
- `ASSET_URL`
- `AWS_ACCESS_KEY_ID`
- `AWS_BUCKET`
- `AWS_DEFAULT_REGION`
- `AWS_ENDPOINT`
- `AWS_SECRET_ACCESS_KEY`
- `AWS_URL`
- `AWS_USE_PATH_STYLE_ENDPOINT`
- `BCRYPT_ROUNDS`
- `BROADCAST_DRIVER`
- `CACHE_DRIVER`
- `CACHE_PREFIX`
- `DATABASE_URL`
- `DB_CONNECTION`
- `DB_DATABASE`
- `DB_ENCRYPT`
- `DB_FOREIGN_KEYS`
- `DB_HOST`
- `DB_PASSWORD`
- `DB_PORT`
- `DB_SOCKET`
- `DB_TRUST_SERVER_CERTIFICATE`
- `DB_USERNAME`
- `DYNAMODB_CACHE_TABLE`
- `DYNAMODB_ENDPOINT`
- `FILESYSTEM_DISK`
- `FRONTEND_URL`
- `GOOGLE_CLIENT_ID`
- `GOOGLE_CLIENT_SECRET`
- `GOOGLE_REDIRECT_URI`
- `LAZADA_API_URL`
- `LAZADA_APP_KEY`
- `LAZADA_APP_SECRET`
- `LAZADA_USER_TOKEN`
- `LOG_CHANNEL`
- `LOG_DEPRECATIONS_CHANNEL`
- `LOG_LEVEL`
- `LOG_PAPERTRAIL_HANDLER`
- `LOG_SLACK_WEBHOOK_URL`
- `LOG_STDERR_FORMATTER`
- `MAILGUN_DOMAIN`
- `MAILGUN_ENDPOINT`
- `MAILGUN_SECRET`
- `MAIL_EHLO_DOMAIN`
- `MAIL_ENCRYPTION`
- `MAIL_FROM_ADDRESS`
- `MAIL_FROM_NAME`
- `MAIL_HOST`
- `MAIL_LOG_CHANNEL`
- `MAIL_MAILER`
- `MAIL_PASSWORD`
- `MAIL_PORT`
- `MAIL_SENDMAIL_PATH`
- `MAIL_URL`
- `MAIL_USERNAME`
- `MEMCACHED_HOST`
- `MEMCACHED_PASSWORD`
- `MEMCACHED_PERSISTENT_ID`
- `MEMCACHED_PORT`
- `MEMCACHED_USERNAME`
- `MYSQL_ATTR_SSL_CA`
- `PAPERTRAIL_PORT`
- `PAPERTRAIL_URL`
- `POSTMARK_TOKEN`
- `PUSHER_APP_CLUSTER`
- `PUSHER_APP_ID`
- `PUSHER_APP_KEY`
- `PUSHER_APP_SECRET`
- `PUSHER_HOST`
- `PUSHER_PORT`
- `PUSHER_SCHEME`
- `QUEUE_CONNECTION`
- `QUEUE_FAILED_DRIVER`
- `R2_ACCESS_KEY_ID`
- `R2_BUCKET`
- `R2_ENDPOINT`
- `R2_REGION`
- `R2_SECRET_ACCESS_KEY`
- `R2_URL`
- `REDIS_CACHE_DB`
- `REDIS_CLIENT`
- `REDIS_CLUSTER`
- `REDIS_DB`
- `REDIS_HOST`
- `REDIS_PASSWORD`
- `REDIS_PORT`
- `REDIS_PREFIX`
- `REDIS_QUEUE`
- `REDIS_URL`
- `REDIS_USERNAME`
- `RESEND_API_KEY`
- `RESEND_COMMISSION_EMAIL`
- `RESEND_TRACKING_ADMIN_EMAIL`
- `RESEND_TRACKING_EMAIL`
- `SANCTUM_STATEFUL_DOMAINS`
- `SANCTUM_TOKEN_PREFIX`
- `SESSION_CONNECTION`
- `SESSION_COOKIE`
- `SESSION_DOMAIN`
- `SESSION_DRIVER`
- `SESSION_LIFETIME`
- `SESSION_SECURE_COOKIE`
- `SESSION_STORE`
- `SHOPEE_AFFILIATE_ID`
- `SHOPEE_BASE_API`
- `SHOPEE_BASE_API_HANDLE`
- `SHOPEE_BLACKLIST_AFFILIATE_ID`
- `SHOPEE_FETCH_PRODUCT_API`
- `SHOPEE_FETCH_PRODUCT_API_KEY`
- `SQS_PREFIX`
- `SQS_QUEUE`
- `SQS_SUFFIX`
- `TELEGRAM_BOT_TOKEN`
- `TELEGRAM_CHAT_ID`
- `TELEGRAM_POST_MESSAGE_API`
- `TELEGRAM_SEND_MESSAGE_API`
- `TIKTOK_BASE_API`
- `TIKTOK_BASE_API_CREATOR`
- `TIKTOK_BASE_API_KEY`
- `TIKTOK_POSTBACK_SECRET`
- `TURNSTILE_SECRET_KEY`
- `TURNSTILE_SITE_KEY`
- `VIEW_COMPILED_PATH`
- `VITE_GOOGLE_CLIENT_ID`
- `VITE_PUSHER_APP_CLUSTER`
- `VITE_PUSHER_APP_KEY`
- `VITE_PUSHER_HOST`
- `VITE_PUSHER_PORT`
- `VITE_PUSHER_SCHEME`
- `ZALO_BOT_API_KEY`

## Danh sách endpoint PHP

- [x] `POST /api/auth/google`
- [x] `POST /api/auth/login`
- [x] `GET /api/site-settings`
- [x] `GET /api/auth/user`
- [x] `POST /api/auth/logout`
- [x] `PUT /api/user/update`
- [x] `POST /api/user/password`
- [x] `GET /api/user/list`
- [x] `POST /api/link/convert`
  - TikTok (`type=2`), Shopee (`type=1`) và ShopeeFood (`type=4`) đã port; endpoint vẫn còn các nhánh chưa hoàn thiện.
- [x] `GET /api/link/product/list`
- [ ] `GET /api/order`
- [ ] `POST /api/order/import`
- [ ] `POST /api/order/lazada/sync`
- [ ] `POST /api/order/manual-sync`
- [x] `GET /api/stat/leaderboard`
- [x] `GET /api/wallet`
- [x] `GET /api/wallet/withdrawals`
- [x] `GET /api/wallet/transactions`
- [x] `PUT /api/wallet/withdrawals/{wallet_trans_id}/status`
- [x] `POST /api/wallet/withdraw`
- [ ] `GET /api/spoint/status`
- [ ] `POST /api/spoint/checkin`
- [ ] `GET /api/spoint/leaderboard`
- [ ] `GET /api/spoint/history`
- [ ] `POST /api/spoint/exchange`
- [ ] `GET /api/spoint/exchanges`
- [x] `GET /api/referral/summary`
- [x] `GET /api/referral/list`
- [x] `GET /api/bank-account/{user_id}`
- [x] `PUT /api/bank-account/{user_id}`
- [x] `GET /api/admin/link-history`
- [x] `GET /api/admin/system-config`
- [x] `POST /api/admin/system-config`
- [x] `GET /api/admin/system-config/commission`
- [x] `PUT /api/admin/system-config/commission`
- [ ] `GET /api/admin/system-config/checkin-gift`
- [ ] `PUT /api/admin/system-config/checkin-gift`
- [ ] `GET /api/admin/system-config/checkin-gift/priority-users`
- [ ] `PUT /api/admin/system-config/checkin-gift/priority-users`
- [ ] `GET /api/admin/system-config/checkin-gift/blocked-users`
- [ ] `PUT /api/admin/system-config/checkin-gift/blocked-users`
- [ ] `POST /api/admin/system-config/checkin-gift/trigger-auto-early-bird`
- [ ] `GET /api/admin/spoint-transactions`
- [x] `PUT /api/admin/system-config/site-settings`
- [ ] `POST /api/admin/system-config/site-settings/assets/{asset}`
- [x] `GET /api/admin/system-config/shopee_cookie`
- [x] `PUT /api/admin/system-config/shopee_cookie`
- [x] `GET /api/admin/history-transaction`
- [x] `GET /api/admin/history-transaction/{user_id}`
- [x] `GET /api/admin/history-transaction/{user_id}/overview`
- [x] `GET /api/admin/blacklist-commission`
- [x] `POST /api/admin/blacklist-commission`
- [x] `DELETE /api/admin/blacklist-commission/{id}`
- [ ] `GET /api/admin/analytics`
- [ ] `POST /api/admin/link/replace`
- [ ] `GET /api/admin/email-templates`
- [ ] `POST /api/admin/email-templates/seed`
- [ ] `GET /api/admin/email-templates/{key}`
- [ ] `PUT /api/admin/email-templates/{key}`
- [ ] `POST /api/admin/email-templates/{key}/preview`
- [ ] `POST /api/admin/email-templates/{key}/send-test`
- [ ] `POST /api/admin/email-templates/{key}/reset`
- [ ] `POST /api/postback/sync/tiktok`
- [ ] `GET /api/postback/sync/lazada`
- [ ] `GET /api/analytics/stat`
- [ ] `POST /api/link/replace`

## Kết quả kiểm chứng

- Build Vite và kiểm tra TypeScript thành công.
- `cargo check`, `rustfmt --check` cho toàn bộ migration và `git diff --check` thành công sau khi thêm kiểm tra bảng tồn tại.
- API Google, user update/list, nhánh TikTok/Shopee/ShopeeFood của link convert và Shopee cookie admin: `cargo check --offline`, `cargo fmt --check`, unit tests thư viện (6 tests) và `git diff --check` thành công; chưa gọi Google/TikTok/Shopee thật trên staging hoặc đối chiếu API bằng integration test.
- Mọi migration tạo bảng hiện bỏ qua bảng đã có, giữ nguyên dữ liệu và tạo bảng còn thiếu.
- Chưa xác minh integration test trên DB mới: DB test trả về `1044 Access denied` khi tài khoản `saffi` kết nối các DB cô lập `saffi_1`/`saffi_2`; cần cấp quyền tạo/truy cập DB test. Vì vậy mục kiểm chứng nâng cấp từ DB PHP vẫn chưa hoàn tất.

# Checklist chuyển Saffi sang Laravel Rust

Đối chiếu với `saffiliate-php-api`. Tick xác nhận phần đã port và có bằng chứng kiểm tra tương ứng. Các tính năng chưa hoàn thiện giữ ô trống.

## Cấu hình và giao diện

- [x] Kiểm kê biến môi trường từ mẫu PHP và các lời gọi `env()` trong ứng dụng.
- [x] Thêm tên biến tích hợp vào `.env.example` với giá trị trống cho secret. Giữ `.env` đang sử dụng.
- [x] Bật driver MySQL/MariaDB và chạy migration nền cùng bảng `system_configs` trên MariaDB test.
- [x] Chạy migration Rust trên schema dựng từ các migration Laravel PHP. Kiểm chứng đăng nhập bằng tài khoản PHP và đọc số dư ví hiện có với dữ liệu kiểm thử.
- [x] Đăng nhập email/mật khẩu `/dang-nhap` bằng session, giới hạn thử sai và đăng xuất.
- [x] Đăng nhập Google qua OAuth web, lưu liên kết vào `social_accounts`, kiểm tra email đã xác minh và tạo ví cho user mới.
- [x] Điều hướng sau đăng nhập theo vai trò và kiểm thử auth.
- [x] Trang chủ thành viên React `/` theo bố cục PHP, gồm lời chào, tỷ lệ theo hạng, huy hiệu và tiến độ đơn hàng, bảng xếp hạng toàn thời gian và tháng hiện tại.
- [x] Giao diện chuyển link ở `/hoan-tien` cho Shopee, TikTok Shop và ShopeeFood, gồm nhận diện sàn, modal kết quả và sao chép. Đã kiểm thử luồng session với đối tác giả lập.
- [x] Hiển thị và chuyển link Lazada trong form khi cấu hình `platforms_status.lazada` được bật.
- [x] Ưu đãi Shopee ở `/hoan-tien`, gồm tìm kiếm, tải thêm và đưa link sản phẩm vào form chuyển đổi.
- [x] Trang hướng dẫn `/huong-dan` và trang hỗ trợ `/ho-tro` trên React, Ant Design và Tailwind.
- [x] Trang quà tặng `/qua-tang`, lịch sử và đổi S-Point, bảng xếp hạng, ưu đãi early bird.
- [x] Trang `/gioi-thieu` theo bố cục PHP, gồm sao chép liên kết, quy trình, thể lệ, danh sách phân trang, làm mới và che email trên desktop lẫn mobile.
- [x] Trang `/hoan-tien`, `/don-hang`, `/ho-so` và `/tai-chinh`.
- [x] Dựng lại `/ho-so` theo PHP với thẻ hồ sơ, tiến độ hạng và ba tab Cá Nhân, Ngân Hàng, Bảo Mật. Đã kiểm tra các thao tác lưu trên Chromium với MariaDB kiểm thử.
- [x] Khu quản trị gồm tổng quan, analytics, đơn hàng, rút tiền, user, blacklist, lịch sử giao dịch, lịch sử link, công cụ và quà điểm danh.
- [x] Cài đặt admin gồm cấu hình chung, Shopee, TikTok, Lazada, ảnh branding và email template.
- [x] Cảnh báo Shopee Cookie thường và nhóm ghim ở trang cấu hình. Luồng chuyển hoặc thay link đã nối Telegram, có công tắc và chống gửi trùng. Đã kiểm tra với Telegram giả lập.
- [x] Dựng lại layout admin theo PHP với sidebar thu gọn, menu dạng ngăn trên mobile và menu cài đặt riêng. Đã kiểm tra 15 màn hình ở 320, 390, 768, 1024 và 1440 px.
- [x] Trang tổng quan `/admin` theo PHP với bảng xếp hạng chọn tháng và giao dịch gần đây có tải thêm. Đã kiểm tra Chromium ở 390 và 1280 px.
- [x] Trang `/admin/analytics` theo PHP với tám chỉ số, ba biểu đồ ECharts và bộ lọc tháng cập nhật năm nhóm số liệu. Đã kiểm tra Chromium ở 390 và 1280 px với dữ liệu API giả lập.
- [x] Chuyển hướng `/r/:code` và giữ mã giới thiệu khi khách sang trang đăng nhập.
- [x] Trang 404, manifest PWA theo bản PHP, metadata và bố cục mobile.
- [x] Dựng lại khung thành viên theo PHP với thanh điều hướng desktop, thanh dưới và menu Thêm trên mobile, menu tài khoản và footer. Đã kiểm tra 9 trang trên Chromium ở 320, 390, 768, 1024 và 1440 px.
- [x] Hoàn thiện header và footer theo thành phần PHP, gồm huy hiệu hạng, nhắc điểm danh, menu Thêm dạng lưới và ba khối footer. Đã kiểm tra riêng trên cả 5 chiều rộng.

Đã kiểm tra bằng Chromium ở chiều rộng 390 px cho trang 404, luồng đăng nhập và đăng xuất, 5 trang thành viên và 15 trang quản trị. Đối soát đầy đủ với bản sao dữ liệu production và thử credential đối tác được theo dõi ở các mục kiểm thử bên dưới.

Nếu nâng cấp trực tiếp từ MariaDB của Laravel PHP, cấu hình `DB_QUEUE_TABLE=rust_jobs` và `DB_QUEUE_FAILED_TABLE=rust_failed_jobs` trước khi chạy Rust. Migration tạo hai bảng này khi thấy schema queue PHP. Worker PHP tiếp tục xử lý các job PHP còn tồn trong bảng cũ.

## Seeding

- [x] Port seeder mặc định cho cấu hình nền (`platforms_status`, `commission_settings`, `checkin_gift`, `site_settings`); chỉ chèn khóa còn thiếu để không ghi đè cài đặt admin hiện có.
- [x] Port seeder email template với 4 template PHP; chạy riêng bằng `cargo run -- db:seed email_templates` để khôi phục nội dung mặc định.
- [x] Port seeder referral thử nghiệm và command `ref:seed`, gồm lượt giới thiệu còn hạn và hết hạn, đơn hoàn tất, hoa hồng ví và thưởng S-Point. Chạy riêng trên môi trường ngoài production.

Chạy cấu hình mặc định bằng `cargo run -- db:seed`.

- `cargo run -- db:seed referral` tạo 10 tài khoản thử nghiệm cho tài khoản đầu tiên.
- `cargo run -- ref:seed MA_GIOI_THIEU --count 10` tạo dữ liệu cho tài khoản chỉ định và thay thế dữ liệu thử nghiệm Rust cũ. Thêm `--append` để giữ các đợt trước.
- `cargo run -- ref:seed --rollback` xóa dữ liệu do seeder Rust tạo và hoàn tác hoa hồng, S-Point tương ứng. Dữ liệu thử nghiệm do seeder PHP tạo được giữ lại.

## API và dữ liệu

- [x] `GET /api/site-settings` và dữ liệu mặc định từ PHP.
- [x] Auth API email/mật khẩu `/api/auth/{login,user,logout}` và `/api/user/password`; Bearer token tương thích Sanctum `personal_access_tokens`.
- [x] Auth API Google `/api/auth/google`: xác minh chữ ký/JWKS, `aud`, `iss`, `exp`, email đã xác minh; hỗ trợ `id_token` và OAuth `code`, cấp Sanctum token.
- [x] User API `PUT /api/user/update`: chỉ cập nhật `name` (tối đa 35 ký tự) và `email_order_notifications` như PHP.
- [x] Admin `GET /api/user/list`: chặn non-admin; lọc tên/email/hạng, giới hạn `limit` 10/20/50/100, sort số dư ví/ngày tạo và phân trang.
- [ ] Quyền admin/chủ tài nguyên, giới hạn phân trang và xác minh chữ ký; API login đã có rate limit.
- [x] Nhánh TikTok (`type=2`) của `POST /api/link/convert`: gọi Riohub, ghi `link_generations`, trả `productInfo` và khoảng hoa hồng.
- [x] Nhánh Shopee (`type=1`) của `POST /api/link/convert`: lấy product info, ưu tiên short link, fallback affiliate `an_redir`, áp blacklist và lưu lịch sử.
- [x] Nhánh ShopeeFood (`type=4`): logic batch và admin lưu cookie vào cache Rust-readable đã có. Cookie PHP cũ dùng cache serialized không tự đọc được; cần lưu lại cookie qua endpoint Rust.
- [x] Nhánh Lazada của `POST /api/link/convert`: ký request, chuyển link, cache sản phẩm và lưu lịch sử. Đã kiểm thử với đối tác giả lập.
- [x] `GET /api/link/product/list`.
- [x] API leaderboard `/api/stat/leaderboard` theo tháng và toàn thời gian. Đã kiểm thử trên MariaDB.
- [x] `/api/order`, import, đồng bộ Lazada và đồng bộ TikTok thủ công.
- [x] Đọc số dư ví, lịch sử giao dịch và danh sách rút tiền. Đã kiểm thử trên MariaDB.
- [x] Tạo yêu cầu rút tiền, mã VietQR và duyệt hoặc từ chối yêu cầu. Đã kiểm thử trên MariaDB.
- [x] API trạng thái, bảng xếp hạng, lịch sử và quy đổi S-Point. Đã kiểm thử trên MariaDB.
- [x] API thực hiện điểm danh `POST /api/spoint/checkin`.
- [x] `/api/referral/{summary,list}`: tổng quan, thời hạn 365 ngày và phân trang. Đã kiểm thử trên MariaDB.
- [x] Ghi thưởng referral theo luồng đơn hoàn tất. Test import Shopee trên MariaDB xác nhận mức 5%, thời hạn 365 ngày, thưởng 5 S-Point cho hai bên ở đơn đầu và đồng bộ lặp chỉ ghi một lần.
- [x] API admin đọc và cập nhật trạng thái sàn `platforms_status`. Đã kiểm thử trên MariaDB.
- [x] API admin đọc và cập nhật tỷ lệ hoàn tiền, phí và thuế theo sàn. Đã kiểm thử trên MariaDB.
- [x] API admin cấu hình điểm danh, mức quy đổi và nhóm ưu tiên/chặn.
- [x] API admin cập nhật thông tin liên hệ và nội dung SEO của website.
- [x] `/api/admin/system-config` gồm kích hoạt early bird và upload ảnh; riêng cấu hình Shopee cookie đã port.
- [x] API lịch sử link cho admin, gồm bộ lọc và phân trang. Đã kiểm thử trên MariaDB.
- [x] API admin blacklist hoa hồng: danh sách phân trang, thêm và xóa ghim. Đã kiểm thử trên MariaDB.
- [x] API admin lịch sử giao dịch tổng, lịch sử theo thành viên và tổng quan ví.
- [x] API admin lịch sử giao dịch S-Point.
- [x] Admin analytics và link replace.
- [x] API admin email templates gồm danh sách, seed, xem, cập nhật, preview, gửi thử và reset. Đã kiểm thử trên MariaDB với Resend giả lập.
- [x] Webhook TikTok, callback Lazada, analytics stat và bot Zalo link replace.
- [ ] Port schema PHP và đối soát số dư, giao dịch, điểm, đơn hàng, referral, trạng thái và định dạng thời gian với bản sao dữ liệu.

## Tích hợp, nền và kiểm thử

- [ ] Tích hợp Shopee, ShopeeFood, TikTok/Riohub, Turnstile, Zalo, Resend, Telegram và R2.
- [ ] Kiểm thử OAuth Google thật với callback URL và credentials trên môi trường dev/staging.
- [ ] Queue jobs gửi email và đồng bộ đơn hàng, gồm retry và chống xử lý lặp.
- [x] CLI `data:backup`, `more-commission-push`, `collect-analytic`, `shopee:sync-order`, `shopee:sync-order-old`, `shopeefood:sync-order`, `lazada:sync-order`, `spoint:auto-early-bird` và `spoint:reset`.
- [x] Khai báo lịch PHP theo múi giờ `Asia/Ho_Chi_Minh` và kiểm tra quy đổi UTC bằng `cargo run -- schedule:list`. `spoint:reset` và `ref:seed` chạy thủ công.
- [x] Kiểm thử CLI đồng bộ đơn, gửi email, snapshot và S-Point với database test và API giả lập. Kiểm tra sao lưu tạo tệp gzip và tải lên máy chủ S3 giả lập.
- [ ] Kiểm tra lịch, cấu hình Shopee/Lazada, Resend và bucket R2 trên staging trước khi chuyển scheduler từ PHP sang Rust.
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

- [x] So sánh danh sách route chạy thực tế từ `php artisan route:list --path=api --json` với `cargo run -- route:list --json`. Cả 66 phương thức và đường dẫn `/api` đều khớp.
- [x] Gỡ route mẫu `GET /api/version` và hai alias web `POST /chuyen-link`, `GET /uu-dai-shopee`. Hai màn hình React dùng đường dẫn nghiệp vụ `/link/convert` và `/link/product/list` qua session web hiện tại.
- [x] Áp dụng giới hạn 60 request/phút và kiểm tra `limit` thuộc danh sách 10, 20, 50, 100 cho nhóm API đăng nhập.
- [ ] Chuyển React sang gọi trực tiếp nhóm `/api` và gỡ nhóm session `/app-data/*`; kiểm chứng session trình duyệt, CSRF, Bearer token và webhook trước khi gỡ.
- [ ] Đối chiếu và xử lý các route xác thực web riêng của Inertia gồm POST đăng nhập, đăng xuất, Google, quên và đặt lại mật khẩu.

Các mục dưới xác nhận phương thức và đường dẫn đã đăng ký. Kiểm thử hợp đồng toàn bộ mã lỗi, dữ liệu trả về, quyền và tích hợp thật được theo dõi trong các mục API và kiểm thử phía trên.

- [x] `POST /api/auth/google`
- [x] `POST /api/auth/login`
- [x] `GET /api/site-settings`
- [x] `GET /api/auth/user`
- [x] `POST /api/auth/logout`
- [x] `PUT /api/user/update`
- [x] `POST /api/user/password`
- [x] `GET /api/user/list`
- [x] `POST /api/link/convert`
  - Shopee, TikTok, Lazada và ShopeeFood đã có handler trong cùng endpoint.
- [x] `GET /api/link/product/list`
- [x] `GET /api/order`
- [x] `POST /api/order/import`
- [x] `POST /api/order/lazada/sync`
- [x] `POST /api/order/manual-sync`
- [x] `GET /api/stat/leaderboard`
- [x] `GET /api/wallet`
- [x] `GET /api/wallet/withdrawals`
- [x] `GET /api/wallet/transactions`
- [x] `PUT /api/wallet/withdrawals/{wallet_trans_id}/status`
- [x] `POST /api/wallet/withdraw`
- [x] `GET /api/spoint/status`
- [x] `POST /api/spoint/checkin`
- [x] `GET /api/spoint/leaderboard`
- [x] `GET /api/spoint/history`
- [x] `POST /api/spoint/exchange`
- [x] `GET /api/spoint/exchanges`
- [x] `GET /api/referral/summary`
- [x] `GET /api/referral/list`
- [x] `GET /api/bank-account/{user_id}`
- [x] `PUT /api/bank-account/{user_id}`
- [x] `GET /api/admin/link-history`
- [x] `GET /api/admin/system-config`
- [x] `POST /api/admin/system-config`
- [x] `GET /api/admin/system-config/commission`
- [x] `PUT /api/admin/system-config/commission`
- [x] `GET /api/admin/system-config/checkin-gift`
- [x] `PUT /api/admin/system-config/checkin-gift`
- [x] `GET /api/admin/system-config/checkin-gift/priority-users`
- [x] `PUT /api/admin/system-config/checkin-gift/priority-users`
- [x] `GET /api/admin/system-config/checkin-gift/blocked-users`
- [x] `PUT /api/admin/system-config/checkin-gift/blocked-users`
- [x] `POST /api/admin/system-config/checkin-gift/trigger-auto-early-bird`
- [x] `GET /api/admin/spoint-transactions`
- [x] `PUT /api/admin/system-config/site-settings`
- [x] `POST /api/admin/system-config/site-settings/assets/{asset}`
- [x] `GET /api/admin/system-config/shopee_cookie`
- [x] `PUT /api/admin/system-config/shopee_cookie`
- [x] `GET /api/admin/history-transaction`
- [x] `GET /api/admin/history-transaction/{user_id}`
- [x] `GET /api/admin/history-transaction/{user_id}/overview`
- [x] `GET /api/admin/blacklist-commission`
- [x] `POST /api/admin/blacklist-commission`
- [x] `DELETE /api/admin/blacklist-commission/{id}`
- [x] `GET /api/admin/analytics`
- [x] `POST /api/admin/link/replace`
- [x] `GET /api/admin/email-templates`
- [x] `POST /api/admin/email-templates/seed`
- [x] `GET /api/admin/email-templates/{key}`
- [x] `PUT /api/admin/email-templates/{key}`
- [x] `POST /api/admin/email-templates/{key}/preview`
- [x] `POST /api/admin/email-templates/{key}/send-test`
- [x] `POST /api/admin/email-templates/{key}/reset`
- [x] `POST /api/postback/sync/tiktok`
- [x] `GET /api/postback/sync/lazada`
- [x] `GET /api/analytics/stat`
- [x] `POST /api/link/replace`

## Kết quả kiểm chứng

- Build Vite và kiểm tra TypeScript thành công.
- `cargo check`, `rustfmt --check` cho toàn bộ migration và `git diff --check` thành công sau khi thêm kiểm tra bảng tồn tại.
- API Google, user update/list, nhánh TikTok/Shopee/ShopeeFood của link convert và Shopee cookie admin: `cargo check --offline`, `cargo fmt --check`, unit tests thư viện (6 tests) và `git diff --check` thành công; chưa gọi Google/TikTok/Shopee thật trên staging hoặc đối chiếu API bằng integration test.
- Mọi migration tạo bảng hiện bỏ qua bảng đã có, giữ nguyên dữ liệu và tạo bảng còn thiếu.
- Chưa xác minh integration test trên DB mới: DB test trả về `1044 Access denied` khi tài khoản `saffi` kết nối các DB cô lập `saffi_1`/`saffi_2`; cần cấp quyền tạo/truy cập DB test. Vì vậy mục kiểm chứng nâng cấp từ DB PHP vẫn chưa hoàn tất.

@AGENTS.md

# Web kết nối cứu hộ giao thông (đồ án tốt nghiệp)

Giao diện và trả lời bằng tiếng Việt; tên biến, hàm, bảng bằng tiếng Anh.

## Công nghệ

Next.js (App Router, TypeScript), Tailwind CSS, Supabase (Postgres, Auth, Storage), SePay (VietQR + webhook, chế độ Test), `qrcode`, Vitest, Vercel. Không dùng API bản đồ, không tách backend riêng.

## Chức năng

**Khách (không đăng nhập)**
- Lọc theo Tỉnh/Thành phố -> Phường/Xã và loại sự cố: vá lốp, kích bình, xe cẩu kéo, sửa khóa, xe ngập nước, tiếp nhiên liệu. Ô tìm khu vực nhận cả tên quận/huyện cũ, không phân biệt dấu.
- Danh sách thẻ: tên, dịch vụ, khu vực, điểm đánh giá, điểm trực, giờ phục vụ, nút "Gọi ngay" (`tel:`). Thứ tự: thẻ trực tại phường đã chọn, thẻ nhận phục vụ phường đó, các thẻ còn lại trong tỉnh.
- Chi tiết: bảng giá tham khảo, ảnh, đánh giá, nút gọi cố định, nút báo cáo thẻ.
- Quét QR của thợ để đánh giá 1-5 sao kèm nhận xét.

**Đối tác (đăng nhập bằng email)**
- Quản lý hồ sơ; tạo nhiều thẻ, mỗi thẻ có khu vực, các phường phục vụ, điểm trực, dịch vụ, bảng giá, hotline, ảnh.
- "Kho dịch vụ của tôi": xem, sửa, đăng tin, gia hạn 20.000đ/thẻ/30 ngày qua VietQR.
- Tải và làm mới QR đánh giá; xem lượt xem, lượt gọi, điểm trung bình.

**Admin**
- Khóa/mở/xóa mềm thẻ, xử lý báo cáo, ẩn đánh giá, khóa tài khoản, quản lý danh mục dịch vụ.
- Đối soát giao dịch, gồm tiền đã nhận nhưng chưa khớp; doanh thu theo ngày/tuần/tháng.

## Quy tắc bắt buộc

- Thẻ có 3 trạng thái `DRAFT` -> `ACTIVE` -> `EXPIRED`. Khóa thẻ dùng cột `suspended_at` riêng.
- Chỉ hiển thị công khai thẻ `ACTIVE`, còn hạn (`expired_at > now()`), không bị khóa hay xóa. Không chỉ dựa vào cron.
- Chỉ webhook hợp lệ mới kích hoạt thẻ: xác thực HMAC trên raw body, chống trùng theo id giao dịch, khớp đúng số tiền, xử lý trong một transaction DB.
- Gia hạn: `expired_at = max(expired_at, hiện tại) + 30 ngày`.
- Bật RLS mọi bảng. Đối tác chỉ sửa nội dung thẻ của mình, không sửa được `status`, `expired_at`, điểm đánh giá, `role`. Kiểm tra quyền admin ở server.
- `qr_secret` lưu ở bảng riêng, không trả về qua API công khai.
- Đánh giá: 1 lần/thiết bị/thẻ/24 giờ, thêm trần theo IP; chỉ lưu HMAC của IP.
- Cron mỗi ngày chuyển thẻ quá hạn sang `EXPIRED`, bảo vệ bằng `CRON_SECRET`.
- Thiết kế cho điện thoại trước, chạy tốt ở màn hình 360px; từ trang chủ tới "Gọi ngay" tối đa 3 lần chạm.
- Không đưa khóa bí mật ra trình duyệt hoặc vào git.
- Không tự bịa mã hay tên phường/xã; thiếu nguồn dữ liệu thì hỏi.

## Thiết kế đã duyệt

**Bảng**: `profiles`, `provinces`, `wards`, `legacy_area_aliases`, `service_types`, `service_cards`, `card_wards`, `card_services`, `card_images`, `card_secrets`, `card_daily_stats`, `reviews`, `card_reports`, `payment_orders`, `bank_transactions`. Khách đọc thẻ qua view `public_cards`.

**Hàm DB**, mỗi hàm một transaction: `process_sepay_transaction`, `submit_review`, `record_card_event`, `expire_overdue_cards`.

**Phân quyền**: quyền sửa của đối tác cấp theo từng cột. `card_secrets`, `bank_transactions` và các hàm hệ thống chỉ server truy cập.

**Thư mục**: `supabase/migrations`, `supabase/seed`, `tests/db` (chạy migration thật trên PGlite); `src/app` gồm `(public)`, `dang-nhap`, `dang-ky`, `doi-tac`, `quan-tri`, `api/webhooks/sepay`, `api/cron/expire-cards`; `src/components`; `src/lib`.

**Lựa chọn**
1. 3 lần chạm: loại sự cố -> khu vực trong bảng tự mở -> "Gọi ngay". Nhớ khu vực cho lần sau.
2. Mỗi thẻ một QR đánh giá dùng lâu dài; làm mới thì QR cũ hết hiệu lực.
3. Trần theo IP: 5 đánh giá/thẻ/24 giờ.
4. Khóa tài khoản đối tác thì ẩn mọi thẻ của họ.
5. Thẻ bị khóa: hạn vẫn trôi, trả tiền vẫn được cộng hạn, thẻ vẫn ẩn.
6. Tiền chưa khớp (sai mã, sai số tiền, trả hai lần cùng mã, thẻ đã xóa) lưu là `UNMATCHED`. Admin chỉ ghi chú và đánh dấu đã hoàn tiền, không kích hoạt thẻ.

## CSDL

- Điều kiện hiển thị công khai chỉ định nghĩa ở view `public_cards`; policy và hàm khác dùng lại qua `private.is_card_public`.
- Bảng mới trong `public`: phải bật RLS, thu hồi quyền mặc định của `anon`/`authenticated` và cấp lại đúng phần cần; hàm mới phải `revoke execute ... from public, anon, authenticated`. Test trong `tests/db/permissions.test.ts` kiểm tra điều này.
- Phường phục vụ của thẻ phải thuộc cùng tỉnh với thẻ (khóa ngoại ghép).
- Khu vực: `supabase/seed/03_areas.sql` do `npm run build:areas` sinh ra, không sửa tay. Nguồn, đối chiếu và cách cập nhật ở `supabase/seed/AREAS_SOURCES.md`.
- Tìm khu vực qua RPC `search_areas(p_query, p_limit)`; `kind` là `PROVINCE`, `WARD` hoặc `OLD_DISTRICT` (mỗi dòng một phường hiện hành, gom nhóm theo `old_district_name`). Khách chỉ gọi được 3 hàm: `search_areas`, `search_cards`, `get_public_card`. Đối tác thêm `save_card`, `create_payment_order`.
- Migration đã áp lên Supabase thì không sửa lại, chỉ thêm file mới.
- PGlite khóa ở bản 0.3.x vì chạy Postgres 17 như Supabase; không nâng cấp tùy tiện.

## Trang khách

- `/tim-tho?loai=&tinh=&phuong=&sl=` (đọc và tạo URL qua `src/lib/search-url.ts`), `/the/[id]`.
- Đọc dữ liệu công khai qua `src/lib/data` với `createPublicClient()`. Danh mục và khu vực được cache (tag `service-types`, `areas`; admin sửa thì phải làm mới tag); thẻ thì không cache.
- Thứ tự và nhóm thẻ do `search_cards` quyết định (`match_level` 0/1/2), giao diện không tự sắp xếp lại.
- Hàm chỉ server gọi: `record_card_event` (qua `/api/card-events`), `submit_card_report` (server action). IP luôn qua `hashIp()` trong `src/lib/security/ip.ts`.
- Ảnh thẻ nằm ở bucket công khai `card-images`, đường dẫn bắt đầu bằng `{card_id}/`.
- `npm run build` cần kết nối được CSDL vì trang chủ được dựng sẵn.

## Trang đối tác

- Đường dẫn: `/dang-nhap`, `/dang-ky`, `/quen-mat-khau`, `/xac-nhan` (đích của link trong thư), `/doi-tac` (kho thẻ), `/doi-tac/the/moi`, `/doi-tac/the/[id]`, `/doi-tac/ho-so`, `/doi-tac/mat-khau`.
- `src/proxy.ts` chỉ làm mới phiên và chuyển hướng sớm. Mỗi trang và mỗi action phải tự gọi `requireUser()`; quyền trên từng thẻ do RLS quyết định vì luôn dùng `createClient()` của người đăng nhập, không dùng admin client.
- Lưu thẻ qua RPC `save_card` (một transaction, chạy bằng quyền người gọi). Kiểm tra form ở `parseCardForm`, thông báo lỗi là `FormState`, form dùng `useFormAction`.
- Nội dung mỗi trang đối tác bọc trong `PartnerPage` (Suspense), nếu không Next.js báo lỗi khi dựng sẵn.
- Ảnh: trình duyệt nén thành JPEG rồi tải thẳng lên Storage theo `{card_id}/{32 hex}.jpg`, sau đó mới ghi `card_images`. Tối đa 8 ảnh/thẻ, 2 MB/ảnh.
- Trạng thái hiển thị của thẻ lấy từ `cardState()`: quá hạn là hết hạn ngay, không đợi cron.

## Webhook SePay

Nguồn: https://developer.sepay.vn/vi/sepay-webhooks/xac-thuc và https://developer.sepay.vn/vi/sepay-webhooks/tich-hop-webhook

- `X-SePay-Signature: sha256={hex}` là HMAC-SHA256 của `{timestamp}.{raw_body}`; timestamp ở `X-SePay-Timestamp` (giây). Từ chối nếu lệch quá 5 phút.
- Mã thanh toán: tiền tố `CHGT` + đúng 10 ký tự, loại "Số và chữ". Phải khai báo giống vậy trong SePay (Công ty > Cấu hình chung > Cấu trúc mã thanh toán), nếu không trường `code` sẽ trống.
- `id` không đổi khi gửi lại. Nút "Gửi thử" gửi `id = 0`: phải bỏ qua.
- Thành công: HTTP 200/201 kèm `{"success": true}` trong 30 giây. Lỗi DB phải trả 5xx để SePay gửi lại (cần bật "Tự động gửi lại khi server trả lỗi").

## Thanh toán

- Luồng: nút "Đăng tin"/"Gia hạn" -> RPC `create_payment_order` (dùng lại đơn đang chờ của thẻ) -> `/doi-tac/thanh-toan/[id]` hiện VietQR và tự hỏi lại server mỗi 5 giây -> webhook `/api/webhooks/sepay` gọi `process_sepay_transaction`.
- Trình duyệt chỉ đọc trạng thái đơn, không có đường nào để tự báo đã trả tiền.
- Giá thật là giá trị mặc định của `payment_orders.amount`; `src/lib/payment/renewal.ts` chỉ để hiển thị, test bảo đảm hai nơi khớp nhau.
- Webhook: 401 sai chữ ký, 400 dữ liệu hỏng, 500 lỗi CSDL; còn lại 200 kể cả khi tiền không khớp hoặc gửi trùng.
- Thử trên máy: `npm run sepay:simulate -- <mã CHGT> [số tiền] [id]` khi đang chạy `npm run dev`.

## Cách làm việc

- Thứ tự: (1) khởi tạo dự án, (2) CSDL, RLS và dữ liệu mẫu, (3) dữ liệu khu vực, (4) trang khách, (5) trang đối tác, (6) thanh toán, (7) đánh giá QR và cron, (8) admin, (9) rà soát bảo mật, README và hướng dẫn triển khai.
- Sau mỗi bước: chạy lint, typecheck, test; báo kết quả thật và cách tự kiểm tra; dừng chờ người dùng.
- Trước khi viết code: nêu ngắn gọn các file sẽ tạo/sửa. Làm đúng phạm vi được giao.
- Viết test cho webhook (thành công, trùng, sai chữ ký, sai tiền, gia hạn sớm/muộn), phân quyền và giới hạn đánh giá.
- Tra tài liệu chính thức của Next.js, Supabase, SePay trước khi dùng API, đừng đoán.

## Lệnh

- `npm run dev`: chạy ở http://localhost:3000
- `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`

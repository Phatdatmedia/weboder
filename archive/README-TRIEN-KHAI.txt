PHATDATAGENCY HOME V4 — BACKEND HỎA TỐC

1. Supabase Dashboard > SQL Editor: chạy supabase/urgent-requests.sql.
2. Từ thư mục gốc project (chứa index.html và supabase/), chạy Supabase CLI đã đăng nhập và liên kết đúng project:
   supabase functions deploy submit-urgent-request --no-verify-jwt
3. Deploy các file frontend mới: index.html, home-v4.js, home-v4.css.
4. Kiểm tra gửi yêu cầu trên localhost và production. Xem bản ghi tại Supabase > Table Editor > urgent_requests.
5. Thêm rate limiting / CAPTCHA ở Edge hoặc gateway trước khi công khai để giảm spam.
6. Thêm thông báo quản trị nếu cần: hiện yêu cầu được LƯU vào Supabase, chưa tự gửi push/email cho admin.

Không cần đăng nhập. Edge Function sử dụng service role key ở phía server, không đưa vào trình duyệt.
Không thay đổi các bảng orders, PayOS, Account hay Builder hiện có.
Chưa triển khai lên Supabase của bạn: cần thực hiện bước 1-3 bằng quyền truy cập project.

SỬA FORM HỎA TỐC 15/11/2026
- SQL chỉ tạo bảng, không cập nhật Edge Function.
- Backend mới cho phép localhost/127.0.0.1/IPv6 loopback ở mọi cổng. Không mở file HTML bằng file://.
- Sau khi sửa backend, chạy từ thư mục gốc:
  supabase functions deploy submit-urgent-request --project-ref npsylbxggliczhtnzzgl
- config.toml đã đặt verify_jwt=false riêng cho endpoint này.
- Deploy lại frontend home-v4.js và index.html.
- Kiểm tra thông tin hợp lệ: tên >=2 ký tự, nội dung >=10 ký tự.

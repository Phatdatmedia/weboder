# Phatdatagency

`index.html` ở gốc là trang chủ. HTML, CSS và JavaScript của mỗi trang nằm trong thư mục theo URL, ví dụ `account/`, `admin/`, `ad/`, `showcase/` và `order_smm/`. Trang chủ dùng `home-v4.css` và `main.js`. `dat-dich-vu/index.html` là trang đặt dịch vụ. Đây là trang V4 độc lập, dùng CSS và JS cùng thư mục để xem dịch vụ, liên hệ tư vấn và tra cứu đơn đã đặt. `legacy-home.html` và `home/` chuyển tiếp các đường dẫn cũ.

`supabase/` chứa Edge Functions và SQL. `archive/` chứa các bản lưu. Chỉnh `index.html` ở gốc khi muốn sửa trang chủ đang chạy.

## Xem trước trong VS Code

Mở thư mục chứa README này, rồi mở `index.html` và bật Live Preview. Cấu hình workspace phục vụ từ thư mục gốc. Nếu server đang chạy theo cấu hình cũ, dùng **Live Preview: Stop Server** rồi mở lại. Các URL chính là `/`, `/account/`, `/admin/` và `/showcase/`.

## Chạy thử local

```powershell
python -m http.server 3000 --bind 127.0.0.1
```

Nếu VS Code đang dùng cổng 3000, dùng Live Preview đang chạy hoặc dừng nó trước khi chạy Python. Chỉ dùng máy chủ Python này trên máy local. Frontend vẫn trỏ tới Supabase đã cấu hình, nên thao tác gửi form, đăng nhập và quản trị có thể tác động lên dự án đó.

## Triển khai

`vercel.json` chạy `node tooling/build-site.cjs` để xuất website vào `dist/`. Thư mục này chỉ chứa file cần phục vụ qua HTTP. SQL, cấu hình Supabase, bản lưu và tài liệu demo nằm ngoài bản triển khai. Với hosting khác, chạy lệnh build rồi chọn `dist/` làm gốc website.

## Yêu cầu Hỏa tốc trong Admin

Form lưu yêu cầu vào `public.urgent_requests`. Admin đọc trực tiếp bảng này, vì vậy yêu cầu đã gửi cũng xuất hiện.

1. Mở SQL Editor của dự án Supabase mà bản web đang dùng. Nếu bảng đã có, chỉ chạy `supabase/sql/urgent-requests-admin.sql`.
2. Lấy UUID tài khoản quản trị từ **Authentication → Users**. Thay UUID mẫu trong lệnh INSERT cuối file SQL, rồi chạy riêng lệnh đó để cấp quyền.
3. Mở `/admin/`, đăng nhập bằng tài khoản đã cấp quyền, chọn **Yêu cầu Hỏa tốc**.

Quyền của tab này yêu cầu cả hồ sơ quản trị đang hoạt động và UUID đã được cấp quyền trong SQL. Admin chỉ có thể sửa cột trạng thái. Nếu chạy lại SQL tạo bảng gốc sau này, chạy lại file cấp quyền cho Admin để khôi phục quyền đọc và cập nhật.


## Đặt dịch vụ V4 và thanh toán

1. Áp dụng `supabase/sql/service-checkout.sql` vào đúng dự án Supabase cần chạy thử.
2. Triển khai Edge Function bằng `supabase functions deploy create-service-order --project-ref <project-ref>`. Hàm nhận đơn khách vãng lai và xác thực JWT của khách đã đăng nhập trong code.
3. Dùng cùng kênh PayOS đã cấu hình cho `payos-webhook`. Hàm tạo link đọc các secret `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY`. Kiểm tra thông tin tài khoản VietQR trong **Admin → Thanh toán** trước khi bật sử dụng.
4. Trên trang Dịch vụ, chọn **Đặt dịch vụ** rồi kiểm tra đơn trong Admin. PayOS về trang tra cứu theo mã đơn. Với VietQR, chỉ xác nhận sau khi đối soát. Khởi tạo và kiểm thử thanh toán bằng dự án/đơn thử có kiểm soát.

Số tiền được kiểm tra ở Edge Function từ bảng `services`. Dịch vụ chưa có giá cố định chỉ cho đặt cọc. Form V4 hiện hỗ trợ PayOS và VietQR, dùng mã gửi riêng để thử lại cùng một đơn trong trang đang mở.

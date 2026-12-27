# Cài đặt Supabase

Làm một lần, theo đúng thứ tự. Mọi bước đều ở <https://supabase.com/dashboard>, trong project của quán.

Không gửi mật khẩu, secret key (`sb_secret_…`) hay `service_role` key cho ai, và không lưu vào project này. Trang web chỉ cần publishable key trong `data/site.json`. Khoá đó được phép công khai, vì quyền sửa thực đơn do cơ sở dữ liệu kiểm tra.

## 1. Tạo bảng

1. Mở **SQL Editor**, tạo một query mới.
2. Chép toàn bộ [`supabase/migrations/20261227000000_daily_menus.sql`](../supabase/migrations/20261227000000_daily_menus.sql), dán vào, bấm **Run**.
3. Phải hiện "Success. No rows returned". Nếu Supabase hỏi xác nhận trước khi chạy, đồng ý.

Tệp này chỉ chạy một lần. Chạy lại sẽ báo `schema "private" already exists` và không đổi gì.

## 2. Tắt đăng ký tự do

Mở **Authentication → Sign In / Providers**, tắt **Allow new users to sign up**, bấm **Save**. Giữ nguyên Email đang bật.

## 3. Tạo tài khoản quản lý

1. Mở **Authentication → Users → Add user → Create new user**.
2. Nhập email và một mật khẩu dài, không dùng ở nơi khác.
3. Đánh dấu **Auto Confirm User**, rồi tạo.

## 4. Cấp quyền

Có tài khoản vẫn chưa sửa được thực đơn. Phải cấp quyền riêng.

1. Tạo query mới trong **SQL Editor**, dán [`supabase/setup/1-cap-quyen.sql`](../supabase/setup/1-cap-quyen.sql).
2. Đổi `EMAIL-CUA-ME@example.com` thành email vừa tạo. Chỉ đổi trong Supabase, không lưu email thật vào tệp.
3. Bấm **Run**. Bảng kết quả phải có đúng email đó, cột `da_xac_nhan` là `true`.

## 5. Kiểm tra

Dán và chạy [`supabase/setup/2-kiem-tra.sql`](../supabase/setup/2-kiem-tra.sql). Phải có 9 dòng, cột `dat` đều là `true`.

Chạy tiếp [`supabase/setup/3-thu-tai-khoan-la.sql`](../supabase/setup/3-thu-tai-khoan-la.sql). Tệp này đóng vai một tài khoản lạ, thử thêm, sửa, xoá thực đơn và tự cấp quyền, rồi hoàn lại hết. Phải có 4 dòng, cột `bi_chan` đều là `true`.

## 6. Thử trên máy tính

Trong thư mục project, chạy:

```
python -m http.server 8000
```

1. Mở <http://localhost:8000/quan-ly/>, đăng nhập, thêm hai món, bấm **Đăng thực đơn**. Trang phải báo "Khách đã thấy thực đơn mới."
2. Mở <http://localhost:8000>. Hai món đó phải hiện ra.
3. Đóng trình duyệt, mở lại trang quản lý. Không phải đăng nhập lại.
4. Mở trang chính trong cửa sổ ẩn danh. Vẫn thấy thực đơn.

Bản chạy trên máy dùng chung cơ sở dữ liệu với trang thật. Thực đơn thử sẽ hiện cho khách nếu trang web đã công khai. Muốn xoá một ngày thử, chạy trong SQL Editor (đổi ngày cho đúng):

```sql
delete from public.menus where menu_date = '2026-12-27';
```

## Khi cần

- **Quên mật khẩu:** đổi mật khẩu trong SQL Editor bằng lệnh dưới, rồi xoá query đó đi.

  ```sql
  update auth.users set encrypted_password = extensions.crypt('MẬT KHẨU MỚI', extensions.gen_salt('bf'))
  where email = 'EMAIL';
  ```

- **Mất điện thoại:** đổi mật khẩu như trên, rồi chạy `delete from auth.sessions where user_id = (select id from auth.users where email = 'EMAIL');`. Máy cũ mất quyền trong tối đa một giờ. Muốn chặn ngay, thu hồi quyền:

  ```sql
  delete from public.admins where user_id = (select id from auth.users where email = 'EMAIL');
  ```

- **Trang báo không tải được thực đơn:** gói miễn phí có thể tạm dừng project khi lâu không có ai dùng. Mở dashboard và bấm **Restore**.

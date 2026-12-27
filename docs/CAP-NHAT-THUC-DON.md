# Lên thực đơn mỗi ngày

Mở trang quản lý trên điện thoại: gõ địa chỉ trang web, thêm `/quan-ly/` ở cuối. Lần đầu nhập email và mật khẩu, những lần sau máy tự nhớ. Nên thêm trang này vào màn hình chính để mở cho nhanh.

## Buổi sáng, chưa tới một phút

1. Chạm vào một ngày trong **Chép từ ngày trước**. Tất cả món của ngày đó hiện ra.
2. Bỏ món không nấu: bấm **Xoá** bên phải món đó.
3. Thêm món mới: gõ tên ở ô **Thêm món**, bấm **Thêm**.
4. Bấm **Đăng thực đơn**. Vài giây sau, trang báo "Khách đã thấy thực đơn mới."

Không cần nhập giá hay chụp ảnh món. Trang khách tự ghi 35.000đ tại quán và 38.000đ mang đi.

## Mẹo

- **Món đã từng bán** hiện ngay dưới ô thêm món. Chạm là thêm. Gõ không dấu cũng tìm ra.
- **Dán cả danh sách:** chép tin nhắn có mỗi món một dòng, dán vào ô tên món.
- **Sửa tên:** chạm vào tên món.
- **Đổi thứ tự:** giữ ba gạch bên trái món rồi kéo, hoặc chạm tên món và dùng **Lên**, **Xuống**.
- **Lỡ tay xoá hoặc chép nhầm:** bấm **Hoàn tác**.
- **Chưa đăng mà lỡ tắt máy:** bản đang làm vẫn còn trên máy đó đến hết ngày.

## Hôm nay nghỉ

Đánh dấu **Hôm nay quán nghỉ**, ghi lời nhắn nếu muốn, rồi đăng.

## Nếu quên cập nhật

Trang sẽ ghi "Món gần đây" kèm ngày cũ, để khách không tưởng đó là món hôm nay.

## Khi có thông báo lỗi

| Thông báo | Cách xử lý |
| --- | --- |
| Không có mạng | Kiểm tra mạng rồi bấm đăng lại. Thay đổi vẫn còn |
| Email hoặc mật khẩu chưa đúng | Gõ lại. Quên thì xem [Cài đặt Supabase](CAI-DAT-SUPABASE.md#khi-cần) |
| Phiên đăng nhập đã hết | Đăng nhập lại. Bản đang làm vẫn còn |
| Tài khoản này chưa được cấp quyền | Làm bước 4 trong [Cài đặt Supabase](CAI-DAT-SUPABASE.md) |
| Thực đơn vừa được đổi trên một máy khác | Chọn lấy bản mới đó, hoặc đăng bản của mình |

Đổi giá chung: sửa `prices` trong `data/site.json`.

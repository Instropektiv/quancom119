# Lên thực đơn mỗi ngày

> **Đang tạm tắt.** Trang quản lý hiện chỉ dùng thử trên máy, chưa đăng được lên trang web và chưa có link ở cuối trang. Hướng dẫn dưới đây dành cho lúc mở lại.

Mở trang quản lý trên điện thoại: kéo xuống cuối trang web, bấm **Quản lý thực đơn** (hoặc gõ địa chỉ trang web, thêm `/quan-ly/` ở cuối). Nên thêm trang này vào màn hình chính để mở cho nhanh.

## Buổi sáng, chưa tới một phút

1. Chạm vào một ngày trong **Chép từ ngày trước**. Tất cả món của ngày đó hiện ra.
2. Bỏ món không nấu: bấm **Xoá** bên phải món đó.
3. Thêm món mới: gõ tên ở ô **Thêm món**, bấm **Thêm**. Giá đã điền sẵn.
4. Bấm **Đăng thực đơn**. Khoảng một phút sau, trang báo "Khách đã thấy thực đơn mới."

Không cần chụp ảnh món.

## Mẹo

- **Món đã từng bán** hiện ngay dưới ô thêm món. Chạm là thêm. Gõ không dấu cũng tìm ra.
- **Dán cả danh sách:** chép tin nhắn có mỗi món một dòng, dán vào ô tên món.
- **Giá:** gõ `40` là 40.000. Xoá trống nếu không muốn hiện giá.
- **Sửa tên hoặc giá:** chạm vào tên món.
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
| Mã truy cập sai hoặc đã hết hạn | Tạo mã mới trên GitHub rồi dán vào (xem README) |
| Mã truy cập chưa có quyền ghi | Tạo lại mã, chọn Contents: Read and write |
| Thực đơn vừa được đổi trên một máy khác | Chọn lấy bản mới đó, hoặc đăng bản của mình |

Đổi giá chung: sửa `prices` trong `data/site.json`.

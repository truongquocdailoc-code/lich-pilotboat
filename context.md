# CONTEXT.md — Pilotboat Portal

## 1. Cấu trúc hiện tại
- Gốc: `index.html`, `tra-cuu.html`, `data.json`, `sync.py`, `sw.js`, `manifest.json`, `logo-pilotboat.svg`, `icon-192.png`, `icon-512.png`, `apple-touch-icon.png`.
- CSS: `assets/css/common.css` (dùng chung), `assets/css/index.css`, `assets/css/tra-cuu.css`.
- JS: `assets/js/index.js`, `assets/js/tra-cuu.js`.

## 2. Quy tắc bắt buộc cho AI Agent
- Không tự ý đổi tên, xóa hoặc di chuyển 10 file ở gốc (để giữ nguyên PWA và luồng `sync.py`).
- Chỉ sửa đúng file được yêu cầu; báo trước phạm vi dòng cần sửa thay vì viết lại cả file.
- Khi sửa giao diện dùng chung, phải kiểm tra đồng bộ trên cả `index.html` và `tra-cuu.html`.
- Sau khi sửa HTML/CSS/JS, nhắc kiểm tra cache trong `sw.js` nếu giao diện không tự cập nhật.

## 3. Phong cách & lỗi cần tránh
- Giao diện ưu tiên: nền navy `#1b365d` / `#122644`, điểm nhấn vàng `#f59e0b`, hỗ trợ sáng/tối, số liệu bảng dùng `tabular-nums` (chỉnh lại nếu code thực tế đang khác).
- Các lỗi từng gặp cần giữ ổn định: bố cục bảng (tránh nhảy bảng), nút cuộn, đồng bộ logo thẻ và dữ liệu giữa `index.html` và `tra-cuu.html`.

## 4. Ưu tiên số 1: Đồng bộ tuyệt đối `index.html` và `tra-cuu.html`
- Mọi thay đổi về màu sắc, font, chế độ sáng/tối, banner, sidebar, khung thẻ, nút bấm hoặc bảng cơ bản PHẢI áp dụng giống nhau cho cả `index.html` và `tra-cuu.html`.
- Không tự viết đè style cục bộ ở 1 trang; ưu tiên đặt biến/class dùng chung và kiểm tra cả hai trang sau khi sửa.
- Khi đăng nhập/đăng xuất: giữ đồng bộ `#loginGate`, khóa `.app-shell` và xóa `sessionStorage` ở cả 2 trang.

## 5. Ràng buộc an toàn không được phá
- Lịch trực: bảo toàn sườn cứng (`VP`, `CR`, `NG`, `V`, `P`, `SC`), giữ nguyên dấu cách nghỉ dư `"A "` (không đếm chung với `"A"`).
- CSS/In ấn: tránh dùng `!important` tùy tiện, không khóa cứng màu nền sáng gây hỏng chế độ Tối và `@media print`.
- Sau mỗi lần sửa CSS/JS: nhớ tăng `CACHE_NAME` trong `sw.js` (tránh lưu rác `?_nocache=` cho `data.json`).
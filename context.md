# NGỮ CẢNH & QUY TẮC DỰ ÁN PILOTBOAT

## 1. Quy trình làm việc
- Trả lời tiếng Việt ngắn gọn, dễ hiểu (người dùng không rành code), nêu rõ tên file bị ảnh hưởng.
- Trước khi sửa/tách file: nêu kế hoạch 3–5 dòng và chờ người dùng gõ `"OK"` mới thực hiện; chưa tự `git commit` / `git push`.
- Khi sửa CSS/JS: đối chiếu Sáng/Tối, mobile, `@media print`, tránh tự ý thêm `!important`; sau khi sửa phải đọc trực tiếp `sw.js` rồi tăng `CACHE_NAME` thêm `+1`.

## 2. Cấu trúc cố định (web tĩnh HTML/CSS/JS thuần, PWA)
- **10 file gốc (không đổi tên/xóa/di chuyển):** `index.html`, `tra-cuu.html`, `sw.js`, `sync.py`, `data.json`, `manifest.json`, `logo-pilotboat.svg`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`.
- **Workflow giữ nguyên:** `.github/workflows/sync.yml` chạy `sync.py` cập nhật `data.json` từ sheet `"HD"`.
- **`assets/css/`:** `common.css`, `index.css`, `gio-hd.css`, `tra-cuu.css`, `thoi-tiet.css`.
- **`assets/js/`:** `common.js`, `index.js`, `lich-truc.js`, `gio-hd.js`, `tra-cuu.js`, `thoi-tiet.js`.

## 3. Điều hướng & phân quyền
- **4 mục sidebar (đồng bộ 2 trang):** `LỊCH TRỰC` (tab con `Lịch trực` / `Xếp lịch trực`), `GIỜ HOẠT ĐỘNG CANO`, `TRA CỨU TỔNG HỢP` (`tra-cuu.html`), `THỜI TIẾT BIỂN` (Windy tải lười + mở nhanh AIS Vishipel).
- **2 tài khoản (auth gate 12h):** `admin` toàn quyền; `khach` chỉ xem `Lịch trực`, `Tra cứu tổng hợp`, `Thời tiết biển`, chặn `Xếp lịch trực` & `Giờ HĐ Cano` (vẫn bấm được kèm ổ khóa báo toast, không gọi nền `loadGioHdFromSheet()`).

## 4. Quy tắc nghiệp vụ bắt buộc
- **Đội cano & mã:** Pilot 05 (`P05-CR`, `P05-TC`), Pilot 07 (`P07-ME`), Pilot 08 (`P08-ME`, `P08-GE` / `P08-MĐ`). Công thức: `Tổng giờ = giờ chạy + giờ chờ / 2`.
- **3 quy tắc mã `"A "` (nghỉ dư) vs `"A"` (trực phụ NT):**
  1. Dữ liệu gốc, `normalizeShiftCode`, `Copy 9 dòng` và `Đẩy SC` giữ nguyên `"A "` (1 dấu cách).
  2. Dòng `"Trực Làm NT"` trên bảng cộng cả `"A "`; báo cáo chữ (`buildReportFromSchedule`, `buildLtReportText`) chỉ đếm người thực trực (`NT` + `A`).
  3. Xuất `.xlsx` (`index.js`) bỏ dấu cách cuối (`"A"`), vẫn giữ màu nền cam.

## 5. Đồng bộ giao diện, hiệu năng & PWA
- **Đồng bộ `index.html` ↔ `tra-cuu.html`:** khởi tạo `data-theme` sớm trong `<head>`, `#loginGate` (`z-index: 11000`), sidebar/theme/auth gate đồng nhất, không đè style cục bộ.
- **Nút `"Làm mới"`:** chỉ chạy hiệu ứng `"Đang tải..."` → `"✓ Đã cập nhật"` → `"Làm mới"` khi bấm tay (giữ cờ `gioHdManualRefresh`, không báo xanh khi tự tải/lỗi/timeout).
- **Phím `Esc` riêng 2 trang:** `data-focus-esc="true"` chỉ đặt ở `index.html` (ưu tiên modal → popover `?` / dropdown → dừng SCAN / tắt cọ → thoát Focus); `tra-cuu.html` không thoát Focus bằng `Esc`.
- **Cảnh động & hiệu năng:** bọc cảnh SVG trong lớp cắt riêng để thanh cha giữ `overflow: visible` (không cắt popover/dropdown), dừng `rAF`/animation khi ẩn hoặc rời tab, ẩn khi in (`@media print`) và tôn trọng `prefers-reduced-motion`; giữ `initXepLichIfNeeded()` và `exceljs@4.4.0` tải `defer`.
- **Service Worker (`sw.js`):** precache đủ tài nguyên tĩnh + 3 icon PNG, giữ `cache: "no-store"` cho `data.json`.
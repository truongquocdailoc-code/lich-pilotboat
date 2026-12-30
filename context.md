# NGỮ CẢNH & QUY TẮC DỰ ÁN PILOTBOAT

## 1. Quy trình làm việc
- Trả lời tiếng Việt ngắn gọn, dễ hiểu (người dùng không rành code), nêu rõ file bị ảnh hưởng.
- Trước khi sửa file: nêu kế hoạch 3–5 dòng và chờ người dùng gõ `"OK"` mới thực hiện; không tự `git commit` / `git push`.
- Sau mỗi lần sửa CSS/JS: kiểm tra trực tiếp `sw.js` rồi tăng `CACHE_NAME` thêm 1 đơn vị.

## 2. Cấu trúc thư mục (cố định)
- **10 file gốc (không đổi tên/xóa/di chuyển):** `index.html`, `tra-cuu.html`, `sw.js`, `sync.py`, `data.json`, `manifest.json`, `logo-pilotboat.svg`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`.
- **Workflow đồng bộ (giữ nguyên):** `.github/workflows/sync.yml` chạy `sync.py` cập nhật `data.json` từ sheet `"HD"`.
- **`assets/css/`:** `common.css`, `index.css`, `gio-hd.css`, `tra-cuu.css`, `thoi-tiet.css`.
- **`assets/js/`:** `common.js`, `index.js`, `gio-hd.js`, `lich-truc.js`, `tra-cuu.js`, `thoi-tiet.js`.

## 3. Điều hướng & phân quyền
- **4 mục sidebar (đồng bộ 2 trang) + mở nhanh AIS Vishipel:**
  1. `LỊCH TRỰC` (2 tab con: `Lịch trực` & `Xếp lịch trực`)
  2. `GIỜ HOẠT ĐỘNG CANO`
  3. `TRA CỨU TỔNG HỢP` (`tra-cuu.html`)
  4. `THỜI TIẾT BIỂN` (iframe Windy tải lười)
- **2 tài khoản:**
  - `admin`: truy cập đầy đủ tất cả chức năng.
  - `khach`: chỉ xem `Lịch trực`, `Tra cứu tổng hợp`, `Thời tiết biển`; chặn `Xếp lịch trực` & `Giờ hoạt động cano`, không gọi nền `loadGioHdFromSheet()`.

## 4. Quy tắc nghiệp vụ cốt lõi (đã chốt)
- **Đội cano & giờ máy:** Pilot 05 / 07 / 08; công thức `Tổng giờ = giờ chạy + giờ chờ / 2`.
- **Bộ mã định danh đầy đủ:** `P05-CR`, `P05-TC`, `P07-ME`, `P08-ME`, `P08-GE` (`P08-MĐ`).
- **3 quy tắc mã `"A "` (nghỉ dư/bù) vs `"A"` (trực phụ NT):**
  1. Dữ liệu gốc, `normalizeShiftCode`, `Copy 9 dòng` và `Đẩy SC` giữ nguyên `"A "` (1 dấu cách).
  2. Dòng `"Trực Làm NT"` trên bảng cộng cả `"A "`; báo cáo chữ (`buildReportFromSchedule`, `buildLtReportText`) chỉ đếm người thực trực (`NT` + `A`).
  3. Xuất file `.xlsx` (`index.js`) bỏ dấu cách cuối (`"A"`), giữ màu nền cam.

## 5. Đồng bộ giao diện, hiệu năng & PWA
- **Đồng bộ `index.html` ↔ `tra-cuu.html`:** khởi tạo `data-theme` sớm trong `<head>`, cổng đăng nhập `#loginGate` (`z-index: 11000`), menu 4 tab mobile bo góc `16px`, nút `"In / Lưu PDF"` đồng bộ, không đè style cục bộ.
- **Nút `"Làm mới"`:** chỉ hiện `"Đang tải..."` → `"✓ Đã cập nhật"` → `"Làm mới"` khi bấm tay (giữ cờ `gioHdManualRefresh`, không hiện xanh lá khi tự tải/lỗi/timeout).
- **Phím `Esc` riêng 2 trang:** `data-focus-esc="true"` chỉ đặt ở `index.html` (ưu tiên modal → popover → dropdown → tắt cọ → thoát Focus); `tra-cuu.html` giữ logic `Esc` riêng.
- **Hiệu năng:** bảng Sườn cứng Xếp lịch khởi tạo lười qua `initXepLichIfNeeded()` (chỉ dựng khi mở tab `Xếp lịch trực`); `exceljs@4.4.0` tải `defer`.
- **Service Worker (`sw.js`):** mốc hiện tại `CACHE_NAME = "pilotboat-v135"` (luôn đọc trực tiếp `sw.js` trước khi tăng); precache đủ tài nguyên tĩnh + 3 icon PNG và giữ `cache: "no-store"` cho `data.json`.

# BÁO CÁO KIỂM THỬ GIAI ĐOẠN 1 (TEST REPORT)

**Ngày đo:** 2026-12-25  
**Môi trường:** Windows, Node.js v24.20.0, Microsoft Edge (Headless Playwright), PixiJS v8 WebGL  

## 1. Kết quả kiểm thử đơn vị & mô phỏng (Vitest)
Lệnh chạy: `npm.cmd test`

| Bộ kiểm thử | Số test | Kết quả | Nội dung xác minh |
|---|---:|---|---|
| `tests/unit/layout.test.ts` | 2 | Đạt (2/2) | Tuân thủ Vùng A/B, cỡ chữ >= 28px / 44px, tránh chồng 25 nhãn tên rồng |
| `tests/unit/moderation.test.ts` | 3 | Đạt (3/3) | Chuẩn hóa tiếng Việt có/không dấu, bỏ ký tự lặp, chặn HTML/URL/SĐT |
| `tests/simulation/world.test.ts` | 2 | Đạt (2/2) | Nhận trứng, phản hồi <1s, nở sau 10s (200 tick @ 20 Hz), phân tầng LOD |

**Tổng:** 3/3 file, 7/7 test đạt.

## 2. Kết quả kiểm thử giao diện & hiệu năng trực tiếp (Playwright)
Lệnh chạy: `node scripts/verify-stage1.mjs`

- **FPS đo được trên luồng OBS (`?obs=1`) với 20 rồng:** `60 FPS` (mục tiêu Giai đoạn 1: >= 30 FPS).
- **Lỗi console / pageerror:** `0` lỗi.
- **Kiểm tra vùng bị che (`?preview=1&overlay=1`):**
  - Toàn bộ tiêu đề, thanh giai đoạn, hướng dẫn `GÕ "..."`, trứng và nhãn tên rồng nằm trong Vùng A và Vùng B, không bị dải trên (`0–240px`), dải dưới (`1250–1920px`) hay cột phải che khuất.
  - Ảnh bằng chứng:
    - `docs/evidence/stage1-obs-clean.png` (luồng phát sạch)
    - `docs/evidence/stage1-safezone-overlay.png` (bật lớp phủ vùng bị che + mô phỏng UI TikTok)
    - `docs/evidence/stage1-dashboard.png` (Dashboard điều khiển tiếng Việt)

## 3. Chưa xác minh (để dành cho giai đoạn sau)
- Chưa xác minh với phòng TikTok LIVE thật (Giai đoạn 3).
- Chưa kiểm thử tải 8 giờ liên tục (Giai đoạn 5).

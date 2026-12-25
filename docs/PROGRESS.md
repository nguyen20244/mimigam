# TIẾN ĐỘ DỰ ÁN – DRAGONVERSE LIVE v2.0

## Trạng thái tổng quan
- **Giai đoạn hiện tại:** Giai đoạn 1 – Prototype đồ họa và bố cục (Đang hoàn tất & nghiệm thu)
- **Cập nhật lần cuối:** 2026-12-25

## Giai đoạn 1 – Prototype đồ họa và bố cục
### Đã hoàn thành
- [x] Khởi tạo cấu trúc monorepo (`apps/game`, `apps/dashboard`, `apps/server`, `packages/*`, `config/*`, `tests/*`, `docs/*`).
- [x] Hệ thống vùng an toàn (`packages/layout`, `config/layout.json`) theo chuẩn 9:16 (`1080×1920`), chia Vùng A/B/C và thuật toán tránh chồng nhãn tên (`resolveLabelCollisions`).
- [x] Bộ kiểm duyệt & chuẩn hóa lệnh tiếng Việt (`packages/moderation`) hỗ trợ có dấu/không dấu, bỏ ký tự lặp, lọc HTML/URL/SĐT.
- [x] Logic mô phỏng `DragonWorld` (`packages/game-logic`) chạy fixed timestep 20 Hz với đồng hồ `GameClock` thống nhất, 3 chủng rồng (Lửa, Băng, Rừng), FSM tự động + tính cách, LOD (tối đa 8 nổi bật, 25 chi tiết).
- [x] Renderer PixiJS (`apps/game`) với bản đồ đảo bay nhiều lớp parallax, thác nước chảy xuống Vùng C, núi lửa, tinh thể năng lượng, đàn rồng hoạt ảnh đa bộ phận, trứng nở.
- [x] Lớp phủ vùng TikTok che (`SafeZoneOverlay`) + mô phỏng UI TikTok chỉ bật ở chế độ xem trước (`?preview=1`), không bao giờ xuất hiện ở luồng OBS (`?obs=1`).
- [x] Server nội bộ (`apps/server`) + `SimulationAdapter` + `ManualAdapter` + Dashboard tiếng Việt (`apps/dashboard`).

### Việc tiếp theo (Giai đoạn 2 – MVP tương tác)
- [ ] Tích hợp SQLite (`packages/database`) lưu trữ người chơi, rồng, `processed_events`, sao lưu định kỳ 15 phút.
- [ ] Triển khai Boss V1 "Cự Long Hư Không" với 3 giai đoạn máu, điểm yếu và bảng vinh danh cuối chu kỳ.
- [ ] Triển khai sự kiện nhỏ trong giai đoạn Khám phá (Sao băng, Rương kho báu, Quái nhỏ).

## Lệnh chạy nhanh
- Cài đặt & build: `INSTALL.bat` (hoặc `npm.cmd install && npm.cmd run build`)
- Khởi chạy toàn bộ: `START.bat` (hoặc `npm.cmd run dev`)
- Chạy kiểm thử: `npm.cmd test`

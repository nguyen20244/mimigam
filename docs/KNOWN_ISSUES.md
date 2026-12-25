# CÁC VẤN ĐỀ ĐÃ BIẾT VÀ GIỚI HẠN (KNOWN ISSUES)

1. **Chưa kết nối TikTok thật (Theo đúng lộ trình Giai đoạn 1–2):** Hiện tại chỉ chạy qua `SimulationAdapter` và `ManualAdapter`. Kết nối TikTok LIVE thực tế sẽ được nghiên cứu và triển khai ở Giai đoạn 3.
2. **Chưa lưu trữ SQLite (Giai đoạn 2):** Dữ liệu rồng hiện nằm trên RAM của `apps/server`, khởi động lại server sẽ tạo lại 20 rồng demo.
3. **PowerShell Execution Policy trên Windows:** Nếu hệ thống chặn `npm.ps1`, sử dụng `npm.cmd` hoặc `INSTALL.bat` / `START.bat`.
4. **Vùng an toàn TikTok mặc định:** Tọa độ trong `config/layout.json` là ước lượng tham chiếu; người dẫn nên bật nút "Hiện vùng TikTok che" và đối chiếu với ảnh chụp màn hình điện thoại thật khi phát thử riêng tư.

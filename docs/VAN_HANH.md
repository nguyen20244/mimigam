# NGUYÊN TẮC VẬN HÀNH VÀ CHÍNH SÁCH (DÀNH CHO NGƯỜI DẪN)

1. **Kiểm tra điều kiện của TikTok** về độ tuổi, số người theo dõi, khu vực, quyền nhận quà tặng LIVE, và hướng dẫn cộng đồng. Điều kiện thay đổi theo thời gian và khu vực.
2. **Livestream tự động hoàn toàn có rủi ro** bị hạn chế đề xuất hoặc tính năng kiếm tiền, do nội dung thiếu người tham gia thực chất. Khuyến nghị người dẫn có mặt, nói chuyện bằng micro, và phản hồi người xem.
3. **Tương tác phải là thật.** Không dùng bình luận hoặc quà giả, không dùng tài khoản phụ để thổi phồng. Chế độ `TEST` chỉ dùng để kiểm thử nội bộ.
4. **Không gây áp lực tặng quà.** Không dùng lời lẽ ép buộc hoặc hứa hẹn quá mức.
5. **Nguồn dữ liệu không chính thức** (sẽ nghiên cứu ở Giai đoạn 3) có thể ngừng bất cứ lúc nào và có rủi ro về điều khoản. Người dẫn tự cân nhắc.
6. **Bản quyền:** Nhạc và hình ảnh phải có giấy phép rõ ràng (`assets/LICENSES.md`), tránh vi phạm bản quyền trên luồng phát.
7. **Dữ liệu cá nhân:** Chỉ lưu dữ liệu tối thiểu (ID, tên hiển thị đã kiểm duyệt, dữ liệu chơi), có công cụ xóa khi được yêu cầu.
8. **Tạm dừng game không dừng TikTok LIVE:** Khi bấm Tạm dừng hoặc Dừng khẩn cấp trong Dashboard, người dẫn cần tự thao tác dừng phát trên OBS hoặc TikTok LIVE Studio.

## TikTok LIVE Studio trên Windows

1. Cài Node.js 22 hoặc 24 và TikFinity Desktop trên máy phát. Chạy INSTALL.bat lần đầu và sau khi cập nhật. Đóng phiên START.bat trước khi mở LIVE để giải phóng cổng 3000, 5173 và 5174.
2. Mở TikFinity Desktop, kết nối đúng kênh TikTok đang LIVE. Kiểm tra dịch vụ WebSocket cục bộ tại `ws://127.0.0.1:21213/`. Không cần đưa mật khẩu hoặc cookie TikTok vào dự án. Tắt sự kiện thử trong TikFinity khi phát thật.
3. Chạy START_LIVE.bat, giữ cửa sổ mở. Trên hệ khác dùng `DRAGONVERSE_LIVE=1 npm run dev`. Mở dashboard tại `http://127.0.0.1:5174/`. Chế độ này khóa mô phỏng, nhập tay và tạo rồng mẫu. START.bat dùng để thử nội bộ.
4. Trong LIVE Studio thêm nguồn Liên kết (Link) với `http://127.0.0.1:5173/?obs=1`, kích thước 1080 × 1920. Nếu thiếu nguồn Link, mở game trong trình duyệt và bắt cửa sổ đó. Không bắt cửa sổ dashboard.
5. “Đã nối TikFinity” chỉ xác nhận kết nối ứng dụng. Nhờ người xem gõ RỒNG, kiểm tra bộ đếm bình luận và trứng xuất hiện. Sau khi nở thử BAY, ĂN, LỬA hoặc ĐÁNH. Chỉ lệnh hợp lệ được thực thi. Không cần mua quà để thử chat.
6. Nếu “Chờ TikFinity”, kiểm tra ứng dụng và cổng 21213. Máy chủ thử lại sau 3 giây. Nếu bộ đếm đứng yên, kiểm tra kênh và quyền nhận sự kiện. Sự kiện trong lúc mất kết nối có thể bị bỏ lỡ. TikFinity là bên thứ ba, giao thức và quyền truy cập có thể thay đổi.

### ID quà

ID có ưu tiên cao hơn tên. Kiểm tra ID gần nhất trên dashboard khi quà mới xuất hiện. Cập nhật `tiktokIds` trong `config/gifts.json` rồi khởi động lại máy chủ. Combo loại 1 chỉ tính khi có repeatEnd. Chống trùng dựa vào msgId trong 5.000 sự kiện gần nhất của phiên. Không dùng bộ đếm làm sổ đối soát tiền.

| Quà | ID |
|---|---|
| Rose | 5655 |
| Finger Heart | 5487 |
| Perfume | 5658 |
| Doughnut | 5879 |
| Hand Heart | 5660, 6968 |
| Money Gun | 7168 |
| Galaxy | 11046 |
| Whale Diving | 6820 |
| Lion | 6369 |
| TikTok Universe | 9072, 9101 |

Trích và đối chiếu ID từ [TikTools](https://tik.tools) ([dữ liệu](https://github.com/tiktool/tiktok-gift-list/blob/main/data/gifts.csv), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)) và [WaGi-Coding](https://github.com/WaGi-Coding/tiktok-gift-ids/blob/main/gift-ids.json). Danh sách cộng đồng có thể khác theo khu vực và thời điểm.

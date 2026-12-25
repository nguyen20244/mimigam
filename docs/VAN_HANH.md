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

1. Cài Node.js 24 LTS và TikFinity Desktop trên máy phát. Chạy INSTALL.bat lần đầu và sau khi cập nhật. Đóng phiên START.bat trước khi mở LIVE để giải phóng cổng 3000, 5173 và 5174.
2. Mở TikFinity Desktop, kết nối đúng kênh TikTok đang LIVE. Kiểm tra dịch vụ WebSocket cục bộ tại `ws://127.0.0.1:21213/`. Không cần đưa mật khẩu hoặc cookie TikTok vào dự án. Tắt sự kiện thử trong TikFinity khi phát thật.
3. Chạy START_LIVE.bat, giữ cửa sổ mở. Trên hệ khác dùng `DRAGONVERSE_LIVE=1 npm run dev`. Mở dashboard tại `http://127.0.0.1:5174/`. Chế độ này khóa mô phỏng, nhập tay và tạo rồng mẫu. START.bat dùng để thử nội bộ.
4. Trong LIVE Studio thêm nguồn Liên kết (Link) với `http://127.0.0.1:5173/?obs=1`, kích thước 1080 × 1920. Nếu thiếu nguồn Link, mở game trong trình duyệt và bắt cửa sổ đó. Không bắt cửa sổ dashboard.
5. “Đã nối TikFinity” chỉ xác nhận kết nối ứng dụng. Nhờ người xem gõ RỒNG, kiểm tra bộ đếm bình luận và trứng xuất hiện. Sau khi nở thử BAY, ĂN, LỬA hoặc ĐÁNH. Chỉ lệnh hợp lệ được thực thi. Không cần mua quà để thử chat.
6. Nếu “Chờ TikFinity”, kiểm tra ứng dụng và cổng 21213. Máy chủ thử lại sau 3 giây. Nếu bộ đếm đứng yên, kiểm tra kênh và quyền nhận sự kiện. Sự kiện trong lúc mất kết nối có thể bị bỏ lỡ. TikFinity là bên thứ ba, giao thức và quyền truy cập có thể thay đổi.

### ID quà

ID có ưu tiên cao hơn tên. Kiểm tra ID gần nhất trên dashboard khi quà mới xuất hiện. Cập nhật `tiktokIds` trong `config/gifts.json` rồi khởi động lại máy chủ. Combo loại 1 chỉ tính khi có repeatEnd. LIVE lưu ID quà trong SQLite. Khi thiếu msgId, ưu tiên groupId hoặc thời điểm gốc. Nếu thiếu tất cả, chặn sự kiện giống nhau từ cùng người trong 1,5 giây. Hai quà thật giống nhau thiếu ID trong khoảng này có thể bị gộp. Không dùng bộ đếm làm sổ đối soát tiền.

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

### Âm thanh và video theo quà

Dashboard hiển thị danh sách quà, xu tham khảo và hiệu ứng. Chạy START.bat để thử nội bộ. Nhấn **Bật âm thanh** trong khung xem trước, tắt mô phỏng tự động rồi chọn **Thử** tại từng quà. Khung xem trước mặc định im tiếng để tránh phát hai lần khi mở cùng nguồn LIVE.

Nguồn game `?obs=1` tự yêu cầu phát âm thanh. Nếu trình duyệt chặn, nhấn **Bật âm thanh** trong chính nguồn game. Nếu nguồn Link không hỗ trợ tương tác, dùng trình duyệt, bắt cửa sổ và âm thanh ứng dụng trong LIVE Studio. Kiểm tra thanh âm lượng trước khi lên sóng. Dùng `?obs=1&sound=0` để tắt tiếng nguồn. MP3 phát riêng trong game, mở trực tiếp WebM sẽ không nghe tiếng.

Hiệu ứng bắt đầu khi tới lượt Spotlight. Mỗi combo cùng loại phát một lần. Game tra theo ID hoặc tên quà, không cộng xu để đổi hiệu ứng. Năm quà bậc A/B có âm thanh 2 giây và hoạt cảnh riêng trên rồng người tặng. Năm quà bậc C/D có video 7 giây và âm thanh riêng. Quà ngoài danh sách chỉ hiện lời cảm ơn mặc định.

| Quà | Hoạt cảnh cá nhân | Thời lượng |
|---|---|---|
| Rose | Rồng ngậm hoa, cúi chào và đội hoa trong 60 giây tính từ đầu lượt | 4 giây |
| Finger Heart | Rồng đỏ má và gửi tim | 5 giây |
| Perfume | Rồng vỗ cánh giữa hoa và bướm | 5 giây |
| Doughnut | Rồng đuổi theo bánh, bụng phồng và lăn một vòng | 5 giây |
| Hand Heart | Hai rồng chạm mũi và thả tim | 5 giây |

Dùng `?obs=1&voice=1` để bật lời cảm ơn nếu trình duyệt có giọng tiếng Việt cài trên máy. Khi có nhiều người cùng lúc, game cảm ơn chung. Giọng đọc mặc định tắt.

Rồng bay lên từ đảo, biểu diễn rồi đáp xuống. Rose có tám động tác luân phiên theo từng người, từ ngậm hoa đến đón bướm. Mỗi đợt quà đồng thời dùng một âm thanh chính. Khi còn ít nhất 10 lượt chờ, nhóm tiếp theo diễn trong 2,4 giây. Bảng trên màn hình luân phiên tên người đang chờ.

Vườn mọc cỏ ở 10 hoa, có bướm ở 30, cây xanh ở 50, cây nở hoa ở 100. Từ 200, 500 và 1.000 hoa, mật độ cánh hoa bay tăng dần. Nếu đã có rồng, gõ RỒNG để xem số hoa đã góp khi rồng trở về.

Mỗi Rose thêm một hoa vào vườn. Gõ TRỒNG, TƯỚI hoặc HOA để thêm một hoa miễn phí. Gõ BƯỚM hoặc VƯỜN để gọi bướm. Các lệnh vườn dùng chung thời gian chờ 10 giây mỗi người và không cần có rồng. Phát lại không thêm hoa.

## Vận hành và khôi phục

- Dùng Node.js 24 LTS. Trên Windows chạy INSTALL.bat rồi START_LIVE.bat. Chỉ chạy một máy chủ LIVE cho mỗi thư mục dữ liệu. TEST chạy riêng trong bộ nhớ, không ghi vào SQLite.
- LIVE ghi dữ liệu tại `data/live.db` hoặc thư mục `DRAGONVERSE_DATA_DIR`. Mỗi lần nhận quà, máy chủ ghi ID sự kiện cùng trạng thái trò chơi trong một giao dịch. Tiến độ thông thường được lưu mỗi 5 giây. Nếu mất điện, có thể mất vài giây tiến độ sau lần lưu cuối. Không đăng thư mục dữ liệu lên mạng.
- Bản sao tự động `data/backup.db` cập nhật mỗi 5 phút. Bản trước được giữ ở `data/backup.previous.db`. Nhấn **Sao lưu** trước khi nâng cấp. Muốn khôi phục, dừng toàn bộ máy chủ, chuyển các tệp live.db, live.db-wal và live.db-shm nếu có sang thư mục lưu riêng, sao chép backup.db thành live.db rồi mở lại. Các sự kiện sau thời điểm sao lưu sẽ không có trong bản khôi phục.
- **Tạm dừng** đóng băng thời gian. Game giữ các quà đến sau và xử lý khi tiếp tục. Bình luận trong lúc dừng không được thực thi. **Dừng hiệu ứng và xóa hàng chờ** tắt Spotlight, dừng âm thanh và video. Người xem vẫn nhận XP và vật phẩm. Nút này không kết thúc phiên TikTok LIVE.
- Hàng chờ cá nhân chứa tối đa 100 lượt, hiện tối đa 5 người cùng lúc, mỗi người một hoạt cảnh. Nếu đang chiếu video, hoạt cảnh chờ hết 7 giây phim. Video tiếp theo đợi các hoạt cảnh đang chạy kết thúc.
- Hàng chờ sân khấu chứa tối đa 45 giây trình diễn, chưa tính lượt đang chạy. Ưu tiên lượt đợi lâu từ 15 giây. Video mới có thể thay thế những hiệu ứng ngắn chưa đợi đủ 15 giây. Không thay hiệu ứng đang chạy hoặc lượt phát lại. Khi hết chỗ, quà vẫn được ghi nhận.
- Mở **Điều phối quà tặng → Cần xử lý** để tìm các quà chưa trình diễn và lỗi video, kể cả sau khi ra khỏi danh sách 100 quà gần nhất. Có 20 mục mỗi trang. Chọn **Phát lại** khi đủ chỗ. Nếu dừng giữa chừng, lượt đó quay về danh sách này. “Hết lượt” nghĩa là đồng hồ Spotlight đã chạy hết. Chỉ nguồn `?obs=1` báo lỗi video về máy chủ. Không có xác nhận khán giả thực sự xem được hình hoặc nghe được âm thanh. Phát lại không cấp thêm XP, vật phẩm hoặc tăng số quà.
- Giới hạn mặc định 40 lệnh hợp lệ trong một giây cho cả phòng và 12 lần gửi lệnh mỗi người trong một phút. Lệnh sai điều kiện vẫn tính vào giới hạn cá nhân. Thời gian hồi chiêu và các giới hạn được lưu cùng tiến độ. Tối đa 40 rồng đồng thời trên màn hình, 25 khi giảm chất lượng. Máy chủ vẫn giữ hồ sơ các rồng khác.
- Hồ sơ tiến hóa theo cấp 0, 1, 5, 10, 13, 16, 19. Trong chu kỳ 10 phút, Hắc Long xuất hiện sau 5 phút và ở lại tối đa 3 phút. Gõ ĐÁNH gây 12 sát thương hoặc LỬA gây 20 sát thương. Mỗi người có đóng góp nhận 50 XP nếu thắng. Ba người gây sát thương cao nhất được vinh danh.
- Money Gun mở cảnh kho báu, Galaxy mở rồng băng, Whale Diving mở biển và cá voi, Lion mở rồng lửa, TikTok Universe mở hành tinh và sao băng. Các cảnh dùng chung thiết kế rồng. Hình và âm thanh được phát riêng.


### Nâng cấp cơ sở dữ liệu

Dừng máy chủ và sao chép thư mục dữ liệu trước lần nâng cấp đầu tiên. Máy chủ LIVE tự tách hồ sơ và lịch sử còn trong bản lưu cũ sang bảng profiles và gift_events. Các quà đã bị loại khỏi lịch sử trước khi nâng cấp và không còn trong hàng chờ không thể phục hồi chỉ từ ID. Giữ bản sao cũ nếu cần quay về phiên bản trước.

### Khi đảo vắng quà

Sau 8 giây yên tĩnh, hai rồng đang nghỉ, đi bộ hoặc bay có thể chuyền táo hoặc chơi cùng bướm. Mỗi cảnh kéo dài 6 giây, cách cảnh tiếp theo ít nhất 19 giây. Quà đến sẽ ngắt cảnh. Khi đánh boss hoặc tắt hiệu ứng, rồng không bắt đầu trò chơi này. Hoạt cảnh chỉ diễn ra ở nguồn hiển thị và không thay đổi XP.

Bốn âm thanh nhân vật dùng chung nút tắt tiếng và thanh âm lượng với quà. Có thể tạo lại các tệp WAV bằng `python scripts/dragon-foley.py`.

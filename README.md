# physics-experiment

Website hiển thị thí nghiệm Vật lý và video từ Google Sheets, dùng HTML, CSS và
JavaScript thuần. Chạy bằng một máy chủ web tĩnh (ví dụ VS Code Live Server).

## Thêm nội dung từ Google Sheets

Giữ nguyên thứ tự các cột: `active`, `title`, `iframe_url`, `note`.

- `active`: `TRUE` để hiển thị, `FALSE` để ẩn.
- `title`: tên bài; có thể chứa dấu phẩy, dấu nháy và xuống dòng.
- `iframe_url`: link nhúng thí nghiệm hoặc link video YouTube.
- `note`: ghi chú, hiện chưa hiển thị trên website.

Với YouTube, dán trực tiếp link `youtube.com/watch?v=...`, `youtu.be/...`,
`youtube.com/shorts/...`, `youtube.com/live/...` hoặc `youtube.com/embed/...`.
Website tự chuyển thành trình phát nhúng, hỗ trợ mốc thời gian `t=90`, `t=1m30s`
và `start=90`. Link danh sách phát hoặc kênh YouTube chưa được hỗ trợ.
Các link nhúng GeoGebra, PhET và Vascak tiếp tục sử dụng như trước.

Lưu Sheet rồi tải lại website để cập nhật danh sách. Mỗi lần chỉ mở một bài;
đóng bài hoặc mở bài khác sẽ gỡ trình phát hiện tại.

Video phải được chủ sở hữu cho phép nhúng và người xem có quyền truy cập.
Nếu không phát được, dùng liên kết “Mở trên YouTube” bên dưới trình phát.
Nên chạy website qua HTTP/HTTPS; mở trực tiếp bằng `file://` có thể khiến
YouTube từ chối phát vì thiếu thông tin nguồn trang.

## Kiểm tra

Với Node.js, chạy `node --test tests/script.test.cjs` để kiểm tra chuyển link,
đọc CSV và thao tác đóng/mở nội dung. Không cần cài thêm thư viện.

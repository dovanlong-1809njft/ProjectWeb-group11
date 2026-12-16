# Kế hoạch Phân quyền (User / Admin), Ràng buộc Tài nguyên & Tối ưu Giao diện Mobile

## 1. Mục tiêu
- Bổ sung hệ thống **phân quyền 2 vai trò (`user` và `admin`)** có kiểm soát chặt ở cả Frontend lẫn Backend Laravel + MySQL *(không dùng tên `root` để tránh nhầm với tài khoản `root` của MySQL)*.
- Áp dụng **ràng buộc tài nguyên** cho Shop Trang trí (phong cảnh & đồ vật cần mở khóa bằng Xu/Level thay vì miễn phí 100%).
- **Tinh gọn thanh trên (`top-bar`) ở `game.html`**, loại bỏ các nút dư thừa khỏi góc nhìn của `user` để giao diện sạch sẽ, không xuống nhiều dòng và thoáng khung hình 3D khi test trên điện thoại.

---

## 2. Phân quyền & Ràng buộc tài nguyên

### Vai trò `user` (Người chơi thường — mặc định khi đăng ký)
- **Thời gian & Ngày/Đêm:** Bối cảnh `Ban ngày / Hoàng hôn / Ban đêm` chạy tự động theo đồng hồ game (`auto`), không hiện cụm nút ép đổi giờ/buổi trên màn hình chính.
- **Tài nguyên Trang trí (`LANDSCAPES` & `DECOR_OBJECTS`):**
  - Mặc định sở hữu `meadow` *(Đồng cỏ)*.
  - Các phong cảnh khác (`garden`, `snowfield`, `barn`, `airport`, `seaside`) và đồ trang trí (`flowers`, `lantern`) phải **mua mở khóa 1 lần bằng Xu** (hoặc mở theo Level) mới được phép trang bị.
- **Bảo vệ Backend:** Không được phép gửi API sửa trực tiếp `time_mode`, `game_minutes`, hay dùng map/đồ chưa mở khóa (trả về `403 Forbidden`).

### Vai trò `admin` (Quản trị viên / Hỗ trợ test nhanh)
- **Điều chỉnh thời gian & Map theo ý muốn:**
  - Được cấp **Bảng điều khiển Admin** (hiện trong Modal *Cài đặt* hoặc thanh công cụ riêng chỉ dành cho `admin`) để:
    - Chuyển tự do chế độ `auto / day / sunset / night` hoặc đặt giờ bất kỳ để kiểm thử.
    - Mở khóa / dùng thử toàn bộ phong cảnh & đồ trang trí.
    - Công cụ test nhanh (cộng Xu / XP để test tiến hóa Level 2, reset chỉ số).
- **Bảo mật tạo tài khoản:**
  - Route `POST /api/register` luôn gán cứng `role = 'user'`, tuyệt đối không nhận `role` từ request client.
  - Seed sẵn 1 tài khoản `admin` mẫu trong `database.sql` (hoặc Seeder) với mật khẩu băm `bcrypt`.

---

## 3. Tối ưu Giao diện Clean cho Điện thoại (`public/game.html`, `public/css/style.css`)
- [ ] **Thu gọn `.top-bar` cho `user`:**
  - Gỡ/ẩn cụm 4 nút `.period-controls` (`Mặc định / Ban ngày / Hoàng hôn / Ban đêm`) khỏi thanh trên của `user`.
  - Đưa nút **Về Trang chủ** vào bên trong Modal *Cài đặt* (hoặc dùng icon nhỏ gọn `🏠` ở màn hình hẹp).
  - Rút gọn hiển thị đồng hồ trên mobile (ví dụ `☀ N1 • 08:00`) để thanh trên giữ gọn **1 hàng duy nhất**: `[Đồng hồ]  [👤 Tên]  [⚙]`.
- [ ] **Tăng không gian hiển thị Sân 3D trên mobile (`@media (max-width: 920px)`):** Giảm padding thừa của `.game-shell` và `.top-bar` để khung `#stage-viewport` và bảng chỉ số cân đối, không bị chật hay rối mắt.

---

## 4. Danh sách công việc kỹ thuật cần triển khai

### A. Database MySQL (`database.sql`)
- [ ] Bổ sung cột `role ENUM('user', 'admin') NOT NULL DEFAULT 'user'` vào bảng `users`.
- [ ] Tạo bảng mới `user_unlocks` lưu phong cảnh / đồ trang trí đã mở khóa:
  - `id`, `user_id` (`FK -> users(id) ON DELETE CASCADE`), `item_type ENUM('landscape','decor')`, `item_code VARCHAR(30)`, `UNIQUE KEY (user_id, item_type, item_code)`.
- [ ] Seed sẵn 1 tài khoản `admin` mẫu (`email`, `password_hash`, `role = 'admin'`).

### B. Backend Laravel (`app/`, `routes/web.php`)
- [ ] Cập nhật `User.php` (`role`, `toAccountArray()` trả thêm `'role'`, `isAdmin()`).
- [ ] Tạo Model `UserUnlock.php` cho bảng `user_unlocks` + Middleware kiểm tra quyền admin (`EnsureAdmin`).
- [ ] Cập nhật `AuthController.php`: khóa cứng `role = 'user'` khi đăng ký.
- [ ] Cập nhật `PetController.php`:
  - Kiểm tra quyền `admin` trước khi cho phép thay đổi `timeMode` / `gameMinutes` ngoài `auto`.
  - Kiểm tra bảng `user_unlocks` trước khi cho phép `user` đổi `landscape` hoặc bật `decorObjects`.
  - Trả kèm danh sách `unlockedLandscapes` / `unlockedDecors` trong `/api/progress`.
- [ ] Cập nhật `ShopController.php` (hoặc thêm endpoint `POST /api/shop/unlock`): xử lý mua mở khóa phong cảnh / đồ vật bằng Xu có `lockForUpdate()`.
- [ ] Thêm `AdminController.php` & nhóm route `/api/admin/...` (đặt `EnsureAdmin` middleware) cho phép chỉnh giờ/buổi, cộng xu/XP test, xem danh sách user.

### C. Frontend (`public/game.html`, `public/css/style.css`, `public/js/`)
- [ ] Cập nhật `decorCatalog.js` thêm giá mở khóa (`cost`) cho từng phong cảnh & đồ trang trí.
- [ ] Cập nhật `shop.js` hiển thị trạng thái **Đã mở khóa / Giá X Xu** trên các thẻ tab *Trang trí* (khóa nút nếu chưa đủ Xu, bấm mua mở khóa xong mới dùng).
- [ ] Cập nhật `ui.js` & `main.js`: ẩn điều khiển Admin với `user`, chỉ hiển thị khu vực chỉnh giờ/ngày-đêm/test trong *Cài đặt* khi `account.role === 'admin'`.

---

## 5. Giao diện Bảng xếp hạng (Global Top 10 — đặt gọn trong Modal `PLAY`)
- **Vị trí:** Không đặt bảng cố định ngoài màn hình chính `game.html` (tránh rối giao diện mobile). Chuyển `#modal-play-hub` thành 2 tab: `🎮 Mini-game` | `🏆 Bảng xếp hạng` (hoặc nút xem Top 10 trong Hub).
- **Cơ chế cập nhật nhẹ nhàng (không dùng WebSocket hay polling nền):**
  - [ ] Mỗi lần bấm mở tab `🏆 Bảng xếp hạng` (hoặc bấm nút `↻ Làm mới`), gọi `GET /api/leaderboard` lấy Top 10 mới nhất từ MySQL.
  - [ ] Chuyển đổi xem Top 10 theo từng mini-game (*Nông Trại Vượt Rào*, *Hứng Cỏ Vàng*, *Lật Thẻ Nông Trại*, và *Thú Cưng Tập Bay* sau khi thêm).
  - [ ] Khi vừa kết thúc lượt chơi mini-game, đảm bảo `POST /api/progress` hoàn tất trước khi tải lại bảng xếp hạng.

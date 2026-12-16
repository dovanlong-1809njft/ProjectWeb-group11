# Kế hoạch Mini-game thứ 4: Thú Cưng Tập Bay (Cơ chế Flappy Bird 2.5D)

## 1. Ý tưởng tổng quan
- **Tên đề xuất:** **Thú Cưng Tập Bay** *(hoặc **Nông Trại Bay Lượn** / **Bầu Trời Nông Trại**)*.
- **Thể loại:** 2.5D Side-Scrolling Arcade (Three.js, tận dụng trực tiếp model `.glb` theo loài & cấp độ hiện tại của thú cưng).
- **Cơ chế chơi:**
  - Nhấn `Space` / `↑` / `W` hoặc Click/Chạm để thú vỗ cánh bay lên; buông tay thú chịu trọng lực rơi xuống.
  - Bay xuyên qua khe hở giữa các cặp chướng ngại vật nông trại đặt trên–dưới để ghi điểm (`+1` điểm/cổng) và ăn thêm đồng xu vàng ở giữa khe.
  - Chạm cột chắn, chạm đất hoặc bay kịch trần là kết thúc lượt và quy đổi thưởng (**Xu**, **XP**, **Tinh thần**, tốn **10 Độ no**).

---

## 2. Asset & Đồ họa 3D
- **Thú cưng:** Dùng lại các model `.glb` sẵn có (`cow_lv1.glb`, `cow_lv2.glb`, `corgi.glb`, `cat.glb`) tại `public/assets/models/`.
- **Cánh máy bay gắn lên thú:**
  - Dựng cụm **cánh máy bay 3D** (2 cánh gỗ/vải hai bên lưng + chong chóng xoay trước mũi hoặc cánh phụ) gắn trực tiếp vào `playerPivot` cùng model thú.
  - Tự động xoay chong chóng, vẫy cánh và nghiêng góc mũi (`rotation.z`) theo vận tốc bay lên / chúi xuống.
  - *(Mở rộng về sau)*: Nếu tự tạo file `wing.glb` riêng trong Blender thì gắn thẳng vào slot cánh trên `playerPivot`.
- **Chướng ngại vật nông trại (thay cho ống nước):**
  - Cặp **cột gỗ chuồng trại / hàng rào cao / cối xay gió** trên–dưới; dùng chung Geometry/Material template (`.clone()`) để tối ưu bộ nhớ GPU và giữ 60fps.

---

## 3. Danh sách việc cần triển khai

### A. Database & Backend Laravel
- [x] Cập nhật `database.sql` (và chạy `ALTER TABLE` trên MySQL đang chạy): mở rộng `ENUM('runner', 'catcher', 'memory', 'flappy')` cho cột `game_code` ở bảng `minigame_records`.
- [x] Cập nhật [PetController.php](../../app/Http/Controllers/Api/PetController.php) nhận lưu `flappyHighScore` (`recordGame === 'flappy'`).
- [x] Cập nhật [LeaderboardController.php](../../app/Http/Controllers/Api/LeaderboardController.php) trả thêm Top 10 cho `'flappy'`.

### B. Frontend & Gameplay (`public/`)
- [x] Tạo module `public/js/farmFlappy.js` (`FarmFlappyGame`):
  - [x] Khởi tạo scene 2.5D Three.js, giới hạn `pixelRatio <= 1.5`, tạm dừng khi ẩn tab.
  - [x] Nạp model `.glb` thú cưng + gắn nhóm mesh cánh máy bay 3D lên `playerPivot`.
  - [x] Tạo bộ khuôn/sơn dùng chung cho cặp cột gỗ/cối xay gió trên–dưới và đồng xu.
  - [x] Xử lý vật lý bay/rơi, sinh cặp cổng có khe hở ngẫu nhiên, tính điểm qua cổng + ăn xu + va chạm AABB.
- [x] Cập nhật `public/js/gameState.js`: thêm `flappyHighScore`, `previewFlappyReward()`, `applyFlappyReward()`.
- [x] Cập nhật `public/game.html`, `public/js/ui.js`, `public/js/main.js`, `public/css/style.css`:
  - [x] Thêm thẻ thứ 4 **Thú Cưng Tập Bay** vào Modal **Chọn Mini-game**.
  - [x] Thêm Modal `#modal-farm-flappy` (HUD Điểm, Kỷ lục, Xu nhặt, màn chờ & bảng Tổng kết nhận thưởng).

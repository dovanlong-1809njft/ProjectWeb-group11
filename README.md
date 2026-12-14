# Nông Trại Thú Ảo 3D (ProjectWeb-group11)

Website nuôi thú cưng ảo 3D trực tuyến xây dựng bằng HTML5, CSS3, JavaScript (ES Modules) và Three.js.

## Tính năng chính

- **Chọn thú cưng & Hồ sơ người chơi (`select-pet.html`):**
  - 3 loài thú cưng 3D: **Bò Sữa**, **Cún Corgi**, **Mèo Mướp** (hỗ trợ xoay 360° trực tiếp).
  - Lưu tiến trình riêng theo từng cặp tài khoản + thú cưng bằng `localStorage`.
- **Chăm sóc & Tiến hóa (`game.html`):**
  - Theo dõi các chỉ số **Level / XP**, **Sức khỏe**, **Độ no**, **Tinh thần** và **Xu**.
  - Cho ăn nhanh (**FEED**, hồi chiêu 20 giây) hoặc mua vật phẩm trong **SHOP** để tăng chỉ số và XP; khi đạt Level 2 thú cưng sẽ tiến hóa.
  - Chu kỳ **Ngày / Hoàng hôn / Đêm** (1 giây thực tế = 1 phút game), hỗ trợ chuyển thủ công và giao diện Sáng / Tối.
  - Đổi 6 bối cảnh nông trại và đặt/gỡ vật phẩm trang trí sân.
- **3 Mini-game kiếm Xu & XP:**
  1. **Nông Trại Vượt Rào** (`FarmRunnerGame`): Game chạy vô tận 2.5D bằng Three.js, sử dụng model 3D theo cấp hiện tại của thú cưng.
  2. **Lật Thẻ Nông Trại** (`FarmMemoryGame`): Lật 6 cặp thẻ (4×3) trong 60 giây.
  3. **Hứng Cỏ Vàng** (`FarmCatcherGame`): Canvas 2D hứng bó cỏ và né chướng ngại vật trong 45 giây.

## Cách chạy dự án

> Lưu ý: Dự án dùng ES Modules (`type="module"`) và nạp model `.glb`, nên cần chạy qua máy chủ web cục bộ (không mở trực tiếp bằng `file://`).

- **VS Code Live Server:** Mở thư mục dự án, chuột phải vào `index.html` (hoặc `select-pet.html`) → **Open with Live Server**.
- **XAMPP:** Copy thư mục dự án vào `C:\xampp\htdocs\ProjectWeb-group11` rồi truy cập `http://localhost/ProjectWeb-group11/`.
- **Python HTTP Server:**
  ```bash
  python -m http.server 8080
  ```
  Sau đó mở `http://localhost:8080/`.

## Cấu trúc thư mục

```text
├── index.html          # Trang chuyển hướng về select-pet.html
├── select-pet.html     # Màn hình chọn thú cưng & đặt tên tài khoản
├── game.html           # Màn hình chăm sóc thú cưng & các mini-game
├── css/                # Giao diện (Light/Dark theme, responsive, modal)
├── js/                 # Logic game, Three.js 3D, mini-games, localStorage
└── assets/             # Mô hình .glb, ảnh nền, avatar, vendor Three.js
```

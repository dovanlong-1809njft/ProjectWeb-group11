# Nông Trại Thú Ảo 3D — ProjectWeb-group11

## 1. Tên nhóm & Đề tài

- **Nhóm thực hiện:** Nhóm 11 (`ProjectWeb-group11`)
- **Đề tài:** Website Nuôi Thú Cưng Ảo 3D Trực Tuyến (**Nông Trại Thú Ảo 3D**)
- **Repository:** https://github.com/dovanlong-1809njft/ProjectWeb-group11.git

| STT | Tên thành viên | MSSV | Vai trò | Đóng góp |
| :-: | --- | :-: | --- | :-: |
| 1 | Đỗ Văn Long | `054205002454` | Nhóm trưởng | 100% |
| 2 | Nguyễn Thành Nhân | `077206000940` | Thành viên | 100% |

---

## 2. Giới thiệu dự án

**Nông Trại Thú Ảo 3D** là ứng dụng web nuôi thú cưng ảo tương tác trực tiếp trên trình duyệt, kết hợp mô hình 3D xoay 360°, hệ thống chăm sóc thời gian thực, cửa hàng trang trí và 3 mini-game giải trí có lưu tiến trình vào cơ sở dữ liệu MySQL.

### Tính năng nổi bật
- **Landing Page & Hệ thống tài khoản (`public/index.html`):**
  - Đăng ký, đăng nhập, đăng xuất an toàn bằng **Laravel Session Cookie** và băm mật khẩu `Hash::make` / `Hash::check` (bcrypt).
- **Chọn thú cưng 3D (`public/select-pet.html`):**
  - 3 loài thú 3D (**Bò Sữa**, **Cún Corgi**, **Mèo Mướp**) dựng trực tiếp từ file `.glb` bằng **Three.js (`GLTFLoader`)**, hỗ trợ kéo xoay 360° và điều chỉnh mức thu phóng (`50% / 75% / 100%`).
  - Mỗi tài khoản lưu tiến trình độc lập cho từng loài thú trong bảng `user_pets`.
- **Màn hình chăm sóc & Tiến hóa (`public/game.html`):**
  - Theo dõi các chỉ số **Level / XP**, **Sức khỏe**, **Độ no**, **Tinh thần** và **Xu**.
  - Cho ăn nhanh (**FEED**, hồi chiêu 20 giây) hoặc mua vật phẩm trong **SHOP** (`Cỏ tươi`, `Thuốc bổ Vitamin`, `Bóng đồ chơi`); đạt **Level 2** thú cưng tự tiến hóa.
  - Chu kỳ **Ngày / Hoàng hôn / Đêm** (1 giây thực = 1 phút game), tùy chọn khóa màu trời và chế độ giao diện **Sáng / Tối**.
  - **Trang trí nông trại:** đổi 6 phong cảnh (`Đồng cỏ`, `Vườn hoa`, `Đồng tuyết`, `Chuồng gỗ`, `Sân bay`, `Bến gỗ ven biển`) và bật/tắt đồ vật trang trí sân (`Chậu hoa gỗ`, `Đèn lồng sân vườn`).
- **3 Mini-game kiếm Xu, XP & Lưu kỷ lục:**
  1. **Nông Trại Vượt Rào (`FarmRunnerGame`):** Endless Runner 2.5D bằng Three.js, tự nạp model `.glb` đúng theo cấp hiện tại của thú cưng.
  2. **Hứng Cỏ Vàng (`FarmCatcherGame`):** Game Canvas 2D di chuyển trái–phải hứng bó cỏ vàng (`+10` điểm) và né tảng đá vật cản (`-10` điểm) trong 45 giây với thuật toán va chạm khung chữ nhật (AABB).
  3. **Lật Thẻ Nông Trại (`FarmMemoryGame`):** Lưới 4×3 (12 thẻ / 6 cặp hình nông trại), tìm đủ 6 cặp trong 60 giây để nhận xu thưởng và ghi kỷ lục thời gian.

### Công nghệ sử dụng
- **Frontend:** HTML5, CSS3 (CSS Variables, Grid/Flexbox, Responsive, Light/Dark Mode), JavaScript ES6+ Modules, **Three.js `0.170.0`**, HTML5 Canvas 2D.
- **Backend:** **Laravel 13** (**PHP 8.4**), kiến trúc **MVC** + **Eloquent ORM** + **PHP OPcache**.
- **Cơ sở dữ liệu:** **MySQL 8.0** (InnoDB, `utf8mb4_unicode_ci`, chuẩn hóa 3NF gồm 6 bảng).
- **Môi trường triển khai:** **Docker & Docker Compose** (Apache + PHP 8.4, MySQL 8.0, phpMyAdmin).

---

## 3. Cấu trúc dự án

Dự án tuân theo **kiến trúc MVC chuẩn của Laravel** (FE & BE chạy chung một origin `http://localhost:8080`, tránh lỗi CORS và dùng trực tiếp Session Cookie):

1. **Tầng Giao diện (Frontend — `public/`):**
   - Toàn bộ trang tĩnh (`index.html`, `select-pet.html`, `game.html`), CSS, ES Modules JS, mô hình 3D `.glb` và ảnh nằm trong `public/`.
   - Giao tiếp với Backend thông qua `fetch('/api/...')` với `credentials: 'same-origin'`.
2. **Tầng Điều hướng & Xử lý (Backend — `routes/` & `app/Http/Controllers/Api/`):**
   - `routes/web.php` định nghĩa toàn bộ 9 API endpoint dưới prefix `/api`.
   - 4 Controller tách bạch theo nghiệp vụ: `AuthController`, `PetController`, `ShopController`, `LeaderboardController`.
3. **Tầng Dữ liệu (Models — `app/Models/` & `database.sql`):**
   - 6 Eloquent Models ánh xạ 1-1 với 6 bảng MySQL:
     - `users`: thông tin tài khoản, thú đang chọn, giao diện sáng/tối.
     - `user_pets`: chỉ số chăm sóc, xu, đồng hồ game, phong cảnh của từng loài thú (ràng buộc `UNIQUE(user_id, pet_type)`).
     - `pet_decors`: đồ trang trí đang đặt trên sân (`PRIMARY KEY(pet_id, decor_code)`).
     - `shop_items`: danh mục vật phẩm cửa hàng (giá xu, tác dụng chỉ số, XP).
     - `shop_transactions`: lịch sử giao dịch mua hàng (khóa ngoại tới `user_pets` & `shop_items`).
     - `minigame_records`: kỷ lục điểm/thời gian & số lượt chơi của 3 mini-game (có index hỗ trợ bảng xếp hạng).
4. **Tầng Hạ tầng (`Dockerfile`, `docker-compose.yml`, `docker-entrypoint.sh`):**
   - Gồm 3 container: `pet-game-web` (PHP 8.4 + Apache + OPcache + Composer), `pet-game-mysql` (MySQL 8.0 tự động nạp `database.sql`), `pet-game-phpmyadmin`.
   - `vendor/` và `storage/` chạy trên Linux Docker volume riêng giúp tối ưu tốc độ trên Windows.

---

## 4. Cây thư mục

```text
pet-game/
├── app/
│   ├── Http/
│   │   └── Controllers/
│   │       ├── Controller.php
│   │       └── Api/
│   │           ├── AuthController.php         # Đăng ký, đăng nhập, đăng xuất, phiên hiện tại
│   │           ├── PetController.php          # Chọn thú, đọc & đồng bộ tiến trình/trang trí/kỷ lục
│   │           ├── ShopController.php         # Mua vật phẩm & ghi giao dịch (transaction)
│   │           └── LeaderboardController.php  # Bảng xếp hạng Top 10 cho 3 mini-game
│   ├── Models/
│   │   ├── User.php                           # Bảng users
│   │   ├── UserPet.php                        # Bảng user_pets
│   │   ├── PetDecor.php                       # Bảng pet_decors
│   │   ├── ShopItem.php                       # Bảng shop_items
│   │   ├── ShopTransaction.php                # Bảng shop_transactions
│   │   └── MinigameRecord.php                 # Bảng minigame_records
│   └── Providers/
│       └── AppServiceProvider.php
├── bootstrap/                                 # Khởi tạo ứng dụng Laravel (app.php, providers.php)
├── config/                                    # Cấu hình hệ thống Laravel (database, auth, session...)
├── routes/
│   ├── web.php                                # Khai báo trang chủ và 9 API routes
│   └── console.php
├── public/                                    # Toàn bộ Frontend & cổng vào Laravel
│   ├── index.php                              # Front Controller của Laravel
│   ├── .htaccess                              # Cấu hình URL Rewrite cho Apache
│   ├── index.html                             # Landing Page + Modal Đăng nhập / Đăng ký
│   ├── select-pet.html                        # Màn hình chọn thú cưng 3D
│   ├── game.html                              # Màn hình chơi chính, Shop & 3 Mini-game
│   ├── css/
│   │   ├── landing.css
│   │   ├── select-pet.css
│   │   └── style.css
│   ├── js/
│   │   ├── landing.js                         # Xử lý Landing Page & form Auth
│   │   ├── authStorage.js                     # Gọi API /api/register, login, logout, me, select-pet
│   │   ├── selectPet.js                       # Carousel chọn thú & PreviewScene3D
│   │   ├── main.js                            # Điều phối màn hình game.html & 3 mini-game
│   │   ├── gameState.js                       # Trạng thái game & đồng bộ /api/progress, /api/shop/buy
│   │   ├── playerStorage.js                   # Cache localStorage cho phiên chơi
│   │   ├── scene3d.js                         # Dựng thú 3D (Three.js) trên sân chơi
│   │   ├── farmRunner.js                      # Mini-game 1: Nông Trại Vượt Rào (2.5D Three.js)
│   │   ├── farmCatcher.js                     # Mini-game 2: Hứng Cỏ Vàng (Canvas 2D + AABB)
│   │   ├── farmMemory.js                      # Mini-game 3: Lật Thẻ Nông Trại (4x3, 60s)
│   │   ├── shop.js                            # Logic tab Trang trí trong Shop
│   │   ├── ui.js                              # Render HUD, đồng hồ, modal & điều hướng bàn phím
│   │   ├── petCatalog.js                      # Thông tin 3 loài thú & đường dẫn .glb
│   │   ├── decorCatalog.js                    # Danh mục 6 phong cảnh & 2 đồ trang trí
│   │   └── zoomControl.js                     # Giới hạn mức thu phóng 50% / 75% / 100%
│   └── assets/
│       ├── background/                        # Ảnh nền ngày/hoàng hôn/đêm & 6 phong cảnh
│       ├── cards/                             # 6 ảnh thú cho mini-game Lật Thẻ Nông Trại
│       ├── decor/                             # Ảnh vật phẩm trang trí sân
│       ├── models/                            # Mô hình 3D .glb (cow_lv1, cow_lv2, corgi, cat)
│       ├── pets/                              # Avatar 3 thú cưng
│       └── vendor/three/                      # Thư viện Three.js 0.170.0 & GLTFLoader
├── resources/views/                           # Thư mục View mặc định của Laravel
├── storage/                                   # Session, cache và log runtime của Laravel
├── database.sql                               # Script khởi tạo 6 bảng MySQL + dữ liệu mẫu shop_items
├── Dockerfile                                 # Image PHP 8.4 + Apache + pdo_mysql + OPcache + Composer
├── docker-compose.yml                         # Khởi chạy 3 service: web, db, phpmyadmin
├── docker-entrypoint.sh                       # Script tự tạo .env, cài vendor & cấp quyền storage
├── composer.json                              # Khai báo phụ thuộc PHP/Laravel
├── composer.lock                              # Khóa phiên bản chính xác các gói Composer
├── artisan                                    # CLI quản trị Laravel
├── .env.example                               # File biến môi trường mẫu
└── README.md
```

---

## 5. Danh sách API đầy đủ

Tất cả API trả về định dạng JSON (`Content-Type: application/json`) với trường trạng thái `ok: true | false`. Các API yêu cầu đăng nhập sử dụng **Laravel Session Cookie** (trả `401` nếu chưa đăng nhập).

| # | Method | Endpoint | Yêu cầu đăng nhập | Controller | Mô tả & Bảng MySQL tác động |
| :-: | :-: | --- | :-: | --- | --- |
| 1 | `POST` | `/api/register` | Không | `AuthController@register` | Đăng ký tài khoản mới (`users`) và tự động đăng nhập. |
| 2 | `POST` | `/api/login` | Không | `AuthController@login` | Xác thực email/mật khẩu (`users`) và tạo session. |
| 3 | `POST` | `/api/logout` | Không | `AuthController@logout` | Hủy phiên đăng nhập hiện tại. |
| 4 | `GET` | `/api/me` | Không | `AuthController@me` | Lấy thông tin tài khoản đang đăng nhập (`users`) hoặc `null`. |
| 5 | `POST` | `/api/select-pet` | **Có** | `PetController@selectPet` | Lưu loài thú đang chọn (`users`) và khởi tạo hồ sơ thú nếu chưa có (`user_pets`). |
| 6 | `GET` | `/api/progress` | **Có** | `PetController@getProgress` | Tải toàn bộ tiến trình thú theo `?petType=cow\|dog\|cat` (`user_pets`, `pet_decors`, `minigame_records`, `users`). |
| 7 | `POST` | `/api/progress` | **Có** | `PetController@saveProgress` | Đồng bộ chỉ số thú, đồng hồ, phong cảnh, giao diện, đồ trang trí và kỷ lục mini-game (`user_pets`, `pet_decors`, `minigame_records`, `users`). |
| 8 | `POST` | `/api/shop/buy` | **Có** | `ShopController@buy` | Mua vật phẩm theo giá trong `shop_items`, khóa dòng `FOR UPDATE`, cập nhật `user_pets` và lưu hóa đơn vào `shop_transactions`. |
| 9 | `GET` | `/api/leaderboard` | Không | `LeaderboardController@index` | Trả về Top 10 bảng xếp hạng của cả 3 mini-game (`minigame_records`, `user_pets`, `users`). |

### Chi tiết dữ liệu Request / Response chính

- **`POST /api/register`**
  - Body: `{ "displayName": "Long", "email": "long@farm.vn", "password": "password123" }`
  - Response `201`: `{ "ok": true, "account": { "id": 1, "displayName": "Long", "email": "long@farm.vn", "petType": null, "uiTheme": "light" } }`
- **`POST /api/login`**
  - Body: `{ "email": "long@farm.vn", "password": "password123" }`
  - Response `200`: `{ "ok": true, "account": { ... } }`
- **`POST /api/select-pet`**
  - Body: `{ "petType": "cow", "displayName": "Long" }` (`petType`: `cow` | `dog` | `cat`)
  - Response `200`: `{ "ok": true, "account": { ... }, "progress": { ... } }`
- **`GET /api/progress?petType=cow`**
  - Response `200`: `{ "ok": true, "account": { ... }, "progress": { "petType": "cow", "level": 1, "xp": 120, "xpToNext": 500, "health": 100, "hunger": 95, "mood": 100, "coins": 100, "lastFeedAt": 0, "gameDay": 1, "gameMinutes": 480, "timeMode": "auto", "skyByTime": true, "landscape": "meadow", "decorObjects": [], "runnerHighScore": 0, "catcherHighScore": 0, "memoryBestTime": 0, "uiTheme": "light" } }`
- **`POST /api/progress`**
  - Body *(gửi các trường cần cập nhật)*: `{ "petType": "cow", "coins": 200, "landscape": "seaside", "decorObjects": ["flowers", "lantern"], "runnerHighScore": 250, "recordGame": "runner", "uiTheme": "dark" }`
  - Response `200`: `{ "ok": true, "progress": { ... } }`
- **`POST /api/shop/buy`**
  - Body: `{ "petType": "cow", "itemCode": "grass" }` (`itemCode`: `grass` | `vitamin` | `ball`)
  - Response `200`: `{ "ok": true, "transactionId": 1, "progress": { ... } }`
- **`GET /api/leaderboard`**
  - Response `200`: `{ "ok": true, "leaderboard": { "runner": [...], "catcher": [...], "memory": [...] } }`

---

## 6. Cài đặt & Chạy từ đầu (giống môi trường tác giả)

### Yêu cầu trước khi chạy
- Đã cài **Git** và **Docker Desktop** (không cần cài sẵn PHP, Composer, XAMPP hay MySQL trên máy).
- Đảm bảo **Docker Desktop** đang mở (trạng thái *Running*).

### Các bước cài đặt & khởi chạy

**Bước 1 — Tải mã nguồn về máy:**
```bash
git clone https://github.com/dovanlong-1809njft/ProjectWeb-group11.git
cd ProjectWeb-group11
```
*(Nếu mã nguồn nằm trên nhánh `feature/game-ui`, chuyển nhánh bằng `git checkout feature/game-ui`.)*

**Bước 2 — Dựng và khởi chạy toàn bộ cụm Docker (1 lệnh duy nhất):**
```bash
docker compose up -d --build
```
> Lần chạy đầu tiên container sẽ tự động:
> 1. Build image PHP 8.4 + Apache + `pdo_mysql` + OPcache + Composer.
> 2. Tạo file `.env` từ `.env.example` và cài đặt đầy đủ thư viện Laravel (`vendor/`) vào Linux volume.
> 3. Khởi chạy MySQL 8.0 và tự động import `database.sql` (tạo sẵn database `pet_game_db`, 6 bảng và 3 vật phẩm mẫu trong `shop_items`).

**Bước 3 — Kiểm tra các container đang chạy:**
```bash
docker ps
```
Khi thấy đủ 3 container `pet-game-web`, `pet-game-mysql` *(healthy)* và `pet-game-phpmyadmin` đang ở trạng thái `Up`, bạn có thể truy cập ngay:

| Dịch vụ | Địa chỉ | Tài khoản / Ghi chú |
| --- | --- | --- |
| **Trang web game** | http://localhost:8080 | Mở Landing Page → Đăng ký tài khoản → Chọn thú → Chơi |
| **phpMyAdmin** | http://localhost:8081 | User: `petuser` / Pass: `petpass123` (hoặc `root` / `rootpassword123`) |
| **MySQL (từ Workbench)** | `127.0.0.1:3307` | Database: `pet_game_db` *(dùng port `3307` để không trùng MySQL cài sẵn ở `3306`)* |

### Các lệnh quản trị thường dùng
- **Tắt hệ thống:**
  ```bash
  docker compose down
  ```
- **Bật lại cho những lần sau (không cần build lại):**
  ```bash
  docker compose up -d
  ```
- **Xem danh sách route API Laravel:**
  ```bash
  docker exec pet-game-web php artisan route:list --path=api
  ```
- **Reset sạch Database để nạp lại `database.sql` từ đầu:**
  ```bash
  docker compose down -v
  docker compose up -d
  ```

# Tài Liệu Mô Tả Chi Tiết Dự Án: Nông Trại Thú Ảo 3D

> **Đề tài:** Website Nuôi Thú Cưng Ảo 3D Trực Tuyến (**Nông Trại Thú Ảo 3D**)  
> **Nhóm thực hiện:** Nhóm 11 (`ProjectWeb-group11`) — Đỗ Văn Long (`054205002454`), Nguyễn Thành Nhân (`077206000940`)  
> **Repository:** https://github.com/dovanlong-1809njft/ProjectWeb-group11.git

---

## 1. Tổng Quan Dự Án

### 1.1 Dự án này là gì?
**Nông Trại Thú Ảo 3D** là một ứng dụng web game nuôi thú cưng ảo tương tác trực tiếp trên trình duyệt (Web-based 3D Virtual Pet Game), kết hợp đồ họa **3D thời gian thực (WebGL / Three.js)** với hệ thống **Backend quản lý dữ liệu chuẩn MVC (Laravel 13 + MySQL 8.0)**.

Người chơi tạo tài khoản, lựa chọn đồng hành cùng một trong **3 loài thú 3D** (**Bò Sữa**, **Cún Corgi**, **Mèo Mướp**), trực tiếp xoay/vuốt ve thú trong không gian 3D, chăm sóc các chỉ số sinh tồn theo thời gian thực, mua sắm vật phẩm bằng **Xu**, mở khóa phong cảnh/đồ trang trí/trang phục (Skin 3D) bằng **Kim cương**, điểm danh nhận thưởng hằng ngày, tham gia **4 mini-game** để kiếm tài nguyên và tranh hạng trên **Bảng xếp hạng Top 10**.

### 1.2 Mục tiêu & Điểm nổi bật
- **Trải nghiệm 3D mượt ngay trên trình duyệt:** Không cần cài đặt app ngoài; sử dụng mô hình `.glb` tích hợp hệ thống chuyển động (`Idle`, `Walk`, `Run`, `Jump`, `Eat`, `Sleep`...) chạy trên WebGL.
- **Vòng lặp gameplay hoàn chỉnh (Core Loop):** *Chăm sóc thú (giảm đói/sức khỏe/tinh thần theo thời gian) → Chơi 4 Mini-game kiếm Xu & XP → Mua thức ăn/thuốc/đồ chơi cất vào Túi đồ → Lên cấp & Tiến hóa thú → Điểm danh hằng ngày nhận Kim cương → Mở khóa Phong cảnh, Đồ trang trí & Skin 3D*.
- **Tính toàn vẹn dữ liệu & bảo mật:** Toàn bộ giao dịch tài nguyên (mua hàng, tiêu thụ vật phẩm, mở khóa, điểm danh) đều chạy trong **Database Transaction** kèm khóa dòng **`SELECT ... FOR UPDATE`** phía server để chống gian lận và tranh chấp dữ liệu đồng thời (race condition).
- **Phân quyền rõ ràng (`Khách` / `Người chơi` / `Quản trị viên`):** Tích hợp bộ công cụ **Admin** phục vụ kiểm thử nhanh và trình diễn đồ án trực tiếp (đổi giờ ngày/đêm, cộng tài nguyên, điểm danh liên tục, xem danh sách tài khoản, reset sạch tiến độ về ban đầu).

---

## 2. Kiến Trúc Hệ Thống Tổng Thể

Dự án áp dụng kiến trúc **Full-stack MVC tập trung trên cùng một Origin (`http://localhost:8080`)**:
- **Frontend tĩnh nằm trong `public/`** gồm 3 trang HTML (`index.html`, `select-pet.html`, `game.html`), CSS thuần tách module và JavaScript ES6+ Modules.
- **Backend Laravel 13** phục vụ toàn bộ API JSON dưới prefix `/api/*`, sử dụng **Session Cookie** (`credentials: 'same-origin'`) nên tránh hoàn toàn lỗi CORS và bảo mật tốt hơn lưu token thô ở `localStorage`.
- **Chiến lược lưu trữ hai lớp (Dual Persistence):** Dữ liệu chính lưu trên **MySQL 8.0** qua Eloquent ORM, kết hợp bộ đệm **`localStorage`** (`playerStorage.js`) giúp phản hồi giao diện tức thì và chống mất trạng thái khi mạng gián đoạn tạm thời.

```mermaid
flowchart LR
    subgraph Client["Trình duyệt (Frontend - public/)"]
        Pages["3 Trang HTML\nindex / select-pet / game"]
        State["GameState & Storage\n(gameState.js, playerStorage.js)"]
        UI["GameUI, Shop, Checkin\n(ui.js, shop.js, checkin.js)"]
        Engine3D["Three.js 0.170.0\n(PetScene3D, PetAnimator)"]
        Mini["4 Mini-game\nRunner / Flappy / Catcher / Memory"]
    end

    subgraph Server["Máy chủ Web (Apache + PHP 8.4 + Laravel 13)"]
        Router["routes/web.php\n19 API Endpoints"]
        MW["Middleware\nEnsureAdmin"]
        Ctrl["6 API Controllers\nAuth / Pet / Shop / Checkin / LB / Admin"]
        Cat["2 Support Catalogs\nDecorCatalog / CheckinCatalog"]
        ORM["9 Eloquent Models"]
    end

    subgraph DB["Cơ sở dữ liệu (Docker)"]
        MySQL[("MySQL 8.0\npet_game_db (9 bảng 3NF)")]
    end

    Pages --> UI
    UI <--> State
    State <--> Engine3D
    State <--> Mini
    State <-->|"fetch('/api/...')\nJSON + Session Cookie"| Router
    Router --> MW --> Ctrl
    Router --> Ctrl
    Ctrl --> Cat
    Ctrl --> ORM
    ORM <-->|"DB::transaction\nlockForUpdate()"| MySQL
```

---

## 3. Công Nghệ & Kỹ Thuật Sử Dụng

### 3.1 Frontend (Giao diện & Đồ họa 3D/2D)
| Công nghệ / Kỹ thuật | Phiên bản / Chi tiết | Vai trò trong dự án |
| :--- | :--- | :--- |
| **HTML5 & Semantic DOM** | 3 trang độc lập (`index.html`, `select-pet.html`, `game.html`) | Chia tách luồng Landing/Auth, chọn thú 3D và màn hình chơi chính full-viewport |
| **CSS3 thuần (Modular CSS)** | 5 file (`landing.css`, `select-pet.css`, `style.css`, `shop-bag.css`, `minigames.css`) | CSS Variables cho chế độ Sáng/Tối (`data-theme`), Flexbox/Grid, HUD bán trong suốt nổi trên sân 3D, hiệu ứng chuyển cảnh mượt |
| **JavaScript ES6+ Modules** | 18 file module, dùng `<script type="importmap">` | Kiến trúc hướng đối tượng (`class`, `#private` fields/methods), `async/await`, không cần công cụ build phức tạp |
| **Three.js + WebGL** | `0.170.0` (đóng gói nội bộ trong `public/assets/vendor/three/`) | Dựng sân chơi thú 3D, ánh sáng `HemisphereLight` + `DirectionalLight` đổ bóng mềm `PCFSoftShadowMap`, `ACESFilmicToneMapping`, không phụ thuộc CDN ngoài |
| **`GLTFLoader` & `AnimationMixer`** | Kèm helper dùng chung `petModelHelper.js` | Nạp và cache mô hình `.glb`, tự chuẩn hóa kích thước (`Box3`), bám đất `y = 0`, pha trộn mượt giữa các clip animation (`crossFade`) |
| **Three.js Raycaster** | Tích hợp trong `PetScene3D` | Xác định thao tác chạm/click trực tiếp lên mô hình 3D để vuốt ve thú, phân biệt rõ với thao tác kéo xoay 360° |
| **HTML5 Canvas 2D + Offscreen 3D Compositing** | Áp dụng trong `FarmCatcherGame` | Kết hợp sân chơi 2D Canvas mượt với renderer Three.js offscreen dựng trực tiếp mô hình thú 3D đội giỏ mây, va chạm chuẩn **AABB** |
| **Multi-layer Parallax Scrolling** | Áp dụng trong `FarmRunnerGame` & `FarmFlappyGame` | Cuộn nền 3 lớp tốc độ khác nhau (bầu trời, trung cảnh, mặt đường) giúp giảm chóng mặt và tạo chiều sâu 2.5D |
| **ZoomController (`zoomControl.js`)** | 3 mức `50% / 75% / 100%` | Căn chỉnh tỷ lệ khung hình full màn hình ổn định trên nhiều độ phân giải laptop/desktop |

### 3.2 Backend (Máy chủ & API)
| Công nghệ / Kỹ thuật | Phiên bản / Chi tiết | Vai trò trong dự án |
| :--- | :--- | :--- |
| **PHP** | `8.4` (Docker) / `^8.3` (Composer) + **PHP OPcache** | Thực thi xử lý phía server với OPcache tăng tốc biên dịch bytecode |
| **Laravel Framework** | `^13.17` | Kiến trúc MVC chuẩn, định tuyến API, xử lý request/response JSON, quản lý phiên đăng nhập |
| **Eloquent ORM & Query Builder** | 9 Models ánh xạ 9 bảng | Quản lý quan hệ bảng, truy vấn `JOIN` tối ưu cho Bảng xếp hạng Top 10 |
| **Xác thực & Bảo mật** | Laravel Session Cookie (`file` driver), `Hash::make` / `Hash::check` (bcrypt), Middleware `EnsureAdmin` | Đăng nhập an toàn, băm mật khẩu chuẩn bcrypt, phân quyền Admin chặt chẽ ngay từ tầng route & controller |
| **Giao dịch nguyên tử (ACID)** | `DB::transaction()` + `lockForUpdate()` | Chống trừ tiền âm, chống nhận quà điểm danh trùng lặp và đồng bộ đa bảng (`user_pets`, `pet_inventory`, `shop_transactions`, `user_unlocks`, `user_checkins`) |
| **Server-side Catalog Validation** | `DecorCatalog.php`, `CheckinCatalog.php`, bảng `shop_items` | Mọi mức giá Xu/Kim cương, phần thưởng điểm danh và quyền sở hữu đều kiểm tra ở server, không tin cậy dữ liệu client gửi lên |

### 3.3 Cơ Sở Dữ Liệu
- **Hệ quản trị:** **MySQL 8.0** (tương thích MariaDB 10.4+), engine **InnoDB**, bảng mã **`utf8mb4_unicode_ci`** hỗ trợ đầy đủ tiếng Việt có dấu.
- **Thiết kế:** Chuẩn hóa **3NF gồm 9 bảng**, đầy đủ khóa chính (`PRIMARY KEY`), khóa ngoại (`ON DELETE CASCADE` / `ON DELETE RESTRICT`), khóa duy nhất (`UNIQUE KEY`), ràng buộc miền giá trị (`CHECK`) và chỉ mục (`INDEX`) phục vụ truy vấn BXH & lịch sử giao dịch.

### 3.4 Quy Trình Tài Sản 3D (3D Assets Pipeline)
- **8 mô hình `.glb`** lưu trong `public/assets/models/`:
  - **4 model thú gốc:** `cow_lv1.glb` (Bò con), `cow_lv2.glb` (Bò trưởng thành), `corgi.glb` (Cún Corgi), `cat.glb` (Mèo Mướp).
  - **4 model Skin 3D:** `skins/bach_ho.glb` (Bạch Hổ), `skins/soi.glb` (Sói Xám), `skins/lon_rung.glb` (Heo Rừng), `skins/huyen_vu.glb` (Huyền Vũ).
- Tất cả model đều được xử lý chuẩn hóa kích thước, gắn hệ xương/animation và nạp thống nhất qua hàm `resolvePetModel()` + `loadPetGltf()` + `fitPetSize()` cho cả sân chơi chính lẫn các mini-game 3D.

### 3.5 Hạ Tầng Triển Khai (DevOps / Containerization)
- **Docker & Docker Compose** đóng gói thành 3 container độc lập:
  1. `pet-game-web` (`localhost:8080`): PHP 8.4 + Apache (`mod_rewrite`) + `pdo_mysql` + OPcache + Composer; script `docker-entrypoint.sh` tự sinh `.env`, cài `vendor/` và cấp quyền `storage/`.
  2. `pet-game-mysql` (`127.0.0.1:3307`): MySQL 8.0 tự động chạy `database.sql` khởi tạo 9 bảng, vật phẩm cửa hàng và tài khoản Admin mẫu; có `healthcheck`.
  3. `pet-game-phpmyadmin` (`localhost:8081`): Giao diện web quản trị cơ sở dữ liệu MySQL trực quan.
- Sử dụng named volumes (`mysql_data`, `laravel_vendor`, `laravel_storage`) giúp tối ưu tốc độ I/O trên Windows.

---

## 4. Mô Tả Chi Tiết Toàn Bộ Chức Năng

### 4.1 Trang Chủ & Quản Lý Tài Khoản (`public/index.html`)
- **Landing Page giới thiệu:** Trình bày tổng quan Nông Trại Thú Ảo 3D, nút kêu gọi hành động (CTA) mở nhanh modal Đăng nhập / Đăng ký hoặc vào thẳng game nếu đã có phiên đăng nhập.
- **Đăng ký tài khoản (`POST /api/register`):** Kiểm tra tên hiển thị (2–20 ký tự), email duy nhất, mật khẩu tối thiểu 6 ký tự (mã hóa bcrypt), tự động khởi tạo phiên đăng nhập.
- **Đăng nhập / Đăng xuất / Kiểm tra phiên (`POST /api/login`, `POST /api/logout`, `GET /api/me`):** Duy trì trạng thái đăng nhập bằng Session Cookie.
- **Tài khoản Admin mặc định:** `admin@farm.vn` / `admin123` (khởi tạo sẵn trong `database.sql` với `role = 'admin'`).

### 4.2 Màn Hình Chọn Thú Cưng 3D (`public/select-pet.html`)
- Cho phép lựa chọn **3 loài thú cưng**:
  1. **Bò Sữa (`cow`)** — Hiền lành, tiến hóa đổi hẳn mô hình 3D từ Bò con (`cow_lv1.glb`) lên Bò trưởng thành (`cow_lv2.glb`).
  2. **Cún Corgi (`dog`)** — Năng động, tiến hóa tăng kích thước và danh hiệu từ Cún con lên Cún trưởng thành.
  3. **Mèo Mướp (`cat`)** — Lanh lợi, tiến hóa từ Mèo con lên Mèo trưởng thành.
- **Xem trước 3D trực tiếp (`PreviewScene3D`):** Kéo xoay 360° mô hình ngay tại màn hình chọn thú, xem mô tả từng loài.
- **Tiến trình độc lập theo từng loài:** Bảng `user_pets` có ràng buộc `UNIQUE(user_id, pet_type)`, nên người chơi có thể nuôi song song cả 3 loài mà không ghi đè cấp độ, chỉ số, túi đồ hay kỷ lục của nhau.

### 4.3 Màn Hình Chơi Chính & Vòng Lặp Chăm Sóc 3D (`public/game.html`)
Màn hình chơi chính được thiết kế **full-viewport 3D** kết hợp lớp **HUD gọn gàng** không che khuất thú cưng:

1. **Thanh HUD phía trên:**
   - **Góc trái:** Tên tài khoản đang đăng nhập kèm huy hiệu `ADMIN` (nếu là quản trị viên).
   - **Góc phải:**
     - **Đồng hồ game:** Hiển thị `Ngày X • HH:MM • Ban ngày / Hoàng hôn / Ban đêm` (tỷ lệ **1 giây thực = 1 phút game**, tức **24 phút thực = 1 ngày game**). Bầu trời và ánh sáng sân tự động chuyển mượt giữa 3 lớp nền Ngày / Hoàng hôn / Đêm theo giờ thực tế trong game.
     - **Ví Xu (`coins`):** Kèm nút `+` mở nhanh cửa sổ **Mini-game** để kiếm thêm Xu.
     - **Ví Kim cương (`diamonds`):** Kèm nút `+` mở nhanh cửa sổ **Điểm danh** để nhận Kim cương.
     - **Nút Cài đặt (`⚙ CÀI ĐẶT`):** Mở bảng tùy chỉnh và khu vực Admin.
   - **Banner Sự kiện góc trên phải (ngay dưới nút Cài đặt):** Hiển thị banner **Sự kiện 7 ngày** có chấm đỏ thông báo khi còn lượt điểm danh, hỗ trợ tự động chuyển vòng nếu có nhiều sự kiện.
2. **Bảng chỉ số HUD bên trái:**
   - **Level & XP:** Tích lũy XP từ cho ăn, chăm sóc và mini-game; mỗi lần lên cấp thưởng `+50 Xu`, tăng ngưỡng `xpToNext` theo hệ số `×1.35`; đạt **Level 2** kích hoạt hiệu ứng **Tiến hóa**.
   - **Sức khỏe (`health`, 0–100%)**, **Độ no (`hunger`, 0–100%)**, **Tinh thần (`mood`, 0–100%)**: Tự động suy giảm dần theo thời gian thực để người chơi phải quay lại chăm sóc; kèm hộp cảnh báo trạng thái (ví dụ đói bụng, sức khỏe thấp cần dùng Vitamin, hoặc trời tối thú buồn ngủ).
3. **Tương tác 3D trực tiếp trên sân chơi (`PetScene3D`):**
   - **Kéo xoay 360°** để quan sát thú cưng từ mọi góc độ.
   - **Chạm/click vào thú** (Raycaster) để vuốt ve, kích hoạt chuyển động vui mừng & chữ bay hiệu ứng.
   - **Hành vi tự nhiên (Idle Wander):** Thú tự do đi lại trong vùng an toàn (`walkBounds`) thiết kế riêng cho từng phong cảnh (ví dụ bến gỗ ven biển giới hạn bề ngang hẹp để thú không đi xuống nước), nghỉ ngơi, hoặc buồn ngủ/phát hiệu ứng `Zzz` vào ban đêm.
4. **Thanh 5 nút chức năng chính ở góc dưới bên phải:**
   - **CHO ĂN:** Khi bấm vào, nút mở rộng tại chỗ thành **khay chọn thức ăn** (ẩn tạm 4 nút còn lại) hiển thị các loại thức ăn đang có trong Túi đồ (`Thức ăn hạt`, `Cỏ tươi`) kèm số lượng để người chơi chọn đúng món muốn cho ăn — không còn bị khóa hồi chiêu 20 giây gây khó chịu.
   - **CHƠI:** Mở cổng chọn 4 Mini-game và Bảng xếp hạng Top 10.
   - **TÚI ĐỒ:** Quản lý vật phẩm tiêu thụ & trang trí/skin đã sở hữu.
   - **CỬA HÀNG:** Mua vật phẩm (Xu), mở khóa Phong cảnh / Đồ trang trí / Trang phục (Kim cương).
   - **ĐIỂM DANH:** Mở cửa sổ Điểm danh 30 ngày (kèm chấm đỏ báo còn lượt nhận).

### 4.4 Hệ Thống Kinh Tế Kép, Cửa Hàng & Túi Đồ
Dự án tách bạch rõ **2 đơn vị tiền tệ** để cân bằng gameplay:
- **Xu (`coins`):** Kiếm từ chơi 4 Mini-game, lên cấp (`+50 Xu`) và Điểm danh → Dùng để mua **Vật phẩm tiêu thụ**.
- **Kim cương (`diamonds`):** Nhận từ Điểm danh 7 ngày, Điểm danh 30 ngày (và khởi tạo 5 KC) → Dùng để mở khóa vĩnh viễn **Phong cảnh**, **Đồ trang trí** và **Trang phục (Skin 3D)**.

#### A. Vật phẩm tiêu thụ (Mua bằng Xu — lưu vào Túi đồ)
| Mã | Tên vật phẩm | Nhóm | Giá (Xu) | Tác dụng khi sử dụng |
| :--- | :--- | :--- | :---: | :--- |
| `food` | Thức ăn hạt | Thức ăn | `10 Xu` | `+15` Độ no, `+5` Sức khỏe, `+15` XP *(tặng sẵn 5 gói khởi đầu)* |
| `grass` | Cỏ tươi | Thức ăn | `20 Xu` | `+25` Độ no, `+5` Sức khỏe, `+30` XP |
| `vitamin` | Thuốc bổ Vitamin | Thuốc | `35 Xu` | `+30` Sức khỏe, `+5` Tinh thần, `+40` XP |
| `ball` | Bóng đồ chơi | Đồ chơi | `30 Xu` | `-5` Độ no, `+30` Tinh thần, `+50` XP |

#### B. Phong cảnh (9 mẫu — Mở khóa bằng Kim cương)
`Đồng cỏ` (Miễn phí), `Vườn hoa` (10 KC), `Đồng tuyết` (14 KC), `Chuồng gỗ` (18 KC), `Vườn Anh Đào` (20 KC), `Sân bay` (22 KC), `Rừng Lá Thu` (25 KC), `Bến gỗ ven biển` (28 KC), `Nhà Cây Cổ Tích` (35 KC).

#### C. Đồ trang trí đặt trên sân (5 mẫu — Mở khóa bằng Kim cương)
`Chậu hoa gỗ` (8 KC), `Cụm nấm rừng` (10 KC), `Cối xay gió gỗ` (12 KC), `Đèn lồng sân vườn` (14 KC), `Nhà chim gỗ` (16 KC). Có thể bật/tắt linh hoạt từng món trên sân chơi.

#### D. Trang phục / Skin 3D (4 mẫu — Mở khóa bằng Kim cương hoặc nhận từ Điểm danh)
| Mã Skin | Tên hiển thị | Dành cho thú | Giá mở khóa | Nguồn nhận miễn phí |
| :--- | :--- | :--- | :---: | :--- |
| `cat_white_tiger` | **Bạch Hổ** | Mèo Mướp (`cat`) | `45 KC` | Điểm danh Tháng — **Ngày 30** |
| `dog_wolf` | **Sói Xám** | Cún Corgi (`dog`) | `35 KC` | Điểm danh Tháng — **Ngày 25** |
| `cow_boar` | **Heo Rừng** | Bò Sữa (`cow`) | `35 KC` | Mở khóa trong Cửa hàng |
| `cow_black_tortoise` | **Huyền Vũ** | Bò Sữa (`cow`) | `50 KC` | Mở khóa trong Cửa hàng |

> Người chơi có thể **mặc hoặc tháo Skin bất cứ lúc nào** (`POST /api/shop/equip-skin`) để quay lại ngoại hình thú cưng gốc ban đầu.

#### E. Túi đồ 20 ô (Inventory Modal)
- **Tab Vật phẩm:** Hiển thị lưới 20 ô với bộ lọc (`Tất cả`, `Thức ăn`, `Thuốc`, `Đồ chơi`), chỉ hiện các vật phẩm có số lượng `> 0`, bấm vào từng ô để xem thông tin chi tiết và bấm **Cho ăn / Sử dụng** ngay lập tức.
- **Tab Trang trí đã có:** Cho phép chuyển đổi nhanh Phong cảnh, bật/tắt Đồ trang trí và mặc/tháo Skin đã mở khóa mà **vẫn giữ nguyên cửa sổ** để người chơi thử phối cảnh liên tục.

### 4.5 Hệ Thống Điểm Danh (Retention System)
- **Điểm danh Sự kiện 7 ngày** *(mở qua Banner góc trên phải)*:
  - Tích lũy 7 mốc quà tăng dần (tổng **29 Kim cương** + Xu + Thức ăn/Cỏ/Vitamin/Bóng).
  - **Ngày 7 (Siêu Quà):** `10 KC + 150 Xu + 3 Thức ăn + 2 Vitamin`.
- **Điểm danh Tháng 30 ngày** *(mở qua nút `ĐIỂM DANH`)*:
  - Tích lũy 30 ngày trong tháng (không ép chuỗi liên tiếp để tạo trải nghiệm thoải mái).
  - **3 mốc quà đặc biệt:**
    - **Ngày 15:** `8 KC + 3 Vitamin + 2 Bóng`
    - **Ngày 25:** `10 KC + Skin Sói Xám` (tự động mở khóa vĩnh viễn vào `user_unlocks`)
    - **Ngày 30:** `15 KC + Skin Bạch Hổ` (tự động mở khóa vĩnh viễn vào `user_unlocks`)
- Hỗ trợ hiển thị ảnh nhiều quà xếp lớp đẹp mắt, cho phép bấm xem trước các ô chưa điểm danh, đồng bộ trạng thái `"Điểm danh"` / `"Đã điểm danh"` theo múi giờ `Asia/Ho_Chi_Minh`.

### 4.6 Hệ Thống 4 Mini-game & Bảng Xếp Hạng Top 10
Tất cả mini-game đều ghi nhận kỷ lục vào bảng `minigame_records`, tự động cập nhật phần thưởng **Xu, XP, Tinh thần** (tiêu hao nhẹ **Độ no**) và hiển thị cửa sổ tổng kết lượt chơi trực quan (có nhãn `KỶ LỤC MỚI!` khi phá kỷ lục).

| # | Tên Mini-game | Công nghệ | Luật chơi & Cơ chế nổi bật |
| :-: | :--- | :--- | :--- |
| 1 | **Nông Trại Vượt Rào** (`FarmRunnerGame`) | Three.js 2.5D + Parallax 3 lớp | Endless Runner điều khiển thú 3D (đúng cấp độ/skin đang mặc) nhảy vượt kiện rơm/hàng rào bằng `Space` / `↑` / chạm màn hình, nhặt Xu, tốc độ tăng dần từ `6.2` đến `11.0`, có hiệu ứng nén giãn (*squash & stretch*). |
| 2 | **Bay Qua Nông Trại** (`FarmFlappyGame`) | Three.js 2.5D + Phụ kiện 3D gắn động | Thú cưng 3D được gắn thêm **cánh máy bay và chong chóng quay**; bấm nhảy để vỗ cánh giữ độ cao bay qua các khe cổng nông trại và nhặt xu trên không. |
| 3 | **Hứng Cỏ Vàng** (`FarmCatcherGame`) | Canvas 2D + Offscreen 3D Pet + AABB | Thời lượng **45 giây**; điều khiển thú cưng 3D đội giỏ mây di chuyển trái/phải (phím hoặc kéo chuột/chạm) hứng bó cỏ (`+10` điểm), lúa mạch vàng (`+20` điểm), combo điểm và né **quả bom** (`-10` điểm và **trừ ngay 3 giây** thời gian). |
| 4 | **Lật Thẻ Nông Trại** (`FarmMemoryGame`) | DOM 3D Flip CSS + Fisher-Yates Shuffle | Lưới **4×3 (12 thẻ / 6 cặp thú nông trại)** trong **60 giây**; ghi nhận **kỷ lục thời gian hoàn thành nhanh nhất** (giây) để đua Top. |

- **Bảng xếp hạng Top 10 (`GET /api/leaderboard`):** Gồm 4 tab riêng cho 4 mini-game, luôn giữ bố cục đủ **10 dòng** (hiện hạng 1–3 nổi bật + tên người chơi + loài thú + điểm/thời gian + số lượt chơi) và nút **Cập nhật** tải dữ liệu mới nhất từ MySQL.

### 4.7 Cài Đặt & Khu Vực Quản Trị Viên (Admin Panel)
- **Tiện ích chung cho mọi người chơi:**
  - Chuyển đổi giao diện **Sáng / Tối** (`ui_theme`, đồng bộ DB).
  - Điều chỉnh tỷ lệ thu phóng màn hình (`50% / 75% / 100%`).
  - Nút **Đổi thú cưng** (quay về `select-pet.html`) và **Đăng xuất**.
- **Đặc quyền riêng của tài khoản `ADMIN` (bảo vệ bởi `EnsureAdmin` Middleware):**
  - **Điều khiển thời gian nhanh (`/api/admin/time`):** Chuyển ngay sang `Tự động`, `Ban ngày`, `Hoàng hôn`, `Ban đêm` hoặc đặt ngày/giờ tùy ý để trình diễn hiệu ứng ánh sáng và hành vi ngủ.
  - **Bơm tài nguyên & phục hồi nhanh (`/api/admin/grant`):** Cộng nhanh Xu, Kim cương, XP (tự động tính lên cấp & tiến hóa) hoặc hồi đầy 100% chỉ số + thức ăn.
  - **Điểm danh không giới hạn ngày (`/api/admin/checkin-next-day` & logic trong `CheckinController`):** Cho phép Admin điểm danh liên tiếp các mốc 7 ngày và 30 ngày trong cùng một buổi demo.
  - **Quản lý danh sách người dùng (`/api/admin/users`):** Xem toàn bộ tài khoản đã đăng ký, email, vai trò, thú đang chọn và ngày tạo.
  - **Reset toàn bộ game về ban đầu (`/api/admin/reset-game`):** Xóa sạch tiến độ, túi đồ, trang trí, mở khóa và điểm danh của tài khoản Admin trong một transaction duy nhất để khởi chạy demo lại từ Level 1.

---

## 5. Thiết Kế Cơ Sở Dữ Liệu (MySQL 8.0 — 9 Bảng 3NF)

Toàn bộ lược đồ nằm tại [database.sql](file:///c:/Users/MSI/Downloads/pet-game-3d-v7/pet-game/database.sql):

| STT | Tên bảng | Khóa chính & Ràng buộc chính | Vai trò lưu trữ |
| :-: | :--- | :--- | :--- |
| 1 | `users` | `PK(id)`, `UK(email)`, `ENUM role` | Thông tin tài khoản, mật khẩu băm, vai trò `user`/`admin`, thú đang chọn, giao diện `light`/`dark` |
| 2 | `user_pets` | `PK(id)`, `FK(user_id)`, `UK(user_id, pet_type)` | Toàn bộ chỉ số chăm sóc (`level`, `xp`, `health`, `hunger`, `mood`), `coins`, `diamonds`, đồng hồ game, `landscape`, `equipped_skin` |
| 3 | `pet_decors` | `PK(pet_id, decor_code)`, `FK(pet_id)` | Danh sách các món đồ trang trí đang bật hiển thị trên sân của từng thú |
| 4 | `shop_items` | `PK(item_code)` | Danh mục 4 vật phẩm tiêu thụ chuẩn hóa (tên, giá Xu, chỉ số cộng thêm, XP) |
| 5 | `shop_transactions` | `PK(id)`, `FK(pet_id)`, `FK(item_code)` | Lịch sử hóa đơn mua vật phẩm (phục vụ đối soát và kiểm tra giao dịch) |
| 6 | `pet_inventory` | `PK(pet_id, item_code)`, `FK(pet_id)`, `FK(item_code)` | Số lượng tồn kho từng loại vật phẩm trong Túi đồ của từng thú |
| 7 | `user_unlocks` | `PK(id)`, `FK(user_id)`, `UK(user_id, item_type, item_code)` | Danh sách Phong cảnh, Đồ trang trí & Skin 3D người chơi đã mở khóa vĩnh viễn |
| 8 | `minigame_records` | `PK(id)`, `FK(pet_id)`, `UK(pet_id, game_code)`, `INDEX leaderboard` | Kỷ lục điểm cao nhất (`runner`, `catcher`, `flappy`), thời gian nhanh nhất (`memory`) và tổng lượt chơi |
| 9 | `user_checkins` | `PK(user_id)`, `FK(user_id)` | Tiến độ Điểm danh Sự kiện 7 ngày (`event_streak`, `event_last_date`) và Điểm danh Tháng (`month_key`, `month_count`, `month_last_date`) |

---

## 6. Danh Sách Đầy Đủ 19 API Endpoints

Định nghĩa tại [routes/web.php](file:///c:/Users/MSI/Downloads/pet-game-3d-v7/pet-game/routes/web.php):

| Nhóm | Method | Endpoint | Quyền | Controller@Method | Chức năng |
| :--- | :-: | :--- | :-: | :--- | :--- |
| **Auth** | `POST` | `/api/register` | Công khai | `AuthController@register` | Đăng ký tài khoản mới & tạo session |
| | `POST` | `/api/login` | Công khai | `AuthController@login` | Đăng nhập & xác thực mật khẩu bcrypt |
| | `POST` | `/api/logout` | Công khai | `AuthController@logout` | Hủy phiên đăng nhập |
| | `GET` | `/api/me` | Công khai | `AuthController@me` | Lấy thông tin người dùng hiện tại |
| **Pet** | `POST` | `/api/select-pet` | User | `PetController@selectPet` | Chọn loài thú & khởi tạo hồ sơ thú nếu chưa có |
| | `GET` | `/api/progress` | User | `PetController@getProgress` | Tải toàn bộ tiến trình thú, túi đồ, mở khóa, kỷ lục |
| | `POST` | `/api/progress` | User | `PetController@saveProgress` | Đồng bộ chỉ số, đồng hồ, trang trí, giao diện & kỷ lục mini-game |
| **Shop & Bag** | `POST` | `/api/shop/buy` | User | `ShopController@buy` | Mua vật phẩm bằng Xu → cộng vào `pet_inventory` & ghi hóa đơn |
| | `POST` | `/api/inventory/use` | User | `ShopController@useItem` | Tiêu thụ 1 vật phẩm trong Túi đồ → cộng chỉ số/XP/lên cấp |
| | `POST` | `/api/shop/unlock` | User | `ShopController@unlock` | Mở khóa Phong cảnh / Đồ trang trí / Skin bằng Kim cương |
| | `POST` | `/api/shop/equip-skin` | User | `ShopController@equipSkin` | Mặc Skin đã sở hữu hoặc tháo về thú gốc (`skinCode: null`) |
| **Check-in** | `GET` | `/api/checkin` | User | `CheckinController@status` | Lấy trạng thái & danh sách quà Điểm danh 7 ngày / 30 ngày |
| | `POST` | `/api/checkin/claim` | User | `CheckinController@claim` | Nhận quà điểm danh hôm nay (Xu, KC, vật phẩm, Skin) |
| **Ranking** | `GET` | `/api/leaderboard` | Công khai | `LeaderboardController@index` | Trả về Top 10 bảng xếp hạng của 4 mini-game |
| **Admin** | `POST` | `/api/admin/time` | **Admin** | `AdminController@setTime` | Đổi buổi (Ngày/Hoàng hôn/Đêm) hoặc đặt ngày/giờ game |
| | `POST` | `/api/admin/grant` | **Admin** | `AdminController@grant` | Cộng nhanh Xu, Kim cương, XP hoặc hồi 100% chỉ số |
| | `POST` | `/api/admin/checkin-next-day` | **Admin** | `AdminController@advanceCheckinDay` | Giả lập sang ngày điểm danh tiếp theo |
| | `POST` | `/api/admin/reset-game` | **Admin** | `AdminController@resetGame` | Reset sạch toàn bộ tiến độ game của Admin về trạng thái khởi đầu |
| | `GET` | `/api/admin/users` | **Admin** | `AdminController@users` | Xem danh sách tất cả tài khoản đã đăng ký |

---

## 7. Cấu Trúc Thư Mục & Ánh Xạ Module Mã Nguồn

```text
pet-game/
├── app/
│   ├── Http/
│   │   ├── Controllers/Api/
│   │   │   ├── AuthController.php          # Xác thực tài khoản & session
│   │   │   ├── PetController.php           # Chọn thú & tải/lưu tiến trình
│   │   │   ├── ShopController.php          # Mua Xu, dùng Túi đồ, mở khóa KC, mặc Skin
│   │   │   ├── CheckinController.php       # Điểm danh 7 ngày & 30 ngày
│   │   │   ├── LeaderboardController.php   # Bảng xếp hạng Top 10 (4 mini-game)
│   │   │   └── AdminController.php         # Công cụ quản trị & demo
│   │   └── Middleware/
│   │       └── EnsureAdmin.php             # Chặn truy cập trái phép vào /api/admin/*
│   ├── Models/                             # 9 Eloquent Models ánh xạ 9 bảng MySQL
│   │   ├── User.php, UserPet.php, PetDecor.php, PetInventory.php,
│   │   ├── ShopItem.php, ShopTransaction.php, MinigameRecord.php,
│   │   └── UserUnlock.php, UserCheckin.php
│   └── Support/
│       ├── DecorCatalog.php                # Bảng giá Kim cương: 9 phong cảnh, 5 đồ trang trí, 4 skin
│       └── CheckinCatalog.php              # Cấu hình phần thưởng 7 ngày & 30 ngày
├── routes/web.php                          # Khai báo trang chủ & 19 API routes
├── database.sql                            # Lược đồ 9 bảng MySQL + seed Admin & shop_items
├── public/
│   ├── index.html                          # Landing Page + Modal Đăng nhập / Đăng ký
│   ├── select-pet.html                     # Màn hình chọn 3 thú cưng 3D
│   ├── game.html                           # Màn hình chơi chính + 10 modal + 4 mini-game
│   ├── css/                                # 5 stylesheet tách module
│   │   └── landing.css, select-pet.css, style.css, shop-bag.css, minigames.css
│   ├── js/                                 # 18 module ES6+
│   │   ├── landing.js, selectPet.js, main.js         # Entry points 3 trang
│   │   ├── authStorage.js, playerStorage.js          # Gọi Auth API & local cache
│   │   ├── gameState.js                              # Trạng thái trung tâm & đồng bộ API
│   │   ├── petCatalog.js, decorCatalog.js            # Danh mục thú, phong cảnh, trang trí, skin
│   │   ├── scene3d.js, petModelHelper.js             # Engine 3D sân chính & PetAnimator
│   │   ├── ui.js, shop.js, checkin.js, zoomControl.js# Render HUD, Shop/Túi đồ, Điểm danh, Zoom
│   │   └── farmRunner.js, farmFlappy.js, farmCatcher.js, farmMemory.js  # 4 Mini-game
│   └── assets/                             # Hình nền, icon, ảnh thẻ, 8 model .glb, Three.js 0.170.0
├── srs/                                    # Tài liệu đặc tả, kế hoạch & mô tả dự án
├── Dockerfile, docker-compose.yml, docker-entrypoint.sh
└── composer.json                           # Khai báo phụ thuộc PHP/Laravel 13
```

---

## 8. Hướng Dẫn Khởi Chạy Nhanh & Tài Liệu Liên Quan

### Khởi chạy bằng Docker Compose (1 lệnh duy nhất)
```bash
docker compose up -d --build
```
- **Website Game:** `http://localhost:8080`
- **phpMyAdmin:** `http://localhost:8081` (`petuser` / `petpass123`)
- **MySQL Host:** `127.0.0.1:3307` (Database: `pet_game_db`)
- **Tài khoản Admin thử nghiệm:** `admin@farm.vn` / `admin123`

### Bộ sơ đồ thiết kế đi kèm
Danh mục đầy đủ **8 sơ đồ PNG độ phân giải cao (ERD, Use Case, Class Backend/Frontend, Sequence, Site Map)** đã được đối chiếu theo đúng mã nguồn này tại [TODO_DIAGRAMS.md](file:///c:/Users/MSI/Downloads/pet-game-3d-v7/pet-game/srs/TODO_DIAGRAMS.md) và lưu trong thư mục `C:\Users\MSI\Downloads\pet-game-diagrams\`.

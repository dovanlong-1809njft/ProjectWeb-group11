# Kế hoạch bổ sung Tiền tệ Kim cương, Điểm danh & Trang phục (Skin 3D) — Nông Trại Thú Ảo 3D

> Mục tiêu: Tạo vòng lặp giữ chân người chơi hằng ngày (Daily Retention) thông qua đơn vị tiền tệ thứ hai (**Kim cương**), hệ thống **Điểm danh 7 ngày / 30 ngày** và bộ **Trang phục (Skin 3D)** có thể tháo/mặc linh hoạt bất cứ lúc nào.

---

## 1. Hệ thống 2 đơn vị tiền tệ (Xu & Kim cương)

### Quy tắc tách bạch vai trò
| Đơn vị | Nguồn kiếm | Phạm vi sử dụng |
|---|---|---|
| **🪙 Xu (`coins`)** | Chơi 4 Mini-game, tăng cấp Level, quà điểm danh | Mua **Vật phẩm tiêu hao** (`Thức ăn hạt`, `Cỏ tươi`, `Thuốc bổ Vitamin`, `Bóng đồ chơi`) để chăm sóc thú |
| **💎 Kim cương (`diamonds`)** | **Điểm danh hằng ngày**, Sự kiện 7 ngày, các mốc Tháng | Mở khóa **Phong cảnh**, **Đồ trang trí** và **Trang phục (Skin 3D)** |

### Hiển thị trên HUD chính
- Đặt pill **`💎 N`** ngay cạnh pill **`🪙 N Xu`** trên thanh HUD góc trên phải màn hình chơi game chính.

---

## 2. Định giá lại Phong cảnh, Đồ trang trí & Trang phục theo Kim cương (`💎`)

### A. Đồ trang trí (`DECOR_OBJECTS`)
- Chậu hoa gỗ (`flowers`): **`8 💎`**
- Cụm nấm rừng (`mushroom`): **`10 💎`**
- Cối xay gió gỗ (`windmill`): **`12 💎`**
- Đèn lồng sân vườn (`lantern`): **`14 💎`**
- Nhà chim gỗ (`birdhouse`): **`16 💎`**

### B. Phong cảnh (`LANDSCAPES`)
- Đồng cỏ (`meadow`): **`0 💎`** *(mở sẵn mặc định)*
- Vườn hoa (`garden`): **`10 💎`**
- Đồng tuyết (`snowfield`): **`14 💎`**
- Chuồng gỗ (`barn`): **`18 💎`**
- Vườn Anh Đào (`sakura`): **`20 💎`**
- Sân bay (`airport`): **`22 💎`**
- Rừng Lá Thu (`autumn`): **`25 💎`**
- Bến gỗ ven biển (`seaside`): **`28 💎`**
- Nhà Cây Cổ Tích (`treehouse`): **`35 💎`**

### C. Trang phục / Skin 3D (`SKINS` — Tab mới)
- Skin bán thường trong Shop: **`30 – 50 💎`**
- Skin hiếm sự kiện / Điểm danh *(ví dụ Mèo con → **Bạch Hổ Hồng Hoang**)*: Nhận ở mốc điểm danh đặc biệt (hoặc mở bán giới hạn bằng Kim cương).

---

## 3. Hệ thống Điểm danh (Check-in 7 ngày Sự kiện & Tháng 30 ngày)

### Giao diện & Trải nghiệm
- Thêm nút **`📅 ĐIỂM DANH`** trên thanh HUD góc trên (hiển thị **chấm đỏ nhấp nháy** khi hôm nay chưa nhận quà).
- Mở modal gồm **2 Tab**:

#### Tab 1 — Sự kiện 7 ngày (Chuỗi 7 ngày)
- **Ngày 1:** `2 💎` + `50 Xu`
- **Ngày 2:** `3 Thức ăn hạt` + `2 💎`
- **Ngày 3:** `3 💎` + `80 Xu`
- **Ngày 4:** `2 Cỏ tươi` + `3 💎`
- **Ngày 5:** `4 💎` + `1 Thuốc bổ Vitamin`
- **Ngày 6:** `5 💎` + `1 Bóng đồ chơi`
- **Ngày 7 (Mốc đặc biệt):** `10 💎` + **Trang trí / Vật phẩm đặc biệt hoặc Skin tân thủ**
*(Tổng tuần sự kiện nhận khoảng `29 💎` — đủ để người chơi mới trải nghiệm mở khóa ngay món phong cảnh & đồ trang trí đầu tiên trong tuần đầu.)*

#### Tab 2 — Điểm danh Tháng (1 → 30 ngày)
- **Cơ chế tích lũy trong tháng:** Tính theo tổng số ngày đã điểm danh trong tháng (không bị mất sạch tiến trình nếu người chơi lỡ quên 1 ngày).
- **Ngày thường:** Xen kẽ `1 💎` hoặc `2 💎` kèm `Xu` / `Thức ăn` / `Cỏ tươi`.
- **Các mốc đặc biệt bắt buộc nổi bật:**
  - **Ngày 15:** `8 💎` + gói quà chăm sóc (`3 Vitamin + 2 Bóng đồ chơi`).
  - **Ngày 25:** `10 💎` + **Skin thú đặc biệt (Mốc 1)**.
  - **Ngày 30:** `15 💎` + **Skin huyền thoại (Mốc 2 — ví dụ Bạch Hổ Hồng Hoang)**.

---

## 4. Trang phục (Skin 3D) & Cơ chế Tháo / Mặc linh hoạt

- **Quy tắc quan trọng:** Người chơi **luôn giữ bản thú gốc ban đầu** (Ví dụ: Mèo cam gốc) ở ô *"Mặc định (Thú gốc)"*.
- Trong mục **Shop → Trang phục** và **Túi đồ → Trang phục đã có**:
  - Chưa sở hữu → Hiện giá **`XX 💎`** (hoặc nhãn *"Nhận tại Điểm danh Ngày ...*" nếu là skin sự kiện).
  - Đã sở hữu nhưng chưa mặc → Nút **`Mặc trang phục`** (`equipped_skin = '<skin_code>'`).
  - Đang mặc → Nút **`Tháo về thú gốc`** (`equipped_skin = NULL`) để quay lại ngoại hình thú ban đầu chỉ với 1 bấm, không mất dữ liệu hay cấp độ của thú.
- **Đồng bộ hiển thị 3D:** Khi đổi `equippedSkin`, cả **Sân chơi chính 3D** (`scene3d.js`) lẫn **3 Mini-game 3D** (`farmRunner.js`, `farmFlappy.js`, `farmCatcher.js`) đều tự động dùng chung file `.glb` của Skin thông qua `petCatalog.js` và `petModelHelper.js`.
- **Chuẩn asset `.glb` Skin mới:** Giữ cùng tên các clip animation (`Creature_Idle`, `Creature_Walk`, `Creature_Trot`, `Creature_Eat`, `Creature_Sleep`, `Creature_Jump`, `Creature_Hit`).

---

## 5. Danh sách hạng mục kỹ thuật cần làm khi triển khai

### A. Database & Backend Laravel (`database.sql`, `app/`)
- [ ] Bổ sung cột `diamonds` (tài khoản/thú) và cột `equipped_skin` (nullable) vào bảng `user_pets` (hoặc `users` tùy phạm vi chia sẻ Kim cương/Skin theo tài khoản).
- [ ] Thêm bảng `user_checkins` (lưu `user_id`, `event_streak`, `event_last_date`, `month_key`, `month_count`, `month_last_date`).
- [ ] Mở rộng `user_unlocks.item_type` hỗ trợ thêm giá trị `'skin'`.
- [ ] Cập nhật `DecorCatalog.php` định giá lại Phong cảnh / Đồ trang trí theo Kim cương và bổ sung danh mục Skin.
- [ ] Cập nhật `ShopController`:
  - `buy`: giữ ràng buộc **chỉ dùng Xu (`coins`)** mua vật phẩm tiêu hao.
  - `unlock`: chuyển sang **dùng Kim cương (`diamonds`)** để mở khóa `landscape`, `decor`, `skin`.
  - Thêm `equipSkin`: cho phép mặc skin đã sở hữu hoặc truyền `null` để **tháo skin về thú gốc**.
- [ ] Thêm `CheckinController` (`GET /api/checkin`, `POST /api/checkin/claim`) xử lý nhận thưởng Tab 7 ngày & Tab Tháng.
- [ ] Cập nhật `AdminController`: thêm nút test **`+20 💎 Kim cương`** và **`Giả lập qua ngày điểm danh tiếp theo`** để phục vụ kiểm thử & demo vấn đáp nhanh trong 10 phút.

### B. Frontend (`public/game.html`, `public/css/`, `public/js/`)
- [ ] Thêm pill hiển thị `💎` (`assets/items/diamond.png`), cập nhật icon Xu (`assets/items/coins.png`) và nút `ĐIỂM DANH` (`assets/items/checkin.png`, kèm chấm đỏ thông báo chưa nhận hôm nay) trên HUD chính.
- [ ] Xây dựng Modal Điểm danh 2 tab bám sát giao diện mẫu:
  - **Tab Điểm danh 7 ngày:** Lưới 4 cột (`Ngày 1–4` hàng trên; `Ngày 5–6` + ô **`Ngày 7 • QUÀ ĐẶC BIỆT`** rộng 2 cột phát sáng vàng hàng dưới), con dấu `ĐÃ NHẬN ✓`, viền sáng `HÔM NAY`, nhãn khóa `🔒 Ngày mai / Chưa mở`, nút vàng lớn `ĐIỂM DANH NGAY`.
  - **Tab Điểm danh 30 ngày:** Lưới **6 cột × 5 hàng = 30 ô**, nổi bật các mốc `Ngày 15`, `Ngày 25`, `Ngày 30`, icon đồng bộ từ `assets/items/` (`diamond.png`, `coins.png`, `food.png`, `grass.png`, `vitamin.png`, `ball.png`, `giftbox.png`).
- [ ] Thêm tab **Trang phục** vào **Shop** và **Túi đồ** hỗ trợ nút **Mua (`💎`) / Mặc / Tháo về thú gốc**.
- [ ] Cập nhật `petCatalog.js` & `gameState.js` map `equippedSkin` sang đường dẫn model `.glb` cho `scene3d.js`, `farmRunner.js`, `farmFlappy.js`, `farmCatcher.js`.
- [ ] Đồng bộ nút Admin Test Kim cương + Điểm danh trong modal Cài đặt.

### C. Asset đã chuẩn bị sẵn (`public/assets/items/`)
- [x] `diamond.png` — Icon Kim cương (`280×280` nền trong suốt)
- [x] `coins.png` — Icon Túi xu vàng (`280×280` nền trong suốt)
- [x] `giftbox.png` — Icon Hộp quà mốc đặc biệt (`280×280` nền trong suốt)
- [x] `checkin.png` — Icon Lịch gỗ điểm danh (`280×280` nền trong suốt)

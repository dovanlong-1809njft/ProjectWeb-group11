# Kế hoạch Vẽ Sơ đồ cho Báo cáo & SRS (Đã hoàn thành)

> Toàn bộ sơ đồ dưới đây đã được đối chiếu trực tiếp với mã nguồn thực tế (`database.sql`, `routes/web.php`, `app/Models/`, `app/Http/Controllers/Api/`, `app/Support/`, `public/js/`, `public/*.html`) và xuất thành **8 ảnh PNG độ phân giải cao (2x DPI)** lưu tại `C:\Users\MSI\Downloads\pet-game-diagrams\`.

---

## Danh sách 8 Sơ đồ đã xuất bản (mỗi ảnh 1 sơ đồ riêng biệt)

1. **Sơ đồ ERD (Entity-Relationship Diagram — Thực thể kết hợp):**
   - [x] `01_ERD_Tong_Quan_9_Bang.png` — Thể hiện đầy đủ **9 bảng MySQL** thực tế (`users`, `user_pets`, `pet_decors`, `pet_inventory`, `shop_items`, `shop_transactions`, `minigame_records`, `user_unlocks`, `user_checkins`) kèm `PK`, `FK`, `UK`, ràng buộc `CASCADE`/`RESTRICT` và ký hiệu Crow's-Foot.
   - [x] `02_ERD_Chi_Tiet_He_Thong_Shop_Checkin_Minigame.png` — Sơ đồ ERD phân cụm 4 phân hệ nghiệp vụ (Tài khoản & Điểm danh, Nuôi thú 3D & Trang trí, Cửa hàng Xu & Túi đồ, Mở khóa Kim cương & Mini-game).

2. **Sơ đồ Use Case (UML Use Case Diagram):**
   - [x] `03_UseCase_Tong_Quan_He_Thong.png` — Phân tách 3 tác nhân (`Khách`, `Người chơi`, `Quản trị viên`) cùng 4 cụm chức năng: Tài khoản, Core Game (Nuôi thú 3D, Túi đồ, Cửa hàng Xu/KC, Skin, Điểm danh 7/30 ngày), 4 Mini-game & BXH Top 10, và Công cụ Admin.
   - [x] `04_UseCase_Chi_Tiet_Cham_Soc_Shop_Diem_Danh.png` — Sơ đồ Use Case chi tiết thể hiện quan hệ `<<include>>` / `<<extend>>` cho Chăm sóc 3D, Kinh tế kép Xu/Kim cương, Túi đồ 20 ô và Điểm danh.

3. **Sơ đồ Class (UML Class Diagram):**
   - [x] `05_Class_Backend_Laravel_MVC.png` — Nhóm Backend Laravel (`AuthController`, `PetController`, `ShopController`, `CheckinController`, `LeaderboardController`, `AdminController`, `EnsureAdmin`, `DecorCatalog`, `CheckinCatalog` và 9 Eloquent Models).
   - [x] `06_Class_Frontend_CoreGame_3D.png` — Nhóm Frontend ES6 + Three.js (`GameState`, `PetScene3D`, `GameUI`, `PetAnimator`, `ZoomController`, `FarmRunnerGame`, `FarmFlappyGame`, `FarmCatcherGame`, `FarmMemoryGame` và các module `shop.js`, `checkin.js`, Catalog/Storage).

4. **Sơ đồ Tuần tự (UML Sequence Diagram):**
   - [x] `07_Sequence_Mua_Vat_Pham_Va_Diem_Danh.png` — Luồng tuần tự Mua vật phẩm (Xu) / Mở khóa (Kim cương) và Điểm danh 7/30 ngày qua `DB::transaction` + `lockForUpdate()`.

5. **Sơ đồ Cấu trúc Website (Site Map):**
   - [x] `08_SiteMap_Nong_Trai_Thu_Ao_3D.png` — Cấu trúc phân cấp 3 trang chính (`index.html`, `select-pet.html`, `game.html`), 10 modal chức năng, luồng điều hướng và phân quyền User/Admin.

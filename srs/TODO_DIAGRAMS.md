# Kế hoạch Vẽ Sơ đồ cho Báo cáo (Làm SAU KHI hoàn tất 3 TODO code)

> **Lưu ý nhắc lại:** Chỉ tiến hành vẽ các sơ đồ dưới đây **sau khi đã triển khai xong toàn bộ** `TODO_(coregame)_ANIMATION.md`, `TODO_(coregame)_MINIGAME_FLAPPY (đã hoàn thành).md`, và `TODO_(coregame)_ROLE_AND_UI (đã hoàn thành).md` để mọi bảng DB, API, Class và Use Case trong sơ đồ khớp 100% với code cuối cùng.

---

## 3 Sơ đồ chính cần xuất bản cho Báo cáo & SRS

1. **Sơ đồ ERD (Entity-Relationship Diagram — Thực thể kết hợp):**
   - [ ] Thể hiện đầy đủ **7 bảng MySQL** sau khi hoàn tất mở rộng: `users` (có `role`), `user_pets`, `pet_decors`, `user_unlocks`, `shop_items`, `shop_transactions`, `minigame_records` (có `'flappy'`).
   - [ ] Ghi rõ khóa chính (`PK`), khóa ngoại (`FK`), kiểu quan hệ (`1-N`, `N-N`) và xuất/kiểm tra đối chiếu với phpMyAdmin hoặc MySQL Workbench.

2. **Sơ đồ Use Case (UML Use Case Diagram):**
   - [ ] Phân tách rõ **2 tác nhân (`User` và `Admin`)** cùng `Khách` (chưa đăng nhập trên Landing Page).
   - [ ] Bao gồm đầy đủ các cụm chức năng: Đăng ký/Đăng nhập, Chọn & Tiến hóa thú 3D, Chăm sóc (`FEED`, `SHOP`), Mở khóa & Trang trí sân, 4 Mini-game (`Vượt Rào`, `Hứng Cỏ Vàng`, `Lật Thẻ`, `Thú Cưng Tập Bay`), Bảng xếp hạng Top 10, và Quyền Admin (điều chỉnh giờ/ngày-đêm, test tài nguyên).

3. **Sơ đồ Class (UML Class Diagram):**
   - [ ] Nhóm **Backend Laravel (MVC):** các Eloquent Models (`User`, `UserPet`, `PetDecor`, `UserUnlock`, `ShopItem`, `ShopTransaction`, `MinigameRecord`) và các Controllers (`AuthController`, `PetController`, `ShopController`, `LeaderboardController`, `AdminController`).
   - [ ] Nhóm **Frontend ES6 Classes:** `GameState`, `PetScene3D`, `GameUI`, `FarmRunnerGame`, `FarmCatcherGame`, `FarmMemoryGame`, `FarmFlappyGame`.

4. *(Tùy chọn bổ sung nếu báo cáo cần)* **1–2 Sơ đồ Tuần tự (Sequence Diagram):**
   - [ ] Luồng Đăng nhập / Đồng bộ tiến trình hoặc Luồng Mua vật phẩm / Mở khóa trang trí (`lockForUpdate()`).

---

## Định dạng xuất khi triển khai
- Sinh mã **Mermaid** / **Draw.io** rõ nét để chèn trực tiếp vào `Nhóm 11 báo cáo đồ án.docx` và `Nhóm 11 Đặc tả yêu cầu website .docx`.

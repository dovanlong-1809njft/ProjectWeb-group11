# Kế hoạch bổ sung Animation — Nông Trại Thú Ảo 3D

> Ghi chú trạng thái model hiện tại: Cả 4 file `.glb` trong `public/assets/models/` (`cow_lv1.glb`, `cow_lv2.glb`, `corgi.glb`, `cat.glb`) đã được rig 28 khớp (`quadruped_chibi` / `quadruped`), bake 7 clip animation (`Creature_Idle`, `Creature_Walk`, `Creature_Trot`, `Creature_Eat`, `Creature_Sleep`, `Creature_Jump`, `Creature_Hit`) và xuất tối ưu Web (`WebP 1024px`, ~`2.6 MB`/file) qua `Local3DAnimator`, kết hợp cùng hiệu ứng Procedural, Particles và CSS trong Three.js để giữ FPS ổn định.

---

## 1. Thiết kế hành vi đi dạo rảnh (Idle Wander) theo từng Map
- **Giới hạn vùng đi theo định danh Map (`public/js/decorCatalog.js`):** Mỗi background trong `LANDSCAPES` khai báo riêng thuộc tính `walkBounds` theo trục mặt đất 3D **`X` và `Z`** (`minX/maxX` trái–phải, `minZ/maxZ` gần–xa; không dùng `Y` vì `Y` là độ cao nhảy, độ to/nhỏ theo chiều sâu đã có `PerspectiveCamera` tự xử lý):
  - `meadow`, `snowfield`, `airport` *(sân rộng)*: vùng đi rộng ở giữa sân (tránh mép ảnh & đồ trang trí).
  - `garden`, `barn` *(có rào/vách chuồng)*: thu hẹp biên ngang `X` để không chạm tường/rào.
  - `seaside` *(Bến gỗ ven biển — cấu trúc hẹp giữa mặt nước)*: khóa chặt `X` nằm gọn trên bề mặt cầu gỗ, ưu tiên di chuyển dọc theo `Z` hoặc đứng yên nhìn quanh để không bước lọt xuống biển.
  - **Co giãn theo màn hình (`background-size: cover`):** Nhân thêm hệ số tỉ lệ khung hình (`camera.aspect`) cho biên `X` để trên màn hình điện thoại hẹp ngang thú vẫn không đi ra ngoài phần nền bị crop (đặc biệt trên `seaside`).
  - Khi đổi map trong Shop: `scene3d` cập nhật `walkBounds` mới; nếu vị trí hiện tại vượt giới hạn mới thì tự kéo/quay thú về trong vùng an toàn.
- **Nhịp di chuyển tự nhiên:** Đứng nghỉ `3–6 giây` (thở nhẹ, nhìn quanh) → xoay mặt về hướng đích mới → bước nhún chậm sang điểm mới → dừng nghỉ tiếp.
- **Điều kiện tạm dừng đi dạo:**
  - Khi người chơi đang giữ/kéo chuột xoay thú (`isDragging`).
  - Khi người chơi bấm tương tác (**FEED**, **SHOP**, **Vuốt ve**).
  - Khi bối cảnh là **Ban đêm (`night`)** hoặc thú đang **Đói / Mệt** (ưu tiên đứng yên ngủ/nghỉ).

---

## 2. Danh sách công việc cần triển khai

### A. Sân chơi chính (`public/js/scene3d.js`, `public/js/decorCatalog.js`)
- [x] **Idle Wander theo vùng Map (`walkBounds`):** Đứng thở → nhìn quanh → nhún nhảy đi lòng vòng nhẹ trong giới hạn `X/Z` của từng map (co biên `X` theo `camera.aspect` trên màn hình hẹp; tạm dừng khi kéo xoay, ăn, hoặc ban đêm).
- [x] **Trạng thái theo chỉ số & ngày/đêm:**
  - [x] Đói / Mệt (`Độ no < 25` hoặc `Sức khỏe < 35`): cúi nhẹ người về trước, thở chậm.
  - [x] Ban đêm (`night`): nghiêng đầu ngủ gật + hiệu ứng chữ `Zzz` bay lên trên sân.
  - [x] Vui (`Tinh thần >= 80`): thỉnh thoảng nhún vui, xoay ngó quanh sân.
- [x] **Vuốt ve trực tiếp (Click/Chạm vào thú):** Lắc người đàn hồi + hiệu ứng tim `❤️` / sao `✨` bay lên.
- [x] **Hành động FEED / SHOP:** Thú gật đầu gặm cỏ 2–3 nhịp khi ăn (tách riêng khỏi động tác nhảy khi chơi bóng).
- [x] **Tiến hóa Level 2:** Xoay `360°` + co giãn mượt + hạt sao bung sáng khi lên Lv.2.
- [x] **Bóng đổ theo độ cao:** Bóng dưới chân tự thu nhỏ khi thú nhảy cao và nở ra khi tiếp đất.

### B. Mini-game *Nông Trại Vượt Rào* (`public/js/farmRunner.js`)
- [x] **Squash & Stretch:** Kéo dãn dọc khi bật nhảy (`scaleY ~ 1.14`), nén dẹt nhẹ lúc tiếp đất (`scaleY ~ 0.86`) + 3–4 hạt bụi đất nhỏ phía sau chân.
- [x] **Ăn xu:** Đồng xu phóng to, xoay nhanh và mờ dần bay lên thay vì biến mất đột ngột.
- [x] **Va chạm Game Over:** Thú khựng và nghiêng đổ nhẹ ra sau khi đâm chướng ngại vật.

### C. Mini-game *Hứng Cỏ Vàng* & Giao diện (`public/js/farmCatcher.js`, `public/css/style.css`)
- [x] **Hứng Cỏ Vàng:** Thú nghiêng nhẹ theo hướng di chuyển trái/phải và nhún lên 1 nhịp khi hứng trúng cỏ vàng.
- [x] **UI Cảnh báo:** Thanh `Độ no` / `Sức khỏe` nhấp nháy cảnh báo nhẹ khi xuống mức thấp (`< 25%`).

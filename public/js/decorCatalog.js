export const LANDSCAPES = {
  meadow: {
    name: "Đồng cỏ",
    image: "assets/background/day.jpg",
    cost: 0,
    walkBounds: { minX: -1.35, maxX: 1.35, minZ: -0.55, maxZ: 0.55 },
  },
  garden: {
    name: "Vườn hoa",
    image: "assets/background/select-bg.jpg",
    cost: 10,
    walkBounds: { minX: -1.0, maxX: 1.0, minZ: -0.42, maxZ: 0.48 },
  },
  snowfield: {
    name: "Đồng tuyết",
    image: "assets/background/snowfield.jpg",
    cost: 14,
    walkBounds: { minX: -1.35, maxX: 1.35, minZ: -0.55, maxZ: 0.55 },
  },
  barn: {
    name: "Chuồng gỗ",
    image: "assets/background/barn-cleared.jpg",
    cost: 18,
    walkBounds: { minX: -0.95, maxX: 0.95, minZ: -0.4, maxZ: 0.45 },
  },
  sakura: {
    name: "Vườn Anh Đào",
    image: "assets/background/sakura.jpg",
    cost: 20,
    walkBounds: { minX: -1.15, maxX: 1.15, minZ: -0.5, maxZ: 0.5 },
  },
  airport: {
    name: "Sân bay",
    image: "assets/background/airport.jpg",
    cost: 22,
    walkBounds: { minX: -1.35, maxX: 1.35, minZ: -0.55, maxZ: 0.55 },
  },
  autumn: {
    name: "Rừng Lá Thu",
    image: "assets/background/autumn.jpg",
    cost: 25,
    walkBounds: { minX: -1.15, maxX: 1.15, minZ: -0.5, maxZ: 0.5 },
  },
  seaside: {
    name: "Bến gỗ ven biển",
    image: "assets/background/seaside.jpg",
    cost: 28,
    walkBounds: { minX: -0.22, maxX: 0.22, minZ: -0.58, maxZ: 0.55, lockNarrowX: 0.14 },
  },
  treehouse: {
    name: "Nhà Cây Cổ Tích",
    image: "assets/background/treehouse.jpg",
    cost: 35,
    walkBounds: { minX: -0.85, maxX: 1.25, minZ: -0.5, maxZ: 0.5 },
  },
};

export const DECOR_OBJECTS = {
  flowers: { name: "Chậu hoa gỗ", image: "assets/decor/flower-box.png", cost: 8 },
  mushroom: { name: "Cụm nấm rừng", image: "assets/decor/mushroom.png", cost: 10 },
  windmill: { name: "Cối xay gió gỗ", image: "assets/decor/windmill.png", cost: 12 },
  lantern: { name: "Đèn lồng sân vườn", image: "assets/decor/garden-lantern.png", cost: 14 },
  birdhouse: { name: "Nhà chim gỗ", image: "assets/decor/birdhouse.png", cost: 16 },
};

// Danh mục Trang phục (Skin 3D) cho từng loài thú; modelUrl = null sẽ dùng tạm model gốc cho đến khi gắn .glb mới
export const PET_SKINS = {
  cat_white_tiger: {
    id: "cat_white_tiger",
    petType: "cat",
    petLabel: "Mèo Mướp",
    name: "Bạch Hổ Hồng Hoang",
    tagline: "Thần thú Bạch Hổ • Nhận tại Điểm danh Ngày 30 hoặc mở khóa",
    image: "assets/pets/cat-avatar.png",
    cost: 45,
    modelUrl: null,
  },
  cow_golden: {
    id: "cow_golden",
    petType: "cow",
    petLabel: "Bò Sữa",
    name: "Bò Hoàng Kim",
    tagline: "Trang phục ánh kim cho bé Bò Sữa",
    image: "assets/pets/cow-avatar.png",
    cost: 35,
    modelUrl: null,
  },
  dog_royal: {
    id: "dog_royal",
    petType: "dog",
    petLabel: "Cún Corgi",
    name: "Corgi Hoàng Gia",
    tagline: "Trang phục quý tộc • Nhận tại Điểm danh Ngày 25 hoặc mở khóa",
    image: "assets/pets/corgi-avatar.png",
    cost: 35,
    modelUrl: null,
  },
};

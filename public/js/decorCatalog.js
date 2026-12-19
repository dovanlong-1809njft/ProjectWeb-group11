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

// Danh mục Trang phục (Skin 3D) cho từng loài thú
export const PET_SKINS = {
  cat_white_tiger: {
    id: "cat_white_tiger",
    petType: "cat",
    petLabel: "Mèo Mướp",
    name: "Bạch Hổ",
    tagline: "Thần thú Bạch Hổ • Nhận tại Điểm danh Ngày 30 hoặc mở khóa",
    image: "assets/pets/skin-bach-ho.png?v=2",
    cost: 45,
    modelUrl: "assets/models/skins/bach_ho.glb?v=3",
    desiredHeight: { 1: 0.82, 2: 1.02 },
  },
  dog_wolf: {
    id: "dog_wolf",
    petType: "dog",
    petLabel: "Cún Corgi",
    name: "Sói Xám",
    tagline: "Chiến lang rừng thẳm • Nhận tại Điểm danh Ngày 25 hoặc mở khóa",
    image: "assets/pets/skin-soi.png?v=2",
    cost: 35,
    modelUrl: "assets/models/skins/soi.glb?v=3",
    desiredHeight: { 1: 0.82, 2: 1.05 },
  },
  cow_boar: {
    id: "cow_boar",
    petType: "cow",
    petLabel: "Bò Sữa",
    name: "Heo Rừng",
    tagline: "Lợn rừng dũng mãnh với bờm gai đen đặc trưng",
    image: "assets/pets/skin-heo-rung.png?v=2",
    cost: 35,
    modelUrl: "assets/models/skins/lon_rung.glb?v=3",
    desiredHeight: { 1: 0.82, 2: 1.05 },
  },
  cow_black_tortoise: {
    id: "cow_black_tortoise",
    petType: "cow",
    petLabel: "Bò Sữa",
    name: "Huyền Vũ",
    tagline: "Thần thú Quy Xà hợp thể uy nghi",
    image: "assets/pets/skin-huyen-vu.png?v=2",
    cost: 50,
    modelUrl: "assets/models/skins/huyen_vu.glb?v=3",
    desiredHeight: { 1: 0.84, 2: 1.06 },
  },
};

export const PET_CATALOG = {
  cow: {
    id: "cow",
    name: "Bò Sữa",
    tagline: "Hiền lành, thích ăn cỏ tươi và chạy nhảy trên đồng cỏ.",
    emoji: "🐄",
    avatar: "assets/pets/cow-avatar.png",
    available: true,
    stageNames: {
      1: "Bò con",
      2: "Bò trưởng thành",
    },
    models: {
      1: { url: "assets/models/cow_lv1.glb?v=10", desiredHeight: 0.85 },
      2: { url: "assets/models/cow_lv2.glb?v=10", desiredHeight: 1.12 },
    },
  },
  dog: {
    id: "dog",
    name: "Cún Corgi",
    tagline: "Năng động, thân thiện và thích chạy nhảy.",
    emoji: "🐕",
    avatar: "assets/pets/corgi-avatar.png",
    available: true,
    stageNames: {
      1: "Cún con",
      2: "Cún trưởng thành",
    },
    models: {
      1: { url: "assets/models/corgi.glb?v=10", desiredHeight: 0.8 },
      2: { url: "assets/models/corgi.glb?v=10", desiredHeight: 1.05 },
    },
  },
  cat: {
    id: "cat",
    name: "Mèo Mướp",
    tagline: "Lanh lợi, thích khám phá và ngủ trưa.",
    emoji: "🐈",
    avatar: "assets/pets/cat-avatar.png",
    available: true,
    stageNames: {
      1: "Mèo con",
      2: "Mèo trưởng thành",
    },
    models: {
      1: { url: "assets/models/cat.glb?v=10", desiredHeight: 0.78 },
      2: { url: "assets/models/cat.glb?v=10", desiredHeight: 1.0 },
    },
  },
};

export const STORAGE_KEYS = {
  PROFILE: "pet_game_profile",
  PROGRESS_PREFIX: "pet_game_progress:",
  LEGACY_RUNNER_HIGHSCORE: "pet_game_runner_highscore",
  THEME: "pet_game_ui_theme",
};

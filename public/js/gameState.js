import { PET_CATALOG, STORAGE_KEYS } from "./petCatalog.js?v=4";
import { loadAuthSession, logoutAccount } from "./authStorage.js?v=4";
import { loadPlayerProfile, loadPlayerProgress, savePlayerProgress } from "./playerStorage.js?v=4";
import { DECOR_OBJECTS, LANDSCAPES, PET_SKINS } from "./decorCatalog.js?v=5";

const clamp = (val, min, max) => Math.max(min, Math.min(max, val));
const MINUTES_PER_GAME_DAY = 24 * 60;
const CLOCK_SAVE_INTERVAL_MINUTES = 15;
const TIME_MODES = ["auto", "day", "sunset", "night"];
const INVENTORY_ITEMS = ["food", "grass", "vitamin", "ball"];
const PLAYER_STATS = [
  "level",
  "xp",
  "xpToNext",
  "health",
  "hunger",
  "mood",
  "coins",
  "lastFeedAt",
  "runnerHighScore",
  "memoryBestTime",
  "catcherHighScore",
  "flappyHighScore",
];

function normalizeInventory(raw) {
  if (!raw || typeof raw !== "object") {
    return { food: 5, grass: 0, vitamin: 0, ball: 0 };
  }
  const out = {};
  for (const code of INVENTORY_ITEMS) {
    const val = Number(raw[code]);
    out[code] = Number.isFinite(val) && val >= 0 ? Math.floor(val) : 0;
  }
  return out;
}

export class GameState {
  constructor() {
    this.profile = loadPlayerProfile();
    this.serverSyncEnabled = false;
    this.pendingSavePromise = Promise.resolve();
    const authSession = loadAuthSession();
    const saved = loadPlayerProgress(this.profile);
    const fromSave = (key, fallback, min = 0, max = Number.MAX_SAFE_INTEGER) =>
      Number.isSafeInteger(saved[key]) ? clamp(saved[key], min, max) : fallback;
    const xpToNext = fromSave("xpToNext", 500, 1);

    this.data = {
      username: this.profile?.username || "Người chơi",
      role: authSession?.role === "admin" ? "admin" : "user",
      petType: this.profile?.petType || "cow",
      level: fromSave("level", 1, 1),
      xp: fromSave("xp", Math.min(120, xpToNext - 1), 0, xpToNext - 1),
      xpToNext,
      health: fromSave("health", 100, 0, 100),
      hunger: fromSave("hunger", 95, 0, 100),
      mood: fromSave("mood", 100, 0, 100),
      coins: fromSave("coins", 100),
      diamonds: fromSave("diamonds", 5),
      lastFeedAt: fromSave("lastFeedAt", 0),
      runnerHighScore: fromSave("runnerHighScore", 0),
      memoryBestTime: fromSave("memoryBestTime", 0, 0, 60),
      catcherHighScore: fromSave("catcherHighScore", 0),
      flappyHighScore: fromSave("flappyHighScore", 0),
      // Mặc định bắt đầu lúc 08:00 Ngày 1 (24 phút thực = 24 giờ game)
      gameDay: fromSave("gameDay", 1, 1),
      gameMinutes: fromSave("gameMinutes", 8 * 60, 0, MINUTES_PER_GAME_DAY - 1),
      timeMode: TIME_MODES.includes(saved.timeMode) ? saved.timeMode : "auto",
      landscape: typeof saved.landscape === "string" && Object.hasOwn(LANDSCAPES, saved.landscape)
        ? saved.landscape : "meadow",
      equippedSkin: typeof saved.equippedSkin === "string" && Object.hasOwn(PET_SKINS, saved.equippedSkin)
        ? saved.equippedSkin : null,
      skyByTime: saved.skyByTime !== false,
      decorObjects: Array.isArray(saved.decorObjects)
        ? [...new Set(saved.decorObjects.filter((id) => typeof id === "string" && Object.hasOwn(DECOR_OBJECTS, id)))]
        : [],
      unlockedLandscapes: Array.isArray(saved.unlockedLandscapes)
        ? [...new Set(["meadow", ...saved.unlockedLandscapes.filter((id) => Object.hasOwn(LANDSCAPES, id))])]
        : ["meadow"],
      unlockedDecors: Array.isArray(saved.unlockedDecors)
        ? [...new Set(saved.unlockedDecors.filter((id) => Object.hasOwn(DECOR_OBJECTS, id)))]
        : [],
      unlockedSkins: Array.isArray(saved.unlockedSkins)
        ? [...new Set(saved.unlockedSkins.filter((id) => Object.hasOwn(PET_SKINS, id)))]
        : [],
      inventory: normalizeInventory(saved.inventory),
      uiTheme: localStorage.getItem(STORAGE_KEYS.THEME) === "dark" ? "dark" : "light",
    };

    this.shopCatalog = {
      food: { name: "Thức ăn hạt", icon: "🌾", image: "assets/items/food.png", category: "food", cost: 10, hunger: 15, health: 5, mood: 0, xp: 15, desc: "+15 Độ no, +5 Sức khỏe, +15 XP", label: "+15 Độ no • +15 XP" },
      grass: { name: "Cỏ tươi", icon: "🌿", image: "assets/items/grass.png", category: "food", cost: 20, hunger: 25, health: 5, mood: 0, xp: 30, desc: "+25 Độ no, +5 Sức khỏe, +30 XP", label: "+25 Độ no • +30 XP" },
      vitamin: { name: "Thuốc bổ Vitamin", icon: "💊", image: "assets/items/vitamin.png", category: "medicine", cost: 35, hunger: 0, health: 30, mood: 5, xp: 40, desc: "+30 Sức khỏe, +5 Tinh thần, +40 XP", label: "+30 Sức khỏe • +40 XP" },
      ball: { name: "Bóng đồ chơi", icon: "⚽", image: "assets/items/ball.png", category: "toy", cost: 30, hunger: -5, health: 0, mood: 30, xp: 50, desc: "+30 Tinh thần, +50 XP", label: "+30 Tinh thần • +50 XP" },
    };
  }

  #saveProgress(fields, extra = {}) {
    if (!this.profile) return;

    try {
      const progress = loadPlayerProgress(this.profile);
      for (const field of fields) progress[field] = this.data[field];
      savePlayerProgress(this.profile, progress);
    } catch {
      // Keep the current session playable if browser storage is temporarily unavailable.
    }

    if (!this.serverSyncEnabled || extra.skipServer) return;

    const payload = { petType: this.data.petType };
    for (const field of fields) payload[field] = this.data[field];
    if (extra.recordGame) payload.recordGame = extra.recordGame;

    const req = fetch("/api/progress", {
      method: "POST",
      credentials: "same-origin",
      keepalive: true,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }).catch(() => {
      // Ignore transient network errors; local cache stays intact.
    });
    this.pendingSavePromise = req;
  }

  async waitSaveDone() {
    await this.pendingSavePromise;
  }

  #applyServerProgress(p, account = null) {
    if (account?.displayName) {
      this.data.username = account.displayName;
    }
    if (account?.role === "admin" || account?.role === "user") {
      this.data.role = account.role;
    }

    const toInt = (val, fallback, min = 0, max = Number.MAX_SAFE_INTEGER) =>
      Number.isSafeInteger(val) ? clamp(val, min, max) : fallback;

    const xpToNext = toInt(p.xpToNext, this.data.xpToNext, 1);
    this.data.level = toInt(p.level, this.data.level, 1);
    this.data.xpToNext = xpToNext;
    this.data.xp = toInt(p.xp, this.data.xp, 0, xpToNext - 1);
    this.data.health = toInt(p.health, this.data.health, 0, 100);
    this.data.hunger = toInt(p.hunger, this.data.hunger, 0, 100);
    this.data.mood = toInt(p.mood, this.data.mood, 0, 100);
    this.data.coins = toInt(p.coins, this.data.coins, 0);
    this.data.diamonds = toInt(p.diamonds, this.data.diamonds, 0);
    this.data.lastFeedAt = toInt(p.lastFeedAt, this.data.lastFeedAt, 0);
    this.data.gameDay = toInt(p.gameDay, this.data.gameDay, 1);
    this.data.gameMinutes = toInt(p.gameMinutes, this.data.gameMinutes, 0, MINUTES_PER_GAME_DAY - 1);
    this.data.runnerHighScore = toInt(p.runnerHighScore, this.data.runnerHighScore, 0);
    this.data.catcherHighScore = toInt(p.catcherHighScore, this.data.catcherHighScore, 0);
    this.data.flappyHighScore = toInt(p.flappyHighScore, this.data.flappyHighScore, 0);
    this.data.memoryBestTime = toInt(p.memoryBestTime, this.data.memoryBestTime, 0, 60);
    if (TIME_MODES.includes(p.timeMode)) {
      this.data.timeMode = this.isAdmin() ? p.timeMode : "auto";
    }
    if (typeof p.skyByTime === "boolean") this.data.skyByTime = p.skyByTime;
    if (typeof p.landscape === "string" && Object.hasOwn(LANDSCAPES, p.landscape)) {
      this.data.landscape = p.landscape;
    }
    if (p.equippedSkin === null || (typeof p.equippedSkin === "string" && Object.hasOwn(PET_SKINS, p.equippedSkin))) {
      this.data.equippedSkin = p.equippedSkin;
    }
    if (Array.isArray(p.decorObjects)) {
      this.data.decorObjects = [...new Set(p.decorObjects.filter((id) => Object.hasOwn(DECOR_OBJECTS, id)))];
    }
    if (Array.isArray(p.unlockedLandscapes)) {
      this.data.unlockedLandscapes = [
        ...new Set(["meadow", ...p.unlockedLandscapes.filter((id) => Object.hasOwn(LANDSCAPES, id))]),
      ];
    }
    if (Array.isArray(p.unlockedDecors)) {
      this.data.unlockedDecors = [
        ...new Set(p.unlockedDecors.filter((id) => Object.hasOwn(DECOR_OBJECTS, id))),
      ];
    }
    if (Array.isArray(p.unlockedSkins)) {
      this.data.unlockedSkins = [
        ...new Set(p.unlockedSkins.filter((id) => Object.hasOwn(PET_SKINS, id))),
      ];
    }
    if (p.inventory && typeof p.inventory === "object") {
      this.data.inventory = normalizeInventory(p.inventory);
    }
    if (p.uiTheme === "dark" || p.uiTheme === "light") {
      this.data.uiTheme = p.uiTheme;
      localStorage.setItem(STORAGE_KEYS.THEME, this.data.uiTheme);
    }

    this.#saveProgress(
      [
        ...PLAYER_STATS,
        "gameDay",
        "gameMinutes",
        "timeMode",
        "skyByTime",
        "landscape",
        "equippedSkin",
        "diamonds",
        "decorObjects",
        "unlockedLandscapes",
        "unlockedDecors",
        "unlockedSkins",
        "inventory",
      ],
      { skipServer: true }
    );
  }

  // Tải toàn bộ tiến độ nuôi thú mới nhất từ server Laravel /api/progress
  async syncFromServer() {
    if (!this.profile) return false;
    try {
      const url = `/api/progress?petType=${encodeURIComponent(this.data.petType)}`;
      const response = await fetch(url, { credentials: "same-origin" });
      if (!response.ok) return false;

      const body = await response.json();
      if (!body?.ok || !body.progress) return false;

      this.serverSyncEnabled = true;
      this.#applyServerProgress(body.progress, body.account || null);
      return true;
    } catch {
      return false;
    }
  }

  isAdmin() {
    return this.data.role === "admin";
  }

  isLandscapeUnlocked(id) {
    return this.isAdmin() || id === "meadow" || this.data.unlockedLandscapes.includes(id);
  }

  isDecorUnlocked(id) {
    return this.isAdmin() || this.data.unlockedDecors.includes(id);
  }

  isSkinUnlocked(id) {
    return this.isAdmin() || this.data.unlockedSkins.includes(id);
  }

  hasProfile() {
    return Boolean(this.profile);
  }

  // Gom toàn bộ dữ liệu hiện tại thành một gói để giao diện vẽ lại
  getSnapshot() {
    const hour = Math.floor(this.data.gameMinutes / 60);
    const minute = this.data.gameMinutes % 60;
    const clockPeriod = this.getPeriodFromHour(hour);
    const activePeriod = this.data.timeMode === "auto" ? clockPeriod : this.data.timeMode;
    const backgroundPeriod = this.data.timeMode === "auto" && !this.data.skyByTime ? "day" : activePeriod;
    const petInfo = PET_CATALOG[this.data.petType] || PET_CATALOG.cow;
    const petStage = this.getPetStage();
    const inv = normalizeInventory(this.data.inventory);
    const feedFoodCount = inv.food + inv.grass;
    const totalBagItems = inv.food + inv.grass + inv.vitamin + inv.ball;

    return {
      ...this.data,
      inventory: inv,
      decorObjects: [...this.data.decorObjects],
      unlockedLandscapes: [...this.data.unlockedLandscapes],
      unlockedDecors: [...this.data.unlockedDecors],
      unlockedSkins: [...this.data.unlockedSkins],
      petStage,
      petStageName: petInfo.stageNames[petStage] || petInfo.name,
      feedFoodCount,
      totalBagItems,
      formattedTime: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`,
      clockPeriod,
      activePeriod,
      backgroundPeriod,
    };
  }

  getPetStage() {
    return this.data.level >= 2 ? 2 : 1;
  }

  getPeriodFromHour(hour) {
    if (hour >= 5 && hour < 17) return "day";
    if (hour >= 17 && hour < 19) return "sunset";
    return "night";
  }

  advanceGameMinute() {
    this.data.gameMinutes += 1;
    if (this.data.gameMinutes >= MINUTES_PER_GAME_DAY) {
      this.data.gameMinutes = 0;
      this.data.gameDay += 1;
    }
    if (this.data.gameMinutes % CLOCK_SAVE_INTERVAL_MINUTES === 0) {
      this.saveClockProgress();
    }
  }

  saveClockProgress() {
    this.#saveProgress(["gameDay", "gameMinutes"]);
  }

  setTimeMode(mode) {
    if (!this.isAdmin() || !TIME_MODES.includes(mode)) return false;
    this.data.timeMode = mode;
    if (this.serverSyncEnabled) {
      fetch("/api/admin/time", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ petType: this.data.petType, timeMode: mode }),
      }).catch(() => {});
    }
    this.#saveProgress(["timeMode"], { skipServer: this.serverSyncEnabled });
    return true;
  }

  // Admin chỉnh giờ hoặc khóa buổi (Ngày / Hoàng hôn / Đêm)
  async adminSetTime({ timeMode, gameMinutes }) {
    if (!this.isAdmin()) return { ok: false, message: "Chỉ Admin mới có quyền chỉnh giờ." };
    if (TIME_MODES.includes(timeMode)) this.data.timeMode = timeMode;
    if (Number.isSafeInteger(gameMinutes)) {
      this.data.gameMinutes = clamp(gameMinutes, 0, MINUTES_PER_GAME_DAY - 1);
    }

    if (this.serverSyncEnabled) {
      const response = await fetch("/api/admin/time", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          petType: this.data.petType,
          timeMode: this.data.timeMode,
          gameMinutes: this.data.gameMinutes,
        }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok || !body?.ok) {
        return { ok: false, message: body?.message || "Không thể cập nhật thời gian." };
      }
      this.#applyServerProgress(body.progress);
      return { ok: true };
    }

    this.#saveProgress(["timeMode", "gameMinutes"], { skipServer: true });
    return { ok: true };
  }

  // Admin tặng nhanh Xu, Kim cương, XP hoặc hồi đầy 100% chỉ số thú
  async adminGiveReward({ coins = 0, diamonds = 0, xp = 0, resetStats = false }) {
    if (!this.isAdmin()) return { ok: false, message: "Chỉ Admin mới có quyền thao tác." };

    if (this.serverSyncEnabled) {
      const prevStage = this.getPetStage();
      const response = await fetch("/api/admin/grant", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ petType: this.data.petType, coins, diamonds, xp, resetStats }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok || !body?.ok) {
        return { ok: false, message: body?.message || "Không thể thực hiện thao tác Admin." };
      }
      this.#applyServerProgress(body.progress);
      return { ok: true, evolved: this.getPetStage() !== prevStage };
    }

    this.data.coins += coins;
    this.data.diamonds += diamonds;
    let evolved = false;
    if (xp > 0) evolved = this.addXp(xp, { skipServer: true }).evolved;
    if (resetStats) {
      this.data.health = 100;
      this.data.hunger = 95;
      this.data.mood = 100;
      this.data.lastFeedAt = 0;
      if ((this.data.inventory.food || 0) < 5) {
        this.data.inventory.food = 5;
      }
    }
    this.#saveProgress([...PLAYER_STATS, "inventory"], { skipServer: true });
    return { ok: true, evolved };
  }

  async #unlockItem(itemType, itemCode, cost) {
    if (this.serverSyncEnabled) {
      try {
        await this.waitSaveDone();
        const response = await fetch("/api/shop/unlock", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ petType: this.data.petType, itemType, itemCode }),
        });
        const body = await response.json().catch(() => null);
        if (!response.ok || !body?.ok || !body.progress) {
          return { ok: false, message: body?.message || "Không thể mở khóa mục này!" };
        }
        this.#applyServerProgress(body.progress);
        return { ok: true, unlocked: true, chargedDiamonds: body.chargedDiamonds || 0 };
      } catch {
        return { ok: false, message: "Lỗi kết nối máy chủ khi mở khóa!" };
      }
    }

    if (this.data.diamonds < cost) {
      return { ok: false, message: `Cần ${cost} Kim cương để mở khóa!` };
    }
    this.data.diamonds -= cost;
    if (itemType === "landscape") {
      this.data.unlockedLandscapes = [...new Set([...this.data.unlockedLandscapes, itemCode])];
      this.data.landscape = itemCode;
    } else if (itemType === "decor") {
      this.data.unlockedDecors = [...new Set([...this.data.unlockedDecors, itemCode])];
      if (!this.data.decorObjects.includes(itemCode)) {
        this.data.decorObjects = [...this.data.decorObjects, itemCode];
      }
    } else if (itemType === "skin") {
      this.data.unlockedSkins = [...new Set([...this.data.unlockedSkins, itemCode])];
      if (PET_SKINS[itemCode]?.petType === this.data.petType) {
        this.data.equippedSkin = itemCode;
      }
    }
    this.#saveProgress(
      ["diamonds", "landscape", "equippedSkin", "decorObjects", "unlockedLandscapes", "unlockedDecors", "unlockedSkins"],
      { skipServer: true }
    );
    return { ok: true, unlocked: true, chargedDiamonds: cost };
  }

  // Mặc trang phục đã mở khóa hoặc tháo về thú gốc ban đầu (skinCode = null)
  async selectSkin(skinCode) {
    if (skinCode !== null && !Object.hasOwn(PET_SKINS, skinCode)) {
      return { ok: false, message: "Trang phục không tồn tại." };
    }

    if (skinCode !== null) {
      const skin = PET_SKINS[skinCode];
      if (skin.petType !== this.data.petType) {
        return { ok: false, message: `Trang phục "${skin.name}" dành cho ${skin.petLabel}.` };
      }
      if (!this.isSkinUnlocked(skinCode)) {
        return this.#unlockItem("skin", skinCode, skin.cost || 0);
      }
    }

    const nextSkin = skinCode === this.data.equippedSkin ? null : skinCode;

    if (this.serverSyncEnabled) {
      try {
        await this.waitSaveDone();
        const response = await fetch("/api/shop/equip-skin", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ petType: this.data.petType, skinCode: nextSkin }),
        });
        const body = await response.json().catch(() => null);
        if (!response.ok || !body?.ok || !body.progress) {
          return { ok: false, message: body?.message || "Không thể đổi trang phục!" };
        }
        this.#applyServerProgress(body.progress);
        return { ok: true, equippedSkin: nextSkin };
      } catch {
        return { ok: false, message: "Lỗi kết nối máy chủ khi đổi trang phục!" };
      }
    }

    this.data.equippedSkin = nextSkin;
    this.#saveProgress(["equippedSkin"], { skipServer: true });
    return { ok: true, equippedSkin: nextSkin };
  }

  // Lấy trạng thái Điểm danh 7 ngày & 30 ngày từ máy chủ
  async fetchCheckinStatus() {
    try {
      const response = await fetch("/api/checkin", { credentials: "same-origin" });
      const body = await response.json().catch(() => null);
      if (!response.ok || !body?.ok) {
        return { ok: false, message: body?.message || "Không thể tải dữ liệu điểm danh." };
      }
      return body;
    } catch {
      return { ok: false, message: "Lỗi kết nối khi tải điểm danh." };
    }
  }

  // Nhận quà Điểm danh hôm nay (tab: event7 hoặc month30)
  async claimCheckin(tab = "event7") {
    try {
      await this.waitSaveDone();
      const response = await fetch("/api/checkin/claim", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tab, petType: this.data.petType }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok || !body?.ok) {
        return { ok: false, message: body?.message || "Không thể điểm danh lúc này." };
      }
      if (body.progress) this.#applyServerProgress(body.progress);
      return body;
    } catch {
      return { ok: false, message: "Lỗi kết nối máy chủ khi điểm danh." };
    }
  }

  // Admin giả lập qua ngày mới để test nhanh Điểm danh 7 ngày / 30 ngày
  async adminAdvanceCheckinDay() {
    if (!this.isAdmin()) return { ok: false, message: "Chỉ Admin mới có quyền thao tác." };
    try {
      const response = await fetch("/api/admin/checkin-next-day", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
      });
      const body = await response.json().catch(() => null);
      if (!response.ok || !body?.ok) {
        return { ok: false, message: body?.message || "Không thể chuyển ngày điểm danh." };
      }
      return body;
    } catch {
      return { ok: false, message: "Lỗi kết nối máy chủ." };
    }
  }

  // Admin reset toàn bộ tiến độ game của tài khoản hiện tại về trạng thái ban đầu để demo
  async adminResetGame() {
    if (!this.isAdmin()) return { ok: false, message: "Chỉ Admin mới có quyền thao tác." };
    try {
      await this.waitSaveDone();
      const response = await fetch("/api/admin/reset-game", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ petType: this.data.petType }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok || !body?.ok || !body.progress) {
        return { ok: false, message: body?.message || "Không thể reset game lúc này." };
      }
      this.#applyServerProgress(body.progress);
      return body;
    } catch {
      return { ok: false, message: "Lỗi kết nối máy chủ." };
    }
  }

  async selectLandscape(id) {
    if (!Object.hasOwn(LANDSCAPES, id)) {
      return { ok: false, message: "Phong cảnh không tồn tại." };
    }

    if (!this.isLandscapeUnlocked(id)) {
      const cost = LANDSCAPES[id].cost || 0;
      return this.#unlockItem("landscape", id, cost);
    }

    this.data.landscape = id;
    this.#saveProgress(["landscape"]);
    return { ok: true, unlocked: false };
  }

  async selectDecorObject(id) {
    if (!Object.hasOwn(DECOR_OBJECTS, id)) {
      return { ok: false, message: "Đồ trang trí không tồn tại." };
    }

    if (!this.isDecorUnlocked(id)) {
      const cost = DECOR_OBJECTS[id].cost || 0;
      return this.#unlockItem("decor", id, cost);
    }

    const objects = this.data.decorObjects;
    this.data.decorObjects = objects.includes(id) ? objects.filter((object) => object !== id) : [...objects, id];
    this.#saveProgress(["decorObjects"]);
    return { ok: true, unlocked: false };
  }

  setSkyByTime(enabled) {
    this.data.skyByTime = Boolean(enabled);
    this.#saveProgress(["skyByTime"]);
  }

  setUiTheme(theme) {
    this.data.uiTheme = theme === "dark" ? "dark" : "light";
    localStorage.setItem(STORAGE_KEYS.THEME, this.data.uiTheme);
    this.#saveProgress(["uiTheme"]);
  }

  addXp(amount, extra = {}) {
    const prevStage = this.getPetStage();
    this.data.xp += amount;
    let leveledUp = false;

    while (this.data.xp >= this.data.xpToNext) {
      this.data.xp -= this.data.xpToNext;
      this.data.level += 1;
      this.data.xpToNext = Math.round(this.data.xpToNext * 1.35);
      this.data.coins += 50;
      leveledUp = true;
    }

    const evolved = this.getPetStage() !== prevStage;
    this.#saveProgress(PLAYER_STATS, extra);
    return { leveledUp, evolved };
  }

  // Cho ăn bằng nút FEED (tiêu thụ 1 Thức ăn hạt hoặc Cỏ tươi trong Túi đồ)
  async feed() {
    const inv = this.data.inventory || {};
    const foodItem = (inv.food || 0) > 0 ? "food" : ((inv.grass || 0) > 0 ? "grass" : null);
    if (!foodItem) {
      return {
        ok: false,
        outOfFood: true,
        evolved: false,
        message: "Hết thức ăn rồi! Vào Cửa hàng mua thêm Thức ăn hoặc Cỏ tươi.",
      };
    }

    return this.useInventoryItem(foodItem);
  }

  // Kiểm tra Độ no >= 10 trước khi vào chơi Mini-game
  canPlayMinigame() {
    if (this.data.hunger < 10) {
      return { ok: false, message: "Thú cưng đang đói! Hãy cho ăn trước khi chơi." };
    }
    return { ok: true };
  }

  // Tính bảng thưởng quy đổi từ điểm số Mini-game Endless Runner
  previewRunnerReward({ score, collectedCoins }) {
    const xpGain = Math.min(250, 15 + Math.floor(score / 6));
    const coinsGain = Math.min(180, 5 + Math.floor(score / 15) + collectedCoins * 3);
    const moodGain = Math.min(35, 12 + Math.floor(score / 25));
    const hungerCost = 10;
    const isNewRecord = score > this.data.runnerHighScore;

    return {
      score,
      highScore: Math.max(score, this.data.runnerHighScore),
      isNewRecord,
      xpGain,
      coinsGain,
      moodGain,
      hungerCost,
    };
  }

  applyRunnerReward(summary) {
    if (summary.score > this.data.runnerHighScore) {
      this.data.runnerHighScore = summary.score;
    }

    this.data.coins += summary.coinsGain;
    this.data.mood = clamp(this.data.mood + summary.moodGain, 0, 100);
    this.data.hunger = clamp(this.data.hunger - summary.hungerCost, 0, 100);
    const { leveledUp, evolved } = this.addXp(summary.xpGain, { recordGame: "runner" });

    let fxText = `+${summary.xpGain} XP • +${summary.coinsGain} Xu`;
    if (evolved) fxText = "NÂNG CẤP LEVEL 2!";
    else if (leveledUp) fxText = `LEVEL ${this.data.level}! +${summary.xpGain} XP`;

    return { fxText, evolved, leveledUp };
  }

  // Tính thưởng quy đổi từ lượt chơi Hứng Cỏ Vàng dựa trên điểm số
  previewCatcherReward({ score, caughtGrass, hitObstacles }) {
    const coinsGain = Math.min(120, Math.floor(score / 3));
    const xpGain = Math.min(180, 10 + Math.floor(score / 4));
    const moodGain = Math.min(30, 8 + Math.floor(score / 20));
    const hungerCost = 10;
    const isNewRecord = score > this.data.catcherHighScore;

    return {
      score,
      caughtGrass,
      hitObstacles,
      highScore: Math.max(score, this.data.catcherHighScore),
      isNewRecord,
      xpGain,
      coinsGain,
      moodGain,
      hungerCost,
    };
  }

  applyCatcherReward(summary) {
    if (summary.score > this.data.catcherHighScore) {
      this.data.catcherHighScore = summary.score;
    }

    this.data.coins += summary.coinsGain;
    this.data.mood = clamp(this.data.mood + summary.moodGain, 0, 100);
    this.data.hunger = clamp(this.data.hunger - summary.hungerCost, 0, 100);
    const { leveledUp, evolved } = this.addXp(summary.xpGain, { recordGame: "catcher" });

    let fxText = summary.coinsGain > 0
      ? `+${summary.coinsGain} Xu • +${summary.xpGain} XP`
      : `+${summary.xpGain} XP`;
    if (evolved) fxText = "NÂNG CẤP LEVEL 2!";
    else if (leveledUp) fxText = `LEVEL ${this.data.level}! +${summary.xpGain} XP`;

    return { fxText, evolved, leveledUp };
  }

  // Tính thưởng quy đổi từ lượt chơi Thú Cưng Tập Bay
  previewFlappyReward({ score, collectedCoins }) {
    const xpGain = Math.min(250, 15 + score * 5 + collectedCoins * 4);
    const coinsGain = Math.min(180, 5 + score * 3 + collectedCoins * 4);
    const moodGain = Math.min(35, 10 + Math.floor(score / 2));
    const hungerCost = 10;
    const isNewRecord = score > this.data.flappyHighScore;

    return {
      score,
      collectedCoins,
      highScore: Math.max(score, this.data.flappyHighScore),
      isNewRecord,
      xpGain,
      coinsGain,
      moodGain,
      hungerCost,
    };
  }

  applyFlappyReward(summary) {
    if (summary.score > this.data.flappyHighScore) {
      this.data.flappyHighScore = summary.score;
    }

    this.data.coins += summary.coinsGain;
    this.data.mood = clamp(this.data.mood + summary.moodGain, 0, 100);
    this.data.hunger = clamp(this.data.hunger - summary.hungerCost, 0, 100);
    const { leveledUp, evolved } = this.addXp(summary.xpGain, { recordGame: "flappy" });

    let fxText = `+${summary.xpGain} XP • +${summary.coinsGain} Xu`;
    if (evolved) fxText = "NÂNG CẤP LEVEL 2!";
    else if (leveledUp) fxText = `LEVEL ${this.data.level}! +${summary.xpGain} XP`;

    return { fxText, evolved, leveledUp };
  }

  // Tính thưởng quy đổi từ lượt chơi Lật Thẻ Nông Trại
  previewMemoryReward({ won, matchedPairs, totalPairs, timeLeft, elapsedSeconds, moves }) {
    const coinsGain = won ? 40 + Math.floor(timeLeft / 2) : 0;
    const isNewRecord = won && (this.data.memoryBestTime === 0 || elapsedSeconds < this.data.memoryBestTime);
    const bestTime = isNewRecord ? elapsedSeconds : this.data.memoryBestTime;

    return {
      won,
      matchedPairs,
      totalPairs,
      timeLeft,
      elapsedSeconds,
      moves,
      bestTime,
      isNewRecord,
      coinsGain,
    };
  }

  applyMemoryReward(summary) {
    if (!summary.won) return;
    if (summary.isNewRecord) {
      this.data.memoryBestTime = summary.elapsedSeconds;
    }

    this.data.coins += summary.coinsGain;
    this.#saveProgress(["coins", "memoryBestTime"], { recordGame: "memory" });
  }

  // Mua vật phẩm ở Shop bằng xu và lưu vào Túi đồ
  async buyItem(itemId) {
    if (!Object.hasOwn(this.shopCatalog, itemId)) {
      return { ok: false, message: "Vật phẩm không tồn tại", evolved: false };
    }
    const item = this.shopCatalog[itemId];
    if (this.data.coins < item.cost) {
      return { ok: false, message: "Không đủ xu!", evolved: false };
    }

    if (this.serverSyncEnabled) {
      try {
        await this.waitSaveDone();
        const response = await fetch("/api/shop/buy", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ petType: this.data.petType, itemCode: itemId }),
        });
        const body = await response.json().catch(() => null);
        if (!response.ok || !body?.ok || !body.progress) {
          return { ok: false, message: body?.message || "Không thể mua vật phẩm!", evolved: false };
        }
        this.#applyServerProgress(body.progress);
        return {
          ok: true,
          itemId,
          quantity: body.quantity ?? this.data.inventory[itemId],
          fxText: `Đã cất ${item.name} vào Túi đồ!`,
          evolved: false,
        };
      } catch {
        return { ok: false, message: "Lỗi kết nối máy chủ khi mua vật phẩm!", evolved: false };
      }
    }

    this.data.coins -= item.cost;
    this.data.inventory[itemId] = (this.data.inventory[itemId] || 0) + 1;
    this.#saveProgress(["coins", "inventory"], { skipServer: true });

    return {
      ok: true,
      itemId,
      quantity: this.data.inventory[itemId],
      fxText: `Đã cất ${item.name} vào Túi đồ!`,
      evolved: false,
    };
  }

  // Dùng 1 vật phẩm từ Túi đồ để cộng chỉ số & XP cho thú
  async useInventoryItem(itemId) {
    if (!Object.hasOwn(this.shopCatalog, itemId)) {
      return { ok: false, message: "Vật phẩm không tồn tại", evolved: false };
    }
    const item = this.shopCatalog[itemId];
    if ((this.data.inventory?.[itemId] || 0) < 1) {
      return { ok: false, message: `Trong Túi đồ đã hết ${item.name}!`, evolved: false };
    }

    if (this.serverSyncEnabled) {
      try {
        await this.waitSaveDone();
        const response = await fetch("/api/inventory/use", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ petType: this.data.petType, itemCode: itemId }),
        });
        const body = await response.json().catch(() => null);
        if (!response.ok || !body?.ok || !body.progress) {
          return { ok: false, message: body?.message || "Không thể sử dụng vật phẩm!", evolved: false };
        }
        this.#applyServerProgress(body.progress);

        let fxText = item.label;
        if (body.evolved) fxText = "NÂNG CẤP LEVEL 2!";
        else if (body.leveledUp) fxText = `LEVEL ${this.data.level}! ${item.label}`;

        return { ok: true, itemId, fxText, evolved: Boolean(body.evolved), leveledUp: Boolean(body.leveledUp) };
      } catch {
        return { ok: false, message: "Lỗi kết nối máy chủ khi dùng vật phẩm!", evolved: false };
      }
    }

    this.data.inventory[itemId] -= 1;
    this.data.hunger = clamp(this.data.hunger + item.hunger, 0, 100);
    this.data.health = clamp(this.data.health + item.health, 0, 100);
    this.data.mood = clamp(this.data.mood + item.mood, 0, 100);
    const { leveledUp, evolved } = this.addXp(item.xp, { skipServer: true });
    this.#saveProgress([...PLAYER_STATS, "inventory"], { skipServer: true });

    let fxText = item.label;
    if (evolved) fxText = "NÂNG CẤP LEVEL 2!";
    else if (leveledUp) fxText = `LEVEL ${this.data.level}! ${item.label}`;

    return { ok: true, itemId, fxText, evolved, leveledUp };
  }

  // Tự giảm nhẹ Độ no, Tinh thần (và Sức khỏe khi đói) theo thời gian thực
  dropStatsOverTime() {
    this.data.hunger = clamp(this.data.hunger - 1, 0, 100);
    this.data.mood = clamp(this.data.mood - 1, 0, 100);
    if (this.data.hunger < 20) {
      this.data.health = clamp(this.data.health - 2, 0, 100);
    }
    this.#saveProgress(["health", "hunger", "mood"]);
  }

  async logout() {
    await logoutAccount();
    localStorage.removeItem(STORAGE_KEYS.PROFILE);
    window.location.href = "index.html";
  }
}

import { PET_CATALOG, STORAGE_KEYS } from "./petCatalog.js";
import { loadAuthSession, logoutAccount } from "./authStorage.js";
import { loadPlayerProfile, loadPlayerProgress, savePlayerProgress } from "./playerStorage.js";
import { DECOR_OBJECTS, LANDSCAPES } from "./decorCatalog.js";

const clamp = (val, min, max) => Math.max(min, Math.min(max, val));
const MINUTES_PER_GAME_DAY = 24 * 60;
const FEED_COOLDOWN_MS = 20000;
const CLOCK_SAVE_INTERVAL_MINUTES = 15;
const TIME_MODES = ["auto", "day", "sunset", "night"];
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
      uiTheme: localStorage.getItem(STORAGE_KEYS.THEME) === "dark" ? "dark" : "light",
    };

    this.shopCatalog = {
      grass: { cost: 20, hunger: 25, health: 5, mood: 0, xp: 30, label: "+30 XP" },
      vitamin: { cost: 35, hunger: 0, health: 30, mood: 5, xp: 40, label: "+40 XP" },
      ball: { cost: 30, hunger: -5, health: 0, mood: 30, xp: 50, label: "+50 XP" },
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

  async flushPendingSave() {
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
        "decorObjects",
        "unlockedLandscapes",
        "unlockedDecors",
      ],
      { skipServer: true }
    );
  }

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

  hasProfile() {
    return Boolean(this.profile);
  }

  getSnapshot() {
    const hour = Math.floor(this.data.gameMinutes / 60);
    const minute = this.data.gameMinutes % 60;
    const clockPeriod = this.getPeriodFromHour(hour);
    const activePeriod = this.data.timeMode === "auto" ? clockPeriod : this.data.timeMode;
    const backgroundPeriod = this.data.timeMode === "auto" && !this.data.skyByTime ? "day" : activePeriod;
    const petInfo = PET_CATALOG[this.data.petType] || PET_CATALOG.cow;
    const petStage = this.getPetStage();
    const feedCooldownSeconds = Math.ceil(this.getFeedCooldownRemainingMs() / 1000);

    return {
      ...this.data,
      decorObjects: [...this.data.decorObjects],
      unlockedLandscapes: [...this.data.unlockedLandscapes],
      unlockedDecors: [...this.data.unlockedDecors],
      petStage,
      petStageName: petInfo.stageNames[petStage] || petInfo.name,
      feedCooldownSeconds,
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

  async adminGrant({ coins = 0, xp = 0, resetStats = false }) {
    if (!this.isAdmin()) return { ok: false, message: "Chỉ Admin mới có quyền thao tác." };

    if (this.serverSyncEnabled) {
      const prevStage = this.getPetStage();
      const response = await fetch("/api/admin/grant", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ petType: this.data.petType, coins, xp, resetStats }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok || !body?.ok) {
        return { ok: false, message: body?.message || "Không thể thực hiện thao tác Admin." };
      }
      this.#applyServerProgress(body.progress);
      return { ok: true, evolved: this.getPetStage() !== prevStage };
    }

    this.data.coins += coins;
    let evolved = false;
    if (xp > 0) evolved = this.addXp(xp, { skipServer: true }).evolved;
    if (resetStats) {
      this.data.health = 100;
      this.data.hunger = 95;
      this.data.mood = 100;
      this.data.lastFeedAt = 0;
    }
    this.#saveProgress(PLAYER_STATS, { skipServer: true });
    return { ok: true, evolved };
  }

  async #unlockItem(itemType, itemCode, cost) {
    if (this.serverSyncEnabled) {
      try {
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
        return { ok: true, unlocked: true, chargedCoins: body.chargedCoins || 0 };
      } catch {
        return { ok: false, message: "Lỗi kết nối máy chủ khi mở khóa!" };
      }
    }

    if (this.data.coins < cost) {
      return { ok: false, message: `Cần ${cost} Xu để mở khóa!` };
    }
    this.data.coins -= cost;
    if (itemType === "landscape") {
      this.data.unlockedLandscapes = [...new Set([...this.data.unlockedLandscapes, itemCode])];
      this.data.landscape = itemCode;
    } else {
      this.data.unlockedDecors = [...new Set([...this.data.unlockedDecors, itemCode])];
      if (!this.data.decorObjects.includes(itemCode)) {
        this.data.decorObjects = [...this.data.decorObjects, itemCode];
      }
    }
    this.#saveProgress(["coins", "landscape", "decorObjects", "unlockedLandscapes", "unlockedDecors"], { skipServer: true });
    return { ok: true, unlocked: true, chargedCoins: cost };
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

  getFeedCooldownRemainingMs(now = Date.now()) {
    return Math.max(0, this.data.lastFeedAt + FEED_COOLDOWN_MS - now);
  }

  feed(now = Date.now()) {
    const remainingMs = this.getFeedCooldownRemainingMs(now);
    if (remainingMs > 0) {
      const remainingSeconds = Math.ceil(remainingMs / 1000);
      return {
        ok: false,
        evolved: false,
        remainingSeconds,
        message: `Chờ ${remainingSeconds}s nữa mới có thể cho ăn tiếp!`,
      };
    }

    this.data.lastFeedAt = now;
    this.data.hunger = clamp(this.data.hunger + 12, 0, 100);
    this.data.health = clamp(this.data.health + 4, 0, 100);
    const { leveledUp, evolved } = this.addXp(10);

    let fxText = "+10 XP";
    if (evolved) fxText = "NÂNG CẤP LEVEL 2!";
    else if (leveledUp) fxText = `LEVEL ${this.data.level}! +10 XP`;

    return { ok: true, fxText, evolved };
  }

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

  buyItem(itemId) {
    if (!Object.hasOwn(this.shopCatalog, itemId)) {
      return { ok: false, message: "Vật phẩm không tồn tại", evolved: false };
    }
    const item = this.shopCatalog[itemId];
    if (this.data.coins < item.cost) {
      return { ok: false, message: "Không đủ xu!", evolved: false };
    }

    this.data.coins -= item.cost;
    this.data.hunger = clamp(this.data.hunger + item.hunger, 0, 100);
    this.data.health = clamp(this.data.health + item.health, 0, 100);
    this.data.mood = clamp(this.data.mood + item.mood, 0, 100);
    const { leveledUp, evolved } = this.addXp(item.xp, { skipServer: this.serverSyncEnabled });

    if (this.serverSyncEnabled) {
      fetch("/api/shop/buy", {
        method: "POST",
        credentials: "same-origin",
        keepalive: true,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ petType: this.data.petType, itemCode: itemId }),
      }).catch(() => {});
    }

    let fxText = item.label;
    if (evolved) fxText = "NÂNG CẤP LEVEL 2!";
    else if (leveledUp) fxText = `LEVEL ${this.data.level}! ${item.label}`;

    return { ok: true, fxText, evolved };
  }

  tickDecay() {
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

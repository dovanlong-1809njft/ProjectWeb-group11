import { DECOR_OBJECTS, LANDSCAPES, PET_SKINS } from "./decorCatalog.js?v=5";
import { PET_CATALOG } from "./petCatalog.js?v=4";

const PERIOD_META = {
  day: { icon: "☀", label: "Ban ngày" },
  sunset: { icon: "🌇", label: "Hoàng hôn" },
  night: { icon: "🌙", label: "Ban đêm" },
};

const FOCUSABLE = "button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex='0']";

export class GameUI {
  constructor({ onModalChange } = {}) {
    this.onModalChange = onModalChange || (() => {});
    this.gameShell = document.getElementById("game-shell");
    this.activeModal = null;
    this.modalOpener = null;
    this.el = {
      levelLabel: document.getElementById("stat-level-label"),
      coins: document.getElementById("stat-coins"),
      diamonds: document.getElementById("stat-diamonds"),
      barXp: document.getElementById("bar-xp"),
      textXp: document.getElementById("text-xp"),
      barHealth: document.getElementById("bar-health"),
      textHealth: document.getElementById("text-health"),
      pctHealth: document.getElementById("pct-health"),
      barHunger: document.getElementById("bar-hunger"),
      textHunger: document.getElementById("text-hunger"),
      pctHunger: document.getElementById("pct-hunger"),
      barMood: document.getElementById("bar-mood"),
      textMood: document.getElementById("text-mood"),
      pctMood: document.getElementById("pct-mood"),
      bgLayers: document.querySelectorAll(".bg-layer[data-period]"),
      customLandscape: document.getElementById("custom-landscape"),
      stageObjects: document.getElementById("stage-objects"),
      fxLayer: document.getElementById("fx-layer"),
      modelStatus: document.getElementById("model-status"),
      petStageBadge: document.getElementById("pet-stage-badge"),
      petStatusCard: document.getElementById("pet-status-card"),
      petStatusHint: document.getElementById("pet-status-hint"),
      clockIcon: document.getElementById("clock-icon"),
      clockDay: document.getElementById("clock-day"),
      clockTime: document.getElementById("clock-time"),
      clockPeriodLabel: document.getElementById("clock-period-label"),
      periodButtons: document.querySelectorAll(".period-btn"),
      toggleDarkTheme: document.getElementById("toggle-dark-theme"),
      toggleSkyByTime: document.getElementById("toggle-sky-by-time"),
      topbarUsername: document.getElementById("topbar-username"),
      topbarRoleBadge: document.getElementById("topbar-role-badge"),
      accountUsername: document.getElementById("account-username"),
      accountRoleBadge: document.getElementById("account-role-badge"),
      adminPanel: document.getElementById("admin-panel"),
      leaderboardList: document.getElementById("leaderboard-list"),
      hubRunnerHighScore: document.getElementById("hub-runner-highscore"),
      hubMemoryBestTime: document.getElementById("hub-memory-besttime"),
      hubCatcherHighScore: document.getElementById("hub-catcher-highscore"),
      hubFlappyHighScore: document.getElementById("hub-flappy-highscore"),
      feedButton: document.getElementById("btn-feed"),
      feedCountBadge: document.getElementById("feed-count-badge"),
      bagButton: document.getElementById("btn-bag"),
      bagCountBadge: document.getElementById("bag-count-badge"),
    };

    document.addEventListener("keydown", (event) => this.#handleModalKeys(event));
  }

  render(snapshot) {
    document.documentElement.setAttribute("data-theme", snapshot.uiTheme);
    this.el.toggleDarkTheme.checked = snapshot.uiTheme === "dark";
    this.el.toggleSkyByTime.checked = snapshot.skyByTime;

    const isAdmin = snapshot.role === "admin";
    this.el.topbarUsername.textContent = snapshot.username;
    this.el.accountUsername.textContent = snapshot.username;
    this.el.topbarRoleBadge?.classList.toggle("hidden", !isAdmin);
    this.el.accountRoleBadge?.classList.toggle("hidden", !isAdmin);
    this.el.adminPanel?.classList.toggle("hidden", !isAdmin);
    if (this.el.hubRunnerHighScore) {
      this.el.hubRunnerHighScore.textContent = String(snapshot.runnerHighScore || 0);
    }
    if (this.el.hubMemoryBestTime) {
      this.el.hubMemoryBestTime.textContent = snapshot.memoryBestTime > 0 ? `${snapshot.memoryBestTime}s` : "Chưa có";
    }
    if (this.el.hubCatcherHighScore) {
      this.el.hubCatcherHighScore.textContent = String(snapshot.catcherHighScore || 0);
    }
    if (this.el.hubFlappyHighScore) {
      this.el.hubFlappyHighScore.textContent = String(snapshot.flappyHighScore || 0);
    }

    this.el.levelLabel.textContent = `Level ${snapshot.level}`;
    if (this.el.coins) this.el.coins.textContent = `${snapshot.coins} Xu`;
    if (this.el.diamonds) this.el.diamonds.textContent = String(snapshot.diamonds ?? 0);
    if (this.el.petStageBadge) {
      const skinName = snapshot.equippedSkin ? PET_SKINS[snapshot.equippedSkin]?.name : null;
      this.el.petStageBadge.textContent = skinName
        ? `${snapshot.petStageName} • Cấp ${snapshot.level} • ✨ ${skinName}`
        : `${snapshot.petStageName} • Cấp ${snapshot.level}`;
    }

    const xpPct = Math.min(100, (snapshot.xp / snapshot.xpToNext) * 100);
    this.el.barXp.style.width = `${xpPct}%`;
    this.el.textXp.textContent = `${snapshot.xp} / ${snapshot.xpToNext}`;

    this.#updateStatBar("Health", snapshot.health);
    this.#updateStatBar("Hunger", snapshot.hunger);
    this.#updateStatBar("Mood", snapshot.mood);
    this.#updatePetStatusHint(snapshot);

    this.el.periodButtons.forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.timeMode === snapshot.timeMode);
    });

    const isMeadow = snapshot.landscape === "meadow";
    this.#renderDecor(isMeadow ? null : snapshot.landscape, snapshot.decorObjects);
    this.renderClock(snapshot);
  }

  renderClock(snapshot) {
    const meta = PERIOD_META[snapshot.activePeriod] || PERIOD_META.day;
    const isPinned = snapshot.timeMode !== "auto";
    this.el.clockIcon.textContent = meta.icon;
    this.el.clockDay.textContent = `Ngày ${snapshot.gameDay}`;
    this.el.clockTime.textContent = snapshot.formattedTime;
    this.el.clockPeriodLabel.textContent = isPinned ? `📌 ${meta.label}` : meta.label;
    this.el.clockPeriodLabel.classList.toggle("is-pinned", isPinned);
    this.el.clockPeriodLabel.title = isPinned
      ? "Đang khóa buổi thủ công (Admin)"
      : "Tự động đổi buổi theo giờ trong game";

    const isMeadow = snapshot.landscape === "meadow";
    this.el.bgLayers.forEach((layer) => {
      layer.classList.toggle("is-active", isMeadow && layer.dataset.period === snapshot.backgroundPeriod);
    });
    this.el.customLandscape.dataset.lighting = snapshot.backgroundPeriod;

    const foodQty = snapshot.feedFoodCount || 0;
    if (this.el.feedButton && this.el.feedCountBadge) {
      this.el.feedButton.disabled = false;
      this.el.feedCountBadge.textContent = String(foodQty);
      this.el.feedCountBadge.classList.toggle("is-zero", foodQty === 0);
      this.el.feedButton.classList.toggle("is-empty", foodQty === 0);
    }
    if (this.el.bagCountBadge) {
      const total = snapshot.totalBagItems || 0;
      this.el.bagCountBadge.textContent = String(total);
      this.el.bagCountBadge.classList.toggle("is-zero", total === 0);
    }
    this.#updatePetStatusHint(snapshot);
  }

  #renderDecor(landscape, objects) {
    const { customLandscape, stageObjects } = this.el;
    const landscapeId = landscape || "";
    if (customLandscape.dataset.landscape !== landscapeId) {
      customLandscape.dataset.landscape = landscapeId;
      if (landscape) customLandscape.style.backgroundImage = `url("${LANDSCAPES[landscape].image}")`;
      customLandscape.classList.toggle("is-active", Boolean(landscape));
    }

    const objectIds = objects.join(" ");
    if (stageObjects.dataset.objects === objectIds) return;

    stageObjects.dataset.objects = objectIds;
    stageObjects.replaceChildren(...objects.map((id) => {
      const image = document.createElement("img");
      image.className = "stage-object";
      image.dataset.object = id;
      image.alt = "";
      image.src = DECOR_OBJECTS[id].image;
      return image;
    }));
  }

  #updateStatBar(name, value) {
    const bar = this.el[`bar${name}`];
    const pctEl = this.el[`pct${name}`];
    const isLow = value < 25;
    bar.style.width = `${value}%`;
    bar.closest(".progress-track")?.classList.toggle("is-low", isLow);
    this.el[`text${name}`].textContent = `${value} / 100`;
    pctEl.textContent = `${value}%`;
    pctEl.classList.toggle("is-low", isLow);
  }

  #updatePetStatusHint(snapshot) {
    if (!this.el.petStatusCard || !this.el.petStatusHint) return;
    let tone = "good";
    let text = "✨ Bé thú đang rất khỏe mạnh và vui vẻ!";

    if (snapshot.health < 25 || snapshot.hunger < 25) {
      tone = "alert";
      text = snapshot.hunger < 25 && snapshot.health < 25
        ? "🚨 Bé thú đang đói & yếu, hãy CHO ĂN hoặc dùng Vitamin!"
        : (snapshot.hunger < 25
          ? "🥣 Bé thú đang đói bụng, hãy cho ăn ngay nhé!"
          : "💊 Sức khỏe đang thấp, hãy chăm sóc hoặc dùng Vitamin!");
    } else if (snapshot.mood < 25) {
      tone = "warn";
      text = "⚽ Tinh thần xuống thấp, hãy chơi Mini-game hoặc dùng Bóng!";
    } else if (snapshot.activePeriod === "night") {
      tone = "sleep";
      text = "🌙 Trời đã tối, bé thú đang buồn ngủ gật rồi...";
    } else if (snapshot.health < 75 || snapshot.hunger < 75 || snapshot.mood < 75) {
      tone = "calm";
      text = "🐾 Bé thú đang dạo chơi thong thả trong sân.";
    }

    this.el.petStatusCard.dataset.tone = tone;
    this.el.petStatusHint.textContent = text;
  }

  // Cập nhật Bảng xếp hạng Top 10 cho từng Mini-game
  renderLeaderboard(rows, gameCode) {
    if (!this.el.leaderboardList) return;
    if (!Array.isArray(rows) || rows.length === 0) {
      const empty = document.createElement("p");
      empty.className = "leaderboard-empty";
      empty.textContent = "Chưa có kỷ lục nào cho trò chơi này. Hãy là người đầu tiên ghi danh!";
      this.el.leaderboardList.replaceChildren(empty);
      return;
    }

    const medals = ["🥇", "🥈", "🥉"];
    const nodes = rows.map((row, idx) => {
      const item = document.createElement("div");
      item.className = idx < 3 ? "leaderboard-row is-top" : "leaderboard-row";

      const rank = document.createElement("span");
      if (idx < 3) {
        rank.className = "leaderboard-rank";
        rank.textContent = medals[idx];
      } else {
        rank.className = "leaderboard-rank is-num";
        rank.textContent = String(idx + 1);
      }

      const pet = PET_CATALOG[row.petType] || PET_CATALOG.cow;
      const player = document.createElement("div");
      player.className = "leaderboard-player";

      const nameEl = document.createElement("strong");
      nameEl.textContent = row.displayName || "Người chơi";

      const subEl = document.createElement("small");
      subEl.textContent = `${pet.emoji} ${pet.name} • ${row.playCount || 1} lượt chơi`;
      player.append(nameEl, subEl);

      const value = document.createElement("span");
      value.className = "leaderboard-value";
      value.textContent = gameCode === "memory"
        ? `${row.bestTimeSec} giây`
        : `${row.bestScore} điểm`;

      item.append(rank, player, value);
      return item;
    });

    this.el.leaderboardList.replaceChildren(...nodes);
  }

  // Tạo chữ bay nổi trên sân (ví dụ +15 XP, +20 Xu)
  showFlyText(text) {
    const node = document.createElement("div");
    node.className = "floating-fx";
    node.textContent = text;
    this.el.fxLayer.appendChild(node);
    node.addEventListener("animationend", () => node.remove());
  }

  // Hiện icon cảm xúc bay trên thú (tim, sao, chữ ngủ Zzz)
  showPetIconFx(symbol, { variant = "love", offsetX = 0, offsetY = 0 } = {}) {
    const node = document.createElement("div");
    node.className = `stage-fx stage-fx-${variant}`;
    node.textContent = symbol;
    node.style.left = `calc(50% + ${offsetX}px)`;
    node.style.top = `calc(46% + ${offsetY}px)`;
    this.el.fxLayer.appendChild(node);
    node.addEventListener("animationend", () => node.remove());
  }

  setModelStatus(message, hidden = false) {
    this.el.modelStatus.textContent = message;
    this.el.modelStatus.classList.toggle("hidden", hidden);
  }

  #getModalControls() {
    return Array.from(this.activeModal.querySelectorAll(FOCUSABLE)).filter((control) => control.getClientRects().length);
  }

  #handleModalKeys(event) {
    if (!this.activeModal || event.defaultPrevented) return;

    if (event.key === "Escape") {
      event.preventDefault();
      this.activeModal.querySelector("[data-close], [data-dialog-exit]")?.click();
      return;
    }
    if (event.key !== "Tab") return;

    const controls = this.#getModalControls();
    const index = controls.indexOf(document.activeElement);
    const edge = event.shiftKey ? 0 : controls.length - 1;
    if (index < 0 || index === edge) {
      event.preventDefault();
      const next = (event.shiftKey ? controls.at(-1) : controls[0]) || this.activeModal;
      next.focus();
    }
  }

  // Đóng / mở cửa sổ popup (Shop, Túi đồ, Play Hub, Cài đặt)
  toggleModal(modalId, show, opener = document.activeElement) {
    const modal = document.getElementById(modalId);
    if (!modal) return;

    if (show) {
      if (this.activeModal) return;
      this.activeModal = modal;
      this.modalOpener = opener;
      this.gameShell.inert = true;
      document.body.classList.add("modal-open");
      modal.classList.remove("hidden");
      this.onModalChange(true, modalId);
      const focusTarget = this.#getModalControls()[0] || modal;
      focusTarget.focus({ preventScroll: true });
    } else {
      if (this.activeModal !== modal) return;
      modal.classList.add("hidden");
      this.activeModal = null;
      this.gameShell.inert = false;
      document.body.classList.remove("modal-open");
      this.onModalChange(false, modalId);
      this.modalOpener?.focus({ preventScroll: true });
      this.modalOpener = null;
    }
  }
}

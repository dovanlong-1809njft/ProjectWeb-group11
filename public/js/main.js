import { GameState } from "./gameState.js";
import { PetScene3D } from "./scene3d.js";
import { GameUI } from "./ui.js";
import { ZoomController } from "./zoomControl.js";
import { FarmRunnerGame } from "./farmRunner.js";
import { FarmMemoryGame } from "./farmMemory.js";
import { FarmCatcherGame } from "./farmCatcher.js";
import { FarmFlappyGame } from "./farmFlappy.js";
import { setupShopDecor } from "./shop.js";

const state = new GameState();

if (!state.hasProfile()) {
  window.location.replace("select-pet.html");
} else {
  let scene3d;
  const ui = new GameUI({
    onModalChange: (isOpen) => scene3d?.setPaused(isOpen),
  });
  try {
    scene3d = new PetScene3D(document.getElementById("canvas-container"), {
      onStatusChange: (msg, hidden) => ui.setModelStatus(msg, hidden),
    });
  } catch {
    ui.setModelStatus("Trình duyệt không mở được WebGL. Bạn vẫn có thể chăm sóc thú cưng.");
  }

  new ZoomController();

  const refreshAll = () => {
    const snapshot = state.getSnapshot();
    ui.render(snapshot);
    scene3d?.setPetModel(snapshot.petType, snapshot.petStage);
  };

  refreshAll();
  state.syncFromServer().then((synced) => {
    if (synced) refreshAll();
  });

  const RUNNER_MODAL = "modal-farm-runner";
  const HUB_MODAL = "modal-play-hub";
  const playButton = document.getElementById("btn-play");
  let farmRunner;
  let runnerLoadId = 0;
  let runnerReady = false;
  let pendingRunnerSummary = null;

  const runnerScoreEl = document.getElementById("runner-score");
  const runnerHighScoreEl = document.getElementById("runner-highscore");
  const runnerCoinsEl = document.getElementById("runner-coins");
  const runnerPetTagEl = document.getElementById("runner-pet-tag");
  const runnerStartOverlay = document.getElementById("runner-start-overlay");
  const runnerResultOverlay = document.getElementById("runner-result-overlay");
  const runnerNewRecordEl = document.getElementById("runner-new-record");
  const runnerStage = document.getElementById("runner-stage");
  const runnerStartButton = document.getElementById("btn-runner-start");
  const runnerReplayButton = document.getElementById("btn-runner-replay");
  const runnerLoadStatus = document.getElementById("runner-load-status");

  const runnerCallbacks = {
    onHudUpdate: ({ score, collectedCoins }) => {
      runnerScoreEl.textContent = String(score);
      runnerCoinsEl.textContent = String(collectedCoins);
      const best = Math.max(score, state.getSnapshot().runnerHighScore);
      runnerHighScoreEl.textContent = String(best);
    },
    onGameOver: ({ score, collectedCoins }) => {
      const summary = state.previewRunnerReward({ score, collectedCoins });
      pendingRunnerSummary = summary;

      document.getElementById("result-score").textContent = String(summary.score);
      document.getElementById("result-highscore").textContent = String(summary.highScore);
      document.getElementById("reward-xp").textContent = `+${summary.xpGain} XP`;
      document.getElementById("reward-coins").textContent = `+${summary.coinsGain} Xu`;
      document.getElementById("reward-mood").textContent = `+${summary.moodGain}`;
      document.getElementById("reward-hunger").textContent = `-${summary.hungerCost}`;
      runnerNewRecordEl.classList.toggle("hidden", !summary.isNewRecord);

      runnerResultOverlay.classList.remove("hidden");
      runnerReplayButton.focus({ preventScroll: true });
    },
  };

  function setRunnerLoadStatus(message, buttonText, disabled) {
    runnerLoadStatus.hidden = !message;
    runnerLoadStatus.textContent = message;
    runnerStartButton.textContent = buttonText;
    runnerStartButton.disabled = disabled;
  }

  async function prepareRunner(autoStart = false) {
    const loadId = ++runnerLoadId;
    runnerReady = false;
    const snap = state.getSnapshot();
    runnerPetTagEl.textContent = `${snap.petStageName} • Cấp ${snap.level}`;
    runnerResultOverlay.classList.add("hidden");
    runnerStartOverlay.classList.remove("hidden");
    setRunnerLoadStatus("Đang tải mô hình thú cưng…", "Bắt đầu chạy", true);
    if (autoStart) runnerStage.focus({ preventScroll: true });

    if (!farmRunner) {
      try {
        farmRunner = new FarmRunnerGame(document.getElementById("runner-canvas-container"), runnerCallbacks);
      } catch {
        setRunnerLoadStatus("Trình duyệt không mở được WebGL cho mini-game.", "Thử lại", false);
        return;
      }
    }
    if (!farmRunner.isMounted) farmRunner.open();

    try {
      const loaded = await farmRunner.loadPet(snap.petType, snap.petStage);
      if (loadId !== runnerLoadId || !loaded) return;
    } catch {
      if (loadId === runnerLoadId) {
        setRunnerLoadStatus("Không tải được mô hình thú cưng. Hãy bấm Thử lại.", "Thử lại", false);
      }
      return;
    }

    runnerReady = true;
    setRunnerLoadStatus("", "Bắt đầu chạy", false);
    if (autoStart) startRunner();
  }

  function claimPendingReward() {
    if (!pendingRunnerSummary) return null;
    const summary = pendingRunnerSummary;
    pendingRunnerSummary = null;
    const res = state.applyRunnerReward(summary);
    refreshAll();
    return res;
  }

  function closeRunner() {
    runnerLoadId += 1;
    runnerReady = false;
    farmRunner?.close();
    ui.toggleModal(RUNNER_MODAL, false);
  }

  function startRunner() {
    const check = state.canPlayMinigame();
    if (!check.ok) {
      closeRunner();
      ui.spawnFloatingText(check.message);
      return;
    }
    if (!runnerReady || !farmRunner.startRun()) return;
    runnerStartOverlay.classList.add("hidden");
    runnerStage.focus({ preventScroll: true });
  }

  function leaveRunner() {
    const res = claimPendingReward();
    closeRunner();
    if (res) {
      ui.spawnFloatingText(res.fxText);
      scene3d?.triggerBounce(res.evolved ? 1.5 : 1.25);
    }
  }

  // Nút FEED
  document.getElementById("btn-feed").addEventListener("click", () => {
    const res = state.feed();
    if (!res.ok) {
      ui.spawnFloatingText(res.message);
      refreshAll();
      return;
    }
    ui.spawnFloatingText(res.fxText);
    scene3d?.triggerBounce(res.evolved ? 1.5 : 1.0);
    refreshAll();
  });

  // Nút PLAY -> mở Cửa sổ Chọn Mini-game & Bảng xếp hạng
  let activeHubTab = "games";
  let activeLbGame = "runner";
  let cachedLeaderboard = null;

  const hubTabButtons = document.querySelectorAll("#hub-tabs [data-hub-tab]");
  const hubGamesPanel = document.getElementById("hub-games-panel");
  const hubLeaderboardPanel = document.getElementById("hub-leaderboard-panel");
  const lbSubButtons = document.querySelectorAll("#leaderboard-game-tabs [data-lb-game]");
  const leaderboardListEl = document.getElementById("leaderboard-list");

  async function loadLeaderboard(force = true) {
    if (!force && cachedLeaderboard) {
      ui.renderLeaderboard(cachedLeaderboard[activeLbGame] || [], activeLbGame);
      return;
    }

    leaderboardListEl.innerHTML = `<p class="leaderboard-empty">Đang tải bảng xếp hạng...</p>`;
    try {
      await state.flushPendingSave();
      const response = await fetch("/api/leaderboard", { credentials: "same-origin" });
      const body = await response.json();
      if (!response.ok || !body?.ok || !body.leaderboard) {
        throw new Error("Load failed");
      }
      cachedLeaderboard = body.leaderboard;
      ui.renderLeaderboard(cachedLeaderboard[activeLbGame] || [], activeLbGame);
    } catch {
      leaderboardListEl.innerHTML = `<p class="leaderboard-empty">Không tải được bảng xếp hạng từ máy chủ.</p>`;
    }
  }

  function switchHubTab(tabName) {
    activeHubTab = tabName;
    const isGames = tabName === "games";
    hubGamesPanel.hidden = !isGames;
    hubLeaderboardPanel.hidden = isGames;
    hubTabButtons.forEach((btn) => {
      btn.setAttribute("aria-pressed", String(btn.dataset.hubTab === tabName));
    });
    if (!isGames) {
      loadLeaderboard(true);
    }
  }

  hubTabButtons.forEach((btn) => {
    btn.addEventListener("click", () => switchHubTab(btn.dataset.hubTab));
  });

  lbSubButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      activeLbGame = btn.dataset.lbGame;
      lbSubButtons.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      loadLeaderboard(false);
    });
  });

  document.getElementById("btn-refresh-leaderboard").addEventListener("click", () => {
    loadLeaderboard(true);
  });

  playButton.addEventListener("click", (event) => {
    refreshAll();
    switchHubTab("games");
    ui.toggleModal(HUB_MODAL, true, event.currentTarget);
  });

  // Chọn Mini-game: Nông Trại Vượt Rào
  document.getElementById("btn-launch-runner").addEventListener("click", () => {
    const check = state.canPlayMinigame();
    ui.toggleModal(HUB_MODAL, false);
    if (!check.ok) {
      ui.spawnFloatingText(check.message);
      return;
    }

    runnerHighScoreEl.textContent = String(state.getSnapshot().runnerHighScore);
    runnerScoreEl.textContent = "0";
    runnerCoinsEl.textContent = "0";
    ui.toggleModal(RUNNER_MODAL, true, playButton);
    prepareRunner();
  });

  // Bắt đầu chạy trong Farm Runner
  runnerStartButton.addEventListener("click", () => {
    if (runnerStartOverlay.classList.contains("hidden")) return;
    if (runnerReady) startRunner();
    else prepareRunner();
  });

  // Nhận thưởng & Chơi lại ngay
  runnerReplayButton.addEventListener("click", () => {
    if (!claimPendingReward()) return;
    const check = state.canPlayMinigame();
    if (!check.ok) {
      closeRunner();
      ui.spawnFloatingText(check.message);
      return;
    }
    prepareRunner(true);
  });

  document.getElementById("btn-runner-claim").addEventListener("click", leaveRunner);
  document.getElementById("btn-exit-runner").addEventListener("click", leaveRunner);

  // Mini-game: Lật Thẻ Nông Trại (4x3, 60 giây)
  const MEMORY_MODAL = "modal-farm-memory";
  let farmMemory;

  const memoryTimerEl = document.getElementById("memory-timer");
  const memoryTimerStatEl = memoryTimerEl.closest(".memory-timer-stat");
  const memoryPairsEl = document.getElementById("memory-pairs");
  const memoryMovesEl = document.getElementById("memory-moves");
  const memoryBestTimeEl = document.getElementById("memory-besttime");
  const memoryStartOverlay = document.getElementById("memory-start-overlay");
  const memoryResultOverlay = document.getElementById("memory-result-overlay");
  const memoryResultTitleEl = document.getElementById("memory-result-title");
  const memoryResultSubtitleEl = document.getElementById("memory-result-subtitle");
  const memoryNewRecordEl = document.getElementById("memory-new-record");
  const memoryReplayButton = document.getElementById("btn-memory-replay");

  const formatBestTime = (seconds) => (seconds > 0 ? `${seconds}s` : "Chưa có");

  const memoryCallbacks = {
    onHudUpdate: ({ timeLeft, matchedPairs, totalPairs, moves }) => {
      memoryTimerEl.textContent = `${timeLeft}s`;
      memoryTimerStatEl?.classList.toggle("is-low", timeLeft <= 10);
      memoryPairsEl.textContent = `${matchedPairs} / ${totalPairs}`;
      memoryMovesEl.textContent = String(moves);
    },
    onGameOver: (result) => {
      const summary = state.previewMemoryReward(result);
      state.applyMemoryReward(summary);
      refreshAll();

      memoryResultTitleEl.textContent = summary.won ? "TÌM ĐỦ 6 CẶP!" : "HẾT GIỜ RỒI!";
      memoryResultSubtitleEl.textContent = summary.won
        ? `Hoàn thành trong ${summary.elapsedSeconds} giây với ${summary.moves} lượt lật.`
        : `Tìm được ${summary.matchedPairs}/${summary.totalPairs} cặp. Tìm đủ 6 cặp trong 60s để nhận xu!`;

      document.getElementById("memory-result-pairs").textContent = `${summary.matchedPairs} / ${summary.totalPairs}`;
      document.getElementById("memory-result-time").textContent = `${summary.elapsedSeconds}s`;
      document.getElementById("memory-reward-coins").textContent = `+${summary.coinsGain} Xu`;
      memoryNewRecordEl.classList.toggle("hidden", !summary.isNewRecord);
      memoryBestTimeEl.textContent = formatBestTime(summary.bestTime);

      memoryResultOverlay.classList.remove("hidden");
      memoryReplayButton.focus({ preventScroll: true });
    },
  };

  function closeMemoryGame() {
    farmMemory?.close();
    ui.toggleModal(MEMORY_MODAL, false);
  }

  document.getElementById("btn-launch-memory").addEventListener("click", () => {
    ui.toggleModal(HUB_MODAL, false);

    if (!farmMemory) {
      farmMemory = new FarmMemoryGame(document.getElementById("memory-grid"), memoryCallbacks);
    }

    memoryBestTimeEl.textContent = formatBestTime(state.getSnapshot().memoryBestTime);
    memoryResultOverlay.classList.add("hidden");
    memoryStartOverlay.classList.remove("hidden");
    farmMemory.open();
    ui.toggleModal(MEMORY_MODAL, true, playButton);
  });

  document.getElementById("btn-memory-start").addEventListener("click", () => {
    if (!farmMemory || memoryStartOverlay.classList.contains("hidden")) return;
    memoryStartOverlay.classList.add("hidden");
    farmMemory.startRound();
  });

  memoryReplayButton.addEventListener("click", () => {
    if (memoryResultOverlay.classList.contains("hidden")) return;
    memoryBestTimeEl.textContent = formatBestTime(state.getSnapshot().memoryBestTime);
    memoryResultOverlay.classList.add("hidden");
    farmMemory.startRound();
  });

  document.getElementById("btn-memory-return").addEventListener("click", closeMemoryGame);
  document.getElementById("btn-exit-memory").addEventListener("click", closeMemoryGame);

  // Mini-game: Hứng Cỏ Vàng (di chuyển trái-phải, vật rơi từ trên xuống, va chạm AABB)
  const CATCHER_MODAL = "modal-farm-catcher";
  let farmCatcher;
  let pendingCatcherSummary = null;

  const catcherTimerEl = document.getElementById("catcher-timer");
  const catcherTimerStatEl = catcherTimerEl.closest(".catcher-timer-stat");
  const catcherScoreEl = document.getElementById("catcher-score");
  const catcherHighScoreEl = document.getElementById("catcher-highscore");
  const catcherPetTagEl = document.getElementById("catcher-pet-tag");
  const catcherStageEl = document.getElementById("catcher-stage");
  const catcherStartOverlay = document.getElementById("catcher-start-overlay");
  const catcherResultOverlay = document.getElementById("catcher-result-overlay");
  const catcherResultSubtitleEl = document.getElementById("catcher-result-subtitle");
  const catcherNewRecordEl = document.getElementById("catcher-new-record");
  const catcherReplayButton = document.getElementById("btn-catcher-replay");

  const catcherCallbacks = {
    onHudUpdate: ({ score, timeLeft }) => {
      catcherScoreEl.textContent = String(score);
      catcherTimerEl.textContent = `${timeLeft}s`;
      catcherTimerStatEl?.classList.toggle("is-low", timeLeft <= 10);
      const best = Math.max(score, state.getSnapshot().catcherHighScore);
      catcherHighScoreEl.textContent = String(best);
    },
    onGameOver: ({ score, caughtGrass, hitObstacles }) => {
      const summary = state.previewCatcherReward({ score, caughtGrass, hitObstacles });
      pendingCatcherSummary = summary;

      catcherResultSubtitleEl.textContent = `Hứng được ${summary.caughtGrass} bó cỏ vàng • Chạm ${summary.hitObstacles} vật cản.`;
      document.getElementById("catcher-result-score").textContent = String(summary.score);
      document.getElementById("catcher-result-highscore").textContent = String(summary.highScore);
      document.getElementById("catcher-reward-coins").textContent = `+${summary.coinsGain} Xu`;
      document.getElementById("catcher-reward-xp").textContent = `+${summary.xpGain} XP`;
      document.getElementById("catcher-reward-mood").textContent = `+${summary.moodGain}`;
      document.getElementById("catcher-reward-hunger").textContent = `-${summary.hungerCost}`;
      catcherNewRecordEl.classList.toggle("hidden", !summary.isNewRecord);

      catcherResultOverlay.classList.remove("hidden");
      catcherReplayButton.focus({ preventScroll: true });
    },
  };

  function claimPendingCatcherReward() {
    if (!pendingCatcherSummary) return null;
    const summary = pendingCatcherSummary;
    pendingCatcherSummary = null;
    const res = state.applyCatcherReward(summary);
    refreshAll();
    return res;
  }

  function closeCatcherGame() {
    farmCatcher?.close();
    ui.toggleModal(CATCHER_MODAL, false);
  }

  function leaveCatcherGame() {
    const res = claimPendingCatcherReward();
    closeCatcherGame();
    if (res) {
      ui.spawnFloatingText(res.fxText);
      scene3d?.triggerBounce(res.evolved ? 1.5 : 1.25);
    }
  }

  document.getElementById("btn-launch-catcher").addEventListener("click", () => {
    const check = state.canPlayMinigame();
    ui.toggleModal(HUB_MODAL, false);
    if (!check.ok) {
      ui.spawnFloatingText(check.message);
      return;
    }

    if (!farmCatcher) {
      farmCatcher = new FarmCatcherGame(document.getElementById("catcher-canvas"), catcherCallbacks);
    }

    const snap = state.getSnapshot();
    pendingCatcherSummary = null;
    catcherPetTagEl.textContent = `${snap.petStageName} • Cấp ${snap.level}`;
    catcherHighScoreEl.textContent = String(snap.catcherHighScore);
    catcherResultOverlay.classList.add("hidden");
    catcherStartOverlay.classList.remove("hidden");
    farmCatcher.open(snap.petType);
    ui.toggleModal(CATCHER_MODAL, true, playButton);
  });

  document.getElementById("btn-catcher-start").addEventListener("click", () => {
    const check = state.canPlayMinigame();
    if (!check.ok) {
      closeCatcherGame();
      ui.spawnFloatingText(check.message);
      return;
    }
    catcherStartOverlay.classList.add("hidden");
    catcherStageEl.focus({ preventScroll: true });
    farmCatcher.startRound();
  });

  catcherReplayButton.addEventListener("click", () => {
    if (!claimPendingCatcherReward()) return;
    const check = state.canPlayMinigame();
    if (!check.ok) {
      closeCatcherGame();
      ui.spawnFloatingText(check.message);
      return;
    }
    const snap = state.getSnapshot();
    catcherPetTagEl.textContent = `${snap.petStageName} • Cấp ${snap.level}`;
    catcherHighScoreEl.textContent = String(snap.catcherHighScore);
    catcherResultOverlay.classList.add("hidden");
    catcherStageEl.focus({ preventScroll: true });
    farmCatcher.open(snap.petType);
    farmCatcher.startRound();
  });

  document.getElementById("btn-catcher-claim").addEventListener("click", leaveCatcherGame);
  document.getElementById("btn-exit-catcher").addEventListener("click", leaveCatcherGame);

  // Mini-game 4: Thú Cưng Tập Bay (Flappy Bird 2.5D)
  const FLAPPY_MODAL = "modal-farm-flappy";
  let farmFlappy;
  let flappyLoadId = 0;
  let flappyReady = false;
  let pendingFlappySummary = null;

  const flappyScoreEl = document.getElementById("flappy-score");
  const flappyHighScoreEl = document.getElementById("flappy-highscore");
  const flappyCoinsEl = document.getElementById("flappy-coins");
  const flappyPetTagEl = document.getElementById("flappy-pet-tag");
  const flappyStartOverlay = document.getElementById("flappy-start-overlay");
  const flappyResultOverlay = document.getElementById("flappy-result-overlay");
  const flappyNewRecordEl = document.getElementById("flappy-new-record");
  const flappyStage = document.getElementById("flappy-stage");
  const flappyStartButton = document.getElementById("btn-flappy-start");
  const flappyReplayButton = document.getElementById("btn-flappy-replay");
  const flappyLoadStatus = document.getElementById("flappy-load-status");

  const flappyCallbacks = {
    onHudUpdate: ({ score, collectedCoins }) => {
      flappyScoreEl.textContent = String(score);
      flappyCoinsEl.textContent = String(collectedCoins);
      const best = Math.max(score, state.getSnapshot().flappyHighScore);
      flappyHighScoreEl.textContent = String(best);
    },
    onGameOver: ({ score, collectedCoins }) => {
      const summary = state.previewFlappyReward({ score, collectedCoins });
      pendingFlappySummary = summary;

      document.getElementById("flappy-result-score").textContent = String(summary.score);
      document.getElementById("flappy-result-highscore").textContent = String(summary.highScore);
      document.getElementById("flappy-reward-xp").textContent = `+${summary.xpGain} XP`;
      document.getElementById("flappy-reward-coins").textContent = `+${summary.coinsGain} Xu`;
      document.getElementById("flappy-reward-mood").textContent = `+${summary.moodGain}`;
      document.getElementById("flappy-reward-hunger").textContent = `-${summary.hungerCost}`;
      flappyNewRecordEl.classList.toggle("hidden", !summary.isNewRecord);

      flappyResultOverlay.classList.remove("hidden");
      flappyReplayButton.focus({ preventScroll: true });
    },
  };

  function setFlappyLoadStatus(message, buttonText, disabled) {
    flappyLoadStatus.hidden = !message;
    flappyLoadStatus.textContent = message;
    flappyStartButton.textContent = buttonText;
    flappyStartButton.disabled = disabled;
  }

  async function prepareFlappy(autoStart = false) {
    const loadId = ++flappyLoadId;
    flappyReady = false;
    const snap = state.getSnapshot();
    flappyPetTagEl.textContent = `${snap.petStageName} • Cấp ${snap.level}`;
    flappyResultOverlay.classList.add("hidden");
    flappyStartOverlay.classList.remove("hidden");
    setFlappyLoadStatus("Đang tải mô hình & gắn cánh bay…", "Cất cánh ngay", true);
    if (autoStart) flappyStage.focus({ preventScroll: true });

    if (!farmFlappy) {
      try {
        farmFlappy = new FarmFlappyGame(document.getElementById("flappy-canvas-container"), flappyCallbacks);
      } catch {
        setFlappyLoadStatus("Trình duyệt không mở được WebGL cho mini-game.", "Thử lại", false);
        return;
      }
    }
    if (!farmFlappy.isMounted) farmFlappy.open();

    try {
      const loaded = await farmFlappy.loadPet(snap.petType, snap.petStage);
      if (loadId !== flappyLoadId || !loaded) return;
    } catch {
      if (loadId === flappyLoadId) {
        setFlappyLoadStatus("Không tải được mô hình thú cưng. Hãy bấm Thử lại.", "Thử lại", false);
      }
      return;
    }

    flappyReady = true;
    setFlappyLoadStatus("", "Cất cánh ngay", false);
    if (autoStart) startFlappy();
  }

  function claimPendingFlappyReward() {
    if (!pendingFlappySummary) return null;
    const summary = pendingFlappySummary;
    pendingFlappySummary = null;
    const res = state.applyFlappyReward(summary);
    refreshAll();
    return res;
  }

  function closeFlappy() {
    flappyLoadId += 1;
    flappyReady = false;
    farmFlappy?.close();
    ui.toggleModal(FLAPPY_MODAL, false);
  }

  function startFlappy() {
    const check = state.canPlayMinigame();
    if (!check.ok) {
      closeFlappy();
      ui.spawnFloatingText(check.message);
      return;
    }
    if (!flappyReady || !farmFlappy.startRun()) return;
    flappyStartOverlay.classList.add("hidden");
    flappyStage.focus({ preventScroll: true });
  }

  function leaveFlappy() {
    const res = claimPendingFlappyReward();
    closeFlappy();
    if (res) {
      ui.spawnFloatingText(res.fxText);
      scene3d?.triggerBounce(res.evolved ? 1.5 : 1.25);
    }
  }

  document.getElementById("btn-launch-flappy").addEventListener("click", () => {
    const check = state.canPlayMinigame();
    ui.toggleModal(HUB_MODAL, false);
    if (!check.ok) {
      ui.spawnFloatingText(check.message);
      return;
    }

    flappyHighScoreEl.textContent = String(state.getSnapshot().flappyHighScore);
    flappyScoreEl.textContent = "0";
    flappyCoinsEl.textContent = "0";
    ui.toggleModal(FLAPPY_MODAL, true, playButton);
    prepareFlappy();
  });

  flappyStartButton.addEventListener("click", () => {
    if (flappyStartOverlay.classList.contains("hidden")) return;
    if (flappyReady) startFlappy();
    else prepareFlappy();
  });

  flappyReplayButton.addEventListener("click", () => {
    if (!claimPendingFlappyReward()) return;
    const check = state.canPlayMinigame();
    if (!check.ok) {
      closeFlappy();
      ui.spawnFloatingText(check.message);
      return;
    }
    prepareFlappy(true);
  });

  document.getElementById("btn-flappy-claim").addEventListener("click", leaveFlappy);
  document.getElementById("btn-exit-flappy").addEventListener("click", leaveFlappy);

  // Nút SHOP
  const shopFeedback = document.getElementById("shop-feedback");
  const shopDecorFeedback = document.getElementById("shop-decor-feedback");
  const updateShopDecor = setupShopDecor(state, {
    onSuccess: (res) => {
      shopDecorFeedback.hidden = true;
      shopDecorFeedback.textContent = "";
      refreshAll();
      if (res.unlocked && res.chargedCoins > 0) {
        ui.spawnFloatingText(`Đã mở khóa! -${res.chargedCoins} Xu`);
      }
      ui.toggleModal("modal-shop", false);
    },
    onError: (message) => {
      shopDecorFeedback.hidden = false;
      shopDecorFeedback.textContent = message;
      shopDecorFeedback.scrollIntoView({ block: "nearest" });
    },
  });

  document.getElementById("btn-shop").addEventListener("click", (event) => {
    shopFeedback.hidden = true;
    shopFeedback.textContent = "";
    shopDecorFeedback.hidden = true;
    shopDecorFeedback.textContent = "";
    updateShopDecor();
    ui.toggleModal("modal-shop", true, event.currentTarget);
  });

  document.querySelectorAll(".buy-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const res = state.buyItem(btn.dataset.item);
      if (!res.ok) {
        shopFeedback.hidden = false;
        shopFeedback.textContent = res.message;
        shopFeedback.scrollIntoView({ block: "nearest" });
        return;
      }
      ui.toggleModal("modal-shop", false);
      ui.spawnFloatingText(res.fxText);
      scene3d?.triggerBounce(res.evolved ? 1.5 : 1.15);
      refreshAll();
    });
  });

  // Công cụ Admin trong Cài đặt (chỉ hoạt động khi account.role === 'admin')
  document.querySelectorAll(".period-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const res = await state.adminSetTime({ timeMode: btn.dataset.timeMode });
      if (!res.ok) {
        ui.spawnFloatingText(res.message);
        return;
      }
      refreshAll();
    });
  });

  document.querySelectorAll("[data-admin-minutes]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const minutes = Number(btn.dataset.adminMinutes);
      const res = await state.adminSetTime({ timeMode: "auto", gameMinutes: minutes });
      if (!res.ok) {
        ui.spawnFloatingText(res.message);
        return;
      }
      refreshAll();
    });
  });

  document.getElementById("btn-admin-coins").addEventListener("click", async () => {
    const res = await state.adminGrant({ coins: 200 });
    if (res.ok) {
      refreshAll();
      ui.spawnFloatingText("+200 Xu (Admin)");
    }
  });

  document.getElementById("btn-admin-xp").addEventListener("click", async () => {
    const res = await state.adminGrant({ xp: 500 });
    if (res.ok) {
      refreshAll();
      ui.spawnFloatingText(res.evolved ? "NÂNG CẤP LEVEL 2!" : "+500 XP (Admin)");
      if (res.evolved) scene3d?.triggerBounce(1.5);
    }
  });

  document.getElementById("btn-admin-reset").addEventListener("click", async () => {
    const res = await state.adminGrant({ resetStats: true });
    if (res.ok) {
      refreshAll();
      ui.spawnFloatingText("Đã hồi đầy chỉ số!");
    }
  });

  // Cài đặt & Đăng xuất
  document.getElementById("btn-settings").addEventListener("click", (event) => {
    ui.toggleModal("modal-settings", true, event.currentTarget);
  });

  document.getElementById("toggle-dark-theme").addEventListener("change", (e) => {
    state.setUiTheme(e.target.checked ? "dark" : "light");
    refreshAll();
  });

  document.getElementById("toggle-sky-by-time").addEventListener("change", (e) => {
    state.setSkyByTime(e.target.checked);
    refreshAll();
  });

  document.getElementById("btn-logout").addEventListener("click", async () => {
    const confirmed = window.confirm("Bạn có chắc muốn đăng xuất khỏi tài khoản?");
    if (!confirmed) return;
    await state.logout();
  });

  document.querySelectorAll("[data-close]").forEach((btn) => {
    btn.addEventListener("click", () => ui.toggleModal(btn.dataset.close, false));
  });

  // Bộ đếm thời gian: 1 giây thực tế = 1 phút game (24 phút thực = 24 giờ game)
  setInterval(() => {
    state.advanceGameMinute();
    ui.renderClock(state.getSnapshot());
  }, 1000);

  // Giảm chỉ số theo thời gian (mỗi 20 giây)
  setInterval(() => {
    state.tickDecay();
    refreshAll();
  }, 20000);

  window.addEventListener("pagehide", () => {
    state.saveClockProgress();
  });
}

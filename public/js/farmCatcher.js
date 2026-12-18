import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { PET_CATALOG } from "./petCatalog.js?v=4";
import { loadPetGltf, fitPetSize, PetAnimator } from "./petModelHelper.js?v=5";

export const CATCHER_ROUND_SECONDS = 45;
const STAGE_WIDTH = 1080;
const STAGE_HEIGHT = 600;
const GROUND_Y = 576;

const PLAYER_WIDTH = 118;
const PLAYER_HEIGHT = 148;
const PLAYER_SPEED = 630;
const GRASS_POINTS = 10;
const WHEAT_POINTS = 20;
const OBSTACLE_PENALTY = 10;
const BOMB_TIME_PENALTY_MS = 3000;

function boxesOverlap(a, b) {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

function loadSprite(src) {
  const entry = { img: new Image(), loaded: false };
  entry.img.onload = () => {
    entry.loaded = true;
  };
  entry.img.src = src;
  return entry;
}

export class FarmCatcherGame {
  constructor(canvas, { onHudUpdate, onGameOver } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.onHudUpdate = onHudUpdate || (() => {});
    this.onGameOver = onGameOver || (() => {});

    this.canvas.width = STAGE_WIDTH;
    this.canvas.height = STAGE_HEIGHT;

    this.isMounted = false;
    this.isRunning = false;
    this.rafId = null;
    this.lastFrameTime = 0;

    // Bộ tranh minh họa vật phẩm & giỏ mây
    this.sprites = {
      grass: loadSprite("assets/items/grass.png"),
      wheat: loadSprite("assets/minigames/catcher-wheat.png"),
      bomb: loadSprite("assets/minigames/catcher-bomb.png"),
      basket: loadSprite("assets/minigames/catcher-basket.png"),
    };

    // Bộ dựng mô hình thú cưng 3D offscreen (hiển thị trực tiếp cùng giỏ mây)
    this.loader = new GLTFLoader();
    this.modelCache = new Map();
    this.petLoadId = 0;
    this.petModelKey = null;
    this.petReady = false;
    this.animator = new PetAnimator();
    this.petYaw = 0;
    this.#initPetRenderer();

    // Trạng thái thú cưng & giỏ hứng
    this.petType = "cow";
    this.petStage = 1;
    this.playerX = (STAGE_WIDTH - PLAYER_WIDTH) / 2;
    this.playerY = GROUND_Y - PLAYER_HEIGHT;
    this.facing = 1;
    this.moveTilt = 0;
    this.catchBounce = 0;
    this.hitShake = 0;
    this.hitFlash = 0;
    this.hitFlashType = "grass";
    this.isMoving = false;

    // Điều khiển
    this.keys = { left: false, right: false };
    this.pointerTargetX = null;
    this.isPointerActive = false;

    // Vật rơi, hạt hiệu ứng, chữ bay & điểm
    this.items = [];
    this.popups = [];
    this.particles = [];
    this.spawnTimer = 0.5;
    this.score = 0;
    this.combo = 0;
    this.caughtGrass = 0;
    this.hitObstacles = 0;
    this.timeLeft = CATCHER_ROUND_SECONDS;
    this.endTimestamp = 0;

    this.#bindControls();
  }

  #initPetRenderer() {
    this.petScene = new THREE.Scene();
    this.petCamera = new THREE.PerspectiveCamera(32, 1, 0.1, 20);
    this.petCamera.position.set(0, 0.72, 3.15);
    this.petCamera.lookAt(0, 0.48, 0);

    this.petRenderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: "high-performance",
    });
    this.petRenderer.setSize(220, 220);
    this.petRenderer.setPixelRatio(1);
    this.petRenderer.outputColorSpace = THREE.SRGBColorSpace;
    this.petRenderer.toneMapping = THREE.ACESFilmicToneMapping;

    const hemi = new THREE.HemisphereLight(0xffffff, 0xdce8cc, 1.35);
    this.petScene.add(hemi);
    const sun = new THREE.DirectionalLight(0xffffff, 1.35);
    sun.position.set(2.5, 5, 4);
    this.petScene.add(sun);

    this.petPivot = new THREE.Group();
    this.petScene.add(this.petPivot);
  }

  async setPet(petType, stage = 1) {
    const loadId = ++this.petLoadId;
    const pet = PET_CATALOG[petType] || PET_CATALOG.cow;
    const targetStage = stage >= 2 ? 2 : 1;
    const cfg = pet.models[targetStage];
    const cacheKey = `${pet.id}_${targetStage}`;

    this.petType = pet.id;
    this.petStage = targetStage;

    if (this.petModelKey === cacheKey && this.petReady) return;

    this.petReady = false;
    try {
      const { scene: model, animations } = await loadPetGltf(this.loader, this.modelCache, cacheKey, cfg.url, { castShadow: false });
      if (loadId !== this.petLoadId) return;

      fitPetSize(model, 1.05);

      this.petPivot.clear();
      this.petPivot.add(model);
      this.petModelKey = cacheKey;
      this.petReady = true;
      this.animator.bind(model, animations, "Creature_Idle");

      if (this.isMounted && !this.isRunning) {
        this.#render();
      }
    } catch {
      // Giữ trạng thái an toàn nếu không tải được mô hình 3D.
    }
  }

  #playClip(name, opts = {}) {
    return this.animator.play(name, opts);
  }

  open(petType, stage = 1) {
    this.isMounted = true;
    this.resetState();
    this.setPet(petType, stage);
    this.#render();
  }

  startRound() {
    if (!this.isMounted) return;
    this.resetState();
    this.isRunning = true;
    this.endTimestamp = performance.now() + CATCHER_ROUND_SECONDS * 1000;
    this.lastFrameTime = performance.now();
    this.#emitHud();

    if (!this.rafId) {
      this.rafId = requestAnimationFrame((ts) => this.#loop(ts));
    }
  }

  close() {
    this.isMounted = false;
    this.isRunning = false;
    this.keys.left = false;
    this.keys.right = false;
    this.isPointerActive = false;
    this.pointerTargetX = null;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  resetState() {
    this.isRunning = false;
    this.playerX = (STAGE_WIDTH - PLAYER_WIDTH) / 2;
    this.playerY = GROUND_Y - PLAYER_HEIGHT;
    this.facing = 1;
    this.petYaw = 0;
    this.moveTilt = 0;
    this.catchBounce = 0;
    this.hitShake = 0;
    this.hitFlash = 0;
    this.isMoving = false;
    this.keys.left = false;
    this.keys.right = false;
    this.isPointerActive = false;
    this.pointerTargetX = null;

    this.items = [];
    this.popups = [];
    this.particles = [];
    this.spawnTimer = 0.4;
    this.score = 0;
    this.combo = 0;
    this.caughtGrass = 0;
    this.hitObstacles = 0;
    this.timeLeft = CATCHER_ROUND_SECONDS;
    this.#playClip("Creature_Idle", { fadeSec: 0.1 });
    this.#emitHud();
  }

  #emitHud() {
    this.onHudUpdate({
      score: this.score,
      timeLeft: this.timeLeft,
      caughtGrass: this.caughtGrass,
      hitObstacles: this.hitObstacles,
    });
  }

  #getPlayerBox() {
    // Khung hứng khớp miệng giỏ đội trên đầu thú cưng
    const insetX = 18;
    const insetTop = 8;
    return {
      left: this.playerX + insetX,
      right: this.playerX + PLAYER_WIDTH - insetX,
      top: this.playerY + insetTop,
      bottom: this.playerY + PLAYER_HEIGHT - 16,
    };
  }

  #getItemBox(item) {
    const pad = 6;
    return {
      left: item.x + pad,
      right: item.x + item.width - pad,
      top: item.y + pad,
      bottom: item.y + item.height - pad,
    };
  }

  #spawnItem() {
    const elapsedRatio = 1 - this.timeLeft / CATCHER_ROUND_SECONDS;
    const obstacleChance = Math.min(0.36, 0.24 + elapsedRatio * 0.12);
    const roll = Math.random();

    let type = "grass";
    if (roll < obstacleChance) {
      type = "obstacle";
    } else if (roll < obstacleChance + 0.22) {
      type = "wheat";
    }

    const size = type === "wheat" ? 66 : (type === "obstacle" ? 58 : 60);
    const margin = 36;
    const x = margin + Math.random() * (STAGE_WIDTH - size - margin * 2);
    const baseSpeed = type === "obstacle" ? 245 : (type === "wheat" ? 235 : 205);
    const speed = baseSpeed + elapsedRatio * 125 + Math.random() * 60;

    this.items.push({
      type,
      x,
      y: -size,
      width: size,
      height: size,
      speed,
      rot: (Math.random() - 0.5) * 0.35,
      rotSpeed: (Math.random() - 0.5) * 1.4,
    });
  }

  #addPopup(text, x, y, color) {
    this.popups.push({
      text,
      x,
      y,
      color,
      life: 0.85,
      maxLife: 0.85,
    });
  }

  #spawnParticles(x, y, colors, count = 8) {
    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const spd = 70 + Math.random() * 140;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - 65,
        size: 3.5 + Math.random() * 4,
        color: colors[i % colors.length],
        life: 0.48 + Math.random() * 0.18,
        maxLife: 0.66,
      });
    }
  }

  #update(dt, now) {
    if (!this.isRunning) return;

    const remainingMs = Math.max(0, this.endTimestamp - now);
    const nextSeconds = Math.ceil(remainingMs / 1000);
    if (nextSeconds !== this.timeLeft) {
      this.timeLeft = nextSeconds;
      this.#emitHud();
    }

    if (remainingMs <= 0) {
      this.isRunning = false;
      this.onGameOver({
        score: this.score,
        caughtGrass: this.caughtGrass,
        hitObstacles: this.hitObstacles,
      });
      return;
    }

    // Di chuyển sang trái / phải
    let moveDir = 0;
    let movedAxis = 0;
    if (this.keys.left) moveDir -= 1;
    if (this.keys.right) moveDir += 1;

    if (moveDir !== 0) {
      this.playerX += moveDir * PLAYER_SPEED * dt;
      this.facing = moveDir;
      movedAxis = moveDir;
      this.pointerTargetX = null;
    } else if (this.pointerTargetX !== null) {
      const targetLeft = this.pointerTargetX - PLAYER_WIDTH / 2;
      const diff = targetLeft - this.playerX;
      if (Math.abs(diff) > 3) {
        const step = Math.sign(diff) * Math.min(Math.abs(diff), PLAYER_SPEED * 1.4 * dt);
        this.playerX += step;
        this.facing = Math.sign(diff);
        movedAxis = Math.sign(diff);
      }
    }

    this.playerX = Math.max(12, Math.min(STAGE_WIDTH - PLAYER_WIDTH - 12, this.playerX));

    // Xoay hướng & animation chạy/đứng cho thú 3D
    this.isMoving = Math.abs(movedAxis) > 0.05;
    const targetYaw = this.isMoving ? movedAxis * 0.65 : this.facing * 0.18;
    this.petYaw += (targetYaw - this.petYaw) * Math.min(1, dt * 12);
    if (this.petPivot) {
      this.petPivot.rotation.y = this.petYaw;
    }
    if (this.isMoving) {
      this.#playClip("Creature_Trot", { fadeSec: 0.1, timeScale: 1.25 });
    } else {
      this.#playClip("Creature_Idle", { fadeSec: 0.14, timeScale: 1 });
    }
    this.animator.update(dt);

    // Nghiêng nhẹ, nhún giỏ khi hứng & rung nhẹ khi chạm bom
    const targetTilt = movedAxis * 0.09;
    this.moveTilt += (targetTilt - this.moveTilt) * Math.min(1, dt * 14);
    if (this.catchBounce > 0) this.catchBounce = Math.max(0, this.catchBounce - dt * 4.4);
    if (this.hitShake > 0) this.hitShake = Math.max(0, this.hitShake - dt * 4.2);
    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt * 3.4);

    // Sinh vật rơi
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.#spawnItem();
      const elapsedRatio = 1 - this.timeLeft / CATCHER_ROUND_SECONDS;
      const minInterval = Math.max(0.3, 0.58 - elapsedRatio * 0.24);
      this.spawnTimer = minInterval + Math.random() * 0.28;
    }

    // Kiểm tra va chạm
    const playerBox = this.#getPlayerBox();
    let hudDirty = false;

    for (let i = this.items.length - 1; i >= 0; i -= 1) {
      const item = this.items[i];
      item.y += item.speed * dt;
      item.rot += item.rotSpeed * dt;

      const itemBox = this.#getItemBox(item);
      if (boxesOverlap(playerBox, itemBox)) {
        const centerX = item.x + item.width / 2;
        const centerY = item.y + item.height / 2;

        if (item.type === "wheat") {
          this.combo += 1;
          const bonus = this.combo >= 5 ? 5 : 0;
          const pts = WHEAT_POINTS + bonus;
          this.score += pts;
          this.caughtGrass += 1;
          this.hitFlashType = "wheat";
          this.catchBounce = 1;
          this.#addPopup(`+${pts}`, centerX, centerY - 6, "#ffd43b");
          this.#spawnParticles(centerX, centerY, ["#ffe066", "#fab005", "#fff3bf"], 10);
        } else if (item.type === "grass") {
          this.combo += 1;
          const bonus = this.combo >= 5 ? 5 : 0;
          const pts = GRASS_POINTS + bonus;
          this.score += pts;
          this.caughtGrass += 1;
          this.hitFlashType = "grass";
          this.catchBounce = 0.82;
          this.#addPopup(`+${pts}`, centerX, centerY - 4, "#a9e34b");
          this.#spawnParticles(centerX, centerY, ["#94d82d", "#d8f5a2", "#ffe066"], 7);
        } else {
          // Ăn trúng bom: trừ 10 điểm và trừ ngay 3 giây thời gian
          this.combo = 0;
          this.score = Math.max(0, this.score - OBSTACLE_PENALTY);
          this.hitObstacles += 1;
          this.hitFlashType = "obstacle";
          this.hitShake = 1;
          this.endTimestamp = Math.max(now, this.endTimestamp - BOMB_TIME_PENALTY_MS);
          this.timeLeft = Math.ceil(Math.max(0, this.endTimestamp - now) / 1000);
          this.#addPopup(`-${OBSTACLE_PENALTY} • -3s`, centerX, centerY - 8, "#ff5c5c");
          this.#spawnParticles(centerX, centerY, ["#ff6b6b", "#ffa94d", "#495057"], 12);
        }

        this.hitFlash = 1;
        this.items.splice(i, 1);
        hudDirty = true;
        continue;
      }

      if (item.y > STAGE_HEIGHT + 30) {
        this.items.splice(i, 1);
      }
    }

    if (hudDirty) this.#emitHud();

    // Cập nhật chữ bay
    for (let i = this.popups.length - 1; i >= 0; i -= 1) {
      const popup = this.popups[i];
      popup.y -= 62 * dt;
      popup.life -= dt;
      if (popup.life <= 0) this.popups.splice(i, 1);
    }

    // Cập nhật hạt hiệu ứng
    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 260 * dt;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
  }

  #render() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);

    // Vẽ vật rơi
    for (const item of this.items) {
      this.#drawFallingItem(ctx, item);
    }

    // Vẽ thú cưng 3D + giỏ mây nhỏ
    this.#drawPlayer(ctx);

    // Vẽ hạt lấp lánh
    ctx.save();
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Vẽ chữ bay (+10 / +20 / -10 • -3s)
    ctx.save();
    ctx.textAlign = "center";
    ctx.font = "900 25px 'Segoe UI', sans-serif";
    for (const popup of this.popups) {
      ctx.globalAlpha = Math.max(0, popup.life / popup.maxLife);
      ctx.lineWidth = 5;
      ctx.strokeStyle = "rgba(44, 28, 12, 0.88)";
      ctx.strokeText(popup.text, popup.x, popup.y);
      ctx.fillStyle = popup.color;
      ctx.fillText(popup.text, popup.x, popup.y);
    }
    ctx.restore();

    // Badge Combo khi hứng liên tiếp >= 3
    if (this.combo >= 3 && this.isRunning) {
      ctx.save();
      const label = this.combo >= 5 ? `🔥 Combo x${this.combo} (+5 thưởng)` : `✨ Combo x${this.combo}`;
      ctx.font = "800 15px 'Segoe UI', sans-serif";
      const tw = ctx.measureText(label).width;
      const bw = tw + 26;
      const bh = 30;
      const bx = (STAGE_WIDTH - bw) / 2;
      const by = 14;
      ctx.fillStyle = "rgba(42, 26, 12, 0.72)";
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 15);
      ctx.fill();
      ctx.strokeStyle = "#ffd43b";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = "#fff4cc";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, STAGE_WIDTH / 2, by + bh / 2 + 1);
      ctx.restore();
    }
  }

  #drawFallingItem(ctx, item) {
    const cx = item.x + item.width / 2;
    const cy = item.y + item.height / 2;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(item.rot);

    if (item.type === "wheat") {
      const glow = ctx.createRadialGradient(0, 0, 6, 0, 0, item.width * 0.64);
      glow.addColorStop(0, "rgba(255, 224, 102, 0.58)");
      glow.addColorStop(1, "rgba(255, 224, 102, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, item.width * 0.64, 0, Math.PI * 2);
      ctx.fill();

      if (this.sprites.wheat.loaded) {
        ctx.drawImage(this.sprites.wheat.img, -item.width / 2, -item.height / 2, item.width, item.height);
      }
    } else if (item.type === "grass") {
      if (this.sprites.grass.loaded) {
        ctx.drawImage(this.sprites.grass.img, -item.width / 2, -item.height / 2, item.width, item.height);
      }
    } else if (this.sprites.bomb.loaded) {
      ctx.drawImage(this.sprites.bomb.img, -item.width / 2, -item.height / 2, item.width, item.height);
    }

    ctx.restore();
  }

  #drawPlayer(ctx) {
    const shakeX = this.hitShake > 0 ? Math.sin(this.hitShake * Math.PI * 6) * 9 * this.hitShake : 0;
    const cx = this.playerX + PLAYER_WIDTH / 2 + shakeX;
    const bottomY = this.playerY + PLAYER_HEIGHT;

    ctx.save();
    // Bóng mềm trên bãi cỏ cho cả thú & giỏ
    ctx.fillStyle = "rgba(32, 54, 18, 0.3)";
    ctx.beginPath();
    ctx.ellipse(cx, bottomY - 4, PLAYER_WIDTH * 0.46, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // Vòng sáng phản hồi khi ăn hoặc trúng bom
    if (this.hitFlash > 0) {
      ctx.fillStyle =
        this.hitFlashType === "obstacle"
          ? `rgba(224, 49, 49, ${0.42 * this.hitFlash})`
          : `rgba(255, 212, 59, ${0.44 * this.hitFlash})`;
      ctx.beginPath();
      ctx.arc(cx, this.playerY + PLAYER_HEIGHT * 0.56, PLAYER_WIDTH * 0.54, 0, Math.PI * 2);
      ctx.fill();
    }

    const bounceArc = Math.sin(this.catchBounce * Math.PI);
    const bounceLift = bounceArc * 11;
    const stretchY = 1 + bounceArc * 0.1;
    const squashX = 1 / Math.sqrt(stretchY);

    ctx.translate(cx, this.playerY + PLAYER_HEIGHT / 2 - bounceLift);
    ctx.rotate(this.moveTilt);
    ctx.scale(squashX, stretchY);

    // 1. Vẽ mô hình thú cưng 3D chạm sát mặt cỏ (cùng chuẩn chiều cao cho cả 4 loại thú)
    if (this.petReady && this.petRenderer) {
      this.petRenderer.render(this.petScene, this.petCamera);
      const petDrawSize = 136;
      ctx.drawImage(
        this.petRenderer.domElement,
        -petDrawSize / 2,
        PLAYER_HEIGHT / 2 - petDrawSize + 24,
        petDrawSize,
        petDrawSize
      );
    }

    // 2. Đội chiếc giỏ mây thu nhỏ ngay trên đầu thú cưng để hứng cỏ & lúa vàng
    if (this.sprites.basket.loaded) {
      const bw = 74;
      const bh = 66;
      ctx.drawImage(this.sprites.basket.img, -bw / 2, -PLAYER_HEIGHT / 2 + 4, bw, bh);
    }

    ctx.restore();
  }

  #getCanvasX(clientX) {
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width) return STAGE_WIDTH / 2;
    return ((clientX - rect.left) / rect.width) * STAGE_WIDTH;
  }

  #bindControls() {
    window.addEventListener("keydown", (e) => {
      if (!this.isMounted || !this.isRunning) return;
      if (e.code === "ArrowLeft" || e.code === "KeyA") {
        e.preventDefault();
        this.keys.left = true;
      } else if (e.code === "ArrowRight" || e.code === "KeyD") {
        e.preventDefault();
        this.keys.right = true;
      }
    });

    window.addEventListener("keyup", (e) => {
      if (e.code === "ArrowLeft" || e.code === "KeyA") {
        this.keys.left = false;
      } else if (e.code === "ArrowRight" || e.code === "KeyD") {
        this.keys.right = false;
      }
    });

    this.canvas.addEventListener("pointerdown", (e) => {
      if (!this.isMounted || !this.isRunning) return;
      this.isPointerActive = true;
      this.pointerTargetX = this.#getCanvasX(e.clientX);
      this.canvas.setPointerCapture?.(e.pointerId);
    });

    this.canvas.addEventListener("pointermove", (e) => {
      if (!this.isMounted || !this.isRunning || !this.isPointerActive) return;
      this.pointerTargetX = this.#getCanvasX(e.clientX);
    });

    const releasePointer = () => {
      this.isPointerActive = false;
    };
    this.canvas.addEventListener("pointerup", releasePointer);
    this.canvas.addEventListener("pointercancel", releasePointer);
  }

  #loop(now) {
    if (!this.isRunning) {
      this.rafId = null;
      this.#render();
      return;
    }

    const dt = Math.min(0.05, Math.max(0, (now - this.lastFrameTime) / 1000));
    this.lastFrameTime = now;

    this.#update(dt, now);
    this.#render();

    if (this.isRunning) {
      this.rafId = requestAnimationFrame((ts) => this.#loop(ts));
    } else {
      this.rafId = null;
    }
  }
}

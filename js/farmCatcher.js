import { PET_CATALOG } from "./petCatalog.js";

export const CATCHER_ROUND_SECONDS = 45;
const STAGE_WIDTH = 800;
const STAGE_HEIGHT = 480;
const GROUND_Y = 420;

const PLAYER_WIDTH = 74;
const PLAYER_HEIGHT = 74;
const PLAYER_SPEED = 470;
const GRASS_POINTS = 10;
const OBSTACLE_PENALTY = 10;

function boxesOverlap(a, b) {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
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

    // Trạng thái thú cưng
    this.petType = "cow";
    this.petImage = null;
    this.petImageLoaded = false;
    this.playerX = (STAGE_WIDTH - PLAYER_WIDTH) / 2;
    this.playerY = GROUND_Y - PLAYER_HEIGHT;
    this.facing = 1;
    this.hitFlash = 0;
    this.hitFlashType = "grass";

    // Điều khiển
    this.keys = { left: false, right: false };
    this.pointerTargetX = null;
    this.isPointerActive = false;

    // Vật rơi, hiệu ứng chữ bay & điểm
    this.items = [];
    this.popups = [];
    this.spawnTimer = 0.55;
    this.score = 0;
    this.caughtGrass = 0;
    this.hitObstacles = 0;
    this.timeLeft = CATCHER_ROUND_SECONDS;
    this.endTimestamp = 0;

    this.#bindControls();
  }

  setPet(petType) {
    const pet = PET_CATALOG[petType] || PET_CATALOG.cow;
    if (this.petType === pet.id && this.petImage) return;

    this.petType = pet.id;
    this.petImageLoaded = false;
    const img = new Image();
    img.onload = () => {
      if (this.petType === pet.id) {
        this.petImage = img;
        this.petImageLoaded = true;
      }
    };
    img.src = pet.avatar;
  }

  open(petType) {
    this.setPet(petType);
    this.isMounted = true;
    this.resetState();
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
    this.hitFlash = 0;
    this.keys.left = false;
    this.keys.right = false;
    this.isPointerActive = false;
    this.pointerTargetX = null;

    this.items = [];
    this.popups = [];
    this.spawnTimer = 0.45;
    this.score = 0;
    this.caughtGrass = 0;
    this.hitObstacles = 0;
    this.timeLeft = CATCHER_ROUND_SECONDS;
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
    // Khung chữ nhật bao quanh thú cưng (thu nhẹ viền để va chạm tự nhiên)
    const insetX = 8;
    const insetTop = 10;
    return {
      left: this.playerX + insetX,
      right: this.playerX + PLAYER_WIDTH - insetX,
      top: this.playerY + insetTop,
      bottom: this.playerY + PLAYER_HEIGHT,
    };
  }

  #getItemBox(item) {
    return {
      left: item.x,
      right: item.x + item.width,
      top: item.y,
      bottom: item.y + item.height,
    };
  }

  #spawnItem() {
    const elapsedRatio = 1 - this.timeLeft / CATCHER_ROUND_SECONDS;
    const obstacleChance = Math.min(0.42, 0.28 + elapsedRatio * 0.14);
    const isObstacle = Math.random() < obstacleChance;

    const width = isObstacle ? 42 : 44;
    const height = isObstacle ? 42 : 44;
    const margin = 22;
    const x = margin + Math.random() * (STAGE_WIDTH - width - margin * 2);
    const baseSpeed = isObstacle ? 215 : 185;
    const speed = baseSpeed + elapsedRatio * 115 + Math.random() * 65;

    this.items.push({
      type: isObstacle ? "obstacle" : "grass",
      x,
      y: -height,
      width,
      height,
      speed,
    });
  }

  #addPopup(text, x, y, color) {
    this.popups.push({
      text,
      x,
      y,
      color,
      life: 0.75,
      maxLife: 0.75,
    });
  }

  #update(dt, now) {
    if (!this.isRunning) return;

    // Cập nhật đồng hồ đếm ngược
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

    // Di chuyển thú sang trái / phải
    let moveDir = 0;
    if (this.keys.left) moveDir -= 1;
    if (this.keys.right) moveDir += 1;

    if (moveDir !== 0) {
      this.playerX += moveDir * PLAYER_SPEED * dt;
      this.facing = moveDir;
      this.pointerTargetX = null;
    } else if (this.pointerTargetX !== null) {
      const targetLeft = this.pointerTargetX - PLAYER_WIDTH / 2;
      const diff = targetLeft - this.playerX;
      if (Math.abs(diff) > 3) {
        const step = Math.sign(diff) * Math.min(Math.abs(diff), PLAYER_SPEED * 1.35 * dt);
        this.playerX += step;
        this.facing = Math.sign(diff);
      }
    }

    this.playerX = Math.max(8, Math.min(STAGE_WIDTH - PLAYER_WIDTH - 8, this.playerX));

    if (this.hitFlash > 0) {
      this.hitFlash = Math.max(0, this.hitFlash - dt * 3.5);
    }

    // Sinh vật rơi mới từ trên xuống
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.#spawnItem();
      const elapsedRatio = 1 - this.timeLeft / CATCHER_ROUND_SECONDS;
      const minInterval = Math.max(0.32, 0.62 - elapsedRatio * 0.25);
      this.spawnTimer = minInterval + Math.random() * 0.32;
    }

    // Cập nhật vị trí vật rơi & kiểm tra va chạm khung chữ nhật (AABB)
    const playerBox = this.#getPlayerBox();
    let hudDirty = false;

    for (let i = this.items.length - 1; i >= 0; i -= 1) {
      const item = this.items[i];
      item.y += item.speed * dt;

      const itemBox = this.#getItemBox(item);
      if (boxesOverlap(playerBox, itemBox)) {
        const centerX = item.x + item.width / 2;
        const centerY = item.y + item.height / 2;

        if (item.type === "grass") {
          this.score += GRASS_POINTS;
          this.caughtGrass += 1;
          this.hitFlashType = "grass";
          this.#addPopup(`+${GRASS_POINTS}`, centerX, centerY, "#f5b82e");
        } else {
          this.score = Math.max(0, this.score - OBSTACLE_PENALTY);
          this.hitObstacles += 1;
          this.hitFlashType = "obstacle";
          this.#addPopup(`-${OBSTACLE_PENALTY}`, centerX, centerY, "#e03131");
        }

        this.hitFlash = 1;
        this.items.splice(i, 1);
        hudDirty = true;
        continue;
      }

      if (item.y > STAGE_HEIGHT + 20) {
        this.items.splice(i, 1);
      }
    }

    if (hudDirty) {
      this.#emitHud();
    }

    // Cập nhật chữ bay
    for (let i = this.popups.length - 1; i >= 0; i -= 1) {
      const popup = this.popups[i];
      popup.y -= 55 * dt;
      popup.life -= dt;
      if (popup.life <= 0) {
        this.popups.splice(i, 1);
      }
    }
  }

  #render() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);

    // Nền bầu trời & đồng cỏ
    const skyGrad = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    skyGrad.addColorStop(0, "#8ad1f7");
    skyGrad.addColorStop(1, "#dff4ff");
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, STAGE_WIDTH, GROUND_Y);

    // Mây nhẹ
    ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
    this.#drawCloud(ctx, 130, 74, 0.9);
    this.#drawCloud(ctx, 410, 56, 1.05);
    this.#drawCloud(ctx, 675, 88, 0.85);

    // Đồi cỏ xa
    ctx.fillStyle = "#95cf5a";
    ctx.beginPath();
    ctx.ellipse(190, GROUND_Y + 12, 260, 58, 0, Math.PI, 0);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(610, GROUND_Y + 14, 280, 66, 0, Math.PI, 0);
    ctx.fill();

    // Mặt đất đồng cỏ
    const groundGrad = ctx.createLinearGradient(0, GROUND_Y, 0, STAGE_HEIGHT);
    groundGrad.addColorStop(0, "#7cb342");
    groundGrad.addColorStop(1, "#558b2f");
    ctx.fillStyle = groundGrad;
    ctx.fillRect(0, GROUND_Y, STAGE_WIDTH, STAGE_HEIGHT - GROUND_Y);

    ctx.fillStyle = "#9ccc65";
    ctx.fillRect(0, GROUND_Y, STAGE_WIDTH, 6);

    // Vẽ các vật rơi
    for (const item of this.items) {
      if (item.type === "grass") {
        this.#drawGoldenGrass(ctx, item);
      } else {
        this.#drawObstacle(ctx, item);
      }
    }

    // Vẽ bóng & thú cưng
    this.#drawPlayer(ctx);

    // Vẽ chữ bay (+10 / -10)
    ctx.save();
    ctx.textAlign = "center";
    ctx.font = "900 22px 'Segoe UI', sans-serif";
    for (const popup of this.popups) {
      ctx.globalAlpha = Math.max(0, popup.life / popup.maxLife);
      ctx.lineWidth = 4;
      ctx.strokeStyle = "rgba(44, 28, 12, 0.85)";
      ctx.strokeText(popup.text, popup.x, popup.y);
      ctx.fillStyle = popup.color;
      ctx.fillText(popup.text, popup.x, popup.y);
    }
    ctx.restore();
  }

  #drawCloud(ctx, x, y, scale) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.arc(22, -4, 18, 0, Math.PI * 2);
    ctx.arc(-20, 2, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  #drawGoldenGrass(ctx, item) {
    const cx = item.x + item.width / 2;
    const cy = item.y + item.height / 2;

    ctx.save();
    // Hào quang vàng nhẹ
    ctx.fillStyle = "rgba(255, 224, 102, 0.35)";
    ctx.beginPath();
    ctx.arc(cx, cy, item.width * 0.56, 0, Math.PI * 2);
    ctx.fill();

    // Bó cỏ vàng
    ctx.fillStyle = "#f4c430";
    ctx.strokeStyle = "#9c6d07";
    ctx.lineWidth = 2;

    const blades = [-10, -4, 2, 8];
    for (const offset of blades) {
      ctx.beginPath();
      ctx.moveTo(cx + offset * 0.4, item.y + item.height - 6);
      ctx.quadraticCurveTo(cx + offset * 1.4, cy - 4, cx + offset * 1.5, item.y + 4);
      ctx.quadraticCurveTo(cx + offset * 0.6, cy, cx + offset * 0.8 + 4, item.y + item.height - 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Dây buộc đỏ ở giữa bó cỏ
    ctx.fillStyle = "#d9480f";
    ctx.fillRect(cx - 11, cy + 5, 22, 6);
    ctx.restore();
  }

  #drawObstacle(ctx, item) {
    const cx = item.x + item.width / 2;
    const cy = item.y + item.height / 2;
    const r = item.width * 0.46;

    ctx.save();
    // Tảng đá xám có gai cảnh báo
    ctx.fillStyle = "#6c757d";
    ctx.strokeStyle = "#343a40";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.85, cy + r * 0.45);
    ctx.lineTo(cx - r * 0.95, cy - r * 0.2);
    ctx.lineTo(cx - r * 0.35, cy - r * 0.9);
    ctx.lineTo(cx + r * 0.45, cy - r * 0.85);
    ctx.lineTo(cx + r * 0.95, cy - r * 0.1);
    ctx.lineTo(cx + r * 0.75, cy + r * 0.7);
    ctx.lineTo(cx - r * 0.4, cy + r * 0.85);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Vết nứt / dấu X đỏ nhỏ để phân biệt rõ là vật cản
    ctx.strokeStyle = "#ff6b6b";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(cx - 7, cy - 7);
    ctx.lineTo(cx + 7, cy + 7);
    ctx.moveTo(cx + 7, cy - 7);
    ctx.lineTo(cx - 7, cy + 7);
    ctx.stroke();
    ctx.restore();
  }

  #drawPlayer(ctx) {
    const cx = this.playerX + PLAYER_WIDTH / 2;
    const bottomY = this.playerY + PLAYER_HEIGHT;

    ctx.save();
    // Bóng trên mặt cỏ
    ctx.fillStyle = "rgba(32, 54, 18, 0.28)";
    ctx.beginPath();
    ctx.ellipse(cx, bottomY + 3, PLAYER_WIDTH * 0.42, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Vòng sáng phản hồi khi ăn cỏ hoặc trúng vật cản
    if (this.hitFlash > 0) {
      ctx.fillStyle =
        this.hitFlashType === "grass"
          ? `rgba(255, 212, 59, ${0.42 * this.hitFlash})`
          : `rgba(224, 49, 49, ${0.42 * this.hitFlash})`;
      ctx.beginPath();
      ctx.arc(cx, this.playerY + PLAYER_HEIGHT / 2, PLAYER_WIDTH * 0.62, 0, Math.PI * 2);
      ctx.fill();
    }

    // Khung tròn nền + avatar thú cưng
    ctx.translate(cx, this.playerY + PLAYER_HEIGHT / 2);
    if (this.facing < 0) ctx.scale(-1, 1);

    if (this.petImageLoaded && this.petImage) {
      const radius = PLAYER_WIDTH / 2;
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.closePath();
      ctx.fillStyle = "#fff8e8";
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.drawImage(this.petImage, -radius, -radius, PLAYER_WIDTH, PLAYER_HEIGHT);
      ctx.restore();

      ctx.lineWidth = 3.5;
      ctx.strokeStyle = this.hitFlash > 0 && this.hitFlashType === "obstacle" ? "#e03131" : "#7a4924";
      ctx.stroke();
    } else {
      const pet = PET_CATALOG[this.petType] || PET_CATALOG.cow;
      ctx.fillStyle = "#fff8e8";
      ctx.strokeStyle = "#7a4924";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, PLAYER_WIDTH / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.font = "36px 'Segoe UI Emoji', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(pet.emoji, 0, 2);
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

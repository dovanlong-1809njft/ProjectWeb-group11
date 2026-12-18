import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { PET_CATALOG } from "./petCatalog.js?v=4";
import { loadPetGltf, fitPetSize, PetAnimator } from "./petModelHelper.js?v=5";

const PLAYER_X = -4.2;
const GROUND_Y = 0;
const GRAVITY = -29;
const JUMP_VELOCITY = 11.8;
const BASE_SPEED = 6.2;
const MAX_SPEED = 11.0;
const CAMERA_DISTANCE = 11.2;
const MIN_CAMERA_ASPECT = 1.85;

export class FarmRunnerGame {
  constructor(container, { onHudUpdate, onGameOver } = {}) {
    this.container = container;
    this.onHudUpdate = onHudUpdate || (() => {});
    this.onGameOver = onGameOver || (() => {});

    this.loader = new GLTFLoader();
    this.modelCache = new Map();
    this.petLoadId = 0;
    this.playerModelKey = null;

    this.isMounted = false;
    this.isRunning = false;
    this.rafId = null;
    this.clock = new THREE.Clock();

    // Trạng thái nhân vật & lượt chơi
    this.playerPivot = new THREE.Group();
    this.playerModel = null;
    this.animator = new PetAnimator();
    this.playerY = GROUND_Y;
    this.velocityY = 0;
    this.isGrounded = true;
    this.playerHalfW = 0.42;
    this.playerHeight = 1.05;

    // Squash & Stretch, bụi tiếp đất, xu ăn & va chạm
    this.squashY = 1;
    this.isCrashing = false;
    this.crashTimer = 0;
    this.coinEffects = [];

    this.speed = BASE_SPEED;
    this.distance = 0;
    this.score = 0;
    this.collectedCoins = 0;
    this.spawnTimer = 1.1;
    this.coinTimer = 1.6;

    this.obstacles = [];
    this.coins = [];
    this.decorItems = [];
    this.bgGroundX = 0;
    this.bgMidX = 0;
    this.bgSkyX = 0;
    this.pxPerWorldUnit = 90;
    this.stageEl = container.closest(".runner-stage") || container;

    this.#initScene();
    this.#initSharedAssets();
    this.#buildWorld();
    this.#bindControls();
  }

  #initScene() {
    const w = this.container.clientWidth || 860;
    const h = this.container.clientHeight || 420;

    this.scene = new THREE.Scene();

    // Camera góc nhìn ngang 2.5D căn đúng độ cao con đường đất của hình nền nông trại
    this.camera = new THREE.PerspectiveCamera(32, w / h, 0.1, 100);
    this.camera.position.set(0.4, 2.35, CAMERA_DISTANCE);
    this.camera.lookAt(0.4, 1.25, 0);

    this.renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "high-performance" });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.container.innerHTML = "";
    this.container.appendChild(this.renderer.domElement);

    // Ánh sáng trắng trung tính (giữ nguyên màu gốc của bò sữa)
    const hemi = new THREE.HemisphereLight(0xffffff, 0xdce8cc, 1.25);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xffffff, 1.35);
    sun.position.set(5, 10, 6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -10;
    sun.shadow.camera.right = 10;
    sun.shadow.camera.top = 6;
    sun.shadow.camera.bottom = -4;
    this.scene.add(sun);

    this.playerPivot.position.set(PLAYER_X, GROUND_Y, 0);
    this.scene.add(this.playerPivot);
    this.#updatePxPerWorldUnit();
  }

  #updatePxPerWorldUnit() {
    const w = this.stageEl?.clientWidth || this.container.clientWidth || 860;
    this.camera.updateMatrixWorld();
    const p0 = new THREE.Vector3(0, 0, 0).project(this.camera);
    const p1 = new THREE.Vector3(1, 0, 0).project(this.camera);
    const px = Math.abs(p1.x - p0.x) * 0.5 * w;
    this.pxPerWorldUnit = Number.isFinite(px) && px > 10 ? px : 90;
  }

  #initSharedAssets() {
    // Khởi tạo sẵn 1 bộ khuôn (Geometry) & chất liệu (Material) dùng chung để tránh rò rỉ bộ nhớ GPU
    const hayGroup = new THREE.Group();
    const hayMat = new THREE.MeshStandardMaterial({ color: 0xe3b341, roughness: 0.95 });
    const hay = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.72, 14), hayMat);
    hay.rotation.x = Math.PI / 2;
    hay.position.y = 0.42;
    hay.castShadow = true;

    const bandGeo = new THREE.TorusGeometry(0.425, 0.03, 6, 14);
    const bandMat = new THREE.MeshStandardMaterial({ color: 0x8d5524 });
    const b1 = new THREE.Mesh(bandGeo, bandMat);
    b1.position.set(0, 0.42, 0.18);
    const b2 = b1.clone();
    b2.position.z = -0.18;
    hayGroup.add(hay, b1, b2);

    const fenceGroup = new THREE.Group();
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x8d5524, roughness: 0.9 });
    const postGeo = new THREE.BoxGeometry(0.14, 0.92, 0.14);
    const railGeo = new THREE.BoxGeometry(0.1, 0.14, 0.95);
    const post1 = new THREE.Mesh(postGeo, woodMat);
    post1.position.set(0, 0.46, -0.35);
    post1.castShadow = true;
    const post2 = post1.clone();
    post2.position.z = 0.35;
    const rail1 = new THREE.Mesh(railGeo, woodMat);
    rail1.position.set(0, 0.72, 0);
    rail1.castShadow = true;
    const rail2 = rail1.clone();
    rail2.position.y = 0.36;
    fenceGroup.add(post1, post2, rail1, rail2);

    const rockGroup = new THREE.Group();
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x8d959e, roughness: 0.92 });
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45, 0), rockMat);
    rock.scale.set(1.15, 0.82, 1.0);
    rock.position.y = 0.35;
    rock.castShadow = true;
    rockGroup.add(rock);

    const coinTemplate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.28, 0.08, 16),
      new THREE.MeshStandardMaterial({
        color: 0xffd54f,
        emissive: 0x6b4a00,
        emissiveIntensity: 0.35,
        metalness: 0.35,
        roughness: 0.3,
      })
    );
    coinTemplate.rotation.x = Math.PI / 2;
    coinTemplate.castShadow = true;

    this.obstacleTemplates = [
      { maxRoll: 0.4, template: hayGroup, halfW: 0.36, height: 0.78 },
      { maxRoll: 0.75, template: fenceGroup, halfW: 0.22, height: 0.88 },
      { maxRoll: 1.0, template: rockGroup, halfW: 0.38, height: 0.68 },
    ];
    this.coinTemplate = coinTemplate;

    // Khuôn hạt bụi đất nhỏ dùng chung khi tiếp đất
    this.dustGeo = new THREE.SphereGeometry(0.075, 6, 5);
    this.dustMat = new THREE.MeshBasicMaterial({ color: 0xd9c28f, transparent: true, opacity: 0.75 });
    this.dustPool = Array.from({ length: 10 }, () => {
      const m = new THREE.Mesh(this.dustGeo, this.dustMat);
      m.visible = false;
      this.scene.add(m);
      return { mesh: m, active: false, vx: 0, vy: 0, life: 0, maxLife: 0.32 };
    });
  }

  #buildWorld() {
    // Mặt đất trong suốt chỉ nhận bóng đổ 3D lên con đường đất của hình nền vẽ 2D
    const shadowGround = new THREE.Mesh(
      new THREE.PlaneGeometry(48, 12),
      new THREE.ShadowMaterial({ opacity: 0.3 })
    );
    shadowGround.rotation.x = -Math.PI / 2;
    shadowGround.position.set(0, 0, 0);
    shadowGround.receiveShadow = true;
    this.scene.add(shadowGround);
  }

  async loadPet(petType, stage) {
    const loadId = ++this.petLoadId;
    const pet = PET_CATALOG[petType] || PET_CATALOG.cow;
    const targetStage = stage >= 2 ? 2 : 1;
    const cfg = pet.models[targetStage];
    const cacheKey = `${pet.id}_${targetStage}`;

    if (this.playerModelKey === cacheKey) return this.isMounted;

    const { scene: model, animations } = await loadPetGltf(this.loader, this.modelCache, cacheKey, cfg.url);
    if (!this.isMounted || loadId !== this.petLoadId) return false;

    const desiredHeight = targetStage >= 2 ? 1.32 : 1.08;
    const { scale, size } = fitPetSize(model, desiredHeight);

    this.playerHeight = desiredHeight;
    this.playerHalfW = Math.min(0.46, (size.z * scale) * 0.32);

    this.playerPivot.clear();
    this.playerPivot.rotation.set(0, Math.PI / 2 - 0.16, 0);
    this.playerPivot.add(model);
    this.playerModel = model;
    this.playerModelKey = cacheKey;

    this.animator.bind(model, animations, this.isRunning ? "Creature_Trot" : "Creature_Idle");

    this.handleResize();
    return true;
  }

  #playClip(name, opts = {}) {
    return this.animator.play(name, opts);
  }

  #spawnLandingDust() {
    let spawned = 0;
    for (const p of this.dustPool) {
      if (p.active) continue;
      p.active = true;
      p.life = p.maxLife;
      p.vx = -2.2 - Math.random() * 2.2;
      p.vy = 0.9 + Math.random() * 1.1;
      p.mesh.position.set(PLAYER_X - 0.2 - Math.random() * 0.25, GROUND_Y + 0.08, (Math.random() - 0.5) * 0.35);
      p.mesh.scale.setScalar(0.8 + Math.random() * 0.5);
      p.mesh.visible = true;
      spawned += 1;
      if (spawned >= 4) break;
    }
  }

  open() {
    this.isMounted = true;
    this.resetState();
    this.handleResize();
    this.clock.getDelta();
    if (!this.rafId) this.#loop();
  }

  close() {
    this.petLoadId += 1;
    this.isMounted = false;
    this.isRunning = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  resetState() {
    this.isRunning = false;
    this.isCrashing = false;
    this.crashTimer = 0;
    this.squashY = 1;
    this.playerY = GROUND_Y;
    this.velocityY = 0;
    this.isGrounded = true;
    this.speed = BASE_SPEED;
    this.distance = 0;
    this.score = 0;
    this.collectedCoins = 0;
    this.spawnTimer = 0.9;
    this.coinTimer = 1.4;
    this.bgGroundX = 0;
    this.bgMidX = 0;
    this.bgSkyX = 0;
    if (this.stageEl) {
      this.stageEl.style.backgroundPosition = "0px center, 0px center, 0px center";
    }

    this.playerPivot.position.set(PLAYER_X, GROUND_Y, 0);
    this.playerPivot.rotation.z = 0;
    this.playerPivot.scale.set(1, 1, 1);

    this.obstacles.forEach((o) => this.scene.remove(o.mesh));
    this.obstacles = [];

    this.coins.forEach((c) => this.scene.remove(c.mesh));
    this.coins = [];

    this.coinEffects.forEach((fx) => {
      this.scene.remove(fx.mesh);
      fx.mat.dispose();
    });
    this.coinEffects = [];

    this.dustPool.forEach((p) => {
      p.active = false;
      p.mesh.visible = false;
    });

    this.#playClip("Creature_Idle", { fadeSec: 0.1 });
    this.onHudUpdate({ score: 0, collectedCoins: 0 });
  }

  startRun() {
    if (!this.isMounted || !this.playerModel) return false;
    this.resetState();
    this.isRunning = true;
    this.#playClip("Creature_Trot", { fadeSec: 0.12 });
    this.clock.getDelta();
    return true;
  }

  jump() {
    if (!this.isRunning || this.isCrashing || !this.isGrounded) return;
    this.velocityY = JUMP_VELOCITY;
    this.isGrounded = false;
    this.squashY = 1.15;
    this.#playClip("Creature_Jump", { loop: false, fadeSec: 0.08, timeScale: 1.2, restart: true });
  }

  #createObstacle() {
    const typeRoll = Math.random();
    const picked = this.obstacleTemplates.find((entry) => typeRoll < entry.maxRoll) || this.obstacleTemplates[2];
    const group = picked.template.clone();
    group.position.set(11.5, 0, 0);
    this.scene.add(group);
    this.obstacles.push({ mesh: group, halfW: picked.halfW, height: picked.height });
  }

  #createCoin() {
    const coin = this.coinTemplate.clone();
    // Đặt đồng xu ở tầm thấp hoặc trên cao để khuyến khích nhảy
    const y = Math.random() < 0.55 ? 1.85 : 0.72;
    coin.position.set(11.5, y, 0);
    this.scene.add(coin);
    this.coins.push({ mesh: coin, radius: 0.34, y });
  }

  #update(dt) {
    const elapsed = this.clock.elapsedTime;

    // Cập nhật bụi đất & xu ăn đang bay lên kể cả khi đang khựng
    for (const p of this.dustPool) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.vy -= 4.2 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y = Math.max(0.03, p.mesh.position.y + p.vy * dt);
      p.mesh.scale.setScalar((p.life / p.maxLife) * 1.15);
    }

    for (let i = this.coinEffects.length - 1; i >= 0; i -= 1) {
      const fx = this.coinEffects[i];
      fx.life -= dt;
      if (fx.life <= 0) {
        this.scene.remove(fx.mesh);
        fx.mat.dispose();
        this.coinEffects.splice(i, 1);
        continue;
      }
      const t = 1 - fx.life / fx.maxLife;
      fx.mesh.position.y += dt * 2.6;
      fx.mesh.rotation.z += dt * 16;
      fx.mesh.scale.setScalar(1 + t * 0.65);
      fx.mat.opacity = Math.max(0, 1 - t);
    }

    if (this.isCrashing) {
      this.animator.update(dt);
      this.crashTimer -= dt;
      this.playerPivot.rotation.z = THREE.MathUtils.lerp(this.playerPivot.rotation.z, 0.36, 0.18);
      if (this.crashTimer <= 0) {
        this.isCrashing = false;
        this.isRunning = false;
        this.onGameOver({
          score: this.score,
          collectedCoins: this.collectedCoins,
        });
      }
      return;
    }

    if (!this.isRunning) {
      this.animator.update(dt);
      if (this.playerModel && !this.animator.hasClips) {
        const breath = 1 + Math.sin(elapsed * 2.5) * 0.015;
        this.playerPivot.scale.set(1, breath, 1);
      }
      return;
    }

    // Tăng tốc độ êm dần theo quãng đường (tránh quá gắt gây mỏi mắt)
    this.speed = Math.min(MAX_SPEED, BASE_SPEED + this.distance * 0.008);
    const moveX = this.speed * dt;
    this.distance += moveX;

    const newScore = Math.floor(this.distance * 1.4) + this.collectedCoins * 15;
    if (newScore !== this.score) {
      this.score = newScore;
      this.onHudUpdate({ score: this.score, collectedCoins: this.collectedCoins });
    }

    // Vật lý nhảy + Squash & Stretch
    const wasGrounded = this.isGrounded;
    if (!this.isGrounded) {
      this.velocityY += GRAVITY * dt;
      this.playerY += this.velocityY * dt;
      if (this.playerY <= GROUND_Y) {
        this.playerY = GROUND_Y;
        this.velocityY = 0;
        this.isGrounded = true;
      }
    }

    if (!wasGrounded && this.isGrounded) {
      this.squashY = 0.85;
      this.#spawnLandingDust();
      this.#playClip("Creature_Trot", { fadeSec: 0.1, timeScale: 0.9 + (this.speed / BASE_SPEED) * 0.25 });
    } else if (this.isGrounded) {
      this.#playClip("Creature_Trot", { fadeSec: 0.12, timeScale: 0.9 + (this.speed / BASE_SPEED) * 0.25 });
    }

    this.squashY = THREE.MathUtils.lerp(this.squashY, 1.0, Math.min(1, dt * 11));
    const sxz = 1 / Math.sqrt(Math.max(0.6, this.squashY));
    this.playerPivot.scale.set(sxz, this.squashY, sxz);

    // Nhịp chạy nhún nhẹ trên mặt đất
    const runHop = this.isGrounded ? Math.abs(Math.sin(elapsed * 14)) * 0.075 : 0;
    this.playerPivot.position.y = this.playerY + runHop;
    this.playerPivot.rotation.z = this.isGrounded
      ? Math.sin(elapsed * 14) * 0.035
      : THREE.MathUtils.clamp(this.velocityY * 0.018, -0.2, 0.2);

    this.animator.update(dt);

    // Cuộn Parallax 3 lớp: Đường đất khớp 100% tốc độ vật cản 3D, trung cảnh 12%, trời xa 2%
    const groundDelta = moveX * this.pxPerWorldUnit;
    this.bgGroundX -= groundDelta;
    this.bgMidX -= groundDelta * 0.12;
    this.bgSkyX -= groundDelta * 0.02;
    if (this.stageEl) {
      this.stageEl.style.backgroundPosition =
        `${this.bgGroundX.toFixed(1)}px center, ${this.bgMidX.toFixed(1)}px center, ${this.bgSkyX.toFixed(1)}px center`;
    }

    // Sinh chướng ngại vật
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.#createObstacle();
      const minGap = Math.max(0.82, 1.55 - (this.speed - BASE_SPEED) * 0.055);
      this.spawnTimer = minGap + Math.random() * 0.75;
    }

    // Sinh đồng xu vàng
    this.coinTimer -= dt;
    if (this.coinTimer <= 0) {
      this.#createCoin();
      this.coinTimer = 1.35 + Math.random() * 1.1;
    }

    // Di chuyển & kiểm tra va chạm chướng ngại vật (AABB gọn gàng)
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const obs = this.obstacles[i];
      obs.mesh.position.x -= moveX;

      const dx = Math.abs(obs.mesh.position.x - PLAYER_X);
      const hitX = dx < this.playerHalfW + obs.halfW * 0.82;
      const hitY = this.playerY < obs.height * 0.84;

      if (hitX && hitY) {
        this.isCrashing = true;
        this.crashTimer = 0.38;
        this.#playClip("Creature_Hit", { loop: false, fadeSec: 0.06, timeScale: 1.5, clampWhenFinished: true });
        return;
      }

      if (obs.mesh.position.x < -12) {
        this.scene.remove(obs.mesh);
        this.obstacles.splice(i, 1);
      }
    }

    // Di chuyển & kiểm tra ăn đồng xu
    const playerCenterY = this.playerY + this.playerHeight * 0.5;
    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i];
      c.mesh.position.x -= moveX;
      c.mesh.rotation.z += dt * 4.5;

      const dx = Math.abs(c.mesh.position.x - PLAYER_X);
      const dy = Math.abs(c.y - playerCenterY);
      if (dx < this.playerHalfW + c.radius + 0.1 && dy < this.playerHeight * 0.55 + c.radius) {
        this.collectedCoins += 1;
        this.score = Math.floor(this.distance * 1.4) + this.collectedCoins * 15;
        this.onHudUpdate({ score: this.score, collectedCoins: this.collectedCoins });

        const fxMat = new THREE.MeshStandardMaterial({
          color: 0xffd54f,
          emissive: 0x6b4a00,
          emissiveIntensity: 0.45,
          metalness: 0.35,
          roughness: 0.3,
          transparent: true,
          opacity: 1,
        });
        const fxMesh = c.mesh;
        fxMesh.traverse((child) => {
          if (child.isMesh) child.material = fxMat;
        });
        this.coinEffects.push({ mesh: fxMesh, mat: fxMat, life: 0.28, maxLife: 0.28 });
        this.coins.splice(i, 1);
        continue;
      }

      if (c.mesh.position.x < -12) {
        this.scene.remove(c.mesh);
        this.coins.splice(i, 1);
      }
    }
  }

  #bindControls() {
    window.addEventListener("keydown", (e) => {
      if (!this.isMounted || !this.isRunning || e.defaultPrevented) return;
      if (e.target?.closest?.("button, input, a, select, textarea, [contenteditable=true]")) return;
      if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") {
        e.preventDefault();
        this.jump();
      }
    });

    this.renderer.domElement.addEventListener("pointerdown", () => {
      if (!this.isMounted) return;
      if (this.isRunning) {
        this.jump();
      }
    });

    document.addEventListener("visibilitychange", () => {
      if (!this.isMounted) return;
      if (document.hidden) {
        if (this.rafId) {
          cancelAnimationFrame(this.rafId);
          this.rafId = null;
        }
      } else if (!this.rafId) {
        this.clock.getDelta();
        this.#loop();
      }
    });

    const ro = new ResizeObserver(() => this.handleResize());
    ro.observe(this.container);
  }

  handleResize() {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (!w || !h) return;
    this.camera.aspect = w / h;
    // Keep the cow and the approach to obstacles in view on narrow stages.
    this.camera.position.z = CAMERA_DISTANCE * Math.max(1, MIN_CAMERA_ASPECT / this.camera.aspect);
    this.camera.lookAt(0.4, 1.05, 0);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.#updatePxPerWorldUnit();
  }

  #loop() {
    if (!this.isMounted || document.hidden) {
      this.rafId = null;
      return;
    }
    this.rafId = requestAnimationFrame(() => this.#loop());
    const dt = Math.min(0.05, this.clock.getDelta());
    this.#update(dt);
    this.renderer.render(this.scene, this.camera);
  }
}

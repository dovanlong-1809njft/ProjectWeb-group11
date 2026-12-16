import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { PET_CATALOG } from "./petCatalog.js";

const PLAYER_X = -4.2;
const GROUND_Y = 0;
const GRAVITY = -29;
const JUMP_VELOCITY = 11.8;
const BASE_SPEED = 7.8;
const MAX_SPEED = 16.5;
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
    this.playerY = GROUND_Y;
    this.velocityY = 0;
    this.isGrounded = true;
    this.playerHalfW = 0.42;
    this.playerHeight = 1.05;

    this.speed = BASE_SPEED;
    this.distance = 0;
    this.score = 0;
    this.collectedCoins = 0;
    this.spawnTimer = 1.1;
    this.coinTimer = 1.6;

    this.obstacles = [];
    this.coins = [];
    this.decorItems = [];

    this.#initScene();
    this.#initSharedAssets();
    this.#buildWorld();
    this.#bindControls();
  }

  #initScene() {
    const w = this.container.clientWidth || 860;
    const h = this.container.clientHeight || 420;

    this.scene = new THREE.Scene();

    // Camera góc nhìn ngang 2.5D hơi nghiêng nhẹ tạo chiều sâu
    this.camera = new THREE.PerspectiveCamera(32, w / h, 0.1, 100);
    this.camera.position.set(0.4, 2.35, CAMERA_DISTANCE);
    this.camera.lookAt(0.4, 1.05, 0);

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
  }

  #buildWorld() {
    // Kéo bãi cỏ ra tiền cảnh để phủ hết sân khi chơi màn hình dọc.
    const grassGeo = new THREE.PlaneGeometry(64, 96);
    const grassMat = new THREE.MeshStandardMaterial({ color: 0x7cb342, roughness: 0.95 });
    const grass = new THREE.Mesh(grassGeo, grassMat);
    grass.rotation.x = -Math.PI / 2;
    grass.position.set(0, -0.02, 40);
    grass.receiveShadow = true;
    this.scene.add(grass);

    // Đường đất chạy chính
    const trackGeo = new THREE.PlaneGeometry(40, 2.6);
    const trackMat = new THREE.MeshStandardMaterial({ color: 0xd9b382, roughness: 0.95 });
    const track = new THREE.Mesh(trackGeo, trackMat);
    track.rotation.x = -Math.PI / 2;
    track.position.set(0, 0, 0);
    track.receiveShadow = true;
    this.scene.add(track);

    // Hàng rào nền phía sau cuộn liên tục tạo cảm giác chạy tốc độ
    const postGeo = new THREE.BoxGeometry(0.14, 0.9, 0.14);
    const railGeo = new THREE.BoxGeometry(2.2, 0.1, 0.08);
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x9c6639, roughness: 0.9 });

    for (let i = -8; i <= 10; i++) {
      const seg = new THREE.Group();
      const post = new THREE.Mesh(postGeo, woodMat);
      post.position.set(0, 0.45, 0);
      const rail1 = new THREE.Mesh(railGeo, woodMat);
      rail1.position.set(1.1, 0.65, 0);
      const rail2 = new THREE.Mesh(railGeo, woodMat);
      rail2.position.set(1.1, 0.32, 0);
      seg.add(post, rail1, rail2);
      seg.position.set(i * 2.2, 0, -2.1);
      this.scene.add(seg);
      this.decorItems.push(seg);
    }

    // Mây trắng trôi nhẹ trên bầu trời
    const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 });
    for (let i = 0; i < 5; i++) {
      const cloud = new THREE.Group();
      const b1 = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), cloudMat);
      const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), cloudMat);
      b2.position.set(0.48, -0.06, 0);
      const b3 = new THREE.Mesh(new THREE.SphereGeometry(0.38, 10, 8), cloudMat);
      b3.position.set(-0.45, -0.08, 0);
      cloud.add(b1, b2, b3);
      cloud.position.set(-8 + i * 5.2, 3.6 + (i % 2) * 0.45, -4.5);
      cloud.userData.speedFactor = 0.22;
      this.scene.add(cloud);
      this.decorItems.push(cloud);
    }
  }

  async loadPet(petType, stage) {
    const loadId = ++this.petLoadId;
    const pet = PET_CATALOG[petType] || PET_CATALOG.cow;
    const targetStage = stage >= 2 ? 2 : 1;
    const cfg = pet.models[targetStage];
    const cacheKey = `${pet.id}_${targetStage}`;

    if (this.playerModelKey === cacheKey) return this.isMounted;

    let modelPromise = this.modelCache.get(cacheKey);
    if (!modelPromise) {
      modelPromise = this.loader.loadAsync(cfg.url).then(({ scene }) => {
        scene.traverse((child) => {
          if (!child.isMesh) return;
          if (!child.geometry.attributes.normal) child.geometry.computeVertexNormals();
          child.castShadow = true;
        });
        return scene;
      }).catch((error) => {
        this.modelCache.delete(cacheKey);
        throw error;
      });
      this.modelCache.set(cacheKey, modelPromise);
    }
    const model = await modelPromise;
    if (!this.isMounted || loadId !== this.petLoadId) return false;

    // Chuẩn hóa kích thước và xoay mặt sang phải (+X) với góc 2.5D dễ nhìn
    model.removeFromParent();
    model.scale.setScalar(1);
    model.position.set(0, 0, 0);
    model.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());

    const desiredHeight = targetStage >= 2 ? 1.32 : 1.08;
    const scale = desiredHeight / (size.y || 1);
    model.scale.setScalar(scale);
    model.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);

    this.playerHeight = desiredHeight;
    this.playerHalfW = Math.min(0.46, (size.z * scale) * 0.32);

    this.playerPivot.clear();
    this.playerPivot.rotation.set(0, Math.PI / 2 - 0.16, 0);
    this.playerPivot.add(model);
    this.playerModel = model;
    this.playerModelKey = cacheKey;

    this.handleResize();
    return true;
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
    this.playerY = GROUND_Y;
    this.velocityY = 0;
    this.isGrounded = true;
    this.speed = BASE_SPEED;
    this.distance = 0;
    this.score = 0;
    this.collectedCoins = 0;
    this.spawnTimer = 0.9;
    this.coinTimer = 1.4;

    this.playerPivot.position.set(PLAYER_X, GROUND_Y, 0);
    this.playerPivot.rotation.z = 0;
    this.playerPivot.scale.set(1, 1, 1);

    this.obstacles.forEach((o) => this.scene.remove(o.mesh));
    this.obstacles = [];

    this.coins.forEach((c) => this.scene.remove(c.mesh));
    this.coins = [];

    this.onHudUpdate({ score: 0, collectedCoins: 0 });
  }

  startRun() {
    if (!this.isMounted || !this.playerModel) return false;
    this.resetState();
    this.isRunning = true;
    this.clock.getDelta();
    return true;
  }

  jump() {
    if (!this.isRunning || !this.isGrounded) return;
    this.velocityY = JUMP_VELOCITY;
    this.isGrounded = false;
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

    if (!this.isRunning) {
      if (this.playerModel) {
        const breath = 1 + Math.sin(elapsed * 2.5) * 0.015;
        this.playerPivot.scale.set(1, breath, 1);
      }
      return;
    }

    // Tăng tốc độ dần theo quãng đường
    this.speed = Math.min(MAX_SPEED, BASE_SPEED + this.distance * 0.012);
    const moveX = this.speed * dt;
    this.distance += moveX;

    const newScore = Math.floor(this.distance * 1.4) + this.collectedCoins * 15;
    if (newScore !== this.score) {
      this.score = newScore;
      this.onHudUpdate({ score: this.score, collectedCoins: this.collectedCoins });
    }

    // Vật lý nhảy
    if (!this.isGrounded) {
      this.velocityY += GRAVITY * dt;
      this.playerY += this.velocityY * dt;
      if (this.playerY <= GROUND_Y) {
        this.playerY = GROUND_Y;
        this.velocityY = 0;
        this.isGrounded = true;
      }
    }

    // Nhịp chạy nhún nhẹ trên mặt đất
    const runHop = this.isGrounded ? Math.abs(Math.sin(elapsed * 14)) * 0.11 : 0;
    this.playerPivot.position.y = this.playerY + runHop;
    this.playerPivot.rotation.z = this.isGrounded
      ? Math.sin(elapsed * 14) * 0.045
      : THREE.MathUtils.clamp(this.velocityY * 0.02, -0.22, 0.22);

    // Cuộn hàng rào & mây nền
    this.decorItems.forEach((item) => {
      const factor = item.userData.speedFactor || 1;
      item.position.x -= moveX * factor;
      if (item.position.x < -18) {
        item.position.x += factor < 1 ? 26 : 41.8;
      }
    });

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
        this.isRunning = false;
        this.onGameOver({
          score: this.score,
          collectedCoins: this.collectedCoins,
        });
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
        this.scene.remove(c.mesh);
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

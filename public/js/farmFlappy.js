import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { PET_CATALOG } from "./petCatalog.js";

const PLAYER_X = -3.8;
const GROUND_Y = 0;
const CEILING_Y = 5.75;
const GRAVITY = -19.5;
const FLAP_VELOCITY = 7.4;
const BASE_SPEED = 4.6;
const MAX_SPEED = 7.8;
const CAMERA_DISTANCE = 11.4;
const MIN_CAMERA_ASPECT = 1.75;

export class FarmFlappyGame {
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

    // Trạng thái thú cưng & cánh máy bay
    this.playerPivot = new THREE.Group();
    this.playerModel = null;
    this.airplaneGear = null;
    this.wingLeft = null;
    this.wingRight = null;
    this.propeller = null;

    this.playerY = 2.4;
    this.velocityY = 0;
    this.flapAnim = 0;
    this.playerHeight = 0.95;
    this.playerHalfW = 0.34;
    this.playerHalfH = 0.36;

    this.speed = BASE_SPEED;
    this.score = 0;
    this.collectedCoins = 0;
    this.spawnTimer = 0.9;

    this.gates = [];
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

    this.camera = new THREE.PerspectiveCamera(33, w / h, 0.1, 100);
    this.camera.position.set(0.4, 2.75, CAMERA_DISTANCE);
    this.camera.lookAt(0.4, 2.55, 0);

    this.renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: "high-performance",
    });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.container.innerHTML = "";
    this.container.appendChild(this.renderer.domElement);

    const hemi = new THREE.HemisphereLight(0xffffff, 0xdce8cc, 1.3);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xffffff, 1.35);
    sun.position.set(5, 11, 6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -10;
    sun.shadow.camera.right = 10;
    sun.shadow.camera.top = 8;
    sun.shadow.camera.bottom = -2;
    this.scene.add(sun);

    this.playerPivot.position.set(PLAYER_X, this.playerY, 0);
    this.scene.add(this.playerPivot);
  }

  #initSharedAssets() {
    // Tạo sẵn bộ khuôn/chất liệu dùng chung cho cổng gỗ nông trại, cánh máy bay & xu vàng
    this.pillarMat = new THREE.MeshStandardMaterial({ color: 0x9c6639, roughness: 0.88 });
    this.capMat = new THREE.MeshStandardMaterial({ color: 0xc94a38, roughness: 0.78 });
    this.pillarGeo = new THREE.BoxGeometry(0.84, 1, 0.88);
    this.capGeo = new THREE.BoxGeometry(1.02, 0.24, 1.02);

    this.coinTemplate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.28, 0.08, 16),
      new THREE.MeshStandardMaterial({
        color: 0xffd54f,
        emissive: 0x6b4a00,
        emissiveIntensity: 0.35,
        metalness: 0.35,
        roughness: 0.3,
      })
    );
    this.coinTemplate.rotation.x = Math.PI / 2;
    this.coinTemplate.castShadow = true;

    this.wingMat = new THREE.MeshStandardMaterial({ color: 0xf4e3b2, roughness: 0.65 });
    this.stripeMat = new THREE.MeshStandardMaterial({ color: 0xd9483b, roughness: 0.55 });
    this.metalMat = new THREE.MeshStandardMaterial({ color: 0x495057, metalness: 0.55, roughness: 0.35 });
  }

  #buildAirplaneGear(petHeight) {
    const gear = new THREE.Group();

    // Cánh trái & cánh phải gắn hai bên lưng thú cưng (trục local X)
    const wingGeo = new THREE.BoxGeometry(0.66, 0.06, 0.34);
    const stripeGeo = new THREE.BoxGeometry(0.14, 0.066, 0.35);

    const makeWing = (side) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.24, petHeight * 0.56, 0.02);

      const wing = new THREE.Mesh(wingGeo, this.wingMat);
      wing.position.x = side * 0.3;
      wing.castShadow = true;

      const stripe = new THREE.Mesh(stripeGeo, this.stripeMat);
      stripe.position.x = side * 0.5;

      pivot.add(wing, stripe);
      return pivot;
    };

    this.wingLeft = makeWing(-1);
    this.wingRight = makeWing(1);

    // Đuôi lái nhỏ phía sau (-Z)
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.05, 0.16), this.stripeMat);
    tail.position.set(0, petHeight * 0.62, -petHeight * 0.48);

    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.2, 0.16), this.wingMat);
    fin.position.set(0, petHeight * 0.72, -petHeight * 0.48);

    // Chong chóng mũi phía trước (+Z)
    const propGroup = new THREE.Group();
    propGroup.position.set(0, petHeight * 0.52, petHeight * 0.54);

    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.08, 12), this.stripeMat);
    hub.rotation.x = Math.PI / 2;

    const blade1 = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.025), this.metalMat);
    const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.46, 0.025), this.metalMat);
    propGroup.add(hub, blade1, blade2);
    this.propeller = propGroup;

    gear.add(this.wingLeft, this.wingRight, tail, fin, propGroup);
    return gear;
  }

  #buildWorld() {
    // Bãi cỏ nền phía dưới
    const grassGeo = new THREE.PlaneGeometry(64, 96);
    const grassMat = new THREE.MeshStandardMaterial({ color: 0x7cb342, roughness: 0.95 });
    const grass = new THREE.Mesh(grassGeo, grassMat);
    grass.rotation.x = -Math.PI / 2;
    grass.position.set(0, -0.02, 36);
    grass.receiveShadow = true;
    this.scene.add(grass);

    const stripGeo = new THREE.PlaneGeometry(40, 2.2);
    const stripMat = new THREE.MeshStandardMaterial({ color: 0x9ccc65, roughness: 0.95 });
    const strip = new THREE.Mesh(stripGeo, stripMat);
    strip.rotation.x = -Math.PI / 2;
    strip.position.set(0, 0, 0);
    strip.receiveShadow = true;
    this.scene.add(strip);

    // Mây trắng bay nền trời
    const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 });
    for (let i = 0; i < 6; i += 1) {
      const cloud = new THREE.Group();
      const b1 = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), cloudMat);
      const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), cloudMat);
      b2.position.set(0.48, -0.06, 0);
      const b3 = new THREE.Mesh(new THREE.SphereGeometry(0.38, 10, 8), cloudMat);
      b3.position.set(-0.45, -0.08, 0);
      cloud.add(b1, b2, b3);
      cloud.position.set(-10 + i * 5.0, 4.7 + (i % 2) * 0.5, -4.5);
      cloud.userData.speedFactor = 0.25;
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

    model.removeFromParent();
    model.scale.setScalar(1);
    model.position.set(0, 0, 0);
    model.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());

    const desiredHeight = targetStage >= 2 ? 1.05 : 0.88;
    const scale = desiredHeight / (size.y || 1);
    model.scale.setScalar(scale);
    model.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);

    this.playerHeight = desiredHeight;
    this.playerHalfW = Math.min(0.4, (size.z * scale) * 0.3);
    this.playerHalfH = desiredHeight * 0.42;

    this.playerPivot.clear();
    this.playerPivot.rotation.set(0, Math.PI / 2 - 0.14, 0);
    this.airplaneGear = this.#buildAirplaneGear(desiredHeight);
    this.playerPivot.add(model, this.airplaneGear);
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
    this.playerY = 2.4;
    this.velocityY = 0;
    this.flapAnim = 0;
    this.speed = BASE_SPEED;
    this.score = 0;
    this.collectedCoins = 0;
    this.spawnTimer = 0.8;

    this.playerPivot.position.set(PLAYER_X, this.playerY, 0);
    this.playerPivot.rotation.z = 0;

    this.gates.forEach((g) => this.scene.remove(g.mesh));
    this.gates = [];

    this.coins.forEach((c) => this.scene.remove(c.mesh));
    this.coins = [];

    this.onHudUpdate({ score: 0, collectedCoins: 0 });
  }

  startRun() {
    if (!this.isMounted || !this.playerModel) return false;
    this.resetState();
    this.isRunning = true;
    this.flap();
    this.clock.getDelta();
    return true;
  }

  flap() {
    if (!this.isRunning) return;
    this.velocityY = FLAP_VELOCITY;
    this.flapAnim = 1;
  }

  #createGate() {
    const gapHeight = Math.max(1.85, 2.38 - Math.min(0.53, this.score * 0.02));
    const gapCenter = 1.65 + Math.random() * 2.25;
    const gapBottom = gapCenter - gapHeight / 2;
    const gapTop = gapCenter + gapHeight / 2;
    const topCeiling = 7.2;
    const topHeight = Math.max(0.6, topCeiling - gapTop);

    const group = new THREE.Group();

    // Cột gỗ dưới
    if (gapBottom > 0.25) {
      const bottomBody = new THREE.Mesh(this.pillarGeo, this.pillarMat);
      bottomBody.scale.y = gapBottom;
      bottomBody.position.y = gapBottom / 2;
      bottomBody.castShadow = true;

      const bottomCap = new THREE.Mesh(this.capGeo, this.capMat);
      bottomCap.position.y = gapBottom - 0.1;
      bottomCap.castShadow = true;
      group.add(bottomBody, bottomCap);
    }

    // Cột gỗ trên
    const topBody = new THREE.Mesh(this.pillarGeo, this.pillarMat);
    topBody.scale.y = topHeight;
    topBody.position.y = gapTop + topHeight / 2;
    topBody.castShadow = true;

    const topCap = new THREE.Mesh(this.capGeo, this.capMat);
    topCap.position.y = gapTop + 0.1;
    topCap.castShadow = true;
    group.add(topBody, topCap);

    group.position.set(11.5, 0, 0);
    this.scene.add(group);
    this.gates.push({
      mesh: group,
      halfW: 0.42,
      gapBottom,
      gapTop,
      passed: false,
    });

    // Sinh đồng xu vàng ở giữa khe cổng (60% cơ hội)
    if (Math.random() < 0.65) {
      const coin = this.coinTemplate.clone();
      coin.position.set(11.5, gapCenter, 0);
      this.scene.add(coin);
      this.coins.push({ mesh: coin, radius: 0.34, y: gapCenter });
    }
  }

  #update(dt) {
    const elapsed = this.clock.elapsedTime;

    if (this.propeller) {
      this.propeller.rotation.z += dt * (this.isRunning ? 24 : 9);
    }

    if (!this.isRunning) {
      if (this.playerModel) {
        const hover = Math.sin(elapsed * 3.0) * 0.12;
        this.playerPivot.position.y = this.playerY + hover;
        if (this.wingLeft && this.wingRight) {
          const wave = Math.sin(elapsed * 4.5) * 0.12;
          this.wingLeft.rotation.z = wave;
          this.wingRight.rotation.z = -wave;
        }
      }
      return;
    }

    // Tăng nhẹ tốc độ theo số cổng đã vượt qua
    this.speed = Math.min(MAX_SPEED, BASE_SPEED + this.score * 0.08);
    const moveX = this.speed * dt;

    // Vật lý bay
    this.velocityY += GRAVITY * dt;
    this.playerY += this.velocityY * dt;
    this.playerPivot.position.y = this.playerY;

    // Nghiêng thân thú + vỗ cánh theo lực bay
    this.playerPivot.rotation.z = THREE.MathUtils.clamp(this.velocityY * 0.055, -0.55, 0.45);
    if (this.wingLeft && this.wingRight) {
      this.flapAnim = Math.max(0, this.flapAnim - dt * 4.5);
      const wingTilt = this.flapAnim > 0
        ? Math.sin(this.flapAnim * Math.PI * 2) * 0.42
        : THREE.MathUtils.clamp(-this.velocityY * 0.03, -0.18, 0.25);
      this.wingLeft.rotation.z = wingTilt;
      this.wingRight.rotation.z = -wingTilt;
    }

    // Chạm đất hoặc đụng trần là thua
    if (this.playerY <= GROUND_Y + 0.04 || this.playerY + this.playerHeight >= CEILING_Y) {
      this.#endRound();
      return;
    }

    // Cuộn mây nền
    this.decorItems.forEach((item) => {
      item.position.x -= moveX * (item.userData.speedFactor || 0.25);
      if (item.position.x < -14) {
        item.position.x += 29;
      }
    });

    // Sinh cổng gỗ định kỳ
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.#createGate();
      this.spawnTimer = Math.max(1.45, 2.05 - this.score * 0.015);
    }

    // Di chuyển cổng, tính điểm và kiểm tra va chạm
    const petBottom = this.playerY + 0.08;
    const petTop = this.playerY + this.playerHeight - 0.1;

    for (let i = this.gates.length - 1; i >= 0; i -= 1) {
      const gate = this.gates[i];
      gate.mesh.position.x -= moveX;

      if (!gate.passed && gate.mesh.position.x + gate.halfW < PLAYER_X) {
        gate.passed = true;
        this.score += 1;
        this.onHudUpdate({ score: this.score, collectedCoins: this.collectedCoins });
      }

      const dx = Math.abs(gate.mesh.position.x - PLAYER_X);
      if (dx < this.playerHalfW + gate.halfW * 0.85) {
        if (petBottom < gate.gapBottom || petTop > gate.gapTop) {
          this.#endRound();
          return;
        }
      }

      if (gate.mesh.position.x < -13) {
        this.scene.remove(gate.mesh);
        this.gates.splice(i, 1);
      }
    }

    // Di chuyển & ăn đồng xu vàng
    const petCenterY = this.playerY + this.playerHeight * 0.5;
    for (let i = this.coins.length - 1; i >= 0; i -= 1) {
      const c = this.coins[i];
      c.mesh.position.x -= moveX;
      c.mesh.rotation.z += dt * 4.5;

      const dx = Math.abs(c.mesh.position.x - PLAYER_X);
      const dy = Math.abs(c.y - petCenterY);
      if (dx < this.playerHalfW + c.radius + 0.12 && dy < this.playerHalfH + c.radius + 0.1) {
        this.collectedCoins += 1;
        this.onHudUpdate({ score: this.score, collectedCoins: this.collectedCoins });
        this.scene.remove(c.mesh);
        this.coins.splice(i, 1);
        continue;
      }

      if (c.mesh.position.x < -13) {
        this.scene.remove(c.mesh);
        this.coins.splice(i, 1);
      }
    }
  }

  #endRound() {
    this.isRunning = false;
    this.onGameOver({
      score: this.score,
      collectedCoins: this.collectedCoins,
    });
  }

  #bindControls() {
    window.addEventListener("keydown", (e) => {
      if (!this.isMounted || !this.isRunning || e.defaultPrevented) return;
      if (e.target?.closest?.("button, input, a, select, textarea, [contenteditable=true]")) return;
      if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") {
        e.preventDefault();
        this.flap();
      }
    });

    this.renderer.domElement.addEventListener("pointerdown", () => {
      if (!this.isMounted) return;
      if (this.isRunning) {
        this.flap();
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
    this.camera.position.z = CAMERA_DISTANCE * Math.max(1, MIN_CAMERA_ASPECT / this.camera.aspect);
    this.camera.lookAt(0.4, 2.55, 0);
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

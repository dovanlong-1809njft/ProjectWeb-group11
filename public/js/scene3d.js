import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { LANDSCAPES } from "./decorCatalog.js?v=5";
import { PET_CATALOG } from "./petCatalog.js?v=4";
import { fitPetSize, PetAnimator } from "./petModelHelper.js?v=5";

const DEFAULT_WALK_BOUNDS = { minX: -1.2, maxX: 1.2, minZ: -0.5, maxZ: 0.5 };

function normalizeAngle(rad) {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export class PetScene3D {
  constructor(container, { onStatusChange, onPetTap, onSleepFx } = {}) {
    this.container = container;
    this.onStatusChange = onStatusChange || (() => {});
    this.onPetTap = onPetTap || (() => {});
    this.onSleepFx = onSleepFx || (() => {});

    this.loader = new GLTFLoader();
    this.modelCache = new Map();
    this.requestedKey = null;
    this.mountedKey = null;
    this.pendingModels = new Set();
    this.retryAt = new Map();

    this.petPivot = new THREE.Group();
    this.petModel = null;
    this.animator = new PetAnimator();
    this.shadowBlob = null;
    this.clock = new THREE.Clock();

    this.raycaster = new THREE.Raycaster();
    this.pointerNdc = new THREE.Vector2();
    this.isDragging = false;
    this.pointerDownPos = { x: 0, y: 0 };
    this.pointerMoved = false;
    this.lastPointerX = 0;
    this.targetRotationY = 0.12;

    // Trạng thái hành động & môi trường
    this.bounceEnergy = 0;
    this.eatTimer = 0;
    this.evolveTimer = 0;
    this.petTapTimer = 0;
    this.actionLockTimer = 0;
    this.sleepFxTimer = 1.2;
    this.happyHopTimer = 4.5;

    this.envState = {
      landscape: "meadow",
      period: "day",
      hunger: 95,
      health: 100,
      mood: 100,
    };

    // Máy trạng thái Idle Wander
    this.wanderMode = "rest";
    this.wanderTimer = 3.2;
    this.wanderTarget = new THREE.Vector3(0, 0, 0);

    this.isPaused = false;
    this.rafId = null;

    this.#initRenderer();
    this.#initNeutralLights();
    this.#initShadowPlane();
    this.#bindEvents();
    this.#startLoop();
  }

  #initRenderer() {
    const width = this.container.clientWidth || 800;
    const height = this.container.clientHeight || 500;

    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 100);
    this.camera.position.set(0, 1.45, 5.8);
    this.camera.lookAt(0, 0.68, 0);

    this.renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "high-performance" });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.container.appendChild(this.renderer.domElement);
    this.scene.add(this.petPivot);
  }

  #initNeutralLights() {
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0xeaeaea, 1.25);
    this.scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.3);
    keyLight.position.set(3.5, 7, 5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 20;
    this.scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xffffff, 0.45);
    fillLight.position.set(-3, 2.5, 4);
    this.scene.add(fillLight);
  }

  #initShadowPlane() {
    const shadowGeo = new THREE.PlaneGeometry(8, 8);
    const shadowMat = new THREE.ShadowMaterial({ opacity: 0.22 });
    const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.y = 0;
    shadowMesh.receiveShadow = true;
    this.scene.add(shadowMesh);

    // Bóng tròn mềm theo độ cao nhảy
    const canvas = document.createElement("canvas");
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext("2d");
    const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
    grad.addColorStop(0, "rgba(24, 32, 18, 0.34)");
    grad.addColorStop(0.65, "rgba(24, 32, 18, 0.14)");
    grad.addColorStop(1, "rgba(24, 32, 18, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);

    const blobTex = new THREE.CanvasTexture(canvas);
    const blobGeo = new THREE.PlaneGeometry(1.35, 1.35);
    const blobMat = new THREE.MeshBasicMaterial({
      map: blobTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    });
    this.shadowBlob = new THREE.Mesh(blobGeo, blobMat);
    this.shadowBlob.rotation.x = -Math.PI / 2;
    this.shadowBlob.position.y = 0.004;
    this.scene.add(this.shadowBlob);
  }

  setPetModel(petType, stage) {
    const pet = PET_CATALOG[petType] || PET_CATALOG.cow;
    const targetStage = stage >= 2 ? 2 : 1;
    const cacheKey = `${pet.id}_${targetStage}`;
    const changed = cacheKey !== this.requestedKey;
    this.requestedKey = cacheKey;

    if (this.mountedKey === cacheKey) {
      if (changed) this.onStatusChange("", true);
      return;
    }

    const config = pet.models[targetStage];
    if (this.modelCache.has(cacheKey)) {
      const entry = this.modelCache.get(cacheKey);
      this.#mountModel(entry.scene, entry.animations, config.desiredHeight);
      this.mountedKey = cacheKey;
      this.onStatusChange("", true);
      this.playJumpEffect(1.25);
      return;
    }

    if (changed || (!this.retryAt.has(cacheKey) && !this.pendingModels.has(cacheKey))) {
      this.onStatusChange(`Đang tải ${pet.stageNames[targetStage]} (Lv.${targetStage})...`);
    }
    if (this.pendingModels.has(cacheKey) || performance.now() < (this.retryAt.get(cacheKey) ?? 0)) return;

    this.pendingModels.add(cacheKey);
    this.loader.load(
      config.url,
      (gltf) => {
        const model = gltf.scene;
        model.traverse((child) => {
          if (child.isMesh) {
            if (!child.geometry.attributes.normal) {
              child.geometry.computeVertexNormals();
            }
            child.castShadow = true;
            child.receiveShadow = false;
            child.frustumCulled = false;
          }
        });

        this.modelCache.set(cacheKey, {
          scene: model,
          animations: gltf.animations || [],
        });
        this.pendingModels.delete(cacheKey);
        this.retryAt.delete(cacheKey);
        if (this.requestedKey === cacheKey) this.setPetModel(petType, targetStage);
      },
      undefined,
      () => {
        this.pendingModels.delete(cacheKey);
        this.retryAt.set(cacheKey, performance.now() + 1500);
        if (this.requestedKey === cacheKey) {
          this.onStatusChange(`Không tải được mô hình ${pet.stageNames[targetStage]}. Game sẽ tự thử lại.`);
        }
      }
    );
  }

  #mountModel(model, animations, desiredHeight) {
    fitPetSize(model, desiredHeight);

    this.petPivot.clear();
    this.petPivot.rotation.set(0, this.targetRotationY, 0);
    this.petPivot.add(model);
    this.petModel = model;

    this.animator.bind(model, animations, "Creature_Idle");
    this.#clampToWalkBounds();
  }

  #playClip(name, opts = {}) {
    return this.animator.play(name, { fadeSec: 0.22, ...opts });
  }

  #getSafeWalkBounds() {
    const raw = LANDSCAPES[this.envState.landscape]?.walkBounds || DEFAULT_WALK_BOUNDS;
    const aspect = this.camera?.aspect || 1.5;
    const aspectScale = Math.min(1.0, Math.max(0.32, aspect / 1.45));
    const capX = raw.lockNarrowX && aspect < 1.0 ? raw.lockNarrowX : Infinity;
    const minX = Math.max(-capX, raw.minX * aspectScale);
    const maxX = Math.min(capX, raw.maxX * aspectScale);
    return { minX, maxX, minZ: raw.minZ, maxZ: raw.maxZ };
  }

  #clampToWalkBounds() {
    const bounds = this.#getSafeWalkBounds();
    this.petPivot.position.x = THREE.MathUtils.clamp(this.petPivot.position.x, bounds.minX, bounds.maxX);
    this.petPivot.position.z = THREE.MathUtils.clamp(this.petPivot.position.z, bounds.minZ, bounds.maxZ);
    this.wanderTarget.x = THREE.MathUtils.clamp(this.wanderTarget.x, bounds.minX, bounds.maxX);
    this.wanderTarget.z = THREE.MathUtils.clamp(this.wanderTarget.z, bounds.minZ, bounds.maxZ);
  }

  #pickNextWanderTarget() {
    const bounds = this.#getSafeWalkBounds();
    const curX = this.petPivot.position.x;
    const curZ = this.petPivot.position.z;

    for (let attempt = 0; attempt < 6; attempt += 1) {
      const tx = bounds.minX + Math.random() * (bounds.maxX - bounds.minX);
      const tz = bounds.minZ + Math.random() * (bounds.maxZ - bounds.minZ);
      if (Math.hypot(tx - curX, tz - curZ) >= 0.28 || attempt === 5) {
        this.wanderTarget.set(tx, 0, tz);
        return;
      }
    }
  }

  setEnvironmentState({ landscape, backgroundPeriod, hunger, health, mood } = {}) {
    const prevLandscape = this.envState.landscape;
    if (typeof landscape === "string" && Object.hasOwn(LANDSCAPES, landscape)) {
      this.envState.landscape = landscape;
    }
    if (backgroundPeriod === "day" || backgroundPeriod === "sunset" || backgroundPeriod === "night") {
      this.envState.period = backgroundPeriod;
    }
    if (Number.isFinite(hunger)) this.envState.hunger = hunger;
    if (Number.isFinite(health)) this.envState.health = health;
    if (Number.isFinite(mood)) this.envState.mood = mood;

    if (prevLandscape !== this.envState.landscape) {
      this.wanderMode = "rest";
      this.wanderTimer = 1.8 + Math.random() * 1.5;
      this.#clampToWalkBounds();
    }
  }

  playJumpEffect(power = 1.0) {
    this.bounceEnergy = Math.max(this.bounceEnergy, power);
    this.actionLockTimer = Math.max(this.actionLockTimer, 0.9);
    this.wanderMode = "rest";
    this.wanderTimer = Math.max(this.wanderTimer, 2.2);
    this.#playClip("Creature_Jump", { loop: false, fadeSec: 0.14, restart: true });
  }

  playEatEffect() {
    this.eatTimer = 2.1;
    this.actionLockTimer = Math.max(this.actionLockTimer, 2.1);
    this.wanderMode = "rest";
    this.wanderTimer = 2.8 + Math.random() * 1.5;
    this.targetRotationY = 0.16;
    this.#playClip("Creature_Eat", { loop: true, fadeSec: 0.18 });
  }

  playLevelUpEffect() {
    this.evolveTimer = 1.65;
    this.actionLockTimer = Math.max(this.actionLockTimer, 1.65);
    this.bounceEnergy = Math.max(this.bounceEnergy, 1.5);
    this.wanderMode = "rest";
    this.wanderTimer = 3.2;
    this.targetRotationY += Math.PI * 2;
    this.#playClip("Creature_Jump", { loop: false, fadeSec: 0.12 });
  }

  playPetTouchEffect() {
    this.petTapTimer = 0.85;
    this.actionLockTimer = Math.max(this.actionLockTimer, 0.95);
    this.bounceEnergy = Math.max(this.bounceEnergy, 0.95);
    this.wanderMode = "rest";
    this.wanderTimer = Math.max(this.wanderTimer, 2.6);
    this.#playClip("Creature_Jump", { loop: false, fadeSec: 0.12, timeScale: 1.15, restart: true });
    this.onPetTap();
  }

  setPaused(paused) {
    this.isPaused = Boolean(paused);
    if (this.isPaused || document.hidden) {
      if (this.rafId !== null) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      return;
    }
    this.#startLoop();
  }

  #startLoop() {
    if (this.rafId !== null || this.isPaused || document.hidden) return;
    this.clock.getDelta();
    this.rafId = requestAnimationFrame(() => this.#animate());
  }

  #bindEvents() {
    const dom = this.renderer.domElement;

    dom.addEventListener("pointerdown", (e) => {
      this.isDragging = true;
      this.pointerMoved = false;
      this.pointerDownPos = { x: e.clientX, y: e.clientY };
      this.lastPointerX = e.clientX;
    });

    window.addEventListener("pointermove", (e) => {
      if (!this.isDragging) return;
      const dx = e.clientX - this.lastPointerX;
      this.lastPointerX = e.clientX;
      if (Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y) > 6) {
        this.pointerMoved = true;
      }
      if (this.pointerMoved) {
        this.targetRotationY += dx * 0.012;
      }
    });

    window.addEventListener("pointerup", (e) => {
      if (!this.isDragging) return;
      const wasTap = !this.pointerMoved;
      this.isDragging = false;

      if (wasTap && this.petModel && !this.isPaused) {
        const rect = dom.getBoundingClientRect();
        if (
          rect.width > 0 &&
          e.clientX >= rect.left && e.clientX <= rect.right &&
          e.clientY >= rect.top && e.clientY <= rect.bottom
        ) {
          this.pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
          this.pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
          this.raycaster.setFromCamera(this.pointerNdc, this.camera);
          const hits = this.raycaster.intersectObject(this.petPivot, true);
          if (hits.length > 0) {
            this.playPetTouchEffect();
          }
        }
      }
    });

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        if (this.rafId !== null) {
          cancelAnimationFrame(this.rafId);
          this.rafId = null;
        }
      } else {
        this.#startLoop();
      }
    });

    const resizeObserver = new ResizeObserver(() => this.#handleResize());
    resizeObserver.observe(this.container);
    window.addEventListener("resize", () => this.#handleResize());
  }

  #handleResize() {
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    if (!width || !height) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.#clampToWalkBounds();
  }

  #updateShadow(jumpY) {
    if (!this.shadowBlob) return;
    this.shadowBlob.position.x = this.petPivot.position.x;
    this.shadowBlob.position.z = this.petPivot.position.z;
    const scale = Math.max(0.55, 1 - jumpY * 0.52);
    this.shadowBlob.scale.setScalar(scale);
    this.shadowBlob.material.opacity = Math.max(0.18, 0.72 - jumpY * 0.65);
  }

  #animate() {
    if (this.isPaused || document.hidden) {
      this.rafId = null;
      return;
    }
    this.rafId = requestAnimationFrame(() => this.#animate());

    const dt = Math.min(0.05, this.clock.getDelta());
    const elapsed = this.clock.elapsedTime;

    if (this.petModel) {
      const isNight = this.envState.period === "night";
      const isWeak = this.envState.hunger < 25 || this.envState.health < 35;
      const isHappy = !isNight && !isWeak && this.envState.mood >= 80;

      if (this.eatTimer > 0) this.eatTimer = Math.max(0, this.eatTimer - dt);
      if (this.evolveTimer > 0) this.evolveTimer = Math.max(0, this.evolveTimer - dt);
      if (this.petTapTimer > 0) this.petTapTimer = Math.max(0, this.petTapTimer - dt);
      if (this.actionLockTimer > 0) this.actionLockTimer = Math.max(0, this.actionLockTimer - dt);

      let walkBobY = 0;
      let tiltZ = 0;
      let tiltX = 0;
      let extraScale = 1;

      if (this.actionLockTimer > 0) {
        if (this.eatTimer > 0) {
          this.#playClip("Creature_Eat", { loop: true, fadeSec: 0.18 });
          tiltX = Math.max(0, Math.sin(elapsed * 7.5)) * 0.08;
        } else if (this.evolveTimer > 0) {
          this.#playClip("Creature_Jump", { loop: false, fadeSec: 0.12 });
          extraScale = 1 + Math.sin((1.65 - this.evolveTimer) * Math.PI * 2.5) * 0.12;
        } else if (this.petTapTimer > 0) {
          tiltZ = Math.sin(elapsed * 22) * 0.09 * (this.petTapTimer / 0.85);
        }
      } else if (isNight) {
        this.wanderMode = "rest";
        this.#playClip("Creature_Sleep", { loop: true, fadeSec: 0.35, timeScale: 0.85 });
        tiltZ = 0.04;
        this.sleepFxTimer -= dt;
        if (this.sleepFxTimer <= 0) {
          this.sleepFxTimer = 2.5 + Math.random() * 1.1;
          this.onSleepFx();
        }
      } else if (isWeak) {
        this.wanderMode = "rest";
        this.#playClip("Creature_Idle", { loop: true, fadeSec: 0.3, timeScale: 0.6 });
        tiltX = 0.09;
      } else if (this.isDragging) {
        this.wanderMode = "rest";
        this.wanderTimer = Math.max(this.wanderTimer, 2.0);
        this.#playClip("Creature_Idle", { loop: true, fadeSec: 0.2, timeScale: 1 });
      } else {
        // Hành vi Idle Wander theo vùng walkBounds
        if (this.wanderMode === "rest") {
          this.#playClip("Creature_Idle", { loop: true, fadeSec: 0.25, timeScale: isHappy ? 1.1 : 1.0 });
          if (isHappy) {
            this.happyHopTimer -= dt;
            if (this.happyHopTimer <= 0) {
              this.happyHopTimer = 5.0 + Math.random() * 3.5;
              this.bounceEnergy = Math.max(this.bounceEnergy, 0.55);
              this.targetRotationY += (Math.random() - 0.5) * 0.7;
            }
          }
          this.wanderTimer -= dt;
          if (this.wanderTimer <= 0) {
            this.#pickNextWanderTarget();
            this.wanderMode = "walk";
          }
        } else {
          const dx = this.wanderTarget.x - this.petPivot.position.x;
          const dz = this.wanderTarget.z - this.petPivot.position.z;
          const dist = Math.hypot(dx, dz);

          if (dist < 0.04) {
            this.petPivot.position.x = this.wanderTarget.x;
            this.petPivot.position.z = this.wanderTarget.z;
            this.wanderMode = "rest";
            this.wanderTimer = 3.0 + Math.random() * 3.0;
            // Hơi hướng nhẹ về phía người chơi khi dừng nghỉ
            this.targetRotationY = THREE.MathUtils.lerp(normalizeAngle(this.petPivot.rotation.y), 0.12, 0.45);
          } else {
            const moveAngle = Math.atan2(dx, dz);
            const curRot = normalizeAngle(this.petPivot.rotation.y);
            const diff = normalizeAngle(moveAngle - curRot);
            this.targetRotationY = curRot + diff;

            if (Math.abs(diff) < 0.55) {
              this.#playClip("Creature_Walk", { loop: true, fadeSec: 0.2, timeScale: 1.05 });
              const speed = 0.46;
              const step = Math.min(dist, speed * dt);
              this.petPivot.position.x += (dx / dist) * step;
              this.petPivot.position.z += (dz / dist) * step;
              walkBobY = Math.abs(Math.sin(elapsed * 8.5)) * 0.025;
            } else {
              this.#playClip("Creature_Idle", { loop: true, fadeSec: 0.2 });
            }
          }
        }
      }

      this.animator.update(dt);

      const rotDiff = normalizeAngle(this.targetRotationY - normalizeAngle(this.petPivot.rotation.y));
      if (this.evolveTimer > 0) {
        this.petPivot.rotation.y += (this.targetRotationY - this.petPivot.rotation.y) * 0.14;
      } else {
        this.petPivot.rotation.y += rotDiff * 0.12;
      }
      this.petPivot.rotation.x += (tiltX - this.petPivot.rotation.x) * 0.12;
      this.petPivot.rotation.z += (tiltZ - this.petPivot.rotation.z) * 0.15;

      let jumpY = walkBobY;
      if (this.bounceEnergy > 0.01) {
        jumpY = Math.max(jumpY, Math.abs(Math.sin(elapsed * 11)) * 0.24 * this.bounceEnergy);
        this.bounceEnergy = Math.max(0, this.bounceEnergy - dt * 1.45);
      }

      this.petPivot.position.y = jumpY;

      const breath = this.animator.hasClips
        ? 1
        : 1 + Math.sin(elapsed * (isWeak ? 1.5 : 2.4)) * (isWeak ? 0.01 : 0.016);
      const sxz = (1 / Math.sqrt(breath)) * extraScale;
      this.petPivot.scale.set(sxz, breath * extraScale, sxz);

      this.#updateShadow(jumpY);
    }

    this.renderer.render(this.scene, this.camera);
  }
}

import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { PET_CATALOG } from "./petCatalog.js";

export class PetScene3D {
  constructor(container, { onStatusChange } = {}) {
    this.container = container;
    this.onStatusChange = onStatusChange || (() => {});

    this.loader = new GLTFLoader();
    this.modelCache = new Map();
    this.requestedKey = null;
    this.mountedKey = null;
    this.pendingModels = new Set();
    this.retryAt = new Map();

    this.petPivot = new THREE.Group();
    this.petModel = null;
    this.clock = new THREE.Clock();

    this.isDragging = false;
    this.lastPointerX = 0;
    this.targetRotationY = 0.12;
    this.bounceEnergy = 0;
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
    const shadowMat = new THREE.ShadowMaterial({ opacity: 0.24 });
    const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.y = 0;
    shadowMesh.receiveShadow = true;
    this.scene.add(shadowMesh);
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
      this.#mountModel(this.modelCache.get(cacheKey), config.desiredHeight);
      this.mountedKey = cacheKey;
      this.onStatusChange("", true);
      this.triggerBounce(1.35);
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
          }
        });

        this.modelCache.set(cacheKey, model);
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

  #mountModel(model, desiredHeight) {
    model.removeFromParent();
    model.scale.setScalar(1);
    model.position.set(0, 0, 0);
    model.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());

    const scale = desiredHeight / (size.y || 1);
    model.scale.setScalar(scale);

    model.position.x = -center.x * scale;
    model.position.z = -center.z * scale;
    model.position.y = -box.min.y * scale;

    this.petPivot.clear();
    this.petPivot.position.set(0, 0, 0);
    this.petPivot.rotation.y = this.targetRotationY;
    this.petPivot.add(model);
    this.petModel = model;
  }

  triggerBounce(power = 1.0) {
    this.bounceEnergy = Math.max(this.bounceEnergy, power);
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
      this.lastPointerX = e.clientX;
    });

    window.addEventListener("pointermove", (e) => {
      if (!this.isDragging) return;
      const dx = e.clientX - this.lastPointerX;
      this.lastPointerX = e.clientX;
      this.targetRotationY += dx * 0.012;
    });

    window.addEventListener("pointerup", () => {
      this.isDragging = false;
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
      this.petPivot.rotation.y += (this.targetRotationY - this.petPivot.rotation.y) * 0.12;

      const breath = 1 + Math.sin(elapsed * 2.4) * 0.016;

      let jumpY = 0;
      if (this.bounceEnergy > 0.01) {
        jumpY = Math.abs(Math.sin(elapsed * 12)) * 0.28 * this.bounceEnergy;
        this.bounceEnergy = Math.max(0, this.bounceEnergy - dt * 1.45);
      }

      this.petPivot.position.y = jumpY;
      this.petPivot.scale.set(1 / Math.sqrt(breath), breath, 1 / Math.sqrt(breath));
    }

    this.renderer.render(this.scene, this.camera);
  }
}

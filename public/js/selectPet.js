import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { PET_CATALOG } from "./petCatalog.js?v=5";
import { loadAuthSession, syncAuthSession, updateSessionPet } from "./authStorage.js?v=5";
import { loadPlayerProfile, savePlayerProfile } from "./playerStorage.js?v=6";
import { ZoomController } from "./zoomControl.js?v=4";

const petList = Object.values(PET_CATALOG);
let activeIndex = Math.max(
  0,
  petList.findIndex((p) => p.available)
);

const carouselTrackEl = document.getElementById("carousel-track");
const prevBtn = document.getElementById("carousel-prev");
const nextBtn = document.getElementById("carousel-next");
const previewStatusEl = document.getElementById("preview-status");
const usernameInput = document.getElementById("input-username");
const formErrorEl = document.getElementById("form-error");
const startBtn = document.getElementById("btn-start-game");
const startForm = document.getElementById("start-form");

function wrapIndex(idx) {
  const n = petList.length;
  return ((idx % n) + n) % n;
}

const CAMERA_Z_BY_ZOOM = {
  50: 6.4,
  75: 5.3,
  100: 4.6,
};
const BACKGROUND_ASPECT = 2688 / 1512;
const PLATFORM_Y = 0.71;

class PreviewScene3D {
  constructor(container) {
    this.container = container;
    this.loader = new GLTFLoader();
    this.cache = new Map();
    this.loadingPets = new Set();
    this.currentPetId = null;

    this.pivot = new THREE.Group();
    this.projectedFeet = new THREE.Vector3();
    this.model = null;
    this.isDragging = false;
    this.lastX = 0;
    this.targetRotY = 0.2;
    this.targetCamZ = CAMERA_Z_BY_ZOOM[75];

    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
    this.camera.position.set(0, 1.45, this.targetCamZ);

    this.renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.scene.add(new THREE.HemisphereLight(0xffffff, 0xeaeaea, 1.25));
    const key = new THREE.DirectionalLight(0xffffff, 1.3);
    key.position.set(3.5, 7, 5);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    this.scene.add(key);

    const fill = new THREE.DirectionalLight(0xffffff, 0.45);
    fill.position.set(-3, 2.5, 4);
    this.scene.add(fill);

    this.shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(8, 8),
      new THREE.ShadowMaterial({ opacity: 0.22 })
    );
    this.shadowPlane.rotation.x = -Math.PI / 2;
    this.shadowPlane.receiveShadow = true;
    this.scene.add(this.shadowPlane);

    this.scene.add(this.pivot);

    this.pivot.position.set(0, -0.28, 0.85);
    this.shadowPlane.position.y = this.pivot.position.y;

    this.rafId = null;
    this.#resize();
    this.#bindEvents();
    this.#startLoop();
  }

  setZoomLevel(zoomLevel) {
    this.targetCamZ = CAMERA_Z_BY_ZOOM[zoomLevel] || CAMERA_Z_BY_ZOOM[75];
  }

  showPet(pet) {
    if (this.currentPetId !== pet.id) {
      this.pivot.clear();
      this.model = null;
      this.currentPetId = pet.id;
    }

    if (!pet.available || !pet.models?.[1]) {
      this.shadowPlane.visible = false;
      previewStatusEl.textContent = `${pet.emoji} ${pet.name} — Sắp ra mắt`;
      previewStatusEl.classList.remove("hidden");
      return;
    }

    this.shadowPlane.visible = true;

    if (this.cache.has(pet.id)) {
      this.#mount(this.cache.get(pet.id), pet.models[1].desiredHeight);
      previewStatusEl.classList.add("hidden");
      return;
    }

    previewStatusEl.textContent = `Đang tải ${pet.name}...`;
    previewStatusEl.classList.remove("hidden");
    if (this.loadingPets.has(pet.id)) return;

    this.loadingPets.add(pet.id);
    this.loader.load(
      pet.models[1].url,
      (gltf) => {
        const model = gltf.scene;
        model.traverse((child) => {
          if (child.isMesh) {
            if (!child.geometry.attributes.normal) {
              child.geometry.computeVertexNormals();
            }
            child.castShadow = true;
          }
        });
        this.cache.set(pet.id, model);
        this.loadingPets.delete(pet.id);

        if (this.currentPetId === pet.id) {
          this.#mount(model, pet.models[1].desiredHeight);
          previewStatusEl.classList.add("hidden");
        }
      },
      undefined,
      () => {
        this.loadingPets.delete(pet.id);
        if (this.currentPetId === pet.id) {
          previewStatusEl.textContent = `${pet.emoji} ${pet.name} • Không tải được mô hình xem trước. Bạn vẫn có thể bắt đầu.`;
        }
      }
    );
  }

  #mount(model, desiredHeight) {
    model.removeFromParent();
    model.scale.setScalar(1);
    model.position.set(0, 0, 0);
    model.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());

    const scale = (desiredHeight * 0.88) / (size.y || 1);
    model.scale.setScalar(scale);
    model.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);

    this.pivot.clear();
    this.pivot.add(model);
    this.model = model;
  }

  #bindEvents() {
    const dom = this.renderer.domElement;
    dom.addEventListener("pointerdown", (e) => {
      this.isDragging = true;
      this.lastX = e.clientX;
    });
    window.addEventListener("pointermove", (e) => {
      if (!this.isDragging) return;
      this.targetRotY += (e.clientX - this.lastX) * 0.012;
      this.lastX = e.clientX;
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

    window.addEventListener("resize", () => this.#resize());
  }

  #startLoop() {
    if (this.rafId !== null || document.hidden) return;
    this.rafId = requestAnimationFrame(() => this.#animate());
  }

  #resize() {
    this.width = this.container.clientWidth || window.innerWidth;
    this.height = this.container.clientHeight || window.innerHeight;
    this.renderer.setSize(this.width, this.height);
    this.#alignWithPlatform();
  }

  #alignWithPlatform() {
    const { camera, width, height } = this;
    camera.aspect = width / height;
    camera.clearViewOffset();
    camera.updateProjectionMatrix();
    camera.lookAt(0, -0.15, 0);
    camera.updateMatrixWorld();

    // Match the platform in the bottom-aligned cover image.
    const backgroundHeight = Math.max(height, width / BACKGROUND_ASPECT);
    const platformY = height - (1 - PLATFORM_Y) * backgroundHeight;
    const feetY = (1 - this.projectedFeet.copy(this.pivot.position).project(camera).y) * height / 2;
    camera.setViewOffset(width, height, 0, feetY - platformY, width, height);
  }

  #animate() {
    if (document.hidden) {
      this.rafId = null;
      return;
    }
    this.rafId = requestAnimationFrame(() => this.#animate());

    if (Math.abs(this.camera.position.z - this.targetCamZ) > 0.005) {
      this.camera.position.z += (this.targetCamZ - this.camera.position.z) * 0.14;
      this.#alignWithPlatform();
    }

    if (this.model) {
      if (!this.isDragging) {
        this.targetRotY += 0.0045;
      }
      this.pivot.rotation.y += (this.targetRotY - this.pivot.rotation.y) * 0.12;
    }
    this.renderer.render(this.scene, this.camera);
  }
}

let preview3d;
try {
  preview3d = new PreviewScene3D(document.getElementById("preview-canvas"));
} catch {
  // The pet picker and profile form also work without a 3D context.
}

new ZoomController({
  onChange: (level) => preview3d?.setZoomLevel(level),
});

function selectByIndex(newIndex) {
  activeIndex = wrapIndex(newIndex);
  renderCarousel();
  const activePet = petList[activeIndex];
  if (preview3d) {
    preview3d.showPet(activePet);
  } else {
    const status = activePet.available ? "Trình duyệt không mở được WebGL. Bạn vẫn có thể bắt đầu." : "Sắp ra mắt";
    previewStatusEl.textContent = `${activePet.emoji} ${activePet.name} • ${status}`;
  }
  updateStartButtonState(activePet);
  formErrorEl.textContent = "";
}

function updateStartButtonState(activePet) {
  if (activePet.available) {
    startBtn.disabled = false;
    startBtn.textContent = "Bắt đầu";
  } else {
    startBtn.disabled = true;
    startBtn.textContent = "Sắp ra mắt";
  }
}

function renderCarousel() {
  carouselTrackEl.innerHTML = "";

  const visibleSlots = [
    { index: wrapIndex(activeIndex - 1), position: "left" },
    { index: activeIndex, position: "center" },
    { index: wrapIndex(activeIndex + 1), position: "right" },
  ];

  visibleSlots.forEach((slot) => {
    const pet = petList[slot.index];
    const isCenter = slot.position === "center";

    const card = document.createElement("button");
    card.type = "button";
    card.className = [
      "pet-card",
      isCenter ? "is-center" : "is-side",
      pet.available ? "" : "is-locked",
    ]
      .filter(Boolean)
      .join(" ");

    const tagText = pet.available
      ? isCenter
        ? "Đang chọn"
        : "Có sẵn"
      : "Sắp ra mắt";

    const avatar = pet.avatar
      ? `<img class="pet-avatar" src="${pet.avatar}" width="48" height="48" alt="" />`
      : `<span class="pet-emoji" aria-hidden="true">${pet.emoji}</span>`;

    card.innerHTML = `
      ${avatar}
      <span class="pet-name">${pet.name}</span>
      <span class="pet-tag">${tagText}</span>
    `;

    card.addEventListener("click", () => {
      if (!isCenter) {
        selectByIndex(slot.index);
      }
    });

    carouselTrackEl.appendChild(card);
  });
}

prevBtn.addEventListener("click", () => selectByIndex(activeIndex - 1));
nextBtn.addEventListener("click", () => selectByIndex(activeIndex + 1));

window.addEventListener("keydown", (e) => {
  if (document.activeElement === usernameInput) return;
  if (e.key === "ArrowLeft") selectByIndex(activeIndex - 1);
  if (e.key === "ArrowRight") selectByIndex(activeIndex + 1);
});

function loadSavedProfileHint() {
  const saved = loadPlayerProfile();
  if (saved) {
    usernameInput.value = saved.username;
    activeIndex = petList.findIndex((pet) => pet.id === saved.petType);
    return;
  }

  const session = loadAuthSession();
  if (session) {
    usernameInput.value = session.displayName;
  }
}

startForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const activePet = petList[activeIndex];
  const username = usernameInput.value.trim().normalize();

  if (!activePet.available) {
    formErrorEl.textContent = `${activePet.name} hiện chưa mở khóa. Hãy chọn một thú cưng có sẵn.`;
    return;
  }

  if (username.length < 2) {
    formErrorEl.textContent = "Tên tài khoản phải có ít nhất 2 ký tự.";
    usernameInput.focus();
    return;
  }

  if (username.length > 20) {
    formErrorEl.textContent = "Tên tài khoản tối đa 20 ký tự.";
    usernameInput.focus();
    return;
  }

  formErrorEl.textContent = "";
  startBtn.disabled = true;

  try {
    const serverRes = await updateSessionPet(activePet.id, username);
    if (!serverRes?.ok) {
      startBtn.disabled = false;
      formErrorEl.textContent = serverRes?.message || "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.";
      if (serverRes?.status === 401) {
        window.setTimeout(() => {
          window.location.replace("index.html");
        }, 900);
      }
      return;
    }
    savePlayerProfile(serverRes.account?.displayName || username, activePet.id, serverRes.account?.id ?? null);
  } catch {
    startBtn.disabled = false;
    formErrorEl.textContent = "Không thể lưu tài khoản. Hãy kiểm tra kết nối máy chủ.";
    return;
  }
  window.location.href = "game.html";
});

usernameInput.addEventListener("input", () => {
  if (formErrorEl.textContent) formErrorEl.textContent = "";
});

loadSavedProfileHint();
selectByIndex(activeIndex);
syncAuthSession().then((session) => {
  if (!session) {
    window.location.replace("index.html");
    return;
  }
  if (!usernameInput.value.trim()) {
    usernameInput.value = session.displayName;
  }
  if (session.petType && !loadPlayerProfile()) {
    const idx = petList.findIndex((pet) => pet.id === session.petType);
    if (idx >= 0) selectByIndex(idx);
  }
});

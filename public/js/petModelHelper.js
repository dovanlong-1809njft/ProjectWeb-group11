import * as THREE from "three";
import { PET_SKINS } from "./decorCatalog.js?v=9";
import { PET_CATALOG } from "./petCatalog.js?v=5";

/**
 * Xác định URL mô hình, cacheKey và chiều cao chuẩn dựa trên loài thú, cấp độ và trang phục (skin) đang mặc.
 */
export function resolvePetModel(petType, stage, equippedSkin = null) {
  const pet = PET_CATALOG[petType] || PET_CATALOG.cow;
  const targetStage = stage >= 2 ? 2 : 1;
  const baseCfg = pet.models[targetStage];

  const skin = equippedSkin && Object.hasOwn(PET_SKINS, equippedSkin) ? PET_SKINS[equippedSkin] : null;
  if (skin && skin.petType === pet.id && skin.modelUrl) {
    return {
      pet,
      targetStage,
      cacheKey: `${pet.id}_${targetStage}_${skin.id}`,
      url: skin.modelUrl,
      desiredHeight: skin.desiredHeight?.[targetStage] || baseCfg.desiredHeight,
      label: skin.name,
    };
  }

  return {
    pet,
    targetStage,
    cacheKey: `${pet.id}_${targetStage}_base`,
    url: baseCfg.url,
    desiredHeight: baseCfg.desiredHeight,
    label: pet.stageNames[targetStage] || pet.name,
  };
}

/**
 * Tải mô hình thú cưng GLB kèm cache theo key, tự tính normal còn thiếu
 * và cấu hình bóng đổ đồng nhất cho sân chính + các mini-game 3D.
 */
export function loadPetGltf(loader, cacheMap, cacheKey, url, { castShadow = true } = {}) {
  let promise = cacheMap.get(cacheKey);
  if (!promise) {
    promise = loader
      .loadAsync(url)
      .then((gltf) => {
        gltf.scene.traverse((child) => {
          if (!child.isMesh) return;
          if (!child.geometry.attributes.normal) child.geometry.computeVertexNormals();
          child.castShadow = castShadow;
          child.receiveShadow = false;
          child.frustumCulled = false;
        });
        return { scene: gltf.scene, animations: gltf.animations || [] };
      })
      .catch((error) => {
        cacheMap.delete(cacheKey);
        throw error;
      });
    cacheMap.set(cacheKey, promise);
  }
  return promise;
}

/**
 * Chuẩn hóa kích thước mô hình 3D theo chiều cao mong muốn, căn tâm X/Z và đặt chân sát y = 0.
 */
export function fitPetSize(model, desiredHeight) {
  model.removeFromParent();
  model.scale.setScalar(1);
  model.position.set(0, 0, 0);
  model.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const scale = desiredHeight / (size.y || 1);

  model.scale.setScalar(scale);
  model.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
  return { scale, size };
}

/**
 * Bộ điều khiển AnimationMixer gọn nhẹ dùng chung cho sân chơi 3D và 3 mini-game.
 */
export class PetAnimator {
  constructor() {
    this.mixer = null;
    this.actions = new Map();
    this.activeClipName = null;
  }

  get hasClips() {
    return this.actions.size > 0;
  }

  bind(model, animations, initialClip = "Creature_Idle") {
    this.dispose();
    if (!animations || animations.length === 0) return;

    this.mixer = new THREE.AnimationMixer(model);
    for (const clip of animations) {
      this.actions.set(clip.name, this.mixer.clipAction(clip));
    }
    if (initialClip) {
      this.play(initialClip, { fadeSec: 0 });
      this.mixer.update(0);
    }
  }

  play(name, { loop = true, fadeSec = 0.14, timeScale = 1, clampWhenFinished = false, restart = false } = {}) {
    if (!this.mixer || !this.actions.has(name)) return false;

    const next = this.actions.get(name);
    next.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
    next.clampWhenFinished = clampWhenFinished;
    next.timeScale = timeScale;

    if (this.activeClipName === name) {
      if (restart || (!next.isRunning() && loop)) {
        next.reset().setEffectiveWeight(1).play();
      }
      return true;
    }

    const prev = this.activeClipName ? this.actions.get(this.activeClipName) : null;
    next.reset().setEffectiveWeight(1).play();
    if (prev && prev !== next) {
      prev.crossFadeTo(next, fadeSec, false);
    }
    this.activeClipName = name;
    return true;
  }

  update(dt) {
    this.mixer?.update(dt);
  }

  dispose() {
    if (this.mixer) {
      this.mixer.stopAllAction();
      this.mixer = null;
    }
    this.actions.clear();
    this.activeClipName = null;
  }
}

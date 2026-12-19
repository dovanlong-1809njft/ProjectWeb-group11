import { DECOR_OBJECTS, LANDSCAPES, PET_SKINS } from "./decorCatalog.js?v=9";
import { PET_CATALOG } from "./petCatalog.js?v=5";

function connectCategories(id, feedbackIds = []) {
  const buttons = document.getElementById(id).querySelectorAll("button");
  for (const button of buttons) {
    button.addEventListener("click", () => {
      for (const option of buttons) {
        const selected = option === button;
        option.setAttribute("aria-pressed", String(selected));
        document.getElementById(option.getAttribute("aria-controls")).hidden = !selected;
      }
      for (const fbId of feedbackIds) {
        const fb = document.getElementById(fbId);
        if (fb) {
          fb.hidden = true;
          fb.textContent = "";
        }
      }
    });
  }
}

function createChoices(containerId, catalog, onSelect, { onlyUnlocked = false, activeActionLabel = "✓ Đang dùng", toggleOffLabel = null } = {}) {
  const container = document.getElementById(containerId);
  const items = new Map();

  for (const [id, entry] of Object.entries(catalog)) {
    const card = document.createElement("div");
    card.className = "shop-choice";
    card.dataset.choice = id;
    card.setAttribute("aria-pressed", "false");

    const thumbnail = document.createElement("img");
    thumbnail.className = "shop-choice-image";
    thumbnail.alt = "";
    thumbnail.loading = "lazy";
    thumbnail.src = entry.image;

    const caption = document.createElement("div");
    caption.className = "shop-choice-caption";

    const title = document.createElement("span");
    title.className = "shop-choice-title";
    title.textContent = entry.name;

    const status = document.createElement("small");
    status.className = "shop-choice-status";

    const actionBtn = document.createElement("button");
    actionBtn.type = "button";
    actionBtn.className = "shop-choice-btn";
    actionBtn.addEventListener("click", () => onSelect(id));

    caption.append(title, status, actionBtn);
    card.append(thumbnail, caption);
    container.appendChild(card);
    items.set(id, { card, status, actionBtn, cost: entry.cost || 0 });
  }

  let emptyNote = null;
  if (onlyUnlocked) {
    emptyNote = document.createElement("p");
    emptyNote.className = "bag-empty-note";
    emptyNote.textContent = "Bạn chưa mở khóa mục nào. Hãy ghé Cửa hàng để mở khóa thêm nhé!";
    emptyNote.hidden = true;
    container.appendChild(emptyNote);
  }

  return (selectedIds, unlockedIds, selectedLabel, isAdmin) => {
    let visibleCount = 0;
    for (const [id, { card, status, actionBtn, cost }] of items) {
      const isSelected = selectedIds.includes(id);
      const isUnlocked = isAdmin || cost === 0 || unlockedIds.includes(id);

      if (onlyUnlocked) {
        card.hidden = !isUnlocked;
        if (isUnlocked) visibleCount += 1;
      }

      card.setAttribute("aria-pressed", String(isSelected));
      card.classList.toggle("is-locked", !isUnlocked);
      actionBtn.className = "shop-choice-btn";

      if (isSelected) {
        status.textContent = selectedLabel;
        if (toggleOffLabel) {
          actionBtn.disabled = false;
          actionBtn.textContent = toggleOffLabel;
          actionBtn.classList.add("is-remove");
        } else {
          actionBtn.disabled = true;
          actionBtn.textContent = activeActionLabel;
          actionBtn.classList.add("is-active");
        }
      } else if (isUnlocked) {
        status.textContent = onlyUnlocked
          ? "Đã sở hữu"
          : (isAdmin && cost > 0 ? "Mở khóa (Admin)" : "Đã mở khóa");
        actionBtn.disabled = false;
        actionBtn.textContent = "Sử dụng";
        actionBtn.classList.add("is-use");
      } else {
        status.textContent = "Chưa mở khóa";
        actionBtn.disabled = false;
        actionBtn.textContent = `💎 ${cost} Mua`;
        actionBtn.classList.add("is-buy");
      }
    }
    if (emptyNote) {
      emptyNote.hidden = visibleCount > 0;
    }
  };
}

// Dựng danh sách Trang phục (Skin 3D) hỗ trợ Mua bằng Kim cương / Mặc / Tháo về thú gốc
function createSkinChoices(containerId, onSelect, { onlyUnlocked = false } = {}) {
  const container = document.getElementById(containerId);
  if (!container) return () => {};

  return (petType, equippedSkin, unlockedSkins, isAdmin) => {
    container.innerHTML = "";
    const basePet = PET_CATALOG[petType] || PET_CATALOG.cow;

    // Thẻ đầu tiên luôn là "Thú gốc (Mặc định)" để tháo skin bất cứ lúc nào
    const baseCard = document.createElement("div");
    baseCard.className = "shop-choice";
    baseCard.setAttribute("aria-pressed", String(!equippedSkin));

    const baseImg = document.createElement("img");
    baseImg.className = "shop-choice-image";
    baseImg.src = basePet.avatar;
    baseImg.alt = "";

    const baseCap = document.createElement("div");
    baseCap.className = "shop-choice-caption";
    const baseTitle = document.createElement("span");
    baseTitle.className = "shop-choice-title";
    baseTitle.textContent = `${basePet.name} (Gốc)`;
    const baseStatus = document.createElement("small");
    baseStatus.className = "shop-choice-status";
    baseStatus.textContent = !equippedSkin ? "Đang mặc (Mặc định)" : "Thú gốc ban đầu";

    const baseBtn = document.createElement("button");
    baseBtn.type = "button";
    baseBtn.className = !equippedSkin ? "shop-choice-btn is-active" : "shop-choice-btn is-use";
    baseBtn.disabled = !equippedSkin;
    baseBtn.textContent = !equippedSkin ? "✓ Đang dùng" : "Sử dụng";
    baseBtn.addEventListener("click", () => onSelect(null));

    baseCap.append(baseTitle, baseStatus, baseBtn);
    baseCard.append(baseImg, baseCap);
    container.appendChild(baseCard);

    let extraCount = 0;
    for (const skin of Object.values(PET_SKINS)) {
      const isUnlocked = isAdmin || unlockedSkins.includes(skin.id);
      const isCompatible = skin.petType === petType;
      if (onlyUnlocked && (!isUnlocked || !isCompatible)) continue;
      extraCount += 1;

      const isEquipped = equippedSkin === skin.id;
      const card = document.createElement("div");
      card.className = "shop-choice";
      card.setAttribute("aria-pressed", String(isEquipped));
      card.classList.toggle("is-locked", !isUnlocked);

      const img = document.createElement("img");
      img.className = "shop-choice-image";
      img.src = skin.image;
      img.alt = "";

      const cap = document.createElement("div");
      cap.className = "shop-choice-caption";
      const title = document.createElement("span");
      title.className = "shop-choice-title";
      title.textContent = skin.name;

      const status = document.createElement("small");
      status.className = "shop-choice-status";

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "shop-choice-btn";

      if (!isCompatible) {
        status.textContent = `Dành cho ${skin.petLabel}`;
        btn.disabled = true;
        btn.textContent = `Thú ${skin.petLabel}`;
      } else if (isEquipped) {
        status.textContent = "Đang mặc";
        btn.textContent = "Tháo ra";
        btn.classList.add("is-remove");
      } else if (isUnlocked) {
        status.textContent = isAdmin ? "Mở khóa (Admin)" : "Đã sở hữu";
        btn.textContent = "Sử dụng";
        btn.classList.add("is-use");
      } else {
        status.textContent = "Chưa mở khóa";
        btn.textContent = `💎 ${skin.cost} Mua`;
        btn.classList.add("is-buy");
      }

      btn.addEventListener("click", () => onSelect(skin.id));
      cap.append(title, status, btn);
      card.append(img, cap);
      container.appendChild(card);
    }

    if (onlyUnlocked && extraCount === 0) {
      const note = document.createElement("p");
      note.className = "bag-empty-note";
      note.textContent = "Chưa có trang phục mới cho thú này. Hãy Điểm danh hoặc ghé Cửa hàng → Trang phục!";
      container.appendChild(note);
    }
  };
}

// Gắn sự kiện chuyển tab cho Cửa hàng & chọn phong cảnh / đồ trang trí / trang phục
export function setupShopDecor(state, { onSuccess, onError } = {}) {
  connectCategories("shop-categories", ["shop-feedback", "shop-decor-feedback"]);
  connectCategories("shop-decor-categories", ["shop-decor-feedback"]);

  const handleAction = async (promise) => {
    const res = await promise;
    if (!res?.ok) {
      onError?.(res?.message || "Không thể cập nhật mục này.");
      return;
    }
    onSuccess?.(res);
  };

  const updateLandscapes = createChoices("shop-landscapes", LANDSCAPES, (id) => {
    handleAction(state.selectLandscape(id));
  });
  const updateObjects = createChoices("shop-objects", DECOR_OBJECTS, (id) => {
    handleAction(state.selectDecorObject(id));
  }, { toggleOffLabel: "Gỡ xuống" });
  const updateSkins = createSkinChoices("shop-skins", (skinId) => {
    handleAction(state.selectSkin(skinId));
  });

  const qtyTags = document.querySelectorAll("[data-shop-qty]");

  return () => {
    const { petType, landscape, equippedSkin, decorObjects, unlockedLandscapes, unlockedDecors, unlockedSkins, role, inventory } = state.getSnapshot();
    const isAdmin = role === "admin";
    updateLandscapes([landscape], unlockedLandscapes, "Đang dùng", isAdmin);
    updateObjects(decorObjects, unlockedDecors, "Đã đặt · Bấm để gỡ", isAdmin);
    updateSkins(petType, equippedSkin, unlockedSkins || [], isAdmin);
    qtyTags.forEach((tag) => {
      const code = tag.dataset.shopQty;
      tag.textContent = `Đang có: ${inventory?.[code] || 0}`;
    });
  };
}

// Dựng giao diện Túi đồ 20 ô, lọc theo nhóm, xem chi tiết & dùng vật phẩm
export function setupBagModal(state, { onUseItem, onDecorSuccess, onDecorError, onOpenShop } = {}) {
  connectCategories("bag-categories", ["bag-feedback", "bag-decor-feedback"]);
  connectCategories("bag-decor-categories", ["bag-decor-feedback"]);

  const TOTAL_DISPLAY_SLOTS = 20;
  const grid = document.getElementById("bag-items-grid");
  const filterGroup = document.getElementById("bag-item-filters");
  const filterButtons = filterGroup.querySelectorAll("button[data-filter]");
  const capacityText = document.getElementById("bag-capacity-text");

  const detailImg = document.getElementById("bag-detail-img");
  const detailName = document.getElementById("bag-detail-name");
  const detailQty = document.getElementById("bag-detail-qty");
  const detailStats = document.getElementById("bag-detail-stats");
  const detailNote = document.getElementById("bag-detail-note");
  const detailUseBtn = document.getElementById("bag-detail-use-btn");
  const detailShopLink = document.getElementById("bag-detail-shop-link");
  const footerShopBtn = document.getElementById("bag-shop-shortcut");

  let activeFilter = "all";
  let selectedId = "food";

  const renderDetail = () => {
    const { inventory } = state.getSnapshot();
    const item = selectedId ? state.shopCatalog[selectedId] : null;
    const qty = item ? (inventory?.[selectedId] || 0) : 0;

    if (!item || qty <= 0) {
      detailImg.hidden = true;
      detailImg.alt = "";
      detailName.textContent = "Túi đồ đang trống";
      detailQty.hidden = true;
      detailStats.innerHTML = "";
      detailNote.hidden = false;
      detailNote.textContent = activeFilter === "all"
        ? "Chưa có vật phẩm nào trong túi đồ. Hãy ghé Cửa hàng để mua thêm nhé!"
        : "Không có vật phẩm nào thuộc mục này.";
      detailUseBtn.textContent = "🛒 MUA Ở CỬA HÀNG";
      detailShopLink.hidden = true;
      return;
    }

    detailImg.hidden = false;
    detailQty.hidden = false;
    detailShopLink.hidden = false;
    detailImg.src = item.image || "";
    detailImg.alt = item.name;
    detailName.textContent = item.name;
    detailQty.textContent = `Số lượng: ${qty}`;
    detailQty.classList.remove("is-zero");

    detailStats.innerHTML = "";
    const lines = [];
    if (item.hunger > 0) lines.push(`🥣 +${item.hunger} Độ no`);
    if (item.health > 0) lines.push(`❤️ +${item.health} Sức khỏe`);
    if (item.mood > 0) lines.push(`😊 +${item.mood} Tinh thần`);
    if (item.xp > 0) lines.push(`✨ +${item.xp} XP`);
    if (item.hunger < 0) lines.push(`⚡ ${item.hunger} Độ no khi chơi`);

    for (const line of lines) {
      const li = document.createElement("li");
      li.textContent = line;
      detailStats.appendChild(li);
    }

    if (selectedId === "food") {
      detailNote.hidden = false;
      detailNote.textContent = "(Dùng cho nút CHO ĂN)";
    } else {
      detailNote.hidden = true;
      detailNote.textContent = "";
    }

    detailUseBtn.textContent =
      selectedId === "ball" ? "⚽ CHƠI NGAY" : (selectedId === "vitamin" ? "💊 DÙNG NGAY" : "🥣 CHO ĂN");
  };

  const renderGrid = () => {
    const { inventory, totalBagItems } = state.getSnapshot();
    const entries = Object.entries(state.shopCatalog).filter(
      ([id, item]) => (inventory?.[id] || 0) > 0 && (activeFilter === "all" || item.category === activeFilter)
    );

    if (entries.length === 0) {
      selectedId = null;
    } else if (!entries.some(([id]) => id === selectedId)) {
      selectedId = entries[0][0];
    }

    grid.innerHTML = "";
    for (const [id, item] of entries) {
      const qty = inventory?.[id] || 0;
      const slot = document.createElement("button");
      slot.type = "button";
      slot.className = "bag-slot";
      slot.dataset.itemId = id;
      slot.setAttribute("role", "option");
      slot.setAttribute("aria-selected", String(id === selectedId));
      slot.setAttribute("aria-label", `${item.name} (${qty})`);
      if (id === selectedId) slot.classList.add("is-selected");

      const img = document.createElement("img");
      img.src = item.image || "";
      img.alt = "";
      img.loading = "lazy";

      const badge = document.createElement("span");
      badge.className = "bag-slot-qty";
      badge.textContent = `x${qty}`;

      slot.append(img, badge);
      slot.addEventListener("click", () => {
        selectedId = id;
        for (const node of grid.querySelectorAll(".bag-slot[data-item-id]")) {
          const isMatch = node.dataset.itemId === selectedId;
          node.classList.toggle("is-selected", isMatch);
          node.setAttribute("aria-selected", String(isMatch));
        }
        renderDetail();
      });
      grid.appendChild(slot);
    }

    const emptyCount = Math.max(0, TOTAL_DISPLAY_SLOTS - entries.length);
    for (let i = 0; i < emptyCount; i += 1) {
      const empty = document.createElement("div");
      empty.className = "bag-slot is-empty";
      empty.setAttribute("aria-hidden", "true");
      grid.appendChild(empty);
    }

    capacityText.textContent = `Sức chứa: ${totalBagItems || 0} / 100`;
    renderDetail();
  };

  for (const btn of filterButtons) {
    btn.addEventListener("click", () => {
      activeFilter = btn.dataset.filter || "all";
      for (const option of filterButtons) {
        option.setAttribute("aria-pressed", String(option === btn));
      }
      renderGrid();
    });
  }

  detailUseBtn.addEventListener("click", async () => {
    const qty = state.getSnapshot().inventory?.[selectedId] || 0;
    if (qty <= 0) {
      onOpenShop?.();
      return;
    }
    detailUseBtn.disabled = true;
    try {
      await onUseItem?.(selectedId);
    } finally {
      detailUseBtn.disabled = false;
    }
  });

  detailShopLink.addEventListener("click", () => onOpenShop?.());
  footerShopBtn.addEventListener("click", () => onOpenShop?.());

  const handleDecor = async (promise) => {
    const res = await promise;
    if (!res?.ok) {
      onDecorError?.(res?.message || "Không thể áp dụng trang trí.");
      return;
    }
    onDecorSuccess?.(res);
  };

  const updateBagLandscapes = createChoices("bag-landscapes", LANDSCAPES, (id) => {
    handleDecor(state.selectLandscape(id));
  }, { onlyUnlocked: true });
  const updateBagObjects = createChoices("bag-objects", DECOR_OBJECTS, (id) => {
    handleDecor(state.selectDecorObject(id));
  }, { onlyUnlocked: true, toggleOffLabel: "Gỡ xuống" });
  const updateBagSkins = createSkinChoices("bag-skins", (skinId) => {
    handleDecor(state.selectSkin(skinId));
  }, { onlyUnlocked: true });

  return () => {
    const { petType, landscape, equippedSkin, decorObjects, unlockedLandscapes, unlockedDecors, unlockedSkins, role } = state.getSnapshot();
    const isAdmin = role === "admin";

    renderGrid();
    updateBagLandscapes([landscape], unlockedLandscapes, "Đang dùng", isAdmin);
    updateBagObjects(decorObjects, unlockedDecors, "Đã đặt · Bấm để gỡ", isAdmin);
    updateBagSkins(petType, equippedSkin, unlockedSkins || [], isAdmin);
  };
}

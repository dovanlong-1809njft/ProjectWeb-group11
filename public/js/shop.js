import { DECOR_OBJECTS, LANDSCAPES } from "./decorCatalog.js";

function connectCategories(id) {
  const buttons = document.getElementById(id).querySelectorAll("button");
  for (const button of buttons) {
    button.addEventListener("click", () => {
      for (const option of buttons) {
        const selected = option === button;
        option.setAttribute("aria-pressed", String(selected));
        document.getElementById(option.getAttribute("aria-controls")).hidden = !selected;
      }
    });
  }
}

function createChoices(containerId, catalog, onSelect) {
  const container = document.getElementById(containerId);
  const items = new Map();

  for (const [id, entry] of Object.entries(catalog)) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "shop-choice";
    button.dataset.choice = id;
    button.setAttribute("aria-pressed", "false");

    const thumbnail = document.createElement("img");
    thumbnail.className = "shop-choice-image";
    thumbnail.alt = "";
    thumbnail.loading = "lazy";
    thumbnail.src = entry.image;

    const caption = document.createElement("span");
    caption.className = "shop-choice-caption";
    caption.textContent = entry.name;

    const status = document.createElement("small");
    status.className = "shop-choice-status";
    caption.appendChild(status);

    button.append(thumbnail, caption);
    button.addEventListener("click", () => onSelect(id));
    container.appendChild(button);
    items.set(id, { button, status, cost: entry.cost || 0 });
  }

  return (selectedIds, unlockedIds, selectedLabel, isAdmin) => {
    for (const [id, { button, status, cost }] of items) {
      const isSelected = selectedIds.includes(id);
      const isUnlocked = isAdmin || cost === 0 || unlockedIds.includes(id);

      button.setAttribute("aria-pressed", String(isSelected));
      button.classList.toggle("is-locked", !isUnlocked);

      if (isSelected) {
        status.textContent = selectedLabel;
      } else if (isUnlocked) {
        status.textContent = isAdmin && cost > 0 ? "Mở khóa (Admin)" : "Đã mở khóa";
      } else {
        status.textContent = `🔒 Mở khóa: ${cost} Xu`;
      }
    }
  };
}

export function setupShopDecor(state, { onSuccess, onError } = {}) {
  connectCategories("shop-categories");
  connectCategories("shop-decor-categories");

  const handleAction = async (promise) => {
    const res = await promise;
    if (!res?.ok) {
      onError?.(res?.message || "Không thể cập nhật trang trí.");
      return;
    }
    onSuccess?.(res);
  };

  const updateLandscapes = createChoices("shop-landscapes", LANDSCAPES, (id) => {
    handleAction(state.selectLandscape(id));
  });
  const updateObjects = createChoices("shop-objects", DECOR_OBJECTS, (id) => {
    handleAction(state.selectDecorObject(id));
  });

  return () => {
    const { landscape, decorObjects, unlockedLandscapes, unlockedDecors, role } = state.getSnapshot();
    const isAdmin = role === "admin";
    updateLandscapes([landscape], unlockedLandscapes, "Đang dùng", isAdmin);
    updateObjects(decorObjects, unlockedDecors, "Đã đặt · Bấm để gỡ", isAdmin);
  };
}

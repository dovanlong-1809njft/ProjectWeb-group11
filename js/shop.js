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

function createChoices(containerId, catalog, selectedText, apply) {
  const container = document.getElementById(containerId);
  const buttons = new Map();

  for (const [id, { name, image }] of Object.entries(catalog)) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "shop-choice";
    button.dataset.choice = id;
    button.setAttribute("aria-pressed", "false");

    const thumbnail = document.createElement("img");
    thumbnail.className = "shop-choice-image";
    thumbnail.alt = "";
    thumbnail.loading = "lazy";
    thumbnail.src = image;

    const caption = document.createElement("span");
    caption.className = "shop-choice-caption";
    caption.textContent = name;

    const status = document.createElement("small");
    status.className = "shop-choice-status";
    status.textContent = selectedText;
    caption.appendChild(status);

    button.append(thumbnail, caption);
    button.addEventListener("click", () => apply(id));
    container.appendChild(button);
    buttons.set(id, button);
  }

  return (selectedIds) => {
    for (const [id, button] of buttons) {
      button.setAttribute("aria-pressed", String(selectedIds.includes(id)));
    }
  };
}

export function setupShopDecor(state, onChange) {
  connectCategories("shop-categories");
  connectCategories("shop-decor-categories");

  const updateLandscapes = createChoices("shop-landscapes", LANDSCAPES, "Đang dùng", (id) => {
    if (state.setLandscape(id)) onChange();
  });
  const updateObjects = createChoices("shop-objects", DECOR_OBJECTS, "Đã đặt · Bấm để gỡ", (id) => {
    if (state.toggleDecorObject(id)) onChange();
  });

  return () => {
    const { landscape, decorObjects } = state.getSnapshot();
    updateLandscapes([landscape]);
    updateObjects(decorObjects);
  };
}

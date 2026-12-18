const ZOOM_LEVELS = [50, 75, 100];
const DEFAULT_ZOOM = 100;
const STORAGE_ZOOM_KEY = "pet_game_zoom_level";

export class ZoomController {
  constructor({ onChange } = {}) {
    this.onChange = onChange || (() => {});
    this.level = this.#loadSavedLevel();
    this.lastWheelTime = 0;
    this.toastTimer = null;
    this.toastEl = this.#createToast();

    this.#bindEvents();
    this.apply(this.level, false);
  }

  #loadSavedLevel() {
    const raw = Number(localStorage.getItem(STORAGE_ZOOM_KEY));
    return ZOOM_LEVELS.includes(raw) ? raw : DEFAULT_ZOOM;
  }

  #createToast() {
    const el = document.createElement("div");
    el.className = "zoom-toast";
    el.setAttribute("aria-live", "polite");
    Object.assign(el.style, {
      position: "fixed",
      right: "18px",
      bottom: "18px",
      zIndex: "9999",
      padding: "7px 13px",
      borderRadius: "6px",
      background: "rgba(30, 34, 42, 0.86)",
      color: "#ffffff",
      fontSize: "13px",
      fontWeight: "700",
      pointerEvents: "none",
      opacity: "0",
      transition: "opacity 0.2s ease",
      boxShadow: "0 4px 12px rgba(0, 0, 0, 0.25)",
    });
    document.body.appendChild(el);
    return el;
  }

  #showToast(text) {
    this.toastEl.textContent = text;
    this.toastEl.style.opacity = "1";
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.toastEl.style.opacity = "0";
    }, 1250);
  }

  step(direction) {
    const idx = ZOOM_LEVELS.indexOf(this.level);
    const nextIdx = Math.max(0, Math.min(ZOOM_LEVELS.length - 1, idx + direction));
    const nextLevel = ZOOM_LEVELS[nextIdx];
    const hitLimit = nextLevel === this.level;
    this.apply(nextLevel, true, hitLimit);
  }

  reset() {
    this.apply(DEFAULT_ZOOM, true, false);
  }

  apply(level, showFeedback = true, hitLimit = false) {
    this.level = ZOOM_LEVELS.includes(level) ? level : DEFAULT_ZOOM;
    localStorage.setItem(STORAGE_ZOOM_KEY, String(this.level));
    document.documentElement.setAttribute("data-zoom", String(this.level));

    this.onChange(this.level);
    window.dispatchEvent(new Event("resize"));

    if (showFeedback) {
      const suffix = hitLimit ? " (đã tới giới hạn)" : "";
      this.#showToast(`Thu phóng: ${this.level}%${suffix}`);
    }
  }

  #bindEvents() {
    window.addEventListener(
      "wheel",
      (e) => {
        if (!(e.ctrlKey || e.metaKey)) return;
        e.preventDefault();

        const now = Date.now();
        if (now - this.lastWheelTime < 170) return;
        this.lastWheelTime = now;

        if (e.deltaY < 0) this.step(1);
        else if (e.deltaY > 0) this.step(-1);
      },
      { passive: false }
    );

    window.addEventListener("keydown", (e) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      if (e.key === "+" || e.key === "=") {
        e.preventDefault();
        this.step(1);
      } else if (e.key === "-" || e.key === "_") {
        e.preventDefault();
        this.step(-1);
      } else if (e.key === "0") {
        e.preventDefault();
        this.reset();
      }
    });

    ["gesturestart", "gesturechange", "gestureend"].forEach((evt) => {
      window.addEventListener(evt, (e) => e.preventDefault(), { passive: false });
    });
  }
}

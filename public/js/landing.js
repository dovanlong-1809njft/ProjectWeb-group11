import {
  loadAuthSession,
  loginAccount,
  logoutAccount,
  registerAccount,
  syncAuthSession,
} from "./authStorage.js?v=5";
import { savePlayerProfile } from "./playerStorage.js?v=6";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const AUTO_SLIDE_MS = 5500;

/* =========================================================
   DỮ LIỆU TRÌNH DIỄN (THUẦN GIỚI THIỆU)
========================================================= */
const COMPANION_SLIDES = [
  {
    name: "Bò Sữa",
    tag: "Thú cưng khởi đầu",
    image: "assets/pets/cow-avatar.png",
    desc: "Hiền lành, thân thiện và luôn yêu thích những buổi sớm trong lành trên đồng cỏ xanh mướt.",
  },
  {
    name: "Cún Corgi",
    tag: "Thú cưng khởi đầu",
    image: "assets/pets/corgi-avatar.png",
    desc: "Năng động, gần gũi và lúc nào cũng sẵn sàng chạy nhảy cùng bạn qua mọi thử thách vui nhộn.",
  },
  {
    name: "Mèo Mướp",
    tag: "Thú cưng khởi đầu",
    image: "assets/pets/cat-avatar.png",
    desc: "Lanh lợi, thích dạo quanh khu vườn ngập nắng và cuộn tròn nghỉ ngơi khi màn đêm buông xuống.",
  },
];

const MINIGAME_DATA = {
  runner: {
    title: "Nông Trại Vượt Rào",
    tag: "Vượt chướng ngại vật",
    art: "assets/minigames/runner.jpg",
    bg: "assets/minigames/runner-sky.jpg",
    desc: "Cùng chú thú cưng băng qua những con đường nông trại rực nắng, khéo léo vượt qua từng kiện rơm vàng và lập nên kỷ lục mới trên bảng xếp hạng.",
  },
  flappy: {
    title: "Thú Cưng Tập Bay",
    tag: "Phiêu lưu trên không",
    art: "assets/minigames/flappy.jpg",
    bg: "assets/background/day.jpg",
    desc: "Khoác lên đôi cánh máy bay nhỏ xinh và giữ nhịp bay thật khéo léo giữa bầu trời nông trại rộng mở đầy nắng gió.",
  },
  catcher: {
    title: "Hứng Cỏ Vàng",
    tag: "Mùa thu hoạch rộn ràng",
    art: "assets/minigames/catcher.jpg",
    bg: "assets/minigames/catcher-bg.jpg",
    desc: "Đồng hành cùng thú cưng đội chiếc giỏ mây nhỏ, nhanh tay gom trọn mùa lúa vàng rực rỡ và tránh những bất ngờ rơi từ trên cao.",
  },
  memory: {
    title: "Lật Thẻ Nông Trại",
    tag: "Thử tài tinh mắt",
    art: "assets/minigames/memory.jpg",
    bg: "assets/minigames/memory-bg.jpg",
    desc: "Tìm lại những cặp đôi đáng yêu của khu nông trại trong không gian nhẹ nhàng, thư giãn và ghi dấu thành tích nhanh nhất của bạn.",
  },
};

/* =========================================================
   DOM ELEMENTS
========================================================= */
const modalEl = document.getElementById("auth-modal");
const authTitle = document.getElementById("auth-modal-title");
const authSubtitle = document.getElementById("auth-modal-subtitle");
const tabLogin = document.getElementById("tab-login");
const tabRegister = document.getElementById("tab-register");
const loginForm = document.getElementById("login-form");
const registerForm = document.getElementById("register-form");

const guestActions = document.getElementById("guest-actions");
const userActions = document.getElementById("user-actions");
const userBadgeName = document.getElementById("session-user-name");
const btnLogoutHome = document.getElementById("btn-logout-home");
const headerPlayLink = document.getElementById("header-play-link");
const heroGuestCta = document.getElementById("hero-guest-cta");
const heroUserCta = document.getElementById("hero-user-cta");
const heroPlayLink = document.getElementById("hero-play-link");
const btnCompanionCta = document.getElementById("btn-companion-cta");
const btnEventsCta = document.getElementById("btn-events-cta");
const mainNav = document.getElementById("main-nav");
const btnMobileNav = document.getElementById("btn-mobile-nav");
const btnLoginSubmit = document.getElementById("btn-login-submit");
const btnRegisterSubmit = document.getElementById("btn-register-submit");

let lastOpener = null;

/* =========================================================
   TIỆN ÍCH FORM & MODAL AUTH
========================================================= */
function setFieldError(inputId, message = "") {
  const errorEl = document.getElementById(`${inputId}-error`);
  if (errorEl) {
    errorEl.textContent = message;
    return true;
  }
  return false;
}

function showFormError(prefix, field, message) {
  if (field && setFieldError(`${prefix}-${field}`, message)) return;
  const statusId = prefix === "login" ? "login-status" : "register-status";
  const statusEl = document.getElementById(statusId);
  if (statusEl) statusEl.textContent = message;
}

function setSubmittingState(button, isSubmitting, defaultText, loadingText) {
  if (!button) return;
  button.disabled = isSubmitting;
  button.textContent = isSubmitting ? loadingText : defaultText;
}

function clearAllErrors() {
  document.querySelectorAll(".field-error").forEach((el) => {
    el.textContent = "";
  });
  document.getElementById("login-status").textContent = "";
  document.getElementById("register-status").textContent = "";
}

function switchAuthTab(mode) {
  const isLogin = mode === "login";
  tabLogin.classList.toggle("is-active", isLogin);
  tabRegister.classList.toggle("is-active", !isLogin);
  tabLogin.setAttribute("aria-selected", String(isLogin));
  tabRegister.setAttribute("aria-selected", String(!isLogin));

  if (authTitle) {
    authTitle.textContent = isLogin ? "Chào mừng trở lại" : "Tạo tài khoản mới";
  }
  if (authSubtitle) {
    authSubtitle.textContent = isLogin
      ? "Đăng nhập để tiếp tục chăm sóc thú cưng của bạn."
      : "Tạo tài khoản nhanh để bắt đầu hành trình nuôi thú 3D.";
  }

  loginForm.classList.toggle("hidden", !isLogin);
  registerForm.classList.toggle("hidden", isLogin);
  clearAllErrors();

  const firstInput = (isLogin ? loginForm : registerForm).querySelector("input");
  firstInput?.focus();
}

function openAuthModal(mode = "login", opener = document.activeElement) {
  lastOpener = opener;
  modalEl.classList.remove("hidden");
  switchAuthTab(mode);
}

function closeAuthModal() {
  modalEl.classList.add("hidden");
  clearAllErrors();
  lastOpener?.focus?.();
  lastOpener = null;
}

function syncHeaderSession() {
  const session = loadAuthSession();
  if (session) {
    const playTarget = session.petType ? "game.html" : "select-pet.html";
    guestActions.classList.add("hidden");
    userActions.classList.remove("hidden");
    heroGuestCta?.classList.add("hidden");
    heroUserCta?.classList.remove("hidden");
    userBadgeName.textContent = session.displayName;
    if (headerPlayLink) headerPlayLink.href = playTarget;
    if (heroPlayLink) heroPlayLink.href = playTarget;
    if (btnCompanionCta) {
      btnCompanionCta.textContent = "Vào nông trại ngay";
      btnCompanionCta.dataset.loggedTarget = playTarget;
    }
    if (btnEventsCta) {
      btnEventsCta.textContent = "Vào nông trại ngay";
      btnEventsCta.dataset.loggedTarget = playTarget;
    }
  } else {
    guestActions.classList.remove("hidden");
    userActions.classList.add("hidden");
    heroGuestCta?.classList.remove("hidden");
    heroUserCta?.classList.add("hidden");
    if (btnCompanionCta) {
      btnCompanionCta.textContent = "Đồng hành ngay";
      delete btnCompanionCta.dataset.loggedTarget;
    }
    if (btnEventsCta) {
      btnEventsCta.textContent = "Tham gia ngay hôm nay";
      delete btnEventsCta.dataset.loggedTarget;
    }
  }
}

/* =========================================================
   SLIDER 3 THÚ CƯNG TỰ ĐỘNG TRƯỢT TRÁI/PHẢI
========================================================= */
const carouselWrap = document.getElementById("companion-carousel");
const carouselCard = document.getElementById("companion-slide");
const companionImage = document.getElementById("companion-image");
const companionTag = document.getElementById("companion-tag");
const companionName = document.getElementById("companion-name");
const companionDesc = document.getElementById("companion-desc");
const carouselDots = document.getElementById("carousel-dots");
const carouselCounter = document.getElementById("carousel-counter");
const btnPrevCompanion = document.getElementById("btn-prev-companion");
const btnNextCompanion = document.getElementById("btn-next-companion");

let activeSlideIdx = 0;
let autoSlideTimer = null;
let slideAnimTimeout = null;

function applySlideContent(slide) {
  if (!slide) return;
  if (companionImage) {
    companionImage.src = slide.image;
    companionImage.alt = slide.name;
  }
  if (companionTag) {
    companionTag.textContent = slide.tag;
  }
  if (companionName) companionName.textContent = slide.name;
  if (companionDesc) companionDesc.textContent = slide.desc;
}

function updateCarouselIndicators() {
  const total = COMPANION_SLIDES.length;
  if (carouselCounter) {
    carouselCounter.textContent = `${String(activeSlideIdx + 1).padStart(2, "0")} / ${String(total).padStart(2, "0")}`;
  }
  carouselDots?.querySelectorAll(".carousel-dot").forEach((dot, idx) => {
    const active = idx === activeSlideIdx;
    dot.classList.toggle("is-active", active);
    dot.setAttribute("aria-selected", String(active));
  });
}

function goToSlide(nextIndex, direction = 1, animate = true) {
  const total = COMPANION_SLIDES.length;
  const normalized = ((nextIndex % total) + total) % total;
  const slide = COMPANION_SLIDES[normalized];
  activeSlideIdx = normalized;
  updateCarouselIndicators();

  if (!animate || !carouselCard) {
    applySlideContent(slide);
    return;
  }

  if (slideAnimTimeout) clearTimeout(slideAnimTimeout);
  const outClass = direction >= 0 ? "is-slide-out-left" : "is-slide-out-right";
  const inClass = direction >= 0 ? "is-slide-out-right" : "is-slide-out-left";

  carouselCard.classList.remove("is-slide-out-left", "is-slide-out-right");
  carouselCard.classList.add(outClass);

  slideAnimTimeout = window.setTimeout(() => {
    applySlideContent(slide);
    carouselCard.style.transition = "none";
    carouselCard.classList.remove(outClass);
    carouselCard.classList.add(inClass);
    void carouselCard.offsetWidth;
    carouselCard.style.transition = "";
    carouselCard.classList.remove(inClass);
  }, 210);
}

function stopAutoSlide() {
  if (autoSlideTimer) {
    clearInterval(autoSlideTimer);
    autoSlideTimer = null;
  }
}

function startAutoSlide() {
  stopAutoSlide();
  autoSlideTimer = window.setInterval(() => {
    goToSlide(activeSlideIdx + 1, 1, true);
  }, AUTO_SLIDE_MS);
}

function initCompanionCarousel() {
  if (carouselDots) {
    carouselDots.innerHTML = "";
    COMPANION_SLIDES.forEach((slide, idx) => {
      const dot = document.createElement("button");
      dot.type = "button";
      dot.className = "carousel-dot";
      dot.setAttribute("role", "tab");
      dot.setAttribute("aria-label", slide.name);
      dot.addEventListener("click", () => {
        if (idx === activeSlideIdx) return;
        const dir = idx > activeSlideIdx ? 1 : -1;
        goToSlide(idx, dir, true);
        startAutoSlide();
      });
      carouselDots.appendChild(dot);
    });
  }

  btnPrevCompanion?.addEventListener("click", () => {
    goToSlide(activeSlideIdx - 1, -1, true);
    startAutoSlide();
  });

  btnNextCompanion?.addEventListener("click", () => {
    goToSlide(activeSlideIdx + 1, 1, true);
    startAutoSlide();
  });

  carouselWrap?.addEventListener("mouseenter", stopAutoSlide);
  carouselWrap?.addEventListener("mouseleave", startAutoSlide);

  goToSlide(0, 1, false);
  startAutoSlide();
}

/* =========================================================
   TƯƠNG TÁC: 4 MINI-GAME
========================================================= */
const minigameArt = document.getElementById("minigame-art");
const minigameBg = document.getElementById("minigame-bg");
const minigameModeTag = document.getElementById("minigame-mode-tag");
const minigameTitle = document.getElementById("minigame-title");
const minigameDesc = document.getElementById("minigame-desc");

function selectMinigame(code) {
  const game = MINIGAME_DATA[code];
  if (!game) return;

  document.querySelectorAll(".minigame-item").forEach((btn) => {
    const active = btn.dataset.game === code;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-selected", String(active));
  });

  if (minigameArt) {
    minigameArt.src = game.art;
    minigameArt.alt = game.title;
  }
  if (minigameBg) {
    minigameBg.style.backgroundImage = `url("${game.bg}")`;
  }
  if (minigameModeTag) minigameModeTag.textContent = game.tag;
  if (minigameTitle) minigameTitle.textContent = game.title;
  if (minigameDesc) minigameDesc.textContent = game.desc;
}

document.querySelectorAll(".minigame-item").forEach((btn) => {
  btn.addEventListener("click", () => selectMinigame(btn.dataset.game));
});

/* =========================================================
   TƯƠNG TÁC: NHỊP SỐNG NGÀY – HOÀNG HÔN – ĐÊM
========================================================= */
const rhythmPanels = document.querySelectorAll(".rhythm-panel");

function selectRhythmPeriod(targetPanel) {
  rhythmPanels.forEach((panel) => {
    const active = panel === targetPanel;
    panel.classList.toggle("is-active", active);
    panel.setAttribute("aria-selected", String(active));
  });
}

rhythmPanels.forEach((panel) => {
  panel.addEventListener("click", () => selectRhythmPeriod(panel));
});

/* =========================================================
   MENU MOBILE, HIỆN/ẨN MẬT KHẨU & SỰ KIỆN MODAL
========================================================= */
btnMobileNav?.addEventListener("click", () => {
  const isOpen = mainNav?.classList.toggle("is-open");
  btnMobileNav.setAttribute("aria-expanded", String(Boolean(isOpen)));
});

mainNav?.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => {
    mainNav.classList.remove("is-open");
    btnMobileNav?.setAttribute("aria-expanded", "false");
  });
});

document.querySelectorAll("[data-toggle-password]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const input = document.getElementById(btn.dataset.togglePassword);
    if (!input) return;
    const isPassword = input.type === "password";
    input.type = isPassword ? "text" : "password";
    btn.textContent = isPassword ? "Ẩn" : "Hiện";
    btn.setAttribute("aria-label", isPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu");
  });
});

document.querySelectorAll("[data-open-auth]").forEach((btn) => {
  btn.addEventListener("click", (e) => {
    const loggedTarget = btn.dataset.loggedTarget;
    if (loggedTarget) {
      window.location.href = loggedTarget;
      return;
    }
    openAuthModal(btn.dataset.openAuth, e.currentTarget);
  });
});

document.querySelectorAll("[data-switch-auth]").forEach((btn) => {
  btn.addEventListener("click", () => {
    switchAuthTab(btn.dataset.switchAuth);
  });
});

tabLogin.addEventListener("click", () => switchAuthTab("login"));
tabRegister.addEventListener("click", () => switchAuthTab("register"));
document.getElementById("btn-close-auth").addEventListener("click", closeAuthModal);

modalEl.addEventListener("click", (e) => {
  if (e.target === modalEl) closeAuthModal();
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !modalEl.classList.contains("hidden")) {
    closeAuthModal();
  }
});

/* =========================================================
   SUBMIT ĐĂNG NHẬP & ĐĂNG KÝ (NỐI TRỰC TIẾP API LARAVEL)
========================================================= */
loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  clearAllErrors();

  const email = document.getElementById("login-email").value.trim();
  const password = document.getElementById("login-password").value;

  let valid = true;
  if (!EMAIL_REGEX.test(email)) {
    setFieldError("login-email", "Vui lòng nhập email hợp lệ.");
    valid = false;
  }
  if (password.length < 6) {
    setFieldError("login-password", "Mật khẩu phải có ít nhất 6 ký tự.");
    valid = false;
  }
  if (!valid) return;

  setSubmittingState(btnLoginSubmit, true, "Đăng nhập", "Đang đăng nhập...");
  try {
    const result = await loginAccount({ email, password });
    if (!result.ok) {
      showFormError("login", result.field, result.message || "Đăng nhập thất bại.");
      return;
    }

    if (result.account.petType) {
      savePlayerProfile(result.account.displayName, result.account.petType, result.account.id ?? null);
      window.location.href = "game.html";
    } else {
      localStorage.removeItem("pet_game_profile");
      window.location.href = "select-pet.html";
    }
  } catch {
    showFormError("login", "status", "Không thể kết nối máy chủ. Vui lòng thử lại.");
  } finally {
    setSubmittingState(btnLoginSubmit, false, "Đăng nhập", "Đang đăng nhập...");
  }
});

registerForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  clearAllErrors();

  const displayName = document.getElementById("reg-name").value.trim().normalize();
  const email = document.getElementById("reg-email").value.trim();
  const password = document.getElementById("reg-password").value;
  const confirm = document.getElementById("reg-confirm").value;

  let valid = true;
  if (displayName.length < 2 || displayName.length > 20) {
    setFieldError("reg-name", "Tên hiển thị phải từ 2 đến 20 ký tự.");
    valid = false;
  }
  if (!EMAIL_REGEX.test(email)) {
    setFieldError("reg-email", "Vui lòng nhập địa chỉ email hợp lệ.");
    valid = false;
  }
  if (password.length < 6) {
    setFieldError("reg-password", "Mật khẩu phải có ít nhất 6 ký tự.");
    valid = false;
  }
  if (confirm !== password) {
    setFieldError("reg-confirm", "Mật khẩu xác nhận không khớp.");
    valid = false;
  }
  if (!valid) return;

  setSubmittingState(btnRegisterSubmit, true, "Tạo tài khoản & Nhận nuôi", "Đang tạo tài khoản...");
  try {
    const result = await registerAccount({ displayName, email, password });
    if (!result.ok) {
      showFormError("reg", result.field, result.message || "Đăng ký thất bại.");
      return;
    }

    localStorage.removeItem("pet_game_profile");
    window.location.href = "select-pet.html";
  } catch {
    showFormError("reg", "status", "Không thể kết nối máy chủ. Vui lòng thử lại.");
  } finally {
    setSubmittingState(btnRegisterSubmit, false, "Tạo tài khoản & Nhận nuôi", "Đang tạo tài khoản...");
  }
});

btnLogoutHome?.addEventListener("click", async () => {
  await logoutAccount();
  localStorage.removeItem("pet_game_profile");
  syncHeaderSession();
});

/* =========================================================
   KHỞI TẠO
========================================================= */
initCompanionCarousel();
selectMinigame("runner");
syncHeaderSession();
syncAuthSession().then(() => syncHeaderSession());

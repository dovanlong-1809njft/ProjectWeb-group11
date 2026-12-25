import {
  loadAuthSession,
  loginAccount,
  logoutAccount,
  registerAccount,
  syncAuthSession,
} from "./authStorage.js?v=4";
import { savePlayerProfile } from "./playerStorage.js?v=5";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const modalEl = document.getElementById("auth-modal");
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
const mainNav = document.getElementById("main-nav");
const btnMobileNav = document.getElementById("btn-mobile-nav");
const btnLoginSubmit = document.getElementById("btn-login-submit");
const btnRegisterSubmit = document.getElementById("btn-register-submit");

let lastOpener = null;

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
    guestActions.classList.add("hidden");
    userActions.classList.remove("hidden");
    heroGuestCta?.classList.add("hidden");
    heroUserCta?.classList.remove("hidden");
    userBadgeName.textContent = session.displayName;
    const playTarget = session.petType ? "game.html" : "select-pet.html";
    if (headerPlayLink) headerPlayLink.href = playTarget;
    if (heroPlayLink) heroPlayLink.href = playTarget;
  } else {
    guestActions.classList.remove("hidden");
    userActions.classList.add("hidden");
    heroGuestCta?.classList.remove("hidden");
    heroUserCta?.classList.add("hidden");
  }
}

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
    btn.textContent = isPassword ? "🙈" : "👁";
  });
});

document.querySelectorAll("[data-open-auth]").forEach((btn) => {
  btn.addEventListener("click", (e) => {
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
      savePlayerProfile(result.account.displayName, result.account.petType);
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
    setFieldError("reg-name", "Tên tài khoản phải từ 2 đến 20 ký tự.");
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

syncHeaderSession();
syncAuthSession().then(() => syncHeaderSession());

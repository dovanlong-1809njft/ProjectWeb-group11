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

let lastOpener = null;

function setFieldError(inputId, message = "") {
  const errorEl = document.getElementById(`${inputId}-error`);
  if (errorEl) errorEl.textContent = message;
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
    userBadgeName.textContent = session.displayName;
  } else {
    guestActions.classList.remove("hidden");
    userActions.classList.add("hidden");
  }
}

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

  const result = await loginAccount({ email, password });
  if (!result.ok) {
    setFieldError(`login-${result.field}`, result.message);
    return;
  }

  if (result.account.petType) {
    savePlayerProfile(result.account.displayName, result.account.petType);
    window.location.href = "game.html";
  } else {
    localStorage.removeItem("pet_game_profile");
    window.location.href = "select-pet.html";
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

  const result = await registerAccount({ displayName, email, password });
  if (!result.ok) {
    setFieldError(`reg-${result.field}`, result.message);
    return;
  }

  localStorage.removeItem("pet_game_profile");
  window.location.href = "select-pet.html";
});

btnLogoutHome?.addEventListener("click", async () => {
  await logoutAccount();
  localStorage.removeItem("pet_game_profile");
  syncHeaderSession();
});

syncHeaderSession();
syncAuthSession().then(() => syncHeaderSession());

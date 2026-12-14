const ACCOUNTS_KEY = "pet_game_accounts";
const SESSION_KEY = "pet_game_auth_session";

async function hashPassword(password) {
  const normalized = String(password);
  if (globalThis.crypto?.subtle) {
    const data = new TextEncoder().encode(normalized);
    const digest = await globalThis.crypto.subtle.digest("SHA-256", data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }

  // Fallback hash when crypto.subtle is unavailable on non-secure origins.
  let hash = 2166136261;
  for (let i = 0; i < normalized.length; i += 1) {
    hash ^= normalized.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `fnv1a_${(hash >>> 0).toString(16)}`;
}

function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

function loadAccounts() {
  try {
    const raw = JSON.parse(localStorage.getItem(ACCOUNTS_KEY));
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

function saveAccounts(accounts) {
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
}

export function loadAuthSession() {
  try {
    const session = JSON.parse(localStorage.getItem(SESSION_KEY));
    if (!session?.email || !session?.displayName) return null;
    return session;
  } catch {
    return null;
  }
}

function saveAuthSession(account) {
  localStorage.setItem(
    SESSION_KEY,
    JSON.stringify({
      email: account.email,
      displayName: account.displayName,
      loggedInAt: Date.now(),
    })
  );
}

export function clearAuthSession() {
  localStorage.removeItem(SESSION_KEY);
}

export function getAccountByEmail(email) {
  const target = normalizeEmail(email);
  return loadAccounts().find((acc) => acc.email === target) || null;
}

export async function registerAccount({ displayName, email, password }) {
  const cleanName = String(displayName || "").trim().normalize();
  const cleanEmail = normalizeEmail(email);
  const accounts = loadAccounts();

  if (accounts.some((acc) => acc.email === cleanEmail)) {
    return { ok: false, field: "email", message: "Email này đã được đăng ký." };
  }

  const passwordHash = await hashPassword(password);
  const account = {
    email: cleanEmail,
    displayName: cleanName,
    passwordHash,
    petType: null,
    createdAt: Date.now(),
  };

  accounts.push(account);
  saveAccounts(accounts);
  saveAuthSession(account);

  return { ok: true, account };
}

export async function loginAccount({ email, password }) {
  const cleanEmail = normalizeEmail(email);
  const account = getAccountByEmail(cleanEmail);

  if (!account) {
    return { ok: false, field: "email", message: "Không tìm thấy tài khoản với email này." };
  }

  const passwordHash = await hashPassword(password);
  if (account.passwordHash !== passwordHash) {
    return { ok: false, field: "password", message: "Mật khẩu không chính xác." };
  }

  saveAuthSession(account);
  return { ok: true, account };
}

export function updateSessionPet(petType, displayName) {
  const session = loadAuthSession();
  if (!session) return;

  const accounts = loadAccounts();
  const idx = accounts.findIndex((acc) => acc.email === session.email);
  if (idx === -1) return;

  accounts[idx].petType = petType;
  if (displayName) {
    accounts[idx].displayName = displayName;
    saveAuthSession(accounts[idx]);
  }
  saveAccounts(accounts);
}

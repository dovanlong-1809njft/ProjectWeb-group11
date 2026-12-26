import { PET_CATALOG, STORAGE_KEYS } from "./petCatalog.js?v=5";

const PROFILE_VERSION = 2;
const AUTH_SESSION_KEY = "pet_game_auth_session";

function getActiveAuthUserId() {
  try {
    const session = JSON.parse(localStorage.getItem(AUTH_SESSION_KEY));
    return Number.isSafeInteger(session?.id) ? session.id : null;
  } catch {
    return null;
  }
}

// Tách cache localStorage theo userId để 2 tài khoản trùng tên hiển thị không bao giờ ghi đè nhau
function progressKey({ userId, username, petType }) {
  const ownerKey = Number.isSafeInteger(userId) ? `uid:${userId}` : username;
  return STORAGE_KEYS.PROGRESS_PREFIX + JSON.stringify([ownerKey, petType]);
}

export function loadPlayerProfile() {
  try {
    const profile = JSON.parse(localStorage.getItem(STORAGE_KEYS.PROFILE));
    const username = typeof profile?.username === "string" ? profile.username.trim().normalize() : "";
    if (username.length < 2 || username.length > 20 || !PET_CATALOG[profile?.petType]?.available) return null;
    const userId = Number.isSafeInteger(profile?.userId) ? profile.userId : getActiveAuthUserId();
    return { ...profile, username, userId };
  } catch {
    return null;
  }
}

export function savePlayerProfile(username, petType, userId = null) {
  const previous = loadPlayerProfile();
  const resolvedUserId = Number.isSafeInteger(userId) ? userId : getActiveAuthUserId();
  const samePlayer =
    previous?.userId === resolvedUserId &&
    previous?.username === username &&
    previous?.petType === petType;

  localStorage.setItem(STORAGE_KEYS.PROFILE, JSON.stringify({
    userId: resolvedUserId,
    username,
    petType,
    createdAt: samePlayer ? previous.createdAt : Date.now(),
    version: PROFILE_VERSION,
  }));
}

export function loadPlayerProgress(profile) {
  if (!profile) return {};

  try {
    const saved = JSON.parse(localStorage.getItem(progressKey(profile)));
    if (saved && typeof saved === "object" && !Array.isArray(saved)) return saved;
  } catch {
    // Ignore corrupt or inaccessible saved data.
  }

  return {};
}

export function savePlayerProgress(profile, progress) {
  localStorage.setItem(progressKey(profile), JSON.stringify(progress));
}

import { PET_CATALOG, STORAGE_KEYS } from "./petCatalog.js?v=5";

const PROFILE_VERSION = 1;

function progressKey({ username, petType }) {
  return STORAGE_KEYS.PROGRESS_PREFIX + JSON.stringify([username, petType]);
}

export function loadPlayerProfile() {
  try {
    const profile = JSON.parse(localStorage.getItem(STORAGE_KEYS.PROFILE));
    const username = typeof profile?.username === "string" ? profile.username.trim().normalize() : "";
    if (username.length < 2 || username.length > 20 || !PET_CATALOG[profile?.petType]?.available) return null;
    return { ...profile, username };
  } catch {
    return null;
  }
}

export function savePlayerProfile(username, petType) {
  const previous = loadPlayerProfile();
  if (previous) loadPlayerProgress(previous);

  const samePlayer = previous?.username === username && previous?.petType === petType;
  localStorage.setItem(STORAGE_KEYS.PROFILE, JSON.stringify({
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
    if (profile.version === PROFILE_VERSION) return {};

    // The previous build stored only one record. Migrate it for an existing profile.
    const score = Number(localStorage.getItem(STORAGE_KEYS.LEGACY_RUNNER_HIGHSCORE));
    if (Number.isSafeInteger(score) && score > 0) {
      const legacyProgress = { runnerHighScore: score };
      savePlayerProgress(profile, legacyProgress);
      localStorage.removeItem(STORAGE_KEYS.LEGACY_RUNNER_HIGHSCORE);
      return legacyProgress;
    }
  } catch {
    // Ignore corrupt or inaccessible saved data.
  }

  return {};
}

export function savePlayerProgress(profile, progress) {
  localStorage.setItem(progressKey(profile), JSON.stringify(progress));
}

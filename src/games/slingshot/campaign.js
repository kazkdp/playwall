// Pure localStorage campaign progress persistence for Slingshot Smash (5 hand-built forts, then their mirrored II versions: 10 levels, 1-3 stars each).
// Safe in headless Node tests, SSR, or restricted browsers with graceful in-memory fallback.

export const CAMPAIGN_STORAGE_KEY = 'playwall.slingshot.campaign.v2';
export const MAX_CAMPAIGN_LEVELS = 10;
/** forts per round: level n is fort (n - 1) % 5, round floor((n - 1) / 5) + 1 */
export const FORTS_PER_ROUND = 5;

export function createDefaultProgress() {
  return {
    currentLevel: 1,
    highestUnlocked: 1,
    starsByLevel: {},
  };
}

export function getWorldIndexForLevel(levelNum) {
  const n = Math.max(1, Math.min(MAX_CAMPAIGN_LEVELS, Math.floor(Number(levelNum) || 1)));
  return (n - 1) % FORTS_PER_ROUND;
}

export function getLevelInWorld(levelNum) {
  const n = Math.max(1, Math.min(MAX_CAMPAIGN_LEVELS, Math.floor(Number(levelNum) || 1)));
  return Math.floor((n - 1) / FORTS_PER_ROUND) + 1;
}

export function getTotalStars(progress) {
  const map = progress?.starsByLevel;
  if (!map || typeof map !== 'object') return 0;
  let sum = 0;
  for (const val of Object.values(map)) {
    const n = Number(val);
    if (Number.isFinite(n) && n > 0) sum += Math.min(3, Math.floor(n));
  }
  return sum;
}

export function sanitizeProgress(raw) {
  const base = createDefaultProgress();
  if (!raw || typeof raw !== 'object') return base;
  const highest = Math.max(1, Math.min(MAX_CAMPAIGN_LEVELS, Math.floor(Number(raw.highestUnlocked) || 1)));
  const current = Math.max(1, Math.min(MAX_CAMPAIGN_LEVELS, Math.floor(Number(raw.currentLevel) || 1)));
  const starsByLevel = {};
  if (raw.starsByLevel && typeof raw.starsByLevel === 'object') {
    for (const [k, v] of Object.entries(raw.starsByLevel)) {
      const lvl = Math.floor(Number(k));
      const st = Math.floor(Number(v));
      if (lvl >= 1 && lvl <= MAX_CAMPAIGN_LEVELS && st >= 1 && st <= 3) {
        starsByLevel[String(lvl)] = st;
      }
    }
  }
  return {
    currentLevel: current,
    highestUnlocked: highest,
    starsByLevel,
  };
}

export function recordLevelClear(progress, levelNum, stars) {
  const clean = sanitizeProgress(progress);
  const lvl = Math.max(1, Math.min(MAX_CAMPAIGN_LEVELS, Math.floor(Number(levelNum) || 1)));
  const earned = Math.max(1, Math.min(3, Math.floor(Number(stars) || 1)));
  const key = String(lvl);
  const prev = clean.starsByLevel[key] ?? 0;
  const nextStars = { ...clean.starsByLevel, [key]: Math.max(prev, earned) };
  const nextUnlocked = Math.min(MAX_CAMPAIGN_LEVELS, Math.max(clean.highestUnlocked, lvl + 1));
  const nextCurrent = Math.min(MAX_CAMPAIGN_LEVELS, lvl + 1);
  return {
    currentLevel: nextCurrent,
    highestUnlocked: nextUnlocked,
    starsByLevel: nextStars,
  };
}

export function loadCampaignProgress(storage = null) {
  const store = storage ?? (typeof globalThis !== 'undefined' ? globalThis.localStorage : null);
  if (!store || typeof store.getItem !== 'function') return createDefaultProgress();
  try {
    const raw = store.getItem(CAMPAIGN_STORAGE_KEY);
    if (!raw) return createDefaultProgress();
    return sanitizeProgress(JSON.parse(raw));
  } catch {
    return createDefaultProgress();
  }
}

export function saveCampaignProgress(progress, storage = null) {
  const clean = sanitizeProgress(progress);
  const store = storage ?? (typeof globalThis !== 'undefined' ? globalThis.localStorage : null);
  if (!store || typeof store.setItem !== 'function') return clean;
  try {
    store.setItem(CAMPAIGN_STORAGE_KEY, JSON.stringify(clean));
  } catch {
    // Quota or private mode — continue cleanly in memory
  }
  return clean;
}

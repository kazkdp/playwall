const KEY = 'playwall.timber.v1';
export const CHARMS = { combo: 1, meteor: 2, rhythm: 4, vault: 8, oneshot: 16, citadel: 32 };

// Accessing localStorage itself can throw in a private or sandboxed context.
// Coalesce simultaneous feats and keep JSON and storage IO off the XR frame.
export function progress(storage) {
  const data = { mood: null, totalClears: 0, charms: 0 };
  let dirty = false;
  try {
    if (storage === undefined && typeof window !== 'undefined') storage = window.localStorage;
    const old = JSON.parse(storage?.getItem(KEY) ?? 'null');
    if (old) {
      if (Number.isInteger(old.mood) && old.mood >= 0 && old.mood < 4) data.mood = old.mood;
      if (Number.isSafeInteger(old.totalClears) && old.totalClears >= 0) data.totalClears = old.totalClears;
      if (Number.isInteger(old.charms) && old.charms >= 0 && old.charms < 64) data.charms = old.charms;
    }
  } catch { /* Keep session progress even if storage cannot be read. */ }

  function flush() {
    if (!dirty) return;
    dirty = false;
    try { storage.setItem(KEY, JSON.stringify(data)); }
    catch { storage = null; }
  }
  function save() {
    if (!storage || dirty) return;
    dirty = true;
    queueMicrotask(flush);
  }
  return {
    data, flush,
    dial(index) { data.mood = index; save(); },
    clear() { data.totalClears = Math.min(Number.MAX_SAFE_INTEGER, data.totalClears + 1); save(); },
    unlock(bit) {
      if (data.charms & bit) return false;
      data.charms |= bit;
      save();
      return true;
    },
  };
}

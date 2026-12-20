const KEY = 'playwall.timber.v2';
export const MAX_SAVED = 240;

// The level a child has reached and the best stars on every level so far.
// Accessing localStorage itself can throw in a private or sandboxed context,
// so keep session progress even when storage fails. Saves are coalesced and
// kept off the XR frame.
export function progress(storage, key = KEY) {
  const data = { level: 0, best: [] };
  let dirty = false;
  try {
    if (storage === undefined && typeof window !== 'undefined') storage = window.localStorage;
    const old = JSON.parse(storage?.getItem(key) ?? 'null');
    if (old) {
      if (old.album && typeof old.album === 'object') data.album = old.album;
      if (Number.isInteger(old.friends)) data.friends = old.friends;
      if (typeof old.cup === 'object') data.cup = old.cup;
      if (Number.isInteger(old.lessons)) data.lessons = old.lessons & 3;
      if (Array.isArray(old.best)) {
        for (let i = 0; i < Math.min(MAX_SAVED, old.best.length); i++) {
          const s = old.best[i];
          data.best.push(Number.isInteger(s) && s >= 0 && s <= 3 ? s : 0);
        }
      }
      if (Number.isSafeInteger(old.level) && old.level >= 0) data.level = Math.min(old.level, data.album ? MAX_SAVED : data.best.length);
      if (Number.isSafeInteger(old.tourStart) && old.tourStart >= 0 && old.tourStart < data.level) {
        data.tourStart = old.tourStart;
      }
    }
  } catch { /* Keep session progress even if storage cannot be read. */ }

  function flush() {
    if (!dirty) return;
    dirty = false;
    try { storage.setItem(key, JSON.stringify(data)); }
    catch { storage = null; }
  }
  function save() {
    if (!storage || dirty) return;
    dirty = true;
    queueMicrotask(flush);
  }
  let total = data.best.reduce((a, b) => a + b, 0);
  return {
    data, flush, save,
    get total() { return total; },
    // Record a cleared level and move on. Returns the stars kept.
    finish(n, stars, next = n + 1) {
      if (n < MAX_SAVED) {
        while (data.best.length <= n) data.best.push(0);
        if (stars > data.best[n]) { total += stars - data.best[n]; data.best[n] = stars; }
      }
      data.level = next;
      save();
      return n < MAX_SAVED ? data.best[n] : stars;
    },
  };
}

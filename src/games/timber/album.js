import { names } from './crew.js';
import { BITES } from './bites.js';

const valid = n => Number.isSafeInteger(n) && n >= 0 ? n : 0;
export function starsFor(mask) {
  return (mask & 1) + ((mask >> 1) & 1) + ((mask >> 2) & 1);
}

// Keep legacy best stars in their original slots. A mirrored layout
// contributes only improvements to its first slot.
export function album(record, start, stages) {
  const data = record.data;
  const old = data.album;
  // The original eleven-stop tour ended with King of Cake. Keep the
  // current lap, leave its new stops empty and move the boss score with it.
  if (old?.['King of Cake'] && !old['Waffle Wave']) {
    const lap = Math.floor((data.level - start) / 11);
    data.level += lap * 4;
    if (data.best.length > start + 10) data.best.splice(start + 10, 0, 0, 0, 0, 0);
  }
  const pages = {};
  for (let i = 0; i < BITES; i++) {
    const { name } = stages[i].design;
    const saved = old?.[name];
    // Saves predating the album recorded a star count without individual goals.
    const count = data.best[start+i] || 0;
    const mask = saved?.mask ?? ((1 << count) - 1);
    pages[name] = { mask: valid(mask) & 7, best: valid(saved?.best) };
  }
  data.album = pages;
  data.friends = valid(data.friends) & ((1 << names.length) - 1);
  function clear(n, info, swings, trick, advance) {
    const page = pages[info.name];
    page.mask |= 1 | (swings <= info.par ? 2 : 0) | (trick ? 4 : 0);
    if (!page.best || swings < page.best) page.best = swings;
    const previous = data.friends;
    for (const c of info.crew) data.friends |= 1 << c.character;
    record.finish(start + info.index, starsFor(page.mask), advance ? n + 1 : data.level);
    return data.friends & ~previous;
  }
  return { pages, clear, get friends() { return data.friends; },
    get total() { let n = 0; for (const name in pages) n += starsFor(pages[name].mask); return n; },
    get unlocked() { return Math.min(BITES, data.level - start + 1); } };
}

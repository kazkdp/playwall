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
  const pages = {};
  for (let i = 0; i < BITES; i++) {
    const { name } = stages[i].design;
    const saved = old?.[name];
    pages[name] = { mask: valid(saved?.mask) & 7, best: valid(saved?.best) };
  }
  data.album = pages;
  data.friends = valid(data.friends) & 63;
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
    get complete() { return data.level - start >= BITES; },
    get unlocked() { return Math.min(BITES, data.level - start + 1); } };
}

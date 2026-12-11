// Picks a seed for every Slingshot Smash level (run by hand: node tests/slingshot-seeds.mjs [--write]).
// A seed is kept when the generated fort is valid, stands still for 3 s once woken, can be won with
// 3 seed-ball shots by the greedy shooter in slingshot-sim.mjs, and (after the first levels) is not won by one shot.
// --write stores the seeds in src/games/slingshot/levels.js.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CURRICULUM } from '../src/games/slingshot/levels.js';
import { generateFort } from '../src/games/slingshot/fort-gen.js';
import { standCheck, winCheck } from './slingshot-sim.mjs';

const LEVELS_FILE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src/games/slingshot/levels.js');
const only = process.argv.find(a => /^--level=/.test(a))?.split('=')[1];

export async function pickSeed(recipe, index, from = 1, tries = 400) {
  for (let seed = from; seed < from + tries; seed++) {
    const pieces = generateFort(recipe, seed);
    if (!pieces) continue;
    const st = await standCheck(pieces);
    if (!st.stands) continue;
    const win = await winCheck(pieces, 3);
    if (!win.won) continue;
    if (index >= 3 && win.shotsUsed < 2) continue; // after the first levels, one shot shouldn't clear it
    return { seed, win };
  }
  return null;
}

const seeds = [];
for (let i = 0; i < CURRICULUM.length; i++) {
  if (only && Number(only) !== i + 1) { seeds.push(CURRICULUM[i].seed); continue; }
  const t = Date.now();
  const r = await pickSeed(CURRICULUM[i], i);
  console.log(`${i + 1} ${CURRICULUM[i].name}: ${r ? `seed ${r.seed}, won in ${r.win.shotsUsed}` : 'NO SEED'} (${((Date.now() - t) / 1000).toFixed(1)} s)`);
  seeds.push(r ? r.seed : CURRICULUM[i].seed);
}
if (process.argv.includes('--write')) {
  let src = fs.readFileSync(LEVELS_FILE, 'utf8');
  CURRICULUM.forEach((r, i) => {
    const re = new RegExp(`(\\{ name: '${r.name.replace(/'/g, "\\'")}',[^\\n]*?seed: )\\d+`);
    src = src.replace(re, `$1${seeds[i]}`);
  });
  fs.writeFileSync(LEVELS_FILE, src);
  console.log('seeds written');
}

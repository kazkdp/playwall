import { gale } from './wind.js';
import { dragon } from './dragonfly.js';
import { bug } from './beetle.js';
import { croaker } from './frog.js';
import { oaknut } from './acorn.js';

// The looks of everything that can go wrong, built while the game loads.
const looks=[gale,dragon,bug,croaker,oaknut];
export function scares(root,u){
  const all=looks.map(make=>make(root,u));
  return s=>{for(const draw of all)draw(s)};
}

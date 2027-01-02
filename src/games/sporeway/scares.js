import { clearance } from './clearance.js';
import { guests } from './guest-art.js';
import { gale } from './wind.js';
import { dragon } from './dragonfly.js';
import { bug } from './beetle.js';
import { croaker } from './frog.js';
import { oaknut } from './acorn.js';
import { downpour } from './rain.js';
import { stones } from './hail.js';

// The looks of everything that can go wrong, built while the game loads.
const looks=[guests,gale,dragon,bug,croaker,oaknut,downpour,stones];
export function scares(root,u){
  const first=root.children.length,all=looks.map(make=>make(root,u));
  const guard=clearance(root,first);
  return s=>{
    for(const draw of all)draw(s);
    if(s.trouble&&s.trouble.mode!=='wait'&&s.trouble.mode!=='done')guard(s);
  };
}

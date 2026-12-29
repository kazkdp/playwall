// Distance within each sector, best line, reward, optional hazard and its lane.
// With only three lanes, leave two open at every encounter. Space between
// phrases is for racing the pack, rather than another forced lane change.
const SECTORS = [
  [
    [1.8,-1,'item'], [4.1,-1,'strip'], [6.7,1,'strip','ball',0],
    [10.3,0,'item'], [12.9,-1,'ramp','gum',1], [15.4,0,null,'hammer',-1],
    [18.1,1,'strip'], [20.4,0,'item'], [23.9,-1,'strip','barrel',0],
    [26.1,0,null,'cones',1], [28.8,1,'super'], [30.9,1,'strip'],
  ],
  [
    [2.2,1,'item'], [4.6,0,'strip','puncher',1], [6.9,-1,null,'gum',0],
    [9.5,-1,'ramp'], [11.9,1,'item','ball',-1], [14.3,0,'strip'],
    [17.8,-1,'strip','glove',1], [20.4,0,'item'], [22.6,1,'super','gum',0],
    [25.4,0,null,'cones',1], [27.5,-1,'item'], [30,1,'strip','glove',-1],
    [32.4,1,'strip'],
  ],
  [
    [2.3,0,'item'], [4.7,-1,'ramp','cones',0], [7.3,-1,'strip'],
    [9.6,1,'item','hammer',-1], [12.1,0,'strip','barrel',1], [14.3,-1,'strip'],
    [17.6,0,'item'], [19.9,1,null,'glove',0], [22.2,0,'super','cones',-1],
    [24.7,-1,'item'], [27.3,0,'strip','gum',-1], [29.8,1,'item'],
    [32.5,0,'strip','puncher',1], [34.6,-1,'ramp'], [36.7,-1,'strip'],
  ],
];

import { MACHINES, GAGS, STUNTS } from './obstacles.js';
export const GATES = [33,68,107];
import { ITEMS } from './arsenal.js';
export { ITEMS };
export const HAZARDS = ['barrel','cones','glove','gum','hammer','ball','puncher'];

export function course(heat,lap,round=lap) {
  // Preserve reaction time in faster heats by scaling the distance as well.
  const scale = 1.15 + .061*heat;
  const gates = GATES.map(d=>d*scale);
  const rows = [];
  const jumps=['launch','rocket','flip','spring','roll','monster','launch'];
  let rampIndex=0, pickup=0, alt=0;
  // Retain one of each original obstacle plus two barrels. Deal the other
  // eleven from rotating decks, including three optional risk/reward lines.
  const used=new Set();
  for (const [sector,entries] of SECTORS.entries()) {
    const direction = lap%2 ? -1 : 1;
    const start = gates[sector-1] ?? 0;
    for (const [offset,line,reward,hazard,lane] of entries) {
      const pad = direction*line;
      const blocked = hazard ? direction*lane : null;
      let choice=hazard;
      if (hazard && used.has(hazard) && hazard!=='barrel') {
        const deck=alt%3===2 ? STUNTS : alt%3===0 ? MACHINES : GAGS;
        choice=deck[(round*(deck===STUNTS?3:4)+Math.floor(alt/3))%deck.length];
        alt++;
      }
      used.add(hazard);
      const d=start+offset*scale, superRamp=reward==='super';
      rows.push({
        d, pad, hazard:choice, blocked, hit:false, struckAt:0, reverse:(sector+round)%2===1,
        kind:superRamp||reward==='ramp' ? jumps[rampIndex++] : null,
        ring:superRamp ? d+.53*scale : 0, collected:false,
        reward:superRamp ? 'ramp' : reward==='item' ? ITEMS[(pickup++ + round*5)%ITEMS.length] : reward,
        mask:hazard ? 1<<(blocked+1) : 0,
      });
    }
  }
  return {gates,rows};
}

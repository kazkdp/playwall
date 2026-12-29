// Distance within each sector, best line, reward, optional hazard and its lane.
// With only three lanes, leave two open at every encounter. Space between
// phrases is for racing the pack, rather than another forced lane change.
const SECTORS = [
  [
    [1.8,-1,'zap'], [4.1,-1,'strip'], [6.7,1,'strip','ball',0],
    [10.3,0,'guard'], [12.9,-1,'ramp','gum',1], [15.4,0,null,'hammer',-1],
    [18.1,1,'strip'], [20.4,0,'pulse'], [23.9,-1,'strip','barrel',0],
    [26.1,0,null,'cones',1], [28.8,1,'super'], [30.9,1,'strip'],
  ],
  [
    [2.2,1,'guard'], [4.6,0,'strip','puncher',1], [6.9,-1,null,'gum',0],
    [9.5,-1,'ramp'], [11.9,1,'zap','ball',-1], [14.3,0,'strip'],
    [17.8,-1,'strip','glove',1], [20.4,0,'pulse'], [22.6,1,'super','gum',0],
    [25.4,0,null,'cones',1], [27.5,-1,'guard'], [30,1,'strip','glove',-1],
    [32.4,1,'strip'],
  ],
  [
    [2.3,0,'pulse'], [4.7,-1,'ramp','cones',0], [7.3,-1,'strip'],
    [9.6,1,'zap','hammer',-1], [12.1,0,'strip','barrel',1], [14.3,-1,'strip'],
    [17.6,0,'guard'], [19.9,1,null,'glove',0], [22.2,0,'super','cones',-1],
    [24.7,-1,'pulse'], [27.3,0,'strip','gum',-1], [29.8,1,'zap'],
    [32.5,0,'strip','puncher',1], [34.6,-1,'ramp'], [36.7,-1,'strip'],
  ],
];

export const GATES = [33,68,107];
export const ITEMS = ['zap','guard','pulse'];
export const HAZARDS = ['barrel','cones','glove','gum','hammer','ball','puncher'];

export function course(heat,lap) {
  // Preserve reaction time in faster heats by scaling the distance as well.
  const scale = 1 + .055*heat;
  const gates = GATES.map(d=>d*scale);
  const rows = [];
  for (const [sector,entries] of SECTORS.entries()) {
    const direction = lap%2 ? -1 : 1;
    const start = gates[sector-1] ?? 0;
    for (const [offset,line,reward,hazard,lane] of entries) {
      const pad = direction*line;
      const blocked = hazard ? direction*lane : null;
      const item = ITEMS.indexOf(reward);
      const d=start+offset*scale, superRamp=reward==='super';
      rows.push({
        d, pad, hazard, blocked, hit:false, struckAt:0,
        ring:superRamp ? d+.41*scale : 0, collected:false,
        reward:superRamp ? 'ramp' : item<0 ? reward : ITEMS[(item+lap)%ITEMS.length],
        mask:hazard ? 1<<(blocked+1) : 0,
      });
    }
  }
  return {gates,rows};
}

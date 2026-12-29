// Grid order also identifies the driver's colour and racing number.
// Blue hunts launch pads. Yellow covers a chasing car. Green seeks an
// empty passing lane. Violet leans in. Orange leaves the widest margin.
const drivers=[
  null,
  {style:'sprinter', pad:.55, caution:.70, response:6},
  {style:'defender', pad:.35, caution:.54, response:6.6},
  {style:'passer', pad:.41, caution:.86, response:7.4},
  {style:'scrapper', pad:.32, caution:.43, response:6.8},
  {style:'steady', pad:.28, caution:1, response:5.7},
];

export function steerAI(s,c,i,row) {
  const profile=drivers[i];
  const player=s.cars[0], gap=c.d-player.d;
  const approach=row && row.d-c.d<1.18;
  if (c.climb || c.stun || (c.next && c.d-s.rows[c.next-1].d<.18)) return;
  // Commit to an opening on the approach. No last-second blocks at a hazard.
  if (approach && row.d-c.d<.36 && !(row.mask & (1<<(c.aim+1)))) return;
  if (!approach && (Math.abs(gap)>.76 || s.age<c.decision)) return;
  let best=Infinity;
  for (let lane=-1;lane<=1;lane++) {
    if (approach && row.mask & (1<<(lane+1))) continue;
    let cost=Math.abs(c.x-lane)*.35;
    if (approach && row.pad===lane && (row.reward==='ramp'||row.reward==='strip')) {
      cost-=profile.pad+(profile.style==='sprinter' ? .14*s.heat : 0);
    }
    // Cover the line while there is still room to react, then hold it.
    const same=Math.abs(player.x-lane)<.5;
    if (profile.style==='defender' && same && gap>.29 && gap<.7) cost-=.46;
    if (profile.style==='scrapper' && s.age>1 && same && Math.abs(gap)<.23 && !c.cooldown) cost-=.82;
    for (let j=0;j<s.cars.length;j++) {
      if (j===i) continue;
      const other=s.cars[j], ahead=other.d-c.d;
      if (Math.abs(other.x-lane)>.51) continue;
      if (Math.abs(ahead)<.21) cost+=profile.caution;
      else if (profile.style==='passer' && ahead>.2 && ahead<.61) cost+=.61;
    }
    if (cost<best) { best=cost; c.aim=lane; }
  }
  c.decision=s.age+.38;
}

export const response=i=>drivers[i].response;

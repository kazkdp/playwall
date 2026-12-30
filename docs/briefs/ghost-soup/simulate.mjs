// node simulate.mjs [small|medium|big]   Simulated players against soup.js.
import * as S from './soup.js';
export function rng(s){return()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
const players={
  dreamy:{hand:.6,walk:.5,react:1.6,err:.25},
  child:{hand:.9,walk:.7,react:1,err:.2},average:{hand:1.4,walk:1,react:.5,err:.1},
  quick:{hand:2.2,walk:1.5,react:.25,err:.05},still:{hand:1.4,walk:0,react:.5,err:.1},
};
const rooms={small:[2,1.8],medium:[3,2.6],big:[3.6,2.8]};
// plan 'trap' clears soup and goes for ghosts once cornered. 'chase' always aims at a ghost.
export function play(p,[W,D],plan,seed) {
  const r=rng(seed),g=S.newSoup(-W/2,.35,W/2,.35+D);
  g.soup.set(g.floor);S.pools(g);
  const ghosts=[0,1,2].map(i=>S.newSwimmer((i-1)*W*.25,.35+D*(.3+.4*r())));
  const eye={x:0,z:.35+D*.6},spot={x:0,z:1},gulps=[];
  let t=0,aim=null,wait=0,label=0;
  while(t<180 && ghosts.some(w=>w.live)) {
    const dt=1/60;t+=dt;wait-=dt;
    if(wait<=0 || (aim && !('live' in aim) && !S.wet(g,aim.x,aim.z))) {
      wait=p.react*(.6+.8*r());aim=null;
      const open=ghosts.filter(w=>w.live && (plan==='chase' || w.state==='corner' || w.state==='flop'));
      let best=Infinity;
      if(open.length) {
        for(const w of open) {const d=Math.hypot(w.x-spot.x,w.z-spot.z);if(d<best) {best=d;aim=w;}}
      } else for(let k=0;k<g.soup.length;k++) {
        if(g.soup[k]<=S.WET) continue;
        const x=S.cellX(g,k),z=S.cellZ(g,k);
        const d=Math.hypot(x-spot.x,z-spot.z)+.4*r()+.15*Math.hypot(x-eye.x,z-eye.z);
        if(d<best) {best=d;aim={x,z};}
      }
      if(aim) {aim.ox=(r()-.5)*2*p.err;aim.oz=(r()-.5)*2*p.err;}
    }
    if(aim) {
      let dx=aim.x+aim.ox-spot.x,dz=aim.z+aim.oz-spot.z,m=Math.min(1,p.hand*dt/(Math.hypot(dx,dz)||1));
      spot.x+=dx*m;spot.z+=dz*m;
      dx=aim.x-eye.x;dz=aim.z-eye.z;m=Math.hypot(dx,dz);
      if(m>.8) {eye.x+=dx/m*p.walk*dt;eye.z+=dz/m*p.walk*dt;}
      dx=spot.x-eye.x;dz=spot.z-eye.z;m=Math.hypot(dx,dz);
      if(m>S.TUNE.reach) {spot.x=eye.x+dx/m*S.TUNE.reach;spot.z=eye.z+dz/m*S.TUNE.reach;}
    }
    S.slurp(g,spot,dt);
    if((label-=dt)<=0) {label=.1;S.pools(g);}
    for(const w of ghosts) {
      if(!w.live) continue;
      S.leak(g,w,ghosts,dt,t,r);
      if(S.swim(g,w,ghosts,spot,dt,r)) gulps.push(S.gulp(g,w,ghosts).length);
    }
  }
  return {time:t,done:!ghosts.some(w=>w.live),best:Math.max(0,...gulps)};
}
if(import.meta.url===`file://${process.argv[1]}`) for(const room in rooms) {
  if(process.argv[2] && process.argv[2]!==room) continue;
  for(const name in players) for(const plan of ['trap','chase']) {
    const runs=Array.from({length:7},(_,i)=>play(players[name],rooms[room],plan,i*13+5));
    const t=runs.map(x=>x.time).sort((a,b)=>a-b);
    console.log(room.padEnd(7),name.padEnd(8),plan.padEnd(6),`${t[1].toFixed(0)}/${t[3].toFixed(0)}/${t[5].toFixed(0)} s`.padEnd(14),
      `finished ${runs.filter(x=>x.done).length}/7`,` best gulp of 3: ${runs.filter(x=>x.best===3).length}/7`);
  }
}

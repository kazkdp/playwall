import { PAT } from './art.js';

// Icing follows the initial impulse, stretches into cords, then pinches
// apart into beads. Adjacent ellipsoids share the existing droplet draw.
// A chord between successive ballistic samples also works in stereo.
const JETS = 14, LINKS = 8;
export const extraDrops = JETS * (LINKS+1);
export function sauce(drops, floor, half, stains) {
  const jets = Array.from({length:JETS}, () => ({
    age:1, x:0,y:0,z:0,vx:0,vy:0,vz:0, color:0, r:0, span:0,
  }));
  let next = 0;
  function fling(b, color, fizz = false) {
    const n = fizz ? 6 : 2;
    for (let i=0; i<n; i++) {
      const j=jets[next++ % JETS], a=next*2.4+b.id*.78;
      j.age = 0;
      j.x = b.x; j.y = Math.max(floor+.02,b.y); j.z = b.z;
      j.vx = .38*b.vx + Math.sin(a)*(fizz ? .66 : .98);
      j.vy = (fizz ? 2.14 : .84) + .16*(next%5);
      j.vz = .32*b.vz + Math.cos(a)*.79;
      j.color = color;
      j.r = fizz ? .019 : .027+.005*(next%3);
      j.span = fizz ? .124 : .19;
    }
  }
  function update(dt) {
    for (let i=0; i<JETS; i++) {
      const j = jets[i];
      if (j.age >= 1) continue;
      const t = j.age += dt, span = Math.min(t,j.span);
      const x=j.x+j.vx*t, y=j.y+t*(j.vy-4.5*t), z=j.z+j.vz*t;
      if (z > -.025) {
        stains.glassDrop(x,y,j.r,j.color);
        j.age=1;
        continue;
      }
      if (y <= floor) {
        if (Math.abs(x)<half && z<-.55 && z>-2.45) {
          const r = Math.min(.117,half-Math.abs(x),-.55-z,z+2.45,j.r*3.4);
          if (r>.014) stains.splat(x,z,r,j.color);
        }
        j.age=1;
        continue;
      }
      const pinch = Math.min(1,Math.max(0,(t-.12)*3.7));
      drops.put(x,y,z,j.r,j.r,j.r,j.color,0,0,0,null,PAT.drop);
      const h=span/LINKS;
      for (let k=0; k<LINKS; k++) {
        const u=(k+.5)/LINKS, s=t-span*u, vy=j.vy-9*s;
        const thick=j.r*(.96-.66*u)*(1-pinch*(k%2 ? 1 : .19));
        if (thick < .002) continue;
        const length=thick*.76 + h*Math.hypot(j.vx,vy,j.vz)*(1.19-.93*pinch);
        drops.put(j.x+j.vx*s,j.y+s*(j.vy-4.5*s),j.z+j.vz*s,thick,length,thick,j.color,
          Math.atan2(j.vz,vy),0,-Math.atan2(j.vx,Math.hypot(j.vz,vy)),null,PAT.drop);
      }
    }
  }
  return { fling, update, reset() { for (const j of jets) j.age=1; } };
}

import { Matrix4 } from 'three';
import { PAT, tintHex } from './art.js';

// Icing follows the initial impulse, stretches into cords, then pinches
// apart into beads. Adjacent ellipsoids share the existing droplet draw.
// A chord between successive ballistic samples also works in stereo.
const JETS = 14, LINKS = 8;
export const extraDrops = JETS * (LINKS+1);
export function sauce(drops, floor, half, stains) {
  const jets = Array.from({length:JETS}, () => ({
    on:null, age:1, x:0,y:0,z:0,vx:0,vy:0,vz:0, color:0, r:0, span:0,
  }));
  // The bead is round about its long axis. Use the velocity as that
  // axis directly, avoiding two angle conversions per bead per frame.
  const matrix = new Matrix4();
  function bead(x,y,z,width,height,color,vx,vy,vz) {
    const yz=Math.sqrt(vy*vy+vz*vz), speed=Math.sqrt(vx*vx+yz*yz);
    const c=yz ? vy/yz : 1, s=yz ? vz/yz : 0;
    const dx=speed ? vx/speed : 0, dy=speed ? yz/speed : 1;
    matrix.set(
      width*dy,    height*dx,    0,        x,
      -width*dx*c, height*dy*c, -width*s, y,
      -width*dx*s, height*dy*s,  width*c, z,
      0,0,0,1
    );
    drops.putMatrix(matrix,tintHex(drops.color,color),PAT.drop);
  }
  let next = 0;
  function fling(b, color, fizz = false, contact = false) {
    const heading = Math.atan2(b.vz,b.vx);
    const n = fizz ? 6 : 2;
    for (let i=0; i<n; i++) {
      const j=jets[next++ % JETS], a=next*2.4+b.id*.78;
      j.on = null; j.age = 0;
      j.x = b.x; j.y = Math.max(floor+.02,b.y); j.z = b.z;
      j.vx = .38*b.vx + Math.sin(a)*(fizz ? .66 : .98);
      j.vy = (fizz ? 2.14 : .84) + .16*(next%5);
      j.vz = .32*b.vz + Math.cos(a)*.79;
      if (contact) {
        const side = heading + (i ? 1 : -1) * (1 + .16*(b.id%4));
        j.vx = .42*b.vx + 1.1*Math.cos(side);
        j.vz = .42*b.vz + 1.1*Math.sin(side);
        j.vy += .21;
      }
      j.color = color;
      j.r = fizz ? .019 : .027+.005*(next%3);
      j.span = fizz ? .124 : .19;
    }
  }
  // Only the leading bead of a cord can stick. Reuse its own pool slot
  // for a puddle, then let it spill again if another hit takes the shelf.
  function catchDrop(j, blocks, x, y, z, prevY) {
    let shelf = null, height = floor;
    for (let i=0; i<blocks.length; i++) {
      const b = blocks[i], top = b.y+b.hy;
      if (b.gone || b.awake || top<y || top>prevY || top<=height || b.rz) continue;
      const dx=(x-b.x)/b.hx, dz=(z-b.z)/b.hz;
      if (dx*dx+dz*dz>.85 || b.kind!=='slab') continue;
      shelf=b; height=top;
    }
    if (!shelf) return;
    j.x=x; j.y=height+.002; j.z=z;
    j.on=shelf; j.age=0;
  }
  function update(dt, blocks) {
    for (let i=0; i<JETS; i++) {
      const j = jets[i];
      if (j.age >= 1) continue;
      if (j.on) {
        const b=j.on;
        if (!b.awake && !b.gone) {
          const age=j.age+=dt;
          const r=j.r*(1+2.3*(1-Math.exp(-23*age)))*Math.min(1,4*(1-age));
          if (r>0) drops.put(j.x,j.y,j.z,r,.22*r,.87*r,j.color,0,i,0,null,PAT.drop);
          continue;
        }
        j.on=null; j.age=0;
        j.vx=.4*b.vx; j.vy=.43; j.vz=.4*b.vz;
        j.span=.072;
      }
      const t = j.age += dt, span = Math.min(t,j.span);
      const x=j.x+j.vx*t, y=j.y+t*(j.vy-4.5*t), z=j.z+j.vz*t;
      if (z > -.025) {
        stains.glassDrop(x,y,j.r,j.color);
        j.age=1;
        continue;
      }
      if (t>j.vy/9 && z<-.55 && z>-2.45 && Math.abs(x)<half) {
        catchDrop(j,blocks,x,y,z,j.y+(t-dt)*(j.vy-4.5*(t-dt)));
        if (j.on) continue;
      }
      if (y <= floor) {
        if (Math.abs(x)<half && z<-.55 && z>-2.45) {
          const r = Math.min(.117,half-Math.abs(x),-.55-z,z+2.45,j.r*3.4);
          if (r>.014) stains.splat(x,z,r,j.color,j.vx,j.vz);
        }
        j.age=1;
        continue;
      }
      const pinch = Math.min(1,Math.max(0,(t-.12)*3.7));
      drops.put(x,y,z,j.r,j.r,j.r,j.color,0,0,0,null,PAT.drop);
      // Short jets need only a few segments while still coiled up.
      const links=Math.min(LINKS,2+Math.floor(span*44)), h=span/links;
      for (let k=0; k<links; k++) {
        const u=(k+.5)/links, s=t-span*u, vy=j.vy-9*s;
        const neck = Math.sin(Math.PI*u);
        const thick=j.r*(.98-.22*u-.45*neck)*(1-pinch*(k%2 ? 1 : .19));
        if (thick < .002) continue;
        const length=thick*.76 + h*Math.sqrt(j.vx*j.vx+vy*vy+j.vz*j.vz)*(1.19-.93*pinch);
        bead(j.x+j.vx*s,j.y+s*(j.vy-4.5*s),j.z+j.vz*s,thick,length,j.color,j.vx,vy,j.vz);
      }
    }
  }
  return { fling, update, bead, reset() { for (const j of jets) { j.age=1; j.on=null; } } };
}

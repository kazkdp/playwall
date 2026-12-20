import { BufferGeometry, Float32BufferAttribute, Matrix4 } from 'three';
import { PAT, pool, tintHex } from './art.js';

// A hollow, curled sheet of sauce. The pooled mesh swells at the impact,
// then flattens as its six tips break away into separate ballistic beads.
const CROWNS = 7, FINGERS = 6, TAU = Math.PI*2;
function crestHeight(u) {
  const crest=(.5+.5*Math.cos(u*FINGERS))**2;
  return .235+.083*Math.sin(3*u+.45)+crest*(.59+.18*Math.cos(u*2));
}
function crownGeometry() {
  const sides=FINGERS*8, pos=[], index=[];
  const profile=[[.21,.01],[.46,.062],[.65,.34],[.93,.91],[1,.98],
    [.96,1],[.88,.93],[.57,.39],[.39,.156],[.21,.01]];
  for (let j=0; j<profile.length; j++) {
    const [radius,y]=profile[j];
    for (let i=0; i<sides; i++) {
      const u=TAU*i/sides;
      const height=crestHeight(u);
      const r=radius*(1-y*(.29-.32*height));
      pos.push(r*Math.sin(u),y*height,r*Math.cos(u));
      const k=j*sides+i, next=j*sides+(i+1)%sides;
      if (j) index.push(k-sides,next-sides,k,k,next-sides,next);
    }
  }
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(pos,3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

export function splashes(root, drops, floor, half, stains) {
  const sheets=pool(root,crownGeometry(),drops.mesh.material,CROWNS);
  sheets.mesh.name='Splash';
  const poolState=Array.from({length:CROWNS},(_,i)=>{
    const angle=i*2.4;
    const tips=Array.from({length:FINGERS},(_,k)=>{
      const u=TAU*k/FINGERS;
      return { h:crestHeight(u), x:Math.sin(angle+u), z:Math.cos(angle+u) };
    });
    return { age:1,x:0,y:0,z:0,vx:0,vz:0,angle,tips,r:0,color:0,ground:false };
  });
  let cursor=0;
  function splash(b,color,impact) {
    if (b.y<floor-.02 || b.z>-.12) return;
    const ground=!impact && b.y-b.hy<floor+.05;
    // One splash per contact patch, even through a dozen stacked pancakes.
    for (const q of poolState) {
      if (q.age<.095 && Math.abs(q.x-b.x)<.15 && Math.abs(q.z-b.z)<.17 &&
          Math.abs(q.y-b.y)<.27) return;
    }
    const q=poolState[cursor++ % CROWNS];
    q.age=0; q.x=b.x; q.z=b.z; q.ground=ground;
    q.y=ground ? floor+.004 : Math.max(floor+.015,b.y-.45*b.hy);
    q.r=impact ? .137+Math.min(.088,b.hx) : .118;
    q.vx=ground ? 0 : b.vx*.28;
    q.vz=ground ? 0 : b.vz*.28;
    q.color=color;
    if (ground && Math.abs(q.x)<half && q.z<-.55 && q.z>-2.45)
      stains.splat(q.x,q.z,q.r,color,b.vx,b.vz);
  }
  function update(dt) {
    sheets.clear();
    for (const q of poolState) {
      if (q.age>=.42) continue;
      const t=q.age+=dt, u=Math.min(t/.225,1);
      const x=q.x+t*q.vx, z=q.z+t*q.vz;
      const r=q.r*(1-.87*(1-u)**3);
      const y=q.ground ? q.y : Math.max(floor+.004,q.y+t*(.43-4.9*t));
      if (u<1) {
        const rise=4*u*(1-u);
        sheets.put(x,y,z,r,q.r*rise*(q.ground ? .69 : .94),r*.92,q.color,0,q.angle,0,null,PAT.drop);
      }
      if (t<.082) continue;
      for (let k=0; k<FINGERS; k++) {
        const tip=q.tips[k], h=tip.h;
        const flight=t-.082, size=q.r*(.123+.028*(k%3))*Math.min(1,(.42-t)*8);
        const py=q.y+q.r*h*(q.ground ? .65 : .9)+flight*(h*1.42-5*flight);
        if (py<floor || size<=0) continue;
        const dist=q.r*(.79+flight*3.7);
        drops.put(x+dist*tip.x,py,z+dist*tip.z,size,size*1.29,size,q.color,0,0,0,null,PAT.drop);
      }
    }
    sheets.flush();
  }
  return { splash, update, reset() { for (const q of poolState) q.age=1; } };
}

// Icing follows the initial impulse, stretches into cords, then pinches
// apart into beads. Adjacent ellipsoids share the existing droplet draw.
// A chord between successive ballistic samples also works in stereo.
const JETS = 20, LINKS = 8;
export const extraDrops = JETS * (LINKS+1) + CROWNS*FINGERS;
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

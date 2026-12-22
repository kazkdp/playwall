import { Euler, Quaternion, Vector3 } from 'three';
import { profiles } from './bottles.js';
import { clamp } from './layout.js';

const up=new Vector3(0,1,0), dir=new Vector3(), angles=new Euler(), target=new Quaternion();

// Project the rings of the vessel onto the contact normal. This lets a
// narrow neck tip quite a way before the rim itself starts to take load.
export function support(b) {
  const {half,r,glass}=b.m;
  if (r===half) return r;
  const y=dir.copy(up).applyQuaternion(b.q).y;
  if (!glass) return r+(half-r)*Math.abs(y);
  const radial=Math.sqrt(Math.max(0,1-y*y));
  let depth=0;
  for (const [radius,h] of profiles[glass.shape])
    depth=Math.max(depth,radius*radial-h*y);
  return depth*r;
}

// Locate the supporting ring in the impact direction in bottle space.
// Hold the origin in the glass as it spins and the crack propagates.
export function strikePoint(b) {
  const p=b.contact, width=Math.hypot(p.x,p.z);
  let best=-Infinity, side=0, height=0;
  for(const [r,y] of profiles[b.m.glass.shape]) {
    const score=width*r+p.y*y;
    if(score>best) { best=score; side=r; height=y; }
  }
  if(width<.001) p.set(side,height,0);
  else p.set(p.x*side/width,height,p.z*side/width);
}

// Model the liquid as a moving ballast. Packed solids have fixed mass
// and shift their balance as their individual pieces roll inside the jar.
export function weigh(b) {
  const {glass:g,mass}=b.m;
  if(!g) return;
  const load=g.count || g.contents==='bead' ? 0 : b.fill-.6;
  b.mass=mass*(1+load*.71);
  b.gauge=g.gauge*b.strength;
  b.tone=clamp(1+.11*(b.gauge-2.45)-.26*load,.82,1.18);
  b.balance=g.balance+load*.36;
  b.inertia=g.inertia+load*.19+.13*b.balance*b.balance;
}

// A gentle release onto the flight tips the vessel onto its side, including
// releases off the tray. Keep the held pose until the hand actually opens.
export function startRoll(b,flight) {
  weigh(b);
  b.rolling=true;
  b.rollStart.copy(b.q);
  b.turnTime=clamp(flight*.84,.11,.38);
  b.phase=b.w.x*.04;
  b.rate=b.w.x;
  b.heading=clamp(-b.v.x*.32+b.w.y*.036,-.24,.24);
  b.rock=b.m.glass.wobble;
  b.rockRate=b.w.z*.33;
}

export function rotateBottle(b,dt) {
  const {glass:g}=b.m;
  const u=clamp(b.age/b.turnTime);
  b.phase+=b.rate*dt;
  b.rate*=Math.exp(-dt*.13);
  let balance=b.balance;
  if(g.count) {
    for(let i=0;i<g.count;i++) balance+=b.loadout[i].p.y/(g.count*b.m.r)*.42;
  }
  const weight=b.floor ? balance*6.1:0;
  b.rockRate-=dt*(43*b.rock+3.5*b.rockRate+weight);
  b.rock=clamp(b.rock+b.rockRate*dt,-.65,.65);
  b.heading+=b.w.y*dt;
  b.w.y*=Math.exp(-dt*3.8);
  const tilt=b.rock+g.wobble*Math.sin(b.phase)*clamp(Math.abs(b.rate)*.11);
  target.setFromEuler(angles.set(0,-b.heading,tilt-Math.PI/2,'YZX'));
  target.multiply(dirRotation.setFromAxisAngle(up,b.phase));
  b.q.copy(b.rollStart).slerp(target,u*u*(3-2*u));
  dir.copy(up).applyQuaternion(b.q);
  b.w.x=b.rate*dir.x; b.w.z=b.rate*dir.z+b.rockRate;
}
const dirRotation=new Quaternion();

// Split tangential speed between translation and spin, taking I = k m r².
// The load moves across the axle as the glass rolls. A hard off-centre
// strike redirects the neck, and a little downhill bias clears flat treads.
export function rollContact(b,speed,ground,dt) {
  const {m:{glass:g,r},v}=b;
  const strike=speed>.38;
  const weight=Math.sin(b.phase+.4)*g.wobble;
  const along=Math.cos(b.heading), across=Math.sin(b.heading);
  const slip=v.z*along-v.x*across-b.rate*r;
  const transfer=slip*(strike ? .82:clamp(dt*23))/(1+b.inertia);
  b.rate+=transfer/r;
  v.z-=transfer*b.inertia*along;
  v.x+=transfer*b.inertia*across;
  const drag=Math.exp(-dt*g.drag)*(strike ? g.retention:1);
  v.z*=drag;
  v.x*=drag*(strike ? .61:.96);
  if (strike) {
    b.rockRate-=clamp((b.rock+weight)*speed*9,-3.6,3.6);
    b.w.y=clamp(b.w.y*.38+(weight*2.1+b.balance*.24)*speed,-.84,.84);
    v.x+=weight*speed*.45;
    b.heading=clamp(b.heading*.77,-.49,.49);
    v.y*=clamp(1+weight*1.65,.79,1.18);
  }
  if (ground.id>=0) {
    const cruise=.38+.65*b.inertia+weight;
    v.z=Math.min(v.z,-cruise);
    v.x+=(-v.z*across-v.x)*(strike ? .29:.06);
  }
}

export function glassStress(b,ground) {
  const lean=dir.copy(up).applyQuaternion(b.q).y;
  const rim=clamp((-lean-.21)*1.56);
  const edge=ground?.id>=0 ? clamp(1-(ground.far+b.p.z)/b.m.r):0;
  const rock=clamp(Math.abs(b.rockRate||0)*.18);
  return 1+.15*rim+.18*edge+.09*rock;
}

// Closest points of the two rounded spines. A broad body or heel can knock
// into a neighbour even if the two centre spheres pass clear of each other.
const aDir=new Vector3(), bDir=new Vector3();
export function contactVector(out,a,b) {
  out.subVectors(a.p,b.p);
  const la=a.m.glass ? a.m.half-a.m.r : 0;
  const lb=b.m.glass ? b.m.half-b.m.r : 0;
  if ((!la && !lb) || out.lengthSq()>(a.m.half+b.m.half)**2) return;
  aDir.copy(up).applyQuaternion(a.q);
  bDir.copy(up).applyQuaternion(b.q);
  const dot=aDir.dot(bDir), da=aDir.dot(out), db=bDir.dot(out);
  const t=clamp((dot*db-da)/Math.max(.00001,1-dot*dot),-la,la);
  const u=clamp(db+dot*t,-lb,lb);
  out.addScaledVector(aDir,clamp(dot*u-da,-la,la)).addScaledVector(bDir,-u);
}

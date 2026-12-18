import { Vector3 } from '@iwsdk/core';

export const TRAILS = [
  'Rainbow Road', 'Golden Spiral', 'Dragon’s Eight', 'Waterfall', 'Great Dive',
  'Blossom Dance', 'Star Garden', 'Infinity Flight',
];

// Coordinates are fractions of a child's reach. The first course starts
// low, within a small sweep of centre, and gradually introduces depth.
const layouts = [
  [[-.48,-.27,0],[-.79,.47,-.34],[-.14,.86,-.7],[.56,.59,-.32],
    [.88,-.12,.24],[.42,-.77,.7],[-.24,-.55,.38]],
  [[-.92,-.27,-.7],[-.7,.54,-.54],[0,1,-.26],[.73,.61,.08],[.89,-.33,.44],
    [.26,-.89,.72],[-.44,-.56,.53],[-.37,.17,.19],[.19,.2,-.23]],
  [[0,0,0],[-.61,.71,-.63],[-.98,0,-.26],[-.59,-.71,.54],
    [0,0,0],[.61,.71,-.63],[.98,0,-.26],[.59,-.71,.54],[0,0,0]],
  [[-.88,.93,-.82],[-.79,.08,-.18],[-.51,-.77,.72],[.08,-.32,.42],
    [.39,.47,-.66],[.9,.83,-.83],[.84,-.18,.1],[.45,-.92,.83]],
  [[-.81,-.61,.91],[-.76,.27,.36],[-.32,.95,-.43],[.31,.86,-.93],
    [.32,-.09,-.08],[.11,-.94,.92],[.82,-.56,.51],[.89,.46,-.7]],
  [[-.73,.22,.62],[-.32,-.84,.13],[.47,-.7,-.36],[.09,.04,-.63],
    [-.49,.86,-.55],[.38,.67,.29],[.91,-.09,.47],[.22,-.68,.64]],
  [[0,1,-.71],[.48,-.9,.61],[-.91,.31,-.42],[.91,.31,-.42],
    [-.48,-.9,.61],[0,1,-.71],[0,0,.74]],
];

const kinds = ['sun','music','butterfly','moon','blossom'];
const clamp = (v,a,b)=>Math.max(a,Math.min(b,v));

export function reach(width) {
  // PlaySystem reserves 22 cm around the right-hand pull ring, even in
  // front of the glass. Offset a narrow course toward the free side.
  const right = Math.min(.244,width/2+.045-.265);
  return { right, w:(right+.244)/2, h:.174, depth:.077,
    x:(right-.244)/2, y:0, z:.32, outset:.14, near:.48 };
}

export function place(arena, u,v,w, kind, radius=.079) {
  const p=new Vector3();
  p.u=u; p.v=v; p.w=w; p.kind=kind; p.radius=radius;
  return project(arena,p);
}

export function project(a,p,drift=0) {
  return p.set(a.x+a.w*p.u+drift,a.y+a.h*p.v,clamp(a.z+a.depth*p.w,a.outset,a.near));
}

export function course(arena,route,mirror=1) {
  if(route===7) return Array.from({length:5},(_,i)=>endless(arena,i,mirror));
  const layout=layouts[route];
  return layout.map(([x,y,z],i)=>place(arena,x*mirror,y,z,
    i===layout.length-1?'crown':route===5?'blossom':route===6?'star':kinds[(i+route)%kinds.length],
    !route && !i ? .087:.079));
}

// Two incommensurate waves change the winding of the endless road.
// Alternate sides to guarantee separation, including at high counts.
export function endless(a,i,mirror) {
  const x=(i%2?1:-1)*(.65+.26*Math.sin(i*1.331));
  return place(a,x*mirror,.65*Math.sin(i*1.786),.89*Math.cos(i*1.04),kinds[i%kinds.length]);
}

// Swept capture in metres, also for fast swipes between XR frames. The
// depth of the opening is generous so small depth errors are harmless.
export function crossing(a,b,q,after=0) {
  const r=q.radius*1.08, k=r/.142;
  const x=b.x-a.x,y=b.y-a.y,z=(b.z-a.z)*k;
  const dx=q.x-a.x,dy=q.y-a.y,dz=(q.z-a.z)*k;
  const u=clamp((dx*x+dy*y+dz*z)/(x*x+y*y+z*z||1),after,1);
  return (dx-x*u)**2+(dy-y*u)**2+(dz-z*u)**2<=r*r?u:-1;
}

const spacing=.017, limit=128;
export function sketch() {
  const points=Array.from({length:limit+1},()=>new Vector3());
  const rings=[], anchor=new Vector3();
  let length=0, pause=0, next=0;

  function reset(p) {
    length=pause=0; rings.length=0; points[0].copy(p); anchor.copy(p);
    add(0);
  }
  function add(index) {
    const p=points[index].clone();
    p.kind=kinds[rings.length%kinds.length]; p.radius=.066; p.index=index;
    rings.push(p);
    next=index+9;
  }
  function draw(p,dt) {
    // Measure distance, not frames. Preserve the curve between rings
    // and allow it to cross its own path or finish back at the start.
    if(anchor.distanceToSquared(p)>.021**2) { pause=0; anchor.copy(p); }
    else pause+=dt;
    let d;
    while(length<limit && (d=points[length].distanceTo(p))>=spacing) {
      points[length+1].lerpVectors(points[length],p,spacing/d);
      length++;
      if(length===next) add(length);
    }
    if(length===limit || (length>=12 && pause>1.18)) {
      if(length-rings.at(-1).index>=5) add(length);
      else {
        const last=rings.at(-1);
        last.index=length; last.copy(points[length]);
      }
      rings.at(-1).kind='crown';
      return true;
    }
    return false;
  }
  function sample(cursor,out) {
    const u=clamp(cursor,0,length), i=Math.floor(u);
    return out.lerpVectors(points[i],points[Math.min(i+1,length)],u-i);
  }
  return { reset, draw, sample, points, rings, get length(){return length;},
    get closing(){return length<12?0:clamp((pause-.29)/.89,0,1);} };
}

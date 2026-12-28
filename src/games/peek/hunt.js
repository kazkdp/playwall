import { nooks } from './nooks.js';
import { MAX_LEAN } from './placement.js';

// Wall-local metres. The adult's wall faces +z. Keep the openings stationary
// for the entire visit, even when the player turns to look behind them.
export const clamp = v => Math.min(1, Math.max(0, v));
export function ease(v) { const t = clamp(v); return t*t*(3-2*t); }
export const finite = p => p && Number.isFinite(p.x+p.y+p.z);
export const THEMES = ['Palm Cay','Firefly Hollow','Moonrise','Buttercup Hill',
  'Cloud Sea','First Snow','Toadstool Wood','Painted Mesa','Coral Garden','Crown Keep'];

export { layout, MAX_LEAN } from './placement.js';

const OPEN_AT=.43;

// Use the centre of both eyes for entry. Once inside, allow the natural
// arc of the eyes around the neck when looking sideways. The compensating
// offset only affects the exit test, never the camera or the environment.
export function crossing() {
  let armed=false,inside=false,entryX=0,entryZ=-1;
  return function step(p,ready,dir={x:0,z:-1},gate={halfWidth:.35,halfHeight:.81}){
    const w=gate.halfWidth,h=gate.halfHeight;
    if(!ready || !finite(p) || !Number.isFinite(dir.x+dir.z) ||
        p.z < -MAX_LEAN || Math.abs(p.y)>Math.min(.47,h*.58)){
      armed=inside=false;
    }else if(inside){
      const x=p.x-.115*(dir.x-entryX);
      const z=p.z-.115*(dir.z-entryZ);
      if(z>.062 || p.z>.18 || Math.abs(x)>w-.038 || Math.abs(p.x)>.38){
        armed=inside=false;
      }
    }else if(Math.abs(p.x)>w-.116 || Math.abs(p.y)>h*.45){
      armed=false;
    }else if(p.z>.05){
      armed=true;
    }else if(armed && p.z<-.012){
      inside=p.z>-.13;
      if(inside){entryX=dir.x;entryZ=dir.z;}
      armed=false;
    }
    return inside;
  };
}

// Only a centered, physical approach reveals a world. Compact play
// substitutes a directed hand reach / pinch for moving toward a wall.
export function choose(gates,eye,forward,current,hands=[]){
  if(!finite(eye) || !finite(forward))return -1;
  let choice=-1,score=Infinity;
  for(let i=0;i<gates.length;i++){
    const g=gates[i],x=eye.x-g.x,z=eye.z-g.z,y=eye.y-g.y;
    const s=Math.sin(g.yaw),c=Math.cos(g.yaw);
    const front=x*s+z*c,side=x*c-z*s;
    const keep=i===current;
    if(g.windowOnly){
      const d=Math.hypot(x,y,z);
      const look=-(x*forward.x+y*forward.y+z*forward.z);
      if(front<.36 || look<.72*d)continue;
      if(keep || tag(g,eye,hands,[],true))return i;
      continue;
    }
    if(front<-.012 || front>OPEN_AT+(keep ? .09 : 0))continue;
    if(Math.abs(side)>g.halfWidth-(keep ? .04 : .092) ||
        Math.abs(y)>g.halfHeight*.49)continue;
    const dist=Math.hypot(side,front,y*.4)-(keep ? .12 : 0);
    if(dist<score){score=dist;choice=i;}
  }
  return choice;
}

export function opening(gate,eye){
  if(gate.windowOnly)return 1;
  const front=(eye.x-gate.x)*Math.sin(gate.yaw)+(eye.z-gate.z)*Math.cos(gate.yaw);
  return ease((OPEN_AT-front)/.27);
}

export function headingOf(forward) {
  return finite(forward) && Math.hypot(forward.x,forward.z)>.18
    ? Math.atan2(-forward.x,-forward.z) : 0;
}

export const PALM=0,HOLLOW=1,MOON=2,HILL=3,CLOUD=4,SNOW=5,WOOD=6,MESA=7,CORAL=8,KEEP=9;
export const portals=()=>5;
function shuffle(a,random){
  for(let i=a.length-1;i>0;i--){
    const j=Math.floor(random()*(i+1));
    [a[i],a[j]]=[a[j],a[i]];
  }
  return a;
}
const tour=[WOOD,MOON,CLOUD,HOLLOW,SNOW,PALM,CORAL,HILL,MESA,KEEP];
export function round(n,random=Math.random,previous=null){
  // Offer every world before repeating one. If Pip was found early, put
  // unopened gates ahead of places the player has already explored.
  const order=previous ? previous.order.slice() : tour.slice();
  const visited=new Set(previous?.visited);
  if(previous){
    for(const gate of previous.seen)visited.add(previous.themes[gate]);
    if(previous.revealed)visited.add(previous.themes[previous.target]);
    // Stable sort preserves the rotation within both groups.
    order.sort((a,b)=>Number(visited.has(a))-Number(visited.has(b)));
  }
  const next=order.splice(0,n);
  order.push(...next);
  // The gate positions and Pip's hiding place are independent of the tour.
  const themes=shuffle(next,random);
  const target=n?Math.floor(random()*n):-1;
  const spot=n?Math.floor(random()*nooks[themes[target]].length):-1,bolt=random()<.25;
  const mood=['startled','shy','sleep','glee'][Math.floor(4*random())];
  return {themes,order,visited,target,mood,spot,bolt,
    revealed:false,seen:new Set(),
    visits:themes.map(()=>({moves:[0,0,0],flex:[0,0,0],variant:Math.floor(random()*3)}))};
}

// PlayWall supplies tracking-gated palm, fingertip and aim in stage space.
// A moving toy needs contact at its current pose, not a fixed SDK button.
export function tag(point,eye,hands,tips,windowOnly) {
  const near=(x,y,z)=>Math.hypot(x-point.x,y-point.y,z-point.z)<.124;
  if (!windowOnly) {
    for (const h of hands) {
      const p=h.shape?.palm||h;
      if (near(p.x,p.y,p.z)) return h;
    }
    for (const t of tips) if (near(t.x,t.y,t.d)) return t;
  }
  for (const h of hands) {
    if (h.start && finite(h.dir)) {
      const x=point.x-h.x,y=point.y-h.y,z=point.z-h.z;
      const d=x*h.dir.x+y*h.dir.y+z*h.dir.z;
      if (d>0 && Math.hypot(x-d*h.dir.x,y-d*h.dir.y,z-d*h.dir.z)<.16+.08*d) return h;
    }
    // Reach assist for seated players. A short, directed hand extension
    // toward an exposed toy counts from the viewer's side of the opening.
    const p=h.shape?.palm||h;
    const vx=point.x-eye.x,vy=point.y-eye.y,vz=point.z-eye.z;
    const x=p.x-eye.x,y=p.y-eye.y,z=p.z-eye.z;
    const u=(x*vx+y*vy+z*vz)/Math.max(.001,vx*vx+vy*vy+vz*vz);
    if (u>0 && u<1 && Math.hypot(x,y,z)>.28 &&
        Math.hypot(x-u*vx,y-u*vy,z-u*vz)<.105) return h;
  }
  return null;
}

export function openingRound(count,number,previous,random=Math.random){
  const search=round(number<2?portals():count,random,previous);
  // With just one window, keep a route to the other four worlds. Visit
  // each in turn, with Pip in the last one and the order shuffled.
  if(count===1 && number<2){
    search.target=search.themes.length-1;
    search.spot=Math.floor(random()*nooks[search.themes[search.target]].length);
  }
  return search;
}

// In a constrained scan reuse a checked, empty portal only after the
// player has left it. Keep its unused worlds in the same five-world deal.
export function refill(search,count,gate){
  if(gate<0 || gate===search.target || !search.seen.has(gate))return;
  const next=search.nextSlot??count;
  if(next>=search.themes.length)return;
  for(const list of [search.themes,search.visits]){
    [list[gate],list[next]]=[list[next],list[gate]];
  }
  search.seen.delete(gate);
  search.seen.add(next);
  if(next===search.target)search.target=gate;
  search.nextSlot=next+1;
}

import { Matrix4, Vector3 } from 'three';

export const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
// What stands on the rack, from the top shelf down, with half the width each
// needs. Wide things keep off the ends. The paint bottles come one per colour.
const b=.056, j=.087, c=.09, g=.112;
export const shelves=[
  [['paint-bottle',b],['paint-bottle',b],['paint-bottle',b],['paint-bottle',b],['paint-bottle',b]],
  [['rainbow-jar',j],['duck-jug',g],['marble-jar',j],['coin-jar',j]],
  [['ball-jar',c],['jug',g],['slime-jar',c],['sweets-jar',c]],
  [['eggs',.116],['balloon',.1],['melon',.121]],
];
export const stock=shelves.flat().map(([type])=>type);
export const colors=[0xffcf12,0xf22b35,0x25b84a,0x1c86ee,0xff7a14];
// The four paints in the layered jar, from the top.
export const layers=[0xff2e88,0xffc80a,0x1c9bee,0x7a3cf0];
export const eggColors=[0xff5fa2,0x35c4f0,0xffd23c,0x7ed957,0xb07cff,0xff8a4c];
// One flight of outdoor stairs in true metres. The first tread lies a full
// rise below the ledge, so tipping the flight never lifts it above the ledge.
export const slope=.05, count=15, rise=.175, tread=.27, near=count*tread, far=near+1.75;
export const landingY=-.04-(count+1)*rise, copingHeight=.34;
export const shelf=.4, bezel=.05;

// The wall is split 50/50. Left: the rack. Right: the staircase. Nothing in
// front of or behind the glass has its own scale, so a prop in the hand is
// exactly as big as the same prop on the bottom step.
// The staircase origin is the centre of the ledge's back edge. +Z is the
// ledge, -Z the flight.
export function plan({PW,PH,eye,glassZ,space={}}) {
  const floor=space.floorY??-1.35, h=clamp(eye.y-floor,.84,2.1);
  const size=clamp(Math.min(h*.6,(PW/2-bezel/2)/.74),.4,1);
  const unit=Math.min(PW/2,.92*size+bezel/2);
  const left=bezel/2, half=(unit-left)/size/2;
  const y=floor+clamp(h*.56-.08,.42,1.02);
  const shelfBase=floor+h*.23, top=Math.max(shelfBase+4*shelf*size+.03,y+.42*h), bottom=y-.012;
  const origin=new Vector3((left+unit)/2,y,glassZ-.024);
  const ledge=.4/size, wall=.05;
  const dock=new Matrix4().makeScale(size,size,size).setPosition(origin);
  const steps=Array.from({length:count},(_,id)=>({id,near:id*tread,far:(id+1)*tread,y:-.04-(id+1)*rise}));
  const landing={id:count,y:landingY,near,far};
  const L={PW,PH,unit,floor,half,min:-half+wall,max:half-wall,wall,size,origin,glassZ,eye,front:ledge,dock,steps,landing,
    top,bottom,shelfBase,left};
  // Tip the flight toward the player just enough to see the whole landing
  // through the opening from a normal standing distance.
  const seat=new Vector3(eye.x,eye.y,glassZ+clamp(eye.z-glassZ,.75,1.05));
  let lo=.12,hi=.52;
  for(let i=0;i<24;i++){
    L.angle=(lo+hi)/2;L.matrix=tilt(L);
    if(project(L,seat,0,landingY,far).y>top-.36*(top-bottom))hi=L.angle;else lo=L.angle;
  }
  // Places on the rack in true metres from its middle. On a narrow wall every
  // other vessel steps back a little, so that neighbours never touch.
  const wide=(unit-left)/2/size, middle=-(unit+left)/2, front=.15;
  L.slots=[];L.spares=[];
  shelves.forEach((row,k)=>{
    const n=row.length, end=Math.min(wide-.028-Math.max(row[0][1],row[n-1][1]),wide*(n-1)/n), pitch=2*end/(n-1);
    const step=n===4?Math.sqrt(Math.max(.035**2,.216**2-pitch**2)):0;
    const at=(x,z)=>new Vector3(middle+x*size,shelfBase+(3-k)*shelf*size,glassZ+z*size+.01);
    row.forEach((_,i)=>L.slots.push(at(-end+i*pitch,front+(step?.012:0)-(i%2)*step)));
    // More paint in other colours behind the top row.
    if(k)return;
    const reach=wide-.04-b, m=Math.min(6,Math.floor(2*reach/.125)+1);
    for(let i=0;i<m;i++){
      const x=-reach+2*reach*i/(m-1), z=-.105;
      if(row.every(([,r],k)=>Math.hypot(x+end-k*pitch,z-front+(k%2)*step)>r+b+.015))L.spares.push(at(x,z));
    }
  });
  // One button, on the post between rack and stairs: above the hands that
  // push the load, and in sight of both halves.
  L.pad=clamp(unit*.045,.024,.036);
  L.handles={wash:new Vector3(-.008,y+.27*h,glassZ+.076)};
  return L;
}
function tilt(L){
  return new Matrix4().makeRotationX(L.angle).scale(new Vector3(L.size,L.size,L.size)).setPosition(L.origin);
}
// Keep every drawn vertex between the side walls.
export function containmentGLSL(L){
  return `vec3 contain(vec3 p){
    p.x=clamp(p.x,${L.min.toFixed(6)},${L.max.toFixed(6)});
    p.z=clamp(p.z,${(-far).toFixed(5)},0.);
    return p;
  }`;
}
// Top of the side walls, a coping's height over the slope of the stairs.
export function wallTop(L,d){
  const first=L.steps[0], fall=(first.y-landingY)/(near-first.near);
  return landingY+copingHeight+fall*Math.max(0,near-d);
}
export function surface(L,d) {
  return d<0||d>far ? null : L.steps[Math.floor(d/tread)]??L.landing;
}
export function project(L,eye,x,y,d) {
  const p=new Vector3(x,y,-d).applyMatrix4(L.matrix);
  const t=(eye.z-L.glassZ)/(eye.z-p.z);
  return {x:eye.x+t*(p.x-eye.x),y:eye.y+t*(p.y-eye.y),t};
}

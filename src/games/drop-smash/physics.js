import { Quaternion, Vector3 } from 'three';
import { wedges } from './fracture.js';
import { profiles } from './remains.js';
import { matter } from './palette.js';
import { clamp, far, near, slope, tread } from './layout.js';

export const tick=1/120, capacity=120;
// Real outdoor steps shed water with a slight fall. It is invisible at
// this scale and lets a slow bottle find the next edge.
const treadFall=.03;
const zero=[0,0,0], identity=[0,0,0,1], unit=[1,1,1];
const child=[zero,identity,unit];

export async function loadHavok() {
  // With global physics disabled IWSDK aliases the bare package name to
  // a stub in production. Resolve the two lockfile-pinned ESM assets
  // directly. Vite still fingerprints the WASM and honors base: './'.
  const {default:factory}=await import('../../../node_modules/@babylonjs/havok/lib/esm/HavokPhysics_es.js');
  if(typeof window==='undefined') {
    const fs=await import(/* @vite-ignore */ 'node:'+'fs/promises');
    const url=import.meta.resolve('@babylonjs/havok/lib/esm/HavokPhysics.wasm');
    return factory({wasmBinary:await fs.readFile(new URL(url))});
  }
  const {default:url}=await import('../../../node_modules/@babylonjs/havok/lib/esm/HavokPhysics.wasm?url');
  return factory({locateFile:()=>url});
}

// IWSDK's PhysicsSystem is global. A private world allows the pod to own
// its clocks and collision masks without enabling physics on the wall.
export function physics(H,L,pool,contact) {
  const world=H.HP_World_Create()[1], shapes=[], bodies=[], lookup=new Map(), models={};
  const {STATIC,DYNAMIC}=H.MotionType;
  H.HP_World_SetGravity(world,[0,-9.81,0]);
  H.HP_World_SetIdealStepTime(world,tick);
  H.HP_World_SetSpeedLimit(world,9,40);
  function shape(result,friction=.42,bounce=.24) {
    const id=result[1];
    shapes.push(id);
    H.HP_Shape_SetMaterial(id,[friction,friction,bounce,H.MaterialCombine.GEOMETRIC_MEAN,H.MaterialCombine.MAXIMUM]);
    return id;
  }
  const box=(w,h,d,f,b)=>shape(H.HP_Shape_CreateBox(zero,identity,[w,h,d]),f,b);
  const sphere=(r,f,b)=>shape(H.HP_Shape_CreateSphere(zero,r),f,b);
  function compound() {return shape(H.HP_Shape_CreateContainer());}
  for(const [type,m] of Object.entries(matter)){
    const {r,half:h,bounce:b}=m;
    let id;
    if(type==='fruit'){
      models.fruit=wedges.map(({hull})=>{
        const ptr=H._malloc(hull.length*4);
        try{
          const buffer=H.HEAPF32;
          for(let i=0;i<hull.length;i++)buffer[(ptr>>2)+i]=hull[i]*matter.melon.r*.9;
          const id=shape(H.HP_Shape_CreateConvexHull(ptr,hull.length/3),.94,b);
          const mass=H.HP_Shape_BuildMassProperties(id)[1];
          mass[1]=m.mass;
          return {id,mass};
        }finally{H._free(ptr);}
      });
      continue;
    }
    if(m.part){
      const {x,y,z}=m.part.size;
      id=box(x*.86,y*.9,z*.86,.77,b);
    } else if(m.neck) {
      id=compound();
      // An analytically round rolling surface. Short stepped bands follow
      // the same heel, shoulder and lip as the lathe.
      const vessel=m.shape, path=profiles[vessel], jar=vessel.endsWith('-jar'), sweets=vessel==='sweets-jar', friction=.3;
      function band(lo,hi,radius,f=friction,rebound=b){
        const cylinder=shape(H.HP_Shape_CreateCylinder([0,h*lo,0],[0,h*hi,0],radius),f,rebound);
        H.HP_Shape_AddChild(id,cylinder,child);
      }
      const heel=path[1][1],shoulder=sweets?.5:jar?.64:vessel==='jug'?.29:.31;
      const taper=sweets?.72:jar?.77:vessel==='jug'?.56:.48;
      band(-1,heel,r*(.5+.5*path[0][0]),friction,b*.96);
      band(heel,shoulder,r);
      band(shoulder,taper,r*(jar?.91:.82));
      band(taper,.9,m.neck);
      band(.9,1,r*(sweets?.83:jar?.95:vessel==='jug'?.51:.56),.14,b*.91);
    } else if(type==='egg'){
      // A blunt end and a pointed one, so it wobbles off line.
      id=compound();
      for(const [y,size] of [[r-h,r],[h-.74*r,.74*r]])
        H.HP_Shape_AddChild(id,shape(H.HP_Shape_CreateSphere([0,y,0],size),.45,b),child);
    } else if(type==='mug')
      id=shape(H.HP_Shape_CreateCylinder([0,-h,0],[0,h,0],r),.24,b);
    else id=sphere(r,.5,b);
    const mass=H.HP_Shape_BuildMassProperties(id)[1];
    // The pinned API stores *specific* inertia. Keep its principal axes.
    mass[1]=m.mass;
    if(m.neck) mass[0][1]=-.21*h;
    models[type]={id,mass};
  }

  function register(a) {
    a.id=H.HP_Body_Create()[1];
    bodies.push(a);
    lookup.set(Number(a.id[0]),a);
    a.live=false;
    return a;
  }
  function add(a) {
    H.HP_World_AddBody(world,a.id,false);
    a.live=true;
  }
  function remove(a) {
    if(a.live) H.HP_World_RemoveBody(world,a.id);
    a.live=false;
  }
  for(const a of pool) {
    register(a);
    H.HP_Body_SetEventMask(a.id,H.EventType.COLLISION_STARTED.value|H.EventType.COLLISION_CONTINUED.value);
  }
  function fixed(id,material,x,y,z,rx=0) {
    const a=register({material});
    H.HP_Body_SetShape(a.id,id);
    H.HP_Body_SetMotionType(a.id,STATIC);
    H.HP_Body_SetQTransform(a.id,[[x,y,z],[Math.sin(rx/2),0,0,Math.cos(rx/2)]]);
    add(a);
  }
  // Nothing here moves. Sixteen treads, a landing, two side walls, a low end
  // wall and the ledge. Handrails are scenery against the side walls.
  const {steps,landing}=L, width=2*L.half, high=6;
  for(const g of steps)fixed(box(width,.5,tread,.2,.2),'concrete',0,g.y-.25,-g.near-tread/2,-treadFall);
  fixed(box(width,.4,far-near,.24,.2),'concrete',0,landing.y-.2,-(near+far)/2);
  for(const side of [-1,1])
    fixed(box(.2,2*high,far,.12,.2),'wall',side*(L.max+.1),0,-far/2);
  fixed(box(width,2*high,.2,.2,.2),'wall',0,0,-far-.1);
  const run=L.front*Math.hypot(1,slope);
  fixed(box(width,.06,run,.3,.08),'ledge',0,slope*L.front/2-.03,L.front/2,-Math.atan(slope));

  // Havok 1.3.14's public Embind pose getters allocate nested arrays on
  // every read. Reuse a single QTransform (xyz + xyzw) in WASM instead.
  const ptr=H._malloc(48), base=ptr>>2;
  function pose(a) {
    a.p.toArray(H.HEAPF32,base);
    a.q.toArray(H.HEAPF32,base+3);
    H._HP_Body_SetQTransform(a.id[0],ptr);
  }
  function velocity(a) {
    a.v.toArray(H.HEAPF32,base);
    H._HP_Body_SetLinearVelocity(a.id[0],ptr);
    a.w.toArray(H.HEAPF32,base);
    H._HP_Body_SetAngularVelocity(a.id[0],ptr);
  }
  // Havok can still tunnel at high speed. Keep every body inside the flight.
  function contain(a){
    const {p,v,m}=a, margin=Math.min(m.half,m.r);
    if(p.z<=-margin)a.entered=true;
    // A throw from across the room is not in the flight yet.
    const x=a.entered||p.z<0?clamp(p.x,L.min+margin,L.max-margin):p.x;
    const z=a.entered?clamp(p.z,-far+margin,-margin):p.z;
    if(x===p.x && z===p.z)return false;
    if((p.x-x)*v.x>0)v.x*=-m.bounce;
    if((p.z-z)*v.z>0)v.z*=-m.bounce;
    p.x=x;p.z=z;
    return true;
  }
  function weigh(a){
    const source=a.model.mass;
    let mass=source;
    if(a.liquid){
      // Nominal mass already includes 76% fill. Only replace that
      // portion, preserving Havok's principal frame and specific inertia.
      const liquid=a.m.shape==='jug'?.87:a.m.load?.3:.64;
      const delta=a.fill-.76;
      mass=a.properties;
      mass[0][1]=source[0][1]+a.m.half*liquid*delta*.52;
      mass[1]=a.m.mass*(1+liquid*delta/.76);
      for(let i=0;i<3;i++){
        mass[2][i]=source[2][i]*(1+liquid*delta*(i===1?.14:.72));
        mass[3][i]=source[3][i];
      }
      mass[3][3]=source[3][3];
      a.mobileMass=a.m.mass*liquid*a.fill/.76*.16;
    }
    a.mass=mass[1];a.localCOM.fromArray(mass[0]);
    H.HP_Body_SetMassProperties(a.id,mass);
  }
  function react(a,torque){
    torque.toArray(H.HEAPF32,base);
    H._HP_Body_ApplyAngularImpulse(a.id[0],ptr);
    H._HP_Body_GetAngularVelocity(a.id[0],ptr);
    a.w.fromArray(H.HEAPF32,base);
  }
  function launch(a) {
    contain(a);
    const model=a.model=a.type==='fruit'?models.fruit[a.part]:models[a.type];
    a.rest=0;
    H.HP_Body_SetShape(a.id,model.id);
    H.HP_Body_SetMotionType(a.id,DYNAMIC);
    weigh(a);
    // Pooled IDs can return as intact bottles on the next wave.
    // Broken pieces fall like everything else. Drag starts on contact.
    a.landed=false;
    H.HP_Body_SetAngularDamping(a.id,.055);
    H.HP_Body_SetLinearDamping(a.id,.025);
    pose(a); velocity(a);
    add(a);
  }
  function settle(a){
    a.landed=true;
    H.HP_Body_SetAngularDamping(a.id,a.type==='fruit'?6.8:5.5);
    H.HP_Body_SetLinearDamping(a.id,a.type==='fruit'?2.1:2.3);
  }
  const point=new Vector3(), normal=new Vector3();
  function step() {
    H.HP_World_Step(world,tick);
    for(const a of pool) if(a.live) {
      H._HP_Body_GetQTransform(a.id[0],ptr);
      a.p.fromArray(H.HEAPF32,base);
      a.q.fromArray(H.HEAPF32,base+3);
      H._HP_Body_GetLinearVelocity(a.id[0],ptr);
      a.v.fromArray(H.HEAPF32,base);
      H._HP_Body_GetAngularVelocity(a.id[0],ptr);
      a.w.fromArray(H.HEAPF32,base);
      if(contain(a)){pose(a);velocity(a);}
      // Broad flat proxies can chatter at the edge of Havok's sleep
      // threshold. Sleep only sustained near-rest, still wake on impact.
      if(a.m.part){
        if(a.v.lengthSq()>.0004 || a.w.lengthSq()>.16)a.rest=0;
        else if(++a.rest>=36 && (a.w.lengthSq()>.001||a.v.lengthSq()>.00001)){
          a.v.setScalar(0);a.w.setScalar(0);velocity(a);
          H.HP_Body_SetActivationState(a.id,H.ActivationState.INACTIVE);
        }
      }
    }
    // CollisionEvent layout in the pinned wasm32 build: header, two
    // 64-byte ContactPoints, then impulse. Body handles fit in the low
    // word. Defer all removals until the event stream has been drained.
    const u=H.HEAPU32, f=H.HEAPF32;
    for(let e=H.HP_World_GetCollisionEvents(world)[1];e;e=H.HP_World_GetNextCollisionEvent(world,e)){
      const k=e>>2, a=lookup.get(u[k+2]), b=lookup.get(u[k+18]);
      if(a.piece&&!a.landed&&!b.piece)settle(a);
      if(b.piece&&!b.landed&&!a.piece)settle(b);
      if(a.m) contact(a,b,point.fromArray(f,k+10),f[k+34],normal.fromArray(f,k+13));
      if(b.m) contact(b,a,point.fromArray(f,k+26),f[k+34],normal.fromArray(f,k+29));
    }
  }
  function dispose() {
    for(const a of bodies){remove(a); H.HP_Body_Release(a.id);}
    for(let i=shapes.length-1;i>=0;i--) H.HP_Shape_Release(shapes[i]);
    H.HP_World_Release(world);
    H._free(ptr);
    lookup.clear();
  }
  return {launch,weigh,react,velocity,remove,step,dispose};
}

import { Quaternion, Vector3 } from 'three';
import { wedges } from './fracture.js';
import { profiles } from './remains.js';
import { matter } from './palette.js';
import { aim, drop, far, gateZ, railStart, railY, slope, tread, wall, clamp } from './layout.js';

export const tick=1/120, capacity=60;
// Real outdoor steps shed water with a slight fall. It is invisible at
// this scale and lets a slow bottle find the next edge.
const treadFall=.02;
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
  const {STATIC,KINEMATIC,DYNAMIC}=H.MotionType;
  H.HP_World_SetGravity(world,[0,-9.81,0]);
  H.HP_World_SetIdealStepTime(world,tick);
  H.HP_World_SetSpeedLimit(world,19,84);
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
      // Keep the curved envelope for rendering. Inset the proxy to
      // avoid interlocking adjacent panels around the narrow neck.
      id=m.part.wall
        ?box(x*.84,y*.96,Math.min(z,x*.24),.77,b):box(x,y,z,.77,b);
    } else if(m.neck) {
      id=compound();
      // Keep an analytically round rolling surface. Short stepped
      // bands follow the same heel, shoulder and lip as the lathe.
      const path=profiles[type], jar=type==='marble-jar';
      // Glass on stone grips. Slippery bands made bottles skate off the
      // plank with a third of their rolling spin.
      const friction=.3;
      function band(lo,hi,radius,f=friction,rebound=b){
        const cylinder=shape(H.HP_Shape_CreateCylinder([0,h*lo,0],[0,h*hi,0],radius),f,rebound);
        H.HP_Shape_AddChild(id,cylinder,child);
      }
      const heel=path[1][1],shoulder=jar?.64:type==='cola'?.37:type==='jug'?.29:.31;
      const taper=jar?.77:type==='cola'?.57:type==='jug'?.56:.48;
      band(-1,heel,r*(.5+.5*path[0][0]),friction,b*.96);
      band(heel,shoulder,r);
      band(shoulder,taper,r*(jar?.91:.82));
      band(taper,.9,m.neck);
      band(.9,1,r*(jar?.95:type==='cola'?.48:type==='jug'?.51:.56),.14,b*.91);
    } else if(type==='melon')id=sphere(r,.66,b);
    else if(type==='egg-carton') id=box(.292,.102,.216,.1,b);
    else if(type==='mug')
      id=shape(H.HP_Shape_CreateCylinder([0,-h,0],[0,h,0],r),.1,b);
    else id=sphere(r,.43,b);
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
  function add(a,asleep=false) {
    H.HP_World_AddBody(world,a.id,asleep);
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
  function fixed(id,material,x,y,z,rx=0,motion=STATIC,visible=true) {
    const a=register({material,p:new Vector3(x,y,z),q:new Quaternion(Math.sin(rx/2),0,0,Math.cos(rx/2))});
    H.HP_Body_SetShape(a.id,id);
    H.HP_Body_SetMotionType(a.id,motion);
    H.HP_Body_SetQTransform(a.id,[a.p.toArray(),a.q.toArray()]);
    if(visible) add(a);
    return a;
  }
  const {pit,stairs,landing:land,edge}=L;
  fixed(box(pit.width,.24,far),'concrete',pit.mid,-drop-.12,-far/2);
  for(const step of L.steps)fixed(box(stairs.width,.42,tread,.2,.22),'concrete',stairs.mid,step.y-.21,-step.near-tread/2,-treadFall);
  fixed(box(stairs.width,.35,land.grass-land.near,.21,.2),'concrete',stairs.mid,land.y-.175,-(land.near+land.grass)/2);
  fixed(box(stairs.width,.35,far-land.grass,.74,.08),'grass',stairs.mid,land.y-.175,-(land.grass+far)/2);
  // Extend the cheek faces above the coping for high throws and jets.
  // Single uninterrupted planes avoid seams at every tread.
  for(const x of [-edge,L.split,edge])
    fixed(box(2*wall,10,far),'concrete',x,0,-far/2);
  fixed(box(2*edge,10,.2),'concrete',0,0,-far-.1);
  fixed(box(2*edge,drop-.23,.07),'concrete',0,(-drop-.23)/2,.035);
  for(const x of L.rails) {
    const id=shape(H.HP_Shape_CreateCapsule([0,railY(railStart),-railStart],[0,railY(land.near),-land.near],.027),.12,.42);
    fixed(id,'steel_rail',x,0,0);
    for(let i=0;i<=16;i+=4) {
      const d=i?i*tread:railStart, foot=L.steps[i||1]?.y??land.y;
      fixed(box(.042,railY(d)-foot,.042,.12,.42),'steel_rail',x,(railY(d)+foot)/2,-d);
    }
  }
  const depth=L.front, pitch=-Math.atan(slope);
  fixed(box(2*edge,.052,depth*Math.hypot(1,slope),.12,.08),'wood_ramp',0,slope*depth/2-.028,depth/2,pitch);
  fixed(box(.026,.14,depth*Math.hypot(1,slope)),'wood_ramp',L.split,slope*depth/2+.055,depth/2,pitch);
  const gates=[pit,stairs].map(section=>fixed(box(section.width-.055,.085,.036),'wood_ramp',section.mid,.047,gateZ,0,KINEMATIC));
  const nails=compound();
  const spike=shape(H.HP_Shape_CreateCylinder([0,0,0],[0,.116,0],.016));
  for(let i=-7;i<=7;i++)for(let j=-7;j<=7;j++)
    H.HP_Shape_AddChild(nails,spike,[[i*L.boardWidth/16,0,j*.102],identity,unit]);
  H.HP_Shape_AddChild(nails,box(L.boardWidth,.063,1.56),[[0,-.032,0],identity,unit]);
  const board=fixed(nails,'nail',pit.mid,-drop+.064,-aim,0,KINEMATIC,false);
  board.incoming=new Vector3();
  const hands=Array.from({length:4},(_,i)=>fixed(sphere((i%2?.026:.052)/L.size,.63,.03),'hand',0,0,0,0,KINEMATIC,false));

  // Havok 1.3.14's public Embind pose getters allocate nested arrays on
  // every read. Reuse a single QTransform (xyz + xyzw) in WASM instead.
  const ptr=H._malloc(48), base=ptr>>2;
  function pose(a,target=false) {
    a.p.toArray(H.HEAPF32,base);
    a.q.toArray(H.HEAPF32,base+3);
    if(target) H._HP_Body_SetTargetQTransform(a.id[0],ptr);
    else H._HP_Body_SetQTransform(a.id[0],ptr);
  }
  function velocity(a) {
    a.v.toArray(H.HEAPF32,base);
    H._HP_Body_SetLinearVelocity(a.id[0],ptr);
    a.w.toArray(H.HEAPF32,base);
    H._HP_Body_SetAngularVelocity(a.id[0],ptr);
  }
  // The solver can tunnel through a thin divider at high speed. Preserve
  // the launch side even for off-axis kicks, hand overlap or new fragments
  // born inside a wall. Ordinary collisions stay entirely in Havok.
  function contain(a){
    const {p,v,zone,m}=a, margin=m.part?Math.min(m.half,m.r,m.part.size.z/2):Math.min(m.half,m.r);
    const x=clamp(p.x,zone.min+margin,zone.max-margin);
    if(p.z<=-margin)a.entered=true;
    const z=clamp(p.z,-far+margin,a.entered?-margin:L.front);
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
      const liquid=a.type==='jug'?.87:a.type==='cola'?.78:.64;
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
  function launch(a,asleep=false) {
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
    add(a,asleep);
  }
  function hand(i,p) {
    const a=hands[i];
    if(!p) {remove(a);return;}
    if(!a.live || a.p.distanceToSquared(p)>.45**2) {
      a.p.copy(p); pose(a);
      if(!a.live) add(a);
    }
    a.p.copy(p);
  }
  function settle(a){
    a.landed=true;
    H.HP_Body_SetAngularDamping(a.id,a.type==='fruit'?6.8:5.5);
    H.HP_Body_SetLinearDamping(a.id,a.type==='fruit'?2.1:2.3);
  }
  const point=new Vector3(), normal=new Vector3();
  function step(bars,nailHeight) {
    for(let i=0;i<2;i++){
      const a=gates[i], u=bars[i]*Math.PI*.5;
      a.p.set(a.p.x,.005+.042*Math.cos(u),gateZ-.042*Math.sin(u));
      a.q.set(-Math.sin(u/2),0,0,Math.cos(u/2));
      if(bars[i]>=.99) remove(a);
      else if(!a.live){pose(a); add(a);}
      else pose(a,true);
    }
    if(nailHeight<=0) remove(board);
    else {
      const y=-drop+.064-.2*(1-nailHeight);
      board.incoming.y=board.live?(y-board.p.y)/tick:0;
      board.p.y=y;
      if(!board.live){pose(board);add(board);}
      else pose(board,true);
    }
    for(const h of hands) if(h.live) pose(h,true);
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
  function impulse(a,p,v) {
    p.toArray(H.HEAPF32,base); v.toArray(H.HEAPF32,base+4);
    H._HP_Body_ApplyImpulse(a.id[0],ptr,ptr+16);
  }
  return {launch,weigh,react,velocity,impulse,hand,remove,step,dispose};
}

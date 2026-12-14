import {lanternMarsh,marshHooks} from './marsh.js';
import {marshRoute} from './valley-route.js';
import {shutter} from './shutter.js';
import {sunlight,solarTime,steamCloud} from './daylight.js';
import {createPeek} from './peek.js';
import {headlight} from './headlight.js';
import {wayside} from './wayside.js';
import {joinery} from './joinery.js';
import {skyWorld} from './sky.js';
import {station} from './station.js';
import {cargo,capacity as gemCount} from './cargo.js';
import * as T from 'three';
import {trestle,mechanism,clamp} from './construction.js';
import {throughMotion,journeyMotion,exhaust,whistle} from './traction.js';
import {fitRunningGear} from '../model/motion.js';
import {group,mesh,wagon,driver} from './art.js';
import {journeys,route,lead,sweep,layout,parked,hitch} from './route.js';
import {builds,buildRoute,buildScale} from './builds.js';

export const mineEnabled=false;
export function railway({mineStop=mineEnabled,PW,PH,group:stage,room,space,head,previewHead,marshModel,windroot,gateModel,scenery,painting,billows,daySky},engine,sfx){
 stage.updateWorldMatrix(true,false);
 const inv=stage.matrixWorld.clone().invert();
 const furniture=()=>(room.furniture?.()??[]).map(b=>new T.Box3(new T.Vector3(...b.min),new T.Vector3(...b.max)).applyMatrix4(inv));
 const eyeY=head?.getWorldPosition(new T.Vector3()).applyMatrix4(inv).y;
 const initialSpace=space?.();
 const {scale:base,y}=layout(PW,PH,initialSpace,furniture(),room.glassZ,eyeY);
 const scale=mineStop?base:buildScale(base,initialSpace,room.glassZ);
 const recent=[];
 const root=group(stage);root.position.set(0,y,room.glassZ);root.scale.setScalar(scale);
 const w=PW/scale,h=PH/scale;
 const skyHooks=scenery?[]:null;
 const moving=group(root),drive=fitRunningGear(engine);
 moving.add(engine);
 driver(engine);
 const {car,wheels}=wagon(moving);
 for(const vehicle of [engine,car])vehicle.traverse(o=>{if(o.isMesh)o.frustumCulled=false});
 const light=sunlight(engine,car);
 const sky=skyWorld(root,w,h,y/scale,painting,billows,windroot,gateModel,skyHooks,daySky,light);
 const wind=root.getObjectByName('Windroot');
 const curtain=shutter(root,w,h,y/scale,sfx);
 const windHooks=skyHooks?.slice();
 const schedule=mineStop?journeys:builds;
 const freight=mineStop?cargo(moving,car,sfx):null;
 const dock=station(moving,!!windroot);
 const link=mesh(moving,new T.BoxGeometry(.009,.009,1),new T.MeshStandardMaterial({color:0x392b24}));
 const worldToRail=new T.Matrix4(),eye=new T.Vector3();
 // A per-eye ray intersection clips only fragments behind the pane. The same
 // wagon can occupy both spaces without a material swap at its centre.
 function clip(mat,pendant=false){
   if(pendant)mat.customProgramCacheKey=()=>'lr-paper-lamp';
   mat.onBeforeCompile=shader=>{
     shader.uniforms.railInv={value:worldToRail};
     shader.uniforms.pane={value:new T.Vector3(w/2,h/2,-y/scale)};
     shader.vertexShader='varying vec3 railPos;uniform mat4 railInv;\n'+shader.vertexShader.replace('#include <project_vertex>',`
       vec4 rp=vec4(transformed,1.);
       #ifdef USE_INSTANCING
       rp=instanceMatrix*rp;
       #endif
       railPos=(railInv*modelMatrix*rp).xyz;
       #include <project_vertex>`);
     shader.fragmentShader='varying vec3 railPos; uniform mat4 railInv; uniform vec3 pane;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
       if(railPos.z<0.){
         vec3 eye=(railInv*vec4(cameraPosition,1.)).xyz;
         if(eye.z<=0.)discard;
         vec2 q=mix(eye.xy,railPos.xy,eye.z/(eye.z-railPos.z));
         if(any(greaterThan(abs(q-vec2(0.,pane.z)),pane.xy)))discard;
       }
       #include <clipping_planes_fragment>`);
     if(mat!==halo.material)light.moving(shader,pendant);
   };
 }
 const capacity=1000;
 function batch(geo,color,n=capacity,lit=true){
   const mat=lit?new T.MeshStandardMaterial({color}):new T.MeshBasicMaterial({color});
   const o=new T.InstancedMesh(geo,mat,n);o.frustumCulled=false;moving.add(o);return o;
 }
 const outside=joinery(batch);
 const inside={
   sleepers:batch(new T.BoxGeometry(.128,.014,.017),0x401f18),
   plates:batch(new T.BoxGeometry(.016,.002,.014),0x372e2a,capacity*2),
   screws:batch(new T.CircleGeometry(.00235,6).rotateX(-Math.PI/2).translate(0,.0015,0),0xd89743,capacity*2),
   rails:batch(new T.BoxGeometry(.0053,.009,1),0x897975,capacity*2)
 };
 const guides=batch(new T.BoxGeometry(.005,.005,1),0x36cfff,capacity*2,false);
 const ghost=batch(new T.BoxGeometry(.127,.003,.008),0x158bed,capacity,false);
 const pulse=batch(new T.BoxGeometry(.14,.006,.018),0xffc445,12,false);

 const beacon=mesh(moving,new T.SphereGeometry(.019,14,10),new T.MeshBasicMaterial({color:0xffdf69}));
 // Rotating volumetric puffs share one instanced draw.
 const steam=batch(steamCloud(),0xffffff,48,false);
 steam.material.vertexColors=true;steam.material.transparent=true;steam.material.opacity=.83;steam.material.depthWrite=false;
 // Soft lights use per-eye billboards.
 const halo=batch(new T.PlaneGeometry(2,2),0xffbe59,192,false);
 Object.assign(halo.material,{transparent:true,depthWrite:false,blending:T.AdditiveBlending});
 halo.count=0;
 const lamp=engine.getObjectByName('Headlamp'),lampPos=new T.Vector3();
 const marsh=lanternMarsh(root,marshModel,billows,engine,car,lampPos);
 const animateWayside=wayside(batch,scenery,skyHooks),hooks=[];
 const bridge=trestle(batch,!!scenery),sounds=mechanism(sfx);
 const sparks=batch(new T.OctahedronGeometry(.0027),0xffd764,360,false);
 sparks.count=0;
 const clouds=[],stack=engine.getObjectByName('Exhaust'),pipe=engine.getObjectByName('Whistle');
 const previousStack=new T.Vector3(),tip=new T.Vector3();
 function puff(p,side=0,small=false){
   clouds.push({p:p.clone(),age:0,side,small,seed:elapsed*7.31});
 }
 function signal(short){
   whistle(sfx,short);
   puff(pipe.position.clone().applyQuaternion(engine.quaternion).add(engine.position),0,true);
 }
 moving.traverse(o=>{if(o.material&&!o.material.userData.mineInterior)clip(o.material,o.name==='Wayside Pendant')});
 const trackMeshes=[...Object.values(outside),...Object.values(inside)];
 for(const o of trackMeshes)light.track(o.material);
 const illuminate=headlight(trackMeshes,lampPos,true);
 const clipGlow=halo.material.onBeforeCompile;
 halo.material.onBeforeCompile=shader=>{
   clipGlow(shader);
   shader.vertexShader='varying vec2 puffUV;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
     puffUV=position.xy;
     mat3 eyeAxes=mat3(modelViewMatrix);
     vec3 transformed=position.x*vec3(eyeAxes[0].x,eyeAxes[1].x,eyeAxes[2].x)
                     +position.y*vec3(eyeAxes[0].y,eyeAxes[1].y,eyeAxes[2].y);
     transformed/=max(.001,length(eyeAxes[0]));
   `);
   shader.fragmentShader='varying vec2 puffUV;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
     diffuseColor.a*=1.-smoothstep(.12,1.,length(puffUV));
     #include <opaque_fragment>
   `);
 };

 function glow(x,y,z,r){
   if(halo.count>=halo.instanceMatrix.count)return;
   dummy.position.set(x,y,z);dummy.scale.setScalar(r);dummy.rotation.set(0,0,0);dummy.updateMatrix();
   halo.setMatrixAt(halo.count++,dummy.matrix);
 }
 function lights(dusk,dtFrame){
   halo.count=0;
   freight?.draw(state,timer,elapsed,glow,dtFrame,path.pickup-distance);
   const charge=freight?state.unloaded:gemCount*T.MathUtils.smoothstep(distance,path.room,path.drop);
   const power=dock(state,timer,elapsed,glow);
   lampPos.copy(lamp.position);lampPos.z+=.008;
   lampPos.applyQuaternion(engine.quaternion).add(engine.position);
   if(marsh.land.visible)marsh.animate(dtFrame,dusk,glow,charge);
   else sky(dtFrame,dusk,power,glow,engine.position,state.phase==='return'?timer:0,charge);
   glow(lampPos.x,lampPos.y,lampPos.z,.035);
   illuminate(path,distance,Math.max(light.night.value,state.route.bridge==='suspension'?.7:0));
   animateWayside(path.spec.bridge?bridge.fixtures:hooks,path.spec.bridge?bridge.starts:starts,
     elapsed,dtFrame,engine.position,glow);
   // Amber studs pick out the upper deck at each overpass.
   for(let i=path.spec.bays;i<bridge.points.length;i+=2){
     if(bridge.starts[i]===null||elapsed<bridge.starts[i]+.34)continue;
     const p=bridge.points[i];
     glow(p.x,p.y-.055,p.z,.045);
   }
   if(state.route.bridge==='suspension'){
     for(const {p,i} of bridge.lamps){
       if(bridge.starts[i]!==null&&elapsed>bridge.starts[i]+.32)glow(p.x,p.y,p.z,.063);
     }
     for(let i=0;i<34;i++){
       const t=elapsed*.55+i*13.7;
       glow(.54*Math.sin(i*34)+.03*Math.cos(t),.13+.19*Math.cos(i*3)+.035*Math.sin(t),
         .45+.36*Math.sin(i*8)+.075*Math.sin(t*.71),.0035+.0025*Math.cos(t*2));
     }
   }
   halo.material.opacity=.34+.25*dusk;
 }
 const tone=new T.Color(),dummy=new T.Object3D(),state={world:'Windroot',phase:'build',deliveries:0,round:1,built:0,total:0,beams:0};
 const starts=[];
 const peek=freight?createPeek(stage,root,freight.portalCentre,state,sfx):null;
 let path,segments,points,builder,distance=parked,odometer=parked,elapsed=0,timer=0,dirty=true,assist=0,lastHands=new Map();
 let release=0,passTime=0,through,motion;
 let lastStart=-1,beamSweep;
 function beginBuild(){
   phase(!path?'waiting':bridge.points.length?'bridge':'build');
 }
 function plan(preview=false){
   stage.updateWorldMatrix(true,false);
   inv.copy(stage.matrixWorld).invert();
   const view=head?.getWorldPosition(new T.Vector3()).applyMatrix4(inv).sub(root.position).divideScalar(scale);
   const wet=Math.floor((state.round-1)/2)%2===1;
   state.world=wet?'Lantern Marsh':'Windroot';
   wind.visible=!wet;marsh.land.visible=wet;
   if(skyHooks)skyHooks.splice(0,skyHooks.length,...(wet?marshHooks:windHooks));
   const context={space:space?.(),boxes:furniture(),scale,y,glass:room.glassZ,eye:view};
   const index=(state.round-1)%schedule.length,world=wet?marshRoute:undefined;
   if(freight)path=route(index,context,world);
   else{
     const result=buildRoute(index,context,world,preview?[]:recent);
     state.planner=result.diagnostics;
     path=result.path;
     // Never offer hand targets through a known obstruction. A later scan
     // can reopen the route, but a live blueprint stays locked until return.
     if(!path){
       moving.visible=false;points=[];segments=[];dirty=true;
       Object.assign(state,{route:null,roomLength:0,total:0,built:0,bridges:0,beamCount:0,beams:0});
       bridge.reset({spec:{}});
       return;
     }
     if(preview)recent.length=0;
     recent.push(path.spec.name);
     if(recent.length>4)recent.shift();
     through=throughMotion(path.length,path.drop-parked);
     passTime=0;
   }
   moving.visible=true;
   state.roomLength=path.room*scale;
   state.route=path.spec;
   freight?.reset(state,path,(eyeY-y)/scale);
   points=[];segments=[];
   function fill(a,b,build){
     const n=Math.ceil((b-a)/.033);
     for(let i=0;i<n;i++){
       const s=a+(b-a)*(i+.5)/n,p=path.at(s);
       const first=path.at(a+(b-a)*i/n),last=path.at(a+(b-a)*(i+1)/n);
       const angle=Math.atan2(last.x-first.x,last.z-first.z);
       const idx=build?points.push(p)-1:-1;
       const pitch=-Math.asin((last.y-first.y)/first.distanceTo(last));
       function offset(t,side){
         const normal=path.at(t+.001).sub(path.at(t-.001));
         return path.at(t).add(new T.Vector3(normal.z,0,-normal.x).setLength(.04*side));
       }
       const pair=[-1,1].map(sign=>{
         const u=offset(a+(b-a)*i/n,sign),v=offset(a+(b-a)*(i+1)/n,sign);
         const len=u.distanceTo(v);
         return {mid:u.clone().lerp(v,.5),len:len+.0015,yaw:Math.atan2(v.x-u.x,v.z-u.z),tilt:-Math.asin((v.y-u.y)/len)};
       });
       segments.push({p,angle,pitch,pair,idx,s});
     }
   }
   fill(0,lead,false);fill(lead,path.room-lead,true);fill(path.room-lead,path.length,false);
   hooks.length=0;
   if(!path.spec.bridge){
     for(const fraction of [.29,.71]){
       const i=Math.floor(points.length*fraction);
       const p=points[i].clone();
       p.y-=.02;
       hooks.push({i,p,kind:'pendant',size:.8});
     }
   }
   starts.length=0;lastStart=-1;state.beams=0;
   sounds.reset();
   bridge.reset(path);
   state.beamCount=bridge.points.length;
   state.bridges=path.spans.length+(path.spec.bridge?1:0);
   beamSweep=sweep(bridge.points);
   bridge.draw(elapsed);
   builder=sweep(points);state.total=points.length;state.built=0;dirty=true;
 }
 plan();beginBuild();
 function place(o,x,y,z,a=0,sz=1,sx=1,roll=0,pitch=0){
   dummy.position.set(x,y,z);dummy.rotation.set(pitch,a,roll,'YXZ');dummy.scale.set(sx,1,sz);dummy.updateMatrix();
   o.setMatrixAt(o.count++,dummy.matrix);
 }
 function tracks(){
   const pools=[guides,ghost,...Object.values(inside),...Object.values(outside)];
   for(const o of pools)o.count=0;
   sparks.count=0;
   let animating=false;
   for(const {p,angle,pitch,pair,idx,s} of segments){
     const {sleepers,plates,screws,rails}=s<path.room?outside:inside;
     const age=idx<0?1:starts[idx]===undefined?-1:elapsed-starts[idx];
     const done=age>=0;
     if(idx>=0&&starts[idx]!==undefined&&age<.56)animating=true;
     const fall=clamp(age/.17),rise=1-fall*fall;
     const flip=Math.sin(s*457)>0?Math.PI:0;
     const lay=1-Math.pow(1-clamp((age-.16)/.18),2);
     const pin=clamp((age-.26)/.11);
     const bounce=age>.17&&age<.26?.005*Math.sin((age-.17)*Math.PI/.09):0;
     if(age>=.36&&age<.56){
       const t=age-.36;
       for(let i=0;i<5&&sparks.count<sparks.instanceMatrix.count;i++){
         const a=idx*13+i*2.4;
         place(sparks,p.x+.04*Math.cos(angle)*(i%2?1:-1)+.23*t*Math.sin(a),
           p.y+.004+t*(.54+.12*Math.cos(a)-2.9*t),p.z-.04*Math.sin(angle)*(i%2?1:-1)+.24*t*Math.cos(a),a,1-t*4,1-t*4);
       }
     }
     if(done)sleepers.setColorAt(sleepers.count,tone.setScalar(.63+.51*Math.cos(s*122)**2));
     if(done)place(sleepers,p.x,p.y-.015+rise*.069+bounce,p.z,angle+flip+rise*.36,1,.48+.52*fall,rise*.27,flip?-pitch:pitch);
     else place(ghost,p.x,p.y-.015,p.z,angle,1,1,0,pitch);

     for(const sign of [-1,1]){
       const dx=.04*sign*Math.cos(angle),dz=-.04*sign*Math.sin(angle);
       if(fall===1&&p.z> -3.6){
         place(plates,p.x+dx,p.y-.007+bounce,p.z+dz,angle,1,1,0,pitch);
         if(pin>0){
           const seat=1.19;
           place(screws,p.x+dx*seat,p.y-.0043+.043*(1-pin*pin),
             p.z+dz*seat,angle+sign*(1-pin)*Math.PI,1,1,0,pitch);
         }
       }
       const {mid,len,yaw,tilt}=pair[sign<0?0:1];
       if(lay<1)place(guides,mid.x,mid.y-.004,mid.z,yaw,len,1,0,tilt);
       if(lay>0){
         // Feed the rail from one joint, with a short outward cant before seating.
         const feed=len*(lay-1)*.5,slide=.021*(1-lay)*sign;
         place(rails,mid.x+feed*Math.sin(yaw)*Math.cos(tilt)+slide*Math.cos(yaw),
           mid.y-.004+.018*(1-lay)+bounce-feed*Math.sin(tilt),
           mid.z+feed*Math.cos(yaw)*Math.cos(tilt)-slide*Math.sin(yaw),
           yaw,len*lay,1,sign*(1-lay)*.46,tilt);
       }
     }
   }
   for(const o of pools)o.instanceMatrix.needsUpdate=true;
   if(inside.sleepers.instanceColor)inside.sleepers.instanceColor.needsUpdate=true;
   if(outside.sleepers.instanceColor)outside.sleepers.instanceColor.needsUpdate=true;
   sparks.instanceMatrix.needsUpdate=true;dirty=animating;
 }
 tracks();
 const rear=new T.Vector3(),front=new T.Vector3(),forward=new T.Vector3(0,0,1);
 function train(){
   path.pose(engine,distance,.086);
   path.pose(car,distance-hitch,.115);
   drive(odometer,release);
   for(const axle of wheels)axle.rotation.x=odometer/.021;
   rear.set(0,.046,-.155).applyQuaternion(engine.quaternion).add(engine.position);
   front.set(0,.046,.1075).applyQuaternion(car.quaternion).add(car.position);
   link.position.lerpVectors(rear,front,.5);
   link.scale.z=rear.distanceTo(front)+.008;
   link.quaternion.setFromUnitVectors(forward,front.sub(rear).normalize());
 }
 if(path)train();
 function phase(name){motion=null;state.phase=name;timer=0;lastHands.clear();assist=0}
 function readHands(hands,holder){
   const samples=[];
   if(head)head.getWorldPosition(eye).applyMatrix4(worldToRail);
   for(const hand of hands){
     const source=hand.shape?.palm??(hand.hand?null:hand);
     const loading=state.phase==='loading';
     if(!source||(!loading&&hand.shape?.curl>.76))continue;
     const p=new T.Vector3(source.x,source.y,source.z).sub(root.position).divideScalar(scale);
     const tip=loading&&(hand.shape?.tip??(hand.hand===false?source:null));
     if(tip){
       samples.push({id:hand.id,p,manual:true,tip:new T.Vector3().copy(tip).sub(root.position).divideScalar(scale),
         pinch:hand.shape?.pinch??(hand.active?1:0),grab:holder===hand.id,buzz:hand.buzz});
     }else samples.push({id:hand.id,p,manual:!hand.assist});
   }
   return samples;
 }
 function update(dt,hands,holder){
   if(state.phase==='loading'){
     const returning=state.inside;
     const available=!state.holding&&state.cargo===state.released&&state.cargo<gemCount&&!space?.()?.tooClose;
     if(peek.update(head??previewHead,dt,available)){
       state.pickup=null;
       return;
     }
     if(returning)freight.forgetHands();
   }
   elapsed+=dt;timer+=dt;
   root.updateWorldMatrix(true,false);worldToRail.copy(root.matrixWorld).invert();

   if(state.phase==='waiting'){
     if(timer>=.5){plan();beginBuild();if(path){tracks();train()}}
     return;
   }
   const old=odometer,run=state.phase;
   if(run==='approach'||run==='lap'||run==='return'){
     const initial=run==='approach'?parked:run==='lap'?path.pickup:path.drop;
     const limit=run==='approach'?path.pickup:run==='lap'?path.drop:path.length+parked;
     if(run==='return'&&timer-dt<1.55&&timer>=1.55){
       // Two distant answering notes, only once the departure whistle has faded.
       const wet=marsh.land.visible;
       for(const [at,f] of [[0,wet?523:988],[.37,wet?784:1318]]){
         sfx.tone({f,at,a:.018,d:1.48,peak:.037});
         sfx.tone({f:f*2.72,at,a:.004,d:.43,peak:.011});
       }
     }
     if(freight)motion??=journeyMotion(run,initial,limit,path.room);
     const next=freight?initial+motion(timer):parked+through(timer+passTime);
     odometer+=next-distance;
     distance=next;
     if(distance>=limit-1e-10){
       if(run==='return'){
         // Both vehicles are inside the wall before the room route changes.
         distance=parked;
         if(state.round%2===0)phase('shutter');
         else{state.round++;plan();beginBuild()}
       }else if(!freight){
         passTime=timer;
         state.deliveries++;
         phase('return');
       }else{
         phase(run==='approach'?'loading':'unloading');
         if(run==='approach'){
           state.sand=freight.trayCentre.clone().multiplyScalar(scale).add(root.position);
           state.wagon=path.at(path.pickup-hitch).add(new T.Vector3(0,.16,0)).multiplyScalar(scale).add(root.position);
         }
         sfx.tone({f:880,d:.48,peak:.056});
       }
     }
   }else if(run==='shutter'){
     if(curtain(timer,()=>{
       state.round++;plan();bridge.draw(elapsed);
       light.update.phase=marsh.land.visible?.68:0;
     }))beginBuild();
   }else if(run==='loading'){
     if(freight.load(state,timer,readHands(hands,holder),head?eye:null,scale,dt)){
       phase('lap');signal(true);
     }
   }else if(run==='unloading'){
     if(freight.unload(state,timer)){
       state.deliveries++;
       phase('celebrate');sfx.success();
     }
   }else if(run==='celebrate'){
     if(timer>=.86&&timer-dt<.86)sfx.tone({type:'sine',f:1568,d:.76,peak:.064});
     if(timer>=1.16){phase('return');signal(true)}
   }else if(state.phase==='settle'){
     if(bridge.settled(elapsed)){phase('build');sfx.tone({f:659,d:.34,peak:.07})}
   }else if(state.phase==='fasten'){
     if(elapsed>=lastStart+.4){phase('gold');sfx.success()}
   }else if(state.phase==='gold'&&timer-dt<.62&&timer>=.62){
     signal(false);
   }else if(state.phase==='build'||state.phase==='bridge'){
     const spanning=state.phase==='bridge';
     const targets=spanning?bridge.points:points,work=spanning?beamSweep:builder;
     const samples=readHands(hands),now=new Map();
     let travel=0;
     for(const {id,p} of samples){
       if(spanning){
         const nearest=targets.reduce((a,b)=>a.distanceToSquared(p)<b.distanceToSquared(p)?a:b);
         if(p.y>=nearest.y-.23&&p.y<=nearest.y+(path.spec.bridge==='suspension'?.28:.06))p.y=nearest.y;
       }
       // Short strokes above a reachable part of the guide can finish a distant end.
       const prev=lastHands.get(id);
       // Forward strokes near the chest also operate the distant guide.
       const remote=head&&Math.abs(p.x-eye.x)*scale<.38&&(eye.z-p.z)*scale>.16&&
         (eye.z-p.z)*scale<.55&&(eye.y-p.y)*scale>.14&&(eye.y-p.y)*scale<.58;
       if(prev&&(remote||targets.some(q=>q.distanceTo(p)<.18))){
         const d=prev.distanceTo(p);if(d*scale>.0025&&d<.18&&(!remote||Math.abs(p.x-prev.x)>.002))travel=Math.max(travel,d);
       }
       now.set(id,p);
     }
     lastHands=now;
     const before=work.count;
     work.step(samples,dt);
     if(timer>1.3&&travel){
       const unit=spanning?.114:.044;
       assist+=travel*Math.max(1.5,path.room/2.3);const n=Math.floor(assist/unit);work.assist(n);assist-=n*unit;
     }
     if(work.count!==before){
       if(spanning){
         state.beams=work.count;
         bridge.claim(work.made,elapsed,sounds);
         if(work.count===targets.length)phase('settle');
       }else{
         state.built=work.count;dirty=true;
         for(let i=0;i<points.length;i++)if(work.made[i]&&starts[i]===undefined){
           starts[i]=lastStart=Math.max(lastStart+Math.min(.026,1.5/points.length),elapsed);
           sounds.cue(lastStart+.17,'wood',i);
           sounds.cue(lastStart+.37,'steel',i);
         }
         if(state.built===state.total)phase('fasten');
       }
     }
   }else if(run==='gold'&&timer>1.15){
     phase(freight?'approach':'lap');
   }
   if(!path){
     if(dirty)tracks();
     beacon.visible=false;
     return;
   }
   sounds.update(elapsed);
   if(state.phase==='bridge'||state.phase==='settle'||(state.phase==='build'&&timer===0))bridge.draw(elapsed);
   if(dirty)tracks();
   guides.visible=ghost.visible=state.phase!=='shutter';
   pulse.count=0;
   if(state.phase==='gold'){
     const s=timer/1.15*path.room;
     for(const seg of segments)if(seg.s<=s&&seg.s>s-.24){
       place(pulse,seg.p.x,seg.p.y-.004,seg.p.z,seg.angle,1,1,0,seg.pitch);
     }
     pulse.instanceMatrix.needsUpdate=true;
   }
   const timberMode=state.phase==='bridge'||state.phase==='settle';
   guides.material.color.setHex(timberMode?0x37798f:0x36cfff);
   ghost.material.color.setHex(timberMode?0x296479:0x158bed);
   beacon.visible=state.phase==='bridge'||state.phase==='build'||state.phase==='gold';
   if(beacon.visible){
     beacon.position.copy(state.phase==='bridge'?bridge.points[beamSweep.made.indexOf(false)]:state.phase==='gold'?path.at(timer/1.15*path.room):points[builder.made.indexOf(false)]);
     beacon.position.y+=.022+.008*Math.sin(elapsed*5);
   }
   const rolling=['approach','lap','return'].includes(state.phase);
   const opening=rolling||(state.phase==='gold'&&timer>.88);
   release=clamp(release+(opening?1:-1)*dt*5);
   previousStack.copy(stack.position).applyQuaternion(engine.quaternion).add(engine.position);
   train();
   const sun=state.phase==='shutter'&&timer<.91?1:solarTime(state.phase,distance,path.room,path.drop,path.length);
   const target=marsh.land.visible?.68+sun*.32:sun;
   const twilight=light.update(dt,target);
   lights(twilight,dt);
   tip.copy(stack.position).applyQuaternion(engine.quaternion).add(engine.position);
   const speed=(odometer-old)/Math.max(.00001,dt);
   exhaust(old,odometer,(beat,fraction)=>{
     const p=previousStack.clone().lerp(tip,fraction);
     // Merge alternating beats at scenic speed. Keep wheel timing while
     // letting the sound fall away towards the distant ridge.
     if(speed>.55 && beat%2)return;
     const volume=(.21+.79*clamp((p.z+2.65)/2.85))*(beat%2?.79:1);
     const d=Math.max(.059,.24-.24*speed);
     sfx.noise({f:880-55*beat,f2:285,d,peak:.094*volume});
     sfx.tone({f:139,f2:64,d:d*.77,peak:.035*volume});
     puff(p);
   });
   if(!rolling&&Math.floor(elapsed*1.45)!==Math.floor((elapsed-dt)*1.45))puff(tip,0,true);
   if(!rolling&&odometer>old){
     sfx.noise({f:2400,f2:680,a:.045,d:.57,peak:.065});
     for(const side of [-1,1]){
       puff(new T.Vector3(side*.05,.034,.122).applyQuaternion(engine.quaternion).add(engine.position),side);
     }
   }
   steam.count=0;
   for(const c of clouds){
     c.age+=dt;if(c.age>1.04)continue;
     const u=c.age/1.04;
     dummy.position.copy(c.p);
     dummy.position.x+=c.side?.128*c.side*(1-(1-u)**3):u*(.062+.03*Math.sin(c.seed));
     dummy.position.y+=(1-(1-u)**1.45)*(c.side?.058:c.small?.13:.21);
     dummy.position.z+=.027*u*Math.cos(c.seed);
     // A few late motes catch the sun after the steam breaks up.
     if(!c.small&&!c.side&&Math.sin(c.seed)>.42&&u>.35){
       const {x,y,z}=dummy.position;
       glow(x+.054*u,y-.04,z+.033*u,.009*Math.sin(Math.PI*(u-.35)/.65));
     }
     dummy.scale.setScalar((c.small?.024:.052)*(.19+.81*Math.sin(Math.PI*u))*(1-u**5));dummy.rotation.set(.16*u,c.seed+.6*u,0);dummy.updateMatrix();
     steam.setMatrixAt(steam.count++,dummy.matrix);
   }
   while(clouds[0]?.age>1.04)clouds.shift();
   steam.instanceMatrix.needsUpdate=true;
   halo.instanceMatrix.needsUpdate=true;
 }
 // Desktop preview only. Keep the stationary train and the locked pane.
 function previewRoute(round){
   if(!['build','bridge'].includes(state.phase)||!schedule[round-1])return;
   state.round=round;plan(true);tracks();
   beginBuild();
 }
 if(path)lights(0,0);
 return {state,update,root,hall:peek?.hall,portalCentre:freight?.portalCentre,trayCentre:freight?.trayCentre,previewRoute,get points(){return state.phase==='bridge'?bridge.points:points},dispose(){daySky?.dispose();root.traverse(o=>{if(o.isInstancedMesh)o.dispose()})}};
}

import {station} from './station.js';
import {cargo} from './cargo.js';
import * as T from 'three';
import {trestle,mechanism,clamp} from './construction.js';
import {travel,exhaust,whistle,speedFor} from './traction.js';
import {fitRunningGear} from '../model/motion.js';
import {group,mesh,wagon,valley,driver} from './art.js';
import {journeys,route,lead,sweep,layout,parked,hitch} from './route.js';

export function railway({PW,PH,group:stage,room,space,head,painting},engine,sfx){
 stage.updateWorldMatrix(true,false);
 const inv=stage.matrixWorld.clone().invert();
 const boxes=(room.furniture?.()??[]).map(b=>new T.Box3(new T.Vector3(...b.min),new T.Vector3(...b.max)).applyMatrix4(inv));
 const {scale,y}=layout(PW,PH,space?.(),boxes,room.glassZ);
 const root=group(stage);root.position.set(0,y,room.glassZ);root.scale.setScalar(scale);
 const w=PW/scale,h=PH/scale;
 const animateValley=valley(root,w,h,y/scale,painting);
 const moving=group(root),drive=fitRunningGear(engine);
 moving.add(engine);
 driver(engine);
 const {car,wheels}=wagon(moving);
 const freight=cargo(moving,car,sfx),dock=station(moving);
 const link=mesh(moving,new T.BoxGeometry(.009,.009,1),new T.MeshStandardMaterial({color:0x392b24}));
 const worldToRail=new T.Matrix4(),eye=new T.Vector3();
 // A per-eye ray intersection clips only fragments behind the pane. The same
 // wagon can occupy both spaces without a material swap at its centre.
 function clip(mat){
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
   };
 }
 const capacity=480;
 function batch(geo,color,n=capacity,lit=true){
   const mat=lit?new T.MeshStandardMaterial({color}):new T.MeshBasicMaterial({color});
   const o=new T.InstancedMesh(geo,mat,n);o.frustumCulled=false;moving.add(o);return o;
 }
 const sleepers=batch(new T.BoxGeometry(.145,.014,.02),0x62321d);
 const plates=batch(new T.BoxGeometry(.018,.002,.014),0x453c38,capacity*2);
 // A buried fastener only needs its hexagonal head.
 const screws=batch(new T.CircleGeometry(.00235,6).rotateX(-Math.PI/2).translate(0,.0015,0),0xd89743,capacity*2);
 const rails=batch(new T.BoxGeometry(.006,.009,1),0xbbb4ac,capacity*2);
 rails.material.metalness=.63;rails.material.roughness=.34;
 const guides=batch(new T.BoxGeometry(.005,.005,1),0x36cfff,capacity*2,false);
 const ghost=batch(new T.BoxGeometry(.127,.003,.008),0x158bed,capacity,false);
 const pulse=batch(new T.BoxGeometry(.14,.006,.018),0xffc445,12,false);

 const beacon=mesh(moving,new T.SphereGeometry(.019,14,10),new T.MeshBasicMaterial({color:0xffdf69}));
 // Per-eye billboard. The radial falloff is procedural, so the plume
 // needs neither a texture fetch nor one draw call per puff.
 const steam=batch(new T.PlaneGeometry(2,2),0xfff9ea,48,false);
 steam.material.transparent=true;steam.material.opacity=.63;steam.material.depthWrite=false;
 // Soft lights share one draw and use the same stereo billboarding as the steam.
 const halo=batch(new T.PlaneGeometry(2,2),0xffb748,80,false);
 Object.assign(halo.material,{transparent:true,depthWrite:false,blending:T.AdditiveBlending});
 halo.count=0;
 const lamp=engine.getObjectByName('Headlamp'),lampPos=new T.Vector3();
 const bridge=trestle(batch),sounds=mechanism(sfx);
 const sparks=batch(new T.OctahedronGeometry(.0027),0xffd764,360,false);
 sparks.count=0;
 const clouds=[],stack=engine.getObjectByName('Exhaust'),pipe=engine.getObjectByName('Whistle');
 const previousStack=new T.Vector3(),tip=new T.Vector3();
 function puff(p,side=0,small=false){
   clouds.push({p:p.clone(),age:0,side,small});
 }
 function signal(short){
   whistle(sfx,short);
   puff(pipe.position.clone().applyQuaternion(engine.quaternion).add(engine.position),0,true);
 }
 moving.traverse(o=>{if(o.material)clip(o.material)});
 const clipSteam=steam.material.onBeforeCompile;
 steam.material.onBeforeCompile=shader=>{
   clipSteam(shader);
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
 halo.material.onBeforeCompile=steam.material.onBeforeCompile;
 function glow(x,y,z,r){
   dummy.position.set(x,y,z);dummy.scale.setScalar(r);dummy.rotation.set(0,0,0);dummy.updateMatrix();
   halo.setMatrixAt(halo.count++,dummy.matrix);
 }
 function lights(dusk,dtFrame){
   halo.count=0;
   freight.draw(state,timer,elapsed,glow,dtFrame);
   const power=dock(state,timer,elapsed,glow);
   animateValley(dtFrame,dusk,power);
   lampPos.copy(lamp.position);lampPos.z+=.008;
   lampPos.applyQuaternion(engine.quaternion).add(engine.position);
   glow(lampPos.x,lampPos.y,lampPos.z,.035);
   if(dusk){
     for(const {p,i} of bridge.lamps){
       if(bridge.starts[i]!==null&&elapsed>bridge.starts[i]+.32)glow(p.x,p.y,p.z,.063);
     }
     for(let i=0;i<34;i++){
       const t=elapsed*.55+i*13.7;
       glow(.54*Math.sin(i*34)+.03*Math.cos(t),.13+.19*Math.cos(i*3)+.035*Math.sin(t),
         .45+.36*Math.sin(i*8)+.075*Math.sin(t*.71),.0035+.0025*Math.cos(t*2));
     }
   }
   halo.material.opacity=.27+.32*dusk;
   halo.instanceMatrix.needsUpdate=true;
 }
 const tone=new T.Color(),dummy=new T.Object3D(),state={phase:'build',deliveries:0,round:1,built:0,total:0,beams:0};
 const starts=[];
 let path,segments,points,builder,distance=parked,odometer=parked,elapsed=0,timer=0,dirty=true,assist=0,lastHands=new Map();
 let release=0;
 let lastStart=-1,beamSweep;
 function beginBuild(){
   phase(bridge.points.length?'bridge':'build');
 }
 function plan(){
   path=route((state.round-1)%journeys.length);
   state.route=path.spec;
   freight.reset(state,path);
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
   starts.length=0;lastStart=-1;state.beams=0;
   bridge.reset(path);
   beamSweep=sweep(bridge.points);
   bridge.draw(elapsed);
   builder=sweep(points);state.total=points.length;state.built=0;dirty=true;
 }
 plan();
 function place(o,x,y,z,a=0,sz=1,sx=1,roll=0,pitch=0){
   dummy.position.set(x,y,z);dummy.rotation.set(pitch,a,roll,'YXZ');dummy.scale.set(sx,1,sz);dummy.updateMatrix();
   o.setMatrixAt(o.count++,dummy.matrix);
 }
 function tracks(){
   const pools=[sleepers,rails,guides,ghost,plates,screws];
   for(const o of pools)o.count=0;
   sparks.count=0;
   let animating=false;
   for(const {p,angle,pitch,pair,idx,s} of segments){
     const age=idx<0?1:starts[idx]===undefined?-1:elapsed-starts[idx];
     const done=age>=0;
     if(idx>=0&&starts[idx]!==undefined&&age<.56)animating=true;
     const fall=clamp(age/.17),rise=1-fall*fall;
     const lay=1-Math.pow(1-clamp((age-.16)/.18),2);
     const pin=clamp((age-.26)/.11);
     const bounce=age>.17&&age<.26?.005*Math.sin((age-.17)*Math.PI/.09):0;
     if(age>=.36&&age<.56){
       const t=age-.36;
       for(let i=0;i<5;i++){
         const a=idx*13+i*2.4;
         place(sparks,p.x+.04*Math.cos(angle)*(i%2?1:-1)+.23*t*Math.sin(a),
           p.y+.004+t*(.54+.12*Math.cos(a)-2.9*t),p.z-.04*Math.sin(angle)*(i%2?1:-1)+.24*t*Math.cos(a),a,1-t*4,1-t*4);
       }
     }
     if(done)sleepers.setColorAt(sleepers.count,tone.setScalar(.67+.31*Math.cos(s*122)**2));
     if(done)place(sleepers,p.x,p.y-.015+rise*.069+bounce,p.z,angle,1,.48+.52*fall,rise*.27,pitch);
     else place(ghost,p.x,p.y-.015,p.z,angle,1,1,0,pitch);

     for(const sign of [-1,1]){
       const dx=.04*sign*Math.cos(angle),dz=-.04*sign*Math.sin(angle);
       if(fall===1){
         place(plates,p.x+dx,p.y-.007,p.z+dz,angle,1,1,0,pitch);
         if(pin>0)place(screws,p.x+dx*1.17,p.y-.005+.043*(1-pin*pin),p.z+dz*1.17,angle,1,1,0,pitch);
       }
       const {mid,len,yaw,tilt}=pair[sign<0?0:1];
       if(lay<1)place(guides,mid.x,mid.y-.004,mid.z,yaw,len,1,0,tilt);
       if(lay>0)place(rails,mid.x,mid.y-.004+.018*(1-lay),mid.z,yaw,len*lay,1,0,tilt);
     }
   }
   for(const o of pools)o.instanceMatrix.needsUpdate=true;
   sleepers.instanceColor.needsUpdate=true;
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
 train();
 function phase(name){state.phase=name;timer=0;lastHands.clear();assist=0}
 function readHands(hands){
   const samples=[];
   if(head)head.getWorldPosition(eye).applyMatrix4(worldToRail);
   for(const hand of hands){
     const source=hand.shape?.palm??(hand.hand?null:hand);
     if(!source||hand.shape?.curl>.76)continue;
     const p=new T.Vector3(source.x,source.y,source.z).sub(root.position).divideScalar(scale);
     samples.push({id:hand.id,p});
   }
   return samples;
 }
 function update(dt,hands){
   elapsed+=dt;timer+=dt;
   root.updateWorldMatrix(true,false);worldToRail.copy(root.matrixWorld).invert();
   const dusk=state.route.bridge==='suspension'?1:0;
   const old=odometer,run=state.phase;
   if(run==='approach'||run==='lap'||run==='return'){
     const initial=run==='approach'?parked:run==='lap'?path.pickup:path.drop;
     const limit=run==='approach'?path.pickup:run==='lap'?path.drop:path.length+parked;
     const next=initial+travel(timer,limit-initial,speedFor(run));
     odometer+=next-distance;
     distance=next;
     if(distance>=limit-1e-10){
       if(run==='return'){
         // Both vehicles are inside the wall before the room route changes.
         state.round++;distance=parked;plan();beginBuild();
       }else{
         phase(run==='approach'?'loading':'unloading');
         sfx.tone({f:880,d:.48,peak:.056});
       }
     }
   }else if(run==='loading'){
     if(freight.load(state,timer,readHands(hands),head?eye:null,scale,dt)){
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
         const nearest=targets.reduce((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)<Math.hypot(b.x-p.x,b.z-p.z)?a:b);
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
       assist+=travel*1.5;const n=Math.floor(assist/unit);work.assist(n);assist-=n*unit;
     }
     if(work.count!==before){
       if(spanning){
         state.beams=work.count;
         bridge.claim(work.made,elapsed);
         sounds.cue(elapsed+.08,'beam',work.count);
         sounds.cue(elapsed+.26,'steel',work.count);
         if(work.count===targets.length)phase('settle');
       }else{
         state.built=work.count;dirty=true;
         for(let i=0;i<points.length;i++)if(work.made[i]&&starts[i]===undefined){
           starts[i]=lastStart=Math.max(lastStart+.026,elapsed);
           sounds.cue(lastStart+.17,'wood',i);
           sounds.cue(lastStart+.37,'steel',i);
         }
         if(state.built===state.total)phase('fasten');
       }
     }
   }else if(run==='gold'&&timer>1.15){
     phase('approach');
   }
   sounds.update(elapsed);
   if(state.phase==='bridge'||state.phase==='settle'||(state.phase==='build'&&timer===0))bridge.draw(elapsed);
   if(dirty)tracks();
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
   lights(dusk,dt);
   tip.copy(stack.position).applyQuaternion(engine.quaternion).add(engine.position);
   const speed=(odometer-old)/Math.max(.00001,dt);
   exhaust(old,odometer,(beat,fraction)=>{
     const p=previousStack.clone().lerp(tip,fraction);
     // Merge alternating beats at scenic speed. Keep wheel timing while
     // letting the sound fall away towards the distant ridge.
     if(speed>.92 && beat%2)return;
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
     c.age+=dt;if(c.age>.8)continue;
     const u=c.age/.8;
     dummy.position.copy(c.p);
     dummy.position.x+=c.side?.128*c.side*(1-(1-u)**3):.012*Math.sin(u*5);
     dummy.position.y+=u*(c.side?.058:c.small?.115:.165);
     dummy.scale.setScalar((c.small?.024:.052)*(.22+.78*Math.sin(Math.PI*u))*(1-u**6));dummy.rotation.set(0,0,0);dummy.updateMatrix();
     steam.setMatrixAt(steam.count++,dummy.matrix);
   }
   while(clouds[0]?.age>.8)clouds.shift();
   steam.instanceMatrix.needsUpdate=true;
 }
 // Desktop preview only. Keep the stationary train and the locked pane.
 function previewRoute(round){
   if(!['build','bridge'].includes(state.phase)||!journeys[round-1])return;
   state.round=round;plan();tracks();
   beginBuild();
 }
 lights(0,0);
 return {state,update,root,trayCentre:freight.trayCentre,previewRoute,get points(){return state.phase==='bridge'?bridge.points:points},dispose(){moving.traverse(o=>{if(o.isInstancedMesh)o.dispose()})}};
}

import {population} from './population.js';
import {memories} from './memories.js';
import {charms} from './charms.js';
import {forecast} from './weather.js';
import {greeting,stirSteam} from './greetings.js';
import {company,bookings} from './service.js';
import {driverLook} from './occupants.js';
import {passengers} from './passengers.js';
import {assembleTrain,retireTrain,timetable,emerald,bramble,sunset} from './fleet.js';
import {railAudio} from './rail-audio.js';
import {trainSound} from './train-sound.js';
import {washday,cottageX,cottageZ} from './neighbours.js';
import {rails as scenicRails} from './scenic-track.js';
import {halt,localService} from './halt.js';
import {farewells,nextMoment} from './farewells.js';
import {starfall} from './summit.js';
import {hillsRoute,summitRoute} from './hills-route.js';
import {honeywind} from './honeywind.js';
import {levitation} from './levitation.js';
import {debugCard} from './debug.js';
import {lanternMarsh,marshHooks} from './marsh.js';
import {marshRoute,skyRoute} from './valley-route.js';
import {shutter,closedAt,swapAt} from './shutter.js';
import {atmosphere,sunlight,solarTime,steamCloud} from './daylight.js';
import {trainLight} from './train-light.js';
import {headlight} from './headlight.js';
import {wayside,hang} from './wayside.js';
import {joinery} from './joinery.js';
import {skyWorld} from './sky.js';
import * as T from 'three';
import {trestle,mechanism,clamp} from './construction.js';
import {exhaust,whistle} from './traction.js';
import {group,mesh,pane} from './art.js';
import {lead,sweep,layout,parked} from './route.js';
import {builds,buildRoute,buildScale} from './builds.js';

export function railway({audio,loadTrain,coachModel,PW,PH,group:stage,room,space,head,hillSky,marshModel,windroot,gateModel,scenery,trackKit,painting,billows,daySky},engine,sfx){
 stage.updateWorldMatrix(true,false);
 const inv=stage.matrixWorld.clone().invert();
 const furniture=()=>(room.furniture?.()??[]).map(b=>{
   const box=new T.Box3(new T.Vector3(...b.min),new T.Vector3(...b.max)).applyMatrix4(inv);
   box.label=b.label;
   return box;
 });
 const eyeY=head?.getWorldPosition(new T.Vector3()).applyMatrix4(inv).y;
 const initialSpace=space?.();
 const {scale:base,y}=layout(PW,PH,initialSpace,furniture(),room.glassZ,eyeY);
 const scale=buildScale(base,initialSpace,room.glassZ);
 const recent=[];
 const card=debugCard(stage,PW,PH,room.glassZ);
 const root=group(stage);root.position.set(0,y,room.glassZ);root.scale.setScalar(scale);
 const w=PW/scale,h=PH/scale;
 const skyHooks=scenery?[]:null;
 const moving=group(root);
 let stock=assembleTrain({engine,coachModel});
 moving.add(stock.root);
 const light=sunlight(...stock.vehicles);
 const sky=skyWorld(root,w,h,y/scale,painting,billows,windroot,gateModel,skyHooks,daySky,light);
 const wind=root.getObjectByName('Windroot');
 const curtain=shutter(root,w,h,y/scale,sfx);
 const windHooks=skyHooks?.slice()??[];
 const book=bookings(),stories=memories();
 const touch=charms(root);
 const mix=railAudio(audio,root,head),engineSound=mix??sfx;
 const scheduleTrain=timetable(),voice=trainSound(engineSound);
 const chimney=new T.Vector3(0,.169,.114);
 let alternate=false,locomotive=engine,receiver=stock.receiver;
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
 // The short fixed approaches, their supports and the completed route
 // are in front of the glass. Withdraw them together before the shutter
 // drops, including the frame where we wait for an asynchronous swap.
 const table=group(moving);
 table.name='Room track';
 function roomBatch(...args){
   const o=batch(...args);
   table.add(o);
   return o;
 }
 const outside=joinery(roomBatch);
 const inside={
   sleepers:batch(new T.BoxGeometry(.128,.014,.017),0x401f18),
   plates:batch(new T.BoxGeometry(.016,.002,.014),0x372e2a,capacity*2),
   screws:batch(new T.CircleGeometry(.00235,6).rotateX(-Math.PI/2).translate(0,.0015,0),0xd89743,capacity*2),
   rails:batch(new T.BoxGeometry(.0053,.009,1),0x897975,capacity*2)
 };
 // The last fraction of a millimetre of the scenic steel overlaps the
 // room steel at each gate. Mask those ends with the shutter as well.
 for(const o of Object.values(inside))Object.assign(o.material,pane);
 // Interior rails overlap end to end. The end caps are buried inside
 // the next piece. Keep the room-side joinery and fasteners intact.
 const steel=inside.rails.geometry;
 steel.setIndex(Array.from(steel.index.array.slice(0,24)));
 const guides=roomBatch(new T.BoxGeometry(.009,.005,1),0x36cfff,capacity*2,false);
 const ghost=roomBatch(new T.BoxGeometry(.127,.003,.008),0x158bed,capacity,false);
 const pulse=roomBatch(new T.BoxGeometry(.14,.006,.018),0xffc445,12,false);

 const beacon=mesh(moving,new T.SphereGeometry(.019,14,10),new T.MeshBasicMaterial({color:0xffdf69}));
 // Rotating volumetric puffs share one instanced draw.
 const steam=batch(steamCloud(),0xffffff,48,false);
 steam.material.vertexColors=true;steam.material.transparent=true;steam.material.opacity=.83;steam.material.depthWrite=false;
 // Soft lights use per-eye billboards.
 const halo=batch(new T.PlaneGeometry(2,2),0xffbe59,192,false);
 Object.assign(halo.material,{transparent:true,depthWrite:false,blending:T.AdditiveBlending});
 halo.count=0;
 const lampPos=new T.Vector3();
 const marsh=lanternMarsh(root,marshModel,lampPos);
 const hills=honeywind(root,hillSky??daySky??painting,puff);
 const summit=starfall(root,lampPos,hills.grain,sfx);
 const farewell=farewells(root);
 const destinations=[
   {land:wind,hooks:windHooks},
   {land:marsh.land,hooks:marshHooks.slice(),route:marshRoute}
 ];
 destinations.push({land:hills.land,hooks:[],route:hillsRoute});
 destinations.push({land:summit.land,hooks:[],route:summitRoute});
 for(const dest of destinations){
   dest.station=halt(dest.land,dest.route??skyRoute);
   dest.locals=population(dest.land,dest.station.base,dest.land===hills.land?hills.ground:null);
 }
 // Mount on the actual lintels, awning valance and tent ridge poles.
 const [village,ferry,bakery,camp]=destinations;
 const home=village.station.base;
 if(windroot)hang(village.hooks,wind.getObjectByName('LR_IslandAnchor'),.15,.127,-.282,.60);
 hang(village.hooks,home,cottageX-.213,.043+.199,cottageZ+.071,.75);
 hang(village.hooks,home,.214,.269,-.172,1.09);
 if(marshModel)hang(ferry.hooks,null,-.067,.409,-2.33,1.01);
 hang(ferry.hooks,ferry.station.base,-.214,.269,-.172,1.02);
 hang(bakery.hooks,null,-.188,.338,-2.366,.91);
 hang(bakery.hooks,null,.1,.338,-2.366,.76);
 hang(camp.hooks,camp.station.base,0,.397,-.283,1.2);
 hang(camp.hooks,null,-1.65,.357,-15.25,1.32);
 hang(camp.hooks,null,.87,.331,-15,1.09);
 const laundry=washday(home);
 for(const {land} of destinations)atmosphere(land,light,worldToRail);
 const animateWayside=wayside(batch,scenery,skyHooks);
 const nodes=levitation(roomBatch,trackKit);
 const bridge=trestle(roomBatch,!!scenery),sounds=mechanism(sfx,mix?.fitting);
 const clouds=[];
 const previousStack=new T.Vector3(),tip=new T.Vector3();
 function puff(p,side=0,small=false,strength=1){
   clouds.push({p:p.clone(),age:0,side,small,strength,seed:elapsed*7.31});
 }
 function signal(){
   if(alternate){
     voice.signal(state.train);
     stock.signal();
     if(state.train===bramble)puff(chimney.clone().applyQuaternion(locomotive.quaternion).add(locomotive.position),0,true);
     return;
   }
   whistle(engineSound);
   puff(stock.pipe.clone().applyQuaternion(locomotive.quaternion).add(locomotive.position),0,true);
 }
 function clipMoving(o){
   if(o.material)clip(o.material,o.name==='Wayside Pendant'||o.name.endsWith('Lights')||o.name==='Local tail lights');
 }
 moving.traverse(clipMoving);
 const guideLight={value:new T.Vector4()};
 for(const o of [guides,ghost]){
   const mat=o.material,previous=mat.onBeforeCompile;
   mat.customProgramCacheKey=()=>'guided-rails';
   mat.onBeforeCompile=shader=>{
     previous(shader);
     shader.uniforms.lrGuide=guideLight;
     shader.vertexShader='uniform vec4 lrGuide; varying float nearHand;\n'+shader.vertexShader.replace(
       '#include <project_vertex>',`
       vec3 gap=railPos-lrGuide.xyz;
       nearHand=lrGuide.w*(1.-smoothstep(.001,.024,dot(gap,gap)));
       #include <project_vertex>`);
     shader.fragmentShader='varying float nearHand;\n'+shader.fragmentShader.replace(
       '#include <opaque_fragment>',`
       outgoingLight=mix(outgoingLight,vec3(1.,.86,.48),nearHand);
       #include <opaque_fragment>`);
   };
 }
 const lighting=trainLight();
 function clipPeople(mat){clip(mat);lighting.riders(mat)}
 lighting.install(stock);
 let riders=passengers(stock,clipPeople),greet;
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
     // Keep the paper visible in the heart of a lantern. The outside of
     // the halo fades to zero with zero slope, even on overlapping lamps.
     float r2=dot(puffUV,puffUV);
     float edge=max(0.,1.-r2);
     diffuseColor.a*=edge*edge/(1.+4.7*r2);
     #include <opaque_fragment>
   `);
 };

 function glow(x,y,z,r){
   if(halo.count>=halo.instanceMatrix.count)return;
   dummy.position.set(x,y,z);dummy.scale.setScalar(r);dummy.rotation.set(0,0,0);dummy.updateMatrix();
   halo.setMatrixAt(halo.count++,dummy.matrix);
 }
 function lights(dusk,dtFrame,speed=0){
   halo.count=0;
   const charge=T.MathUtils.smoothstep(distance,path.room,path.drop);
   const power=state.round>1||state.phase==='return'||state.phase==='shutter'?1:0;
   // Gate lanterns sit just in front of the glass. Shade their glow
   // with the bottom rail so it cannot float over the closed timber.
   const exposed=T.MathUtils.smoothstep(curtain.bottom,.056,.134);
   if(gateModel&&exposed){
     for(const side of [-1,1]){
       const arrival=1-T.MathUtils.smoothstep(Math.abs(locomotive.position.x-.36*side)+Math.abs(locomotive.position.z),.04,.65);
       const warm=.029+.018*dusk+.012*arrival;
       for(const offset of [-.118,.118])glow(side*.36+offset,.069,.056,warm*exposed);
     }
   }
   if(state.waved)moment.call.waved=true;
   service.draw(serviceTime,distance,glow);
   moment.weather(dtFrame,distance-path.room,state.phase==='lap'||state.phase==='return',mix?.air);
   moment.locals(moment.call.stationAge,moment,glow,dusk);
   light.mist.value=wind.visible?.08+.22*moment.gust:marsh.land.visible?.11+.29*moment.rain:
     summit.land.visible?.14+.13*moment.gust:.06;
   lighting.update(light,summit.land.visible,elapsed,distance,path.room,moment.sequence);
   if(moment.sequence&&distance>=path.room+.18&&!moment.chimed){
     moment.chimed=true;
     voice.answer();
   }
   if(head)head.getWorldPosition(eye).applyMatrix4(worldToRail);
   lighting.glance.value=driverLook(lighting.glance.value,locomotive,path,distance,dtFrame,
     moment.platform,head?eye:null,state.waved);
   riders?.draw(elapsed,summit.land.visible?summit.sighting:0,lighting.bulbs);
   lampPos.copy(stock.lamp);lampPos.z+=alternate?.002:.008;
   lampPos.applyQuaternion(locomotive.quaternion).add(locomotive.position);
   if(alternate)stock.accents(elapsed,dusk,glow,dtFrame,speed,moment.garden==null?null:distance-moment.garden);
   if(summit.land.visible)summit.animate(dtFrame,distance-path.room,glow,moment,stock.vehicles,stock.name);
   else if(hills.land.visible)hills.animate(dtFrame,distance-path.room,glow,moment);
   else if(marsh.land.visible)marsh.animate(dtFrame,dusk,glow,charge,moment.visit,moment.rain,Math.floor((state.round-1)/2));
   else sky(dtFrame,dusk,power,glow,locomotive.position,state.phase==='return'?timer:0,charge,moment);
   if(!moment.preview)stories.complete(moment);
   if(wind.visible)laundry(elapsed,dtFrame,glow,puff,dusk,moment);
   farewell(state.phase==='return'?timer:-1,moment,glow);
   glow(lampPos.x,lampPos.y,lampPos.z,alternate?.022:.035);
   illuminate(path,distance,Math.max(light.night.value,state.route.bridge==='suspension'?.7:0));
   if(table.visible)nodes.draw(starts,elapsed,distance,glow);
   animateWayside(table.visible?bridge.fixtures:[],bridge.starts,
     elapsed,locomotive.position,glow,Math.max(moment.gust,moment.rain),dusk);
   if(table.visible&&state.route.bridge==='suspension'){
     for(const {p,i} of bridge.lamps){
       if(bridge.starts[i]!==null&&elapsed>bridge.starts[i]+.32)glow(p.x,p.y,p.z,.063);
     }
     for(let i=0;i<34;i++){
       const t=elapsed*.55+i*13.7;
       glow(.54*Math.sin(i*34)+.03*Math.cos(t),.13+.19*Math.cos(i*3)+.035*Math.sin(t),
         .45+.36*Math.sin(i*8)+.075*Math.sin(t*.71),.0035+.0025*Math.cos(t*2));
     }
   }
   halo.material.opacity=.29+.21*dusk;
 }
 const tone=new T.Color(),dummy=new T.Object3D(),state={world:'Windroot',phase:'build',round:1,built:0,total:0,beams:0};
 // All timings are seconds from the start of an individual sleeper.
 const woodTime=.31,steelTime=.67,finish=.94;
 const starts=[];
 let roomSegments,refreshInside,innerStart;
 let path,segments,points,builder,distance=parked,odometer=parked,elapsed=0,timer=0,dirty=true;
 let lastLoad=-1,lastMagic=0,release=0,serviceTime=0,service,moment;
 let bridgeAnimating=false,lastStart=-1,bayRails;
 const remoteHands=new Map();
 function beginBuild(){
   guideLight.value.w=0;
   phase('build');
 }
 // Keep the last working train until its replacement is ready. Only
 // publish the new references at the closed shutter, never mid-frame.
 let waiting=false,disposed=false,incoming;
 function changeTrain(round){
   if(!loadTrain)return;
   const name=scheduleTrain(round);
   if(name===stock.name)return;
   waiting=true;
   return loadTrain(name).catch(()=>{
     if(!disposed&&name!==emerald&&stock.name!==emerald)return loadTrain(emerald);
   }).then(models=>{
     if(!models)return;
     if(disposed){
       for(const scene of Object.values(models))if(scene)retireTrain(scene);
       return;
     }
     const next=assembleTrain(models);
     next.root.traverse(clipMoving);
     lighting.install(next);
     next.installAnimations?.();
     incoming=next;
   }).catch(err=>console.warn('Keeping current train',err)).finally(()=>{waiting=false});
 }
 function plan(preview=false){
   stage.updateWorldMatrix(true,false);
   inv.copy(stage.matrixWorld).invert();
   const view=head?.getWorldPosition(new T.Vector3()).applyMatrix4(inv).sub(root.position).divideScalar(scale);
   const active=destinations[Math.floor((state.round-1)/2)%destinations.length];
   state.world=active.land.name;
   if(incoming){
     retireTrain(stock.root);
     stock=incoming;
     incoming=null;
     moving.add(stock.root);
     riders=passengers(stock,clipPeople);
     clouds.length=0;
   }
   // Change the manifest only while the wagon is back inside the wall.
   // Remember the previous load across swaps to another train.
   if(stock.loads){
     const n=stock.loads.length;
     const pick=Math.floor(Math.random()*(lastLoad<0?n:n-1));
     lastLoad=lastLoad<0?pick:(lastLoad+1+pick)%n;
     stock.loads.forEach((item,i)=>{item.visible=i===lastLoad});
   }
   state.train=stock.name;
   alternate=stock.name!==emerald;
   locomotive=stock.vehicles[0];
   receiver=stock.receiver;
   light.train(stock.vehicles);
   marsh.train(stock.vehicles,stock.name);
   for(const scene of destinations)scene.land.visible=scene===active;
   if(skyHooks)skyHooks.splice(0,skyHooks.length,...active.hooks);
   const context={wallHeight:PH,space:space?.(),boxes:furniture(),scale,y,glass:room.glassZ,eye:view};
   const index=(state.round-1)%builds.length,world=active.route;
   const result=buildRoute(index,context,world,preview?[]:recent);
   state.planner=result.diagnostics;
   card?.draw(state.round,state.planner,context.space,scale,y,result.path);
   path=result.path;
   if(preview)recent.length=0;
   recent.push(path.spec.name);
   if(recent.length>4)recent.shift();
   moment=nextMoment(active,state.round);
   moment.locals=active.locals;
   if(active.land===hills.land){
     if(state.round%2||!active.fieldSide)active.fieldSide=moment.side;
     moment.fieldSide=active.fieldSide;
   }
   moment.weather=forecast(state.world,state.round,moment);
   // Pick once. Keep the next trip quiet and give the whale the sky.
   if(!preview&&!moment.tide&&(!lastMagic||state.round>lastMagic+1)&&Math.random()<.43){
     lastMagic=state.round;
     if(stock.name===sunset)moment.sequence=true;
     else if(stock.name===bramble)moment.garden=path.spans[0]??path.centre;
     else moment.embers=4;
   }
   if(moment.tide&&view&&view.z>.1){
     // Fix the flight path at planning time. Project the lintel from
     // the starting eyes to the far bank, leaving room for the flukes.
     const top=h/2-y/scale;
     moment.ceiling=top+(top-view.y)*9.74/view.z;
   }
   moment.call=book(riders,state.world,state.round);
   moment.preview=preview;
   stories.plan(state.world,state.round,moment);
   greet=riders?greeting(riders,root):null;
   state.waved=false;
   company(riders,moment,state.round);
   active.station.book(moment.call);
   lighting.station(active.station.base.position);
   moment.platform=path.room+active.station.seat+stock.door;
   if(moment.call.kind==='home')moment.kind='quiet';
   service=localService(path,parked,active.station,stock.door,
     age=>{
       if(age===0){
         if(alternate)voice.platform(state.train);
         if(moment.call.party?.length)voice.footsteps(moment.call.party.length);
       }
       if(state.train===sunset)stock.open.value=T.MathUtils.smoothstep(age,0,.36)*(1-T.MathUtils.smoothstep(age,2.04,2.46));
     },stock.name===sunset?1.19:stock.name===bramble?1.5:1.64);
   serviceTime=0;
   state.roomLength=path.room*scale;
   state.route=path.spec;
   points=[];segments=[];innerStart=undefined;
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
       if(s>=path.room)innerStart??=a+(b-a)*i/n;
       const pair=s>=path.room?null:[-1,1].map(sign=>{
         const u=offset(a+(b-a)*i/n,sign),v=offset(a+(b-a)*(i+1)/n,sign);
         const len=u.distanceTo(v);
         return {mid:u.clone().lerp(v,.5),len:len+.0015,yaw:Math.atan2(v.x-u.x,v.z-u.z),tilt:-Math.asin((v.y-u.y)/len)};
       });
       segments.push({p,angle,pitch,pair,idx,s});
     }
   }
   fill(0,lead,false);fill(lead,path.room-lead,true);fill(path.room-lead,path.length,false);
   roomSegments=segments.filter(seg=>seg.s<path.room);
   refreshInside=true;
   nodes.reset(path,segments,context);
   touch.reset();
   starts.length=0;lastStart=-1;state.beams=0;bridgeAnimating=false;
   sounds.reset();
   bridge.reset(path);
   state.beamCount=bridge.points.length;
   state.bridges=path.spec.bridge?1+path.spans.length:0;
   const spacing=(path.room-2*lead)/points.length;
   // Attach by arc distance so a lower crossing never claims an upper bay.
   bayRails=bridge.distances.map(s=>Math.max(0,Math.min(points.length-1,Math.floor((s-lead)/spacing))));
   builder=sweep(points,scale);
   state.total=points.length;state.built=0;dirty=true;
 }
 plan();beginBuild();
 function place(o,x,y,z,a=0,sz=1,sx=1,roll=0,pitch=0){
   dummy.position.set(x,y,z);dummy.rotation.set(pitch,a,roll,'YXZ');dummy.scale.set(sx,1,sz);dummy.updateMatrix();
   o.setMatrixAt(o.count++,dummy.matrix);
 }
 function tracks(){
   const pools=[guides,ghost,...Object.values(outside)];
   if(refreshInside)pools.push(...Object.values(inside));
   for(const o of pools)o.count=0;
   let animating=false;
   for(const {p,angle,pitch,pair,idx,s} of refreshInside?segments:roomSegments){
     const {sleepers,plates,screws,rails}=s<path.room?outside:inside;
     const age=idx<0?1:starts[idx]===undefined?-1:elapsed-starts[idx];
     const done=age>=0;
     if(idx>=0&&starts[idx]!==undefined&&age<finish)animating=true;
     const dir=idx<0?1:builder.direction[idx]??1;
     // Roll the timber out of its blue outline. It lifts just four
     // centimetres, then lands flat with a small compression of the joint.
     const fall=clamp(age/woodTime),lift=Math.sin(Math.PI*fall);
     const flip=Math.sin(s*457)>0;
     const bounce=age>woodTime&&age<woodTime+.09?.003*Math.sin((age-woodTime)*Math.PI/.09):0;
     const bed=p.y-.015+.041*lift+bounce;
     if(done){
       sleepers.setColorAt(sleepers.count,tone.setScalar(.63+.51*Math.cos(s*122)**2+.38*lift));
       const rotation=pitch+dir*1.19*(1-fall)**2;
       place(sleepers,p.x,bed,p.z,angle+(flip?Math.PI:0),1,.28+.72*T.MathUtils.smoothstep(fall,0,.72),0,flip?-rotation:rotation);
     }else place(ghost,p.x,p.y-.015,p.z,angle,1,1,0,pitch);

     for(const sign of [-1,1]){
       const dx=.04*sign*Math.cos(angle),dz=-.04*sign*Math.sin(angle);
       // Two rails follow the same joint a fraction of a beat apart.
       const t=age-(sign>0?.065:0);
       const plate=T.MathUtils.smoothstep(t,.27,.45);
       const lay=T.MathUtils.smoothstep(t,.41,.67);
       const pin=T.MathUtils.smoothstep(t,.65,.86);
       if(plate>0&&p.z> -1.55){
         place(plates,p.x+dx,p.y-.007+.015*(1-plate),p.z+dz,angle,plate,plate,0,pitch);
         if(pin>0){
           const seat=1.19;
           const flash=pin<1?Math.sin(pin*Math.PI):0;
           if(pair)screws.setColorAt(screws.count,tone.setRGB(1+flash*3,1+flash*2,1+flash));
           place(screws,p.x+dx*seat,p.y-.0043+.022*(1-pin),
             p.z+dz*seat,angle+sign*(1-pin)*Math.PI,pin,pin,0,pitch);
         }
       }
       if(!pair)continue;
       const {mid,len,yaw,tilt}=pair[sign<0?0:1];
       if(lay<1){
         const tail=dir*len*lay*.5;
         place(guides,mid.x+tail*Math.sin(yaw)*Math.cos(tilt),mid.y-.004-tail*Math.sin(tilt),
           mid.z+tail*Math.cos(yaw)*Math.cos(tilt),yaw,len*(1-lay),1,0,tilt);
       }
       if(lay>0){
         // Feed the rail from one joint, with a short outward cant before seating.
         const feed=dir*len*(lay-1)*.5,slide=.009*(1-lay)*sign;
         const sheen=lay<1?Math.sin(Math.PI*lay):0;
         rails.setColorAt(rails.count,tone.setRGB(1+sheen*1.4,1+sheen*.94,1+sheen*.37));
         place(rails,mid.x+feed*Math.sin(yaw)*Math.cos(tilt)+slide*Math.cos(yaw),
           mid.y-.004+.013*(1-lay)-feed*Math.sin(tilt),
           mid.z+feed*Math.cos(yaw)*Math.cos(tilt)-slide*Math.sin(yaw),
           yaw,len*lay,1,sign*(1-lay)*.46,tilt);
       }
     }
   }
   if(refreshInside){
     scenicRails(path,innerStart,segments.length-roomSegments.length,
       (mid,len,yaw,tilt)=>place(inside.rails,mid.x,mid.y-.004,mid.z,yaw,len,1,0,tilt));
     refreshInside=false;
   }
   // Upload only the live prefix, even when the next animation frame
   // rewrites a pool before the renderer has consumed the last one.
   for(const o of pools)if(o.count){
     upload(o.instanceMatrix,o.count);
     if(o.instanceColor)upload(o.instanceColor,o.count);
   }
   dirty=animating;
 }
 function upload(attribute,count){
   attribute.clearUpdateRanges();
   attribute.addUpdateRange(0,attribute.itemSize*count);
   attribute.needsUpdate=true;
 }
 tracks();
 const rear=new T.Vector3(),front=new T.Vector3();
 function train(dt=0,speed=0){
   stock.run(path,distance,odometer,couple,release,dt,speed);
 }
 function couple(link,lead,end,trailer){
   const nose=.1075,height=.046;
   rear.set(0,height,-end).applyQuaternion(lead.quaternion).add(lead.position);
   front.set(0,height,nose).applyQuaternion(trailer.quaternion).add(trailer.position);
   link.position.lerpVectors(rear,front,.5);
   front.sub(rear);
   link.scale.z=front.length()+.008;
   link.rotation.set(-Math.atan2(front.y,Math.hypot(front.x,front.z)),Math.atan2(front.x,front.z),0,'YXZ');
 }
 train();
 function phase(name){
   state.phase=name;
   table.visible=name!=='shutter';
   timer=0;
   remoteHands.clear();
 }
 function readHands(hands){
   const samples=[];
   if(head)head.getWorldPosition(eye).applyMatrix4(worldToRail);
   for(const hand of hands){
     const source=hand.shape?.palm??(hand.hand?null:hand);
     if(source){
       const p=new T.Vector3().copy(source).sub(root.position).divideScalar(scale);
       samples.push({id:hand.id,p});
     }
     if(hand.shape?.tip){
       const finger=new T.Vector3().copy(hand.shape.tip).sub(root.position).divideScalar(scale);
       samples.push({id:hand.id+'-tip',p:finger,tip:true});
     }
   }
   return samples;
 }
 function update(dt,hands){
   if(waiting)return;
   const previousTime=timer;
   elapsed+=dt;timer+=dt;
   root.updateWorldMatrix(true,false);worldToRail.copy(root.matrixWorld).invert();

   const old=odometer,run=state.phase;
   if(run==='lap'||run==='return'){
     const limit=run==='lap'?path.drop:path.length+parked;
     if(!moment.sequence&&run==='return'&&timer-dt<1.55&&timer>=1.55){
       // Two distant answering notes, only once the departure whistle has faded.
       const wet=marsh.land.visible;
       for(const [at,f] of [[0,wet?523:988],[.37,wet?784:1318]]){
         sfx.tone({f,at,a:.018,d:1.48,peak:.037});
         sfx.tone({f:f*2.72,at,a:.004,d:.43,peak:.011});
       }
     }
     serviceTime+=dt;
     const next=service.at(serviceTime);
     odometer+=next-distance;
     distance=next;
     if(distance>=limit-1e-10){
       if(run==='return'){
         // The whole train is inside the wall before the room route changes.
         distance=parked;
         if(state.round%2===0||(state.round===1&&loadTrain))phase('shutter');
         else{state.round++;plan();beginBuild()}
       }else phase('return');
     }
   }else if(run==='shutter'){
     // Stop the shutter clock once the panel fully covers the window.
     if(timer>=closedAt&&previousTime<closedAt&&changeTrain(state.round+1))timer=closedAt;
     if(curtain.move(timer,()=>{
       state.round++;plan();
       light.update.phase=summit.land.visible?1:marsh.land.visible?.68:hills.land.visible?.06:0;
     }))beginBuild();
     // Even the overlapping rail tips and light sprites stay hidden while
     // loading a replacement behind the fully seated panel.
     moving.visible=!curtain.closed;
     if(waiting)return;
   }else if(state.phase==='fasten'){
     if(elapsed>=lastStart+finish&&bridge.settled(elapsed)){
       const last=builder.order.at(-1);
       sounds.cue(elapsed,'lock',last,points[last]);
       phase('gold');
     }
   }else if(run==='gold'&&previousTime<.62&&timer>=.62){
     signal();
   }else if(state.phase==='build'){
     const work=builder;
     const samples=readHands(hands);
     const before=work.count;
     work.step(samples,dt);
     // Repeated short seated strokes can reach distant or obstructed
     // stretches. A casual wave near an accessible plan cannot start it.
     if(head&&work.count===before&&(state.planner.fallback||timer>.65&&
        (work.count>0||points.every(q=>q.distanceTo(eye)*scale>.68)))){
       for(const id of remoteHands.keys())if(!samples.some(h=>h.id===id))remoteHands.delete(id);
       for(const {id,p,tip} of samples){
         if(tip)continue;
         const depth=(eye.z-p.z)*scale,drop=(eye.y-p.y)*scale;
         if(Math.abs(p.x-eye.x)*scale>.38||depth<.16||depth>.55||drop<.14||drop>.65){
           remoteHands.delete(id);continue;
         }
         const a=remoteHands.get(id);
         if(!a||a.last.distanceTo(p)*scale>.14){
           remoteHands.set(id,{lo:p.x,hi:p.x,last:p});continue;
         }
         a.last=p;
         a.lo=Math.min(a.lo,p.x);a.hi=Math.max(a.hi,p.x);
         const stroke=(a.hi-a.lo)*scale;
         if(stroke>=(state.planner.fallback ? .12 : .16)){
           work.advance();
           a.lo=a.hi=p.x;
         }
       }
     }else remoteHands.clear();
     // The track itself responds to the nearest palm or fingertip.
     // While idle, show the next unfinished stretch on the line itself.
     const light=guideLight.value,near=work.focus>=0;
     const hint=(timer%3.6)/2.45;
     if(near||(work.count<points.length&&!state.planner.fallback&&hint<1)){
       const first=near?work.focus:work.made.indexOf(false);
       let end=first;
       while(!near&&end<first+18&&work.made[end+1]===false)end++;
       const u=first+(end-first)*hint;
       const a=points[Math.floor(u)],b=points[Math.ceil(u)],k=u%1;
       light.set(a.x+(b.x-a.x)*k,a.y+(b.y-a.y)*k,a.z+(b.z-a.z)*k,
         near?.96:.76*Math.sin(Math.PI*hint)**2);
     }else light.w*=Math.exp(-dt*12);
     if(work.count!==before){
       state.built=work.count;dirty=true;
       for(let j=before;j<work.count;j++){
         const i=work.order[j];
         starts[i]=lastStart=Math.max(lastStart+Math.min(.058,2.3/points.length),elapsed);
         sounds.cue(lastStart+woodTime,'wood',i,points[i]);
         sounds.cue(lastStart+steelTime,'steel',i,points[i]);
       }
       if(bayRails.length){
         const times=bayRails.map(i=>starts[i]);
         bridge.claim(times.map(t=>t!==undefined),elapsed,sounds,times);
         const claimed=times.filter(t=>t!==undefined).length;
         if(claimed>state.beams)bridgeAnimating=true;
         state.beams=claimed;
       }
       if(state.built===state.total)phase('fasten');
     }
   }else if(run==='gold'&&timer>1.15){
     phase('lap');
   }
   sounds.update(elapsed);
   if(bridgeAnimating){
     bridge.draw(elapsed);
     bridgeAnimating=!bridge.settled(elapsed);
   }
   if(state.phase!=='build')guideLight.value.w=0;
   if(dirty)tracks();
   pulse.count=0;
   if(state.phase==='gold'){
     const s=timer/1.15*path.room;
     for(const seg of segments)if(seg.s<=s&&seg.s>s-.24){
       place(pulse,seg.p.x,seg.p.y-.004,seg.p.z,seg.angle,1,1,0,seg.pitch);
     }
     pulse.instanceMatrix.needsUpdate=true;
   }
   beacon.visible=state.phase==='gold';
   if(beacon.visible){
     beacon.position.copy(path.at(timer/1.15*path.room));
     beacon.position.y+=.022;
   }
   const rolling=state.phase==='lap'||state.phase==='return';
   const opening=rolling||(state.phase==='gold'&&timer>.88);
   const speed=(odometer-old)/Math.max(.00001,dt);
   const idle=speed<.004;
   const stopping=state.phase==='return'&&speed<.065;
   release=clamp(release+(opening&&!stopping?1:-1)*dt*5);
   const vent=alternate?chimney:stock.vent;
   previousStack.copy(vent).applyQuaternion(locomotive.quaternion).add(locomotive.position);
   train(dt,speed);
   const sun=state.phase==='shutter'&&timer<swapAt?1:solarTime(state.phase,distance,path.room,path.drop,path.length);
   const target=summit.land.visible?1:hills.land.visible?.06+sun*.24:marsh.land.visible?.68+sun*.32:sun;
   const twilight=light.update(dt,target);
   mix?.update(dt,stock,path,speed);
   if(greet&&state.phase==='lap')state.waved=greet(hands,dt);
   lights(twilight,dt,speed);
   touch.update(state,moment.call,hands,dt,locomotive,glow);
   tip.copy(vent).applyQuaternion(locomotive.quaternion).add(locomotive.position);
   if(alternate){
     voice.roll(state.train,old,odometer,locomotive.position.z,!!mix);
     if(state.train===bramble){
       const chuff=Math.floor(odometer/.184)!==Math.floor(old/.184);
       if(chuff||(idle&&Math.floor(elapsed)!==Math.floor(elapsed-dt)))puff(tip,0,true);
     }
   }else exhaust(old,odometer,(beat,fraction)=>{
     const p=previousStack.clone().lerp(tip,fraction);
     // Merge alternating beats at scenic speed. Keep wheel timing while
     // letting the sound fall away towards the distant ridge.
     if(speed>.55 && beat%2)return;
     const effort=.83+.37*(1-clamp(speed/.56))+.35*clamp(-locomotive.rotation.x*6);
     const volume=effort*(mix?1:.21+.79*clamp((p.z+2.65)/2.85))*(beat%2?.79:1);
     const d=Math.max(.059,.24-.24*speed);
     engineSound.noise({f:880-55*beat,f2:285,d,peak:.094*volume});
     engineSound.tone({f:139,f2:64,d:d*.77,peak:.035*volume});
     puff(p,0,false,effort);
     // Four turns of the driving wheels as the sky warms beyond the gate.
     if(moment.embers&&distance>path.room+.08&&twilight>.15&&beat===0){
       clouds.at(-1).ember=true;
       moment.embers--;
     }
   });
   if(!alternate&&idle&&Math.floor(elapsed*1.45)!==Math.floor((elapsed-dt)*1.45))puff(tip,0,true);
   if(!alternate&&!rolling&&odometer>old){
     engineSound.noise({f:2400,f2:680,a:.045,d:.57,peak:.065});
     for(const side of [-1,1]){
       puff(new T.Vector3(side*.05,.034,.122).applyQuaternion(locomotive.quaternion).add(locomotive.position),side);
     }
   }
   steam.count=0;
   for(const c of clouds){
     c.age+=dt;if(c.age>1.04)continue;
     const u=c.age/1.04;
     dummy.position.copy(c.p);
     dummy.position.x+=c.side?.128*c.side*(1-(1-u)**3):u*(.062+.03*Math.sin(c.seed));
     dummy.position.y+=(1-(1-u)**1.45)*(c.side?.058:c.small?.13:.21*c.strength);
     dummy.position.z+=.027*u*Math.cos(c.seed);
     if(rolling&&dummy.position.z>.12&&hands.length)
       stirSteam(c,dummy.position,hands,root,dt);
     dummy.scale.setScalar((c.small?.024:.052*c.strength)*(.19+.81*Math.sin(Math.PI*u))*(1-u**5));dummy.rotation.set(.16*u,c.seed+.6*u,0);dummy.updateMatrix();
     steam.setMatrixAt(steam.count++,dummy.matrix);
     // glow() reuses dummy, so capture the steam matrix first.
     if(c.ember&&u>.16){
       const {x,y,z}=dummy.position;
       const age=(u-.16)/.84,r=Math.sin(Math.PI*age);
       const tip=y+.084*age*age;
       glow(x,tip,z,.019*r);
       if(age>.48){
         const flash=Math.sin(Math.PI*(age-.48)/.52);
         for(const side of [-1,1]){
           glow(x,tip+side*.011*flash,z,.009*flash);
           glow(x+side*.008*flash,tip,z,.007*flash);
         }
       }
     }
   }
   while(clouds[0]?.age>1.04)clouds.shift();
   steam.instanceMatrix.needsUpdate=true;
   halo.instanceMatrix.needsUpdate=true;
 }
 // Desktop preview only. Keep the stationary train and the locked pane.
 async function previewRoute(round){
   if(state.phase!=='build'||!builds[round-1])return;
   if(waiting)return;
   const pending=changeTrain(round);
   if(pending)await pending;
   if(disposed)return;
   state.round=round;plan(true);train();tracks();
   beginBuild();
 }
 lights(0,0);
 return {state,update,root,get receiver(){return receiver},previewRoute,get points(){return points},dispose(){
   disposed=true;
   mix?.dispose();
   retireTrain(stock.root);
   if(incoming)retireTrain(incoming.root);
   card?.dispose();hills.dispose();summit.dispose();
   // The wall disposes material maps. Our skies live in shader uniforms.
   for(const sky of new Set([painting,billows,daySky,hillSky]))sky?.dispose();
   root.traverse(o=>{if(o.isInstancedMesh)o.dispose()});
 }};
}

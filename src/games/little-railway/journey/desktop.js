import {centre as mineCentre} from './cavern.js';
import {recess,toMine,sandSlope} from './mine.js';
import {capacity} from './cargo.js';
import {journeys as freightRoutes} from './route.js';
import {builds} from './builds.js';
import {kit} from './art.js';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {skyTexture} from './texture.js';
import {bramble,sunset} from './fleet.js';
import {railway,mineEnabled} from './play.js';
const journeys=mineEnabled?freightRoutes:builds;
const $=id=>document.getElementById(id);
async function start(){
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(42,1,.005,60);
 const renderer=new T.WebGLRenderer({antialias:true,alpha:true,stencil:true});
 const canvas=renderer.domElement;document.body.append(canvas);renderer.setPixelRatio(Math.min(2,devicePixelRatio));
 const pm=new T.PMREMGenerator(renderer),env=new RoomEnvironment();
 scene.environment=pm.fromScene(env,.02).texture;pm.dispose();env.dispose();scene.environmentIntensity=.8;
 const key=new T.DirectionalLight(0xffefd2,1.85);key.position.set(0,2.5,1);scene.add(key);
 const bounce=new T.HemisphereLight(0xfff8ee,0xa09993,.8);scene.add(bounce);
 const stage=new T.Group();scene.add(stage);
 const PW=1.4,PH=.78;
 // Removable tabletop frame for the desktop review only.
 const moulding=kit(stage);
 for(const s of [-1,1]){
   for(const [offset,width,z,depth,color] of [[.014,.038,-.005,.032,0x492118],
     [.002,.006,.014,.005,0xd89c48],[.029,.006,.013,.007,0xad7033],[.016,.016,.012,.004,0x7f4024]]){
     moulding.box(color,s*(PW/2+offset),0,z,width,PH+.062,depth);
     moulding.box(color,0,s*(PH/2+offset),z,PW+.064,width,depth);
   }
   for(const t of [-1,1]){
     const x=s*(PW/2+.015),y=t*(PH/2+.015);
     moulding.box(0xa66c30,x,y,.019,.033,.033,.008);
     moulding.box(0x5b321e,x,y,.024,.02,.02,.004,Math.PI/4);
     moulding.add(new T.SphereGeometry(.006,10,6),0xe5b556,x,y,.026);
   }
 }
 moulding.finish();
 let ctx,on=false,side=false,assist=false,pointer=null;
 function tone({f=620,f2=f,d=.13,peak=.06,at=0,a=.008,type='triangle'}){
   if(!on)return;
   const osc=ctx.createOscillator(),gain=ctx.createGain(),t=ctx.currentTime+at;
   osc.type=type;osc.frequency.setValueAtTime(f,t);osc.frequency.exponentialRampToValueAtTime(f2,t+a+d);
   gain.gain.setValueAtTime(.0001,t);gain.gain.linearRampToValueAtTime(peak,t+a);
   gain.gain.exponentialRampToValueAtTime(.0001,t+a+d);osc.connect(gain).connect(ctx.destination);osc.start(t);osc.stop(t+a+d);
 }
 let noiseBuffer;
 function noise({f=620,f2=200,d=.08,peak=.06,a=.005,at=0}){
   if(!on)return;
   if(!noiseBuffer){
     noiseBuffer=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);
     const a=noiseBuffer.getChannelData(0);
     for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1;
   }
   const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain(),t=ctx.currentTime+at;
   src.buffer=noiseBuffer;filter.type='bandpass';filter.frequency.setValueAtTime(f,t);
   filter.frequency.exponentialRampToValueAtTime(f2,t+a+d);
   gain.gain.setValueAtTime(.0001,t);gain.gain.linearRampToValueAtTime(peak*2,t+a);gain.gain.exponentialRampToValueAtTime(.0001,t+a+d);
   src.connect(filter).connect(gain).connect(ctx.destination);src.start(t,Math.random()*.5);src.stop(t+a+d);
 }
 $('audio').onclick=()=>{ctx??=new AudioContext();ctx.resume();on=!on;$('audio').textContent=on?'Sound on':'Sound off'};
 const loader=new GLTFLoader();
 const windroot=(window.windrootModel?await loader.parseAsync(Uint8Array.from(atob(window.windrootModel),c=>c.charCodeAt(0)).buffer,''):await loader.loadAsync('../model/Windroot.glb')).scene;
 const loadProp=async(data,url)=>(data?await loader.parseAsync(Uint8Array.from(atob(data),c=>c.charCodeAt(0)).buffer,''):await loader.loadAsync(url)).scene;
 const [gateModel,scenery]=await Promise.all([loadProp(window.gateModel,'../model/Gates.glb'),loadProp(window.waysideModel,'../model/Wayside.glb')]);
 async function loadTrain(name){
   if(name===bramble)return {bramble:await loadProp(null,'../model/Bramble.glb')};
   if(name===sunset){
     const [cab,trailer]=await Promise.all(['SunsetCab','SunsetTrailer'].map(key=>loadProp(null,'../model/'+key+'.glb')));
     return {cab,trailer};
   }
   return {engine:await loadProp(window.railModel,'../model/emerald-express.glb'),
     coachModel:mineEnabled?null:await loadProp(window.coachModel,'../model/LanternCoach.glb').catch(()=>null)};
 }
 const {engine,coachModel}=await loadTrain();
 const marshModel=await loadProp(window.marshModel,'../model/LanternMarsh.glb');
 const hillSky=await skyTexture(window.hillSky||'honeywind.webp');
 const daySky=await skyTexture(window.daySky||'summer-sky.webp');
 const painting=await skyTexture(window.paintedLake||"sundown.webp");
 const billows=await skyTexture(window.cloudBank||"billows.webp");
 const rooms={small:[.9,1.4],family:[1.65,2.4],sofa:[1.65,2.4],large:[2.75,3.4]};
 const space=()=>{
   const size=rooms[$('room').value];
   return size?{scanned:true,x0:-size[0],x1:size[0],z1:size[1]}:{scanned:false};
 };
 const furniture=()=>$('room').value==='sofa'?[{min:[-1.8,-1,.12],max:[-.83,.25,1.9]}]:[];
 const previewHead=new T.Object3D();
 const game=railway({loadTrain,coachModel,marshModel,hillSky,previewHead,windroot,gateModel,scenery,daySky,painting,billows,PW,PH,group:stage,room:{glassZ:0,furniture},space},engine,
 {tone,noise,success:()=>[523,659,784,1046].forEach((f,i)=>tone({f,at:i*.1,d:.4}))});
 journeys.forEach((j,i)=>$('route').add(new Option((i+1)+' · '+j.name,i+1)));
 let cameraRound=0,stationView=false,follow=false,zoom=0,reveal=0;
 const wide=new T.Vector3(),centre=new T.Vector3(),target=new T.Vector3(),close=new T.Vector3();
 $('sky').onclick=()=>{
   stationView=!stationView;
   $('sky').textContent=stationView?'Room view':game.state.world;
   $('sky').setAttribute('aria-pressed',String(stationView));
   pointer=null;
   if(stationView&&follow)$('follow').click();
 };
 $('follow').onclick=()=>{
   if(!follow&&stationView)$('sky').click();
   follow=!follow;
   $('follow').setAttribute('aria-pressed',String(follow));
   $('follow').textContent=follow?'Following':'Follow train';
 };
 // Hold the complete window in view during the climb through the clouds.

 const pan=new T.Vector3();
 const aim=new T.Vector3(),offset=new T.Vector3(),focus=new T.Vector3(),eye=new T.Vector3();
 function frame(dt){
   const {phase}=game.state;
   const tracking=follow&&['approach','loading','lap','unloading','celebrate','return'].includes(phase);
   zoom=T.MathUtils.damp(zoom,tracking?1:0,3,dt);
   const scale=Math.max(1,1.52/cam.aspect);
   game.receiver.getWorldPosition(target);
   target.y+=.089;
   const load=phase==='loading'||phase==='approach'?1:0;
   reveal=T.MathUtils.damp(reveal,load,3,dt);
   const dock=T.MathUtils.smoothstep(-target.z,.25,1.02);
   aim.copy(target).lerp(pan,.91*load);
   aim.y+=.046*load;
   aim.x*=1-dock;
   aim.z+=dock*.094;
   close.copy(aim).add(offset.set(.15*(1-dock)+(side?.79:.29)*load,.24+.057*load,.535+(side?.45:.73)*load).multiplyScalar(scale));
   close.z=Math.max(.08,close.z);
   const crossing=phase==='return'||phase==='celebrate'||phase==='unloading'?1:
     phase==='lap'?T.MathUtils.smoothstep(-target.z,-.62,.04):0;
   if(crossing){
     aim.lerp(new T.Vector3(0,0,0),crossing);
     close.lerp(new T.Vector3(side?.42:0,.14,1.24*scale),crossing);
   }
   if(zoom<.001){focus.copy(aim);eye.copy(close)}
   const blend=1-Math.exp(-dt*5);
   focus.lerp(aim,blend);eye.lerp(close,blend);
   cam.position.copy(wide);
   cam.position.z+=.28*reveal;
   cam.position.lerp(eye,zoom);
   centre.y+=(.089*reveal);
   cam.lookAt(aim.lerpVectors(centre,focus,zoom));
   centre.y-=.089*reveal;
   if(stationView){
     cam.position.set(side?.38:0,.22,1.43*scale);
     cam.lookAt(0,0,0);
   }
   cam.updateMatrixWorld();
 }
 function resize(){
   if(game.trayCentre)pan.copy(game.trayCentre).multiplyScalar(game.root.scale.x).add(game.root.position);
   cameraRound=game.state.round;
   if(!stationView)$('sky').textContent=game.state.world;
   $('route').value=1+(cameraRound-1)%journeys.length;
   renderer.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;
   const extra=Math.max(0,1.18/cam.aspect-1);
   if(!game.state.route)return;
   const {bridge,height}=game.state.route;
   const depth=bridge==='suspension'||bridge==='stone'?.44:bridge?.19:cameraRound%journeys.length===2?.16:0;
   const night=bridge==='suspension';
   key.color.setHex(night?0xffcb9b:0xffefd2);
   key.intensity=night?.96:1.4;
   bounce.intensity=night?.32:.8;
   scene.environmentIntensity=night?.48:.8;
   document.body.style.background=night?'radial-gradient(ellipse at 50% 48%,#384068,#080d23 78%)':'';
   wide.set(side?.69:0,.172+height*.57+extra*.49,1.82+extra*1.58+depth);
   const route=game.state.route;
   if(route.depth){
     const setback=Math.max(1.22,(route.width+.3)/(.34*cam.aspect));
     if(route.shape){
       wide.set(side?setback*.52:0,.62+setback*(side?.41:.78),route.depth+setback*.69);
     }else wide.set(side?setback*.45:0,.73+setback*.51,route.depth+setback);
   }
   centre.set(0,bridge?-.134+height*.43:-.072,route.depth?route.depth*.51:.28);cam.updateProjectionMatrix();frame(0);
 }
 resize();addEventListener('resize',resize);
 $('room').onchange=$('route').onchange=async()=>{await game.previewRoute(Number($('route').value));progress=0;pointer=null;resize()};
 $('view').onclick=()=>{side=!side;$('view').textContent=side?'Front view':'Side view';resize()};
 $('help').onclick=()=>{assist=!assist;$('help').textContent=assist?'Manual':'Assist'};
 let visit=false,heading=0,pitch=0,previous;
 function togglePeek(){
   if(!visit&&$('peek').hidden)return;
   visit=!visit;pointer=null;drag=false;opening=0;heading=pitch=0;
   if(assist)$('help').click();
 }
 $('peek').onclick=togglePeek;
 addEventListener('keydown',e=>{if(e.key==='Escape'&&visit)togglePeek()});
 let drag=false,opening=0;
 const sunstones=stage.getObjectByName('Sun crystals'),gemMatrix=new T.Matrix4();
 const ray=new T.Raycaster(),plane=new T.Plane(new T.Vector3(0,1,0),-game.root.position.y);
 function pick(e){
   if(stationView)return;
   if(visit){
     if(e.type==='pointermove'&&previous){
       heading+=(e.clientX-previous.x)*.007;
       pitch=T.MathUtils.clamp(pitch+(e.clientY-previous.y)*.007,-1.54,1.54);
     }
     previous={x:e.clientX,y:e.clientY};
     return;
   }
   ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},cam);
   if(game.state.phase==='loading'){
     const destination=game.state.wagon;
     if(e.type==='pointerdown'){
       opening=0;drag=false;
       let best=.036;
       for(let i=game.state.released;i<sunstones.count;i++){
         sunstones.getMatrixAt(i,gemMatrix);
         if(!gemMatrix.getMaxScaleOnAxis())continue;
         const centre=new T.Vector3().setFromMatrixPosition(gemMatrix).applyMatrix4(sunstones.matrixWorld);
         const distance=ray.ray.distanceToPoint(centre);
         if(distance<best){best=distance;pointer=centre;drag=true}
       }
       if(drag)return;
     }
     if(drag){
       const a=pan.clone().project(cam),b=destination.clone().project(cam);
       const dx=b.x-a.x,dy=b.y-a.y;
       const t=T.MathUtils.clamp(((2*e.clientX/innerWidth-1-a.x)*dx+(1-2*e.clientY/innerHeight-a.y)*dy)/(dx*dx+dy*dy),0,1);
       const plane=new T.Plane().setFromNormalAndCoplanarPoint(cam.getWorldDirection(new T.Vector3()),pan.clone().lerp(destination,t));
       pointer=ray.ray.intersectPlane(plane,new T.Vector3());
       return;
     }
     const face=new T.Plane().setFromNormalAndCoplanarPoint(toMine(new T.Vector3(),0,1,sandSlope).normalize(),pan);
     pointer=ray.ray.intersectPlane(face,new T.Vector3());
     return;
   }
   pointer=ray.ray.intersectPlane(plane,new T.Vector3());
   // Pick against the actual graded route, including the vertical bridge faces.
   if(!['bridge','build'].includes(game.state.phase))return;
   let best=Infinity;
   const hit=new T.Vector3(),world=new T.Vector3(),spanning=game.state.phase==='bridge';
   for(const point of game.points){
     world.copy(point).multiplyScalar(game.root.scale.x).add(game.root.position);
     for(const h of spanning?[-.2,-.15,-.10,-.05,0,.05,.1,.15,.2]:[0]){
       hit.copy(world);hit.y+=h;
       const d=ray.ray.distanceSqToPoint(hit);
       if(d<best&&d<(spanning?.102:.054)**2){best=d;pointer=world.clone()}
     }
   }
 }
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);pick(e)};
 canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId))pick(e)};
 canvas.onlostpointercapture=()=>{
   if(drag){drag=false;opening=.12}
   else pointer=null;
 };
 let last=performance.now(),progress=0;
 renderer.setAnimationLoop(now=>{
   const dt=Math.max(0,Math.min(.075,(now-last)/1000));last=now;
   const st=game.state;let p=pointer;
   if(st.round!==cameraRound)resize();
   $('room').disabled=$('route').disabled=!['build','bridge'].includes(st.phase);
   if((st.phase==='build'||st.phase==='bridge')&&assist){
     progress=Math.min(game.points.length-1,progress+dt*(st.phase==='bridge'?3:10));
     p=game.points[Math.floor(progress)].clone().multiplyScalar(game.root.scale.x).add(game.root.position);
   }else if(st.phase==='loading'&&assist){
     progress+=dt;
     p=pan.clone();p.x-=.105*Math.cos(progress*3);
   }else progress=0;
   const shape={palm:p,curl:0};
   if(st.phase==='loading'&&!assist){shape.tip=p;shape.pinch=drag?1:0}
   if(st.phase==='loading'){
     previewHead.position.copy(pan).add(toMine(new T.Vector3(),0,mineCentre,recess+(visit?-.042:.21)).multiplyScalar(game.root.scale.x));
   }
   game.update(dt,p?[{id:'touch',assist,shape}]:[]);
   if(opening>0&&(opening-=dt)<=0)pointer=null;
   if(st.phase==='lap'){assist=false;$('help').textContent='Assist'}
   $('guide').textContent=st.phase==='bridge'?(st.bridges>1?'Build '+st.bridges+' bridges':'Sweep the '+st.route.bridge+' bridge')+' · '+st.beams+'/'+st.beamCount:
     st.phase==='settle'?'Locking the beams…':st.phase==='fasten'?'Fastening the rails…':
     st.phase==='build'?'Drag along the blue rails · '+st.built+'/'+st.total+' · '+st.roomLength.toFixed(1)+' m':
     st.phase==='approach'?'The Emerald Express arrives':
     st.phase==='loading'?(st.holding?(st.aimed?'Release into the wagon':'Drag to the wagon'):st.released<capacity?'Sweep sand · drag uncovered gems':'Loading')+' · '+st.cargo+'/'+capacity:
     st.phase==='unloading'?'Unloading at the station · '+st.unloaded+'/'+capacity:
     st.phase==='celebrate'?'Delivery '+st.deliveries+' complete!':
     st.phase==='return'?'Returning through '+st.world:st.phase==='lap'?'Travelling to '+st.world:'Track complete!';
   if(stationView)$('guide').textContent=assist?'Building and loading…':st.world;
   $('peek').hidden=stationView||st.phase!=='loading'||st.holding||st.cargo!==st.released||st.cargo===capacity||game.root.scale.x<.56;
   $('peek').textContent=visit?'Pull back':'Peek inside';
   $('sky').hidden=$('view').hidden=$('help').hidden=visit;
   frame(dt);
   if(st.inside){
     $('guide').textContent='Drag to look around';
     cam.position.copy(previewHead.position);
     cam.rotation.set(pitch,game.hall.rotation.y+heading,0,'YXZ');
   }
   const fov=st.inside?86:42;
   if(cam.fov!==fov){cam.fov=fov;cam.updateProjectionMatrix()}
   renderer.render(scene,cam);
 });
}
start().catch(e=>{$('guide').textContent=e.message;console.error(e)});

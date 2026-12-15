import {builds} from './builds.js';
import {kit} from './art.js';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {skyTexture} from './texture.js';
import {bramble,sunset} from './fleet.js';
import {railway} from './play.js';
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
 const model=async name=>(await loader.loadAsync('../model/'+name+'.glb')).scene;
 async function loadTrain(name){
   if(name===bramble)return {bramble:await model('Bramble')};
   if(name===sunset){
     const [cab,trailer]=await Promise.all(['SunsetCab','SunsetTrailer'].map(model));
     return {cab,trailer};
   }
   return {engine:await model('emerald-express'),coachModel:await model('LanternCoach').catch(()=>null)};
 }
 const {engine,coachModel}=await loadTrain();
 const [windroot,gateModel,scenery,marshModel]=await Promise.all(['Windroot','Gates','Wayside','LanternMarsh'].map(model));
 const [hillSky,daySky,painting,billows]=await Promise.all(['honeywind','summer-sky','sundown','billows'].map(n=>skyTexture(n+'.webp')));
 const rooms={small:[.9,1.4],family:[1.65,2.4],sofa:[1.65,2.4],large:[2.75,3.4]};
 const space=()=>{
   const size=rooms[$('room').value];
   return size?{scanned:true,x0:-size[0],x1:size[0],z1:size[1]}:{scanned:false};
 };
 const furniture=()=>$('room').value==='sofa'?[{min:[-1.8,-1,.12],max:[-.83,.25,1.9]}]:[];
 const game=railway({loadTrain,coachModel,marshModel,hillSky,windroot,gateModel,scenery,daySky,painting,billows,PW,PH,group:stage,room:{glassZ:0,furniture},space},engine,
 {tone,noise});
 builds.forEach((j,i)=>$('route').add(new Option((i+1)+' · '+j.name,i+1)));
 let cameraRound=0,stationView=false,follow=false,zoom=0;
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

 const aim=new T.Vector3(),offset=new T.Vector3(),focus=new T.Vector3(),eye=new T.Vector3();
 function frame(dt){
   const {phase}=game.state;
   const tracking=follow&&['lap','return'].includes(phase);
   zoom=T.MathUtils.damp(zoom,tracking?1:0,3,dt);
   const scale=Math.max(1,1.52/cam.aspect);
   game.receiver.getWorldPosition(target);
   target.y+=.089;
   const dock=T.MathUtils.smoothstep(-target.z,.25,1.02);
   aim.copy(target);
   aim.x*=1-dock;
   aim.z+=dock*.094;
   close.copy(aim).add(offset.set(.15*(1-dock),.24,.535).multiplyScalar(scale));
   close.z=Math.max(.08,close.z);
   const crossing=phase==='return'?1:
     phase==='lap'?T.MathUtils.smoothstep(-target.z,-.62,.04):0;
   if(crossing){
     aim.lerp(new T.Vector3(0,0,0),crossing);
     close.lerp(new T.Vector3(side?.42:0,.14,1.24*scale),crossing);
   }
   if(zoom<.001){focus.copy(aim);eye.copy(close)}
   const blend=1-Math.exp(-dt*5);
   focus.lerp(aim,blend);eye.lerp(close,blend);
   cam.position.copy(wide);
   cam.position.lerp(eye,zoom);
   cam.lookAt(aim.lerpVectors(centre,focus,zoom));
   if(stationView){
     cam.position.set(side?.38:0,.22,1.43*scale);
     cam.lookAt(0,0,0);
   }
   cam.updateMatrixWorld();
 }
 function resize(){
   cameraRound=game.state.round;
   if(!stationView)$('sky').textContent=game.state.world;
   $('route').value=1+(cameraRound-1)%builds.length;
   renderer.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;
   const extra=Math.max(0,1.18/cam.aspect-1);
   if(!game.state.route)return;
   const {bridge,height}=game.state.route;
   const depth=bridge?.44:cameraRound%builds.length===2?.16:0;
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
 const ray=new T.Raycaster(),plane=new T.Plane(new T.Vector3(0,1,0),-game.root.position.y);
 function pick(e){
   if(stationView)return;
   ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},cam);
   pointer=ray.ray.intersectPlane(plane,new T.Vector3());
   if(game.state.phase!=='build')return;
   let best=.054**2;
   const world=new T.Vector3();
   for(const point of game.points){
     world.copy(point).multiplyScalar(game.root.scale.x).add(game.root.position);
     const d=ray.ray.distanceSqToPoint(world);
     if(d<best){best=d;pointer=world.clone()}
   }
 }
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);pick(e)};
 canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId))pick(e)};
 canvas.onlostpointercapture=()=>{pointer=null};
 let last=performance.now(),progress=0;
 renderer.setAnimationLoop(now=>{
   const dt=Math.max(0,Math.min(.075,(now-last)/1000));last=now;
   const st=game.state;let p=pointer;
   if(st.round!==cameraRound)resize();
   $('room').disabled=$('route').disabled=st.phase!=='build';
   if(st.phase==='build'&&assist){
     progress=Math.min(game.points.length-1,progress+dt*10);
     p=game.points[Math.floor(progress)].clone().multiplyScalar(game.root.scale.x).add(game.root.position);
   }else progress=0;
   const shape={palm:p,curl:0};
   game.update(dt,p?[{id:'touch',shape}]:[]);
   if(st.phase==='lap'){assist=false;$('help').textContent='Assist'}
   $('guide').textContent=stationView?st.world:
     st.phase==='fasten'?'Fastening the rails…':
     st.phase==='build'?st.route.name+' · '+st.built+'/'+st.total+' · '+st.roomLength.toFixed(1)+' m':
     st.phase==='return'?'Returning through '+st.world:st.phase==='lap'?'Travelling to '+st.world:'Track complete!';
   frame(dt);
   renderer.render(scene,cam);
 });
}
start().catch(e=>{$('guide').textContent=e.message;console.error(e)});

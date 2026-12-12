import {capacity} from './cargo.js';
import {journeys} from './route.js';
import {kit} from './art.js';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {valleyTexture} from './lake.js';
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
 const asset=window.railModel?await loader.parseAsync(Uint8Array.from(atob(window.railModel),c=>c.charCodeAt(0)).buffer,''):await loader.loadAsync('../model/emerald-express.glb');
 const painting=await valleyTexture(window.paintedLake||"emerald-valley.webp");
 const game=railway({painting,PW,PH,group:stage,room:{glassZ:0},space:()=>({scanned:true,z1:3})},asset.scene,
 {tone,noise,success:()=>[523,659,784,1046].forEach((f,i)=>tone({f,at:i*.1,d:.4}))});
 journeys.forEach((j,i)=>$('route').add(new Option((i+1)+' · '+j.name,i+1)));
 let cameraRound=0,follow=false,zoom=0,reveal=0;
 const wide=new T.Vector3(),centre=new T.Vector3(),target=new T.Vector3(),close=new T.Vector3();
 $('follow').onclick=()=>{
   follow=!follow;
   $('follow').setAttribute('aria-pressed',String(follow));
   $('follow').textContent=follow?'Following':'Follow train';
 };
 // The inspection camera stays outside the wall, even at the wharf.
 const wagon=stage.getObjectByName('Crystal Wagon');
 const pan=new T.Vector3();
 const aim=new T.Vector3(),offset=new T.Vector3(),focus=new T.Vector3(),eye=new T.Vector3();
 function frame(dt){
   const {phase}=game.state;
   const tracking=follow&&['approach','loading','lap','unloading','celebrate','return'].includes(phase);
   zoom=T.MathUtils.damp(zoom,tracking?1:0,3,dt);
   const scale=Math.max(1,1.52/cam.aspect);
   wagon.getWorldPosition(target);
   target.y+=.089;
   const load=phase==='loading'||phase==='approach'?1:0;
   reveal=T.MathUtils.damp(reveal,load,3,dt);
   const dock=T.MathUtils.smoothstep(-target.z,.25,1.02);
   aim.copy(target).lerp(pan,.60*load);
   aim.y+=.052*load;
   aim.x*=1-dock;
   if(phase==="return"){aim.x=target.x*.68;aim.y+=.06}
   aim.z+=dock*.094;
   close.copy(aim).add(offset.set(.15*(1-dock),.24,.535+.54*load).multiplyScalar(scale));
   close.z=Math.max(.08,close.z);
   if(phase==="return"){close.x=target.x*.17;close.z=.36*scale;close.y=.18}
   if(zoom<.001){focus.copy(aim);eye.copy(close)}
   const blend=1-Math.exp(-dt*5);
   focus.lerp(aim,blend);eye.lerp(close,blend);
   cam.position.copy(wide);
   cam.position.z+=.28*reveal;
   cam.position.lerp(eye,zoom);
   centre.y+=(.089*reveal);
   cam.lookAt(aim.lerpVectors(centre,focus,zoom));
   centre.y-=.089*reveal;
   cam.updateMatrixWorld();
 }
 function resize(){
   pan.copy(game.trayCentre).add(game.root.position);
   cameraRound=game.state.round;
   $('route').value=1+(cameraRound-1)%journeys.length;
   renderer.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;
   const extra=Math.max(0,1.18/cam.aspect-1);
   const {bridge,height}=game.state.route;
   const depth=bridge==='suspension'||bridge==='stone'?.44:bridge?.19:cameraRound%5===2?.16:0;
   const night=bridge==='suspension';
   key.color.setHex(night?0xffcb9b:0xffefd2);
   key.intensity=night?.96:1.4;
   bounce.intensity=night?.32:.8;
   scene.environmentIntensity=night?.48:.8;
   document.body.style.background=night?'radial-gradient(ellipse at 50% 48%,#384068,#080d23 78%)':'';
   wide.set(side?.69:0,.172+height*.57+extra*.49,1.82+extra*1.58+depth);
   centre.set(0,bridge?-.134+height*.43:-.072,.28);cam.updateProjectionMatrix();frame(0);
 }
 resize();addEventListener('resize',resize);
 $('route').onchange=()=>{game.previewRoute(Number($('route').value));progress=0;pointer=null;resize()};
 $('view').onclick=()=>{side=!side;$('view').textContent=side?'Front view':'Side view';resize()};
 $('help').onclick=()=>{assist=!assist;$('help').textContent=assist?'Manual':'Assist'};
 const ray=new T.Raycaster(),plane=new T.Plane(new T.Vector3(0,1,0),-game.root.position.y);
 function pick(e){
   ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},cam);
   if(game.state.phase==='loading'){
     const face=new T.Plane().setFromNormalAndCoplanarPoint(cam.getWorldDirection(new T.Vector3()),pan);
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
 canvas.onlostpointercapture=()=>pointer=null;
 let last=performance.now(),progress=0;
 renderer.setAnimationLoop(now=>{
   const dt=Math.max(0,Math.min(.075,(now-last)/1000));last=now;
   const st=game.state;let p=pointer;
   if(st.round!==cameraRound)resize();
   $('route').disabled=!['build','bridge'].includes(st.phase);
   if((st.phase==='build'||st.phase==='bridge')&&assist){
     progress=Math.min(game.points.length-1,progress+dt*(st.phase==='bridge'?3:10));
     p=game.points[Math.floor(progress)].clone().multiplyScalar(game.root.scale.x).add(game.root.position);
   }else if(st.phase==='loading'&&assist){
     progress+=dt;
     p=pan.clone();p.x-=.105*Math.cos(progress*3);
   }else progress=0;
   game.update(dt,p?[{id:'touch',shape:{palm:p,curl:0}}]:[]);
   if(st.phase==='lap'){assist=false;$('help').textContent='Assist'}
   $('guide').textContent=st.phase==='bridge'?'Sweep the '+st.route.bridge+' bridge · '+st.beams+'/'+st.route.bays:
     st.phase==='settle'?'Locking the beams…':st.phase==='fasten'?'Fastening the rails…':
     st.phase==='build'?'Drag along the blue rails · '+st.built+'/'+st.total:
     st.phase==='approach'?'The Emerald Express arrives':
     st.phase==='loading'?(st.released<capacity?'Dig through the sand':'Loading')+' · '+st.cargo+'/'+capacity:
     st.phase==='unloading'?'Rosebank Wharf · '+st.unloaded+'/'+capacity:
     st.phase==='celebrate'?'Delivery '+st.deliveries+' complete!':
     st.phase==='return'?'Through the valley':st.phase==='lap'?'Bound for Rosebank':'Track complete!';
   frame(dt);
   renderer.render(scene,cam);
 });
}
start().catch(e=>{$('guide').textContent=e.message;console.error(e)});

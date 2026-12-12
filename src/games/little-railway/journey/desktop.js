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
 let cameraRound=0,follow=false,zoom=0;
 const wide=new T.Vector3(),centre=new T.Vector3(),target=new T.Vector3(),close=new T.Vector3();
 $('follow').onclick=()=>{
   follow=!follow;
   $('follow').setAttribute('aria-pressed',String(follow));
   $('follow').textContent=follow?'Following':'Follow train';
 };
 // Only the desktop camera moves. Pull back before the engine re-enters the wall.
 function frame(dt){
   asset.scene.getWorldPosition(target);
   const {phase}=game.state;
   const pickup=phase==='approach'||phase==='boarding',drop=phase==='unloading';
   const tracking=follow&&(pickup||drop||phase==='lap');
   zoom=T.MathUtils.damp(zoom,tracking?1:0,4,dt);
   const scale=Math.max(1,1.52/cam.aspect);
   const leaving=phase==='return';
   const side=leaving?1:pickup||target.x<0?-1:1;
   const station=pickup||drop||leaving?1:phase==='lap'?1-T.MathUtils.smoothstep(target.z,side<0?.47:-.12,side<0?.69:.35):0;
   close.set(.185,.153,.434).multiplyScalar(scale).add(target);
   target.y+=.101;
   const stop=new T.Vector3(side*.26,game.root.position.y+.073,.182);
   target.lerp(stop,station);
   close.lerp(new T.Vector3(-side*.248,.139,.407).multiplyScalar(scale).add(stop),station);
   cam.position.lerpVectors(wide,close,zoom);
   cam.lookAt(target.lerp(centre,1-zoom));
   cam.updateMatrixWorld();
 }
 function resize(){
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
   wide.set(side?.69:0,.38+height*.57+extra*.49,1.82+extra*1.58+depth);
   centre.set(0,bridge?-.094+height*.43:-.032,.28);cam.updateProjectionMatrix();frame(0);
 }
 resize();addEventListener('resize',resize);
 $('route').onchange=()=>{game.previewRoute(Number($('route').value));progress=0;pointer=null;resize()};
 $('view').onclick=()=>{side=!side;$('view').textContent=side?'Front view':'Side view';resize()};
 $('help').onclick=()=>{assist=!assist;$('help').textContent=assist?'Manual':'Assist'};
 const ray=new T.Raycaster(),plane=new T.Plane(new T.Vector3(0,1,0),-game.root.position.y);
 function pick(e){
   ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},cam);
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
   $('route').disabled=!['arrival','build','bridge'].includes(st.phase);
   if((st.phase==='build'||st.phase==='bridge')&&assist){
     progress=Math.min(game.points.length-1,progress+dt*(st.phase==='bridge'?3:10));
     p=game.points[Math.floor(progress)].clone().multiplyScalar(game.root.scale.x).add(game.root.position);
   }else progress=0;
   game.update(dt,p?[{id:'touch',shape:{palm:p,curl:0}}]:[]);
   if(st.phase==='gold'){assist=false;$('help').textContent='Assist'}
   $('guide').textContent=st.phase==='bridge'?'Sweep the '+st.route.bridge+' bridge · '+st.beams+'/'+st.route.bays:
     st.phase==='settle'?'Locking the beams…':st.phase==='fasten'?'Fastening the rails…':
     st.phase==='build'?'Drag along the blue rails · '+st.built+'/'+st.total:
     st.phase==='approach'?'Next stop · Pine Hollow':st.phase==='boarding'?'Boarding · '+st.aboard+'/4':
     st.phase==='unloading'?'Welcome to Rosebank':st.phase==='return'?'Through the valley':
     st.phase==='lap'?'Victory lap '+st.round:st.phase==='arrival'?'The Emerald Express arrives':'All aboard!';
   frame(dt);
   renderer.render(scene,cam);
 });
}
start().catch(e=>{$('guide').textContent=e.message;console.error(e)});

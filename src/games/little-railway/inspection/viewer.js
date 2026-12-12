import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { fitRunningGear, REV, onTestBend } from '../model/motion.js';
import { wake, chuff, whistle } from './sound.js';

const $=id=>document.getElementById(id), toggle=(el,b)=>el.setAttribute('aria-pressed',String(b));
const views=[...document.querySelectorAll('[data-view]')];
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
async function start(){
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:false});
 $('stage').appendChild(renderer.domElement);
 renderer.setClearColor(0,0);renderer.setPixelRatio(Math.min(devicePixelRatio,2));
 renderer.toneMapping=T.ACESFilmicToneMapping; renderer.toneMappingExposure=1.03;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(32,1,.001,6);
 const pmrem=new T.PMREMGenerator(renderer),studio=new RoomEnvironment();
 scene.environment=pmrem.fromScene(studio,.015).texture;
 pmrem.dispose();studio.dispose();scene.environmentIntensity=.63;
 const key=new T.DirectionalLight(0xfff2d9,1.95);
 key.position.set(.38,.65,.24);key.castShadow=true;
 Object.assign(key.shadow.camera,{left:-.38,right:.38,bottom:-.38,top:.38,near:.02,far:1.7});
 key.shadow.mapSize.set(1536,1536);key.shadow.bias=-.00022;key.shadow.normalBias=.00034;
 scene.add(key);
 const rim=new T.DirectionalLight(0xffdfab,1.28);rim.position.set(-.5,.4,-.4);scene.add(rim);
 const ctl=new OrbitControls(cam,renderer.domElement);
 ctl.minDistance=.048;ctl.maxDistance=2;ctl.enableDamping=true;ctl.dampingFactor=.15;
 const loader=new GLTFLoader();
 const gltf=window.railModel?await loader.parseAsync(Uint8Array.from(atob(window.railModel),c=>c.charCodeAt(0)).buffer,''):
   await loader.loadAsync(new URL('../model/emerald-express.glb',document.baseURI).href);
 const engine=gltf.scene;scene.add(engine);const drive=fitRunningGear(engine);
 let tris=0,draws=0;
 engine.traverse(o=>{if(o.isMesh){o.castShadow=o.receiveShadow=true;tris+=o.geometry.index.count/3;draws++;}});
 const white=new T.Color(0xffffff);
 const track=new T.Group(),loop=new T.Group();scene.add(track,loop);
 const wood=new T.MeshStandardMaterial({color:0x884620,roughness:.6});
 const steel=new T.MeshStandardMaterial({color:0xc2b8a4,roughness:.29,metalness:.77});
 const iron=new T.MeshStandardMaterial({color:0x42352d,roughness:.45,metalness:.48});
 function mesh(parent,geo,material,x,y,z){
   const o=new T.Mesh(geo,material);o.position.set(x,y,z);parent.add(o);o.receiveShadow=true;return o;
 }
 const pitch=.032,R=.36,segment=2*Math.PI/72;
 function sleepers(parent,count,bend){
   const timbers=new T.InstancedMesh(new RoundedBoxGeometry(.141,.011,.019,1,.0012),wood,count);
   const pads=new T.InstancedMesh(new T.BoxGeometry(.019,.002,.014),iron,count*2);
   const bolts=new T.InstancedMesh(new T.CylinderGeometry(.00135,.00145,.002,6),steel,count*4);
   const pose=new T.Object3D();
   for(let i=0;i<count;i++){
     let t=bend?i*segment:0;
     pose.rotation.y=-t;
     function place(inst,index,r,h){
       pose.position.set((bend?R:0)*Math.cos(t)+r*Math.cos(t),h,bend?(R+r)*Math.sin(t):(i-(count-1)/2)*pitch);
       pose.updateMatrix();inst.setMatrixAt(index,pose.matrix);
     }
     place(timbers,i,0,-.0138);
     timbers.setColorAt(i,white.clone().multiplyScalar(.6+.45*((i*31)%13)/13));
     for(let j=0;j<2;j++){
       let x=j?.04:-.04;
       place(pads,2*i+j,x,-.0078);
       for(let k=0;k<2;k++)place(bolts,i*4+j*2+k,x+(k?.007:-.007),-.006);
     }
   }
   for(const o of [timbers,pads,bolts]){o.receiveShadow=true;parent.add(o)}
 }
 sleepers(track,21,false);sleepers(loop,72,true);
 for(const x of [-.04,.04]){
   for(const [w,h,y] of [[.004,.002,-.001],[.002,.004,-.004],[.008,.0015,-.0065]]){
     mesh(track,new T.BoxGeometry(w,h,.69),steel,x,y,0);
     const r=R+x;
     mesh(loop,new T.LatheGeometry([[r-w/2,-h/2],[r+w/2,-h/2],[r+w/2,h/2],[r-w/2,h/2],[r-w/2,-h/2]].map(p=>new T.Vector2(...p)),256),steel,0,y,0);
   }
 }
 const floor=mesh(scene,new T.PlaneGeometry(3,3),new T.ShadowMaterial({opacity:.23}),0,-.0195,0);
 floor.rotation.x=-Math.PI/2;
 function haze(){
   const c=document.createElement('canvas');c.width=c.height=128;
   const g=c.getContext('2d'),grad=g.createRadialGradient(64,64,0,64,64,64);
   grad.addColorStop(0,'#fff');grad.addColorStop(.42,'#ffffff82');grad.addColorStop(1,'#ffffff00');
   g.fillStyle=grad;g.fillRect(0,0,128,128);return new T.CanvasTexture(c);
 }
 const map=haze();
 const contact=mesh(scene,new T.PlaneGeometry(.26,.48),new T.MeshBasicMaterial({map,color:0x372315,transparent:true,opacity:.38,depthWrite:false}),0,-.019,0);
 contact.rotation.x=-Math.PI/2;
 const lamp=new T.Sprite(new T.SpriteMaterial({map,color:0xffce6d,transparent:true,opacity:.47,blending:T.AdditiveBlending,depthWrite:false}));
 lamp.scale.setScalar(.041);engine.getObjectByName('Headlamp').add(lamp);
 const clouds=Array.from({length:28},()=>{
   const o=new T.Sprite(new T.SpriteMaterial({map,transparent:true,depthWrite:false}));
   scene.add(o);o.visible=false;return {o,t:10};
 });
 let view='portrait',playing=!reduce,distance=.012,direction=1,steam=!reduce,sound=false,speed=0,release=0,burst=0;
 const pos=new T.Vector3(),target=new T.Vector3();let easing=false;
 const cameras={
   portrait:[[.51,.195,.319],[0,.079,0]],gear:[[.364,.047,.015],[.04,.044,.038]],
   cab:[[.058,.144,-.285],[0,.113,-.088]],below:[[.21,-.451,.14],[0,.014,0]],
   curve:[[.87,1.25,.89],[-.36,-.070,0]]
 };
 function change(next,snap=false){
   view=next;document.body.classList.toggle('close',next!=='portrait');for(const v of views)toggle(v,v.dataset.view===next);
   loop.visible=next==='curve';track.visible=!loop.visible&&next!=='below';
   contact.visible=floor.visible=next!=='below';
   const [eye,look]=cameras[view];target.fromArray(look);
   const ratio=innerWidth/innerHeight;
   const factor=Math.max(innerHeight<550?1.18:1, (view==='curve'?1.65:1.22)/ratio);
   pos.fromArray(eye).sub(target).multiplyScalar(factor).add(target);
   if(snap||reduce){cam.position.copy(pos);ctl.target.copy(target);ctl.update();easing=false}
   else easing=true;
 }
 ctl.addEventListener('start',()=>{easing=false;document.body.classList.add('close');for(const v of views)toggle(v,false)});
 function size(){renderer.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();change(view,true)}
 addEventListener('resize',size);size();
 views.forEach(v=>v.onclick=()=>change(v.dataset.view));
 function run(on){playing=on;$('play').textContent=on?'Pause':'Run'}
 run(playing);toggle($('steam'),steam);
 $('play').onclick=()=>run(!playing);
 $('reverse').onclick=()=>{direction*=-1;$('reverse').textContent=direction===1?'Reverse':'Forward';run(true)};
 $('steam').onclick=()=>{steam=!steam;toggle($('steam'),steam)};
 $('audio').onclick=()=>{sound=!sound;if(sound)wake();toggle($('audio'),sound)};
 $('whistle').onclick=()=>{whistle();burst=.7};
 $('statsBtn').onclick=()=>{$('stats').hidden=!$('stats').hidden;toggle($('statsBtn'),!$('stats').hidden)};
 $('speed').oninput=()=>{$('rate').value=$('speed').value+'%'};
 $('phase').oninput=()=>{run(false);speed=0;distance=REV*(Math.floor(distance/REV)+Number($('phase').value)/360);$('degrees').value=$('phase').value+'°'};
 addEventListener('keydown',e=>{if(e.code==='Space'&&e.target===document.body){e.preventDefault();run(!playing)}});
 $('status').remove();
 let last=performance.now(),time=0,cloudIndex=0,emit=0;
 function frame(now){
   const realDt=Math.max(0,(now-last)/1000),dt=Math.min(.05,realDt);last=now;time+=dt;
   if(easing){
     const f=1-Math.exp(-realDt*8);cam.position.lerp(pos,f);ctl.target.lerp(target,f);
     if(cam.position.distanceTo(pos)<.00005)easing=false;
   }
   ctl.update();
   release=T.MathUtils.clamp(release+dt*(playing?8:speed===0?-6:0),0,1);
   const goal=playing&&release===1?REV*direction*Number($('speed').value)/100:0;
   speed=T.MathUtils.damp(speed,goal,11,dt);
   if(Math.abs(speed)<.0001&&!goal)speed=0;
   const prev=Math.floor(4*distance/REV);
   distance+=dt*speed;drive(distance,release);
   const beat=Math.floor(4*distance/REV);
   if(prev!==beat&&sound)chuff(beat);
   const angle=Math.round(360*T.MathUtils.euclideanModulo(distance/REV,1));
   if(speed||playing){$('phase').value=angle;$('degrees').value=angle+'°'}
   if(loop.visible){
     onTestBend(engine,distance,R);loop.position.x=-R;
   }else{
     engine.position.set(0,0,0);engine.rotation.y=0;
     track.position.z=-T.MathUtils.euclideanModulo(distance+pitch/2,pitch)+pitch/2;
   }
   contact.position.x=engine.position.x;contact.position.z=engine.position.z;contact.rotation.z=engine.rotation.y;
   emit-=dt;burst-=dt;
   if(steam&&(emit<=0||beat!==prev)){
     const c=clouds[cloudIndex++%clouds.length];c.t=0;c.o.visible=true;
     engine.getObjectByName(burst>0?'Whistle':'Exhaust').getWorldPosition(c.o.position);
     c.z=-speed*.54;c.k=burst>0?.5:1;c.v=.085+Math.random()*.05;c.seed=time*12;
     emit=burst>0?.04:speed?.1:.25;
   }
   for(const c of clouds)if(c.o.visible){
     c.t+=dt;const u=c.t/1.5;
     if(u>=1||!steam){c.o.visible=false;continue}
     c.o.position.x+=.012*Math.cos(c.seed+u*7)*dt;c.o.position.y+=c.v*dt;
     if(!loop.visible)c.o.position.z+=dt*c.z;
     c.o.scale.setScalar((.013+.096*u)*c.k);
     c.o.material.opacity=.56*(1-u)**2;
   }
   if(!$('stats').hidden)$('stats').textContent='310 mm over buffers · Ø 68 mm drivers\n'+tris.toLocaleString('en-GB')+' triangles · '+draws+' engine draws\n'+(loop.visible?'360 mm radius':'80 mm track centres')+' · '+Math.round(speed*1000)+' mm/s';
   renderer.render(scene,cam);
 }
 renderer.setAnimationLoop(frame);
}
start().catch(e=>{console.error(e);$('status').textContent='Could not start the 3D viewer. '+e.message});

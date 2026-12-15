import {bramble,sunset} from './fleet.js';
import {angler,skiff,flotilla} from './neighbours.js';
import {shower} from './weather.js';
import {koi,waterLilies} from './koi.js';
import {willowCrown,ferryLoft} from './shore.js';
import {breeze} from './breeze.js';
import * as T from 'three';
import {kit,mesh,group,pane} from './art.js';
import {marshRoute} from './valley-route.js';

const water=-.046;
const output=`
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
`;
const poles=[[-.51,.27,-.94],[.515,.25,-1.25],[-1.46,.27,-3.06],
  [.71,.244,-3.82],[1.8,.228,-3.82],[-1.87,.25,-1.994],[-.7,.265,-1.46]];
export const marshHooks=poles.map(([x,y,z],i)=>({i,p:new T.Vector3(x+.057,y,z),kind:'pendant',size:1.07}));
marshHooks.push({i:7,p:new T.Vector3(.315,.346,-2.33),kind:'Bell',size:.72});

// Plane coordinates, the reflected sky and the moon all use the same rail-space
// eye ray. The water stays fixed in both eyes even when leaning across the sill.
function horizon(parent,clock,night,beam,rain){
 const mat=new T.ShaderMaterial({...pane,side:T.BackSide,depthWrite:false,
 uniforms:{clock,night,beam,rain},
 vertexShader:`
 varying vec3 point,eye;
 void main(){
   point=position;
   eye=(inverse(modelViewMatrix)*vec4(0.,0.,0.,1.)).xyz;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   gl_Position.z=gl_Position.w;
 }`,
 fragmentShader:`
 uniform float clock,night,rain;
 uniform vec3 beam;
 varying vec3 point,eye;
 void main(){
   vec3 ray=normalize(point-eye);
   float a=atan(ray.x,-ray.z);
   float h=abs(ray.y);
   bool wet=ray.y<0. && eye.y>-.046;
   vec3 p=eye+ray*((-.046-eye.y)/min(ray.y,-.0001));
   float waves=0.;
   float pixel=max(.00065,fwidth(ray.y));
   if(wet){
     float f=p.z*71.+1.74*sin(p.x*9.+clock*.6+p.z*8.)+sin(p.x*23.-clock*.48);
     float variation=.5+.5*sin(p.x*15.+p.z*12.+sin(p.x*21.+p.z*5.));
     waves=(.22+.78*variation)*(sin(f+clock*1.26)+.5*sin(1.91*f-clock+4.*p.x))*(1.-smoothstep(5.,18.,-p.z));
     waves*=1.+.53*rain;
     h+=waves*.009;
     a+=waves*.016;
   }
   vec3 edge=mix(vec3(.74,.36,.37),vec3(.131,.097,.268),night);
   vec3 blue=mix(vec3(.055,.14,.33),vec3(.006,.014,.072),night);
   vec3 c=mix(edge,blue,smoothstep(-.02,.185,h));
   float d=length(vec2(a-.246,h-.102));
   c+=vec3(.92,.68,.36)*(.36*exp(-d*15.)+1.-smoothstep(.021,.023,d));
   // Separate the banks in stereo. The directions to the moon and stars
   // stay fixed while the nearer layers move past each other.
   float shift=eye.x+eye.z*ray.x;
   for(int i=0;i<3;i++){
     float j=float(i);
     float u=(a+shift*(.008+.011*j))*(12.+4.*j)+j*7.;
     float crest=.5+.5*sin(u*1.12+sin(u*.72));
     float ridge=.042-.016*j+.046*crest*crest+.015*sin(u*2.31)+.004*sin(5.3*u)+.002*sin(17.*u);
     ridge*=.56+.44*smoothstep(.01,.15,abs(a-.246));
     ridge+=.002*sin(311.*a+j)*sin(563.*a);
     c=mix(c,mix(vec3(.093,.131,.241),vec3(.029,.085,.121),j*.5),
       (1.-smoothstep(ridge-.003,ridge+.003,h))*(.64+.13*j));
   }
   c+=vec3(.096,.105,.156)*exp(-h*38.);
   // Two tiny groups of lit windows on the distant shore. Use the same
   // angular coordinates below the horizon, broken up by the existing waves.
   float shore=a+shift*.03;
   float village=min(abs(shore+.276),1.6*abs(shore-.328));
   if(village<.076&&h<.047){
     float row=(shore+.5)*148.;
     float cell=floor(row);
     float seed=fract(.2317*cell*fract(.7263*cell));
     float gap=fract(.529*cell+7.56*seed);
     float reveal=(1.-step(.48,seed))*smoothstep(.11,.54,night+.32-gap*.86);
     vec2 delta=vec2((fract(row)-.31-.38*gap)/148.,h-.007-seed*.015-.003*gap);
     if(wet){
       delta.y*=.48+.25*gap;
       reveal*=.69+.31*sin(clock*1.17+cell*8.);
     }
     float lit=1.-smoothstep(.00045,.00136+pixel,length(delta));
     lit*=(1.-smoothstep(.022,.057,village))*(.45+.55*gap);
     c+=vec3(.94,.443,.122)*lit*reveal*(wet?.26:.69);
   }
   // A low ribbon of cool river mist. Keep the horizon and its reflection
   // continuous across the two eyes, with no transparent fog billboards.
   float veil=.5+.5*sin(11.*a+clock*.104+sin(a*6.-clock*.2));
   c+=vec3(.043,.066,.099)*veil*(1.-smoothstep(.0,.051,abs(h-.014)));
   c+=vec3(.08,.093,.127)*(1.-smoothstep(.0,.012,abs(h-.02*veil-.004)))*(.84-.46*veil);
   if(!wet){
     vec2 field=vec2(a,h)*112.;
     vec2 cell=floor(field);
     float r=fract(17.37*fract(dot(cell,vec2(.17431,.38761)))*fract(dot(cell,vec2(.915,.0442))));
     c+=vec3(.28,.36,.49)*smoothstep(.064,.14,h)*step(.942,r)*(1.-smoothstep(.02,.19,length(fract(field)-.5)));
   }
   if(wet){
     c=mix(c*vec3(.59,.8,.93),vec3(.009,.062,.092),smoothstep(.02,.5,h));
     c+=vec3(.047,.103,.108)*max(0.,waves)*.105;
     float silver=1.-smoothstep(.001,.014+.016*abs(waves),abs(a-.246));
     c+=vec3(.16,.21,.29)*silver*max(0.,waves)*smoothstep(.03,.18,h);
     // Moonlight breaks into pearl points along the strongest crests.
     c+=vec3(.42,.55,.69)*silver*smoothstep(.83,1.38,waves)*smoothstep(.04,.17,h);
     vec2 q=p.xz-beam.xz;
     c+=vec3(.9,.48,.14)*max(0.,1.-dot(q,q)*7.)*(.44+.19*waves)*smoothstep(.05,.48,-beam.z);
   }
   float curtain=rain*(.35+.41*veil+.23*(1.-smoothstep(.01,.13,h)));
   c=mix(c,vec3(.083,.147,.219),curtain*.57);
   gl_FragColor=vec4(c,1.);
   ${output}
 }`});
 const sky=mesh(parent,new T.BoxGeometry(38,38,38),mat);
 sky.renderOrder=8;
}

// Share the same branch movement between the tree and its reflection.
const willow=`
  float flutter=sin(1.16*clock+6.*position.x+.4*position.y)+.33*sin(2.3*clock+position.z*28.);
  v.x+=.018*flutter*smoothstep(.18,.47,position.y)*(1.-smoothstep(.56,.94,position.y));
`;

// The exported shore uses vertex colour. The reflected geometry must
// get the same lower canopy shade, moonlit tips and warm paper as the bank.
function bankLight(name){
 if(name==='LR_Willow')return `
   float crown=smoothstep(.18,.88,position.y);
   float edge=smoothstep(-.72,-.16,position.x);
   float rim=max(0.,dot(normal,vec3(.61,.58,-.53)));
   vec3 cool=mix(vec3(.28,.38,.56),vec3(.065,.165,.32),night);
   tint*=cool*(.73+.42*crown);
   tint+=vec3(.079,.165,.22)*rim*(.23+.77*crown)*(.36+.64*edge);
   tint+=vec3(.09,.035,.008)*edge*(1.-smoothstep(.08,.5,position.y));
 `;
 if(name==='LR_Ferry')return `
   // The three paper panels in blender/marsh/build.py sit behind the
   // lattice. The small amber light at the left comes on after dusk.
   float panes=1.-step(.0003,abs(abs(position.z+2.406)-.004)+abs(abs(position.y-.304)-.048));
   if(position.x<.06)panes*=.23+.77*smoothstep(.45,.82,night);
   if(abs(position.z+2.391)<.0003&&distance(position.xy,vec2(.115,.485))<.029)
     panes=.49+.51*night;
   vec3 indigo=mix(vec3(.64,.57,.74),vec3(.22,.31,.54),night);
   vec3 d=position-vec3(.14,.30,-2.36);
   float warm=1.-smoothstep(.0,.135,dot(d,d));
   tint=mix(tint*indigo+vec3(.22,.072,.009)*warm,tint*vec3(1.,.89,.68),panes);
 `;
 return 'tint*=mix(vec3(.51,.61,.72),vec3(.19,.32,.49),night);';
}

function bankMaterial(o,clock,night){
 const mat=o.material;
 mat.customProgramCacheKey=()=>'marsh-shore-'+o.name;
 mat.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,{clock,night});
   shader.vertexShader='uniform float clock,night;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
     vec3 v=position;
     ${o.name==='LR_Willow'?willow:''}
     vec3 transformed=v;
     vec3 tint=vColor.rgb;
     ${bankLight(o.name)}
     vColor.rgb=tint;`);
 };
}

// Ripple a reflected silhouette below the water, avoiding per-eye render targets.
function mirror(parent,object,clock,night){
 const map=object.material.map;
 const mat=new T.ShaderMaterial({...pane,side:T.DoubleSide,vertexColors:!map,
   uniforms:{clock,night:night??{value:0},painting:{value:map}},transparent:true,depthWrite:false,
   vertexShader:`
   varying vec3 tint;
   varying vec2 tex;
   varying float height;
   uniform float clock,night;
   void main(){
     ${map?'tex=uv;':object.userData.distant?'tint=color.rgb*vec3(.12,.19,.31);':'tint=color.rgb;'}
     ${night&&!map?bankLight(object.name):''}
     height=position.y+.046;
     vec3 v=position;
     ${object.name==='LR_Willow'?willow:''}
     v.x+=.005*sin(91.*v.y+clock*1.3+v.x*7.)*smoothstep(.015,.42,height);
     gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);
   }`,
   fragmentShader:`
   varying vec3 tint;
   varying vec2 tex;
   varying float height;
   uniform float clock;uniform sampler2D painting;
   void main(){
     if(height<0.)discard;
     float ripple=sin(height*174.+clock*1.54+sin(63.*height-clock));
     vec3 mist=vec3(.017,.071,.125);
     gl_FragColor=vec4(mix(mist,${map?'texture2D(painting,tex).rgb':'tint'}*vec3(.65,.76,.85),.52+.21*ripple),.67*(1.-smoothstep(.07,.93,height)));
     ${output}
   }`});
 const reflection=mesh(parent,object.geometry,mat,0,water*2,0);
 reflection.scale.y=-1;
 reflection.renderOrder=1;
 return reflection;
}

function causeway(jetty){
 // Dark piles and paired stringers under the elevated parts of the causeway.
 for(let s=.16;s<marshRoute.length;s+=.235){
   const p=marshRoute.at(s),v=marshRoute.at(s+.235).sub(p);
   const yaw=Math.atan2(v.x,v.z);
   for(const r of [-.044,.044]){
     const x=p.x+r*Math.cos(yaw),z=p.z-r*Math.sin(yaw);
     // The caps sit below water and inside the bearer. The stringers
     // overlap along Z so their end faces are hidden too.
     jetty.add(new T.CylinderGeometry(.008,.009,p.y+.039,5,1,true),0x553e3d,x,p.y/2-.038,z);
     const bar=new T.BoxGeometry(.012,.014,.246);
     bar.setIndex(Array.from(bar.index.array.slice(0,24)));
     jetty.add(bar,0x553440,x+v.x*.5,p.y-.026+v.y*.5,z+v.z*.5,0,-Math.asin(v.y/v.length()),yaw);
   }
 }
}

export function lanternMarsh(root,model,beam){
 const land=group(root),clock={value:0},night={value:0};
 land.name='Lantern Marsh';land.visible=false;
 const rain={value:0};
 horizon(land,clock,night,{value:beam},rain);
 const showering=shower(land,water,clock,rain,pane);
 const drift=breeze(land,true);
 land.traverse(o=>{if(o.material)Object.assign(o.material,pane)});
 if(model){
   land.add(model);
   model.traverse(o=>{
     if(!o.isMesh)return;
     const map=o.material.map;
     o.material.dispose();
     o.material=new T.MeshBasicMaterial({...pane,map,side:T.DoubleSide,vertexColors:!!o.geometry.attributes.color});
     if(o.material.vertexColors){
       if(o.name==='LR_Willow')willowCrown(o);
       if(o.name==='LR_Ferry')ferryLoft(o);
       bankMaterial(o,clock,night);
     }
     if(o.name!=='LR_Reeds')mirror(land,o,clock,night);
   });
 }
 const jetty=kit(land,true);
 for(const [x,y,z] of poles){
   jetty.cyl(0x804d38,x,y/2-.031,z,.009,y+.062,.007,0,6);
   jetty.box(0x693a35,x+.024,y,z,.092,.012,.013);
   jetty.box(0xb06f43,x+.021,y-.024,z,.063,.006,.009,.77);
   jetty.cyl(0xffbd64,x,y+.012,z,.012,.014,.004);
 }
 skiff(jetty,water);
 causeway(jetty);
 const wood=jetty.finish(true);
 bankMaterial(wood,clock,night);
 Object.assign(wood.material,pane);mirror(land,wood,clock,night);
 // Keep only the tiny reflection proxies between trips. Slots 0–3 are
 // Emerald, 4 is Bramble and 5–8 are the four cars of the Local.
 let vehicles,first;
 function train(cars,name){
   vehicles=cars;
   first=name===bramble?4:name===sunset?5:0;
 }
 const doubles=Array.from({length:9},(_,i)=>{
   const k=kit(land,true);
   if(i>3){
     const tram=i===4,cab=i===5,length=tram||cab?.27:.19;
     k.box(tram?0x176374:0xc03e26,0,.066,0,.107,.057,length);
     k.box(0xffc271,0,.111,0,.106,.048,length);
     k.box(tram?0x78412a:0x9d9290,0,.147,0,.111,.024,length);
     if(cab||tram)k.box(0xffde87,0,tram?.08:.158,length*.5,.026,.02,.009);
   }else if(i===1||i===2){
     k.box(0x08604b,0,.064,0,.108,.042,.19);
     k.box(0xffc45e,0,.11,0,.108,.046,.19);
     k.box(0x134353,0,.143,0,.12,.021,.2);
   }else k.box(i?0xa56a38:0x214741,0,.071,0,.116,.088,i?.19:.281);
   if(!i){
     k.box(0xffc25d,0,.093,.151,.044,.042,.008);
     k.box(0x352639,0,.146,-.078,.131,.027,.105);
   }
   const proxy=k.finish(true);proxy.visible=false;
   const copy=mirror(land,proxy,clock);
   return ()=>{
     // If the optional coach asset is missing the wagon still follows the engine.
     const j=!first&&vehicles.length===2&&i>0?(i===3?1:-1):i-first;
     const o=vehicles[j];
     copy.visible=!!o&&o.position.z<-.12;
     if(!copy.visible)return;
     copy.position.set(o.position.x,water*2-o.position.y,o.position.z);
     copy.quaternion.set(-o.quaternion.x,o.quaternion.y,-o.quaternion.z,o.quaternion.w);
   };
 });
 const boats=flotilla(land,water);
 const fish=angler(land,water,o=>mirror(land,o,clock));
 const pose=new T.Object3D();
 // Small paired rings following a drop or a fish, away from the clear lane.
 const rings=new T.InstancedMesh(new T.RingGeometry(.957,1,40).rotateX(-Math.PI/2),
   new T.MeshBasicMaterial({...pane,transparent:true,depthWrite:false,opacity:.38,blending:T.AdditiveBlending}),8);
 rings.name='Lily ripples';rings.frustumCulled=false;rings.renderOrder=2;land.add(rings);
 const silver=new T.Color(0x98dada),fade=new T.Color();
 const swim=koi(land,clock,water,beam,pane),lilies=waterLilies(land,water,pane);
 // Broken gold paths travel out from the lamp feet across the water.
 const pools=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),
   new T.ShaderMaterial({...pane,uniforms:{clock},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
   vertexShader:`varying vec2 st;
   void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec2 st;uniform float clock;
   void main(){
     float u=st.y*72.+clock*2.;
     float w=.5+.28*sin(u)+.21*cos(1.7*u-clock*4.);
     float x=st.x-.5+.075*sin(1.24*u);
     gl_FragColor=vec4(1.,.47,.13,w*(1.-smoothstep(.01,.09+.39*w,abs(x)))*sin(st.y*3.14159)*.74);
     ${output}
   }`}),poles.length+2);
 pools.renderOrder=2;pools.frustumCulled=false;land.add(pools);
 const sources=[...poles,[.16,.32,-2.42],beam];
 let charge=0;
 return {land,train,animate(dt,dusk,glow,progress,visit=true,wet=0,pair=0){
   rain.value=wet;
   showering.visible=wet>.001;
   charge=T.MathUtils.damp(charge,progress,3,dt);
   const t=clock.value+=dt;night.value=T.MathUtils.smoothstep(dusk,.66,1);
   const head=vehicles[0];
   drift(t,head.position,dusk);
   for(const fn of doubles)fn();
   lilies(glow);
   const drops=swim(t);
   boats(t,pair,glow,wet);
   const float=fish(t,dt,glow,visit,wet,drops);
   rings.count=0;
   for(let j=0;j<drops.length+(float?1:0);j++){
     const {x,z,age,life,radius}=drops[j]??float;
     for(let i=0;i<2;i++){
       const u=T.MathUtils.clamp((age-.36*i)/life,0,1);
       if(u<=0||u>=1)continue;
       const r=.006+radius*(1-(1-u)**1.5);
       pose.position.set(x,water+.002,z);
       pose.scale.set(r,1,r*.89);pose.updateMatrix();
       rings.setMatrixAt(rings.count,pose.matrix);
       rings.setColorAt(rings.count++,fade.copy(silver).multiplyScalar(Math.sin(u*Math.PI)*(1-u)));
     }
   }
   if(rings.count)rings.instanceMatrix.needsUpdate=rings.instanceColor.needsUpdate=true;
   sources.forEach((source,i)=>{
     const moving=source===beam;
     const x=moving?beam.x:source[0],z=moving?beam.z:source[2];
     pose.position.set(x+(moving?0:.055),water+.002,z+.17);
     const wake=moving?0:Math.max(0,1-1.4*Math.hypot(x-head.position.x,z-head.position.z));
     const bloom=T.MathUtils.smoothstep(charge,i*.112,i*.112+.26)+.48*wake;
     pose.scale.set(moving?.14:.092+.05*bloom,1,moving?.67:.47+.18*bloom);
     if(moving&&z>-.45)pose.scale.setScalar(0);
     pose.updateMatrix();pools.setMatrixAt(i,pose.matrix);
     if(i<poles.length)glow(x+.057,source[1]-.063,z,.043+.043*(bloom+.1*Math.sin(i+t*2)));
   });
   pools.instanceMatrix.needsUpdate=true;
   glow(.16,.304,-2.394,.088+.066*charge+.061*wet);
   for(let i=0;i<38;i++){
     const x=i%3===0?.74:-.62;
     glow(x+.18*Math.sin(i*73+t*.19),.086+.079*Math.cos(i*4+t*.48),
       -1.45+.38*Math.cos(i*14+t*.21),.004+.009*(.5+.5*Math.sin(4*i+t*2))*(1-wet));
   }
 }};
}

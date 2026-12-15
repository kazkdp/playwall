import * as T from 'three';
import {group,kit,mesh} from './art.js';
import {ice,iceProjection,polarNight,whale} from './polar-night.js';
import {summitRoute} from './hills-route.js';
import {foxes} from './neighbours.js';
import {emerald,bramble} from './fleet.js';

const {sin,cos}=Math;
const {smoothstep:ease}=T.MathUtils;

// Look up the same frost as the sky at the eye ray's intersection
// with the glass. In this mirrored group the eye lies below the lake.
function silver(grain,opacity,vertexColors=false){
 return new T.ShaderMaterial({
   vertexColors,transparent:true,depthWrite:false,
   uniforms:{grain:{value:grain},lake:{value:ice},opacity:{value:opacity}},
   vertexShader:`
     varying vec3 eye,p,ink;
     void main(){
       eye=(inverse(modelViewMatrix)*vec4(0.,0.,0.,1.)).xyz;
       p=position;
       ink=vec3(.009,.02,.052);
       #ifdef USE_COLOR
         ink=color;
       #endif
       #ifdef USE_INSTANCING
         p=(instanceMatrix*vec4(position,1.)).xyz;
         ink=instanceColor;
       #endif
       gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
     }`,
   fragmentShader:`
     varying vec3 eye,p,ink;
     uniform float lake,opacity;
     uniform sampler2D grain;
     ${iceProjection}
     void main(){
       vec2 contact=mix(eye.xz,p.xz,(lake-eye.y)/max(.001,p.y-eye.y));
       vec3 snow=texture2D(grain,iceUV(contact)).rgb;
       float frost=smoothstep(.49,.82,snow.g+.13*snow.r);
       float clear=smoothstep(.0,.36,-p.z)*(1.-.55*frost);
       clear*=1.-.7*smoothstep(13.8,14.6,-p.z);
       gl_FragColor=vec4(ink*vec3(.8,.89,1.)+vec3(.005,.011,.025),opacity*clear);
       #include <tonemapping_fragment>
       #include <colorspace_fragment>
     }`
 });
}

// At this distance one lit doorway and the silhouette of the roof
// describe a home. Bake the whole shore into the trestle batch.
function winterCamp(k){
 const p=summitRoute.at(summitRoute.platform),fires=[];
 const snow=0x809bc4,blue=0x4e638a,wood=0x453644,paper=0xffcc80;
 // Overlapping wind drifts break the horizon and separate the domes
 // from their reflections. Keep a clean edge behind the platform.
 function drift(x,z,w,h,d){
   k.add(new T.SphereGeometry(1,14,4,0,Math.PI*2,0,Math.PI/2).scale(w,h,d),0x708fb6,x,ice,z);
 }
 drift(-1.85,-15.79,2.28,.13,1.34);
 drift(1.56,-16.31,2.73,.15,1.84);
 drift(0,-14.89,1.04,.183,.759);
 drift(-2.94,-16.65,1.33,.072,.83);
 function tent(x,z,r,canvas){
   const floor=x===0?p.y+.044:ice+.115;
   const top=floor+1.29*r;
   // Two folds of canvas over a pole, with a lit gap under the fly.
   for(const side of [-1,1]){
     k.box(canvas,x+side*.5*r,floor+.64*r,z,1.71*r,.047*r,1.77*r,-side*.91);
     k.box(snow,x+side*.95*r,floor+.047*r,z,.16*r,.11*r,1.79*r);
   }
   k.box(wood,x,top,z,.052*r,.056*r,2.09*r);
   k.add(new T.CylinderGeometry(1,1,1,3).rotateX(-Math.PI/2).scale(1.12*r,.84*r,1.66*r),
     canvas,x,floor+.42*r,z);
   k.box(wood,x,floor+.38*r,z+.71*r,.52*r,.76*r,.31*r);
   k.box(paper,x,floor+.36*r,z+.874*r,.407*r,.72*r,.016*r);
   k.box(wood,x,floor+.36*r,z+.889*r,.033*r,.72*r,.022*r);
   fires.push([x,floor+.34*r,z+.92*r,r*.85]);
 }
 function dome(x,z,r){
   const floor=ice+.122;
   drift(x,z,r*1.64,.13,r*1.51);
   k.add(new T.SphereGeometry(r,12,5,0,Math.PI*2,0,Math.PI/2).scale(1,.76,1),snow,x,floor,z);
   k.cyl(blue,x,floor-.044,z,r,.088,r,0,12);
   const arch=new T.CylinderGeometry(.32*r,.32*r,.58*r,10,1,false,0,Math.PI);
   k.add(arch.rotateX(Math.PI/2).rotateZ(Math.PI/2),blue,x,floor,z+.94*r);
   k.add(new T.CircleGeometry(.235*r,9,0,Math.PI),paper,x,floor,z+1.24*r);
   k.box(paper,x,floor-.021,z+1.24*r,.46*r,.042,.008);
   fires.push([x,floor+.057*r,z+1.26*r,r*.76]);
 }
 // A small raised canvas waiting room directly behind the platform.
 tent(0,p.z-.553,.274,0xb87a60);
 for(const x of [-.29,.29])k.box(blue,x,ice+.101,p.z-.522,.063,.21,.39);
 k.box(wood,0,p.y+.012,p.z-.52,.66,.062,.4);
 dome(-.86,-14.95,.325);tent(-1.65,-15.54,.29,blue);
 dome(-2.26,-14.96,.205);dome(-3.27,-16.34,.291);
 tent(.87,-15.27,.27,0xab7158);dome(1.48,-15.04,.283);
 dome(2.36,-16.64,.376);tent(2.96,-16.48,.22,blue);
 // A few more windows beyond the drifts imply the rest of the village.
 for(let i=0;i<19;i++){
   const x=-4.74+.48*i+.15*sin(4*i),z=-17.8+.54*cos(i);
   const y=ice+.24+.134*cos(2.32*i);
   k.box(blue,x,(y+ice)*.5,z,.103,y-ice,.13);
   k.box(paper,x,y,z,.069,.044,.08);
   fires.push([x,y,z+.048,.116]);
 }
 // A sagging line of paper lights leads from the platform to the village.
 for(const x of [-.53,.62,1.77])k.cyl(wood,x,ice+.27,-14.48,.014,.54,.009,0,6);
 for(let i=0;i<16;i++){
   const x=-.53+(i+.5)*2.3/16,u=(i%8+.5)/8;
   const y=ice+.52-.104*sin(Math.PI*u);
   k.box(wood,x,y,-14.48,.155,.008,.009,-.28*cos(Math.PI*u));
   if(i%2===0){
     k.cyl(paper,x,y-.035,-14.48,.023,.055,.026,0,6);
     fires.push([x,y-.035,-14.45,.112]);
   }
 }
 return fires;
}

// The rail and its reflection meet at each pile. Leave clear bays
// between pairs of piles for the foxes on the ice.
function causeway(land,grain){
 const k=kit(land,true),lamps=[];
 const {at,length,platform}=summitRoute;
 const fires=winterCamp(k);
 for(let i=0;i<44;i++){
   const s=(i+.5)*length/44,p=at(s);
   const top=p.y-.03;
   k.cyl(0x304365,p.x,(top+ice)*.5,p.z,.022,top-ice,.015,0,6);
   k.cyl(0x7887a0,p.x,top,p.z,.042,.016,.055,0,6);
   k.cyl(0x709aba,p.x,ice+.003,p.z,.058,.006,.041,0,7);
   // Occasional warm lights and their caps under the spans.
   if(Math.min(i,43-i)%6!==2||Math.abs(s-platform)<1)continue;
   k.cyl(0x523846,p.x,top-.025,p.z,.029,.009,.021,0,8);
   k.cyl(0xffca77,p.x,top-.051,p.z,.028,.043,.028,0,8);
   k.cyl(0x754032,p.x,top-.079,p.z,.011,.014,.027,0,8);
   lamps.push({p,s});
 }
 const piles=k.finish(true);
 let lastLevel=0;
 // The reflected village reuses these vertices, so dim both sides together.
 const windows=[];
 const {color,position}=piles.geometry.attributes;
 for(let i=0;i<position.count;i++){
   if(position.getZ(i)<-17&&color.getX(i)>.35)
     windows.push([i,position.getX(i),color.getX(i),color.getY(i),color.getZ(i)]);
 }
 function closeUp(value){
   // Quantise only the distant windows and upload their short span.
   const level=Math.round(value*30);
   if(level===lastLevel||!windows.length)return;
   lastLevel=level;
   for(const [i,x,r,g,b] of windows){
     const dim=1-.91*ease(value,.16+.35*sin(x*7)**2,.94);
     color.setXYZ(i,r*dim,g*dim,b*dim);
   }
   const first=windows[0][0];
   color.clearUpdateRanges();
   color.addUpdateRange(first*3,(windows.at(-1)[0]-first+1)*3);
   color.needsUpdate=true;
 }
 piles.name='Lake trestles';
 // A continuous dark ribbon is enough to read the railway in the
 // glass. There are no duplicate sleepers, fasteners or rolling gear.
 const reflection=group(land);
 reflection.position.y=2*ice;
 reflection.scale.y=-1;
 const steps=Math.ceil(length/.075);
 const strip=new T.PlaneGeometry(1,1,1,steps);
 const points=strip.attributes.position;
 for(let i=0;i<=steps;i++){
   const s=length*i/steps,p=at(s);
   const tangent=at(Math.min(s+.01,length)).sub(at(Math.max(0,s-.01)));
   const side=new T.Vector3(tangent.z,0,-tangent.x).setLength(.056);
   points.setXYZ(2*i,p.x-side.x,p.y-.014,p.z-side.z);
   points.setXYZ(2*i+1,p.x+side.x,p.y-.014,p.z+side.z);
 }
 strip.deleteAttribute('normal');strip.deleteAttribute('uv');
 const film=silver(grain,.65);
 film.side=T.DoubleSide;film.forceSinglePass=true;
 const ribbon=mesh(reflection,strip,film);
 ribbon.name='Rail reflection';
 const legs=mesh(reflection,piles.geometry,silver(grain,.64,true));
 legs.renderOrder=ribbon.renderOrder=1;
 return {lamps,reflection,fires,closeUp};
}

// Soft corners on a shared silhouette for the active cars.
// Parent scale mirrors the whole train, including its pitch and yaw.
function reflections(parent,grain){
 const shape=new T.BoxGeometry(1,1,1,2,2,2);
 const pos=shape.attributes.position,v=new T.Vector3();
 for(let i=0;i<pos.count;i++){
   v.fromBufferAttribute(pos,i).multiplyScalar(.65+.175/v.length());
   pos.setXYZ(i,v.x,v.y,v.z);
 }
 // Four cars with up to five shapes each, plus the headlamp.
 const copies=new T.InstancedMesh(shape,silver(grain,.76),21);
 copies.name='Lights on ice';copies.frustumCulled=false;copies.renderOrder=2;
 const block=new T.Object3D(),colour=new T.Color();
 // Bind instanceColor even if the first frame has no cars over the ice.
 copies.setColorAt(0,colour);
 copies.count=0;parent.add(copies);
 function put(frame,x,y,z,w,h,l,c){
   const scale=frame.scale.x;
   block.position.set(x,y,z);
   block.quaternion.copy(frame.quaternion);
   block.position.multiplyScalar(scale).applyQuaternion(frame.quaternion).add(frame.position);
   block.scale.set(w,h,l).multiplyScalar(scale);block.updateMatrix();
   copies.setColorAt(copies.count,colour.setHex(c));
   copies.setMatrixAt(copies.count++,block.matrix);
 }
 return (vehicles,name)=>{
   copies.count=0;
   for(let j=0;j<vehicles.length;j++){
     const car=vehicles[j];
     if(car.position.z>.16)continue;
     const length=j?.196:.273;
     const steam=name===emerald;
     const low=steam&&j===1;
     put(car,0,.054,0,.111,.079,length,0x172a49);
     if(low)continue;
     const cab=steam&&!j;
     put(car,0,.137,cab?-.094:0,.116,.024,cab?.094:length,0x344463);
     for(let z=-1;z<=1;z++){
       if(cab&&z>=0)continue;
       put(car,0,.108,z*.32*length,.105,.032,length*.245,name===bramble?0x52596a:0x9a795c);
     }
     if(!j)put(car,0,steam?.093:name===bramble?.0785:.158,length*.5,.027,.023,.012,0xf5bf78);
   }
   if(copies.count)copies.instanceMatrix.needsUpdate=copies.instanceColor.needsUpdate=true;
 };
}

export function starfall(root,beam=new T.Vector3(),sharedGrain,sfx){
 const land=group(root),clock={value:0};
 land.name='Starfall Summit';land.visible=false;
 const {grain,eclipse,turn,flight}=polarNight(land,clock,sharedGrain,beam);
 const {lamps,reflection,fires,closeUp}=causeway(land,grain);
 const reflect=reflections(reflection,grain);
 const swim=whale(land,clock,grain);
 const crossing=foxes(land,reflection,ice);
 let leftGate;
 // Gusts and the brief glint in the headlamp stay on the GPU.
 const wind={value:new T.Vector2()};
 const flakes=new T.InstancedBufferGeometry().copy(new T.TetrahedronGeometry(.01));
 flakes.deleteAttribute('uv');flakes.deleteAttribute('normal');
 const seeds=[],drift=[];
 flakes.instanceCount=52;
 for(let i=0;i<flakes.instanceCount;i++){
   seeds.push(4.9*sin(i*137),i*.618%1,-1.55-6.42*((i*.732)%1),.061+.018*sin(i*7));
   drift.push(cos(i),-sin(i),.86+.38*sin(i));
 }
 flakes.setAttribute('seed',new T.InstancedBufferAttribute(new Float32Array(seeds),4));
 flakes.setAttribute('drift',new T.InstancedBufferAttribute(new Float32Array(drift),3));
 const aim=new T.Vector3();
 const snow=mesh(land,flakes,new T.ShaderMaterial({
   uniforms:{clock,wind,beam:{value:beam},aim:{value:aim}},
   vertexShader:`
     uniform float clock;
     uniform vec2 wind;
     uniform vec3 beam,aim;
     varying vec3 lit;
     attribute vec4 seed;
     attribute vec3 drift;
     void main(){
       float u=fract(seed.y+clock*seed.w);
       vec3 p=vec3(seed.x+dot(wind,drift.xy),2.21-2.34*u,seed.z);
       float flutter=sin(clock*1.9+seed.x*4.);
       p.z+=.086*flutter;
       vec3 delta=p-beam;
       float reach=dot(delta,aim);
       vec3 offAxis=delta-reach*aim;
       float warm=(1.-smoothstep(.004,.064,dot(offAxis,offAxis)))
         *smoothstep(-.09,.08,reach)*(1.-smoothstep(.38,.98,reach));
       lit=mix(vec3(.52,.75,1.)*(.68+.28*flutter),vec3(1.,.62,.21),warm);
       p+=position*drift.z*min(1.,min(8.*u,9.*(1.-u)));
       gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
     }`,
   fragmentShader:`
     varying vec3 lit;
     void main(){
       gl_FragColor=vec4(lit,1.);
       #include <tonemapping_fragment>
       #include <colorspace_fragment>
     }`
 }));
 snow.frustumCulled=false;
 land.traverse(o=>{if(o.material)Object.assign(o.material,{stencilWrite:true,stencilRef:128,stencilFunc:T.EqualStencilFunc})});
 let sighting=0;
 return {land,get sighting(){return sighting},dispose(){if(!sharedGrain)grain.dispose()},animate(dt,s,glow,moment,vehicles=[],name){
   const t=clock.value+=dt;
   // Real time from the gate keeps both animals moving during the stop.
   if(s<2)leftGate=undefined;
   else leftGate??=t;
   const age=t-(leftGate??t);
   const u=moment?.tide?T.MathUtils.clamp((age-moment.start-2)/24,0,1):0;
   sighting=ease(u,.29,.33)*(1-ease(u,.392,.435));
   flight.value=swim(u,t,moment?.ceiling);
   if(vehicles.length)aim.set(0,0,1).applyQuaternion(vehicles[0].quaternion);
   turn.value=ease(s,0,summitRoute.platform)*(1-ease(s,summitRoute.platform,summitRoute.length));
   eclipse.value=ease(u,0,.29)*(1-ease(u,.7,1));
   if(u>.23&&!moment.called){
     moment.called=true;
     sfx?.tone({f:142,f2:95,a:.83,d:4.1,peak:.048});
     sfx?.tone({f:212,f2:143,a:1.1,d:4.9,peak:.019,at:.24});
   }
   crossing(age,moment);
   reflect(vehicles,name);
   const reach=ease(-beam.z,1.8,10);
   if(reach>0){
     glow(beam.x,beam.y,beam.z,.15*reach);
     glow(beam.x,2*ice-beam.y,beam.z,.095*reach);
   }
   const drift=moment?.gust??0;
   wind.value.set(.24*cos(t)+.67*drift,.24*sin(t)+.23*drift);
   const sleep=ease(s,summitRoute.platform+1.8,summitRoute.platform+7);
   const welcome=1-ease(Math.abs(s-summitRoute.platform),.92,5.7);
   closeUp(sleep);
   for(const [x,y,z,r] of fires){
     const awake=z<-17?1-ease(sleep,.16+.35*sin(x*7)**2,.94):1;
     const size=r*(.68+.53*welcome+.047*sin(1.8*t+x*12))*awake;
     glow(x,y,z,size);
     if(z>-17)glow(x,2*ice-y,z,.48*size);
   }
   for(const {p,s:seat} of lamps){
     const d=s-seat;
     const r=.079+.094*(1-ease(Math.abs(d-.32),.0,1.72));
     glow(p.x,p.y-.08,p.z+.024,r);
     glow(p.x,2*ice-p.y+.08,p.z+.024,r*.65);
   }
 }};
}

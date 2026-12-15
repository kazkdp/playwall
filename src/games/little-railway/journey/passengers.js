import * as T from 'three';
import {bramble,emerald} from './fleet.js';
import {colours} from './service.js';
import {cabSeats,coachSeats,tramSeats,figure,operator,seated,sit} from './occupants.js';

// Emerald retains its inset paper portraits behind the Lantern Coach sashes.
const lantern={x:57.72,y:94,places:[[0,73],[0,37],[0,-37],[0,-73]],height:1.08};

// The old Lantern Coach ink figures are discrete solids in one indexed
// batch. Omit those faces on this owned instance. Retain every curtain,
// sash and brass tie-back, and leave the GLB untouched.
function clearPaintedSeats(model){
 const g=model.getObjectByName('LanternCoach').geometry;
 const {position:p,color:c}=g.attributes;
 const ink=i=>{
   const x=Math.abs(p.getX(i)),y=p.getY(i),z=Math.abs(p.getZ(i));
   if(x<.0571||x>.0596||y<.0919||y>.1161||z<.026||z>.084)return false;
   return c.getX(i)<.02 || (c.getX(i)>.35&&c.getY(i)<.07&&y>=.1019&&y<.1041);
 };
 const faces=[],ids=g.index.array;
 for(let i=0;i<ids.length;i+=3){
   if(ink(ids[i])&&ink(ids[i+1])&&ink(ids[i+2]))continue;
   faces.push(ids[i],ids[i+1],ids[i+2]);
 }
 g.setIndex(faces);
}

// Four profiles share a paper puppet. Hair, hat, scarf, newspaper and
// the waving arm all move in the same draw across the whole train.
function cutout(){
 const xyz=[],rgb=[],parts=[],index=[];
 function shape(part,colour,z,outline){
   const c=new T.Color(colour),start=parts.length;
   for(const [x,y] of outline){
     xyz.push(x,y,z);rgb.push(c.r,c.g,c.b);parts.push(part);
   }
   for(let i=1;i<outline.length-1;i++)index.push(start,start+i,start+i+1);
 }
 const ink=0x282031;
 shape(0,0x393047,0,[[-6,0],[-5,7],[-3.1,10],[0,11],[3.9,9],[5.4,6],[5.8,0]]);
 shape(1,ink,.08,[[-2,9],[-4,13],[-3.6,16],[-1.6,18.1],[1.7,18.1],[3.4,16],[4,13],[2.8,10.6],[1,9]]);
 shape(2,ink,.12,[[-6,16.1],[-3,17],[-2.6,19.5],[2.5,19.5],[3.1,17],[5,16.6],[5,15.7],[-6,15.4]]);
 shape(3,ink,.12,[[-5.5,14],[-5.9,16.5],[-4.3,18.4],[-2,18.1],[-1.6,15.3],[-3,13.9]]);
 shape(4,0xc6996e,.28,[[-7,9],[-.8,6],[0,1],[-5.8,3]]);
 shape(4,0x977259,.28,[[-.8,6],[5,9.4],[4.4,3],[0,1]]);
 shape(5,0xffffff,.17,[[-4,10.9],[3.1,10.2],[3.5,8.6],[-3.8,9]]);
 shape(6,ink,.39,[[3,8],[5.4,8.2],[7.4,4],[7.8,-.1],[5.7,.2],[4.8,3.1]]);
 shape(6,ink,.39,[[5.65,1.1],[7.8,1.5],[8.3,-1.2],[7,-2.4],[5.6,-1]]);
 const g=new T.BufferGeometry();
 g.setIndex(index);
 for(const [name,data,size] of [['position',xyz,3],['color',rgb,3],['piece',parts,1]])
   g.setAttribute(name,new T.Float32BufferAttribute(data,size));
 return g;
}

function puppets(shader,time){
 shader.uniforms.rideTime=time;
 shader.vertexShader=`
   uniform float rideTime;
   attribute float piece;
   attribute vec4 portrait;
   attribute vec4 scarf;
 `+shader.vertexShader.replace('#include <begin_vertex>',`
   vec3 transformed=position;
   float role=portrait.x,seed=portrait.y,greet=portrait.z,leave=portrait.w;
   if(piece==5.)vColor.rgb=scarf.rgb;
   if((piece==2.&&role!=0.)||(piece==3.&&role!=1.)||(piece==4.&&role!=2.))
     transformed=vec3(0.);
   if(piece>=1.&&piece<=3.){
     float nod=.065*sin(rideTime*1.47+seed);
     if(role==3.)nod+=.54*smoothstep(.2,.95,sin(rideTime*.46+seed));
     if(role==2.)nod-=.24;
     nod-=.2*greet;
     float c=cos(nod),s=sin(nod);
     transformed.xy=mat2(c,s,-s,c)*(transformed.xy-vec2(0.,10.))+vec2(0.,10.);
   }
   if(piece==4.)transformed.y+=1.7*smoothstep(.84,1.,sin(rideTime*.68+seed));
   if(piece==6.){
     float a=greet*(2.64+.39*sin(rideTime*14.));
     float c=cos(a),s=sin(a);
     transformed.xy=mat2(c,s,-s,c)*(transformed.xy-vec2(4.,8.))+vec2(4.,8.);
     transformed.y=max(0.,transformed.y);
   }
   transformed.x+=transformed.y*.047*sin(rideTime*1.9+seed);
   transformed.y+=2.8*smoothstep(0.,.34,leave);
   // Approach the vestibule, disappearing behind the window jamb.
   transformed.x=clamp(transformed.x+18.*smoothstep(.24,1.,leave),-9.,9.);
   transformed.x*=sign(scarf.w);
 `);
}

// Populate at the shutter. Consecutive laps with this train keep the
// original people and their assigned windows, including vacated seats.
export function passengers(stock,clip,random=Math.random){
 if(!stock.cabins?.length)return;
 const steam=stock.name===emerald,tram=stock.name===bramble;
 if(steam)clearPaintedSeats(stock.cabins[0]);
 const g=steam?cutout():figure(tram);
 const mat=new T.MeshBasicMaterial({vertexColors:true,side:steam?T.DoubleSide:T.FrontSide});
 const time={value:0};
 clip(mat);
 const before=mat.onBeforeCompile;
 mat.customProgramCacheKey=()=>steam?'coach-shadow-play':'seated-travellers';
 mat.onBeforeCompile=shader=>{before(shader);(steam?puppets:seated)(shader,time)};
 const count=steam?8*stock.cabins.length:stock.cabins.length*4+1;
 const mesh=new T.InstancedMesh(g,mat,count);
 mesh.name='Travellers';mesh.frustumCulled=false;
 stock.root.add(mesh);
 const portrait=new T.InstancedBufferAttribute(new Float32Array(count*4),4);
 // The fourth component holds the paper facing or the standing fraction.
 const scarf=new T.InstancedBufferAttribute(new Float32Array(count*4),4);
 const lamps=new T.InstancedBufferAttribute(new Float32Array(count),1);
 g.setAttribute('readingLamp',lamps);
 g.setAttribute('portrait',portrait);g.setAttribute('scarf',scarf);
 const pose=new T.Object3D(),matrix=new T.Matrix4(),car=new T.Matrix4();
 const cars=stock.cabins.map((body,i)=>{
   const layout=steam?lantern:tram?tramSeats:i?coachSeats:cabSeats;
   const seats=layout.places.map(([x,z])=>{
     const coat=Math.floor(random()*colours.length);
     return {x,z,coat,role:Math.floor(random()*4),colour:new T.Color(colours[coat]).multiplyScalar(.51),
       seed:random()*30,size:.87+.13*random(),occupied:random()<.43,
       leave:0,greet:0,side:Math.sign(z)};
   });
   // Keep sightlines through a few windows even on the busiest trips.
   seats[Math.floor(random()*4)].occupied=false;
   if(!seats.some(s=>s.occupied))seats[0].occupied=true;
   const people=!steam&&i===0?[operator(tram),...seats]:seats;
   return {body,frame:body.parent,layout,seats,people,index:i};
 });
 const last=cars.at(-1);
 const seats=tram?last.seats.slice(0,2):last.seats.slice(1,3);
 const friendly=last.seats[tram?2:3];
 friendly.role=random()<.5?1:0;friendly.occupied=true;
 if(!tram)last.seats[0].occupied=false;
 if(!steam)friendly.size=.85;
 let n=0,lamp=0;
 function put(person,stance,sighting=0){
   const {role,seed,colour,greet,leave}=person;
   // Reuse the two spare portrait components. One child notices the
   // whale. A wave or a boarding animation always takes precedence.
   const point=person===friendly&&!greet?sighting:0;
   const phase=(time.value+seed)%19;
   const glance=T.MathUtils.smoothstep(phase,4,4.48)*(1-T.MathUtils.smoothstep(phase,5.34,5.86));
   pose.updateMatrix();
   mesh.setMatrixAt(n,matrix.multiplyMatrices(car,pose.matrix));
   const attention=(1-stance)*(1-point)*(1-greet)*glance;
   lamps.setX(n,lamp);
   portrait.setXYZW(n,role,seed,greet-point,steam?leave:attention);
   scarf.setXYZW(n,colour.r,colour.g,colour.b,stance);
   n++;
 }
 return {seats,cars,spare:last.seats[tram?3:0],draw(t,sighting=0,bulbs){
   time.value=t;
   n=0;
   for(const {body,frame,layout,people,index} of cars){
     lamp=bulbs?.[index].value??0;
     frame.updateMatrix();body.updateMatrix();
     car.multiplyMatrices(frame.matrix,body.matrix);
     for(const person of people){
       if(!person.occupied||person.leave>=1)continue;
       const {z,size}=person;
       if(!steam){
         put(person,sit(pose,person,layout),sighting);
         continue;
       }
       for(const side of [-1,1]){
         pose.position.set(side*layout.x,layout.y,z).multiplyScalar(.001);
         pose.rotation.y=side*Math.PI/2;
         pose.scale.set(.001,.001*size*layout.height,.001);
         put(person,side*person.side);
       }
     }
   }
   mesh.count=n;
   mesh.instanceMatrix.needsUpdate=lamps.needsUpdate=portrait.needsUpdate=scarf.needsUpdate=true;
 }};
}

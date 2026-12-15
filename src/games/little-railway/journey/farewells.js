import * as T from 'three';

import {kit,pane} from './art.js';

const moments={
 'Windroot':['swallows','meteor','seeds'],
 'Lantern Marsh':['lanterns','spiral'],
 'Honeywind Hills':['kite','paper'],
 'Starfall Summit':['star']
};
// Choose residents only behind the shutter. A change of blueprint must
// never make an animal blink out of existence between the two circuits.
export function nextMoment(dest,round,random=Math.random){
 const pair=Math.floor((round-1)/2);
 if(dest.pair!==pair){
   dest.pair=pair;
   // Each resident gets a first introduction. On later visits allow
   // both circuits to stay quiet, with no change midway through a visit.
   dest.visit=pair<4||random()<.69;
   const first=2*pair+1;
   // One chance per visit, picked before the scenery is revealed.
   // Give the ridge flock an introduction on one of the first two runs.
   const discover=pair===0||(dest.land.name!=='Lantern Marsh'&&random()<.74);
   dest.discovery=discover?first+Math.floor(random()*2):0;
   if(dest.land.name==='Honeywind Hills'){
     dest.outing=first+(pair<4?0:Math.floor(random()*2));
   }
   // Give the whale and the small crossing on the ice separate circuits.
   if(dest.land.name==='Starfall Summit'){
     dest.outing=first+Math.floor(random()*2);
     dest.tide=(pair===3||random()<.4)?(dest.outing===first?first+1:first):0;
     if(dest.tide){
       dest.visit=true;
       if(dest.discovery)dest.discovery=dest.outing;
     }
   }
 }
 const options=moments[dest.land.name].filter(k=>k!==dest.previous);
 const tide=dest.tide>0&&dest.tide===round;
 let kind='quiet';
 if(!tide&&options.length&&random()<.58){
   kind=dest.previous=options[Math.floor(random()*options.length)];
 }else dest.previous=null;
 return {kind,tide,discovery:dest.discovery===round,visit:dest.visit,outing:dest.outing===round,side:random()<.5?1:-1,start:2+random()*5};
}

const {sin,cos,PI}=Math;

// One passing flock of folded paper. Animate the creases of all five
// birds together. Nothing here participates in gestures or trip timing.
export function farewells(root){
 const points=[],colors=[];
 function fold(a,b,c,ink){
   points.push(...a,...b,...c);
   const rgb=new T.Color(ink).toArray();
   colors.push(...rgb,...rgb,...rgb);
 }
 const nose=[.059,.035,0],tail=[-.086,.019,0],keel=[0,-.019,0];
 for(const s of [-1,1]){
   const chest=[.03,0,.012*s],wing=[-.055,.019,.103*s],elbow=[.003,.01,.069*s];
   fold(chest,tail,keel,0xffad40);
   fold(chest,keel,nose,0xffec9f);
   fold(nose,[.082,.023,0],[.045,.014,.004*s],0xe94c29);
   fold(chest,elbow,tail,0xfffbdb);
   fold(tail,elbow,wing,0xffce6d);
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(points,3));
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 const clock={value:0};
 const paper=new T.MeshBasicMaterial({...pane,vertexColors:true,side:T.DoubleSide});
 paper.onBeforeCompile=shader=>{
   shader.uniforms.clock=clock;
   shader.vertexShader='uniform float clock;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
     vec3 transformed=position;
     float flap=sin(clock*7.+instanceMatrix[3].x*3.);
     transformed.y+=max(abs(position.z)-.012,0.)*flap*.78;
   `);
 };
 const flock=new T.InstancedMesh(g,paper,5);
 flock.visible=false;flock.frustumCulled=false;
 root.add(flock);
 // One choice per trip. Each location remembers its own last visit.
 const kiteKit=kit(root);
 for(const s of [-1,1]){
   const wing=new T.BufferGeometry();
   wing.setAttribute('position',new T.Float32BufferAttribute([0,.16,0,s*.123,0,0,0,-.224,0],3));
   wing.computeVertexNormals();
   kiteKit.add(wing,s>0?0xff4825:0xffce41,0,0,0);
 }
 kiteKit.box(0x782737,0,0,.005,.25,.006,.008);
 kiteKit.box(0x782737,0,-.034,.006,.006,.394,.008);
 for(let i=0;i<8;i++){
   const x=.056*sin(i*.82);
   kiteKit.box(0xffefc3,x,-.24-i*.045,0,.006,.071,.005,.78*cos(i*.82));
   if(i%2)kiteKit.box(i===3?0x2ea6a1:0xf04728,x,-.24-i*.045,0,.068,.025,.006,.41*cos(i));
 }
 const kite=kiteKit.finish(true);
 Object.assign(kite.material,pane,{side:T.DoubleSide});
 kite.visible=false;
 // Separate currents, one small shared mesh and one instanced draw.
 const lanterns=kit(new T.Group());
 lanterns.cyl(0x56352a,0,.006,0,.043,.017,.056,0,8);
 lanterns.cyl(0xffb048,0,.046,0,.035,.069,.035,0,8);
 lanterns.cyl(0xfff4ac,0,.082,0,.037,.006,.037,0,8);
 const lamp=lanterns.finish(true);
 const lights=new T.InstancedMesh(lamp.geometry,lamp.material,4);
 Object.assign(lights.material,pane);
 lights.visible=false;lights.frustumCulled=false;root.add(lights);
 const pose=new T.Object3D();
 return (age,event,glow)=>{
   flock.visible=kite.visible=lights.visible=false;
   if(!event||age<0)return;
   const {side,kind,start}=event,t=age-start;
   if(t<0||t>16)return;
   if(kind==='kite'){
     const u=t/15;
     kite.visible=u<1;
     kite.position.set(side*(1.23-2.65*u),.59+.66*sin(PI*u)+.082*sin(t*2),-7.3+.43*cos(t));
     kite.rotation.set(.12*cos(2*t),.3*sin(t),.32*sin(t*1.7)+.15*side);
     kite.scale.setScalar(Math.max(0,Math.min(1,u*6,(1-u)*6)));
   }else if(kind==='lanterns'){
     lights.visible=true;
     for(let i=0;i<4;i++){
       const u=Math.max(0,Math.min(1,(t-i*.87)/12));
       const size=sin(PI*u)**.65;
       const x=side*(1.18-1.72*u+.77*cos(i*4)),z=-5.24-i*.71+.13*sin(t*.35+i);
       pose.position.set(x,-.046,z);
       pose.rotation.set(.062*sin(t*2+i),i,.05*cos(t+i));
       pose.scale.setScalar(size);pose.updateMatrix();lights.setMatrixAt(i,pose.matrix);
       glow(x,.009,z+.033,.093*size);
       for(let j=0;j<6;j++)glow(x+.014*sin(t*3+j),-.043,z+.08*j,(.045-.005*j)*size);
     }
     lights.instanceMatrix.needsUpdate=true;
   }else if(kind==='seeds'){
     for(let i=0;i<32;i++){
       const u=(t-i*.11)/5;
       if(u<=0||u>=1)continue;
       const a=i*9+u*6;
       glow(side*(.32-1.46*u)+.14*sin(a),.34+.71*u+.09*cos(a),-5.4+u,.027*sin(PI*u));
     }
   }else if(kind==='spiral'){
     // Fireflies rise in pairs and trace a double spiral above the water.
     for(let i=0;i<24;i++){
       const u=(t-4-.15*i)/7;
       if(u<=0||u>=1)continue;
       const a=u*9+i*PI,r=.28+.31*u;
       glow(side*(.62-u)+r*cos(a),.038+.86*u,-5.6+.53*r*sin(a),.034*sin(PI*u));
     }
   }else if(kind==='star'){
     for(let i=0;i<18;i++){
       const u=(t-5-.033*i)/2.3;
       if(u<=0||u>=1)continue;
       glow(side*(2.9-4.6*u),1.42-.73*u,-4.8,.105*(1-i/18)*sin(PI*u));
     }
   }else if(kind==='paper'){
     clock.value=t;
     flock.count=0;
     for(let i=0;i<5;i++){
       const u=(t-4-.39*i)/6;
       if(u<=0||u>=1)continue;
       const x=side*(3.95*u-2),y=.56+.12*sin(8*u+.52*i)+.048*i,z=-6.42+.85*sin(PI*u)-i*.11;
       pose.position.set(x,y,z);
       pose.rotation.set(.2*sin(t+i),side===1?0:PI,.18*cos(8*u+i),'YXZ');
       pose.scale.setScalar(Math.min(1,u*6,(1-u)*6));
       pose.updateMatrix();flock.setMatrixAt(flock.count++,pose.matrix);
       glow(x,y,z+.02,.042*pose.scale.x);
     }
     flock.visible=flock.count>0;
     if(flock.visible)flock.instanceMatrix.needsUpdate=true;
   }
 };
}

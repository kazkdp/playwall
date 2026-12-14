import * as T from 'three';

import {kit} from './art.js';

const moments={
 'Windroot':['swallows','meteor','seeds'],
 'Lantern Marsh':['lanterns','spiral'],
 'Honeywind Hills':['kite','paper'],
 'Starfall Summit':['star','quiet']
};
export function nextMoment(dest){
 const options=moments[dest.land.name].filter(k=>k!==dest.previous);
 const kind=dest.previous=options[Math.floor(Math.random()*options.length)];
 return {kind,side:Math.random()<.5?1:-1,start:1+Math.random()*3};
}

const {sin,cos,PI}=Math;
const pane={stencilWrite:true,stencilRef:128,stencilFunc:T.EqualStencilFunc};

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
 const lanterns=kit(root);
 for(let i=0;i<4;i++){
   const x=.187*i,z=.09*sin(i*5);
   lanterns.cyl(0x66352a,x,.006,z,.043,.017,.056,0,8);
   lanterns.cyl(i%2?0xff9140:0xffdd73,x,.046,z,.035,.069,.035,0,8);
   lanterns.cyl(0xfff4ac,x,.082,z,.037,.006,.037,0,8);
 }
 const lights=lanterns.finish(true);
 Object.assign(lights.material,pane);
 lights.visible=false;
 const pose=new T.Object3D();
 return (age,event,glow)=>{
   flock.visible=kite.visible=lights.visible=false;
   if(!event||age<0)return;
   const {side,kind,start}=event,t=age-start;
   if(t<0||t>16)return;
   if(kind==='kite'){
     const u=t/15;
     kite.visible=u<1;
     kite.position.set(side*(1.23-2.65*u),.59+.66*sin(PI*u)+.082*sin(t*2),-3.5+.43*cos(t));
     kite.rotation.set(.12*cos(2*t),.3*sin(t),.32*sin(t*1.7)+.15*side);
     kite.scale.setScalar(Math.max(0,Math.min(1,u*6,(1-u)*6)));
   }else if(kind==='lanterns'){
     const u=t/15;
     if(u>=1)return;
     const x=side*(1.51-3.21*u)-.27,z=-1.46+.085*sin(t*.8);
     const size=Math.min(1,u*9,(1-u)*9);
     lights.position.set(x,-.046,z);
     lights.scale.setScalar(size);
     lights.visible=true;
     for(let i=0;i<4;i++){
       const px=x+.187*i*size,pz=z+.09*sin(i*5)*size;
       glow(px,.009,pz+.033,.086*size);
       for(let j=0;j<6;j++)glow(px+.012*sin(t*3+j),-.048,pz+.047*j,.024*size*(.79+.21*cos(t*5+j)));
     }
   }else if(kind==='seeds'){
     for(let i=0;i<32;i++){
       const u=(t-i*.11)/5;
       if(u<=0||u>=1)continue;
       const a=i*9+u*6;
       glow(side*(.32-1.46*u)+.14*sin(a),.34+.71*u+.09*cos(a),-2.4+u,.027*sin(PI*u));
     }
   }else if(kind==='spiral'){
     // Fireflies rise in pairs and trace a double spiral above the water.
     for(let i=0;i<24;i++){
       const u=(t-4-.15*i)/7;
       if(u<=0||u>=1)continue;
       const a=u*9+i*PI,r=.28+.31*u;
       glow(side*(.62-u)+r*cos(a),.038+.86*u,-1.52+.53*r*sin(a),.034*sin(PI*u));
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
       const x=side*(3.95*u-2),y=.56+.12*sin(8*u+.52*i)+.048*i,z=-2.75+1.86*sin(PI*u)-i*.11;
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

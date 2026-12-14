import * as T from 'three';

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
 const pose=new T.Object3D();
 return (t,round,world,glow)=>{
   flock.visible=false;
   if(t<3||t>17)return;
   const side=round%2?1:-1;
   if(world==='Lantern Marsh'){
     // Fireflies rise in pairs and trace a double spiral above the water.
     for(let i=0;i<24;i++){
       const u=(t-4-.15*i)/7;
       if(u<=0||u>=1)continue;
       const a=u*9+i*PI,r=.28+.31*u;
       glow(side*(.62-u)+r*cos(a),.038+.86*u,-1.52+.53*r*sin(a),.034*sin(PI*u));
     }
   }else if(world==='Starfall Summit'){
     for(let i=0;i<18;i++){
       const u=(t-5-.033*i)/2.3;
       if(u<=0||u>=1)continue;
       glow(side*(2.9-4.6*u),1.42-.73*u,-4.8,.105*(1-i/18)*sin(PI*u));
     }
   }else{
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

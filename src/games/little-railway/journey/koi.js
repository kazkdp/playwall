import * as T from 'three';
const {cos,sin,PI}=Math,tau=2*PI;

function surface(){
 const xyz=[],index=[];
 function patch(cols,rows,sample,twoSided=false){
   const base=xyz.length/3;
   for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
     const [x,y,z]=sample(i/cols,j/rows,i,j);
     xyz.push(x,y,z);
     if(i&&j){
       const n=base+j*(cols+1)+i;
       index.push(n-cols-2,n-1,n,n-cols-2,n,n-cols-1);
       if(twoSided)index.push(n,n-1,n-cols-2,n-cols-1,n,n-cols-2);
     }
   }
 }
 function finish(){
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
   g.setIndex(index);g.computeVertexNormals();
   return g;
 }
 return {patch,finish};
}


export function koi(land,clock,water,lamp,pane){
 const skin=surface();
 // Nose along +Z. The fork and paired silk fins share the spine's travelling bend.
 const radii=[0,.068,.094,.105,.105,.098,.085,.072,.052,.033,.023,.016];
 skin.patch(12,radii.length-1,(u,v,i,j)=>{
   const r=radii[j],a=tau*u;
   return [r*cos(a),r*sin(a)*.81,.5-v*.79];
 });
 // The skin is wound outwards. Only the paper-thin fins need reverse
 // triangles. Back-face culling hides the opposite cheek in each eye.
 for(const side of [-1,1]){
   skin.patch(3,4,(u,v)=>[side*(.017+.124*v)*(1-u),.014*v,-.288-v*(.23-.096*u)],true);
   for(const z of [.23,-.09]){
     skin.patch(4,3,(u,v)=>[side*((z>0?.069:.04)+(.096+.043*sin(u*PI))*v),-.013-.025*v,z-u*.106-v*.107],true);
   }
 }
 // Bury the dorsal fin root in each section of the back, including the narrow tail.
 skin.patch(6,1,(u,v)=>[0,.025+.043*u+.063*v*sin(PI*u),-.097+.31*u],true);
 // A thin veil of blue over the fish. The existing water, lamp trails and
 // reflected silhouettes are allowed to show through their markings.
 const fish=new T.InstancedMesh(skin.finish(),new T.ShaderMaterial({
   ...pane,side:T.FrontSide,transparent:true,depthWrite:false,
   uniforms:{clock,lamp:{value:lamp},level:{value:water}},
   vertexShader:`
     uniform float clock;
     varying vec3 local,point;
     varying float kind;
     void main(){
       kind=float(gl_InstanceID);
       local=position;
       vec3 p=position;
       float flex=.5-p.z;
       p.x+=.126*flex*flex*sin(1.73*clock+kind*3.-flex*6.);
       p.x+=.004*sin(73.*p.z+clock*1.3);
       point=(instanceMatrix*vec4(p,1.)).xyz;
       gl_Position=projectionMatrix*modelViewMatrix*vec4(point,1.);
     }`,
   fragmentShader:`
     varying vec3 local,point;
     varying float kind;
     uniform vec3 lamp;
     uniform float level,clock;
     void main(){
       float red=1.-smoothstep(.048,.082,length(local.xz-vec2(.004,.326)));
       red+=1.-smoothstep(.073,.11,length(local.xz-vec2(-.071,.075)));
       red+=1.-smoothstep(.044,.074,length(local.xz-vec2(.042,-.094)));
       vec3 cream=vec3(.89,.76,.57),ink=vec3(.95,.087,.025);
       vec3 c=mix(cream,ink,clamp(red,0.,1.));
       if(kind>.5)c=mix(vec3(.87,.167,.022),vec3(1.,.69,.17),smoothstep(-.05,.085,local.y));
       // Tiny ink eyes, amber rim and a single catchlight. Mirror the two cheeks.
       vec2 eye=local.yz-vec2(.012,.379);
       float iris=length(eye);
       if(abs(local.x)>.047){
         c=mix(c,vec3(1.,.62,.14),1.-smoothstep(.015,.021,iris));
         c=mix(c,vec3(.005,.012,.023),1.-smoothstep(.009,.015,iris));
         c+=vec3(.78)*(1.-smoothstep(.001,.005,length(eye-vec2(.005,.004))));
       }
       float light=1.-smoothstep(.02,.58,length(point.xz-lamp.xz));
       float back=smoothstep(-.06,.07,local.y);
       float rise=1.-smoothstep(.052,.32,level-point.y);
       c=mix(vec3(.02,.09,.17),c,.45+.32*back+.22*light);
       // A passing stripe of refracted light along the upper flank.
       float glint=smoothstep(.48,.99,sin(point.z*29.+point.x*13.+clock*1.35));
       c+=vec3(.28,.19,.065)*glint*back*rise;
       gl_FragColor=vec4(max(c,vec3(.0)),(.52+.13*light)*rise*(.65+.35*back));
       #include <tonemapping_fragment>
       #include <colorspace_fragment>
     }`
 }),2);
 fish.name='Koi';fish.frustumCulled=false;land.add(fish);
 const pose=new T.Object3D();
 // Both crossings stay in open water beyond the boats, just inside the
 // far loop. The backs approach the surface, the lower bodies stay in blue.
 const shoal=[
   [-.84,-7.48,2.64,.50,3.26,.109],
   [1.15,-7.06,2.18,.47,2.76,-.106]
 ];
 const skip=minnow(land,water,pane);
 const drops=shoal.map(()=>({x:0,z:0,age:10,radius:.39,life:4.5}));
 drops.push(skip.drop);
 let next=19+Math.random()*7,visitor=0;
 return t=>{
   const age=t-next;
   fish.visible=Math.abs(age)<4;
   for(let i=0;i<shoal.length;i++){
     const [x,z,w,h,size,rate]=shoal[i],a=age*rate+PI/2;
     const rise=i===visitor?1-T.MathUtils.smoothstep(Math.abs(age),.26,4):0;
     const depth=.91-(.91-.103*size)*rise;
     pose.position.set(x+w*cos(a),water-depth,z+h*sin(a));
     pose.rotation.y=Math.atan2(-w*sin(a)*rate,h*cos(a)*rate);
     pose.scale.setScalar(i===visitor?size:0);pose.updateMatrix();fish.setMatrixAt(i,pose.matrix);
     const drop=drops[i];
     if(i===visitor&&age>=0&&age<5){
       if(drop.age>age){
         drop.x=pose.position.x+.13*size*sin(pose.rotation.y);
         drop.z=pose.position.z+.13*size*cos(pose.rotation.y);
       }
       drop.age=age;
     }else drop.age=10;
   }
   if(age>=5){
     visitor=1-visitor;
     next=t+33+Math.random()*29;
   }
   if(fish.visible)fish.instanceMatrix.needsUpdate=true;
   skip.jump(t,fish.visible);
   return drops;
 };
}

// A silver flank for less than a third of a second. Leave the expanding
// rings much longer, sometimes close enough for the angler to notice.
function minnow(land,water,pane){
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute([
   .021,0,0, -.012,0,0, 0,.006,0,
   .021,0,0, 0,-.005,.002, -.012,0,0,
   -.009,0,0, -.021,.006,0, -.021,-.005,0
 ],3));
 g.setAttribute('color',new T.Float32BufferAttribute([
   .44,.65,.7, .18,.37,.46, .06,.15,.21,
   .42,.61,.71, .73,.84,.83, .28,.49,.54,
   .2,.36,.44, .14,.28,.36, .36,.51,.55
 ],3));
 const fish=new T.Mesh(g,new T.MeshBasicMaterial({...pane,vertexColors:true,side:T.DoubleSide}));
 fish.name='Silver minnow';fish.visible=false;land.add(fish);
 const drop={x:0,z:0,age:10,radius:.134,life:2.16};
 let next=5+Math.random()*7,start=-10,dx=0,height=0;
 return {drop,jump(t,giant){
   // Give a cresting koi the water to itself.
   if(t>=next&&!giant){
     start=t;next=t+9+Math.random()*15;
     const site=Math.floor(Math.random()*3);
     drop.x=[-1.42,1.04,1.08][site]+(Math.random()-.5)*.36;
     drop.z=[-4.66,-5.27,-3.08][site]+(Math.random()-.5)*.38;
     dx=(Math.random()<.5?-1:1)*(.093+Math.random()*.046);
     height=.033+.022*Math.random();
   }
   const u=(t-start)/.29;
   drop.age=u<1?10:t-start-.29;
   fish.visible=u<1;
   if(!fish.visible)return;
   fish.position.set(drop.x+dx*(u-1),water+4*height*u*(1-u),drop.z);
   fish.rotation.z=Math.atan2(4*height*(1-2*u),dx);
   fish.scale.setScalar(Math.min(1,9*u,9*(1-u)));
 }};
}

// Two low blossoms nestled at the edge of the existing baked reed beds.
export function waterLilies(land,water,pane){
 const petals=surface(),centres=[[-.664,-1.185,.083],[.691,-1.561,.076]];
 for(const [x,z,r] of centres){
   for(let j=0;j<17;j++){
     const a=j*2.4,layer=j/17;
     petals.patch(4,5,(u,t)=>{
       const w=(u*2-1)*sin(PI*t)**.65*.32*r;
       const reach=r*(.052+t*(1-.72*layer));
       return [x+reach*cos(a)-w*sin(a),water+.005+r*t*(.28+.73*layer+.2*t*t),z+reach*sin(a)+w*cos(a)];
     });
   }
 }
 const geo=petals.finish(),pos=geo.attributes.position,colors=[];
 for(let i=0;i<pos.count;i++){
   const t=(pos.getY(i)-water)*14;
   const c=new T.Color(0xffbe69).lerp(new T.Color(0xfff4e6),Math.min(1,t*2.7));
   c.lerp(new T.Color(0xf7a2cb),Math.max(0,t-.49));
   c.multiplyScalar(.65+.33*geo.attributes.normal.getY(i));
   colors.push(c.r,c.g,c.b);
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 const flowers=new T.Mesh(geo,new T.MeshBasicMaterial({...pane,side:T.DoubleSide,vertexColors:true}));
 flowers.name='Moon lilies';land.add(flowers);
 return glow=>{
   for(const [x,z,r] of centres)glow(x,water+.033,z,r*.87);
 };
}

import * as T from 'three';
const {cos,sin,PI}=Math,tau=2*PI;

function surface(){
 const xyz=[],index=[];
 function patch(cols,rows,sample){
   const base=xyz.length/3;
   for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
     const [x,y,z]=sample(i/cols,j/rows,i,j);
     xyz.push(x,y,z);
     if(i&&j){
       const n=base+j*(cols+1)+i;
       index.push(n-cols-2,n-1,n,n-cols-2,n,n-cols-1);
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
 for(const side of [-1,1]){
   skin.patch(3,4,(u,v)=>[side*(.017+.124*v)*(1-u),.014*v,-.288-v*(.23-.096*u)]);
   for(const z of [.23,-.09]){
     skin.patch(4,3,(u,v)=>[side*((z>0?.069:.04)+(.096+.043*sin(u*PI))*v),-.013-.025*v,z-u*.106-v*.107]);
   }
 }
 // Bury the dorsal fin root in each section of the back, including the narrow tail.
 skin.patch(6,1,(u,v)=>[0,.025+.043*u+.063*v*sin(PI*u),-.097+.31*u]);
 // A thin veil of blue over the fish. The existing water, lamp trails and
 // reflected silhouettes are allowed to show through their markings.
 const fish=new T.InstancedMesh(skin.finish(),new T.ShaderMaterial({
   ...pane,side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,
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
       p.x+=.126*flex*flex*sin(3.2*clock+kind*3.-flex*6.);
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
       if(!gl_FrontFacing && local.y<0. && abs(local.x)<.1 && local.z>-.29)discard;
       float red=1.-smoothstep(.048,.082,length(local.xz-vec2(.004,.326)));
       red+=1.-smoothstep(.073,.11,length(local.xz-vec2(-.071,.075)));
       red+=1.-smoothstep(.044,.074,length(local.xz-vec2(.042,-.094)));
       vec3 cream=vec3(.89,.76,.57),ink=vec3(.95,.087,.025);
       vec3 c=mix(cream,ink,clamp(red,0.,1.));
       if(kind>.5)c=mix(vec3(.87,.167,.022),vec3(1.,.69,.17),smoothstep(-.05,.085,local.y));
       // Tiny ink eyes, amber rim and a single catchlight. Mirror the two cheeks.
       vec2 eye=local.yz-vec2(.025,.379);
       float iris=length(eye);
       if(abs(local.x)>.047){
         c=mix(c,vec3(1.,.62,.14),1.-smoothstep(.015,.021,iris));
         c=mix(c,vec3(.005,.012,.023),1.-smoothstep(.009,.015,iris));
         c+=vec3(.78)*(1.-smoothstep(.001,.005,length(eye-vec2(.005,.004))));
       }
       float light=1.-smoothstep(.02,.58,length(point.xz-lamp.xz));
       float back=smoothstep(-.06,.07,local.y);
       float rise=1.-smoothstep(.12,.57,level-point.y);
       c=mix(vec3(.02,.09,.17),c,.45+.32*back+.22*light);
       // A passing stripe of refracted light along the upper flank.
       float glint=smoothstep(.48,.99,sin(point.z*29.+point.x*13.+clock*1.35));
       c+=vec3(.28,.19,.065)*glint*back*rise;
       gl_FragColor=vec4(max(c,vec3(.0)),(.078+.391*rise+.11*light)*(.47+.53*back));
       #include <tonemapping_fragment>
       #include <colorspace_fragment>
     }`
 }),2);
 fish.name='Koi';fish.frustumCulled=false;land.add(fish);
 const pose=new T.Object3D();
 const shoal=[
   [-.38,-3.59,1.76,.72,1.39,.142],
   [.64,-5.26,1.95,.72,1.55,-.126]
 ];
 const drops=shoal.map(()=>({x:0,z:0,age:10}));
 return t=>{
   for(let i=0;i<shoal.length;i++){
     const [x,z,w,h,size,rate]=shoal[i],a=t*rate+i*2.1+1.32;
     const phase=t+i*3.27,age=phase%10;
     const depth=.397-.12*cos(phase*tau/10);
     pose.position.set(x+w*cos(a),water-depth,z+h*sin(a));
     pose.rotation.y=Math.atan2(-w*sin(a)*rate,h*cos(a)*rate);
     pose.scale.setScalar(size);pose.updateMatrix();fish.setMatrixAt(i,pose.matrix);
     // Leave the ring where the fish surfaced, even as the tail swims on.
     const drop=drops[i];
     if(age<drop.age){
       drop.x=pose.position.x+.24*size*sin(pose.rotation.y);
       drop.z=pose.position.z+.24*size*cos(pose.rotation.y);
     }
     drop.age=age;
   }
   fish.instanceMatrix.needsUpdate=true;
   return drops;
 };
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

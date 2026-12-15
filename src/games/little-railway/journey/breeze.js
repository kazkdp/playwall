import * as T from 'three';

const ease=T.MathUtils.smoothstep;
const up=new T.Vector3(0,1,0);
const flight=new T.CatmullRomCurve3([
  [-.32,.54,-2.46],[-.56,.61,-2.58],[-.82,.78,-2.95],
  [-.96,.85,-3.7],[-.59,.77,-4.35],[.26,.82,-4.93],
  [1.31,1.02,-5.66],[2.04,.92,-6.67],[2.68,1.12,-8.34],
  [3.91,1.53,-11.3]
].map(p=>new T.Vector3(...p)));

// Three small fork-tailed swallows. Model along +Z. Wing tips fold at
// the wrists, with a short downstroke and longer unpowered glide.
function swallows(parent){
 const points=[],pigments=[];
 function face(c,a,b,d){
   const tint=new T.Color(c);
   for(const p of [a,b,d]){
     points.push(...p);
     pigments.push(tint.r,tint.g,tint.b);
   }
 }
 for(const sign of [-1,1]){
   const a=[0,.003,.038],b=[0,-.009,.01],c=[sign*.012,.003,.008];
   const tail=[0,.001,-.035],back=[0,.012,.01];
   face(0xffd594,a,b,c);face(0x22314d,a,c,back);
   face(0x273756,back,c,tail);face(0xffe6bc,b,tail,c);
   face(0x1b2645,c,[sign*.02,.001,-.064],tail);
   const wrist=[sign*.045,.011,.025],tip=[sign*.094,.006,-.021];
   const elbow=[sign*.033,.007,-.014];
   face(0x243554,c,wrist,elbow);face(0x18243c,elbow,tail,c);
   face(0x344867,elbow,wrist,tip);
   face(0x1a2745,elbow,tip,[sign*.047,.004,-.022]);
   face(0xffd69e,c,[sign*.044,.011,.021],wrist);
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
 geo.setAttribute('color',new T.Float32BufferAttribute(pigments,3));
 const beat=new T.InstancedBufferAttribute(new Float32Array(7),1);
 geo.setAttribute('beat',beat);
 const material=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true});
 material.onBeforeCompile=shader=>{
   shader.vertexShader='attribute float beat;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
     vec3 transformed=position;
     float span=max(0.,abs(position.x)-.012);
     transformed.y+=span*beat;
     transformed.x*=1.-.39*beat*beat*smoothstep(.012,.075,abs(position.x));
   `);
 };
 const flock=new T.InstancedMesh(geo,material,beat.count);
 flock.name='Swallows';flock.count=3;flock.visible=false;flock.frustumCulled=false;parent.add(flock);
 const pose=new T.Object3D(),ahead=new T.Vector3();
 // The birds scatter away from the approaching engine, then catch
 // one rising current. Reuse the close flight's wings and draw call.
 function scatter(i,perch,age){
   const t=Math.max(0,age-.064*i),u=Math.min(1,t/4.3);
   const drift=Math.sin(i*17),rise=1-Math.exp(-3*t);
   pose.position.set(perch.x-.067*i-t*(.59+.15*drift),
     perch.y+.036+rise*(.46+.16*Math.sin(4*i))+.29*u+.054*Math.sin(3*t+i),
     perch.z-.12-t*(.55+.26*Math.cos(i*7))-.21*t*t);
   pose.rotation.set(-.72*(1-rise),-2.22-.72*u,.42*Math.sin(t*2+.7*i),'YXZ');
   pose.scale.setScalar((.5+.06*drift)*ease(t,0,.14)*(1-ease(u,.62,1)));
   beat.setX(i,.17+Math.sin(27*t+2*i)*(.88-.53*ease(u,.18,.53)));
 }
 return function fly(age,perch,elapsed){
   flock.visible=perch?elapsed<4.7:age>0&&age<10;
   if(!flock.visible)return;
   flock.count=perch?beat.count:3;
   for(let i=0;i<flock.count;i++){
     if(perch){
       scatter(i,perch,elapsed);
       pose.updateMatrix();flock.setMatrixAt(i,pose.matrix);
       continue;
     }
     const t=age-.26*i,u=T.MathUtils.clamp(t/9.4,0,1);
     flight.getPoint(u,pose.position);
     flight.getPoint(Math.min(1,u+.002),ahead);
     pose.quaternion.setFromRotationMatrix(pose.matrix.lookAt(ahead,pose.position,up));
     pose.position.y+=.052*Math.sin(t*1.8+i)+.04*i;
     pose.position.x-=.092*i;
     pose.rotateZ(.47*Math.sin(u*10+i*.22));
     pose.scale.setScalar(ease(u,0,.048)*(1-ease(u,.79,1))*(1-.11*i));
     pose.updateMatrix();flock.setMatrixAt(i,pose.matrix);
     const flap=.19+.75*(1-ease(u,.12,.27))+.48*ease(Math.sin(t*2.3+i),.25,.91);
     beat.setX(i,.13+Math.sin(t*22+i)*flap);
   }
   beat.needsUpdate=true;
   flock.instanceMatrix.needsUpdate=true;
 };
}

// Folded willow petals / maple samaras. One batch with a shared drifting
// wind, individual roll and a puff of air from the passing engine.
function seeds(parent,wet){
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute([
   0,0,.017, -.006,.002,.003, 0,-.001,-.013,
   0,0,.017, 0,-.001,-.013, .006,.003,.004
 ],3));
 const mat=new T.MeshBasicMaterial({side:T.DoubleSide});
 const leaves=new T.InstancedMesh(g,mat,13);
 leaves.name=wet?'Willow petals':'Winged seeds';
 leaves.frustumCulled=false;
 parent.add(leaves);
 const pose=new T.Object3D(),tint=new T.Color();
 const palette=wet?[0xffbdac,0xf7d1c6,0xffdfca]:[0xffc859,0xd3dc82,0xe78946];
 for(let i=0;i<leaves.count;i++)leaves.setColorAt(i,tint.setHex(palette[i%3]));
 return (clock,engine,night)=>{
   mat.color.setRGB(1-.36*night,1-.23*night,1);
   for(let i=0;i<leaves.count;i++){
     const u=(clock*(.121+.038*Math.cos(i*27))+i*.618)%1;
     const a=u*9+17*i;
     const x=(wet?-.54:-.36)+.19*Math.sin(i*4)+.08*Math.sin(a)+u*(wet?.57:1.16);
     const z=(wet?-2.48:-2.32)+.125*Math.cos(i*18)+u*.71;
     const y=(wet?.65:.58)+.08*Math.cos(i*7)-u*(wet?.7:1.05)+.051*Math.sin(a*1.3);
     const wake=engine?Math.max(0,1-6*((engine.x-x)**2+(engine.y-y)**2+(engine.z-z)**2)):0;
     pose.position.set(x,y+wake*.114,z+wake*.128);
     pose.rotation.set(a+3*wake,2*a,clock*1.57+i);
     pose.scale.setScalar((.77+.29*Math.sin(i)) * ease(u,0,.13)*(1-ease(u,.8,1)));
     pose.updateMatrix();leaves.setMatrixAt(i,pose.matrix);
   }
   leaves.instanceMatrix.needsUpdate=true;
 };
}

export function breeze(parent,wet=false){
 const drift=seeds(parent,wet);
 const fly=wet?null:swallows(parent);
 return (t,engine,dusk,returnAge,perch,elapsed)=>{
   drift(t,engine,ease(dusk,.54,.98));
   fly?.(returnAge,perch,elapsed);
 };
}

// Add directional sprays along the exposed upper canopy. Pick their roots
// on the artist's mesh so gaps between the branches remain open.
export function leafSprays(tree){
 const p=tree.geometry.attributes.position;
 const tips=new Map();
 for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
   if(y<.314||(x>-.086&&y<.339))continue;
   const cell=Math.floor(x/.039)+','+Math.floor(z/.044);
   if(!tips.has(cell)||tips.get(cell).y<y)tips.set(cell,new T.Vector3(x,y,z));
 }
 const vertices=[],colours=[];
 let seed=92;
 const random=()=>((seed=seed*16807%2147483647)/2147483647);
 function triangle(a,b,c,tint){
   vertices.push(...a,...b,...c);
   colours.push(...tint,...tint,...tint);
 }
 for(const root of tips.values()){
   const lit=random();
   const pigment=new T.Color(0x255046).lerp(new T.Color(0x80a142),lit*.86);
   for(let i=0;i<5;i++){
     const angle=i*2.4+random(),r=.023+.019*random();
     const dir=new T.Vector3(Math.cos(angle)-.38,.32+.58*random(),Math.sin(angle)).normalize();
     const side=new T.Vector3(-dir.z,.23,dir.x).normalize().multiplyScalar(r*.36);
     const crease=root.clone().addScaledVector(dir,r*.52);
     const tip=root.clone().addScaledVector(dir,r);
     tip.y-=.005;
     const a=crease.clone().add(side),b=crease.clone().sub(side);
     crease.y+=r*.17;
     const green=pigment.clone().multiplyScalar(.62+random()*.38);
     const gold=green.clone().lerp(new T.Color(0xffce67),random()**4*.64);
     triangle(root,a,crease,green);triangle(a,tip,crease,gold);
     triangle(root,crease,b,pigment);triangle(crease,tip,b,green);
   }
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
 geo.setAttribute('color',new T.Float32BufferAttribute(colours,3));
 const crown=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
 crown.name='Windward leaves';
 tree.add(crown);
}

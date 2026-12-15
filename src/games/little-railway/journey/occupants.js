import * as T from 'three';

// A sparse selection of the bench places in blender/trains/interiors.json.
// Millimetres, with +Z towards the front. Keep the two nearest aisle places
// on the platform side available for bookings in the last car.
export const cabSeats={y:79.8,places:[[40.5,52],[-40.5,8],[40.5,-36],[-40.5,-80]]};
export const coachSeats={y:79.8,door:0,places:[[40.5,75],[-40.5,31],[-40.5,-31],[40.5,-75]]};
export const tramSeats={y:79.2,door:69,places:[[-40.5,35],[-40.5,-11],[40.5,-57],[0,-115.5]]};

export function operator(tram){
 return {x:tram?0:33.8,y:tram?80.9:81.9,z:tram?101:111.5,
   role:4,seed:0,colour:new T.Color(0x285071),size:1,occupied:true,leave:0,greet:0};
}

// An indexed, seated miniature faces local +Z. The driver, coats, caps,
// books and waving hands all share the train's one Travellers draw.
export function figure(tram){
 const xyz=[],rgb=[],parts=[],index=[];
 const hair=0x392532,skin=0xffba82,ink=0x242238,brass=0xffbc42;
 function add(part,tint,g,x,y,z){
   const {position:p,normal:n}=g.attributes;
   const first=parts.length,c=new T.Color(tint);
   for(let i=0;i<p.count;i++){
     const light=.67+.27*n.getY(i)+.18*n.getZ(i)-.16*n.getX(i);
     xyz.push(x+p.getX(i),y+p.getY(i),z+p.getZ(i));
     rgb.push(c.r*light,c.g*light,c.b*light);
     parts.push(part);
   }
   for(const i of g.index.array)index.push(first+i);
   g.dispose();
 }
 const oval=(part,tint,x,y,z,w,h,d,n=6)=>
   add(part,tint,new T.SphereGeometry(1,n,n>6?5:3).scale(w,h,d),x,y,z);
 const box=(part,tint,x,y,z,w,h,d,angle=0)=>
   add(part,tint,new T.BoxGeometry(w,h,d).rotateX(angle),x,y,z);
 // Seated legs, coat, collar and the head turning above the scarf.
 for(const side of [-1,1]){
   box(1,ink,side*2.85,2.4,5.6,5,4.8,14);
   box(1,ink,side*2.85,-10.8,11.1,4.7,24,5);
   box(1,hair,side*2.85,-23.2,12.8,4.8,3.2,7.8);
 }
 add(2,0xffffff,new T.CylinderGeometry(6,6.65,21,8).scale(1,1,.67),0,12,0);
 add(0,0xfab95e,new T.CylinderGeometry(4.6,5.3,3,8),0,23.2,0);
 oval(3,skin,0,31.8,.75,5.53,6.6,5.48,10);
 oval(3,hair,0,33.2,-1.15,5.63,6.16,4.8,8);
 for(const side of [-1,1])box(3,ink,side*2,32.35,5.7,1.15,1.64,1.06);
 oval(3,skin,0,30.7,5.92,1.04,.97,1.15,5);
 add(4,ink,new T.CylinderGeometry(6.65,6,3.4,8),0,37,0);
 box(4,ink,0,35.5,5,10,.94,5);
 box(10,brass,0,37,6.1,2,1.48,1);
 oval(5,hair,0,36,-4.1,3.7,3.9,3.2);
 for(const side of [-1,1]){
   box(6,0xffdfac,side*3.46,15,9.5,6.7,9,.65,-.34);
   // Passenger sleeves hang forward. The driver's sleeves meet the
   // controls at the measured left and right hand positions.
   const arm=side>0?7:8;
   box(arm,0xffffff,side*6,14,3,3.7,12.7,4,-.46);
   box(arm,skin,side*6,8,6,3.6,3.7,3.7);
   const hand=tram?[side*8.5,21.3,18.5]:[side>0?5.4:-5.3,17.1,9.5];
   const shoulder=new T.Vector3(side*5,20,0),end=new T.Vector3(...hand);
   const mid=shoulder.clone().lerp(end,.5),axis=end.clone().sub(shoulder);
   const g=new T.CylinderGeometry(1.9,2.3,axis.length(),5);
   g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize()));
   add(9,0xffffff,g,mid.x,mid.y,mid.z);
   oval(9,skin,...hand,2.17,2.06,2.2,5);
 }
 const g=new T.BufferGeometry();
 g.setIndex(index);
 g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
 g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
 g.setAttribute('piece',new T.Uint8BufferAttribute(parts,1));
 return g;
}

// Positive XZ rotation turns the face towards the platform on the left.
// Look a short way down the track. Avoid turning around to follow the eye.
export function driverLook(previous,lead,path,s,dt,platform,eye,waved){
 const p=lead.position,yaw=lead.rotation.y;
 function angle(q){
   const d=yaw-Math.atan2(q.x-p.x,q.z-p.z);
   return Math.atan2(Math.sin(d),Math.cos(d));
 }
 let look=angle(path.at(s+.23));
 if(Math.abs(platform-s)<.36)look=.48;
 else if(eye&&s>.14&&s<.64){
   const towards=angle(eye);
   if(Math.abs(towards)<1.43){
     const ease=T.MathUtils.smoothstep;
     const weight=ease(s,.14,.29)*(1-ease(s,.41,.64));
     look=T.MathUtils.lerp(look,towards,weight*(waved?.85:.54));
   }
 }
 return T.MathUtils.damp(previous,T.MathUtils.clamp(look,-.57,.57),7,dt);
}

export function seated(shader,time){
 shader.uniforms.rideTime=time;
 shader.vertexShader=`
   uniform float rideTime;
   attribute float piece;
   attribute vec4 portrait;
   attribute vec4 scarf;
   mat2 turn(float a){
     float c=cos(a),s=sin(a);
     return mat2(c,s,-s,c);
   }
 `+shader.vertexShader.replace('#include <begin_vertex>',`
   vec3 transformed=position;
   float role=portrait.x,seed=portrait.y,greet=portrait.z;
   bool driver=role==4.;
   float point=max(0.,-greet);
   greet=max(0.,greet);
   float attention=portrait.w;
   if(piece==2.||((piece==7.||piece==8.||piece==9.)&&color.b>color.r*.9))
     vColor.rgb*=scarf.rgb;
   if(piece==0.&&driver)vColor.rgb*=vec3(.78,.17,.19);
   if(piece==4.&&!driver)vColor.rgb=vec3(.46,.169,.068)*(.7+.3*sin(seed));
   if((piece>=3.&&piece<=5.)||piece==10.){
     float nod=.049*sin(rideTime*1.65+seed);
     if(role==3.)nod+=.38*smoothstep(.25,.95,sin(rideTime*.51+seed));
     if(role==2.)nod+=.26-.17*attention;
     nod-=.33*point+.12*greet;
     float look=driver?lrGlance:.09*sin(rideTime*.74+seed)+attention*.48;
     if(role==3.)look*=.18;
     transformed.yz=vec2(25.,0.)+turn(nod)*(position.yz-vec2(25.,0.));
     transformed.xz=turn(look)*transformed.xz;
     if(driver)transformed.y-=1.2;
     else if(piece==4.)transformed.x+=.32*(position.y-35.);
   }
   if(piece==7.&&point>0.)
     transformed.yz=vec2(20.,0.)+turn(-1.59*point)*(position.yz-vec2(20.,0.));
   if(piece==7.&&greet>0.){
     vec2 pivot=vec2(20.,0.);
     transformed.yz=pivot+turn(-2.38*greet)*(position.yz-pivot);
     transformed.xy=vec2(6.,20.)+turn(.34*greet*sin(rideTime*14.))*(transformed.xy-vec2(6.,20.));
   }
   if(piece==1.)transformed.z-=scarf.w*(position.y>0.?4.:8.);
   if(piece==6.)transformed.y-=attention*3.9;
   if(role==2.&&(piece==7.||piece==8.)){
     transformed.yz=vec2(20.,0.)+turn(-.5+.34*attention)*(position.yz-vec2(20.,0.));
   }
   if((piece==4.&&role!=0.&&!driver)||(piece==5.&&role!=1.)||
      (piece==6.&&role!=2.)||((piece==7.||piece==8.)&&driver)||(piece>=9.&&!driver))
     transformed=vec3(0.);
 `);
}

// Fold the feet under the hips, step clear of the bench, pass through
// the aisle and meet halt.js at the sill. Boarding reverses this path.
export function sit(pose,person,layout){
 const {x,y=layout.y,z,size,leave}=person;
 const {smoothstep:ease,lerp}=T.MathUtils;
 const rise=ease(leave,0,.25),walk=ease(leave,.22,.68),exit=ease(leave,.68,1);
 const aisle=lerp(x,-23,rise);
 pose.position.set(lerp(aisle,-56,exit),y+rise*(54.5+25*size-y),lerp(z,layout.door??z,walk));
 const yaw=person.role===4||x===0?0:-Math.sign(x)*Math.PI/2;
 const turn=z>layout.door?Math.PI:0;
 pose.rotation.y=lerp(lerp(yaw,turn,rise),2*turn-Math.PI/2,ease(leave,.54,.8));
 pose.position.multiplyScalar(.001);
 pose.scale.setScalar(.001*size);
 return rise;
}

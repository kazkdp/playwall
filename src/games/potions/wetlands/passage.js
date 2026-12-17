import * as T from 'three';
import {Paint,install} from './paint.js';
import {clip,localEye} from './sky.js';
const {sin,cos,PI}=Math;
export const WATER=-.304;
export const berth=[1.54,WATER+.199,-1.95];
const ease=T.MathUtils.smoothstep,clamp=x=>Math.max(0,Math.min(1,x));

// Keep the mooring beside the rack as wall width changes. Fit depth first,
// then target the clear water right of the floating glass at 1.28 m.
// Limit vertical stretch on extremely wide or tall walls.
export function wetlandFit(w,h) {
  const depth=Math.min(.64,.31*w);
  const width=.257*w*(1-berth[2]*depth/1.28)/berth[0];
  const height=Math.min(1.18*width,.68*h);
  const scale=new T.Vector3(width,height,depth);
  const perch=new T.Vector3(...berth).multiply(scale);
  // The courier comes out of the distant trees only when summoned.
  // Stay above the meadow on the right, behind the point of handover.
  const roost=new T.Vector3(.41*w,.26*h,1.55*perch.z);
  const anchors={
    rightFlight:[.33*w,.15*h,-.086],
    leftFlight:[-.136*w,.20*h,.52*perch.z-.09],
  };
  return {scale,roost,anchors,destination:{perch,cargoScale:height*.58}};
}

function skiff(){
 const b=new Paint();
 const plank=(u,s,j)=>{
   const v=[.39,.78,1,.93][j];
   return [u*(.294+.023*j),.004+[0,.044,.081,.092][j]+.056*u**4,s*v*.115*(1-u*u)];
 };
 for(const s of [-1,1]){
   for(let i=0;i<14;i++){
     const u=i/7-1,v=u+1/7;
     for(let j=0;j<3;j++)b.quad(plank(u,s,j),plank(v,s,j),plank(v,s,j+1),plank(u,s,j+1),
       [0x392331,0x93452d,0xffb751][j],.92+.08*sin(i));
     b.quad(plank(u,-1,2),plank(v,-1,2),plank(v,1,2),plank(u,1,2),0x522634);
     b.line(0x372032,plank(u,s,3),plank(v,s,3),.007);
   }
 }
 for(let j=-2;j<=2;j++)b.box(0xb7774c,j*.09,.088,0,.033,.013,.135);
 // Bronze carrier on a cedar deck. The loop and bottle change hands at the same height.
 b.line(0x241728,[0,.093,0],[0,.117,0],.058,.049,12);
 b.line(0xffad4d,[0,.113,0],[0,.121,0],.052,.053,12);
 for(const x of [-.217,.211]){
   b.line(0x4c2b32,[x,.081,0],[x,.182,0],.007);
   b.oval(0xffbb50,x,.176,0,.021,.03,.021);
   b.box(0x4e2830,x,.208,0,.033,.008,.033);
 }
 // A small weathered arch with an amber lantern hanging above the stern.
 b.line(0x623943,[-.268,.099,0],[-.268,.333,0],.009,.006);
 b.line(0xab6943,[-.3,.312,0],[-.15,.349,0],.007,.005);
 b.line(0x82422d,[-.176,.335,0],[-.176,.284,0],.003);
 b.oval(0xffb437,-.176,.266,0,.034,.042,.034,10,7);
 b.line(0xffde89,[-.176,.243,0],[-.176,.282,0],.03,.03);
 for(const y of [.225,.306])b.box(0x382333,-.176,y,0,.039,.009,.039);
 // A second local origin keeps the loaded vial in the hull draw.
 const a=2;
 b.oval(0x00ffff,0,a-.054,0,.035,.031,.035,12,7,0);
 b.line(0xffd886,[0,a-.034,0],[0,a-.02,0],.021,.012);
 b.line(0x66352d,[0,a-.019,0],[0,a-.008,0],.012,.016);
 b.oval(0xfff9df,.013,a-.04,.028,.005,.007,.003);
 for(let j=0;j<7;j++){
   const p=i=>[sin(i*PI/3.5)*.009,a-.007+cos(i*PI/3.5)*.009,0];
   b.line(0xfada86,p(j),p(j+1),.0017,.0017,4);
 }
 return b.geo();
}
function wake(parent,params){
 const material=new T.ShaderMaterial({uniforms:params,side:T.DoubleSide,transparent:true,forceSinglePass:true,depthWrite:false,blending:T.AdditiveBlending,
 vertexShader:`
   varying vec3 eye,wp;varying float strength;
   uniform mat4 hull;
   uniform float level,clock,pace;
   void main(){
     ${localEye}
     float u=uv.x;
     wp=(hull*vec4(position,1.)).xyz;
     wp.y=level+.003;
     strength=pace*(1.-u)*(.4+.32*sin(35.*u-3.*clock+position.z*6.));
     gl_Position=projectionMatrix*modelViewMatrix*vec4(wp,1.);
   }`,fragmentShader:`
     ${clip} varying float strength;
     void main(){edge();gl_FragColor=vec4(.6,.78,1.,strength*.68);}
   `});
 const geo=new T.PlaneGeometry(1,1,46,5),p=geo.attributes.position;
 for(let j=0;j<=5;j++){
   for(let i=0;i<=46;i++){
     const u=i/46,s=j<3?-1:1,l=j%3;
     p.setXYZ(j*47+i,.18-1.04*u,0,s*(.086+.22*u+.045*sin(3.6*u)+l*(.007+.006*u)));
   }
 }
 const index=[];
 for(let j of [0,1,3,4])for(let i=0;i<46;i++){
   const k=j*47+i;index.push(k,k+47,k+1,k+1,k+47,k+48);
 }
 geo.setIndex(index);
 const o=new T.Mesh(geo,material);parent.add(o);
 return o;
}
const atWater=([x,,z])=>new T.Vector3(x,WATER,z);
const approach=new T.CatmullRomCurve3([[3.15,0,-2.82],[2.44,0,-2.13],berth].map(atWater));
// Curve away through the open water to the right of the puzzle. Fit the
// channel once to the stage depth. A lean must still give true parallax.
function outlet(depth) {
 const path=[atWater(berth),atWater([1.435,0,-2.04])];
 for(const [drift,z] of [[.94,-3.26],[1.03,-4.76],[1.06,-6.38],[1,-8.45],
   [.91,-11.8],[.84,-18],[.78,-28]]) {
   const x=drift*berth[0]*(1.55-z*depth)/(1.55-berth[2]*depth);
   path.push(new T.Vector3(x,WATER,z));
 }
 return new T.CatmullRomCurve3(path);
}
export function passage(root,params,illuminate){
 const channel=outlet(params.metric.value.z);
 const shape=skiff();
 const boat=install(root,shape,params,false),echo=install(root,shape,params,true);
 boat.name='Wetland skiff';
 const pose=new T.Object3D(),vial=new T.Object3D();
 const axis=new T.Vector3(),cargo=new T.Vector3(),led=new T.Vector3();
 const initialHeading=channel.getTangent(0);
 const trail=wake(root,params);
 let launched=-21,delivery=null,moored=false;
 function deliver(hex,id){
   moored=false;
   delivery=id;
   params.dyeLight.value.setHex(hex).convertLinearToSRGB();
   launched=params.clock.value;
 }
 function recall(id){
   if(delivery===id) launched=-21;
 }
 return {deliver,recall,update(t){
   const age=t-launched,dt=age-.74;
   if(moored) return;
   if(age>=20.1) {moored=true;delivery=null;}
   const incoming=age>17;
   const inTime=(age-17)/3.1;
   const f=clamp(dt/16.25),u=f*(.56+.44*f);
   const fade=incoming?ease(inTime,0,.34):1-ease(f,.76,1);
   if(incoming){
     const x=ease(inTime,0,1);
     approach.getPoint(x,pose.position);
     approach.getTangent(x,axis);
   }else{
     channel.getPoint(u,pose.position);channel.getTangent(u,axis);
   }
   if(incoming)axis.lerp(initialHeading,ease(inTime,.72,1)).normalize();
   // Hold the actual loop still under the courier's feet through handoff.
   const rocking=incoming ? 1-ease(inTime,.72,1) : ease(dt,0,1);
   pose.position.y+=rocking*.004*sin(3*t);
   pose.rotation.set(rocking*.038*sin(1.72*t),-Math.atan2(axis.z,axis.x),rocking*.019*cos(t*2.2),'YXZ');
   pose.scale.setScalar(fade);pose.updateMatrix();
   params.hull.value.copy(pose.matrix);
   boat.visible=echo.visible=fade>.002;
   const loaded=age>=0&&!incoming&&fade>0;
   params.pace.value=moored?0:fade*(incoming?sin(PI*clamp(inTime)):ease(dt,.1,3.1));
   trail.visible=params.pace.value>.001;
   if(loaded){
     vial.position.set(0,.199,0).applyMatrix4(pose.matrix);
     vial.quaternion.copy(pose.quaternion);vial.scale.setScalar(fade);
   }else{vial.position.copy(pose.position);vial.scale.setScalar(0)}
   vial.updateMatrix();params.bottle.value.copy(vial.matrix);
   const shade=params.dyeLight.value;
   params.ferry.value.copy(vial.position);
   params.drink.value.copy(shade).multiplyScalar(vial.scale.x);
   led.set(-.176,.267,.034).applyMatrix4(pose.matrix);
   cargo.set(0,-.054,0).applyMatrix4(vial.matrix);
   illuminate(cargo.x,cargo.y,cargo.z,shade,vial.scale.x*.93,led,fade);
 }};
}

import * as T from 'three';
import {mesh} from './art.js';
import {hillsRoute as line} from './hills-route.js';

const {sin,cos,abs,exp}=Math;
const {smoothstep:ease,lerp}=T.MathUtils;
const output=`
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
`;

// One tiling pigment texture. Mipmaps keep distant marks from sparkling.
// Red carries broad washes, green breaks up the edges of clumps of leaves.
export function pigment(){
 const n=128,data=new Uint8Array(n*n*4);
 let seed=175;
 const rand=()=>((seed=seed*16807%2147483647)/2147483647);
 const noise=size=>{
   const knots=Float32Array.from({length:size*size},rand);
   const at=(x,y)=>knots[(y%size)*size+x%size];
   return (x,y)=>{
     const u=x*size/n,v=y*size/n,i=Math.floor(u),j=Math.floor(v);
     return lerp(lerp(at(i,j),at(i+1,j),u-i),lerp(at(i,j+1),at(i+1,j+1),u-i),v-j);
   };
 };
 const broad=noise(9),small=noise(29),fleck=noise(58);
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const k=(j*n+i)*4;
   data[k]=255*(.66*broad(i,j)+.34*small(i,j));
   data[k+1]=255*(.57*small(i,j)+.43*fleck(i,j));
   data[k+2]=255*rand();data[k+3]=255;
 }
 const tex=new T.DataTexture(data,n,n);
 tex.wrapS=tex.wrapT=T.RepeatWrapping;
 tex.generateMipmaps=true;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;
 tex.needsUpdate=true;
 return tex;
}

// Only clouds are painted. The ridge lines overlap and recede behind
// actual rolling ground, even when the viewer leans towards the glass.
export function highSummer(land,painting,time,grain,amber){
 const sky=mesh(land,new T.BoxGeometry(44,44,44),new T.ShaderMaterial({
   side:T.BackSide,depthWrite:false,
   uniforms:{painting:{value:painting},time,grain,amber},
   vertexShader:`
     varying vec3 ray,eye;
     void main(){
       eye=(inverse(modelViewMatrix)*vec4(0.,0.,0.,1.)).xyz;
       ray=position-eye;
       gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
       gl_Position.z=gl_Position.w;
     }`,
   fragmentShader:`
     varying vec3 ray,eye;
     uniform sampler2D painting,grain;
     uniform float time,amber;
     void main(){
       vec3 d=normalize(ray);
       float yaw=atan(d.x,-d.z);
       float u=.495+.54*yaw+.021*sin(time*.034);
       float v=.13+1.82*d.y;
       vec3 c=texture2D(painting,vec2(1.-abs(1.-mod(u,2.)),clamp(v,.01,.99))).rgb;
       c=mix(c,vec3(.035,.25,.66),smoothstep(.76,.99,v));
       float west=1.-smoothstep(.015,.47,length(vec2(yaw+.26,1.61*(d.y-.13))));
       float low=1.-smoothstep(.024,.245,d.y);
       c*=mix(vec3(1.),vec3(1.06,.84,.76),low*amber);
       c+=vec3(.39,.166,.044)*west*west*(.18+.82*amber);
       float shift=eye.x+eye.z*d.x;
       float a=8.*(yaw+.013*shift);
       vec3 mark=texture2D(grain,vec2(yaw*1.7,d.y*4.2)).rgb-.5;
       float ridge=.046+.023*sin(a+sin(a*1.8))+.01*cos(3.7*a)+.005*sin(9.*a)+.018*mark.r+.006*mark.g;
       float sun=.5+.34*sin(a*2.8+d.y*41.)+.34*mark.r;
       vec3 slate=mix(vec3(.24,.393,.515),vec3(.56,.62,.76),sun);
       slate+=vec3(.15,.067,.022)*west*amber;
       c=mix(c,slate,.76*(1.-smoothstep(ridge-.002,ridge+.002,d.y)));
       // A pass of pale air between the cedar ridge and the blue peaks.
       a+=.23*shift;
       float mist=.019+.009*sin(a*1.7+time*.095);
       c=mix(c,vec3(.77,.69,.56),.37*(1.-smoothstep(.0,.032,abs(d.y-mist))));
       float crest=.017+.023*sin(1.4*a+1.)+.011*cos(3.2*a)+.015*mark.g;
       vec3 distant=mix(vec3(.178,.305,.343),vec3(.45,.559,.423),.52+.78*mark.r+.27*cos(3.*a));
       c=mix(c,distant,1.-smoothstep(crest-.002,crest+.002,d.y));
       c=mix(c,vec3(.68,.61,.37),1.-smoothstep(-.09,.029,d.y));
       gl_FragColor=vec4(c,1.);
       ${output}
     }`
 }));
 sky.renderOrder=8;
}

// The same front travels over the field, through the stalks and into
// the sails. Compute the field wash per vertex, including the cloud shadow.
const wind=`
 uniform float time,front,amber;
 uniform vec2 sailAxis;
 varying vec3 tint;
 vec3 breeze(vec3 p){
   float a=p.x+.43*p.z+.18*sin(4.*p.z);
   float surge=1.-smoothstep(.0,1.25,abs(a-front));
   float ripple=sin(a*5.-time*2.3+sin(p.z*6.));
   float sun=smoothstep(-.85,.34,sin(a*2.2-time*.28)+.52*cos(p.z*3.1+time*.42));
   return vec3(surge,ripple,sun);
 }
 vec3 wash(vec3 c,vec3 p,vec3 b){
   c*=mix(vec3(.43,.51,.76),vec3(1.03,.97,.92),b.z);
   // A break in the clouds travels from the mill to the high platform.
   float light=1.-smoothstep(.04,1.4,abs(p.x+.32*p.z+3.5-5.*amber));
   c*=mix(vec3(1.),vec3(1.08,.79,.68),amber);
   c+=vec3(.27,.173,.048)*light*amber*(.36+.64*c.r);
   c+=vec3(.26,.183,.056)*(.24*max(0.,b.y)+b.x);
   // Follow the actual sail angle. Project the four blades onto the
   // sloping pasture along the same sun direction as the tower shade.
   vec2 delta=p.xz-vec2(.657,-2.902);
   if(dot(delta,delta)<1.6){
     vec2 wheel=vec2(delta.x+1.69*delta.y,p.y-.712-1.83*delta.y);
     vec2 local=abs(vec2(dot(wheel,sailAxis),dot(wheel,vec2(-sailAxis.y,sailAxis.x))));
     float sweep=(1.-smoothstep(.02,.12,min(local.x,local.y)))*(1.-smoothstep(.31,.44,length(local)));
     c*=mix(vec3(1.),vec3(.65,.72,.91),sweep);
   }
   return mix(c,vec3(.68,.61,.37),smoothstep(5.,15.,length(p.xz)));
 }
`;
const finish=`
 varying vec3 tint;
 void main(){
   gl_FragColor=vec4(tint,1.);
   ${output}
 }
`;

function distanceToMillPath(x,z){
 return abs(x-.19+.46*(z+2.45)-.061*sin((z+2.45)*5.));
}

// Rasterise the rail bed once into the height field. Leave a valley open
// under the long span. Keep both rail shoulders broad enough for the curves.
export function fields(land,uniforms,random){
 const nx=96,nz=91,step=.112,offset=nx/2;
 const grid=new T.PlaneGeometry(1,1,nx,nz);
 const pos=grid.attributes.position;
 const near=new Float32Array(pos.count).fill(1),elevation=new Float32Array(pos.count);
 const index=(i,j)=>j*(nx+1)+i;
 const track=[],bank=[],colours=[],faces=[];
 for(let s=0;s<line.length;s+=.054)track.push(line.at(s));
 track.push(line.at(line.length));
 for(const [n,p] of track.entries()){
   const {x,y,z}=p;
   const start=Math.round(offset+x/step),row=Math.round(-z/step);
   for(let j=Math.max(0,row-9);j<=row+9;j++)for(let i=start-9;i<=start+9;i++){
     const r=index(i,j),d2=(x-(i-offset)*step)**2+(z+j*step)**2;
     if(d2<near[r]){near[r]=d2;elevation[r]=y}
   }
   // A narrow, continuous gravel shoulder closes the little gaps between
   // the sampled field and each sleeper without changing the running rail.
   const dir=track[Math.min(track.length-1,n+1)].clone().sub(track[Math.max(0,n-1)]).normalize();
   const width=[-.108,-.071,.071,.108];
   const bridge=abs(z+6.98)<.01&&abs(x)<1.7;
   for(const [i,w] of width.entries()){
     const edge=i===0||i===3;
     bank.push(x+w*dir.z,y-(edge&&!bridge?.091:.0225),z-w*dir.x);
     const color=new T.Color(edge?0x87633c:0xb68b60).multiplyScalar(.75+.31*random());
     colours.push(color.r,color.g,color.b);
     const b=n*4+i;
     if(i&&n)faces.push(b-5,b-1,b,b-5,b,b-4);
   }
 }
 const ballast=new T.BufferGeometry();
 ballast.setAttribute('position',new T.Float32BufferAttribute(bank,3));
 ballast.setAttribute('color',new T.Float32BufferAttribute(colours,3));ballast.setIndex(faces);
 mesh(land,ballast,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})).name='Ballast';
 const color=new T.Color(),tints=[];
 const wheat=new T.Color(0xffcd51),olive=new T.Color(0x84964a),ochre=new T.Color(0x655257),sand=new T.Color(0xffda8f);
 for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
   const r=index(i,j);
   let x=(i-offset)*step,z=-j*step;
   x+=Math.sign(x)*Math.max(0,abs(x)-4.4)**3*11;
   z-=Math.max(0,-z-8.9)**3*3.8;
   const gap=near[r]=Math.sqrt(near[r]);
   const hill=sin(1.62*x+.79*z)+.51*cos(2.56*z-.76*x);
   const valley=ease(-z,5.45,6.67)*(1-ease(-z,7.45,8.48))*(1-ease(abs(x),1.25,2.21));
   const far=ease(Math.hypot(x,z),7.9,13);
   let y=.111+.113*hill+.041*sin(3.4*x-2.7*z)+.15*ease(-z,3.5,7.2);
   y+=far*(.29+.39*sin(x*.79+z*.56));
   // Flatten the farmyard, leave the mill on a little rise.
   y=lerp(.158,y,ease(Math.hypot(x,z+2.54),.44,.92));
   y=lerp(.217,y,ease(Math.hypot(x-.66,z+3.16),.294,.682));
   y=lerp(elevation[r]-.041,y,ease(gap,.18,.693));
   y-=.836*valley;
   y-=.37*(1-ease(-z,0,.61))*ease(gap,.13,.36);
   // Fold the last strip down behind the glass, just below the gates.
   // No ray through the bottom of the panel can see under the pasture.
   if(j===0)y=-1.8;
   pos.setXYZ(r,x,y,z);
   const patch=.46+.19*hill+.14*sin(z*5.+x*4.)+.18*random();
   color.setHex(0xa86929).lerp(wheat,patch);
   const farrow=sin(.82*x-z*3.+sin(1.36*x));
   color.lerp(olive,.72*ease(farrow,.31,.93));
   color.lerp(ochre,.63*valley);
   const lane=1-ease(.0,.104,abs(z+3.53));
   color.lerp(sand,.62*lane*(1-ease(.72,1.,abs(x))));
   const path=distanceToMillPath(x,z);
   color.lerp(sand,.85*(1-ease(path,.046,.122))*(1-ease(abs(z+2.99),.56,.75)));
   color.multiplyScalar(.61+.39*ease(gap,.046,.28));
   if(j===0)color.setHex(0x36232c);
   tints.push(color.r,color.g,color.b);
 }
 grid.setAttribute('color',new T.Float32BufferAttribute(tints,3));
 // Rows run away from the viewer along negative Z.
 for(let n=0;n<grid.index.count;n+=3){
   const v=grid.index.getX(n);
   grid.index.setX(n,grid.index.getX(n+1));grid.index.setX(n+1,v);
 }
 grid.computeVertexNormals();
 // The slope never changes. Bake diffuse falloff once and drop the
 // unused normal and UV buffers from the animated ground.
 const normals=grid.attributes.normal,paint=grid.attributes.color;
 for(let i=0;i<pos.count;i++){
   const light=.78+.47*(-.61*normals.getX(i)+.66*normals.getY(i)+.36*normals.getZ(i));
   paint.setXYZ(i,paint.getX(i)*light,paint.getY(i)*light,paint.getZ(i)*light);
 }
 grid.deleteAttribute('normal');grid.deleteAttribute('uv');
 const soil=mesh(land,grid,new T.ShaderMaterial({
   uniforms,vertexColors:true,side:T.DoubleSide,
   vertexShader:wind+`
     varying vec2 fieldUV;
     void main(){
       fieldUV=position.xz*vec2(.68,1.35);
       tint=wash(color,position,breeze(position));
       gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
     }`,fragmentShader:`
       varying vec3 tint;
       varying vec2 fieldUV;
       uniform sampler2D grain;
       void main(){
         vec3 wash=texture2D(grain,fieldUV).rgb-.5;
         gl_FragColor=vec4(tint*(1.+dot(wash,vec3(.27,.29,.084))),1.);
         ${output}
       }`
 }));
 soil.name='Rolling fields';
 // Barycentric sampling on the actual triangles seats both feet of a fence.
 function ground(x,z,dist=false){
   const u=x/step+offset,v=-z/step,i=Math.floor(u),j=Math.floor(v);
   const a=u-i,b=v-j;
   const at=(m,n)=>dist?near[index(m,n)]:pos.getY(index(m,n));
   if(a+b<=1)return (1-a-b)*at(i,j)+a*at(i+1,j)+b*at(i,j+1);
   return (a+b-1)*at(i+1,j+1)+(1-b)*at(i+1,j)+(1-a)*at(i,j+1);
 }
 // Paint just the patch under each tree, bale and the mill at creation.
 // Coordinates stay on the evenly spaced part of the meadow grid.
 ground.shade=(x,z,rx,rz)=>{
   const left=Math.floor(offset+(x-rx)/step),back=Math.floor((-z-rz)/step);
   for(let j=back;j<=(-z+rz)/step;j++)for(let i=left;i<=offset+(x+rx)/step;i++){
     const v=index(i,j);
     const d=((pos.getX(v)-x)/rx)**2+((pos.getZ(v)-z)/rz)**2;
     const shade=.66*exp(-3*d)*(1-ease(d,.5,1));
     paint.setXYZ(v,paint.getX(v)*(1-shade),paint.getY(v)*(1-.82*shade),paint.getZ(v)*(1-.24*shade));
   }
 };
 tufts(land,uniforms,ground,random);
 return ground;
}

function tufts(land,uniforms,ground,random){
 const tips=[];
 for(let i=0;i<3;i++){
   const a=i*2.09,x=Math.sin(a),z=Math.cos(a);
   tips.push(x*.25,0,z*.25,x*.25+.31*z,0,z*.25-.31*x,x*.72,1-i*.129,z*.72);
 }
 const blades=new T.BufferGeometry();
 blades.setAttribute('position',new T.Float32BufferAttribute(tips,3));
 const grass=new T.InstancedMesh(blades,new T.ShaderMaterial({
   uniforms,side:T.DoubleSide,
   vertexShader:wind+`
     void main(){
       vec3 p=(instanceMatrix*vec4(position,1.)).xyz;
       vec3 b=breeze(p);
       p.x+=position.y*(.023+.018*b.y+.049*b.x);
       tint=wash(instanceColor*mix(.38,1.24,position.y),p,b);
       gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
     }`,fragmentShader:finish
 }),1300);
 grass.name='Wheat';land.add(grass);
 const pose=new T.Object3D(),tone=new T.Color();
 let count=0;
 for(let i=0;i<1650&&count<grass.count;i++){
   const z=-.17-random()**1.5*4.9,x=(random()-.5)*(2.36-z*.93);
   if(ground(x,z,true)<.157||Math.hypot(x-.657,z+3.165)<.254||
      (abs(z+2.99)<.73&&distanceToMillPath(x,z)<.089))continue;
   pose.position.set(x,ground(x,z)-.009,z);pose.rotation.y=random()*6.28;
   pose.scale.set(.039,.039+.067*random(),.039);pose.updateMatrix();
   if(abs(z+3.53)<.066&&abs(x)<.91){pose.scale.y*=.1;pose.updateMatrix()}
   grass.setMatrixAt(count,pose.matrix);
   grass.setColorAt(count++,tone.setHex([0xffce56,0xfdb039,0xffe292,0xb8b348][i%4]));
 }
 grass.count=count;
}

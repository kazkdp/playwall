import * as T from 'three';
import {rng,clip,localEye} from './sky.js';
const {sin,cos,PI}=Math,TAU=2*PI;

const px=c=>[(c>>16)/255,((c>>8)&255)/255,(c&255)/255];
export class Paint{
 random=rng(7463);
 xyz=[];rgb=[];idx=[];
 pt(p,col,k=1){
   const n=this.xyz.length/3;
   this.xyz.push(...p);this.rgb.push(...px(col).map(c=>c*k));return n;
 }
 tri(a,b,c,col,k=1){
   const i=this.pt(a,col,k);
   this.pt(b,col,k);this.pt(c,col,k);this.idx.push(i,i+1,i+2);
 }
 quad(a,b,c,d,col,k=1){
   const i=this.pt(a,col,k);
   this.pt(b,col,k);this.pt(c,col,k);this.pt(d,col,k);
   this.idx.push(i,i+1,i+2,i,i+2,i+3);
 }
 box(col,x,y,z,w,h,d,angle=0){
   const q=(a,b,c)=>[x+cos(angle)*a*w*.5-sin(angle)*b*h*.5,
     y+sin(angle)*a*w*.5+cos(angle)*b*h*.5,z+c*d*.5];
   for(const s of [-1,1]){
     this.quad(q(-1,-1,s),q(-1,1,s),q(1,1,s),q(1,-1,s),col,s>0?1:.59);
     this.quad(q(s,-1,-1),q(s,-1,1),q(s,1,1),q(s,1,-1),col,s===1?.84:.7);
     this.quad(q(-1,s,-1),q(1,s,-1),q(1,s,1),q(-1,s,1),col,s>0?1.22:.48);
   }
 }
 line(c,a,b,r,s=r,n=6){
   const dir=new T.Vector3(...b).sub(new T.Vector3(...a)).normalize();
   const u=new T.Vector3(0,0,1);if(Math.abs(dir.z)>.96)u.set(0,1,0);
   u.cross(dir).normalize();const v=u.clone().cross(dir);
   const at=(p,w,t)=>[p[0]+w*(u.x*cos(t)+v.x*sin(t)),p[1]+w*(u.y*cos(t)+v.y*sin(t)),p[2]+w*(u.z*cos(t)+v.z*sin(t))];
   for(let i=0;i<n;i++){
     const j=i*TAU/n,k=j+TAU/n;
     this.quad(at(a,r,j),at(a,r,k),at(b,s,k),at(b,s,j),c,.86+.2*sin(j-1.5)+.07*this.random());
   }
 }
 oval(col,x,y,z,a,b,c,n=7,m=4,rough=.08){
   const base=this.xyz.length/3;
   const spin=this.random()*TAU;
   for(let j=0;j<=m;j++){
     const t=j*PI/m;
     for(let i=0;i<n;i++){
       const r=sin(t)*(1+rough*(this.random()-.5)*2),u=i*TAU/n+spin+.32*(j%2);
       this.pt([x+a*r*cos(u),y+b*(-cos(t)+r*rough*(this.random()-.5)),z+c*r*sin(u)],
         col,.8-.3*cos(t)+.17*this.random());
       if(j){
         const k=base+j*n+i,l=base+j*n+(i+1)%n;
         if(j<m)this.idx.push(k-n,k,l);
         if(j>1)this.idx.push(l,l-n,k-n);
       }
     }
   }
 }
 geo(){
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(this.xyz,3));
   g.setAttribute('dye',new T.Float32BufferAttribute(this.rgb,3));
   g.setIndex(this.idx);return g;
 }
}

// Reflect the painted miniature in geometry. No second camera, light or framebuffer.
export function install(parent,g,params,mirror=false,moving='',swamp=false){
 const mat=new T.ShaderMaterial({uniforms:params,side:T.DoubleSide,
 vertexShader:`
   attribute vec3 dye;
   varying vec3 eye,wp,col;
   varying float height;
   uniform float level,clock;
   uniform mat4 hull,bottle; uniform vec3 dyeLight;
   void main(){
     ${localEye} wp=position;
     col=dye;
     ${moving==='hull'?`
       if(wp.y>1.){
         wp.y-=2.;
         wp=(bottle*vec4(wp,1.)).xyz;
         if(dye.b>.9&&dye.r<.1)col=dyeLight;
       }else wp=(hull*vec4(wp,1.)).xyz;
     `:''}
     height=wp.y-level;
     ${swamp?'wp.x+=max(height-.065,0.)*.045*sin(clock*1.27+position.x*4.+position.z*2.);':''}
     ${mirror?'wp.y=2.*level-wp.y;':''}
     gl_Position=projectionMatrix*modelViewMatrix*vec4(wp,1.);
   }`,
 fragmentShader:`
   ${clip}
   varying vec3 col;
   varying float height;
   uniform float clock,level;
   void main(){
     edge();
     if(height<-.002)discard;
     float d=max(0.,-wp.z);
     vec3 ink=col;
     float grain=fract(sin(dot(floor(wp.xy*vec2(320.,470.)),vec2(134.3,81.31)))*149.837);
     float warm=smoothstep(.64,1.,ink.r);
     vec3 haze=mix(vec3(.31,.36,.52),vec3(.72,.55,.66),smoothstep(5.,16.,d));
     float mist=.48*smoothstep(1.9,10.,d)+.44*smoothstep(7.,21.,d);
     mist+=smoothstep(2.,8.,d)*.12*(1.-smoothstep(.0,.58,height));
     ink=mix(ink,haze,mist*(1.-.51*warm));
     ink+=.022*(grain-.5);
     ${mirror?`
       vec2 hit=mix(eye.xz,wp.xz,(eye.y-level)/max(.0001,eye.y-wp.y));
       float w=hit.y*106.+sin(hit.x*15.+clock*1.48)*2.7+clock*1.84;
       float crest=sin(w)+.63*cos(w*.45+hit.x*3.)+.32*sin(w*.197-clock);
       if(crest>.95-.83*smoothstep(.1,1.36,height))discard;
       float thinning=smoothstep(.68,1.31,height)+.67*smoothstep(4.,12.,d);
       if(fract(crest*2.4+hit.y*6.)<thinning)discard;
       ink=mix(vec3(.05,.139,.223),ink,(.79+.15*crest)*(1.-.74*smoothstep(.08,1.55,height)));
       ink+=vec3(.036,.046,.063)*sin(w*.64);
     `:''}
     ${moving==='hull'?'':'ink=vec3(.019,.036,.07)+ink*vec3(.69,.65,.73);'}
     gl_FragColor=vec4(ink,1.);
   }`
 });
 const mesh=new T.Mesh(g,mat);
 parent.add(mesh);return mesh;
}

// Soft light on the mist and broken columns of light caught on ripples.
export function lamps(parent,uniforms,sites){
 const geo=new T.PlaneGeometry(2,2);
 const m=new T.ShaderMaterial({uniforms,transparent:true,forceSinglePass:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
   vertexShader:`
     varying vec3 wp,eye,shade;
     varying vec2 st;
     uniform float clock,level;
     void main(){
       ${localEye}
       vec3 p=instanceMatrix[3].xyz;
       float r=instanceMatrix[0].x;
       st=position.xy;
       shade=instanceColor;
       if(instanceMatrix[1].y<0.){
         wp=vec3(p.x+position.x*r*.51,level+.002,p.z+position.y*r*4.7);
         st.y+=4.;
       }else wp=p+vec3(st*r,0.);
       gl_Position=projectionMatrix*modelViewMatrix*vec4(wp,1.);
     }`,fragmentShader:`
       ${clip} varying vec2 st; varying vec3 shade;
       uniform float clock;
       void main(){
         edge();
         float f;
         if(st.y>2.){
           vec2 u=st-vec2(0.,4.);
           float shimmer=sin(wp.z*123.+1.72*clock+2.*sin(wp.x*23.+clock+wp.z*12.));
           f=exp(-3.1*abs(u.x+.13*shimmer)-2.3*abs(u.y))*(.28+.67*smoothstep(-.5,1.,shimmer));
         }else{
           float d=length(st);
           f=max(0.,1.-d);f=f*f/(1.+6.*d*d);
         }
         gl_FragColor=vec4(shade,f);
       }`});
 const o=new T.InstancedMesh(geo,m,2*sites.length+3);
 o.renderOrder=3;parent.add(o);
 const pose=new T.Matrix4(),c=new T.Color();
 o.count=0;
 const add=(x,y,z,r,rgb,water=false)=>{
   const i=o.count++;
   pose.makeScale(r,water?-1:1,1).setPosition(x,y,z);
   o.setMatrixAt(i,pose);o.setColorAt(i,c.setRGB(...rgb));
 };
 for(const [x,y,z,r,intensity=1,reflect=true] of sites) {
   const strength=intensity*.69;
   add(x,y,z,r,[strength,.448*strength,.14*strength]);
   if(reflect)add(x,y,z+.11,r*.76,[.78*strength,.344*strength,.133*strength],true);
 }
 const first=o.count;
 return (x,y,z,rgb,power,led,fade)=>{
   o.count=first;
   if(fade>0)add(led.x,led.y,led.z+.044,.19,[.87*fade,.38*fade,.105*fade]);
   if(power>0){
     const rgb2=[rgb.r*power,rgb.g*power,rgb.b*power];
     add(x,y,z+.031,.235,rgb2);
     add(x,y,z,.164,rgb2,true);
   }
   for(const attr of [o.instanceMatrix,o.instanceColor]){
     attr.clearUpdateRanges();
     attr.addUpdateRange(first*attr.itemSize,(o.count-first)*attr.itemSize);
     attr.needsUpdate=true;
   }
 };
}

import {CanvasTexture,LinearFilter,RepeatWrapping,ShaderMaterial,Mesh,DoubleSide,PlaneGeometry} from 'three';
export const rng = seed=>()=>((seed=seed*16807%2147483647)/2147483647);
const {PI,sin,cos,exp,floor}=Math;

// Far ridges and clouds share the same sky in the air and in the water.
// Paint angular coordinates once. All the near banks are solid geometry.
function evening(){
 const c=document.createElement('canvas'),W=4096,H=1024;
 c.width=W/2;c.height=H/2;
 const g=c.getContext('2d'), rand=rng(4578);
 g.scale(.5,.5);
 const wash=(y0,y1,colors)=>{
   const grad=g.createLinearGradient(0,y0,0,y1);
   colors.forEach(([n,col])=>grad.addColorStop(n,col));
   return grad;
 };
 const horizon=H*.92;
 g.fillStyle=wash(0,horizon,[[0,'#10122d'],[.38,'#24244c'],[.64,'#454772'],[.79,'#907398'],[.885,'#e6989b'],[.96,'#ffbd92'],[1,'#ffd4a6']]);
 g.fillRect(0,0,W,H);
 function halo(x,y,r,colors,squash=1){
   g.save();g.translate(x,y);g.scale(1,squash);
   const a=g.createRadialGradient(0,0,0,0,0,r);
   colors.forEach(([u,v])=>a.addColorStop(u,v));
   g.fillStyle=a;g.fillRect(-r,-r,2*r,2*r);g.restore();
 }
 halo(2190,902,790,[[0,'#ffebbc'],[.28,'#ffd09c77'],[1,'#ff9b7a00']],.34);
 for(let i=0;i<1550;i++){
   const x=rand()*W,y=rand()*806;
   const r=.24+rand()**6*1.32;
   g.globalAlpha=(.22+.63*rand())*(1-(y/854)**6);
   g.fillStyle=i%3?'#fff9d4':'#d4e7ff';g.beginPath();g.arc(x,y,r,0,PI*2);g.fill();
 }
 g.globalAlpha=1;
 // Ragged banks of sunset cloud with a last warm rim below.
 for(let i=0;i<53;i++){
   const x=rand()*W,y=525+rand()*332,r=35+rand()*216;
   if(Math.abs(x-2200)<145&&y<806)continue;
   const path=new Path2D();
   const h=(.17+rand()*.24)*r;
   for(let j=0;j<=105;j++){
     const t=j/105,q=(t-.5)*2;
     const edge=sin(PI*t)**.68*(.42+.15*sin(16*t+i)+.034*sin(79*t)+.13*cos(24*t)+.06*rand());
     path.lineTo(x+r*q,y-h*edge+q*3);
   }
   path.lineTo(x+r*.44,y+3);path.lineTo(x-r*.21,y+5);path.closePath();
   g.fillStyle=wash(y-h,y+5,[[0,'#4e437e9c'],[.75,'#84598380'],[.94,'#cf819580'],[1,'#ffdab685']]);
   g.fill(path);
 }
 const mx=2214,my=812;
 halo(mx,my,168,[[0,'#fffcebd9'],[.24,'#ffe6b456'],[.52,'#ffbb9333'],[1,'#ffa76a00']]);
 g.save();g.translate(mx,my);g.rotate(.68);g.beginPath();g.arc(0,0,29,0,2*PI);
 g.fillStyle='#ffeec338';g.fill();g.clip();
 g.beginPath();g.arc(0,0,30,0,2*PI);g.arc(-10,-8,29,0,2*PI);
 g.fillStyle='#fff5cf';g.fill('evenodd');g.restore();
 // Five hand-tinted planes of hills with a notch in the middle for the boats.
 const heights=[109,94,68,50,26];
 for(let l=0;l<5;l++) {
   const heightsAt=[];
   const ink=['#bf8293','#976e8d','#74678c','#515880','#344c71'][l];
   const amp=heights[l];
   for(let x=0;x<=W;x++){
     const j=x+1451*l,notch=.23+.91*(1-exp(-((x-2116)**2)/91000));
     const f=.71+.32*sin(j*.011)+.13*cos(j*.027)+.061*sin(j*.063)+.026*cos(.171*j)+rand()*.024;
     const y=horizon-(amp*f*notch+5-l);
     heightsAt.push(y);
   }
   g.beginPath();g.moveTo(0,H);heightsAt.forEach((y,x)=>g.lineTo(x,y));g.lineTo(W,H);g.fillStyle=ink;g.fill();
   if(l>=2){
     g.fillStyle=ink;
     for(let x=1;x<W;x+=1+floor(rand()*3)){
       const y=heightsAt[x],k=(2+rand()**3*11)*(l-1)*.46;
       g.beginPath();g.moveTo(x-k*.3,y+2);g.lineTo(x,y-k);g.lineTo(x+k*.3,y+2);g.fill();
     }
   }
   g.fillStyle=wash(horizon-amp*.43,horizon+2,[[0,'#fad5cd00'],[1,l===4?'#edafb763':'#ffc3bda3']]);
   g.fillRect(0,horizon-amp*.43,W,amp*.5+2);
 }
 for(let i=0;i<25;i++){
   const x=1810+rand()*523;
   if(Math.abs(x-2116)<36)continue;
   const y=horizon-rand()*7-1;
   halo(x,y,6,[[0,'#fff3b6'],[.22,'#ffb66ad5'],[1,'#ff8a5100']]);
 }
 const map=new CanvasTexture(c);map.wrapS=RepeatWrapping;map.magFilter=LinearFilter;
 return map;
}

export const clip=`
 uniform vec2 size;
 varying vec3 eye,wp;
 void edge(){
   vec2 uv=mix(eye.xy,wp.xy,eye.z/max(.001,eye.z-wp.z))*2./size;
   float q=uv.x*uv.x;
   if(eye.z<=.01||abs(uv.x)>.987||uv.y<-.977||uv.y>.972-.055*q*q)discard;
   vec2 corner=max(abs(uv)-vec2(.87,.82),vec2(0.));
   if(dot(corner,corner*vec2(59.,31.))>1.)discard;
 }`;
export const localEye='eye=(inverse(modelViewMatrix)*vec4(0.,0.,0.,1.)).xyz;';
export function sky(parent,uniforms){
 const map=evening();
 const mat=new ShaderMaterial({uniforms:{...uniforms,evening:{value:map}},depthWrite:false,side:DoubleSide,
 vertexShader:`
 varying vec3 eye,wp;
 void main(){
   ${localEye}
   wp=position;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(wp,1.);
   gl_Position.z=gl_Position.w*.999998;
 }`,fragmentShader:`
 ${clip}
 uniform sampler2D evening;
 uniform float level,clock;
 uniform vec3 ferry,drink;
 uniform vec3 cup,pollen;
 uniform vec2 waterScale;
 uniform float spread,impact;
 float noise(vec2 p){vec3 a=fract(vec3(p.xyx)*vec3(.109,.103,.097));
   a+=dot(a,a.yzx+21.33);return fract((a.x+a.y)*a.z);}
 void main(){
   edge();
   vec3 ray=normalize(wp-eye);
   float az=atan(ray.x,-ray.z);
   float alt=asin(abs(ray.y));
   vec2 uv=vec2(.5+az/6.283185,.08+alt*.637);
   vec3 c;
   if(ray.y>=0.||eye.y<=level){
     c=texture2D(evening,uv).rgb;
   }else{
     vec2 p=eye.xz+ray.xz*(level-eye.y)/ray.y;
     float d=max(0.,-p.y);
     float wave=44.*p.y+clock*1.18+sin(9.2*p.x+3.*p.y+.7*clock)+1.6*sin(7.*p.y-1.5*clock);
     float fine=sin(2.2*wave+sin(8.*p.x-1.4*clock))+sin(.34*wave-clock);
     float att=1.-smoothstep(6.,45.,d);
     float ripple=sin(wave)*.67+.32*fine;
     uv+=vec2(.002*ripple,.0075*ripple+.003*sin(wave*2.1))*att;
     vec3 reflected=texture2D(evening,uv).rgb;
     float deep=smoothstep(.01,.34,alt);
     vec3 lake=mix(vec3(.067,.178,.232),vec3(.009,.063,.078),deep);
     float opening=1.-smoothstep(.05,.67,abs(az-.11));
     c=mix(lake,reflected,(.42+.21*opening)*(1.-.79*deep));
     c+=vec3(.027,.031,.056)*ripple*att;
     float light=exp(-abs(az-.218+.045*ripple)*13.)*smoothstep(.43,1.3,ripple);
     c+=vec3(.51,.31,.14)*light*(1.-deep*.78)*att;
     float edgeLight=1.-smoothstep(.0,.026,alt);
     c=mix(c,vec3(.56,.51,.65),.6*edgeLight);
     // The same eye ray that shades the water meets the lily in wall
     // metres. Retain parallax on a lean, even on very wide openings.
     vec2 lakePoint=(p*waterScale-cup.xz)/spread;
     float radius=length(lakePoint);
     if(radius<1.65){
       float band=lakePoint.x+.011*ripple-lakePoint.y*(eye.x*waterScale.x-cup.x)/max(.22,eye.z*waterScale.y-cup.z);
       float colour=exp(-abs(band)*9.-abs(lakePoint.y)*3.3)*(.57+.32*ripple);
       c*=.59+.41*smoothstep(.10,.34,radius);
       c+=pollen*(.16*colour);
       if(impact>0. && impact<2.64){
         float front=radius-.68*impact+.008*ripple;
         vec2 ring=1.-smoothstep(vec2(.002),vec2(.024,.014),abs(front+vec2(.0,.116)));
         float fade=smoothstep(.068,.18,radius)*(1.-smoothstep(.26,1.31,radius));
         c+=pollen*fade*(.33*ring.x+.14*ring.y)*(.82+.21*ripple);
       }
     }
     vec2 delta=p-ferry.xz;
     float lane=abs(delta.x-delta.y*(eye.x-ferry.x)/max(1.,eye.z-ferry.z)+ripple*.034);
     c+=drink*exp(-14.*lane-2.9*abs(delta.y))*smoothstep(-.23,1.05,ripple);
   }
   float speckle=noise(floor(vec2(az,alt)*1660.));
   // Keep the sunset and its reflection below the value of the glass.
   // Leave a warm break to the right of the rack, under the crescent.
   float glow=smoothstep(.05,.33,az)*(1.-smoothstep(.34,.7,az));
   vec3 dusk=mix(vec3(.025,.053,.096),vec3(.073,.054,.117),smoothstep(0.,.15,ray.y));
   c=dusk+c*vec3(.54,.53,.65)+c*glow*.18;
   gl_FragColor=vec4(c+(speckle-.5)*.015,1.);
 }`});
 // Shade only the aperture. The vertex shader puts its depth at infinity,
 // behind the solid banks and rack, without depending on the XR far plane.
 const {x,y}=uniforms.size.value;
 const sky=new Mesh(new PlaneGeometry(x,y),mat);
 sky.renderOrder=5;parent.add(sky);
 return map;
}

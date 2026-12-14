import * as T from 'three';
import {kit,mesh,group} from './art.js';
import {lotusRoute} from './lotus-route.js';

const {sin,cos,PI}=Math, tau=2*PI;
const water=-.046;
const pane={stencilWrite:true,stencilRef:128,stencilFunc:T.EqualStencilFunc};
const output=`
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
`;

// Use the very same ray at the waterline on the fish and on the background.
// No screen copy, transparent pond surface or second camera.
const pond=`
uniform sampler2D garden;
uniform float clock;
varying vec3 point,eye;
// Keep the angular scale constant across the pane. Roll the painting into
// open blue before its top row and join the water in a band of shore haze.
vec3 shore(vec3 d){
 float az=atan(d.x,-d.z);
 float u=1.-abs(1.-mod(.5+.367*az,2.));
 float v=.128+2.13*d.y;
 vec3 c=texture2D(garden,vec2(u,min(v,.996))).rgb;
 c=mix(c,vec3(.053,.394,.76),smoothstep(.72,.99,v));
 return mix(c,vec3(.27,.585,.48),.41*(1.-smoothstep(0.,.062,d.y)));
}
vec3 pool(vec3 d,vec3 pigment,float fish){
 float depth=max(-d.y,.015);
 float span=(eye.y - (${water}))/depth;
 vec2 q=eye.xz+d.xz*span;
 float t=clock*.45;
 // Footprint along the surface grows rapidly towards the horizon. Remove
 // fine light before it aliases, then lose even the broad patches of shade.
 float footprint=span/max(depth,.01);
 float fine=1.-smoothstep(12.,48.,footprint);
 float nearWater=1.-smoothstep(36.,160.,footprint);
 float wave=sin(q.y*33.+sin(q.x*11.+t)*1.34+t)+.36*sin(58.*q.y+q.x*17.-t);
 wave*=fine;
 float swell=sin(q.y*9.+q.x*3.+t)*nearWater;
 vec3 reflected=shore(vec3(d.x+.009*wave,abs(d.y+.006*wave+.009*swell),d.z));
 float sun=.5+nearWater*(.25*sin(q.x*2.+q.y*1.7+.27*t)+.24*cos(q.y*3.-.39*t));
 vec3 bed=mix(vec3(.004,.062,.074),vec3(.039,.39,.228),sun);
 float lace=sin(q.x*14.+sin(q.y*12.-t)+t)+sin(q.y*11.+sin(q.x*9.+t));
 bed+=vec3(.058,.116,.052)*pow(max(0.,1.-abs(lace)),4.)*sun*fine;
 vec3 c=mix(bed,pigment,fish);
 float slope=smoothstep(.0,.245,-d.y);
 c=mix(c,reflected*mix(vec3(1.),vec3(.52,.84,.77),slope),1.-.84*slope);
 return c+vec3(.31,.39,.23)*smoothstep(.88,1.37,wave)*sun*sun;
}
`;

function horizon(land,uniforms){
 const dome=mesh(land,new T.BoxGeometry(38,38,38),new T.ShaderMaterial({
   uniforms,side:T.BackSide,depthWrite:false,
   vertexShader:`
     varying vec3 point,eye;
     void main(){
       point=position;
       eye=(inverse(modelViewMatrix)*vec4(0.,0.,0.,1.)).xyz;
       gl_Position=projectionMatrix*modelViewMatrix*vec4(point,1.);
       gl_Position.z=gl_Position.w;
     }`,
   fragmentShader:pond+`
     void main(){
       vec3 d=normalize(point-eye);
       vec3 c=d.y<0. && eye.y>${water}?pool(d,vec3(0.),0.):shore(d);
       gl_FragColor=vec4(c,1.);
       ${output}
     }`
 }));
 dome.renderOrder=8;
}

// A shared indexed grid for curved petals, veined leaves and the fish skin.
function surface(coloured=true){
 const xyz=[],rgb=[],index=[];
 function patch(cols,rows,sample){
   const base=xyz.length/3;
   for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
     const [x,y,z,c]=sample(i/cols,j/rows,i,j);
     xyz.push(x,y,z);if(coloured)rgb.push(c.r,c.g,c.b);
     if(i&&j){
       const n=base+j*(cols+1)+i;
       index.push(n-cols-2,n-1,n,n-cols-2,n,n-cols-1);
     }
   }
 }
 function finish(){
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
   if(coloured)g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
   g.setIndex(index);
   return g;
 }
 return {patch,finish};
}
const tint=(a,b,f)=>new T.Color(a).lerp(new T.Color(b),f);

function koi(land,uniforms){
 const skin=surface(false);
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
 const fish=new T.InstancedMesh(skin.finish(),new T.ShaderMaterial({
   uniforms,side:T.DoubleSide,
   vertexShader:`
    uniform float clock;
    varying vec3 eye,point,local;
    varying float kind;
    void main(){
      local=position;kind=float(gl_InstanceID);
      vec3 p=position;
      float flex=.5-p.z;
      p.x+=.12*flex*flex*sin(2.1*clock+5.*kind-6.*flex);
      p.y+=.008*sin(2.4*clock+kind+5.*p.z);
      point=(instanceMatrix*vec4(p,1.)).xyz;
      eye=(inverse(modelViewMatrix)*vec4(0.,0.,0.,1.)).xyz;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(point,1.);
    }`,
   fragmentShader:pond+`
     varying vec3 local;
     varying float kind;
     void main(){
       // Soft blocks of colour glimpsed through jade water. The flank
       // and thin fins dissolve into the pond before the back does.
       vec3 pearl=vec3(.67,.76,.53),saffron=vec3(.96,.316,.065);
       float crown=1.-smoothstep(.035,.124,length(local.xz-vec2(0.,.31)));
       vec3 paint=kind<.5?mix(pearl,saffron,crown):saffron;
       float back=smoothstep(-.061,.079,local.y);
       float veil=1.-smoothstep(.08,.79,${water}-point.y);
       vec3 ray=normalize(point-eye);
       float opacity=(.054+.24*back)*veil;
       gl_FragColor=vec4(pool(ray,paint,opacity),1.);
       ${output}
     }`
 }),3);
 fish.name='Koi';fish.frustumCulled=false;land.add(fish);
 const pose=new T.Object3D(),p=new T.Vector3(),next=new T.Vector3();
 // The white fish sweeps in under the wharf as the train leaves. Move on
 // broad arcs, since a fish this long cannot turn with a locomotive.
 const shoal=[
   [0,-2.26,1.85,.64,2.64,.15,.51],
   [1.66,-4.33,1.49,.99,2.14,-.118,.64],
   [-1.96,-3.6,1.13,1.42,1.83,.128,.57]
 ];
 function swim(out,i,t,s){
   const [x,z,w,h,,rate,depth]=shoal[i],a=t*rate+i*2.6+1.21;
   out.set(x+w*cos(a),water-depth+.065*sin(2*a),z+h*sin(a));
   if(i===0&&s>0&&s<10){
     const follow=T.MathUtils.smoothstep(s,0,2.6)*(1-T.MathUtils.smoothstep(s,6,10));
     const turn=(s-2.65)*.337;
     const dive=T.MathUtils.smoothstep(s,4.7,7);
     out.x+=(-1.95*sin(turn)-out.x)*follow;
     out.z+=(-3.86+2.02*cos(turn)-out.z)*follow;
     out.y+=(water-.424-.41*dive-out.y)*follow;
   }
 }
 return (t,s,speed)=>{
   for(let i=0;i<shoal.length;i++){
     swim(p,i,t,s);swim(next,i,t+.028,s+.028*speed);
     pose.position.copy(p);pose.rotation.y=Math.atan2(next.x-p.x,next.z-p.z);
     pose.scale.setScalar(shoal[i][4]);pose.updateMatrix();fish.setMatrixAt(i,pose.matrix);
   }
   fish.instanceMatrix.needsUpdate=true;
   return fish;
 };
}

// A tiny inhabited place amongst the giant flowers. Everything here is static.
function landing(k){
 const {box,cyl}=k;
 const oak=0x804438,gold=0xffba51,stone=0x78867b;
 for(const x of [-.17,.28])for(const z of [-2.39,-2.63]){
   cyl(oak,x,.08,z,.017,.28,.016,0,7);
   cyl(gold,x,.18,z,.018,.01,.018,0,7);
 }
 for(let j=0;j<16;j++)box(j%2?0xd08753:0xbf7447,.05,.214,-2.33-.023*j,.54,.027,.022);
 for(let j=0;j<6;j++)box(0xae5a38,.365+j*.047,.197-.034*j,-2.51,.05,.035,.162);
 // Stone lantern with moss cap and luminous paper.
 const x=.252,z=-2.456;
 for(const [h,r,t,b,c] of [[.24,.059,.049,.026,stone],[.309,.022,.017,.119,stone],
   [.367,.041,.056,.02,stone],[.41,.037,.037,.07,0xffdf80],[.457,.082,.05,.026,stone],
   [.488,.062,.013,.038,0x789e3f],[.516,.013,.019,.024,stone],[.536,.018,.002,.02,stone]]){
   cyl(c,x,h,z,r,b,t,0,8);
 }
 for(const a of [-1,1])for(const b of [-1,1])box(0x354e50,x+a*.027,.41,z+b*.027,.009,.071,.009);
 // Vermilion parasol and bamboo ribs.
 const u=-.089,v=-2.51;
 cyl(oak,u,.398,v,.006,.37);
 for(let j=0;j<16;j++){
   const a=j*tau/16;
   const panel=new T.CylinderGeometry(.014,.191,.076,2,1,true,a,tau/16);
   k.add(panel,j%2?0xff4433:0xe32a29,u,.533,v);
   k.box(0xff9954,u+.099*sin(a),.536,v+.099*cos(a),.003,.003,.193,0,.403,a);
   cyl(gold,u+.189*sin(a),.492,v+.189*cos(a),.003,.013,.002,0,5);
 }
 cyl(oak,u,.578,v,.015,.021,.007);
 box(oak,u,.258,v+.066,.173,.017,.065);
 for(const side of [-1,1])box(oak,u+side*.068,.241,v+.066,.014,.034,.048);
 cyl(0xfcedcd,u+.051,.28,v+.058,.012,.026,.016);
 cyl(0x497955,u+.051,.294,v+.058,.012,.001);
}

function garden(land,uniforms){
 const k=kit(land),leaves=surface(),petals=surface();
 landing(k);
 const pads=[
   [-.78,-.81,.256],[.74,-1.03,.22],[.97,-.73,.17],[-1.14,-1.06,.21],
   [-.57,-1.78,.216],[.712,-1.729,.252],[1.19,-1.45,.31],
   [-.68,-2.62,.353],[.793,-2.59,.31],[1.33,-2.4,.223],[-.32,-3.025,.235],
   [.08,-2.946,.168],[-1.91,-3.46,.43],[1.71,-3.35,.38],
   [-.705,-3.4,.162],[.901,-3.355,.391],[-1.87,-4.61,.52],[2.94,-4.95,.25]
 ];
 for(let j=0;j<23;j++){
   pads.push([2.01*sin(j*2.4),-5.85-1.71*cos(j*1.73),.136+.19*sin(j*7)**2]);
 }
 // Keep the floating foliage clear of the viaduct feet and low banks.
 for(let s=0;s<lotusRoute.length;s+=.052){
   const p=lotusRoute.at(s);
   for(const pad of pads)pad[2]=Math.min(pad[2],Math.hypot(p.x-pad[0],p.z-pad[1])-.099);
 }
 const shade=new T.InstancedMesh(new T.CircleGeometry(1,24).rotateX(-PI/2),
   new T.ShaderMaterial({
     transparent:true,depthWrite:false,
     vertexShader:`varying vec2 coord;
       void main(){
         coord=position.xz;
         gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
       }`,
     fragmentShader:`varying vec2 coord;
       void main(){
         gl_FragColor=vec4(.003,.061,.064,.73*(1.-smoothstep(.62,1.,length(coord))));
         ${output}
       }`
   }),pads.length);
 land.add(shade);
 const pose=new T.Object3D();
 pads.forEach(([x,z,r],n)=>{
   if(r<.054){shade.setMatrixAt(n,new T.Matrix4().makeScale(0,0,0));return}
   const large=n<18,angle=n*2.409;
   const dark=[0x097766,0x308539,0x146645][n%3],rim=[0xc9e954,0x91d847,0x8fd46b][n%3];
   leaves.patch(large?40:20,large?5:2,(u,t,i)=>{
     const a=u*5.98+angle,rad=r*t*(.965+.029*sin(5*a)+.027*cos(9*a));
     const h=.007+.002*sin(n)+r*(t*t*(.046+.042*sin(3*a)+.033*cos(a))+.046*t**8);
     const c=tint(dark,rim,.09+.46*t**3+.067*cos(a)+.21*(i%4===0));
     return [x+rad*sin(a),water+h,z+rad*cos(a)*.89,c];
   });
   pose.position.set(x+.008,water,z+.008);
   pose.scale.set(r*1.24,1,r*1.11);pose.updateMatrix();
   shade.setMatrixAt(n,pose.matrix);
   if(large){
     for(let j=0;j<3;j++){
       const s=r*(j?.014:.033),dx=.23*r*cos(j*2),dz=.23*r*sin(j*2);
       k.add(new T.SphereGeometry(s,6,4),0xbdfcf2,x+dx,water+.009+s*.6,z+dz);
     }
   }
 });
 // Closed buds and three staggered whorls. Petal shoulders curl towards the light.
 const blooms=[
   [-.55,-2.55,.655,.292,.16,1],[.861,-1.76,.51,.199,-.11,.83],
   [-.853,-.813,.365,.127,.088,.13],[1.166,-2.61,.735,.158,-.148,.16],
   [-2.075,-3.4,.583,.27,-.161,.86],[.962,-3.336,.343,.148,.08,.71],
   [-1.53,-5.33,.714,.253,.1,.78],[2.2,-4.89,.638,.28,.08,.91],
   [-.351,-6.5,.449,.179,-.091,.16]
 ];
 blooms.forEach(([x,z,h,r,bend,open],n)=>{
   const stem=new T.QuadraticBezierCurve3(new T.Vector3(x-bend,water-.01,z),
     new T.Vector3(x+bend*.95,h*.46,z-.12),new T.Vector3(x,h,z));
   k.add(new T.TubeGeometry(stem,9,.009+r*.021,6),0x8eaf37,0,0,0);
   const count=n<2?22:open>.5?14:8;
   for(let j=0;j<count;j++){
     const a=j*2.4+n,layer=j/count,spread=(1-.59*layer)*open;
     petals.patch(4,n<2?7:4,(u,t)=>{
       const edge=u*2-1,w=r*.32*edge*sin(PI*t)**.68*(1-.35*layer);
       const reach=r*(.053+spread*t+.18*sin(PI*t)*(1-spread)-.05*edge*edge*sin(PI*t));
       const rise=r*((1.18-.91*spread)*t+.145*t**4+.11*edge*edge*sin(PI*t));
       const pigment=tint(0xffefc3,0xfff7f2,Math.min(1,t*3));
       pigment.lerp(new T.Color(n%3===1?0xff8d87:0xed4081),.19+.8*t**2+.08*edge*edge);
       pigment.multiplyScalar(.73+.25*cos(a)+.19*t+.13*layer);
       return [x+reach*sin(a)+w*cos(a),h+rise-.265*reach*cos(a),z+reach*cos(a)-w*sin(a),pigment];
     });
   }
   if(open>.5){
     k.cyl(0xffba21,x,h+.16*r,z,.102*r,.29*r,.15*r);
     for(let j=0;j<12;j++)k.cyl(0xffdc4b,x+.168*r*sin(j*2.4),h+.18*r,z+.168*r*cos(j*2.4),.008*r,.227*r,.031*r,0,5);
   }
 });
 const tea=k.finish(true);
 tea.material.side=T.DoubleSide;
 tea.name='Tea landing and stems';
 const padsMesh=mesh(land,leaves.finish(),new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
 padsMesh.name='Lily pads';
 const flowers=mesh(land,petals.finish(),new T.ShaderMaterial({
   uniforms,vertexColors:true,side:T.DoubleSide,
   vertexShader:`
     uniform float clock,opening;
     varying vec3 pigment;
     void main(){
       vec3 p=position;
       vec3 base=vec3(-.55,.655,-2.55);
       vec3 q=p-base;
       if(length(q)<.43){
         p.xz=base.xz+q.xz*mix(.58,1.,opening);
         p.y+=length(q.xz)*.51*(1.-opening);
       }
       p.x+=.007*sin(1.65*clock+p.z)*smoothstep(0.,.17,p.y-.65);
       pigment=color;
       gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
     }`,
   fragmentShader:`
     varying vec3 pigment;
     void main(){
       gl_FragColor=vec4(pigment,1.);
       ${output}
     }`
 }));
 flowers.name='Lotus flowers';
}

function ripples(land){
 const rings=new T.InstancedMesh(new T.RingGeometry(.977,1,44).rotateX(-PI/2),
   new T.MeshBasicMaterial({transparent:true,depthWrite:false,opacity:.23,blending:T.AdditiveBlending}),6);
 rings.frustumCulled=false;land.add(rings);
 const pose=new T.Object3D(),colour=new T.Color();
 const centres=Array.from({length:3},()=>new T.Vector3());
 const ages=[0,1.2,2.4];
 return (dt,fish)=>{
   for(let i=0;i<3;i++){
     ages[i]+=dt;
     if(!centres[i].y||ages[i]>3.8){
       if(centres[i].y)ages[i]=0;
       fish.getMatrixAt(i,pose.matrix);
       centres[i].setFromMatrixPosition(pose.matrix);
       centres[i].y=water+.003;
     }
     pose.position.copy(centres[i]);
     for(let j=0;j<2;j++){
       const u=T.MathUtils.clamp((ages[i]-j*.39)/2.97,0,1);
       pose.scale.setScalar(.034+.258*u);pose.updateMatrix();
       rings.setMatrixAt(i*2+j,pose.matrix);
       rings.setColorAt(i*2+j,colour.setRGB(.52,.91,.78).multiplyScalar(sin(u*PI)*(1-u)));
     }
   }
   rings.instanceMatrix.needsUpdate=rings.instanceColor.needsUpdate=true;
 };
}

// The two lacquer ribs follow the rail's curve in plan. No piles or stays
// enter the lower train's envelope beneath the crown.
function moonBridge(land,clock){
 const k=kit(land),red=0xb62922,coral=0xfb5330,oak=0x623636;
 function beam(a,b,width,height,colour){
   const v=b.clone().sub(a),p=a.clone().lerp(b,.5);
   k.box(colour,p.x,p.y,p.z,width,height,v.length()+.002,0,-Math.asin(v.y/v.length()),Math.atan2(v.x,v.z));
 }
 // The reflection needs only silhouettes, not all the faces of every timber.
 const silhouettes=surface();
 function strip(a,b,w,h,colour){
   const ink=new T.Color(colour);
   silhouettes.patch(1,1,(u,v)=>[
     T.MathUtils.lerp(a.x,b.x,u)+w*(v-.5),
     T.MathUtils.lerp(a.y,b.y,u)+h*(v-.5),
     T.MathUtils.lerp(a.z,b.z,u),ink
   ]);
 }
 const span=1.67;
 for(const side of [-1,1]){
   let last;
   const steps=lotusRoute.bays;
   for(let j=0;j<=steps;j++){
     const s=lotusRoute.length*j/steps;
     const p=lotusRoute.at(s),v=lotusRoute.at(Math.min(lotusRoute.length,s+.014))
       .sub(lotusRoute.at(Math.max(0,s-.014))).normalize();
     const d=(s-lotusRoute.bridge)/span;
     const arch=Math.abs(d)<=1;
     function at(offset,y){
       return new T.Vector3(p.x+side*v.z*offset,y,p.z-side*v.x*offset);
     }
     const deck=at(.048,p.y-.032),rib=at(.066,.454-.496*d*d);
     const cap=at(.103,p.y+.079);
     if(last){
       beam(last.deck,deck,.021,.019,arch?red:oak);
       if(side===1)strip(last.deck,deck,0,.038,oak);
       if(arch&&last.arch){
         if(side===1)strip(last.rib,rib,0,.066,red);
         beam(last.rib,rib,.033,.066,red);
         beam(last.cap,cap,.016,.016,coral);
       }
     }
     if(arch){
       if(Math.abs(d)>1-lotusRoute.length/steps/span){
         const base=at(.066,water-.008);
         k.cyl(0x566260,base.x,water+.016,base.z,.054,.068,.044,0,8);
         beam(base,rib,.034,.033,red);
       }
       beam(at(.066,p.y-.034),rib,.019,.021,red);
       beam(at(.048,p.y-.034),at(.11,p.y-.034),.025,.018,red);
       k.cyl(red,cap.x,cap.y-.058,cap.z,.009,.122,.008,0,6);
       if(j%3===0)k.cyl(0xffc65a,cap.x,cap.y+.015,cap.z,.014,.022,.008,0,6);
     }else if(j%3===1&&s>.13&&s<lotusRoute.length-.13){
       const h=deck.y-water+.016;
       k.cyl(oak,deck.x,deck.y-h/2,deck.z,.014,h,.012,0,6);
       strip(deck,at(.048,water),.025,0,oak);
     }
     last={deck,rib,cap,arch};
   }
 }
 const body=k.finish(true);
 body.name='Moon bridge';
 // A rippled, fading stain below the deck gives the span weight on the pond.
 const reflection=mesh(land,silhouettes.finish(),new T.ShaderMaterial({
   side:T.DoubleSide,forceSinglePass:true,
   uniforms:{clock},transparent:true,depthWrite:false,vertexColors:true,
   vertexShader:`
     varying vec3 tint;
     varying float height;
     uniform float clock;
     void main(){
       vec3 p=position;
       height=p.y - (${water});
       p.x+=.016*sin(69.*height+clock*1.4+p.z*7.)*smoothstep(.0,.27,height);
       tint=color;
       gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
     }`,
   fragmentShader:`
     varying vec3 tint;
     varying float height;
     uniform float clock;
     void main(){
       if(height<0.)discard;
       float ripple=.37+.11*sin(height*126.+clock);
       gl_FragColor=vec4(tint*.34+vec3(.0,.044,.052),ripple*(1.-smoothstep(.03,.73,height)));
       ${output}
     }`
 }),0,water*2,0);
 reflection.scale.y=-1;
}

export function lotusHollow(root,painting){
 const land=group(root);
 land.name='Lotus Hollow';
 const clock={value:0},opening={value:1},uniforms={garden:{value:painting},clock,opening};
 horizon(land,uniforms);
 moonBridge(land,clock);
 garden(land,uniforms);
 const swim=koi(land,uniforms),rings=ripples(land),dart=dragonflies(land,clock);
 land.traverse(o=>{if(o.material)Object.assign(o.material,pane)});
 let previous=0;
 return {land,animate(dt,s,second,glow){
   const t=clock.value+=dt;
   const speed=dt?T.MathUtils.clamp((s-previous)/dt,0,1.6):0;
   previous=s;
   opening.value=T.MathUtils.damp(opening.value,second?T.MathUtils.smoothstep(s,.25,2.74):1,2,dt);
   dart(t);
   rings(dt,swim(t,s,speed));
   glow(.252,.412,-2.418,.063);
   for(let i=0;i<18;i++){
     const a=i*2.4+t*.205;
     glow(.82*cos(a),.26+.223*sin(i*7+t*.61),-2.17+.69*sin(a),.006+.004*sin(i+t*2));
   }
 }};
}

// Two pairs of wings hinge at the thorax. Pause in the air between darts.
function dragonflies(land,clock){
 const insect=surface();
 for(const side of [-1,1]){
   for(const z of [0,.019]){
     insect.patch(5,1,(u,v)=>{
       const width=.012*sin(PI*u)**.62;
       return [side*(.005+.089*u),.004,z-.019*u+width*(v-.5),tint(0x62bad1,0xfffcd7,u)];
     });
   }
 }
 insect.patch(6,8,(u,v)=>{
   const r=v>.6?.006:.003;
   return [r*cos(u*tau),r*sin(u*tau),.105*v-.074,new T.Color(v>.61?0x064966:0x16dfed)];
 });
 const flies=new T.InstancedMesh(insect.finish(),new T.ShaderMaterial({
   side:T.DoubleSide,vertexColors:true,uniforms:{clock},
   vertexShader:`
    uniform float clock;
    varying vec3 pigment;
    void main(){
      vec3 p=position;
      pigment=color;
      p.y+=max(0.,abs(p.x)-.006)*.52*sin(clock*52.+float(gl_InstanceID)*2.);
      gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.);
    }`,
   fragmentShader:`
    varying vec3 pigment;
    void main(){
      gl_FragColor=vec4(pigment,1.);
      ${output}
    }`
 }),3);
 flies.frustumCulled=false;land.add(flies);
 const pose=new T.Object3D();
 return t=>{
   for(let i=0;i<3;i++){
     const a=t*.66+i*2.1,u=a+.87*sin(a*2);
     pose.position.set(.86*sin(u),.374+.078*cos(1.63*u)+.014*sin(a*6),-1.67+.54*cos(u));
     pose.rotation.y=u+PI/2;pose.scale.setScalar(.68+.12*i);pose.updateMatrix();
     flies.setMatrixAt(i,pose.matrix);
   }
   flies.instanceMatrix.needsUpdate=true;
 };
}

import * as T from 'three';
import {kit} from './art.js';
import {horizon} from './tide-route.js';
import {radius} from './valley-route.js';

// The sky and its reflection share one painting. The projected water below
// is evaluated directly at the window, including the submerged sleepers.
export function tide(root,w,h,y,painting){
 const night={value:0},clock={value:0},inv={value:new T.Matrix4()};
 const train={value:new T.Vector3()};
 const common={night,clock,inv,train,H:{value:horizon},gaugeX:{value:radius}};
 const backdrop=new T.ShaderMaterial({
   uniforms:{...common,pan:{value:painting},extent:{value:new T.Vector2(w,h)}},
   depthWrite:false,side:T.DoubleSide,
   vertexShader:`
   varying vec3 q;
   void main(){
     q=position;
     gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
   fragmentShader:`
   uniform float clock,night,H,gaugeX;
   uniform mat4 inv;
   uniform vec2 extent;
   uniform vec3 train;
   uniform sampler2D pan;
   varying vec3 q;
   float hash(vec2 p){
     vec3 a=fract(p.xyx*vec3(.1031,.103,.0973));
     a+=dot(a,a.yzx+33.33);
     return fract((a.x+a.y)*a.z);
   }
   float stripe(float x,float width,float aa){
     return 1.-smoothstep(width-aa,width+aa,abs(x));
   }
   void main(){
     vec3 eye=(inv*vec4(cameraPosition,1.)).xyz;
     if(eye.z<=0.)discard;
     vec2 van=eye.xy*H/(eye.z+H);
     van.y=clamp(van.y,extent.y*.26,extent.y*.545);
     float skyY=(q.y-van.y)/extent.y;
     vec2 uv=vec2(.5+(q.x-.43*van.x)/extent.x*.79,abs(skyY)*1.59);
     float wave=0.;
     if(skyY<0.){
       vec2 p=q.xy/extent;
       wave=sin(460.*p.y+7.*sin(17.*p.x+clock*.54)+clock*1.6)
           +.6*sin(229.*p.y+31.*p.x-clock*1.4)+.34*sin(990.*p.y-55.*p.x+clock);
       uv.y+=wave*min(.012,-skyY*.17);
       uv.x+=.0035*wave;
     }
     vec3 paint=texture2D(pan,clamp(uv,.001,.999)).rgb;
     float luma=dot(paint,vec3(.24,.65,.11));
     vec3 twilight=mix(vec3(.96,.24,.087),vec3(.19,.114,.38),smoothstep(.0,.59,uv.y));
     vec3 day=mix(paint,twilight*(.44+.75*luma),4.*night*(1.-night));
     vec3 blue=vec3(.003,.008,.046)+vec3(.046,.087,.175)*luma;
     blue+=vec3(.032,.07,.108)*exp(-uv.y*8.);
     vec3 sky=mix(day,blue,smoothstep(.38,1.,night));
     if(skyY>=0.){
       vec2 grid=uv*vec2(124.,61.);
       float seed=hash(floor(grid));
       sky+=night*step(.968,seed)*smoothstep(.12,.55,uv.y)*
        (1.-smoothstep(.015,.114,length(fract(grid)-.5)))*(.59+.24*sin(clock+seed*105.));
     }else{
       // Recover the unfurled track coordinates along each eye's ray.
       float t=clamp(1.-q.y/max(.001,van.y),.001,1.);
       float across=van.x+(q.x-van.x)/t;
       float x=abs(across);
       float z=(1.-t)*H*eye.z/(eye.z+t*H);
       float dx=x-gaugeX;
       float fade=smoothstep(.014,.17,t)*smoothstep(-.003,.0,q.y);
       float edge=1.-smoothstep(.06,.15,abs(dx+.004*wave));
       float grain=hash(floor(vec2(x,z)*210.));
       float shallow=fade*edge*(.74+.15*wave+.2*grain);
       vec3 deep=mix(vec3(.006,.214,.31),vec3(.018,.53,.52),shallow);
       vec3 water=mix(deep*mix(vec3(1.),vec3(.11,.16,.28),night),sky,
                      .78-.49*smoothstep(.0,.45,-skyY)+.036*wave);
       float aa=clamp(fwidth(dx)*.64,.0003,.008);
       float spacing=.042;
       float tie=stripe(mod(z+.5*spacing,spacing)-.5*spacing,.009,clamp(fwidth(z),.0001,.009))*stripe(dx,.074,aa);
       vec3 wood=mix(vec3(.085,.174,.16),vec3(.021,.047,.078),night);
       water=mix(water,wood,tie*fade*.67);
       float rail=abs(dx)-.04;
       water=mix(water,vec3(.024,.073,.083),stripe(rail,.005,aa)*fade);
       water+=vec3(.69,.81,.83)*stripe(rail+.001,.002,aa)*fade*(.79-.54*night+.07*wave);
       water+=vec3(.54,.78,.83)*smoothstep(1.62,1.94,wave)*(.45-.39*night);
       // Contact shade on the shallow bed and a broken headlamp reflection.
       float along=z+train.z;
       float shade=(1.-smoothstep(.035,.106,abs(across-train.x)))*
         (1.-smoothstep(.16,.25,abs(along+sign(train.x)*.093)));
       water*=1.-shade*.53*fade;
       float streak=abs(across-train.x+.008*wave)*26.+abs(along+.24)*9.;
       water+=vec3(1.,.58,.16)*exp(-streak)*night*fade*step(train.x,0.)*(.8+.25*wave);
       // Reflected posts and lanterns, broken up by the ripples.
       for(int i=0;i<6;i++){
         float d=.24+float(i)*.51;
         float k=1.-d/H;
         float s=eye.z/(eye.z+d);
         float b=van.y*(1.-s*k);
         float u=abs(q.x-eye.x*(1.-s)+wave*.006*k)/(s*k);
         float v=(b-q.y)/(s*k);
         float mask=smoothstep(0.,.024,v)*(1.-smoothstep(.19,.4,v));
         water*=1.-.46*stripe(u-.555,.009,.008)*mask;
         float glint=exp(-32.*abs(u-.488)-8.*abs(v-.155))*mask;
         water+=vec3(1.,.43,.092)*glint*night*(.86+.34*wave);
       }
       sky=mix(sky,water,smoothstep(.0,.035,-skyY));
     }
     gl_FragColor=vec4(sky,1.);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
   }`
 });
 backdrop.map=painting;
 const window=new T.Mesh(new T.PlaneGeometry(w,h).translate(0,-y,0),backdrop);
 window.name='Glasswater';window.renderOrder=-65;root.add(window);
 const posts=kit(root),lights=kit(root),points=[];
 for(const sign of [-1,1])for(let i=0;i<6;i++){
   const z=-.24-.51*i,x=.555*sign,l=.488*sign;
   posts.box(0x4c3432,x,.113,z,.014,.226,.015);
   posts.box(0x805033,.52*sign,.218,z,.11,.011,.016);
   posts.box(0x624332,.534*sign,.195,z,.008,.064,.008,sign*.79);
   posts.box(0x432931,l,.199,z,.003,.038,.003);
   for(const b of [.014,.206,.228])posts.cyl(0xbe8a48,x,b,z,.011,.009,.011,0,8);
   posts.cyl(0x225354,l,.18,z,.026,.018,.009,0,8);
   posts.cyl(0x653726,l,.132,z,.019,.007,.019,0,8);
   lights.cyl(0xaca898,l,.154,z,.016,.039,.016,0,8);
   points.push([l,.154,z]);
 }
 const timber=posts.finish(),glass=lights.finish();
 timber.name='Tide posts';glass.name='Lantern glass';
 return {timber,glass,night,update(dt,dark,glow,position){
   train.value.copy(position);
   clock.value+=dt;night.value=dark;inv.value.copy(root.matrixWorld).invert();
   timber.material.color.setScalar(1-.79*dark);
   glass.material.emissive.setRGB(5.2*dark,1.56*dark,.28*dark);
   if(dark>0)for(const [x,b,z] of points)glow(x,b,z,.102*dark);
 }};
}

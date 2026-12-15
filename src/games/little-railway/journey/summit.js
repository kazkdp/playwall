import {fox} from './neighbours.js';
import * as T from 'three';
import {group,kit,mesh} from './art.js';
import {polarNight,whale} from './polar-night.js';
import {summitRoute} from './hills-route.js';

const {sin,cos,PI,exp}=Math;
const frost=0xa4c9ed,slate=0x354374,wood=0x532635,brass=0xffac4b,teal=0x196279;

// The snowfield rolls into a ring of peaks. Bake the moonlight, crag
// shadows and distant haze once. Window light follows the blinds.
function valley(land,grain,clock,beam,eclipse){
 const g=new T.PlaneGeometry(32,19,116,76).rotateX(-PI/2).translate(0,0,-9.5);
 const p=g.attributes.position;
 const colors=new Float32Array(3*p.count);
 const hill=(x,z)=>-.264+.066*sin(3*x+z)+.048*cos(5*z-2*x)
   +.332*exp(-1.13*(x*x+(z+2.84)**2))+.57*exp(-1.7*((x-2)**2+(z+5)**2))
   +.43*exp(-1.4*((x+1.7)**2+(z+3.25)**2));
 for(let i=0;i<p.count;i++){
   const x=p.getX(i),z=p.getZ(i),r=Math.hypot(x,z);
   const a=Math.atan2(x,-z);
   const ridge=1-Math.abs(sin(a*8+.36*sin(13*a)));
   const h=1.03+ridge*1.06+.46*sin(a*23)+.26*sin(a*53)+.19*cos(i*17);
   const y=hill(x,z)+Math.max(0,h-.8*Math.abs(r-12-.79*sin(a*15)));
   p.setY(i,y);
 }
 g.computeVertexNormals();
 const snow=new T.Color(0xabc7eb),c=new T.Color(),mist=new T.Color(0x4f719f);
 for(let i=0;i<p.count;i++){
   const x=p.getX(i),z=p.getZ(i),r=Math.hypot(x,z),n=g.attributes.normal;
   const dot=.76*n.getY(i)-.57*n.getX(i)+.32*n.getZ(i);
   c.setHex(r<7?0x465c9b:0x354776).lerp(snow,T.MathUtils.smoothstep(dot,.76,1)*.84);
   c.multiplyScalar(.29+.53*Math.max(0,dot));
   c.lerp(mist,.74*T.MathUtils.smoothstep(r,7,15)*(1-T.MathUtils.smoothstep(p.getY(i),0,2.2)));
   c.toArray(colors,3*i);
 }
 g.setAttribute('color',new T.BufferAttribute(colors,3));
 g.deleteAttribute('normal');g.deleteAttribute('uv');
 const mat=new T.MeshBasicMaterial({vertexColors:true});
 mat.onBeforeCompile=shader=>{
   shader.uniforms.frostGrain={value:grain};
   shader.uniforms.snowTime=clock;
   shader.uniforms.snowLamp={value:beam};
   shader.uniforms.blinds=eclipse;
   shader.vertexShader='uniform vec3 snowLamp; uniform float snowTime,blinds; varying vec3 frostLight; varying vec2 iceUV;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
     vec3 transformed=position;
     iceUV=position.xz*.28+position.y*.19;
     // Green and violet washes advance in step with the curtain overhead.
     float arc=1.64*position.x+.52*position.z+.17*snowTime;
     float band=smoothstep(.12,1.,sin(arc+1.16*sin(arc*1.54-.32*snowTime)));
     frostLight=mix(vec3(.022,.004,.043),vec3(.002,.064,.054),band);
     frostLight*=smoothstep(1.4,4.5,-position.z);
     // Two pools beneath the platform lamps remain when the
     // observing room goes dark. Its longer fan of light recedes.
     vec2 pool=vec2(abs(position.x)-.38,position.z+2.24);
     float porch=1.-smoothstep(.0,.24,dot(pool,pool));
     vec2 room=(position.xz-vec2(-.11,-2.38))*vec2(1.43,1.);
     float home=1.-smoothstep(.0,1.06,dot(room,room));
     frostLight+=vec3(.53,.184,.029)*(.56*porch+home*(1.-.94*blinds));
     vec3 lamp=position-snowLamp;
     frostLight+=vec3(.53,.19,.027)*(1.-smoothstep(.05,.85,dot(lamp,lamp)));

   `);
   shader.fragmentShader='uniform sampler2D frostGrain; varying vec3 frostLight; varying vec2 iceUV;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
     vec3 mark=texture2D(frostGrain,iceUV).rgb;
     outgoingLight=(outgoingLight+frostLight)*(.71+.45*mark.r+.14*mark.b);
     #include <opaque_fragment>
   `);
 };
 mesh(land,g,mat).name='Glacier';
 // After the X rotation, row zero is at z=-19. Sample the same
 // triangles under the paws and under the shadows at the base of the trees.
 function surface(x,z){
   const u=(x+16)*116/32,v=(z+19)*76/19;
   const i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,n=j*117+i;
   if(a+b<=1)return (1-a-b)*p.getY(n)+a*p.getY(n+1)+b*p.getY(n+117);
   return (a+b-1)*p.getY(n+118)+(1-b)*p.getY(n+1)+(1-a)*p.getY(n+117);
 }
 return {hill,surface,shadow(x,z,h){
   const u=(x+16)*116/32,v=(z+19)*76/19;
   for(let a=Math.max(0,Math.ceil(v-4*h));a<=Math.min(76,v+4*h);a++){
    for(let b=Math.max(0,Math.ceil(u-116*h/32));b<=Math.min(116,u+116*h/32);b++){
     const i=a*117+b;
     const dx=(p.getX(i)-x)/h,dz=(p.getZ(i)-z)/h;
     const shade=1-.66*exp(-9*((dx-.15)**2+(dz-.045)**2));
     for(let j=0;j<3;j++)colors[3*i+j]*=shade;
    }
   }
 }};
}

function observatory(k){
 const {box,cyl,add}=k;
 const x=.16,z=-2.83;
 // Cedar waiting room with overhanging eaves and a copper revolving dome.
 box(slate,0,-.096,z,1.08,.51,.89);
 box(frost,0,.144,z,1.11,.041,.92);
 for(let i=0;i<18;i++)box(i%3?0x923f2b:0xbe5936,-.09,.173+i*.016,z,.75,.017,.46);
 for(const u of [-.38,-.216,-.052,.112]){
   box(wood,u,.306,-2.595,.131,.201,.036);
   box(0xffcc56,u,.31,-2.573,.105,.167,.014);
   box(0xfff2ae,u,.308,-2.564,.09,.134,.009);
   box(wood,u,.31,-2.555,.009,.17,.009);
   box(wood,u,.334,-2.555,.11,.009,.009);
   box(frost,u,.217,-2.545,.137,.018,.051);
 }
 for(const s of [-1,1]){
   box(teal,-.102,.507,z+s*.16,.94,.065,.414,0,s*.52);
   box(frost,-.102,.548,z+s*.165,.955,.049,.428,0,s*.52);
   for(let i=0;i<16;i++){
     const h=.014+.035*(.5+.5*cos(37*i));
     cyl(0xb9e9f8,-.54+.058*i,.419-h/2,z+s*.338,.001,h,.009,0,5);
   }
 }
 box(wood,-.364,.619,z,.086,.31,.092);
 box(frost,-.364,.778,z,.105,.026,.114);
 cyl(teal,x,.43,z,.247,.53,.247,0,24);
 for(const [y,r,h,c] of [[.49,.277,.036,brass],[.514,.28,.017,frost],[.699,.263,.033,wood],[.72,.277,.017,brass]]){
   cyl(c,x,y,z,r,h,r,0,24);
 }
 for(let i=0;i<16;i++){
   const a=i*PI/8;
   box(0xffb458,x+.246*sin(a),.601,z+.246*cos(a),.073,.126,.012,0,0,a);
   box(wood,x+.249*sin(a),.601,z+.249*cos(a),.008,.134,.013,0,0,a);
 }
 add(new T.SphereGeometry(.25,24,10,0,2*PI,0,PI/2),0x21869a,x,.728,z);
 for(let i=0;i<8;i++){
   add(new T.TorusGeometry(.251,.006,4,16,PI),0xc78b61,x,.728,z,0,0,i*PI/8);
 }
 for(let i=0;i<12;i++)box(0x95503b,0,.155,-2.296-i*.019,.84,.031,.018);
 for(const u of [-.38,.38]){
   cyl(wood,u,.28,-2.357,.013,.258);
   cyl(0xffec8a,u,.428,-2.357,.036,.073);
   cyl(teal,u,.485,-2.357,.056,.045,.009);
   cyl(frost,u,.5,-2.357,.049,.025,.006);
 }
}

function forest(k,{hill,shadow},rand){
 function pine(x,z,h){
   shadow(x,z,h);
   const y=hill(x,z)-.084;
   k.cyl(0x2d2139,x,y+.25*h,z,.035*h,.52*h,.024*h,0,6);
   for(let i=0;i<4;i++){
     const r=(.24-.047*i)*h,b=y+(.156+.179*i)*h;
     const u=x+.038*i*r*sin(x*20);
     // Offset scalloped skirts break the silhouette of each snow shelf.
     // The darker inner bough provides the underside. The snow
     // over it needs no separate base or buried top cap.
     const skirt=new T.CylinderGeometry(0,r,.32*h,12,2);
     const v=skirt.attributes.position;
     for(let j=0;j<v.count;j++){
       if(v.getY(j)>.15*h)continue;
       const a=Math.atan2(v.getX(j),v.getZ(j));
       const lobe=cos(6*a+i*.31),width=1+.19*lobe+.11*sin(a*3+x*15+i);
       const w=v.getY(j)<0?width:.72;
       v.setXYZ(j,v.getX(j)*w,v.getY(j)-.17*r*lobe,v.getZ(j)*w);
     }
     skirt.computeVertexNormals();
     k.add(skirt.clone(),i%2?0x123047:0x135067,u,b+.15*h,z,0,0,i*1.36);
     skirt.setIndex(Array.from(skirt.index.array.slice(0,skirt.groups[0].count)));
     k.add(skirt.scale(1.01,1.01,1.01),i%2?0x80b5dc:0x9bcef1,u,b+.197*h,z,0,0,i*1.36);
     if(h<.69)continue;
     for(let j=0;j<6;j++){
       const a=j*PI/3+i*1.36;
       k.add(new T.IcosahedronGeometry(1).scale(.51*r,.29*r,.5*r),0xaddafa,
         u+.75*r*sin(a),b+.074*h+.044*h*rand(),z+.75*r*cos(a));
     }
   }
 }
 for(const [x,z,h] of [[-.66,-.6,.54],[.72,-.52,.67],[.95,-1.17,.92],[-1.1,-.82,.81],
   [-.88,-2.87,.96],[-1.14,-2.99,.74],[.84,-2.89,.85],[1.13,-2.59,.65],
   [-1.67,-3.32,.83],[2.1,-4.74,1.09],[1.61,-5.01,.83],[-2.29,-5.47,1.12]]){
   pine(x,z,h);
   pine(x+.22,z+.093,h*.61);
 }
 for(let i=0;i<86;i++){
   const a=rand()*PI*1.21-1.9,r=7.64+1.79*rand(),h=.42+rand()*.83;
   const x=r*sin(a),z=-r*cos(a);
   if(z>-.25)continue;
   k.cyl(0x274377,x,h*.32-.23,z,.175*h,h,0,0,5);
   k.cyl(0x80b7e0,x,h*.55-.23,z,.125*h,h*.67,0,0,5);
 }
}

// The lamps kindle in order as the locomotive circles the peak.
function causeway(k,hill){
 const lamps=[];
 for(let s=.24;s<summitRoute.length-.22;s+=.52){
   const p=summitRoute.at(s);
   // Leave an open span where the outbound train passes underneath.
   if((s>2&&s<2.75)||Math.abs(s-18.2)<.44||summitRoute.seats.some(a=>Math.abs(s-a)<.18))continue;
   const y=p.y-.032;
   hill.shadow(p.x,p.z,.42);
   k.cyl(slate,p.x,(y-.53)/2,p.z,.044,y+.53,.022,0,7);
   k.cyl(brass,p.x,y-.04,p.z,.024,.067,.062,0,8);
   k.cyl(teal,p.x,y,p.z,.069,.019,.069,0,8);
   if(s>4&&s<26){
     k.add(new T.OctahedronGeometry(.028).scale(1,1.76,1),0xffc86e,p.x,y-.106,p.z+.023);
     lamps.push({p,s});
   }
 }
 return lamps;
}

export function starfall(root,puff,beam=new T.Vector3(),sharedGrain,sfx){
 const land=group(root),clock={value:0};
 land.name='Starfall Summit';land.visible=false;
 const eclipse={value:0};
 const grain=polarNight(land,clock,sharedGrain,eclipse),hill=valley(land,grain,clock,beam,eclipse);
 const k=kit(land,true);
 let seed=751;
 const rand=()=>((seed=seed*16807%2147483647)/2147483647);
 forest(k,hill,rand);
 observatory(k);
 const lamps=causeway(k,hill);
 const lodge=k.finish(true);
 lodge.name='Summit lodge and firs';
 // Draw the blinds from east to west as the telescope turns.
 lodge.material.customProgramCacheKey=()=>'summit-blinds';
 lodge.material.onBeforeCompile=shader=>{
   shader.uniforms.blinds=eclipse;
   shader.vertexShader='uniform float blinds;\n'+shader.vertexShader.replace('#include <color_vertex>',`
     #include <color_vertex>
     // Moonlit snow and blue air between the ridges. Preserve the two
     // platform lanterns and shade the dome separately from the pines.
     vec2 dome=position.xz-vec2(.16,-2.83);
     float distance2=dot(dome,dome);
     float ridge=smoothstep(2.9,8.4,-position.z);
     float snow=smoothstep(.08,.39,vColor.b);
     vColor.rgb*=mix(vec3(.77,.76,.94),vec3(.48,.59,.78),snow);
     vColor.rgb=mix(vColor.rgb,vec3(.054,.104,.226),.64*ridge);
     if(distance2<.072 && position.y>.524 && position.y<.68){
       vColor.rgb=mix(vColor.rgb*vec3(.81,.68,.57),vec3(.024,.045,.096),blinds);
     }
     if(position.z>-2.583 && position.z< -2.559 && position.y>.19 && position.y<.41){
       float pane=floor((position.x+.462)/.164);
       vColor.rgb=mix(vColor.rgb*vec3(1.4,1.13,.86),vec3(.024,.043,.097),smoothstep(.05,.36,blinds+.17*(pane-3.)));
     }`);
 };
 const swim=whale(land,clock,grain);
 const watch=fox(land,hill.surface);
 const scope=kit(land,true);
 // Brass telescope points along the path of the visitor.
 for(const [d,r,h,c] of [[.276,.069,.3,wood],[.36,.058,.239,brass],[.48,.078,.055,brass],[.51,.061,.013,0x173765],[.518,.042,.006,0x73ffef]]){
   scope.cyl(c,0,d,0,r,h,r,0,16);
 }
 const lens=scope.finish(true);
 lens.name='Tracking telescope';
 lens.position.set(.16,.836,-2.83);
 const up=new T.Vector3(0,1,0),aim=new T.Vector3(),rotation=new T.Quaternion();
 const park=new T.Vector3(.81,.71,-.5).normalize();
 lens.quaternion.setFromUnitVectors(up,park);
 const chimney=new T.Vector3(-.364,.804,-2.83);
 // Keep the drift seeds on the GPU. The only changing inputs are the
 // sky clock and one wind vector, independent of the number of flakes.
 const wind={value:new T.Vector2()};
 const flakes=new T.InstancedBufferGeometry().copy(new T.TetrahedronGeometry(.01));
 flakes.deleteAttribute('uv');flakes.deleteAttribute('normal');
 const seeds=[],drift=[];
 flakes.instanceCount=92;
 for(let i=0;i<flakes.instanceCount;i++){
   seeds.push(2.55*sin(i*137),i*.618%1,-.31-4.42*((i*.732)%1),.061+.018*sin(i*7));
   drift.push(cos(i),-sin(i),.86+.38*sin(i));
 }
 flakes.setAttribute('seed',new T.InstancedBufferAttribute(new Float32Array(seeds),4));
 flakes.setAttribute('drift',new T.InstancedBufferAttribute(new Float32Array(drift),3));
 const snow=mesh(land,flakes,new T.ShaderMaterial({
   uniforms:{clock,wind},
   vertexShader:`
     uniform float clock;
     uniform vec2 wind;
     attribute vec4 seed;
     attribute vec3 drift;
     void main(){
       float u=fract(seed.y+clock*seed.w);
       vec3 p=vec3(seed.x+dot(wind,drift.xy),2.21-2.54*u,seed.z);
       p+=position*drift.z*min(1.,min(8.*u,9.*(1.-u)));
       gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
     }`,
   fragmentShader:`
     void main(){
       gl_FragColor=vec4(.66,.95,1.,1.);
       #include <tonemapping_fragment>
       #include <colorspace_fragment>
     }`
 }));
 snow.frustumCulled=false;
 land.traverse(o=>{if(o.material)Object.assign(o.material,{stencilWrite:true,stencilRef:128,stencilFunc:T.EqualStencilFunc})});
 return {land,dispose(){if(!sharedGrain)grain.dispose()},animate(dt,s,glow,moment){
   const t=clock.value+=dt;
   const start=moment?.tide?moment.start+4:Infinity;
   const u=T.MathUtils.clamp((s-start)/11,0,1);
   const visitor=swim(u,t,moment?.altitude);
   const align=T.MathUtils.smoothstep(s-start,-2,0)*(1-T.MathUtils.smoothstep(u,.84,1));
   eclipse.value=align;
   if(u>.23&&!moment.called){
     moment.called=true;
     sfx?.tone({f:142,f2:95,a:.83,d:4.1,peak:.048});
     sfx?.tone({f:212,f2:143,a:1.1,d:4.9,peak:.019,at:.24});
   }
   // Emerge once, as the locomotive reaches the firs. On a whale
   // journey the fox stops beneath the visitor before turning back.
   const crossing=moment?.tide?u*14:s-(moment?.start??0);
   watch(crossing,visitor,moment?.visit&&moment.outing);
   aim.subVectors(visitor,lens.position).normalize();
   // The mount has a lower elevation stop. Slew back while the whale
   // passes out of sight, never snapping when it reappears in the east.
   aim.y=Math.max(.59,aim.y);
   aim.lerp(park,1-align);
   rotation.setFromUnitVectors(up,aim.normalize());
   lens.quaternion.rotateTowards(rotation,.56*dt);
   wind.value.set(.24*cos(t),.24*sin(t));
   if(Math.floor(2*t)>Math.floor(2*(t-dt)))puff(chimney,0,true);
   for(const x of [-.38,.38])glow(x,.429,-2.318,.108);
   for(let i=0;i<4;i++)glow(-.38+i*.164,.3,-2.51,.177*(1-T.MathUtils.smoothstep(align+.17*(i-3),.05,.36)));
   glow(.16,.59,-2.549,.196*(1-align));
   for(const lamp of lamps){
     const d=s-lamp.s;
     if(d>-.44&&d<3.2)glow(lamp.p.x,lamp.p.y-.134,lamp.p.z+.034,.152*(1-Math.abs(d-.1)/(d<.1?.54:3.1)));
   }
 }};
}

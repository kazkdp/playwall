import {breeze,leafSprays} from './breeze.js';
import * as T from 'three';
import {group,kit,mesh} from './art.js';
import {skyRoute as line,stationRise} from './valley-route.js';

// Everything here has a fixed rail-space transform. Only the stencil bounds
// the view. No per-eye bending, rescaling or steering of the rail geometry.
function atmosphere(parent,painting,billows,daySky){
 const evening={value:0},meteor={value:-1};
 const sky=new T.ShaderMaterial({
   side:T.BackSide,depthWrite:false,
   uniforms:{skyMap:{value:painting},dayMap:{value:daySky??painting},evening,meteor},
   vertexShader:`
     varying vec3 worldRay;
     void main(){
       worldRay=position;
       gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
       gl_Position.z=gl_Position.w;
     }`,
   fragmentShader:`
     varying vec3 worldRay;
     uniform sampler2D skyMap,dayMap;
     uniform float evening,meteor;
     void main(){
       vec3 d=normalize(worldRay);
       float yaw=atan(d.x,-d.z);
       float pitch=asin(clamp(d.y,-1.,1.));
       // Smooth shoulders continue into the zenith and the haze below.
       vec2 p=vec2(yaw*.78,pitch*1.3-.025);
       vec2 edge=max(abs(p)-vec2(.39,.38),0.);
       vec2 uv=.5+sign(p)*(min(abs(p),vec2(.39,.38))+
         vec2(.109,.119)*edge/(edge+vec2(.109,.119)));
       vec3 c=texture2D(skyMap,uv).rgb;
       float fade=smoothstep(.275,.38,abs(pitch));
       c=mix(c,pitch>0.?vec3(.039,.18,.35):vec3(.31,.254,.50),fade);
       c=mix(c,mix(vec3(.41,.33,.56),vec3(.96,.54,.43),exp(-abs(pitch)*5.)),smoothstep(.56,.95,abs(yaw)));
       float gold=smoothstep(.02,.48,evening);
       float night=smoothstep(.52,.99,evening);
       float cloud=dot(c,vec3(.27,.62,.11));
       vec3 day=texture2D(dayMap,vec2(uv.x,clamp(.19+pitch*1.86,.02,.98))).rgb;
       vec3 deck=mix(vec3(.15,.34,.61),vec3(1.,.94,.82),cloud);
       day=mix(deck,day,smoothstep(-.095,.045,pitch));
       day=mix(day,vec3(.09,.40,.79),smoothstep(.34,.54,abs(pitch))*step(0.,pitch));
       vec3 twilight=mix(vec3(.083,.18,.33),vec3(.006,.015,.076),smoothstep(-.1,.25,pitch));
       twilight+=vec3(.14,.17,.24)*cloud*cloud*(1.-smoothstep(-.07,.03,pitch));
       twilight+=vec3(.24,.115,.09)*exp(-abs(pitch+.012)*22.)*(1.-night);
       // Sparse fixed stars, softened to a pixel footprint in each eye.
       vec2 field=vec2(yaw,pitch)*52.;
       vec2 cell=floor(field);
       vec3 h=fract(vec3(cell.xyx)*vec3(.1031,.1030,.0973));
       h+=dot(h,h.yzx+33.33);
       vec2 seed=fract((h.xx+h.yz)*h.zy);
       float r=length(fract(field)-.14-.72*seed);
       float stars=(1.-smoothstep(.012,max(.067,fwidth(field.x)*1.45),r))*step(.89,seed.x);
       twilight+=stars*smoothstep(-.01,.12,pitch)*vec3(.32,.43,.62);
       // Thin moonlit cloud edges keep the far side of the sky from
       // going flat when the sun drops. A crescent, opposite the sun.
       twilight+=vec3(.037,.049,.072)*cloud*cloud*smoothstep(-.12,.05,pitch);
       vec2 moon=vec2(yaw-.267,pitch-.084);
       float edgeWidth=max(.001,fwidth(pitch));
       float rim=1.-smoothstep(.018-edgeWidth,.018+edgeWidth,length(moon));
       rim*=smoothstep(.018-edgeWidth,.018+edgeWidth,length(moon-vec2(.009,.005)));
       twilight+=vec3(1.,.89,.65)*(.95*rim+.105*exp(-length(moon)*32.));
       if(meteor>0.&&meteor<1.){
         vec2 v=vec2(yaw+.36-.31*meteor,pitch-.135+.094*meteor);
         float tail=clamp(dot(v,vec2(-.956,.29)),0.,.102);
         float dist=length(v+tail*vec2(.956,-.29));
         float streak=1.-smoothstep(0.,.0019+edgeWidth,dist);
         twilight+=vec3(.83,.92,1.)*(streak+.23*exp(-dist*186.))
           *pow(1.-tail/.102,2.)*sin(3.14159*meteor);
       }
       c=mix(mix(day,c,gold),twilight,night);
       // A pair of broad broken light shafts over the far cloud bank.
       float shaft=yaw+.264-.48*pitch;
       float ray=1.-smoothstep(.012,.091,abs(shaft));
       ray+=.52*(1.-smoothstep(.002,.027,abs(shaft-.101)));
       c+=vec3(.135,.071,.023)*ray*gold*(1.-night)*smoothstep(-.30,-.08,pitch)*(1.-smoothstep(.04,.15,pitch));
       gl_FragColor=vec4(c,1.);
       #include <tonemapping_fragment>
       #include <colorspace_fragment>
     }`
 });
 sky.map=painting;
 const dome=mesh(parent,new T.BoxGeometry(38,38,38),sky);
 dome.name='Apricot horizon';
 dome.renderOrder=8;
 // Banks are shallow curved ribbons in three distinct depth ranges.
 // One transparent draw, ordered back to front with clear space at the station.
 const geo=new T.PlaneGeometry(1,1,18,1),pos=geo.attributes.position;
 for(let i=0;i<pos.count;i++)pos.setZ(i,-.26*pos.getX(i)**2);
 const layers=[
   [-5.9,.48,-12,6.4,1.65,.14],[5.8,.54,-11,6.1,1.57,-.18],
   [-.18,-.16,-9.6,6.4,1.32,.08],[3.4,-.37,-6.5,4.2,1.15,-.23],
   [1.8,-.78,-6.4,5.1,1.21,-.2],[-2.1,-.83,-5.5,4.8,1.14,.12],
   [-1.42,-.7,-3.1,2.3,.78,.34],[1.74,-.69,-2.6,2.84,.79,-.27],
   [.07,-.96,-2.65,3.4,.88,.12],
   [-.86,-.82,-1.64,1.72,.49,.16],[.8,-.81,-1.77,2.09,.53,-.06]
 ];
 const banks=new T.InstancedMesh(geo,new T.MeshBasicMaterial({
   map:billows??null,transparent:true,depthWrite:false,opacity:.87
 }),layers.length);
 banks.name='Drifting cloud shelves';
 banks.frustumCulled=false;
 parent.add(banks);
 const pose=new T.Object3D();
 function animate(t,light,returnAge=0){
   meteor.value=(returnAge-22.2)/1.48;
   evening.value=light;
   const night=T.MathUtils.smoothstep(light,.52,.99);
   const warm=T.MathUtils.smoothstep(light,.02,.48);
   banks.material.color.setRGB((.81+.19*warm)*(1-.87*night),
     (1.14-.17*warm)*(1-.73*night),(1.54-.66*warm)*(1-.46*night));
   banks.material.opacity=.68+.19*warm-.22*night;
   for(const [i,[x,y,z,w,h,yaw]] of layers.entries()){
     pose.position.set(x+.07*Math.sin(t*.064+i*3),y+.012*Math.sin(t*.103+i),z);
     pose.scale.set(w,h,w);
     pose.rotation.y=yaw;
     pose.updateMatrix();
     banks.setMatrixAt(i,pose.matrix);
   }
   banks.instanceMatrix.needsUpdate=true;
 }
 animate(0,0);
 return animate;
}

const brass=0xffbc58,teal=0x21535a,wood=0x643534,ink=0x352639;
function beam(k,a,b,r,color,end=r){
 const u=new T.Vector3(...a),v=new T.Vector3(...b),vec=v.clone().sub(u);
 const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),vec.clone().normalize());
 const g=new T.CylinderGeometry(end,r,vec.length(),6).applyQuaternion(q);
 k.add(g,color,...u.lerp(v,.5).toArray());
}
function pendant(k,x,y,z,r){
 k.cyl(0xffda76,x,y,z,r,2.04*r,r*.87,0,8);
 k.cyl(teal,x,y+1.33*r,z,1.39*r,.73*r,.42*r,0,8);
 k.cyl(brass,x,y-r,z,1.12*r,.32*r,1.12*r,0,8);
 k.cyl(wood,x,y-1.62*r,z,.16*r,r,.19*r,0,5);
}

// A removable stand-in at the exact GLB anchor. Track, cart and crew
// remain game-owned when a baked station island is delivered.
const charms=[[-.353,.164,-.205],[-.26,.203,-.176],[-.133,.152,-.202],[-.052,.206,-.256]];
export function island(parent,windroot){
 const anchor=group(parent);
 anchor.name='LR_IslandAnchor';
 anchor.position.set(0,stationRise,line.at(line.berth).z);
 if(windroot){anchor.add(windroot);return windroot}
 const k=kit(anchor);
 let seed=821;
 const rand=()=>((seed=seed*16807%2147483647)/2147483647);
 const leafy=[0x1c3c4b,0x286256,0x729237,0xe8a53e,0xffce59];
 const rings=[
   [.02,-.48,0x312338],[.28,-.37,0x544053],[.69,-.24,0x6e4a4c],
   [.94,-.14,0xb57247],[1,-.069,0x4f6239],[.98,-.045,0x93a348],[.001,-.045,0x97a548]
 ];
 const vs=[],cs=[];
 let last;
 for(const [r,h,tint] of rings){
   const points=[];
   for(let i=0;i<40;i++){
     const a=i*Math.PI/20,rad=r*(.98+.027*Math.cos(5*a)+.024*Math.sin(a*11));
     points.push([-.028+.48*Math.cos(a)*rad,h+(h<-.08?.045*rand():0),-.051+.395*Math.sin(a)*rad]);
   }
   if(last)for(let i=0;i<40;i++){
     const j=(i+1)%40;
     const shade=.71+.28*rand()-.17*Math.cos(i*Math.PI/20);
     const c=new T.Color(tint).multiplyScalar(shade);
     for(const p of [last[i],points[i],points[j],last[i],points[j],last[j]]){
       vs.push(...p);cs.push(c.r,c.g,c.b);
     }
   }
   last=points;
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(vs,3));g.computeVertexNormals();
 k.add(g,0xffffff,0,0,0,0,0,0,cs);
 // A warm rim and trailing roots wrapping the shadowed underside.
 for(let i=0;i<36;i++){
   const a=i*Math.PI/18,x=Math.cos(a),z=Math.sin(a);
   beam(k,[-.028+x*.439,-.126,z*.361-.051],[x*.121,-.358,z*.09-.051],.017,wood,.004);
   const l=.05+rand()**2*.218;
   for(let j=0;j<6;j++){
     const leaf=new T.OctahedronGeometry(1).scale(.013,.023,.008);
     k.add(leaf,leafy[3-Math.floor(j*.49)],-.028+x*.47+.01*Math.cos(j*3),-.06-j*l/6,z*.387-.05,.52*Math.sin(j*3),0,-a);
   }
 }
 k.cyl(brass,-.028,-.395,-.051,.102,.015,.111,0,20);
 k.add(new T.OctahedronGeometry(1).scale(.046,.097,.046),0xffb443,-.028,-.476,-.051);
 // A wind-shaped crown on the far side, sheltering the little ticket office.
 const base=[-.178,-.043,-.256],fork=[-.21,.207,-.275];
 beam(k,base,fork,.064,wood,.042);
 for(let i=0;i<8;i++){
   const a=i*2.4;
   beam(k,base,[-.18+.147*Math.cos(a),-.037,-.26+.093*Math.sin(a)],.038,wood,.006);
   const b=[-.19+.171*Math.cos(a),.256+.059*rand(),-.29+.094*Math.sin(a)];
   const elbow=[(fork[0]+b[0])*.5,.226+rand()*.06,b[2]];
   beam(k,fork,elbow,.026,wood,.017);beam(k,elbow,b,.018,wood,.009);
   for(let j=0;j<7;j++){
     const s=.045+rand()*.035;
     const x=b[0]+.075*Math.cos(j*2.4),y=b[1]+j*.012,z=b[2]+.066*Math.sin(j*2.4);
     k.add(new T.SphereGeometry(1,8,5).scale(s*1.34,s*.79,s),
       leafy[Math.min(4,Math.floor(j*.57+rand()))],x,y,z,rand()*.35);
     // Dappled tips break up the silhouette, all in the same static mesh.
     for(let m=0;m<6;m++){
       const theta=m*2.4+j;
       k.add(new T.IcosahedronGeometry(.013+rand()*.013),
         leafy[Math.min(4,Math.floor(j*.52+rand()*1.6))],
         x+s*1.12*Math.sin(theta),y+s*(rand()-.26),z+s*Math.cos(theta));
     }
   }
 }
 for(const [x,y,z] of charms){
   beam(k,[x,y,z],[x,.304,z],.0016,wood);
   pendant(k,x,y,z,.014);
 }
 for(let i=0;i<56;i++){
   const x=rand()*.62-.36,z=-.14-rand()*.28;
   if(x>.061&&z>-.36)continue;
   k.add(new T.IcosahedronGeometry(.025+rand()*.016),leafy[1+i%3],x,-.023,z);
   if(i%2)k.add(new T.OctahedronGeometry(.008),i%3?0xffdb68:0xff927a,x,.014,z);
 }
 // Wrap rootlets into the underside and connect the island beacon to its socket.
 for(let j=0;j<6;j++){
   const t=j*1.047;
   beam(k,[-.028+.105*Math.sin(t),-.392,-.051+.105*Math.cos(t)],[-.028,-.478,-.051],.006,brass,.002);
 }
 const body=k.finish(true);
 body.name='Windroot • island study';
 return body;
}

function gates(k){
 for(const x of [-.36,.36]){
   for(const s of [-1,1]){
     const u=x+s*.118;
     k.box(ink,u,.067,-.032,.033,.235,.072);
     for(const [y,r,c] of [[-.044,.027,brass],[.003,.024,teal],[.119,.024,brass],[.164,.026,teal]]){
       k.cyl(c,u,y,-.032,r,.017,r,0,8);
     }
     k.box(teal,u,.075,.006,.023,.129,.013);
     for(const dx of [-.013,.013])k.box(brass,u+dx,.066,.011,.002,.162,.003);
     for(const v of [.015,.131])k.box(brass,u,v,.014,.01,.01,.003,Math.PI/4);
     for(const a of [.22,.51,.79,1.08]){
       k.add(new T.OctahedronGeometry(.007),brass,x+s*.119*Math.cos(a),.154+.119*Math.sin(a),-.003);
     }
     pendant(k,u,.069,.044,.015);
     beam(k,[u,.11,.016],[u,.11,.045],.004,brass);
     k.cyl(brass,u,.099,.044,.002,.023);
     beam(k,[u,-.028,-.03],[x,-.119,-.03],.008,teal);
   }
   for(const [r,z,tube,c] of [[.118,-.032,.017,teal],[.118,-.011,.006,brass],[.128,-.052,.004,brass]]){
     k.add(new T.TorusGeometry(r,tube,6,28,Math.PI),c,x,.154,z);
   }
   k.box(teal,x,-.034,-.034,.282,.019,.083);
   k.box(brass,x,-.031,.009,.282,.004,.003);
   k.add(new T.OctahedronGeometry(1).scale(.023,.036,.017),brass,x,.272,-.01);
   k.add(new T.OctahedronGeometry(1).scale(.011,.02,.012),0x32b6ab,x,.272,.002);
   pendant(k,x,-.13,-.031,.018);
 }
}

export function skyWorld(root,w,h,y,painting,billows,windroot,gateModel,skyHooks,daySky,light){
 const mask=mesh(root,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({
   colorWrite:false,depthWrite:false,depthTest:false,stencilWrite:true,
   stencilRef:128,stencilFunc:T.AlwaysStencilFunc,stencilZPass:T.ReplaceStencilOp
 }),0,-y,0);
 mask.renderOrder=-90;
 const land=group(root),animate=atmosphere(land,painting,billows,daySky);
 land.name='Windroot';
 const body=island(land,windroot),k=kit(land);
 const wind=breeze(land);
 const crown=body.getObjectByName('LR_Canopy');
 if(crown)leafSprays(crown);
 if(gateModel)land.add(gateModel);
 else gates(k);
 const lamps=[],ripples=[];
 for(let i=0;i<22;i++){
   const s=.3+i*(line.length-.6)/21;
   if(Math.abs(s-line.berth)<.56)continue;
   const p=line.at(s);
   if(s>line.berth)ripples.push({p:p.clone(),age:(s-line.berth)*.228});
   if(skyHooks){
     p.y-=.02;
     skyHooks.push({p,kind:'pendant',size:.83,i});
     continue;
   }
   k.cyl(ink,p.x,p.y-.048,p.z,.003,.062);
   pendant(k,p.x,p.y-.089,p.z,.013);
   lamps.push([p.x,p.y-.089,p.z]);
 }
 // Two signals mark the crest. The poles sit behind the running line.
 if(skyHooks){
   for(const [i,kind,offset] of [[0,'Banner',.030],[1,'PostLamp',.017]]){
     const p=line.at(line.ridge+.22+i*.76);
     k.box(wood,p.x,p.y-.028,p.z-.076,.031,.014,.13);
     p.x+=offset*.86;p.z-=.122;p.y-=.021;
     skyHooks.push({i,p,kind,size:.86});
   }
 }
 const zero=new T.Vector3();
 if(light){
   body.traverse(o=>{if(o.isMesh)light.baked(o,body.parent.position)});
   gateModel?.traverse(o=>{if(o.isMesh)light.baked(o,zero)});
 }
 k.finish(true).name=gateModel?'Signal shelves':'Lantern gates';
 land.traverse(o=>{if(o.material)Object.assign(o.material,{stencilWrite:true,stencilRef:128,stencilFunc:T.EqualStencilFunc})});
 if(gateModel)root.add(gateModel);
 let time=0,charge=0;
 return (dt,dusk,power,glow,engine,returnAge=0,unloaded=0)=>{
   time+=dt;
   charge=T.MathUtils.damp(charge,unloaded/6,4,dt);
   animate(time,dusk,returnAge);
   wind(time,engine,dusk,returnAge);
   if(light)light.charge.value=charge;
   for(const [x,y,z] of lamps)glow(x,y,z,.037+.012*power);
   for(const x of [-.36,.36])glow(x,-.13,-.03,.055);
   const z=body.parent.position.z;
   for(let j=0;j<charms.length;j++){
     const [x,y,d]=charms[j];
     const bloom=T.MathUtils.smoothstep(charge,(3-j)*.18,(3-j)*.18+.24);
     glow(x,y+stationRise,z+d,.028+.016*power+bloom*(.045+.005*Math.sin(time*3+j)));
   }
   const beacon=T.MathUtils.smoothstep(charge,.72,.99);
   glow(-.028,stationRise-.476,z-.051,.055+.04*power+beacon*(.083+.012*Math.sin(time*2)));
   // The last gem sends a single ripple along the hanging lamps.
   if(returnAge>0&&returnAge<7){
     for(const {age,p} of ripples){
       const strength=Math.max(0,1-Math.abs(returnAge-age)/.54);
       if(!strength)continue;
       glow(p.x,p.y-.069,p.z,.158*strength);
     }
   }
   for(let i=0;i<21;i++){
     const t=i*9.37+time*.48;
     glow(.45*Math.sin(i*21)+.035*Math.sin(t),stationRise+.125+.17*Math.cos(i*4)+.05*Math.cos(t),
       z+.25*Math.cos(i*7)+.026*Math.sin(t*.7),(.003+.009*(.5+.5*Math.sin(2*t)))*(.4+.75*dusk));
   }
 };
}

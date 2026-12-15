import {distant} from './daylight.js';
import {fieldHares,grazing} from './neighbours.js';
import {hillsRoute,millStop} from './hills-route.js';
import * as T from 'three';
import {group,kit,pane} from './art.js';
import {fields,highSummer,pigment} from './hillside.js';
import {bakery} from './mill.js';

const {sin,cos,PI}=Math;

// Six recessed brick arches and a sunlit limestone lip along the ridge.
function viaduct(k){
 const z=-6.98;
 for(let i=0;i<=6;i++){
   const x=-1.68+i*.56;
   k.box(0xc08863,x,-.108,z,.102,1.364,.19);
   k.box(0x9d5543,x,.356,z,.133,.036,.211);
   // Open spandrels leave space for the moving stones below the deck.
   k.box(0xb98054,x,.781,z,.074,.186,.144);
   k.box(0xf2bf86,x,.847,z,.112,.031,.18);
   if(i===6)break;
   const face=new T.Shape();
   face.moveTo(-.28,.68);face.lineTo(-.28,.355);
   face.absarc(0,.355,.229,PI,0,true);face.lineTo(.28,.355);face.lineTo(.28,.68);
   face.closePath();
   k.add(new T.ExtrudeGeometry(face,{depth:.159,bevelEnabled:false,curveSegments:7}),0xf8c489,x+.28,0,z-.08);
   for(let n=0;n<11;n++){
     const a=(n+.5)*PI/11;
     k.box(n%2?0xffdea0:0xf0b47e,x+.28+.252*cos(a),.355+.252*sin(a),z+.084,.054,.07,.014,a);
   }
 }
 k.box(0x974733,0,.642,z,3.49,.043,.192);
 k.box(0xffdea2,0,.675,z,3.52,.04,.219);
}

function countryside(land,ground,rand,uniforms){
 const k=kit(land,true);
 const stone=kit(land,true);
 viaduct(stone);
 distant(stone.finish(true)).name='Ochre viaduct';
 ground.shade(.84,-3.26,.61,.29);
 // Fence lines follow the slope. A gap leads to the orchard.
 function fence(x,z,dx,dz,count){
   let last;
   for(let i=0;i<count;i++){
     const a=x+i*dx,b=z+i*dz;
     const p=new T.Vector3(a,ground(a,b),b);
     k.box(0x874423,a,p.y+.033,b,.019,.139,.021,.065*sin(i));
     k.box(0xfdd689,a,p.y+.104,b,.021,.009,.023);
     if(last){
       const v=p.clone().sub(last),mid=p.clone().lerp(last,.5);
       for(const h of [.039,.081]){
         k.box(0xc98347,mid.x,mid.y+h,mid.z,.008,.017,v.length(),0,-Math.asin(v.y/v.length()),Math.atan2(v.x,v.z));
       }
     }
     last=p;
   }
 }
 fence(.572,-.34,.058,-.154,11);
 fence(-.568,-.25,-.13,-.075,10);
 fence(-1.46,-2.67,.153,-.072,6);
 fence(1.04,-2.24,.158,-.049,7);
 // Hay bales, cut ends and binding straps. Clusters leave clear views
 // of the railway as it sweeps in front of the lower field.
 for(const [x,z,r] of [[1.27,-1.64,.069],[1.405,-1.68,.056],[1.96,-2.11,.063],
   [-1.48,-2.99,.072],[-1.33,-3.04,.059]]){
   const y=ground(x,z)+r*.83;
   ground.shade(x+.37*r,z-.18*r,2*r,1.56*r);
   k.add(new T.CylinderGeometry(r,r,1.69*r,12).rotateX(PI/2),0xfab346,x,y,z,0,0,.42);
   for(const side of [-1,1]){
     k.add(new T.TorusGeometry(r,.0035,3,12),0xaa5a26,x+side*.18*r,y,z+side*.4*r,0,0,.42);
   }
   for(const f of [.39,.77]){
     k.add(new T.TorusGeometry(r*f,.002,3,12),0xe89c35,x+.351*r,y,z+.779*r,0,0,.42);
   }
 }
 // Irregular clumps of poppies in the foreground, fewer, broader marks
 // in the distance. All the flowers share the architecture's draw call.
 for(let n=0;n<31;n++){
   const cx=(rand()-.5)*3.95,cz=-.27-rand()*2.36;
   for(let j=0;j<7;j++){
     const x=cx+.24*(rand()-.5),z=cz+.2*(rand()-.5),y=ground(x,z);
     if(ground(x,z,true)<.153||Math.hypot(x,z+2.48)<.55)continue;
     const h=.03+.063*rand(),r=.009+rand()*.011;
     k.add(new T.OctahedronGeometry(1).scale(.004,h*.61,.004),0x617333,x,y+h*.43,z,-.14);
     k.add(new T.OctahedronGeometry(1).scale(r,.65*r,r),n%3?0xea562c:0xffefbc,x+.006,y+h,z);
   }
 }
 distant(k.finish(true)).name='Mill valley';
 const trees=kit(land,true);
 const palettes=[[0x853129,0xc34421,0xfa6821,0xffae37],[0xac5526,0xe57b1f,0xffab22,0xffe260],
   [0x354a3a,0x566627,0x8e9a2b,0xc4c93d]];
 for(const [x,z,r,p] of [[-.825,-2.984,.325,0],[-1.13,-2.86,.223,1],[-.454,-3.143,.22,2],
   [1.382,-2.86,.253,1],[1.67,-2.702,.207,0],[1.792,-2.97,.177,2],
   [-2.593,-3.72,.364,1],[-2.62,-4.19,.225,0],[2.43,-4.55,.334,0],[2.264,-4.86,.213,1]]){
   const y=ground(x,z);
   ground.shade(x+.43*r,z-.24*r,1.66*r,1.08*r);
   trees.cyl(0x673338,x,y+r*.63,z,r*.124,r*1.54,r*.061,-.13,7);
   for(let j=0;j<5;j++){
     const a=j*2.4;
     const cx=x+r*(.148+.45*cos(a)),cy=y+r*(1.29+.087*j),cz=z+r*.45*sin(a);
     trees.add(new T.CylinderGeometry(.036*r,.077*r,.9*r,5,1,true),0x683432,x+r*(.15+.215*cos(a)),cy-.432*r,z+.215*r*sin(a),-.72,0,-a);
     for(let f=0;f<6;f++){
       const s=r*(f===0?.54:.136+rand()*.159);
       const u=rand()*6.28,h=f===0?0:rand()*.59-.194;
       const bud=f&&s<.051?new T.OctahedronGeometry(1):new T.IcosahedronGeometry(1);
       trees.add(bud.scale(1.15*s,s,s),
         palettes[p][f===0?j%3:Math.min(3,Math.floor((h+.2)*5))],
         cx+(f?.445*r*cos(u):0),cy+r*h,cz+(f?.38*r*sin(u):0),.4*rand());
     }
   }
 }
 // Dark cypress clusters beyond the pasture.
 for(let i=0;i<42;i++){
   const x=3.7*sin(i*45),z=-7.8-rand()*.8,h=.23+rand()*.49;
   trees.add(new T.ConeGeometry(.19*h,1.3*h,5),i%2?0x516454:0x48504e,x,ground(x,z)+h*.37,z);
 }
 const canopy=trees.finish(true);
 canopy.name='Copper orchard';
 canopy.material.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,uniforms);
   shader.vertexShader='uniform float time,front,amber; varying vec3 worldLeaf;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
     vec3 transformed=position;
     worldLeaf=position;
     // A thin veil of amber light moves over the orchard tops.
     float sun=smoothstep(.14,.81,position.y-.18*position.x);
     vColor.rgb*=mix(vec3(.57,.61,.84),vec3(1.08,.96,.96),sun);
     vColor.rgb+=vec3(.18,.085,.018)*sun*sun*amber;
     float b=1.-smoothstep(0.,1.25,abs(position.x+.43*position.z-front));
     transformed.x+=smoothstep(.37,.79,position.y)*(.012*sin(time*1.68+position.z*6.)+.04*b);
   `);
   shader.fragmentShader='uniform sampler2D grain; varying vec3 worldLeaf;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
     vec2 uvLeaf=worldLeaf.xy+worldLeaf.z*vec2(.55,-.84);
     vec3 mottling=texture2D(grain,uvLeaf*vec2(1.1,1.7)).rgb;
     outgoingLight*=.73+.51*mottling.r+.12*mottling.b;
     outgoingLight+=vec3(.22,.102,.012)*smoothstep(.58,.78,mottling.g);
     outgoingLight=mix(outgoingLight,vec3(.36,.423,.407),.57*smoothstep(3.4,8.,-worldLeaf.z));
     #include <opaque_fragment>
   `);
 };
 canopy.material.customProgramCacheKey=()=>'honeywind-orchard';
}

// Lift leaves out of the west orchard as the gust passes through its crown.
function leafFall(land){
 const leaves=new T.InstancedMesh(new T.OctahedronGeometry(1).scale(.013,.003,.024),
   new T.MeshBasicMaterial(),36);
 leaves.frustumCulled=false;land.add(leaves);
 const tint=new T.Color(),pose=new T.Object3D();
 for(let i=0;i<leaves.count;i++)leaves.setColorAt(i,tint.setHex([0xffd155,0xee4622,0xec7f19][i%3]));
 return (time,front)=>{
   leaves.count=front< -2.17||front>4.6?10:36;
   for(let i=0;i<leaves.count;i++){
     const burst=i>=10;
     const u=burst?(front+2.49-.032*i)*.168:(time*.106+i*.379)%1;
     if(u<=0||u>=1){pose.scale.setScalar(0)}
     else{
       const a=i*6.93+time*3;
       pose.position.set(-1.05+3.14*u+.217*sin(a),.637-.41*u+.18*sin(i*3.4)+.13*cos(a),
         -2.94+1.96*u+.4*sin(i*13.17)+.227*cos(a));
       pose.scale.setScalar(Math.min(1,u*7,(1-u)*7));
       pose.rotation.set(a,a*1.33,u*6+i);
     }
     pose.updateMatrix();leaves.setMatrixAt(i,pose.matrix);
   }
   leaves.instanceMatrix.needsUpdate=true;
 };
}

export function honeywind(root,painting,puff){
 const land=group(root);
 land.name='Honeywind Hills';land.visible=false;
 let seed=147;
 const rand=()=>((seed=seed*16807%2147483647)/2147483647);
 const time={value:0},front={value:-8};
 const grain={value:pigment()};
 const uniforms={time,front,grain,amber:{value:0},sailAxis:{value:new T.Vector2(1,0)}};
 highSummer(land,painting,time,grain,uniforms.amber);
 const ground=fields(land,uniforms,rand);
 countryside(land,ground,rand,uniforms);
 const dash=fieldHares(land,ground);
 const meadow=grazing(land,ground),cycle=cyclist(land,ground);
 const sails=bakery(land),leaves=leafFall(land);
 const chimney=millStop.clone().add(new T.Vector3(-.146,.48,-.54));
 land.traverse(o=>{if(o.material)Object.assign(o.material,pane)});
 let speed=.26;
 return {land,ground,grain:grain.value,dispose(){grain.value.dispose()},animate(dt,s,glow,{kind,visit,outing,start,passage=0,discovery,side}){
   const light=T.MathUtils.smoothstep(s,0,hillsRoute.berth);
   const fade=T.MathUtils.smoothstep(s,hillsRoute.berth+1,hillsRoute.length);
   uniforms.amber.value=(kind==='kite'?.92:.75)*light*(1-fade);
   const t=time.value+=dt;
   front.value=(s-3.14)*1.72;
   const gust=1-T.MathUtils.smoothstep(Math.abs(front.value+.704),0,1.25);
   speed=T.MathUtils.damp(speed,.26+.067*sin(.61*t)+.88*gust,2,dt);
   sails.rotation.z-=speed*dt;
   uniforms.sailAxis.value.set(cos(sails.rotation.z),sin(sails.rotation.z));
   leaves(t,front.value);
   meadow(t,gust,visit,outing?s-start:0);
   dash(discovery?passage-start-5:0,side);
   cycle(visit&&!outing?passage-start-6:0);
   if(puff&&s<22&&Math.floor(2.7*t)>Math.floor(2.7*(t-dt)))puff(chimney,0,true);
   for(const side of [-1,1])glow(millStop.x+.014+side*.156,millStop.y+.11,millStop.z-.298,.082+.06*gust);
 }};
}

// A brief glimpse between the orchard and mill on a quiet crossing.
// Sample the same ground triangles as the fence at both tyre contacts.
export function cyclist(land,ground,from=-.86,length=1.55,z=-3.53){
 const k=kit(land,true),ink=0x373048,coat=0x256277;
 for(const x of [-.034,.034]){
   k.add(new T.TorusGeometry(.021,.0026,3,12),ink,x,.022,0);
   k.box(ink,x*.5,.035,0,.045,.004,.004,-Math.sign(x)*.66);
 }
 k.box(ink,.03,.045,0,.004,.048,.005,.18);
 k.box(ink,-.006,.039,0,.005,.043,.006,.25);
 k.box(0x915039,.04,.061,0,.023,.017,.022);
 k.box(0xaf412b,-.035,.056,0,.029,.018,.023);
 k.box(coat,-.004,.072,0,.023,.04,.028,-.27);
 k.box(coat,.016,.076,0,.034,.009,.027,-.48);
 k.add(new T.IcosahedronGeometry(.014,1),0x4b3740,.004,.102,0);
 k.cyl(0xe7a94f,.004,.111,0,.008,.012,.025,0,7);
 for(const side of [-1,1])k.box(ink,0,.042,side*.012,.011,.042,.008,.32);
 const bike=distant(k.finish(true)),pedal={value:0};
 Object.assign(bike.material,pane);
 bike.name=land.name==='Windroot'?'West bank cyclist':'Mill lane cyclist';bike.visible=false;
 bike.material.customProgramCacheKey=()=>'mill-lane';
 bike.material.onBeforeCompile=shader=>{
   shader.uniforms.pedal=pedal;
   shader.vertexShader='uniform float pedal;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     if(abs(position.x)<.015&&abs(position.z)>.006&&position.y<.062){
       float stride=sign(position.z)*(1.-smoothstep(.022,.061,position.y));
       transformed.xy+=stride*vec2(.009*cos(pedal),.008*sin(pedal));
     }`);
 };
 return age=>{
   bike.visible=age>0&&age<10;
   if(!bike.visible)return;
   const u=age*.1,x=from+length*u;
   const a=ground(x-.034,z),b=ground(x+.034,z);
   bike.position.set(x,(a+b)*.5,z);
   bike.rotation.z=Math.atan2(b-a,.068);
   pedal.value=(x-from)/.045;
   bike.scale.setScalar(Math.min(1,age,10-age));
 };
}

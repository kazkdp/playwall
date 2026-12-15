import {breeze,leafSprays} from './breeze.js';
import * as T from 'three';
import {group,kit,mesh,pane} from './art.js';
import {skyRoute as line,stationRise} from './valley-route.js';

// Everything here has a fixed rail-space transform. Only the stencil bounds
// the view. No per-eye bending, rescaling or steering of the rail geometry.
function atmosphere(parent,painting,billows,daySky){
 const breezeStrength={value:0},evening={value:0},meteor={value:-1},drift={value:0};
 const sky=new T.ShaderMaterial({
   side:T.BackSide,depthWrite:false,
   uniforms:{skyMap:{value:painting},dayMap:{value:daySky??painting},evening,meteor,drift,breezeStrength,banks:{value:billows}},
   vertexShader:`
     varying vec3 worldRay,eye;
     void main(){
       eye=(inverse(modelViewMatrix)*vec4(0.,0.,0.,1.)).xyz;
       worldRay=position-eye;
       gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
       gl_Position.z=gl_Position.w;
     }`,
   fragmentShader:`
     varying vec3 worldRay,eye;
     uniform sampler2D skyMap,dayMap,banks;
     uniform float evening,meteor,drift,breezeStrength;
     void main(){
       vec3 d=normalize(worldRay);
       float yaw=atan(d.x,-d.z);
       float pitch=asin(clamp(d.y,-1.,1.));
       // Smooth shoulders continue into the zenith and the haze below.
       float lower=min(pitch,0.);
       float latitude=max(pitch,0.)+lower/(1.-1.64*lower);
       vec2 p=vec2(yaw*.78,latitude*1.3-.025);
       vec2 edge=max(abs(p)-vec2(.39,.38),0.);
       vec2 uv=.5+sign(p)*(min(abs(p),vec2(.39,.38))+
         vec2(.109,.119)*edge/(edge+vec2(.109,.119)));
       vec3 c=texture2D(skyMap,uv).rgb;
       float fade=smoothstep(.275,.38,abs(latitude));
       c=mix(c,pitch>0.?vec3(.039,.18,.35):vec3(.31,.254,.50),fade);
       c=mix(c,mix(vec3(.41,.33,.56),vec3(.96,.54,.43),exp(-abs(pitch)*5.)),smoothstep(.56,.95,abs(yaw)));
       float gold=smoothstep(.02,.48,evening);
       float night=smoothstep(.52,.99,evening);
       float cloud=dot(c,vec3(.27,.62,.11));
       // Day and night are uniform across both eyes. Skip the unused
       // texture and star field outside their brief transitions.
       if(gold<1.){
         vec3 day=texture2D(dayMap,vec2(uv.x,clamp(.19+pitch*1.86,.02,.98))).rgb;
         vec3 deck=mix(vec3(.15,.34,.61),vec3(1.,.94,.82),cloud);
         day=mix(deck,day,smoothstep(-.095,.045,pitch));
         day=mix(day,vec3(.09,.40,.79),smoothstep(.34,.54,abs(pitch))*step(0.,pitch));
         c=mix(day,c,gold);
       }
       if(night>0.){
         vec3 twilight=mix(vec3(.059,.123,.254),vec3(.006,.012,.064),smoothstep(-.12,.21,pitch));
         // The last light sits below the tracks, with silver above the
         // banks on the opposite side of the valley.
         float afterglow=1.-smoothstep(.0,.145,abs(pitch+.025));
         twilight+=vec3(.105,.035,.024)*afterglow*(1.-smoothstep(.04,.58,abs(yaw+.26)));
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
         float silver=1.-smoothstep(.0,.38,abs(yaw-.267-.34*pitch));
         twilight+=vec3(.053,.07,.122)*cloud*cloud*(.4+silver)*smoothstep(-.23,.05,pitch);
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
         c=mix(c,twilight,night);
       }
       // A pair of broad broken light shafts over the far cloud bank.
       float shaft=yaw+.264-.48*pitch+drift*.72;
       float gild=smoothstep(.15,.55,cloud)*(1.-smoothstep(.55,.85,cloud));
       c+=vec3(.19,.066,.021)*gild*gold*(1.-night)*(1.-smoothstep(.01,.32,abs(shaft)));
       float ray=1.-smoothstep(.012,.091,abs(shaft));
       ray+=.52*(1.-smoothstep(.002,.027,abs(shaft-.101)));
       c+=vec3(.135,.071,.023)*ray*(gold+.73*breezeStrength)*(1.-night)*smoothstep(-.30,-.08,pitch)*(1.-smoothstep(.04,.15,pitch));
       // View a single distant vapour bank on a cylindrical shell. Each
       // eye sees its own intersection without a cutout edge or tiling.
       if(pitch<-.065){
         vec2 axis=normalize(d.xz);
         float b=dot(axis,eye.xz);
         float range=sqrt(max(0.,b*b+169.-dot(eye.xz,eye.xz)))-b;
         vec3 hit=eye+d*range/max(.001,length(d.xz));
         vec2 q=vec2(.5+.57*atan(hit.x,-hit.z)+drift,.89+hit.y*.107);
         vec4 bank=texture2D(banks,clamp(q,.001,.999));
         float feather=smoothstep(0.,.17,min(min(q.x,1.-q.x),min(q.y,1.-q.y)));
         vec3 tint=mix(vec3(.89,.98,1.13),vec3(1.,.77,.74),gold);
         c=mix(c,bank.rgb*tint*mix(vec3(1.),vec3(.094,.169,.34),night),
               .52*feather*bank.a*smoothstep(.065,.16,-pitch));
       }
       gl_FragColor=vec4(c,1.);
       #include <tonemapping_fragment>
       #include <colorspace_fragment>
     }`
 });
 const dome=mesh(parent,new T.BoxGeometry(38,38,38),sky);
 dome.name='Apricot horizon';
 dome.renderOrder=8;
 function animate(t,light,returnAge=0,gust=0){
   breezeStrength.value=gust;
   meteor.value=(returnAge-22.2)/1.48;
   evening.value=light;
   drift.value=.046*Math.sin(t*.049)+.024*gust;
 }
 animate(0,0);
 return animate;
}

// A distant break in the clouds. Keep the tiny gate and cedars in
// the signal batch so they parallax naturally when the viewer leans.
function cloudShrine(k){
 const rock=0x3a3451,cedar=0x213846,vermillion=0x933b32;
 const x=4.37,y=-.29,z=-12.68;
 for(const [dx,dz,r,h] of [[0,0,.53,.46],[-.39,.04,.21,.27],[.31,-.11,.35,.62],[.56,.02,.14,.22]]){
   k.cyl(rock,x+dx,y-h/2,z+dz,r*.18,h,r,0,7);
   k.cyl(cedar,x+dx,y,z+dz,r,.069,r*.84,0,7);
 }
 for(const [dx,h] of [[.33,.45],[.47,.29],[-.38,.19],[-.46,.13]]){
   k.cyl(cedar,x+dx,y+.5*h,z-.047,h*.17,h,.006,0,6);
 }
 for(const side of [-1,1])k.box(vermillion,x-.057+side*.125,y+.173,z,.026,.339,.026,-.046*side);
 k.box(vermillion,x-.057,y+.268,z,.386,.022,.026);
 for(let i=-2;i<=2;i++){
   k.box(rock,x-.057+i*.09,y+.343+.005*i*i,z,.094,.034,.062,i*.111);
 }
}

function signalPaint(batch,light){
 const mat=batch.material;
 mat.customProgramCacheKey=()=>'windroot-shrine';
 mat.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,{dusk:light.gold,night:light.night});
   shader.vertexShader='uniform float dusk,night;\n'+shader.vertexShader.replace('#include <color_vertex>',`
     #include <color_vertex>
     vec3 air=mix(vec3(.46,.65,.83),vec3(.85,.405,.334),dusk);
     air=mix(air,vec3(.056,.102,.211),night);
     float mist=.34+.43*(1.-smoothstep(-1.,-.23,position.y));
     vColor.rgb=mix(vColor.rgb*mix(vec3(1.),vec3(.19,.31,.64),night),air,mist);
   `);
 };
}

const wood=0x643534;
export const charms=[[-.353,.164,-.205],[-.26,.203,-.176],[-.133,.152,-.202],[-.052,.206,-.256]];
export function islandAnchor(parent){
 const anchor=group(parent);
 anchor.name='LR_IslandAnchor';
 anchor.position.set(0,stationRise,line.at(line.berth).z);
 return anchor;
}

export function skyWorld(root,w,h,y,painting,billows,windroot,gateModel,skyHooks,daySky,light){
 const mask=mesh(root,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({
   colorWrite:false,depthWrite:false,depthTest:false,stencilWrite:true,
   stencilRef:128,stencilWriteMask:128,stencilFunc:T.AlwaysStencilFunc,stencilZPass:T.ReplaceStencilOp
 }),0,-y,0);
 mask.renderOrder=-90;
 const land=group(root),animate=atmosphere(land,painting,billows,daySky);
 land.name='Windroot';
 const body=windroot??new T.Group();
 islandAnchor(land).add(body);
 const wind=breeze(land);
 // Start the flight as the engine comes into sight of one of the two
 // signal shelves. The stop can take as long as it needs to.
 const perches=[line.at(line.ridge+.22),line.at(line.ridge+.98)];
 const crown=body.getObjectByName('LR_Canopy');
 if(crown)leafSprays(crown);
 if(gateModel)land.add(gateModel);

 // Two signals mark the crest. The poles sit behind the running line.
 if(skyHooks){
   const k=kit(land);
   for(const [i,kind,offset] of [[0,'Banner',.030],[1,'PostLamp',.017]]){
     const p=perches[i].clone();
     k.box(wood,p.x,p.y-.028,p.z-.076,.031,.014,.13);
     p.x+=offset*.86;p.z-=.122;p.y-=.021;
     skyHooks.push({i,p,kind,size:.86});
   }
   cloudShrine(k);
   const shelves=k.finish(true);
   shelves.name='Signal shelves';
   if(light)signalPaint(shelves,light);
 }
 const zero=new T.Vector3();
 if(light){
   body.traverse(o=>{if(o.isMesh)light.baked(o,body.parent.position)});
   gateModel?.traverse(o=>{if(o.isMesh)light.baked(o,zero)});
 }
 land.traverse(o=>{if(o.material)Object.assign(o.material,pane)});
 if(gateModel)root.add(gateModel);
 let time=0,charge=0;
 return (dt,dusk,power,glow,engine,returnAge=0,progress=0,event)=>{
   time+=dt;
   charge=T.MathUtils.damp(charge,progress,4,dt);
   animate(time,dusk,!event||event.kind==='meteor'?returnAge:0,event?.gust);
   const perch=event?.discovery?perches[event.side>0?0:1]:null;
   if(perch&&returnAge>0&&engine?.distanceToSquared(perch)<.56**2)event.liftoff??=time;
   const age=!event?returnAge:event.kind==='swallows'?returnAge-event.start:0;
   const lifted=event?.liftoff!==undefined;
   wind(time,engine,dusk,age,lifted?perch:null,lifted?time-event.liftoff:0);
   if(light)light.charge.value=charge;
   // A few windows crossing a high pass, far beyond the signal shrine.
   // They disappear into the same cloud bank without a second train model.
   if(event?.kind==='quiet'&&event.call?.kind!=='home'&&returnAge>9&&returnAge<24){
     const t=(returnAge-9)/15;
     for(let i=0;i<6;i++){
       const x=(t*5.6-3.05-i*.092)*event.side;
       const gap=1-T.MathUtils.smoothstep(Math.abs(x+.56),.18,.64);
       const fade=Math.sin(Math.PI*t)*(1-.94*gap);
       glow(x,.77+.14*Math.sin(.92*x),-12.8,fade*(i?.036:.059));
     }
   }
   const z=body.parent.position.z;
   for(let j=0;j<charms.length;j++){
     const [x,y,d]=charms[j];
     const bloom=T.MathUtils.smoothstep(charge,(3-j)*.18,(3-j)*.18+.24);
     glow(x,y+stationRise,z+d,.028+.016*power+bloom*(.045+.005*Math.sin(time*3+j)));
   }
   const beacon=T.MathUtils.smoothstep(charge,.72,.99);
   glow(-.028,stationRise-.476,z-.051,.055+.04*power+beacon*(.083+.012*Math.sin(time*2)));
   for(let i=0;i<21;i++){
     const t=i*9.37+time*.48;
     glow(.45*Math.sin(i*21)+.035*Math.sin(t),stationRise+.125+.17*Math.cos(i*4)+.05*Math.cos(t),
       z+.25*Math.cos(i*7)+.026*Math.sin(t*.7),(.003+.009*(.5+.5*Math.sin(2*t)))*(.4+.75*dusk));
   }
 };
}

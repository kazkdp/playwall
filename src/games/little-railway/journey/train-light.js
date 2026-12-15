import {MathUtils,Vector3} from 'three';

const ease=MathUtils.smoothstep;

// Pass the same gate and halt lights across the shell, fittings and
// travellers. Only these draws need the projection, never the whole sky.
export function trainLight(){
 const stop={value:new Vector3()},sky={value:new Vector3()};
 const bulbs=Array.from({length:4},()=>({value:0}));
 const glance={value:0},painted=new WeakSet();
 function paint(mat,kind,index=0){
   // Emerald shares lacquer and brass between several moving assemblies.
   if(painted.has(mat))return;
   painted.add(mat);
   const before=mat.onBeforeCompile,key=mat.customProgramCacheKey();
   const passenger=kind==='rider'||kind==='driver',cabin=kind==='cabin';
   mat.customProgramCacheKey=()=>key+'-rail-'+kind;
   mat.onBeforeCompile=shader=>{
     before(shader);
     Object.assign(shader.uniforms,{lrStop:stop,lrSky:sky,lrBulb:bulbs[index],lrGlance:glance});
     shader.vertexShader=`
       ${kind==='rider'?'attribute float readingLamp;':''}
       uniform vec3 lrStop;
       uniform vec3 lrSky;
       uniform float lrBulb,lrGlance;
       varying vec3 lrBounce;
     `+shader.vertexShader.replace('#include <project_vertex>',`
       vec3 gate=vec3(abs(abs(railPos.x)-.36)-.118,railPos.y-.069,railPos.z-.056);
       vec3 halt=railPos-lrStop;
       float pool=1.-smoothstep(.002,.037,dot(gate,gate));
       pool+=.8*(1.-smoothstep(.018,.24,dot(halt,halt)));
       lrBounce=vec3(1.,.49,.14)*pool;
       ${passenger?`
         lrBounce+=vec3(.34,.185,.068)*${kind==='rider'?'readingLamp':'lrBulb'};
       `:`
         // Model-space up picks out the roof. A low, fixed moon makes a
         // moving highlight as the carriage turns under it.
         vec3 n=mat3(railInv)*mat3(modelMatrix)*normal;
         float rim=max(0.,dot(n,vec3(-.53,.77,.35)));
         rim*=rim;rim*=rim;
         lrBounce+=rim*rim*mix(vec3(.18,.24,.42),vec3(.4,.18,.044),lrSky.y)*(.26+lrSky.x);
         lrBounce+=vec3(.018,.15,.124)*lrSky.z*max(0.,n.y);
         ${cabin?`
           if(vMapUv.y<.278){
             vec2 desk=position.yz-vec2(.094,.116);
             float panel=1.-smoothstep(.0001,.0018,dot(desk,desk));
             float shade=smoothstep(.057,.126,position.y);
             lrBounce+=vec3(1.,.63,.3)*(.11+lrBulb*(.26+.51*shade+.54*panel));
           }
         `:''}
       `}
       #include <project_vertex>`);
     if(kind==='driver')shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`
       #include <begin_vertex>
       if(position.y>.118){
         vec2 neck=vec2(.024,-.109);
         float turn=lrGlance*smoothstep(.118,.127,position.y);
         float c=cos(turn),s=sin(turn);
         transformed.xz=neck+mat2(c,s,-s,c)*(position.xz-neck);
       }`);
     shader.fragmentShader='varying vec3 lrBounce;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
       outgoingLight+=lrBounce*(.075+diffuseColor.rgb*.65);
       #include <opaque_fragment>`);
   };
 }
 function install(stock){
   stock.root.traverse(o=>{
     if(!o.isMesh)return;
     if(o.name==='Emerald driver')paint(o.material,'driver');
     else if(o.name==='LanternCoach'||o.material.name==='Brightwork'||o.material.name==='Lacquer')
       paint(o.material,'enamel');
   });
   stock.cabins.forEach((body,i)=>body.traverse(o=>{
     if(o.isMesh&&o.material.map)paint(o.material,'cabin',i);
   }));
 }
 function update(light,lake,time,distance,room,sequence){
   const {gold,night}=light;
   const polar=lake?.72+.28*Math.sin(time*.63):0;
   sky.value.set(night.value,gold.value,polar);
   for(let i=0;i<bulbs.length;i++){
     // Offset the relays. The small reading lamps stay on in daylight.
     const on=sequence?ease(distance-room,-1.03+i*.275,-.79+i*.275):
       ease(gold.value+night.value,.09+i*.08,.49+i*.08);
     bulbs[i].value=.32+.68*on;
   }
 }
 return {install,update,glance,bulbs,station(p){stop.value.copy(p);stop.value.y+=.14;stop.value.z-=.17},
   riders(mat){paint(mat,'rider')}};
}

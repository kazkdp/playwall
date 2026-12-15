import {MathUtils,Vector2} from 'three';

// Both lantern halves (brass and glass) rotate around the bracket. Keep
// the fitting on the roof stationary. Dimensions are local to the Mk II bake.
const lanterns=`
 if(abs(position.x)>.050 && position.z>.1275 &&
    position.y>.120 && position.y<.1354 && abs(position.y-.1348)>.0001){
   vec2 pivot=vec2(.1348,.132);
   transformed.yz=pivot+mat2(lrSwing.x,lrSwing.y,-lrSwing.y,lrSwing.x)*(position.yz-pivot);
 }
`;

// Stop below the rail's lowest vertex (127.487 mm). The top of each
// strap stays pinned at 127.6 mm while the ring swings about the rail.
const grips=`
 if(abs(abs(position.x)-.0335)<.00091 && position.y>.118 && position.y<.1274){
   float drop=.1282-position.y;
   transformed.yz+=vec2(1.-lrSwing.x,-lrSwing.y)*drop;
 }`;

function fitting(mat,swing,tram){
 const previous=mat.onBeforeCompile,key=mat.customProgramCacheKey();
 mat.customProgramCacheKey=()=>key+(tram?'-lanterns':'-carriage');
 mat.onBeforeCompile=shader=>{
   previous(shader);
   shader.uniforms.lrSwing=swing;
   shader.vertexShader='uniform vec2 lrSwing;\n'+shader.vertexShader.replace(
     '#include <begin_vertex>','#include <begin_vertex>\n'+(tram?lanterns:grips));
   // The interior and exterior are separate UV islands on both draws.
   // Restore the cabin's baked light after the outdoor night wash.
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
     if(vMapUv.y<.278){
       float on=max(smoothstep(-.25,.06,railPos.z),max(lrGold,lrNight));
       vec3 warm=vec3(1.,.67,.34);
       outgoingLight+=warm*(.014+.072*on)+diffuseColor.rgb*warm*(.14+.48*on);
     }
     #include <opaque_fragment>`);
 };
}

// A damped pendulum responds to grade and changes in speed, including
// slowing for visitors. Compute the rotation once, outside the vertex shader.
export function carriage(tram){
 const swing={value:new Vector2(1,0)};
 let angle=0,velocity=0,previousSpeed=0;
 function update(dt,speed,pitch){
   if(dt<=0)return;
   const acceleration=(speed-previousSpeed)/dt;
   previousSpeed=speed;
   const target=MathUtils.clamp(pitch-.28*acceleration,-.26,.26);
   for(let left=Math.min(dt,.1);left>0;left-=1/60){
     const step=Math.min(left,1/60);
     velocity+=(80*(target-angle)-5*velocity)*step;
     angle+=velocity*step;
   }
   swing.value.set(Math.cos(angle),Math.sin(angle));
 }
 return {update,
   install(units){
     const materials=new Set();
     for(const {body} of units)body.traverse(o=>{
       if(o.isMesh&&o.material.map)materials.add(o.material);
     });
     for(const mat of materials)fitting(mat,swing,tram);
   },
   garden(time,night,lead,point){
     const {x:c,y:s}=swing.value;
     const lift=MathUtils.smoothstep(lead.position.z,-.08,.35);
     for(const side of [-1,1]){
       point(lead,.0548*side,.1348-.0083*c,.132-.0083*s,.017+.008*night+.002*Math.sin(time*4+side));
       if(!lift)continue;
       // A pair of fireflies lift off from each side, trade flower boxes
       // on the ride and settle again as Bramble returns through the glass.
       for(const sign of [-1,1]){
         const phase=time*2.4+sign*1.3+side*.7;
         const flutter=Math.sin(phase);
         const z=-.0277+sign*.0395*(1-2*lift)+.018*lift*flutter;
         point(lead,side*(.058+lift*(.023+.013*Math.cos(phase))),
           .097+lift*(.042+.024*flutter),z,lift*(.007+.003*Math.sin(phase*2.3)));
       }
     }
   }
 };
}

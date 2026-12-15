import {MathUtils,Vector3} from 'three';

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
   transformed.x+=lrSwing.z*drop;
   transformed.yz+=vec2(1.-lrSwing.x,-lrSwing.y)*drop;
 }`;

function fitting(mat,swing,tram){
 const previous=mat.onBeforeCompile,key=mat.customProgramCacheKey();
 mat.customProgramCacheKey=()=>key+(tram?'-lanterns':'-carriage');
 mat.onBeforeCompile=shader=>{
   previous(shader);
   shader.uniforms.lrSwing=swing;
   shader.vertexShader='uniform vec3 lrSwing;\n'+shader.vertexShader.replace(
     '#include <begin_vertex>','#include <begin_vertex>\n'+(tram?lanterns:grips));
 };
}

// Follow the measured curvature of each chassis. Only the sprung body
// moves. The wheelbase, drawbar solver and station reference stay exact.
export function suspension(body,soft=false,index=0){
 let yaw,pace=0,bank=0,rate=0,load=0;
 return (frame,travel,dt,speed)=>{
   const heading=frame.rotation.y,delta=heading-(yaw??heading);
   yaw=heading;
   const acceleration=dt>0?(speed-pace)/dt:0;
   pace=speed;
   const bend=dt>0?Math.atan2(Math.sin(delta),Math.cos(delta))*speed/dt:0;
   const target=MathUtils.clamp(bend*(soft?.011:.008),-.01,.01);
   for(let left=Math.min(dt,.1);left>0;left-=1/72){
     const step=Math.min(left,1/72);
     rate+=(105*(target-bank)-13*rate)*step;
     bank+=rate*step;
     load=MathUtils.damp(load,MathUtils.clamp(acceleration,-1,1),11-index*2,step);
   }
   const ride=MathUtils.smoothstep(speed,0,.45);
   const roll=bank+ride*(soft?.003:.0015)*Math.sin(19*travel);
   body.rotation.set(-.003*load,0,MathUtils.clamp(roll,-.014,.014));
   body.position.y=.00023*ride*Math.sin(47*travel);
   body.position.z=-.00065*load;
   return bank;
 };
}

// A damped pendulum responds to grade and changes in speed, including
// slowing for visitors. Compute the rotation once, outside the vertex shader.
export function carriage(tram){
 const swing={value:new Vector3(1,0,0)};
 let angle=0,velocity=0,previousSpeed=0;
 function update(dt,speed,pitch,bank){
   if(dt<=0)return;
   const acceleration=(speed-previousSpeed)/dt;
   previousSpeed=speed;
   const target=MathUtils.clamp(pitch-.28*acceleration,-.26,.26);
   for(let left=Math.min(dt,.1);left>0;left-=1/60){
     const step=Math.min(left,1/60);
     velocity+=(80*(target-angle)-5*velocity)*step;
     angle+=velocity*step;
   }
   swing.value.set(Math.cos(angle),Math.sin(angle),MathUtils.damp(swing.value.z,bank*17,7,dt));
 }
 return {update,
   install(units){
     const materials=new Set();
     for(const {body} of units)body.traverse(o=>{
       if(o.isMesh&&o.material.map)materials.add(o.material);
     });
     for(const mat of materials)fitting(mat,swing,tram);
   },
   garden(time,night,lead,point,offset){
     const {x:c,y:s}=swing.value;
     for(const side of [-1,1])
       point(lead,.0548*side,.1348-.0083*c,.132-.0083*s,.017+.008*night+.002*Math.sin(time*4+side));
     // Distance from the span. Stagger the departures from the marigolds,
     // stream back in the slipstream, then one comes up to the driver's sill.
     if(offset==null||offset<=-.92||offset>=1.22)return;
     const ease=MathUtils.smoothstep;
     for(let i=0;i<4;i++){
       const t=offset-i*.09,side=i%2?1:-1;
       const rise=ease(t,-.92,-.51),fall=ease(t,.32,.73);
       const flutter=rise*(1-fall);
       const phase=time*(3+i*.19)+i*2.37;
       const light=rise*(1-ease(t,i?.43:.91,i?.72:1.22));
       if(!light)continue;
       const box=i<2?.012:-.067;
       const z=box-flutter*(.095+.042*Math.cos(phase))+(i?0:.106*fall);
       const y=.097+flutter*(.054+.028*Math.sin(phase))+(i?0:.012*fall);
       const x=.058+flutter*(.038+.019*Math.sin(phase*.83));
       point(lead,side*x,y,z,light*(.011+.004*Math.sin(phase*1.6)));
     }
   }
 };
}

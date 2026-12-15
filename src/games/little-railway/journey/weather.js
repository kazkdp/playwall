import {MathUtils,InstancedBufferGeometry,Float32BufferAttribute,Mesh,ShaderMaterial,DoubleSide} from 'three';

const ease=MathUtils.smoothstep;
const swell=(t,a,b,c,d)=>ease(t,a,b)*(1-ease(t,c,d));

// Keep the weather attached to the journey, even if the player spends a
// long time looking around before starting. One wet crossing per first pair.
export function forecast(world,round,moment,random=Math.random){
 const wet=world==='Lantern Marsh',snow=world==='Starfall Summit';
 const showers=wet&&(round===3||round>4&&random()<.44);
 const offset=moment.start;
 let age=0,next=offset+2,call=0;
 return (dt,behind,rolling,air)=>{
   if(rolling)age+=dt;
   const t=age-offset;
   const rain=showers?swell(t,1,5,14,20):0;
   const gust=snow?swell(t,1,4,6,11):world==='Honeywind Hills'?
     1-ease(Math.abs(behind-2.73),0,1.32):swell(t,0,4,7,12);
   moment.rain=rain;
   moment.gust=gust;
   moment.passage=age;
   if(!air)return;
   air.wind(dt,world,rain,gust,age);
   if(age<next||moment.tide&&behind>2)return;
   next=age+10+5*Math.sin(1.87*call+offset)**2;
   call++;
   if(wet){
     // Reed frogs fall silent under the rain.
     if(rain>.22)return;
     for(const at of [0,.17])air.note({f:468+call*9,f2:318,d:.17,a:.035,at,peak:.013,type:'triangle'});
   }else if(snow){
     // A distant note travels through the ice and dies away.
     air.note({f:345,f2:94,d:1.06,a:.014,peak:.012});
     air.note({f:184,f2:79,d:2.1,a:.064,at:.09,peak:.019});
   }else if(world==='Honeywind Hills'){
     for(let i=0;i<4;i++)air.rustle({f:3810+55*i,f2:3160,q:13,peak:.038,a:.14,d:.39,at:i*.29});
   }else{
     const f=[1175,1568,1319][call%3];
     air.note({f,d:2.35,peak:.014});
     air.note({f:f*2.54,d:.74,peak:.004});
     if(gust>.26)air.note({f:f*1.49,d:1.74,at:.43,peak:.009});
   }
 };
}

// Each instance is one drop and the little ring it leaves behind. Both
// have the same landing point in the marsh, including in stereo.
export function shower(land,level,clock,rain,pane){
 const points=[-1,0,1, 1,0,1, 1,1,1, -1,1,1],indices=[0,1,2,0,2,3];
 for(let i=0;i<=12;i++){
   const a=Math.PI*i/6;
   for(const r of [.91,1])points.push(r*Math.cos(a),r*Math.sin(a),0);
   const j=4+2*i;
   if(i<12)indices.push(j,j+1,j+2,j+2,j+1,j+3);
 }
 const g=new InstancedBufferGeometry();
 g.setIndex(indices);
 g.setAttribute('position',new Float32BufferAttribute(points,3));
 g.instanceCount=96;
 const drops=new Mesh(g,new ShaderMaterial({...pane,transparent:true,depthWrite:false,side:DoubleSide,
   uniforms:{clock,rain,level:{value:level}},
   vertexShader:`
     uniform float rain,clock,level;
     varying float alpha;
     void main(){
       float i=float(gl_InstanceID);
       float cycle=clock*(.82+.41*fract(i*.5687))+i*.618;
       float u=fract(cycle);
       vec2 lane=fract(vec2(i*.7461,i*.3278)+floor(cycle)*vec2(.231,.397));
       vec3 p=vec3((lane.x-.5)*5.6,level+.002,-.55-4.63*lane.y);
       if(position.z>.5){
         float h=max(0.,(.62-u)*2.35);
         p.y+=h+.069*position.y;
         p.x+=position.x*.00165-.16*(p.y-level);
         alpha=.34*smoothstep(0.,.09,u)*(1.-smoothstep(.59,.62,u));
       }else{
         float t=clamp((u-.62)/.38,0.,1.);
         p.xz+=position.xy*(.008+.048*t);
         alpha=.52*(1.-t)*smoothstep(0.,.07,t);
       }
       alpha*=rain;
       gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
     }`,
   fragmentShader:`
     varying float alpha;
     void main(){
       gl_FragColor=vec4(.52,.76,.91,alpha);
       #include <colorspace_fragment>
     }`
 }));
 drops.name='Evening shower';
 drops.material.forceSinglePass=true;
 drops.frustumCulled=false;drops.visible=false;drops.renderOrder=3;
 land.add(drops);
 return drops;
}

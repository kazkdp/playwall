import {
  DoubleSide, DynamicDrawUsage, Mesh, PlaneGeometry, ShaderMaterial, Vector3,
} from '@iwsdk/core';
import { clamp, damp, ease } from './flight.js';
import { pane } from './sculpt.js';

// A single translucent strip from the steering palm to Pip's current head.
// Both eyes see the same world-space curve, clipped through the portal per eye.
export function goldenThread(parent,uniforms) {
  const segments=48;
  const geometry=new PlaneGeometry(1,1,segments,1);
  const xyz=geometry.attributes.position.setUsage(DynamicDrawUsage);
  const light={value:0}, pulses={value:new Vector3(-2,-2,-2)};
  const mesh=new Mesh(geometry,new ShaderMaterial({
    uniforms:{...uniforms,light,pulses},
    transparent:true,depthWrite:false,side:DoubleSide,forceSinglePass:true,
    vertexShader:`
      uniform mat4 toStage;
      varying vec3 point,eye;
      varying vec2 strand;
      void main(){
        strand=vec2(uv.x,uv.y*2.-1.);
        point=(toStage*modelMatrix*vec4(position,1.)).xyz;
        eye=(toStage*vec4(cameraPosition,1.)).xyz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      ${pane}
      uniform float clock, light;
      uniform vec3 pulses;
      varying vec2 strand;
      void main(){
        clipGlass();
        float u=strand.x;
        // A soft current flows outward. Each hit sends a broader wave back.
        float flow=.81+.19*sin(15.*u-clock*5.);
        vec3 wave=1.-smoothstep(vec3(.015),vec3(.19),abs(pulses-u));
        float echo=max(wave.x,max(wave.y,wave.z));
        float y=abs(strand.y);
        float core=1.-smoothstep(.035,.22+.13*echo,y);
        float glow=exp(-4.5*y*y);
        float taper=smoothstep(0.,.06,u)*(1.-smoothstep(.87,1.,u));
        float nearFade=smoothstep(.245,.34,length(point-eye));
        float alpha=light*flow*(.75*core+.25*glow)+echo*(.38*core+.38*glow);
        vec3 gold=mix(vec3(1.,.37,.02),vec3(1.,.86,.42),core*.83+echo*.17);
        gl_FragColor=vec4(gold,min(.94,alpha)*taper*nearFade);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.name='Pip · golden thread';
  mesh.frustumCulled=false;
  mesh.visible=false;
  mesh.renderOrder=4;
  parent.add(mesh);

  const knots=Array.from({length:segments+1},()=>new Vector3());
  const last=new Vector3(), tangent=new Vector3(), across=new Vector3(), view=new Vector3();
  let owner=null, controller=false, motion=0, connected=0;
  return (s,dt)=>{
    if(!s.hand) {
      owner=null;
      mesh.visible=false;
      return;
    }
    const {palm,pos,eye,time}=s;
    const pulse=pulses.value;
    if(owner!==s.hand || controller!==s.controller) {
      owner=s.hand; controller=s.controller;
      last.copy(palm);
      connected=motion=0;
      pulse.setScalar(-2);
    }
    const speed=dt>0?palm.distanceTo(last)/dt:0;
    last.copy(palm);
    const moving=ease((speed-.008)/.16);
    motion+=(moving-motion)*damp(moving>motion?13:3.6,dt);
    connected+=dt;
    // Briefly reveal a fresh connection, then let it settle at rest.
    light.value=ease(connected/.2)*(.13+.56*Math.max(motion,1-ease((connected-.45)/.85)));
    // Keep successive returns alive through a fast pair of rings.
    pulse.addScalar(-dt/.32).clampScalar(-2,1);
    if(s.events.includes('ring'))pulse.set(1,pulse.x,pulse.y);

    const span=palm.distanceTo(pos);
    mesh.visible=span>.045;
    if(!mesh.visible)return;
    const bow=Math.min(.068,span*.115);
    const side=s.hand==='left'?-1:1;
    const near=Math.max(.245,palm.distanceTo(eye)), far=pos.distanceTo(eye);
    const thickness=.015*ease((span-.045)/.13);
    for(let i=0;i<=segments;i++){
      const u=i/segments;
      // Distribute samples by apparent length so the pulse doesn't race
      // past the palm when Pip dives several metres into the sky.
      const f=u*near/((1-u)*far+u*near);
      const p=knots[i].lerpVectors(palm,pos,f);
      const arc=bow*Math.sin(Math.PI*u);
      p.y+=arc*(-.48+.21*Math.sin(8*u-time*2.6));
      p.x+=arc*side*(.61+.26*Math.sin(9*u-time*2.1));
    }
    for(let i=0;i<=segments;i++){
      const p=knots[i];
      tangent.subVectors(knots[Math.min(segments,i+1)],knots[Math.max(0,i-1)]);
      view.subVectors(eye,p);
      const width=thickness*clamp(view.length(),.42,1.75);
      across.crossVectors(tangent,view).normalize().multiplyScalar(width);
      xyz.setXYZ(i,p.x+across.x,p.y+across.y,p.z+across.z);
      xyz.setXYZ(i+segments+1,p.x-across.x,p.y-across.y,p.z-across.z);
    }
    xyz.needsUpdate=true;
  };
}

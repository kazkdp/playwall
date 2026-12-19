import { BufferGeometry, DoubleSide, DynamicDrawUsage, Float32BufferAttribute, Mesh, ShaderMaterial, Vector3 } from '@iwsdk/core';
import { pane } from './sculpt.js';
import { clamp, damp, ease } from './flight.js';

// Illuminate separated points between the active palm and the head.
// Only brightness travels. Nothing leads Pip or points to a ring.
export function handLights() {
  const last=new Vector3(), point=new Vector3(), a=new Vector3(), b=new Vector3();
  const pulses=new Vector3();
  let owner=null, controller=false, motion=0, connected=0;
  return (s,dt,stamp)=>{
    if(s.flightMode==='hybrid' || s.runState==='finish' || !s.hand || s.recalling || s.press>0) {
      owner=null;
      return;
    }
    const {palm,pos,eye}=s;
    if(owner!==s.hand || controller!==s.controller) {
      owner=s.hand; controller=s.controller;
      last.copy(palm);
      connected=motion=0;
      pulses.setScalar(-2);
    }
    const speed=dt>0?palm.distanceTo(last)/dt:0;
    last.copy(palm);
    const moving=ease((speed-.008)/.16);
    motion+=(moving-motion)*damp(moving>motion?13:3.6,dt);
    connected+=dt;
    const light=ease(connected/.16)*Math.max(motion,1-ease((connected-.4)/.75));
    // A ring sends a brighter pulse back to the palm. Preserve quick pairs.
    pulses.addScalar(-dt/.32).clampScalar(-2,1);
    if(s.events.includes('ring'))pulses.set(1,pulses.x,pulses.y);
    if(light<.01 && pulses.x<-.15)return;

    // Space dots in the viewer's field of view. Leave a gap at both
    // ends and fade away when looking straight down the connection.
    const near=a.subVectors(palm,eye).length(), far=b.subVectors(pos,eye).length();
    if(near<.245 || far<.245)return;
    const span=a.normalize().distanceTo(b.normalize());
    const visible=ease((span-.045)/.08)*(1-ease((span-1.3)/.38));
    if(!visible)return;
    const steps=clamp(Math.round(span/.038),3,16);
    const phase=(connected%1.45)/.95;
    for(let i=1;i<steps;i++) {
      const u=i/steps;
      const f=u*near/((1-u)*far+u*near);
      point.lerpVectors(palm,pos,f);
      const distance=point.distanceTo(eye);
      const gap=Math.min(Math.abs(u-pulses.x),Math.abs(u-pulses.y),Math.abs(u-pulses.z));
      const echo=1-ease(gap/.18), flow=1-ease(Math.abs(u-phase)/.22);
      const w=distance*(.011+.003*flow+.005*echo);
      const alpha=visible*ease((distance-.245)/.08)*(light*(.62+.28*flow)+.9*echo);
      stamp(point,w,w,0,2,echo>.45?0xfff6bd:0xffc451,alpha);
    }
  };
}

// One strip for both eyes, in stage space. The middle hangs behind a
// turn while the ends stay pinned to the palm and Pip's moving spine.
export function hybridLights(parent,uniforms){
  const steps=20, size=(steps+1)*2;
  const geometry=new BufferGeometry(), indices=[];
  const xyz=new Float32BufferAttribute(new Float32Array(size*3),3).setUsage(DynamicDrawUsage);
  const ink=new Float32BufferAttribute(new Float32Array(size*3),3).setUsage(DynamicDrawUsage);
  for(let i=0;i<size-2;i+=2)indices.push(i,i+1,i+2,i+2,i+1,i+3);
  geometry.setIndex(indices);
  geometry.setAttribute('position',xyz);
  geometry.setAttribute('ink',ink);
  const mesh=new Mesh(geometry,new ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,side:DoubleSide,forceSinglePass:true,
    vertexShader:`
      uniform mat4 toStage;
      attribute vec3 ink;
      varying vec3 point,eye,silk;
      void main(){
        silk=ink;
        point=(toStage*modelMatrix*vec4(position,1.)).xyz;
        eye=(toStage*vec4(cameraPosition,1.)).xyz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      ${pane}
      varying vec3 silk;
      void main(){
        clipGlass();
        float x=abs(silk.x);
        float hem=smoothstep(.44,.76,x);
        vec3 color=mix(vec3(.22,.87,.95),vec3(1.,.95,.67),hem);
        color=mix(color,vec3(1.,.58,.08),silk.z);
        float alpha=(.28+.33*hem+.36*silk.z)*(1.-smoothstep(.76,1.,x));
        gl_FragColor=vec4(color,alpha*silk.y);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.name='Pip · kite silk';
  mesh.renderOrder=5;mesh.frustumCulled=false;mesh.visible=false;
  parent.add(mesh);

  const knots=Array.from({length:steps+1},()=>new Vector3());
  const point=new Vector3(), start=new Vector3(), bow=new Vector3();
  const axis=new Vector3(), normal=new Vector3(), view=new Vector3();
  return (s,dt,stamp,spine)=>{
    mesh.visible=false;
    if(s.flightMode!=='hybrid' || !s.hand || s.runState==='finish'){bow.setScalar(0);return;}
    const t=s.time, gap=s.pos.distanceTo(s.perch);
    const light=ease((gap-.18)/.21);
    if(light<1){
      for(let i=0;i<5;i++){
        const u=(t*.85+i*.2)%1, phase=t*2.7+i*2.4+u*2;
        point.lerpVectors(s.palm,s.pos,u*.86);
        point.x+=.026*Math.sin(phase);
        point.y+=.013+.009*Math.cos(phase);
        point.z+=.012*Math.cos(phase);
        const w=.006+.003*Math.sin(Math.PI*u);
        stamp(point,w,w,0,2,0xffce65,(1-light)*.82*Math.sin(Math.PI*u));
      }
    }
    bow.lerp(point.set(-.068*s.vel.x,-.057-.046*s.vel.y,0),damp(9,dt));
    if(!light)return;
    mesh.visible=true;
    start.copy(s.palm);start.y+=.04;start.z-=.04;
    const end=spine[Math.floor(spine.length*.55)];
    const echo=s.struck?(t-s.struck.hit)/.32:2;
    for(let i=0;i<=steps;i++){
      const u=i/steps, k=4*u*(1-u)*Math.min(1,gap);
      const p=knots[i].lerpVectors(start,end,u).addScaledVector(bow,k);
      p.x+=k*.026*Math.sin(8*u-3.4*t);
      p.y+=k*.016*Math.cos(7*u-3*t);
    }
    for(let i=0;i<=steps;i++){
      const u=i/steps, p=knots[i], id=i*2;
      const pulse=1-ease(Math.abs(1-u-echo)/.22);
      const taper=ease(12*u)*ease(10*(1-u));
      const width=(.006+.009*u)*(.82+.18*Math.cos(12*u-5*t)+.38*pulse);
      axis.subVectors(knots[Math.min(i+1,steps)],knots[Math.max(i-1,0)]);
      normal.crossVectors(axis,view.subVectors(s.eye,p)).normalize().multiplyScalar(width);
      xyz.setXYZ(id,p.x-normal.x,p.y-normal.y,p.z-normal.z);
      xyz.setXYZ(id+1,p.x+normal.x,p.y+normal.y,p.z+normal.z);
      ink.setXYZ(id,-1,light*taper,pulse);
      ink.setXYZ(id+1,1,light*taper,pulse);
    }
    xyz.needsUpdate=ink.needsUpdate=true;
  };
}

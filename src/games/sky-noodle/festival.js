import { Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial,
  SphereGeometry, Vector3 } from '@iwsdk/core';
import { Sculpt, GOLD, LIGHT, enamel, pane } from './sculpt.js';
import { TAU, ease } from './flight.js';

// The royal silhouette scatters along its actual spine. One small quad per
// mote with a procedural ballistic path, then a spiral towards the palm.
// Only the 65 spine samples are captured when the chord resolves.
function constellation(parent,uniforms) {
  const n=2048, g=new InstancedBufferGeometry();
  const tile=new PlaneGeometry(2,2);
  g.index=tile.index; g.setAttribute('position',tile.attributes.position);
  g.instanceCount=n;
  const origin=new InstancedBufferAttribute(new Float32Array(n*3),3);
  const seed=new InstancedBufferAttribute(new Float32Array(n*4),4);
  for(let i=0;i<n;i++) seed.setXYZW(i,Math.random(),Math.random(),Math.random(),Math.random());
  g.setAttribute('start',origin); g.setAttribute('seed',seed);
  const travel={value:0}, hand={value:new Vector3()};
  const dust=new Mesh(g,new ShaderMaterial({
    uniforms:{...uniforms,travel,hand},transparent:true,depthWrite:false,
    vertexShader:`
      attribute vec3 start;
      attribute vec4 seed;
      uniform mat4 toStage;
      uniform float travel;
      uniform vec3 hand;
      varying vec3 point,eye;
      varying vec2 q;
      varying vec4 tint;
      void main() {
        float t=clamp((travel-.104*seed.x)*1.116,0.,1.);
        float a=seed.x*6.283+t*5.7;
        float shell=sin(3.141593*t);
        vec3 arc=vec3(cos(a),sin(a),-seed.z)*(.26+.96*seed.y)*shell;
        vec3 p=mix(start,hand,smoothstep(.155,.97,t))+arc;
        p.y+=shell*(.6-seed.w*.47);
        float life=smoothstep(0.,.117,t)*(1.-smoothstep(.76,.99,t));
        p.xy+=position.xy*mix(.007,.025,seed.w)*life*(1.-t*.47);
        point=(toStage*modelMatrix*vec4(p,1.)).xyz;
        eye=(toStage*vec4(cameraPosition,1.)).xyz;
        tint=vec4(mix(vec3(1.,.52,.08),vec3(.32,1.,.95),seed.z*seed.z),life);
        q=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      ${pane}
      varying vec2 q;
      varying vec4 tint;
      void main(){
        clipGlass();
        float k=exp(-dot(q,q)*4.9);
        gl_FragColor=vec4(tint.rgb+k*.42,tint.a*k);
        #include <colorspace_fragment>
      }`,
  }));
  dust.name='The return of 2048 stars';
  dust.visible=false; dust.frustumCulled=false; dust.renderOrder=5;
  parent.add(dust);
  let since=-10;
  return (state,spine)=>{
    if(state.events.includes('scatter')) {
      since=state.time;
      for(let i=0;i<n;i++){
        const p=spine[i%spine.length];
        origin.setXYZ(i,p.x,p.y,p.z);
      }
      origin.needsUpdate=true;
    }
    travel.value=(state.time-since)/2.43;
    dust.visible=travel.value<1;
    if(dust.visible) hand.value.copy(state.pos);
  };
}

function bubble(parent,uniforms) {
  const orb=new Mesh(new SphereGeometry(1,32,20),new ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      uniform mat4 toStage;
      varying vec3 point,eye,n;
      void main(){
        mat4 local=toStage*modelMatrix;
        point=(local*vec4(position,1.)).xyz;
        eye=(toStage*vec4(cameraPosition,1.)).xyz;
        n=normalize(mat3(local)*normal);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      ${pane}
      uniform float clock;
      varying vec3 n;
      void main(){
        clipGlass();
        float rim=1.-abs(dot(normalize(n),normalize(eye-point)));
        vec3 rainbow=.57+.43*cos(vec3(.5,2.6,4.7)+rim*6.+n.y*3.+clock);
        float glint=pow(max(0.,dot(normalize(n),normalize(vec3(-.48,.67,.61)))),72.);
        gl_FragColor=vec4(rainbow+glint,.076+.86*rim*rim+glint);
        #include <colorspace_fragment>
      }`,
  }));
  orb.visible=false; orb.renderOrder=3; parent.add(orb);
  const small=orb.clone();
  parent.add(small);
  return state=>{
    const t=state.phase, p=state.play;
    small.visible=false;
    if(p.kind==='bubbles') {
      orb.visible=small.visible=true;
      orb.position.copy(state.pos);
      orb.scale.setScalar(state.scale*state.size*(.151+.009*Math.sin(p.age*6))*ease(p.age/.71));
      small.position.copy(p.target);
      small.scale.setScalar(state.scale*(.039+.004*Math.sin(t*4))*ease(p.age*4)*(1-ease(p.hit/.4)));
      return;
    }
    if(state.mode==='perch' && state.sleepy>.63 && state.sky!==1){
      const a=state.time*2.83;
      orb.visible=true;
      orb.position.copy(state.pos);
      orb.position.y-=.009*state.scale;
      orb.position.z+=.068*state.scale;
      orb.scale.setScalar((.012+.009*Math.cos(a))*state.scale*ease((state.sleepy-.63)/.35));
      return;
    }
    orb.visible=state.mode==='festival' && state.finale==='bubble' && t>1.44 && t<4.69;
    if(!orb.visible)return;
    orb.position.copy(state.pos);
    orb.scale.setScalar(state.scale*(.69+.049*Math.sin(9*t))*ease((t-1.44)/.67)*(1+.24*ease((t-4.52)/.17)));
  };
}

function spiritLine(parent,uniforms) {
  const b=new Sculpt(), mat=enamel(uniforms);
  b.oval([0,0,0],[.081,.068,.066],0xb9ffe9);
  b.oval([0,-.019,.042],[.061,.037,.033],0xffeedc);
  for(const s of [-1,1]){
    b.oval([.036*s,.008,.054],[.017,.021,.014],0x20324b);
    b.oval([.036*s,.014,.067],[.005,.005,.005],0xffffff,LIGHT,[0,0,0],6);
    b.sweep([[.039*s,.038,0,.013],[.071*s,.089,0,.013],[.056*s,.092,0,.011],[.069*s,.117,0,0]],0xffd868,GOLD);
    b.oval([.08*s,.028,-.018],[.049,.017,.015],0xff997e,0,[0,0,.43*s],7);
  }
  b.sweep([[0,0,-.02,.034],[.172,.154,-.09,.041],[.25,-.121,-.158,.036],[.4,.036,-.21,.003]],0x7bf5db,LIGHT,8,19);
  b.oval([.408,.041,-.21],[.053,.022,.021],0xff976b,LIGHT,[0,0,.66],8);
  const group=new Group(); parent.add(group);
  const first=b.mesh(group,mat);
  group.add(first.clone(),first.clone());
  return (state,spine)=>{
    const p=state.play, younger=p.secret==='sibling', ancestors=p.celebration>0 && p.weather===3;
    const royal=state.finale==='spirits' && state.mode==='festival' && state.phase>1.2;
    group.visible=royal || younger || ancestors;
    if(!group.visible) return;
    for(const m of group.children) m.visible=royal || ancestors;
    if(younger && !royal && !ancestors){
      first.visible=true;
      first.position.copy(spine[53]);
      first.position.y+=.12*state.scale; first.position.z-=.059;
      first.rotation.set(.14,.37*Math.cos(state.time*2),.28*Math.sin(state.time*4));
      first.scale.setScalar(.54*p.discovery*state.scale);
      return;
    }
    for(let i=0;i<3;i++) {
      const m=group.children[i], a=state.time*3.7+i*2.1;
      if(ancestors && !royal){
        const u=(5.8-p.celebration)/5.8;
        m.position.set(1.65-3.3*u+.33*i,-.16+.33*Math.sin(2*a/3),-1.09-.42*i);
        m.rotation.set(.22,-.34,.22*Math.sin(a));
        m.scale.setScalar((1.34-i*.18)*Math.sin(u*Math.PI));
        continue;
      }
      m.position.copy(spine[13+i*15]);
      m.position.x+=.27*Math.sin(a); m.position.y+=.27*Math.cos(a); m.position.z-=.21;
      m.rotation.set(.16,.46*Math.cos(a),.33*Math.sin(a));
      m.scale.setScalar(ease((state.phase-1.2-i*.22)/.41)*state.opacity*state.scale);
    }
  };
}

export function festival(parent,uniforms) {
  const scatter=constellation(parent,uniforms), pop=bubble(parent,uniforms), spirits=spiritLine(parent,uniforms);
  return (state,spine)=>{scatter(state,spine);pop(state);spirits(state,spine);};
}

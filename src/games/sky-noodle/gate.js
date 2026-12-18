import { DoubleSide, Group, Mesh, PlaneGeometry, ShaderMaterial, Vector3 } from '@iwsdk/core';
import { gateCount } from './courses.js';
import { TAU, ease } from './flight.js';
import { Sculpt, GOLD, GLASS, LIGHT, enamel, pane } from './sculpt.js';

const axis=new Vector3(0,0,1);

// Both the gold and enamel rims are round tubes. All rings use the same
// metre-space transform as the disk used for scoring, including its tilt.
function rim(bright) {
  const b=new Sculpt(), p=new Vector3(),n=new Vector3();
  function tube(r,w,depth,c,finish) {
    b.grid(56,8,(u,h)=>{
      const a=TAU*u,t=-TAU*h;
      const x=Math.sin(a),y=Math.cos(a);
      n.set(x*Math.cos(t),y*Math.cos(t),Math.sin(t));
      p.set(x*r,y*r,depth).addScaledVector(n,w);
      b.vertex(p,n,c,finish,u,h);
    });
  }
  if(bright){
    tube(1,.065,0,0xffac23,GOLD);
    tube(.95,.017,.037,0xfff9aa,LIGHT);
    tube(1.106,.013,0,0xffdc74,GOLD);
  } else {
    tube(1,.041,0,0x399cad,GLASS);
    tube(.981,.013,.033,0xa0fff1,LIGHT);
  }
  for(let j=0;j<24;j++) {
    if(!bright && j%6)continue;
    const a=j*TAU/24,x=Math.sin(a),y=Math.cos(a);
    const r=j%6===0 ? .099:j%3===0 ? .048:.028;
    const d=bright?1.057:1;
    b.oval([d*x,d*y,0],[r,r*1.23,.061],0xffc249,GOLD,[0,0,-a],8);
    if(j%6===0) {
      b.oval([d*x,d*y,.052],[.059,.077,.033],bright?0x8bfffa:0xffdc71,LIGHT,[0,0,-a],8);
    }
  }
  return b.geometry();
}

function filigree() {
  const b=new Sculpt();
  for(const side of [-1,1]){
    for(let i=0;i<3;i++){
      const d=.26-i*.19;
      b.sweep([[side*1.02,d-.14,0,.031],[side*1.14,d-.11,.01,.104],
        [side*1.39,d+.06,.02,.053],[side*(1.48-.12*i),d+.23,0,.001]],0xffb431,GOLD,7,9,.56);
    }
    b.sweep([[side*.12,.99,0,.031],[side*.25,1.17,0,.057],
      [side*.42,1.07,0,.022],[side*.46,1.22,0,0]],0xffdc82,GOLD);
  }
  b.oval([0,1.18,.027],[.097,.155,.073],0xff745c,GLASS,[0,0,0],10);
  return b.geometry();
}

function glimmer(uniforms) {
  return new ShaderMaterial({
    uniforms:{...uniforms,impactAge:{value:-1},strength:{value:0}},
    transparent:true,depthWrite:false,side:DoubleSide,forceSinglePass:true,
    vertexShader:`
      uniform mat4 toStage;
      varying vec3 point,eye;
      varying vec2 xy;
      void main(){
        xy=position.xy;
        point=(toStage*modelMatrix*vec4(position,1.)).xyz;
        eye=(toStage*vec4(cameraPosition,1.)).xyz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      ${pane}
      uniform float clock, impactAge, strength;
      varying vec2 xy;
      void main(){
        clipGlass();
        float r=length(xy), d=abs(r-1.);
        if(impactAge>=0.) {
          // Two ripples leave the rim in the plane of the disk.
          float u=1.-impactAge;
          float offset=r-1.-.75*(1.-u*u);
          float crest=exp(-abs(offset)*29.);
          float wake=exp(-abs(offset+.15)*16.);
          vec3 tint=mix(vec3(.21,1.,.87),vec3(1.,.88,.34),smoothstep(-.14,-.03,offset));
          gl_FragColor=vec4(tint,(crest+.56*wake)*u*(.78+.41*strength));
        } else {
          float gleam=pow(max(0.,dot(xy,vec2(sin(clock*2.),cos(clock*2.)))/max(.01,r)),22.);
          float k=.47*exp(-d*6.)+.34*exp(-d*21.);
          float wave=fract(clock*.72);
          float ring=exp(-abs(r-.97+.51*wave)*43.)*sin(3.14159*wave);
          vec3 color=vec3(1.,.68+.29*gleam,.11+.56*gleam);
          color=mix(color,vec3(1.,.96,.69),strength*.81);
          gl_FragColor=vec4(color,k*(.78+gleam+.64*strength)+ring*.57);
        }
        #include <colorspace_fragment>
      }`,
  });
}

export function gate(parent,uniforms) {
  const mat=enamel(uniforms), gold=rim(true), mint=rim(false);
  const rings=Array.from({length:gateCount},()=>{
    const m=new Mesh(mint,mat); parent.add(m); return m;
  });
  const trim=new Group();
  parent.add(trim);
  trim.add(new Mesh(filigree(),mat));
  const glow=new Mesh(new PlaneGeometry(3.11,3.11),glimmer(uniforms));
  glow.renderOrder=4;
  trim.add(glow);
  const ripple=new Mesh(new PlaneGeometry(3.8,3.8),glimmer(uniforms));
  ripple.renderOrder=5;
  parent.add(ripple);
  const n=new Vector3();
  return s=>{
    glow.material.uniforms.strength.value=s.alignment;
    const hit=s.struck;
    ripple.visible=!!hit && s.time-hit.hit<.55;
    if(ripple.visible){
      ripple.material.uniforms.impactAge.value=(s.time-hit.hit)/.55;
      ripple.material.uniforms.strength.value=hit.precision;
      ripple.position.copy(hit.center);
      ripple.quaternion.setFromUnitVectors(axis,hit.normal);
      ripple.scale.setScalar(hit.radius);
    }
    for(const q of s.gates) {
      const m=rings[q.index], active=q===s.hoop;
      const since=s.time-q.hit;
      // Show the near stretch of the course, keeping the active
      // aperture legible against a deep sky. Both starts stay visible.
      const direction=s.direction || (s.hoop.index===0?1:-1);
      const ahead=((q.index-s.hoop.index)*direction+gateCount)%gateCount;
      const start=!s.direction && (q.index===0 || q.index===gateCount-1);
      const stacked=q.index<2 && s.hoop.index<2 && !active;
      m.visible=since<.42 || start || (ahead<=3 && !stacked);
      if(!m.visible)continue;
      m.geometry=active?gold:mint;
      m.position.copy(q.center);
      n.copy(q.normal);
      if(n.z<0)n.negate();
      m.quaternion.setFromUnitVectors(axis,n);
      // Scoring geometry stays fixed. Only spent rims spring out.
      const kick=active || since>.65?0:.13*Math.sin(since*26)*Math.exp(-7*since);
      m.scale.setScalar(q.radius*(1+kick));
      m.rotateZ((active ? .44:.096)*s.time+ease(since/.55)*Math.PI);
      if(active) {
        trim.position.copy(q.center);
        trim.quaternion.setFromUnitVectors(axis,n);
        trim.scale.setScalar(q.radius);
      }
    }
  };
}

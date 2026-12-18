import {
  Mesh, ShaderMaterial, Shape, ExtrudeGeometry, LatheGeometry, Path, Vector3,
} from '@iwsdk/core';
import { vertex, finish } from './sugar.js';
const lamps = `
  vec3 lamp(float i) {
    return i < -.5 ? vec3(.88,.15,1.) : (i > .5 ? vec3(1.,.56,.04) : vec3(.05,.96,1.));
  }
`;

function shelf(stage, chorus, clock, voices) {
  const s = new Shape(), x = 1.62, z = .512, r = .33;
  s.moveTo(-x+r,-z);
  s.lineTo(x-r,-z);
  s.absarc(x-r,-z+r,r,-Math.PI/2,0);
  s.lineTo(x,z-r);
  s.absarc(x-r,z-r,r,0,Math.PI/2);
  s.lineTo(-x+r,z);
  s.absarc(-x+r,z-r,r,Math.PI/2,Math.PI);
  s.lineTo(-x,-z+r);
  s.absarc(-x+r,-z+r,r,Math.PI,Math.PI*1.5);
  const base = new ExtrudeGeometry(s, { depth:.095, bevelThickness:.016, bevelSize:.016,
    bevelSegments:4, curveSegments:10 }).rotateX(-Math.PI/2);
  const brass = new ShaderMaterial({ uniforms:{chorus, time:clock, voices}, vertexShader:vertex, fragmentShader:`
    varying vec3 p, n, view;
    uniform float chorus, time;
    uniform vec3 voices;
    ${lamps}
    void main() {
      vec3 N=normalize(n), R=reflect(-normalize(view),N);
      float f=.55+.27*cos(9.*R.x+1.)+.17*sin(R.x*21.+2.)+.08*sin(R.x*41.);
      vec3 c=mix(vec3(.55,.16,.036),vec3(1.18,.81,.29),f);
      c+=vec3(.33,.36,.44)*smoothstep(.74,.93,f);
      c+=vec3(.85,.65,.42)*(smoothstep(.092,.111,p.y)+1.-smoothstep(-.012,.0,p.y));
      float glint = abs(p.y-.047+.016*sin(8.*p.x-7.*time));
      c+=vec3(.76,.51,.21)*chorus*exp(-glint*154.);
      if(p.y>.1108){
        vec2 d=vec2(p.x-clamp(floor(p.x+.5),-1.,1.),p.z);
        vec3 reflected=mix(lamp(-1.),lamp(0.),smoothstep(-.8,-.2,p.x));
        reflected=mix(reflected,lamp(1.),smoothstep(.2,.8,p.x));
        c=vec3(.18,.061,.21)+reflected*(.31+.45*exp(-abs(length(d)-.416)*11.));
        vec3 dx=p.x-vec3(-1.,0.,1.)+.21*R.x;
        float pool=dot(voices,exp(-dx*dx*13.));
        c+=pool*reflected*(.18+.32*exp(-abs(R.y-.19)*21.));
        c+=vec3(1.,.61,.41)*smoothstep(.496,.511,abs(p.z));
      }
      ${finish}
    }` });
  const platform = new Mesh(base,brass);
  platform.position.y = -.175;
  stage.add(platform);
}

function plinth(stage, index) {
  const profile = new Path();
  profile.moveTo(0,-.065);
  profile.lineTo(.435,-.065);
  profile.bezierCurveTo(.469,-.065,.469,0,.433,0);
  profile.lineTo(0,0);
  const mat = new ShaderMaterial({
    uniforms: { index: { value: index-1 }, energy: { value: 0 },
      hint:{value:0}, lift: { value: 0 }, spread: { value: 1 } },
    vertexShader:vertex, fragmentShader:`
      varying vec3 p, n, view;
      uniform float index, energy, lift, spread, hint;
      ${lamps}
      void main() {
        float r=length(p.xz);
        vec3 light=lamp(index);
        float edge=smoothstep(.12,.413,r);
        float band=exp(-abs(p.y+.011)*95.);
        vec3 c=mix(light*.5,light,edge)+vec3(.14,.055,.08);
        vec2 feet=vec2(abs(p.x),p.z)/spread-vec2(.225,.19);
        float contact=dot(feet,feet);
        float shadow=.73*exp(-105.*contact/(1.+lift*7.))+.7*exp(-r*r*14./spread);
        c*=1.-min(.91,shadow)*exp(-6.*lift);
        c+=vec3(.38,.34,.31)*band;
        c+=energy*(light*.27+vec3(.16))*edge;
        c+=vec3(.4,.37,.32)*exp(-abs(r-.402)*98.);
        c=mix(c,vec3(1.,.875,.285),hint*.74);
        c+=vec3(.24,.24,.16)*hint*exp(-59.*abs(r-.375));
        c*=.75+.25*smoothstep(-.061,-.032,p.y);
        ${finish}
      }`,
  });
  const pad = new Mesh(new LatheGeometry(profile.getPoints(9),64),mat);
  pad.position.x = index-1;
  stage.add(pad);
  return mat.uniforms;
}

export function platform(stage) {
  const voices={value:new Vector3()}, chorus={value:0}, clock={value:0};
  shelf(stage,chorus,clock,voices);
  const pads = [0,1,2].map(i => plinth(stage,i));
  return (t, players, show) => {
    clock.value=t;
    chorus.value = Math.max(show.blend,show.energy,show.buildup*.85);
    for (let i=0; i<3; i++) {
      const p = players[i];
      const hint=show.hint===i ? show.glow : 0;
      pads[i].hint.value=hint;
      voices.value.setComponent(i,p.song+p.release*.34+hint*.8);
      pads[i].energy.value = Math.max(p.song, p.near*.56) + chorus.value*.17 + show.beat*.12;
      pads[i].lift.value = p.hop;
      pads[i].spread.value = 1+.2*p.squish+.15*p.melt;
    }
  };
}

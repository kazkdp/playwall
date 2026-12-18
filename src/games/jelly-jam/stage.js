import {
  Mesh, PlaneGeometry, ShaderMaterial, Shape, ExtrudeGeometry, LatheGeometry, Path, Vector2, Vector3, Vector4,
} from '@iwsdk/core';
import { vertex, finish } from './sugar.js';
const lighting=[
  {light:[.39,.12,.56], velvet:[.55,.105,.64]},
  {light:[.31,.06,.53], velvet:[.69,.055,.47]},
  {light:[.065,.15,.39], velvet:[.12,.24,.65]},
];
import { curtains } from './curtains.js';

function velvet(parent, w, h, voices, chorus, stage, rig) {
  const material = new ShaderMaterial({
    uniforms: {
      size: { value: new Vector2(w,h) },
      radius: { value: Math.min(.05,.08*Math.min(w,h)) },
      time: { value: 0 },
      voices, chorus, ...rig,
      centres: { value: new Vector2(stage.position.x,stage.scale.x) },
    },
    vertexShader: vertex, fragmentShader: `
      varying vec3 p, n, view;
      uniform vec2 size;
      uniform vec2 centres;
      uniform vec3 voices, wash;
      uniform vec4 fx;
      uniform float radius, time, chorus;
      void main() {
        vec2 q=abs(p.xy)-size*.5+radius;
        float border=radius-length(max(q,0.))-min(max(q.x,q.y),0.);
        if(border<0.) discard;
        vec2 uv = p.xy/size+.5;
        float y=uv.y, x=abs(uv.x-.5);
        vec3 c = mix(wash*vec3(.83,.43,.86),.21*wash+vec3(.0,.019,.085),y);
        if (fx.z>.01) {
          vec2 tile=uv*vec2(28.,17.);
          float hue=dot(floor(tile),vec2(.73,1.67))+time*2.55;
          float mirror=1.-smoothstep(.17,.43,length(fract(tile)-.5));
          c+=fx.z*mirror*(.12+.12*cos(hue+vec3(0.,2.,4.)))*(.55+.45*sin(hue));
        }
        if (fx.w>.01) {
          float veil=abs(y-.57-.14*sin(uv.x*8.+.5*time));
          c+=fx.w*vec3(.045,.25,.19)*exp(-veil*6.)*(.67+.33*cos(110.*uv.x+time));
        }
        float beam=abs(x-.23*y-.047);
        c += vec3(.17,.096,.33)*exp(-beam*beam*68.)*(1.-y*y);
        c += vec3(.15,.087,.18)*exp(-abs(x-.33)*16.)*y;
        float drape=y-.62;
        float curtain=x-.431+(.184+.267*sign(drape))*pow(abs(drape),1.54)+.155*max(-drape,0.)-.051*fx.x;
        c*=1.-.47*exp(-abs(curtain)*31.);
        // The light follows the player. Each note has its own pool and
        // the three spots swing together when the missing voice joins in.
        float across = (p.x-centres.x)/centres.y;
        float sway = sin(time*3.2)*(.063+chorus*.26)*(1.-y);
        float swing = .89+.19*cos(time*2.9)*chorus;
        vec3 distanceToBeam = vec3(across+sway) - vec3(-1.,0.,1.)*mix(1.22,swing,y);
        vec3 rays = exp(-distanceToBeam*distanceToBeam*(3.+21.*y*y));
        vec3 power = rays*(.17+.8*voices+.38*chorus);
        float shaft=dot(power,vec3(.44,.61,.44))*smoothstep(.37,.98,y);
        c+=vec3(.053,.029,.11)*shaft*(1.+.54*cos(64.*across+sin(time)));
        c += (vec3(.32,.074,.27)*power.x + vec3(.043,.205,.23)*power.y +
              vec3(.34,.156,.048)*power.z)*(.48+.52*y);
        c += vec3(.26,.19,.13)*dot(power,vec3(1.))*pow(y,12.);
        float spot=length(vec2((abs(across)-swing)*.55,1.-y));
        c+=vec3(.61,.4,.14)*exp(-spot*29.)*(.52+chorus*.48);
        vec2 st = uv*vec2(31.,16.);
        vec2 cell=floor(st);
        float seed=fract(sin(dot(cell,vec2(17.1,61.9)))*2951.);
        vec2 pos=fract(st)-vec2(.23+.5*seed,.5+.28*cos(seed*150.));
        float rad=dot(pos,pos);
        c+=vec3(1.,.74,.32)*step(.84-.29*chorus,seed)*(.65+.35*sin(time*1.8+seed*501.))
            *(exp(-rad*410.)+.27*exp(-rad*28.))*(1.-smoothstep(-.12,.0,curtain));
        if(fx.y>.005) {
          // Small foil twists tumble behind the singers, in the backdrop pass.
          vec2 strip=uv*vec2(26.,8.);
          float h=fract(sin(floor(strip.x)*277.2)*431.1);
          strip.y+=time*(1.6+h)+24.*h;
          float phase=floor(strip.y)*13.71+39.*h;
          vec2 curl=fract(strip)-.5;
          curl.x+=.27*sin(time*2.+phase);
          float angle=time*3.4+phase;
          float cs=cos(angle), sn=sin(angle);
          curl=mat2(cs,sn,-sn,cs)*curl;
          float foil=1.-smoothstep(.06,.092,max(abs(curl.x)*(.64+.44*abs(cs)),abs(curl.y)*1.8));
          c=mix(c,vec3(.73)+.28*cos(vec3(.0,2.,4.)+phase),fx.y*foil);
        }
        c+=vec3(.87,.39,.43)*exp(-border*62.);
        c=mix(vec3(1.,.98,.84),c,smoothstep(.002,.004,border));
        ${finish}
      }`,
  });
  const backdrop = new Mesh(new PlaneGeometry(w,h),material);
  backdrop.position.z = -.012;
  parent.add(backdrop);
  return material.uniforms.time;
}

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

export function theatre(parent, w, h, stage) {
  const voices = {value:new Vector3()}, chorus = {value:0};
  const rig={ fx:{value:new Vector4()}, wash:{value:new Vector3(...lighting[0].light)},
    cloth:{value:new Vector3(...lighting[0].velvet)} };
  const tones=lighting.map(s=>({light:new Vector3(...s.light),cloth:new Vector3(...s.velvet)}));
  const clock = velvet(parent,w,h,voices,chorus,stage,rig);
  curtains(parent,w,h,clock,chorus,rig);
  shelf(stage,chorus,clock,voices);
  const pads = [0,1,2].map(i => plinth(stage,i));
  return (t, players, show) => {
    const fade=1-Math.exp(-6*(t-clock.value));
    clock.value=t;
    const fx=rig.fx.value;
    fx.x=show.buildup;
    fx.y=Math.max(show.party,show.cheer,show.rainbow*.91);
    fx.z+=((show.dive.act===1 ? 1 : 0)-fx.z)*fade;
    fx.w+=((show.dive.act===2 ? 1 : 0)-fx.w)*fade;
    rig.wash.value.lerp(tones[show.dive.act].light,fade);
    rig.cloth.value.lerp(tones[show.dive.act].cloth,fade);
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

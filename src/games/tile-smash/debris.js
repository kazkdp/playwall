import {
  Color, DoubleSide, IcosahedronGeometry, InstancedBufferAttribute, InstancedMesh, Matrix4,
  MeshBasicMaterial, OctahedronGeometry, ShaderMaterial, Vector3,
} from 'three';
import { JELLY, POP, LAVA, ICE, LIMIT, GOLD } from './formations.js';
import { fracture } from './fracture.js';
import { inside } from './geometry.js';
import { surface } from './tiles.js';

export const CAPACITY=LIMIT, MOTES=384;
const lifetime=1.18;
const random=Math.random;

// An instance carries eight independently tumbling solids. The GPU computes
// ballistic motion up to first contact, then a damped rebound and slide.
function shards(root,s,sheet,clock) {
  const material=new ShaderMaterial({
    ...inside,side:DoubleSide,uniforms:{sheet:{value:sheet},clock,
      floorY:{value:-s.roof+.045}},
    vertexShader:`
      attribute float finish;
      attribute vec2 pivot;
      attribute vec4 impact, motion;
      varying float cool;
      uniform float floorY;
      varying vec3 tint, N, V;
      varying vec2 st;
      varying float kind, facet;
      void main(){
        float t=impact.x;
        mat3 basis=mat3(instanceMatrix);
        vec3 home=instanceMatrix[3].xyz+basis*vec3(pivot,0.);
        cool=impact.w==3.?smoothstep(.06,.65,t):0.;
        vec2 away=pivot-impact.yz;
        float seed=fract(dot(pivot,vec2(33.2,13.7))+home.x);
        vec3 axis=normalize(vec3(away.y+.21,-away.x,.26+seed));
        float weight=clamp(.16/length(basis[0]),.56,1.3);
        float a=t*(6.+seed*12.)*weight;
        float c=cos(a), h=sin(a);
        mat3 spin=mat3(c)+mat3(0.,axis.z,-axis.y,-axis.z,0.,axis.x,axis.y,-axis.x,0.)*h
          +(1.-c)*outerProduct(axis,axis);
        vec3 v=vec3(away*(2.45+motion.w)*weight,.76-seed*1.38)+motion.xyz*.19;
        v.y+=.85+.55*seed;
        float land=(v.y+sqrt(v.y*v.y+19.6*max(0.,home.y-floorY)))/9.8;
        float u=min(t,land), rest=t-u;
        vec3 pos=home+v*(u+.38*rest)/(1.+.21*t);
        pos.y=home.y+v.y*u-4.9*u*u+max(0.,rest*(.32*(9.8*land-v.y)-4.9*rest));
        float k=1.-smoothstep(.63+seed*.23,1.18,t);
        pos.z=min(-.23,pos.z);
        vec3 q=basis*(position-vec3(pivot,0.));
        vec4 view=modelViewMatrix*vec4(pos+spin*q*k,1.);
        gl_Position=projectionMatrix*view;
        kind=impact.w;
        tint=instanceColor;
        facet=finish;
        st=position.xy+.5;
        N=normalMatrix*spin*basis*normal;
        V=-view.xyz;
      }`,
    fragmentShader:`
      ${surface}
      varying float cool;
      void main(){
        vec3 c=jewel();
        if(facet<0.) c=mix(c,kind==3.?vec3(1.,.2,.01):tint+.34, .38+.31*abs(normalize(N).x));
        gl_FragColor=vec4(mix(c,vec3(.11,.027,.04),cool),1.);
        #include <colorspace_fragment>
      }`,
  });
  return [0,1,2].map(i=>{
    const geo=fracture(i);
    for(const name of ['impact','motion'])
      geo.setAttribute(name,new InstancedBufferAttribute(new Float32Array(CAPACITY*4),4));
    const m=new InstancedMesh(geo,material,CAPACITY);
    // Compile the instanced-color shader even before the first fracture.
    m.setColorAt(0,new Color());
    m.frustumCulled=false;
    m.count=0;
    root.add(m);
    return m;
  });
}

export function debris(root,s,sheet,clock,sound) {
  const batches=shards(root,s,sheet,clock);
  const slots=Array.from({length:CAPACITY},()=>({t:null,age:0,land:0}));
  const motes=Array.from({length:MOTES},()=>({
    p:new Vector3(),v:new Vector3(),life:0,size:0,angle:0,kind:0,color:0,soft:false,spark:false,
  }));
  const matrix=new Matrix4(), color=new Color();
  const soft=new InstancedMesh(new IcosahedronGeometry(1,0),new MeshBasicMaterial({...inside}),MOTES);
  const chips=new InstancedMesh(new OctahedronGeometry(),new MeshBasicMaterial({...inside}),MOTES);
  soft.setColorAt(0,color);
  chips.setColorAt(0,color);
  soft.frustumCulled=chips.frustumCulled=false;
  root.add(soft,chips);
  let cursor=0, index=0, cooldown=0;
  function contact(t) {
    for(let i=0;i<4;i++) {
      const m=motes[index++%MOTES];
      m.p.set(t.x+t.u*t.w,t.y+t.v*t.h,t.z+t.d*.55);
      m.v.set(t.vx*.3+random()*3-1.5,t.vy*.36+random()*2,1.6);
      m.angle=random()*6; m.size=.006; m.life=.15;
      m.soft=false; m.spark=true; m.kind=t.kind; m.color=0xfffac9;
    }
  }
  function burst(t) {
    const round=t.kind===JELLY || t.kind===POP;
    if(!round) {
      const a=slots[cursor++%CAPACITY];
      a.t=t;
      a.age=0;
      a.land=.1+Math.sqrt(Math.max(0,t.y+s.roof)/4.9);
    }
    const count=(round?10:0)+Math.ceil((s.wave?6:14+3*t.force)*s.quality)+(t.kind===GOLD?16:0);
    for(let i=0;i<count;i++) {
      const m=motes[index++%MOTES];
      m.soft=round && i<10;
      m.spark=!m.soft && i%3===0;
      m.kind=t.kind;
      m.angle=random()*6;
      const x=random()-.5, y=random()-.5;
      m.p.set(t.x+x*t.w,t.y+y*t.h,t.z);
      m.v.set((x-t.u)*3+t.vx*.21,1.3+2*y+t.vy*.18,random()*2-.8+t.vz*.29);
      m.color=m.spark ? 0xfff7c1 : t.kind===LAVA ? 0xff6609 : t.color;
      m.size=m.soft ? s.size*(.09+random()*.12) : (m.spark?.006:.009+random()*.014);
      m.life=m.spark?.25+random()*.2:.74+random()*.45;
    }
  }
  function draw(dt) {
    cooldown-=dt;
    for(const m of batches) m.count=0;
    for(const a of slots) {
      if(!a.t) continue;
      const t=a.t;
      a.age+=dt;
      if(a.age>=lifetime) { a.t=null; continue; }
      if(a.age>=a.land && a.age-dt<a.land && cooldown<=0) {
        sound('clatter',t.x,t.kind);
        cooldown=.105;
      }
      const m=batches[t.pattern], attr=m.geometry.attributes;
      matrix.makeRotationY(t.yaw).scale(scale.set(t.w,t.h,t.d)).setPosition(t.x,t.y,t.z);
      m.setMatrixAt(m.count,matrix);
      m.setColorAt(m.count,color.setHex(t.color));
      attr.impact.setXYZW(m.count,a.age,t.u,t.v,t.kind);
      attr.motion.setXYZW(m.count++,t.vx,t.vy,t.vz,t.force);
    }
    soft.count=chips.count=0;
    for(const a of motes) {
      if((a.life-=dt)<=0) continue;
      a.v.multiplyScalar(Math.exp(-dt*.54));
      a.v.y-=dt*9.8;
      a.p.addScaledVector(a.v,dt);
      if(a.p.z>-.13) { a.p.z=-.13; a.v.z*=-.37; }
      if(a.p.y < -s.roof+a.size && a.v.y<0) {
        a.p.y=-s.roof+a.size;
        a.v.y*=a.soft?-.67:-.28;
        if(a.soft && cooldown<=0) {sound('clatter',a.p.x,a.kind); cooldown=.09;}
      }
      const m=a.soft ? soft : chips;
      const r=a.size*Math.min(1,4*a.life);
      const k=a.kind===JELLY ? 1+.3*Math.sin(23*a.life) : 1;
      matrix.makeRotationZ(a.angle+=dt*9);
      matrix.scale(scale.set(r*k,r*(a.spark?5:a.kind===ICE?2:1.24)/k,r));
      matrix.setPosition(a.p);
      m.setMatrixAt(m.count,matrix);
      m.setColorAt(m.count++,color.setHex(a.color).multiplyScalar(.88+.32*Math.sin(a.angle)));
    }
    for(const m of all) {
      if(!m.count) continue;
      m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true;
      if(m.geometry.attributes.impact) {
        m.geometry.attributes.impact.needsUpdate=m.geometry.attributes.motion.needsUpdate=true;
      }
    }
  }
  const all=[...batches,soft,chips], scale=new Vector3();
  return { burst, draw, contact };
}

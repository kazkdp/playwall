// One batch of stereo billboards. Sizes and trajectories are in metres,
// independent of Quest render resolution. No additional lights or bloom pass.
import {
  AdditiveBlending, Color, DynamicDrawUsage, InstancedBufferAttribute,
  InstancedMesh, Matrix4, PlaneGeometry, ShaderMaterial, Vector3,
} from '@iwsdk/core';
import { trunkRadius } from './tree-shape.js';
import { clearView, sway } from './vines.js';

const { sin, cos, PI, min, max } = Math;
const clamp = n => max(0,min(1,n));

export function createWisps(room, w,h, paths, flights, magic, space, valley, onBloom) {
  // 72 roaming, 12 flowers, 16 wing trails, 14 atmospheric and six
  // simultaneous corks with 14 tracers and one landing flash apiece.
  const capacity = 72+12+16+14+6*15;
  const geo = new PlaneGeometry(1,1);
  const style = new InstancedBufferAttribute(new Float32Array(capacity*3),3);
  geo.setAttribute('style',style.setUsage(DynamicDrawUsage));
  const mat = new ShaderMaterial({
    transparent:true, depthWrite:false, blending:AdditiveBlending,
    uniforms:{...magic, bounds:{value:[w,h]}},
    vertexShader:`
      attribute vec3 style;
      varying vec2 st;
      varying vec3 radiance;
      varying float kind;
      uniform vec2 bounds;
      void main() {
        vec3 centre = instanceMatrix[3].xyz;
        vec3 eye = (inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;
        vec4 p = modelViewMatrix*vec4(centre,1.);
        float size = min(instanceMatrix[0].x, max(.0,-p.z)*.19);
        if(centre.z<0.) {
          vec2 hit = mix(eye.xy,centre.xy,eye.z/max(.001,eye.z-centre.z));
          if(any(greaterThan(abs(hit)+.4*size,bounds*.5))) size=0.;
        }
        float a=style.z;
        st = mat2(cos(a),sin(a),-sin(a),cos(a))*(uv*2.-1.);
        radiance = instanceColor*style.x;
        kind = style.y;
        p.xy += position.xy*size;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec2 st;
      varying vec3 radiance;
      varying float kind;
      void main() {
        float r2=dot(st,st);
        if (r2>1.) discard;
        float halo = max(0.,exp(-4.7*r2)-.01);
        float core = 1.-smoothstep(.002,.023,r2);
        if (kind>.5) {
          vec2 q=abs(st);
          core+=max(0.,1.-min(q.x,q.y)*42.)*pow(1.-r2,5.);
        }
        float light=kind<-.5 ? halo : .21*halo+core;
        gl_FragColor=vec4(radiance+.4*core*step(-.5,kind),light);
        #include <colorspace_fragment>
        gl_FragColor.a *= min(1.,max(max(radiance.r,radiance.g),radiance.b));
      }`,
  });
  const mesh = new InstancedMesh(geo,mat,capacity);
  mesh.name='Window and room lights';
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.frustumCulled=false;
  room.add(mesh);
  const m=new Matrix4(), p=new Vector3(), c=new Color();
  const white=new Color(0xfff8ce), honey=new Color(0xffbf42), mist=new Color(0x9cefff);
  const mid=(w/2+trunkRadius(w))/2;
  const depth=space?.scanned ? min(1.25,space.z1*.63) : .84;
  const extent=paths.map(({side})=> {
    const limit = side<0 ? -space?.x0 : space?.x1;
    return space?.scanned ? min(w*.5+.7,limit-.035) : w*.5+.34;
  });
  const points=paths.flatMap(({crown,tassel,sill})=>
    [[crown,.66],[tassel,.89],[sill,.79]].map(([curve,start])=>({tip:curve.getPointAt(1),start})));
  const echoes=Array.from({length:6},()=>({age:10,from:new Vector3(),to:new Vector3(),colour:new Color()}));
  const chimney = new Vector3(...valley.chimney);
  const spray = new Vector3(...valley.spray);
  let cursor=0, lastChime=-1;
  function release(origin, hex, note) {
    const e=echoes[cursor++ % echoes.length];
    e.age=0;
    e.from.copy(origin);
    e.from.y+=.12;
    const side=origin.x===0 ? cursor%2 : Number(origin.x>0);
    const plant = paths[side];
    const growth = magic.growth.value;
    // Early completions travel to a growing tip. Later ones reach a full bloom.
    if (growth < .77) plant.crown.getPointAt(min(1,(growth+.19)/.66),e.to);
    else e.to.copy(points[side*3+1+cursor%2].tip);
    e.note=note;
    e.arrived=false;
    e.colour.setHex(hex);
  }

  let count=0;
  function light(at,colour,size,intensity,type=0,angle=0) {
    const safe = clearView(at,magic);
    if (safe*intensity<.01) return;
    m.makeScale(size,size,size).setPosition(at);
    mesh.setMatrixAt(count,m);
    mesh.setColorAt(count,colour);
    style.setXYZ(count++,intensity*safe,type,angle);
  }

  function update(t,colours) {
    count=0;
    const pulse=magic.pulse.value;
    // Wisps in the chimney draught and spray lifting from the pool.
    for(let i=0; i<7; i++) {
      const u=(t*.17+i/7)%1;
      p.copy(chimney);
      p.y+=.41*u;
      p.x+=u*(.14+.044*sin(t+5*u));
      p.z+=.082*u;
      light(p,white,.09+u*.25,.13*sin(u*PI),-1);
      const v=(t*.29+i/7)%1;
      p.copy(spray);
      p.x+=.23*sin(i*4.1+t*.54);
      p.y+=v*.18;
      p.z+=v*.25;
      light(p,mist,.31,.19*sin(v*PI),-1);
    }
    // Fireflies start in the valley, cross the sill and disperse on either
    // side. A few stay close to the frame, others travel out into the room.
    for(let i=0;i<72;i++) {
      const f=i*2.399963, side=i%2?1:-1;
      const u=(t*(.036+.012*sin(f))+i*.61803)%1;
      const travel=sin(u*PI*.68);
      const z=-.42+(.42+depth*(.58+.42*sin(f*7)))*travel;
      const x=mid+(extent[i%2]-mid)*travel*(.53+.39*cos(f*4.3))+.047*sin(f+t*.96);
      const y=h*(.18*cos(f*3.2)-.24+.59*u)+.082*sin(f+t*.93);
      p.set(side*max(x,.36*clamp((z+.06)/.16)),y,z);
      const k=sin(u*PI)*(.65+.45*sin(t*2.2+f)+.46*pulse);
      if(colours.length && i%3) c.setHex(colours[i%colours.length]);
      else c.copy(i%5?honey:white);
      light(p,c,.033+.035*(.5+.5*cos(f)),k,i%6===0?1:0,t*.31+f);
    }
    for(const {tip,start} of points) {
      p.copy(tip);
      sway(p,t,1);
      p.y-=.045;
      p.z+=.02;
      const bloom=clamp((magic.growth.value-start-.045)*15);
      c.copy(honey).lerp(magic.enchant.value,.38);
      light(p,c,.12,bloom*(.43+.12*sin(t*3+tip.x*8)+.34*pulse),-1);
      light(p,c,.048,bloom,1,t);
    }
    for(const f of flights) {
      if(f.size<.1)continue;
      for(let j=0;j<4;j++){
        p.copy(f.position);
        p.y-=.011+j*.012;
        p.x+=.014*sin(t*3+j)*j;
        p.z-=.019*j;
        light(p,f.side<0?mist:honey,.025,f.size*(.73-j*.15));
      }
    }
    // A travelling ribbon carries the completed colour from the cork into a bloom.
    for(const e of echoes) {
      if(e.age>=1.85) continue;
      if(e.age>=1.39 && !e.arrived) {
        e.arrived=true;
        if (t-lastChime>.24) {
          onBloom?.(e.to,e.note);
          lastChime=t;
        }
      }
      if(e.arrived) light(e.to,e.colour,.21,1-clamp((e.age-1.39)/.46),1,t);
      for(let j=0;j<14;j++){
        const u=clamp((e.age-j*.031)/1.39);
        const arc=sin(PI*u), a=t*7-j*.41;
        p.lerpVectors(e.from,e.to,u*u*(3-2*u));
        p.y+=arc*(.19+.039*cos(a));
        p.z+=arc*(.082+.035*sin(a));
        light(p,e.colour,.058-.0026*j,arc*(1.65-j*.072),j%4===0?1:0,a);
      }
    }
    mesh.count=count;
    mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=style.needsUpdate=true;
  }
  update(0,[]);
  return {
    release,
    reset() { for(const e of echoes) e.age=10; },
    update(dt,t,colours) {
      for(const e of echoes) e.age+=dt;
      update(t,colours);
    },
    dispose(){mesh.dispose();},
  };
}

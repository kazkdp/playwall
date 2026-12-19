import {
  Color, DoubleSide, DynamicDrawUsage, Float32BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry,
  Mesh, ShaderMaterial, Vector3,
} from '@iwsdk/core';
import { pane } from './sculpt.js';
import { TAU, crest, ease } from './flight.js';
import { handLights } from './thread.js';
import { brush } from './paint.js';
import { path } from './path.js';
import { gate } from './gate.js';
import { invitation, lights } from './trails.js';

const colors = [0xffbd47,0x6effec,0xff8da5,0xb0a7ff,0xfff1b3,0xff895d,0xffffff];
const poolSize = 640;
const yellow=[0xffce59,0xfff4bd,0xffffff];
const silver=[0x8cfaff,0xbcc4ff,0xffffff];
const temp = new Vector3(), ink = new Color();

// A single dynamic quad batch for motes, petals, sparks and firework trails.
// Alpha blending is safe over passthrough. Nothing posts to the renderer.
function sparks(parent,uniforms) {
  const dots=handLights();
  // Share one indexed quad. Every particle carries its centre, colour and
  // shape only once, and only the live prefix is uploaded on later frames.
  const geometry = new InstancedBufferGeometry();
  geometry.setIndex([0,1,2,2,3,0]);
  geometry.setAttribute('position',new Float32BufferAttribute([
    -1,-1,0, 1,-1,0, 1,1,0, -1,1,0,
  ],3));
  geometry.instanceCount=0;
  const attr = (key,size) => {
    const a = new InstancedBufferAttribute(new Float32Array(poolSize*size),size);
    geometry.setAttribute(key,a.setUsage(DynamicDrawUsage));
    return a;
  };
  const centre = attr('centre',3), paint = attr('paint',4), shape = attr('shape',4);
  const streams = [centre,paint,shape];
  const ranges=streams.map(()=>({start:0,count:0}));
  const mesh = new Mesh(geometry,new ShaderMaterial({
    transparent:true,depthWrite:false,uniforms,side:DoubleSide,forceSinglePass:true,
    vertexShader:`
      uniform mat4 toStage;
      uniform vec3 corridor;
      attribute vec3 centre;
      attribute vec4 paint, shape;
      varying vec4 tint;
      varying vec3 point,eye,style;
      void main(){
        float c = cos(shape.z), s = sin(shape.z);
        vec3 p = centre + vec3(mat2(c,s,-s,c)*(position.xy*shape.xy),0.);
        if(shape.w>5.5){
          // Tangential width and real Z length give each eye its
          // own perspective on streaks racing out of the distance.
          p=centre+vec3(vec2(s,-c)*position.x*shape.x,0.)-corridor*position.y*shape.y;
        }
        point = (toStage*modelMatrix*vec4(p,1.)).xyz;
        eye = (toStage*vec4(cameraPosition,1.)).xyz;
        style = vec3(position.xy,shape.w);
        tint = paint;
        gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      ${pane}
      varying vec4 tint;
      varying vec3 style;
      void main(){
        clipGlass();
        vec2 q = abs(style.xy);
        float r = length(q);
        float a = exp(-4.7*r*r);
        vec3 c = tint.rgb;
        if(style.z < .5) {
          float star = pow(max(0.,1.-sqrt(q.x)-sqrt(q.y)),.52);
          c = mix(c,vec3(1.),star);
          a = a*.65+star;
        } else if (style.z < 1.5) {
          a = 1.-smoothstep(.83,1.,r+style.x*style.y*.36);
          c *= .85+.23*style.y;
        } else if(style.z>5.5) {
          a=(1.-smoothstep(.05,1.,q.x))*(1.-q.y*q.y);
          c+=.8*pow(1.-q.x,4.);
        } else if(style.z>4.5) {
          // A hard cut and two triangular facets catch the light as it spins.
          a=1.-smoothstep(.86,1.,q.x+q.y);
          c*=mix(.55,1.2,step(0.,style.x));
          c=mix(c,vec3(1.,1.,.91),.81*step(.24,style.y-.58*style.x));
        } else if(style.z>3.5) {
          a=exp(-4.3*r*r);
        } else {
          a += .65*(1.-smoothstep(.14,.29,r));
        }
        gl_FragColor = vec4(c,min(1.,a*tint.a));
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 6; mesh.name = 'Flight sparks'; parent.add(mesh);
  const pool = Array.from({ length: 193 },()=>({p:new Vector3(),v:new Vector3(),life:0}));
  let cursor = 0, count = 0, timer = 0;
  function stamp(p,x,y,rot,kind,color,opacity) {
    if(count>=poolSize || opacity<=.003 || p.z>uniforms.limit.value) return;
    ink.set(color);
    centre.setXYZ(count,p.x,p.y,p.z);
    paint.setXYZW(count,ink.r,ink.g,ink.b,opacity);
    shape.setXYZW(count,x,y,rot,kind);
    count++;
  }
  function shower(p,n,size,life,speed,palette,heart=false,petal=false) {
    for(let i=0;i<n;i++) {
      const a = i*TAU/n, sn = Math.sin(a), cs = Math.cos(a);
      const s = speed*(heart?1:.44+Math.random()*.56);
      const f = pool[cursor++%pool.length];
      f.p.copy(p);
      f.v.set(heart?sn**3:sn,heart ? .8*cs-.31*Math.cos(2*a)-.15*Math.cos(3*a) : cs,(Math.random()-.57)*.85)
        .multiplyScalar(s);
      f.size = size*(.61+Math.random()*.72); f.life = f.total = life*(.66+Math.random()*.34);
      f.rot = a; f.c = palette[i%palette.length]; f.kind = petal?1:i%4===2?2:0;
    }
  }
  function shatter(q,scale){
    const force=1+.34*q.precision;
    for(let i=0;i<16;i++){
      const f=pool[cursor++%pool.length],a=TAU*i/16;
      temp.copy(q.right).multiplyScalar(Math.cos(a)).addScaledVector(q.up,Math.sin(a));
      f.p.copy(q.contact).addScaledVector(temp,.022*scale);
      f.v.copy(q.exit).multiplyScalar(.62+Math.random()*.61)
        .addScaledVector(temp,.32+.52*Math.random()).multiplyScalar(force*scale);
      f.kind=5; f.rot=a; f.c=(q.entry && !q.finish?silver:yellow)[i%3]; f.spin=(i%2?1:-1)*(9+19*Math.random());
      f.size=(.011+.010*Math.random())*scale*force;
      f.life=f.total=.31+.18*Math.random();
    }
  }
  const lanes=Array.from({length:132},(_,i)=>{
    const a=i*2.39996323, r=.61+1.55*((i*.371)%1);
    return {x:r*Math.cos(a),y:r*Math.sin(a),a,offset:(i*.618034%1)*14};
  });
  function streaks(s){
    const rush=s.rush,glass=uniforms.aperture.value.z;
    for(let i=0;i<lanes.length;i++){
      const line=lanes[i],z=(line.offset+rush.travel*1.67)%14-14;
      const light=ease((z+14)*.72)*ease(-z*.94)*rush.energy;
      temp.set(line.x,line.y,glass).addScaledVector(rush.axis,-z);
      stamp(temp,.014+.006*(i%3),.36+.12*(i%4)+.23*rush.energy,
        line.a,6,silver[i%3],light*.81);
    }
  }
  function tailSpark(p,scale) {
    shower(p,5,.015*scale,.29,.21,yellow);
  }
  function update(state,dt,spine) {
    const {time:t,pos:p,ceiling,sky,scale}=state;
    count=0;
    if(state.rush.active)streaks(state);
    else dots(state,dt,stamp);
    lights(state,stamp);
    // Carry a little of the rim light down the dragon, in sync with
    // the wind. Depth testing leaves the face and silhouette readable.
    const u=crest(state);
    if(u>=0 && u<1) {
      const index=u*(spine.length-1), i=Math.floor(index);
      temp.lerpVectors(spine[i],spine[i+1],index-i);
      const w=scale*(.126+.026*state.struck.precision);
      stamp(temp,w,w,0,4,0xffb52c,.58*(1-ease(u)));
    }
    for(const name of state.events) {
      if(name==='ring')shatter(state.struck,scale);
      if(name==='finish')shower(p,80,.025,1.34,.81,yellow);
      if(name==='perfect')shower(p,60,.022,.87,.67,colors);
      if(name==='chain')shower(p,15,.016,.59,.55,yellow);
      if(name==='breakout')shower(p,39,.024*scale,.54,.88,silver);
      if(name==='portal' && state.rush.breaking)shower(state.portal.point,46,.017*scale,.45,.96,silver);
      if(name==='lap')shower(p,71,.021,1.26,.49,silver,true);
      if(name==='sneeze'){
        temp.copy(p); temp.z+=.041*scale;
        shower(temp,44,.015,.96,.36,colors);
      }
    }
    timer-=dt;
    const trail=state.wind>.48;
    if(timer<=0 && state.opening>.2) {
      timer = Math.max(0,timer+.036);
      const f = pool[cursor++%pool.length];
      f.p.copy(trail?spine[3]:spine[spine.length-1]);
      f.v.set(Math.cos(t*27)*.039,.048+Math.sin(t*16)*.037,-.03);
      f.size = .013*scale; f.life=f.total=.76; f.rot=t;
      f.c = sky===3?0x5cffe3:colors[(state.count+Math.floor(t*10))%colors.length];
      f.kind = sky===2 ? 1 : sky===1 ? 2 : 0;
      if(trail) {
        f.life=f.total=.54;
        f.v.set(0,0,0); f.kind=3;
        f.c=0xb7fbff;
      }
    }
    for(let index=0;index<pool.length;index++) {
      const f=pool[index];
      if (f.life<=0) continue;
      f.life-=dt; if(f.kind!==3) f.v.y-=dt*(f.kind===5?2.35:.19); f.p.addScaledVector(f.v,dt);
      if (f.p.z>ceiling+.06) continue;
      const k = ease(f.life/f.total), r = f.size*(.33+k);
      if(f.kind===5){
        f.rot+=f.spin*dt;
        stamp(f.p,r*(.18+.38*Math.abs(Math.cos(f.rot))),r,f.rot,5,f.c,k);
        continue;
      }
      stamp(f.p,r,r,f.rot+t,f.kind===3?0:f.kind,f.c,k);
      if(f.kind===3) {
        const j=pool[(index+1)%pool.length];
        const d=f.p.distanceTo(j.p);
        if(j.kind===3 && j.life>0 && d<.085){
          temp.lerpVectors(f.p,j.p,.5);
          stamp(temp,d,.0025,Math.atan2(j.p.y-f.p.y,j.p.x-f.p.x),2,silver[1],.57*k);
        }
      }
    }
    geometry.instanceCount=count;
    for(let i=0;i<streams.length;i++){
      const stream=streams[i];
      ranges[i].count=count*stream.itemSize;
      stream.updateRanges[0]=ranges[i];
      stream.needsUpdate=true;
    }
  }
  return {update,tailSpark};
}


export function magic(parent,uniforms,capacity) {
  const draw=brush(parent,uniforms), ring=gate(parent,uniforms,capacity);
  const route=path(parent,uniforms);
  const hint=invitation(parent), particles=sparks(parent,uniforms);
  function update(state,dt,spine) {
    draw(state,spine);
    ring(state); route(state); hint(state); particles.update(state,dt,spine);
  }
  return {update,tailSpark:particles.tailSpark};
}

import {
  Color, DynamicDrawUsage, Float32BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry,
  Mesh, ShaderMaterial, Vector3,
} from '@iwsdk/core';
import { pane } from './sculpt.js';
import { TAU, crest, ease } from './flight.js';
import { handLights } from './thread.js';
import { brush } from './paint.js';
import { gate } from './gate.js';
import { invitation, lights } from './trails.js';

const colors = [0xffbd47,0x6effec,0xff8da5,0xb0a7ff,0xfff1b3,0xff895d,0xffffff];
const poolSize = 640;
const yellow=[0xffce59,0xfff4bd,0xffffff], ruby=[0xff1e52,0xffdd5e,0xff6981];
const rose=[0xff6c92,0xffc8b5,0xffdfdf], silver=[0x8cfaff,0xbcc4ff,0xffffff];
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
  const mesh = new Mesh(geometry,new ShaderMaterial({
    transparent:true,depthWrite:false,uniforms,
    vertexShader:`
      uniform mat4 toStage;
      attribute vec3 centre;
      attribute vec4 paint, shape;
      varying vec4 tint;
      varying vec3 point,eye,style;
      void main(){
        float c = cos(shape.z), s = sin(shape.z);
        vec3 p = centre + vec3(mat2(c,s,-s,c)*(position.xy*shape.xy),0.);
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
          float top=.57-.93*min(q.x,abs(q.x-.72));
          a=(1.-smoothstep(top-.06,top,style.y))*smoothstep(-.54,-.48,style.y)
             *(1.-smoothstep(.61,.69,q.x-.17*style.y));
        } else if(style.z>4.5) {
          float ray=cos(5.*atan(style.x,style.y));
          float edge=.49+.23*ray;
          a=1.-smoothstep(edge-.07,edge,r);
          c=mix(vec3(1.,.99,.8),c,smoothstep(.08,.49,r));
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
  function tailSpark(p,scale) {
    shower(p,5,.015*scale,.29,.21,yellow);
  }
  function update(state,dt,spine) {
    const {time:t,pos:p,ceiling,sky,scale}=state;
    count=0;
    dots(state,dt,stamp);
    lights(state,stamp);
    if(state.ghostPos){
      const ghost=state.ghostPos, w=.016*scale;
      stamp(ghost,w*2.3,w*2.3,0,4,0x59eaff,.52);
      stamp(ghost,w,w,0,2,0xe3ffff,.81);
    }
    for(let i=0;i<state.beads.length;i++){
      const bead=state.beads[i];
      if(bead.hit===t)shower(bead.pos,6,.012*scale,.27,.19,yellow);
      if(bead.taken || state.runState!=='running')continue;
      const active=state.hoop.index===bead.link.to;
      if(!active && state.hoop.index!==bead.link.from)continue;
      // Give stars at the far turn enough angular size to read in
      // stereo, while keeping nearby stars smaller than Pip's head.
      const distance=Math.min(2,Math.max(.72,bead.pos.distanceTo(state.eye)));
      const w=scale*distance*(.032+.004*Math.sin(4*t-1.2*i)), alpha=active?1:.46;
      stamp(bead.pos,w*1.6,w*1.6,0,4,0xffb72d,.58*alpha);
      stamp(bead.pos,w,w,.18*Math.sin(t*3+i),5,0xffc135,alpha);
    }
    if(state.newBest && state.runState==='finish' && state.finishAge>.58){
      const k=(state.finishAge-.58)/1.84;
      for(let i=0;i<16 && k<1;i++){
        temp.copy(state.eye);
        temp.x+=scale*Math.sin(i*6.7)*(.08+k*.19);
        temp.y+=scale*(.13+.08*Math.sin(i*2)-.46*k*k);
        temp.z=Math.max(uniforms.aperture.value.z+.02,temp.z-.59-.045*Math.cos(i));
        stamp(temp,.016*scale,.016*scale,.44*Math.cos(i+t*4),6,0xffd45e,ease(k*6)*(1-ease(k)));
      }
    }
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
      if(name==='ring'){
        const {contact,precision}=state.struck;
        const r=(.012+.005*precision)*scale;
        shower(contact,6+Math.round(4*precision),r,.39,.35,sky===2?rose:colors,false,sky===2);
      }
      if(name==='bullseye')shower(state.struck.contact,16,.02*scale,.43,.44,yellow);
      if(name==='ruby')shower(state.struck.contact,25,.025*scale,.68,.53,ruby);
      if(name==='bonk')shower(state.hoop.contact,13,.018*scale,.29,.28,rose);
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
      f.life-=dt; if(f.kind!==3) f.v.y-=dt*.19; f.p.addScaledVector(f.v,dt);
      if (f.p.z>ceiling+.06) continue;
      const k = ease(f.life/f.total), r = f.size*(.33+k);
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
    for(const stream of streams) {
      stream.clearUpdateRanges();
      if(count) {
        stream.addUpdateRange(0,count*stream.itemSize);
        stream.needsUpdate=true;
      }
    }
  }
  return {update,tailSpark};
}


export function magic(parent,uniforms,capacity) {
  const draw=brush(parent,uniforms), ring=gate(parent,uniforms,capacity);
  const hint=invitation(parent), particles=sparks(parent,uniforms);
  function update(state,dt,spine) {
    draw(state,spine);
    ring(state); hint(state); particles.update(state,dt,spine);
  }
  return {update,tailSpark:particles.tailSpark};
}

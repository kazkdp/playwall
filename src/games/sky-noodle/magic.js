import {
  Color, DynamicDrawUsage, Float32BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry,
  Mesh, ShaderMaterial, Vector3,
} from '@iwsdk/core';
import { pane } from './sculpt.js';
import { TAU, ease } from './flight.js';
import { festival } from './festival.js';
import { brush } from './paint.js';
import { wonders } from './wonders.js';
import { gate } from './gate.js';
import { trails, lights } from './trails.js';

const colors = [0xffbd47,0x6effec,0xff8da5,0xb0a7ff,0xfff1b3,0xff895d,0xffffff];
const poolSize = 640;
const rose=[0xff6c92,0xffc8b5,0xffdfdf], silver=[0x8cfaff,0xbcc4ff,0xffffff];
const axis = new Vector3(), temp = new Vector3(), ink = new Color();

// A single dynamic quad batch for motes, petals, sparks and firework trails.
// Alpha blending is safe over passthrough. Nothing posts to the renderer.
function sparks(parent,uniforms) {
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
        } else if(style.z>4.5) {
          float d=abs(r-.81);
          a=.59*exp(-d*11.)+.93*(1.-smoothstep(.019,.049,d));
          c+=vec3(.53,.45,.28)*(1.-smoothstep(.0,.035,d));
        } else if(style.z>3.5) {
          a=exp(-4.3*r*r);
        } else if(style.z>2.5) {
          float edge=length(vec2(q.x,style.y*1.38));
          float band=step(.59,q.y)*step(q.y,.71)*step(q.x,.5);
          float silk=1.-smoothstep(.87,1.,edge);
          vec3 gold=vec3(.81,.32,.043);
          c=mix(c,vec3(1.,.92,.52),a*1.3)*(.81+.19*cos(16.*style.x));
          c=mix(c,gold,band);
          float tassel=step(q.x,.09)*step(style.y,-.65);
          a=max(a,max(tassel,max(band,silk)));
        } else {
          a += .65*(1.-smoothstep(.14,.29,r));
        }
        gl_FragColor = vec4(c,min(1.,a*tint.a));
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 6; mesh.name = 'Pollen and stardust'; parent.add(mesh);
  const pool = Array.from({ length: 193 },()=>({p:new Vector3(),v:new Vector3(),life:0}));
  let cursor = 0, count = 0, timer = 0, burst = 0;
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
  return (state,dt,spine) => {
    const { time:t, pos:p, mode, ceiling, sky, scale } = state;
    count = 0;
    for (const name of state.events) {
      if(name===state.reward) {
        const blossom=name==='blossom';
        shower(p,blossom?71:36,.018,blossom?2:.89,.46,blossom?rose:name==='moon'?silver:colors,false,blossom);
      }
      if(name==='release') shower(p,24,.014,.88,.17,colors);
      if(name==='drop' || name==='seed') shower(state.butterfly,14,.011,.53,.15,colors);
      if(name==='gift') {
        temp.copy(state.guide); temp.y+=.056*scale;
        shower(temp,46,.014,1.45,.18,state.play.gift==='flower'?rose:colors,false,state.play.gift==='flower');
      }
      if(name==='pop') shower(p,82,.04,1.42,.79,silver);
      if (name==='bloom') {
        temp.copy(p); temp.z = Math.min(temp.z,-.12);
        const heart=state.finale==='heart';
        shower(temp,heart?66:44,.034,1.37,.77,heart?rose:state.finale==='aurora'?silver:colors,heart || burst++%4===3);
      }
      if (name==='sneeze'||name==='hiccup'||name==='purr') {
        temp.copy(p); temp.z += .047*scale;
        shower(temp,name==='sneeze'?45:14,.013,.94,name==='sneeze' ? .34 : .19,colors,name==='purr');
      }
    }
    timer -= dt;
    const recent=t-state.rewardTime;
    const trail=state.reward==='moon' && recent<3 || mode==='race';
    if(timer<=0 && state.opacity>.6 && state.opening>.2) {
      timer = Math.max(0,timer+.036);
      const f = pool[cursor++%pool.length];
      f.p.copy(trail?spine[3]:spine[spine.length-1]);
      f.v.set(Math.cos(t*27)*.039,.048+Math.sin(t*16)*.037,-.03);
      f.size = .013*state.size; f.life=f.total=.76; f.rot=t;
      f.c = sky===3?0x5cffe3:colors[(state.count+Math.floor(t*10))%colors.length];
      f.kind = sky===2 ? 1 : sky===1 ? 2 : 0;
      if(trail) {
        f.life=f.total=1.55;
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
      if(mode==='festival' && f.kind===2) {
        axis.copy(f.p).addScaledVector(f.v,-.041);
        stamp(axis,r*.58,r*1.56,-f.rot,2,f.c,k*.64);
      }
    }
    wonders(state,stamp);
    lights(state,stamp);
    if(sky===1 || sky===3) {
      const a=(t%8.81)/1.36;
      if(a<1) {
        temp.set(-2.1+4.68*a,.31-.68*a,-3.5);
        stamp(temp,.514,.013,-.145,2,0xb4f9ff,Math.sin(a*Math.PI));
        stamp(temp,.077,.077,t,0,0xffffff,Math.sin(a*Math.PI));
      }
    }
    for(let i=0;i<62;i++) {
      const l = i*31.71, z = -.12-(i%9)*.28, petal = sky===2 && i%2 || sky===0 && i%5===0;
      const h = ((l+t*(petal ? .078 : .029))%1);
      temp.set((Math.sin(l*1.7)+.07*Math.cos(t+l))*(.62-z*.8),(sky===3?h-.56:.44-h)*(.92-z*.85),z);
      const w = (.007-z*.005)*(petal?1.34:1);
      stamp(temp,w,petal?w*.55:w,t+l,petal?1:0,petal?0xff8e9e:sky===3?0x88fcff:0xffefbf,
        Math.sin(h*Math.PI)*(.66+.34*Math.sin(l+t*2)));
    }
    geometry.instanceCount=count;
    for(const stream of streams) {
      stream.clearUpdateRanges();
      if(count) {
        stream.addUpdateRange(0,count*stream.itemSize);
        stream.needsUpdate=true;
      }
    }
  };
}


export function magic(parent,uniforms) {
  const draw=brush(parent,uniforms), ring=gate(parent,uniforms);
  const road=trails(parent,uniforms), particles=sparks(parent,uniforms), show=festival(parent,uniforms);
  return (state,dt,spine) => {
    draw(state,spine);
    ring(state); road(state);
    show(state,spine); particles(state,dt,spine);
  };
}

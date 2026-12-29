import {
  BufferGeometry, Color, DoubleSide, DynamicDrawUsage, Float32BufferAttribute,
  InstancedMesh, Matrix4, Mesh, Quaternion, RingGeometry, ShaderMaterial,
} from '@iwsdk/core';
import { crossClip, lacquer, vec } from './craft.js';
import { REACH } from './chase.js';
import { clamp } from './math.js';
import { colors, GOLD, LIMIT } from './cast.js';

// Continuous twisted strips, all in one indexed draw. A longitudinal
// parameter, a cross-section coordinate and a strand number replace XYZ.
// Keep the mouth open so the last part of the swallow is always visible.
function stream(parent,base,start,end,u,v) {
  const pos=[],index=[],steps=64;
  for(let strand=0;strand<4;strand++) {
    for(let i=0;i<=steps;i++){
      const b=pos.length/3;
      pos.push(i/steps,-1,strand,i/steps,1,strand);
      if(i) index.push(b-2,b-1,b,b,b-1,b+1);
    }
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(pos,3));
  geometry.setIndex(index);
  const power=vec(),dye=new Color(),combo={value:0};
  const material=new ShaderMaterial({
    transparent:true,depthWrite:false,side:DoubleSide,forceSinglePass:true,
    uniforms:{...base,start:{value:start},end:{value:end},u:{value:u},v:{value:v},
      power:{value:power},dye:{value:dye},combo},
    vertexShader:`
      uniform mat4 glass;
      uniform vec3 start,end,u,v,power,dye;
      uniform float combo;
      uniform float clock;
      varying vec3 local,toEye,hue;
      varying vec2 strip;
      void main(){
        float f=position.x, side=position.y, id=position.z;
        float extra=step(1.5,id);
        float distanceScale=clamp(length(end-start),.1,1.);
        float turns=7.2+3.6*distanceScale;
        float phase=turns*f+power.z+id*2.77;
        float flare=.036+.061*distanceScale+power.x*.077-.024*power.y;
        float radius=(.039+f*flare)*(1.-.29*extra);
        float width=(.009+.005*power.y)*(1.-.48*f)*(.87+.13*sin(3.*phase+clock));
        vec3 radial=u*sin(phase)+v*cos(phase);
        vec3 center=mix(start,end,f)+radial*radius;
        vec3 eye=(glass*vec4(cameraPosition,1.)).xyz;
        // Differentiate the helix. Expand towards the screen-space normal
        // in each eye so ribbons remain visible even in a side-on sweep.
        vec3 tangent=end-start+radial*flare*(1.-.29*extra)
          +(u*cos(phase)-v*sin(phase))*turns*radius;
        vec3 across=cross(tangent,eye-center);
        if(dot(across,across)<.000001) across=radial;
        local=center+side*width*normalize(across);
        toEye=eye-local;
        vec3 mint=mix(vec3(.12,.78,.86),vec3(.69,1.,.86),step(.5,id));
        hue=mix(mint,dye+.27,power.y*.45);
        hue=mix(hue,vec3(1.,.63,.14),max(extra,step(3.,combo)*.81));
        if(combo>=5.) hue=.56+.43*cos(phase*.51+vec3(0.,2.094,4.189)+clock*3.);
        if(combo>=9.) hue+=.22;
        strip=vec2(side,(1.-smoothstep(.55,1.,f))*(1.-extra+extra*power.x));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(local,1.);
      }`,
    fragmentShader:`
      ${crossClip}
      varying vec3 hue;
      varying vec2 strip;
      void main(){
        clipGlass();
        float d=abs(strip.x);
        float core=1.-smoothstep(.05,.29,d);
        float soft=1.-smoothstep(.1,1.,d);
        gl_FragColor=vec4(hue+core*.32,strip.y*(.38*soft+.58*core));
        #include <colorspace_fragment>
      }`,
  });
  const obj=new Mesh(geometry,material);
  obj.frustumCulled=false;
  parent.add(obj);
  return {obj,power,dye,combo};
}

function ripples(parent,base) {
  const pool=Array.from({length:8},()=>({p:vec(),q:new Quaternion(),age:1,r:0,c:0}));
  const mat=lacquer(base,{cross:true,varyings:'varying float fade;',alpha:'fade',motion:`
    fade=length(instanceMatrix[2].xyz);
    p=(instanceMatrix*vec4(p,1.)).xyz;
    paint=instanceColor;details=vec3(0.,0.,1.);`});
  mat.transparent=true;
  mat.depthWrite=false;
  mat.forceSinglePass=true;
  const geo=new RingGeometry(.958,1,48);
  // The pooled ring material shares the same finish contract as the dust.
  geo.setAttribute('finish',new Float32BufferAttribute(new Float32Array(geo.attributes.position.count*3),3));
  const batch=new InstancedMesh(geo,mat,pool.length);
  batch.frustumCulled=false;
  batch.instanceMatrix.setUsage(DynamicDrawUsage);
  batch.setColorAt(0,white);
  batch.instanceColor.setUsage(DynamicDrawUsage);
  batch.count=0;
  parent.add(batch);
  const normal=vec(0,0,1),dir=vec(),scale=vec(),m=new Matrix4(),color=new Color();
  let next=0;
  function wave(p,kind,r,normalSource=p) {
    const a=pool[next++%pool.length];
    a.p.copy(p);
    a.q.identity();
    if(normalSource.dx!=null) a.q.setFromUnitVectors(normal,dir.set(normalSource.dx,normalSource.dy,normalSource.dz));
    a.r=r;a.c=colors[kind];a.age=0;
  }
  return {wave,update(dt){
    batch.count=0;
    for(const a of pool){
      if((a.age+=dt*3.6)>=1) continue;
      const size=a.r*(1-(1-a.age)**3);
      // Z carries opacity since the ring is planar in XY.
      m.compose(a.p,a.q,scale.set(size,size,1-a.age*a.age));
      batch.setMatrixAt(batch.count,m);
      batch.setColorAt(batch.count++,color.set(a.c).lerp(white,1-a.age));
    }
    batch.visible=batch.count>0;
    if(batch.visible){
      batch.instanceMatrix.needsUpdate=true;
      batch.instanceColor.needsUpdate=true;
    }
  },reset(){for(const a of pool) a.age=1;},dispose(){batch.dispose();}};
}

const white=new Color(0xffffff);

// Pooled confetti, tiny star glints, first crossings and the motes drawn
// into the nozzle share one batch. A star uses two perpendicular slivers.
export function airflow(parent,cast,base) {
  const b=cast();
  b.light=1;b.gloss=0;
  b.shard(0xffffff,0,0,0,1,1,1);
  const mat=lacquer(base,{cross:true,motion:`
    p=(instanceMatrix*vec4(p,1.)).xyz;
    paint*=instanceColor;`});
  const batch=new InstancedMesh(b.geometry(),mat,404);
  batch.frustumCulled=false;
  batch.instanceMatrix.setUsage(DynamicDrawUsage);
  batch.setColorAt(0,new Color());
  batch.instanceColor.setUsage(DynamicDrawUsage);
  batch.count=0;
  parent.add(batch);
  const scale=vec(),axis=vec(0,1,0),q=new Quaternion(),m=new Matrix4(),color=new Color();
  const particles=Array.from({length:168},()=>({p:vec(),v:vec(),life:0,max:0,c:0,star:false,gravity:0}));
  const trails=Array.from({length:LIMIT},()=>({id:-1,z:-1,next:0}));
  const along=vec(),start=vec(),end=vec(),u=vec(),v=vec(),tip=vec(),delta=vec();
  const right=vec(1,0,0);
  const ribbon=stream(parent,base,start,end,u,v),rings=ripples(parent,base);
  let next=0;
  function burst(p,kind,party=false) {
    const n=party?98:23;
    rings.wave(p,kind,party?.35:.118);
    for(let i=0;i<n;i++){
      const a=particles[next++%particles.length], angle=i*2.4;
      a.p.copy(p);
      a.v.set(Math.sin(angle),party?.6+Math.random():Math.cos(angle),Math.sin(angle*2.61)*.62);
      a.v.multiplyScalar((party?.9:.42)*(.59+Math.random()));
      a.life=a.max=(party?1.45:.35)*(.64+.36*Math.random());
      a.c=i%3===0?0xffe693:colors[party?i%6:kind];
      a.star=i%3===1;
      a.gravity=party?1.87:1.03;
    }
  }
  function streak(p,d,w,h,c) {
    q.setFromUnitVectors(axis,d.normalize());
    m.compose(p,q,scale.set(w,h,w));
    batch.setMatrixAt(batch.count,m);
    batch.setColorAt(batch.count++,color.set(c));
  }
  let lastKick=0;
  function update(dt,t,ray,s,frame) {
    batch.count=0;
    const on=!!ray?.on && (s.phase==='play'||s.phase==='attract');
    ribbon.obj.visible=on;
    if(s.kick>lastKick && frame?.visible) {
      // Twin exhaust ports on the pump, independent of nozzle direction.
      for(let i=0;i<12;i++){
        const a=particles[next++%particles.length], side=i%2?1:-1;
        a.p.set(side*.05,.064,.031).applyQuaternion(frame.quaternion).add(frame.position);
        a.v.set(side*.069,.22+.013*i,.069*Math.sin(i*4)).applyQuaternion(frame.quaternion);
        a.life=a.max=.166+i*.012;
        a.star=false;a.gravity=.16;a.c=i%3?0xbab3ff:0xaaf8ff;
      }
    }
    lastKick=s.kick;
    if(on) {
      start.copy(ray);
      along.set(ray.dx,ray.dy,ray.dz);
      const reach=REACH+.5*s.pressure;
      const length=ray.dz<-.1?clamp((start.z+.17)/(-ray.dz),.23,reach):reach;
      end.copy(start).addScaledVector(along,length);
      if(s.focus) end.lerp(s.focus,.83);
      along.subVectors(end,start);
      if(along.lengthSq()<.0001) along.set(ray.dx,ray.dy,ray.dz);
      along.normalize();
      u.crossVectors(along,Math.abs(along.y)>.94?right:axis).normalize();
      v.crossVectors(along,u);
      ribbon.combo.value=s.accent;
      ribbon.power.x=s.pressure;
      ribbon.power.y+=(s.load-ribbon.power.y)*(1-Math.exp(-dt*18));
      ribbon.power.z+=dt*(11+5*s.pressure+2*s.load);
      if(s.accent>=7 && s.pressure>.01) {
        for(let j=0;j<24;j++){
          const f=(1-(t*1.34+j/24)%1), a=f*14+t*18;
          const r=(.044+.23*f)*s.pressure;
          tip.lerpVectors(start,end,f).addScaledVector(u,r*Math.sin(a)).addScaledVector(v,r*Math.cos(a));
          streak(tip,delta.copy(u).multiplyScalar(Math.cos(a)).addScaledVector(v,-Math.sin(a)),.003,.026,j%2?0xffcc6a:0xd9fff8);
        }
      }
      if(s.focus) ribbon.dye.set(colors[s.focus.kind]);
      for(let i=0;i<37;i++){
        const f=1-((t*(1.68+i%5*.17)+i*.618)%1), a=i*2.39+f*5;
        const r=(.031+f*(.089+.089*s.pressure))*(.5+i%7*.09);
        tip.lerpVectors(start,end,f).addScaledVector(u,r*Math.sin(a)).addScaledVector(v,r*Math.cos(a));
        streak(tip,delta.subVectors(start,tip),.0018*(1-f*f),.01+f*.014,i%3?0x77ffe9:0xffe085);
      }
    }
    for(let i=0;i<LIMIT;i++) {
      const g=s.ghosts[i],saved=trails[i];
      if(!g.live) continue;
      if(saved.id!==g.serial){
        saved.id=g.serial;saved.z=-1;saved.next=0;
      }
      if(saved.z<0 && g.z>=0 && !g.exit) {
        tip.set(g.x,g.y,.002);
        rings.wave(tip,g.kind,g.r*1.58);
      }
      saved.z=g.z;
      if(g.reel || g.age<.82 || (g.kind!==GOLD && g.age>1.38)) continue;
      if((saved.next-=dt)>0) continue;
      saved.next=.049;
      const a=particles[next++%particles.length];
      a.p.set(g.x+g.r*.74*Math.cos(g.age*22),g.y-.48*g.r,g.z);
      a.v.set(.035*Math.sin(t*13),-.05,0);
      a.life=a.max=.38;
      a.c=g.kind===GOLD?0xffff98:colors[g.kind];
      a.star=true;a.gravity=.52;
    }
    for(const a of particles) {
      if((a.life-=dt)<=0) continue;
      const k=a.life/a.max,w=(a.max>.4?.009:.006)*k;
      a.p.addScaledVector(a.v,dt);
      a.v.y-=dt*a.gravity;
      if(a.star){
        streak(a.p,delta.set(.18,1,0),w*.55,w*2.64,a.c);
        streak(a.p,delta.set(1,-.18,0),w*.55,w*1.68,a.c);
      } else streak(a.p,delta.copy(a.v),w,w*2.67,a.c);
    }
    batch.visible=batch.count>0;
    batch.instanceMatrix.needsUpdate=true;
    batch.instanceColor.needsUpdate=true;
    rings.update(dt);
  }
  return {burst,update,tap:(wall,kind)=>rings.wave(wall.point,kind,.145,wall),reset(){
    for(const a of particles) a.life=0;
    for(const a of trails) a.id=-1;
    lastKick=0;rings.reset();
  },dispose(){batch.dispose();rings.dispose();}};
}

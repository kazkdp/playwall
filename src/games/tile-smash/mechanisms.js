import { Color, DoubleSide, InstancedMesh, Matrix4, Quaternion, ShaderMaterial, Vector3 } from 'three';
import { inside, metalSurface, solid, oct } from './geometry.js';
import { RAINBOW } from './formations.js';

export const TAU=2*Math.PI;
export function arc(r,z,start=0,span=TAU,n=40) {
  return Array.from({length:n+1},(_,i)=>{
    const a=start+span*i/n;
    return [r*Math.cos(a),r*Math.sin(a),z];
  });
}

export function band(g,r,inner,z,c,light=0,a=0,len=TAU,n=40) {
  g.strip(arc(r,z,a,len,n),arc(inner,z,a,len,n),c,light,false);
}

// One set of machined profiles per batch. Instance colour encodes gain
// of the recessed light channels separately from the titanium surfaces.
export function batch(root,profile,capacity) {
  const mesh=new InstancedMesh(profile.build(),new ShaderMaterial({
    ...inside,side:DoubleSide,vertexColors:true,
    vertexShader:`
      attribute float finish;
      varying vec3 rgb,n,eye,p;
      varying float glow;
      void main(){
        p=position;
        vec4 mv=modelViewMatrix*instanceMatrix*vec4(position,1.);
        n=normalize(normalMatrix*mat3(instanceMatrix)*normal);
        eye=-mv.xyz;
        rgb=color;
        glow=finish*instanceColor.r;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      ${metalSurface}
      void main(){
        vec3 c=metal()+rgb*glow;
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  }),capacity);
  const m=new Matrix4(),k=new Vector3(),c=new Color();
  mesh.frustumCulled=false;
  mesh.count=0;
  mesh.setColorAt(0,c);
  root.add(mesh);
  return {
    begin(){mesh.count=0;},
    put(x,y,z,w,h,d,angle,power=1,yaw=false) {
      if(typeof angle==='number') {
        if(yaw) m.makeRotationY(angle);
        else m.makeRotationZ(angle);
      } else m.makeRotationFromQuaternion(angle);
      m.scale(k.set(w,h,d)).setPosition(x,y,z);
      mesh.setMatrixAt(mesh.count,m);
      mesh.setColorAt(mesh.count++,c.setScalar(power));
    },
    end(){mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true;},
  };
}

function socket() {
  const g=solid();
  band(g,1,.77,0,0x12253c);
  band(g,.96,.91,.026,0xff8c00,1);
  band(g,.82,.76,.04,0xffed83,1);
  for(let i=0;i<6;i++) {
    const a=i*TAU/6;
    band(g,1.06,.91,.05,0x6684a7,0,a,.63,6);
    band(g,1.04,.95,.07,0x172039,0,a+.04,.55,6);
    band(g,1,.965,.08,0xffdf65,1,a+.08,.47,6);
    band(g,1.16,1.1,.11,0xffcf38,1.6,a+.28,.09,2);
  }
  return g;
}
function seed() {
  const g=solid();
  const diamond=(r,z)=>[[0,r,z],[-r*.71,0,z],[0,-r,z],[r*.71,0,z]];
  const rim=diamond(1,0), cut=diamond(.83,.19), heart=diamond(.42,.41);
  g.strip(diamond(.62,-.41),rim,0xd75201,.58);
  g.strip(rim,cut,0xffed76,1.26);
  for(let i=0;i<4;i++) {
    const j=(i+1)%4;
    g.tri(cut[i],cut[j],heart[i],i%2?0xff6f00:0xffbc00,.84);
    g.tri(heart[i],cut[j],heart[j],i%2?0xffd11f:0xff8900,1.11);
  }
  g.cap(heart,[0,0,.56],0xfff8aa,2.4);
  // Recessed cut lines split into a bright central spark.
  for(let i=0;i<4;i++) {
    const a=cut[i], b=heart[(i+1)%4];
    g.tri([a[0],a[1],.2],[b[0],b[1],.42],[b[0]+.023,b[1]+.018,.42],0xffee89,1.35);
  }
  return g;
}
function bar(c,light) {
  const g=solid(),a=oct(.5,.5,-.5,.1),b=oct(.47,.47,.5,.1);
  g.strip(a,b,0x47678c);
  g.cap(b,[0,0,.53],c,light);
  return g;
}

export function mechanisms(root,s) {
  const rings=batch(root,socket(),3), gems=batch(root,seed(),3);
  const cables=batch(root,bar(0xff9711,1),54);
  const bolts=batch(root,bar(0x74efff,1.2),100);
  const flipper=bar(0x385c84,0);
  for(const j of [-1,1]) {
    const lip=oct(.036,.425,.56,.02).map(([x,y,z])=>[x+.38*j,y,z]);
    flipper.cap(lip,[.38*j,0,.57],0x79eaff,1);
  }
  const panels=batch(root,flipper,4);
  const all=[rings,gems,cables,bolts,panels];
  const axis=new Vector3(1,0,0),dir=new Vector3(),q=new Quaternion();
  function beam(pool,x,y,z,u,v,w,r,light) {
    dir.set(u-x,v-y,w-z);
    const distance=dir.length();
    q.setFromUnitVectors(axis,dir.normalize());
    pool.put((x+u)*.5,(y+v)*.5,(z+w)*.5,distance,r,r,q,light);
  }
  return state=>{
    for(const b of all) b.begin();
    const r=s.size, time=s.age;
    for(const p of s.panels) panels.put(p.x,p.y,p.z,p.w,p.h,p.d,p.yaw,
      s.level===2?1.3:.34,true);
    for(const t of s.keys) {
      const k=Math.min(1,Math.max(0,(time-t.arrival)*5));
      const bright=.95+.23*Math.sin(time*4+t.index)+1.9*Math.exp(-((time-t.arrival-.25)**2)*104);
      const a=t.crack/t.duration;
      const size=r*.846*k*(1-.27*Math.sin(a*Math.PI));
      if(t.alive && k>0) {
        const front=t.z+(s.level===7?.11:0);
        rings.put(t.x,t.y,front,size,size,size,time*.71,bright+3*a);
        if(s.quality>.48) for(let j=0;j<4;j++) {
          const angle=j*TAU/4+time*1.8;
          const orbit=size*(1.14+.17*Math.sin(angle*3));
          const k=size*(.05+.025*Math.sin(time*5+j));
          cables.put(t.x+Math.cos(angle)*orbit,t.y+Math.sin(angle)*orbit,front+size*.27,k,k*1.64,k,angle,2);
        }
        gems.put(t.x,t.y,front+.1*size,size,size,size,.12*Math.sin(time*2),bright+4*a);
      }
      if(t.link>1.25 && !t.alive) continue;
      const u=t.x*.36,v=t.y*.36,w=s.star.z+.09;
      beam(cables,t.x,t.y,t.z-.02,u,v,w,r*.078,t.alive?.12:1.1);
      if(t.link<.62) for(let i=0;i<8;i++) {
        const f=Math.max(0,Math.min(1,t.link/.56-i*.024));
        const h=r*(.17-i*.016);
        cables.put(t.x+(u-t.x)*f,t.y+(v-t.y)*f,t.z+(w-t.z)*f,h,h,h,time*9,3);
      }
    }
    for(const t of s.tiles) {
      if(t.kind!==RAINBOW || t.beam>.65) continue;
      for(const sign of [-1,1]) {
        const length=t.beam/.052*sign;
        const d=t.vertical?0:length*s.dx, h=t.vertical?length*s.dy:0;
        beam(bolts,t.x+d*.65,t.y+h*.65,t.z,t.x+d,t.y+h,t.z,r*.11,2.3);
      }
    }
    if(s.level===7 && !s.wave && s.collected<3) {
      const h=r*(1.1+.088*Math.sin(4*time));
      bolts.put(0,0,-2.1,h,h,h,time*.41,2.1);
      bolts.put(0,0,-2.1,h,h,h,time*.41+.785,1.5);
      for(let j=0;j<14;j++) {
        const a=time*.28+j*TAU/14;
        beam(bolts,0,0,-2.14,Math.cos(a)*s.dx*4.5,Math.sin(a)*s.dy*3.1,-2.24,r*.04,1.3);
      }
    }
    if(s.level===3 || s.level===6) {
      for(const side of [-1,1]) for(const k of [-1,1]) {
        const x=side*(k>0?4.5:2.6)*s.dx;
        if(s.level===6) {
          bolts.put(x,0,-2.32,r*.085,7.5*s.dy,r*.14,0,.23);
        } else for(let j=0;j<12;j++) {
          const h=.14+.028*Math.sin(time*5+side);
          bolts.put(x,s.dy*(-5+j*h),-1.95,r*.71,r*.093,r*.11,j%2?.28:-.28,.36);
        }
      }
    }
    if(state.phase==='awaken' || state.phase==='charge') {
      for(let i=0;i<6;i++) {
        const a=i*TAU/6+time*4;
        const d=s.star.r*(1-state.orb.charge);
        const p=state.orb.p;
        beam(cables,Math.cos(a)*d,Math.sin(a)*d,s.star.z,p.x,p.y,p.z,r*.043,1.6);
      }
    }
    for(const b of all) b.end();
  };
}

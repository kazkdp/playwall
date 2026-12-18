import {
  Mesh, SphereGeometry, ShaderMaterial, Vector3, MeshBasicMaterial,
  TorusGeometry, InstancedMesh, Object3D, Color, CylinderGeometry,
} from '@iwsdk/core';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp } from './play.js';
import { gold, vertex, finish } from './sugar.js';
import { seat, capacity, originY, launcher, bankPoint, trajectory, arc } from './rides.js';

const palette=[[1,.22,.45],[.58,.92,.13],[.1,.67,1],[1,.56,.04],[.67,.27,1],[1,.27,.15]];
function dumpling(small=false) {
  const geo=new SphereGeometry(1,small?16:28,small?10:18), p=geo.attributes.position;
  for(let i=0;i<p.count;i++) {
    const y=p.getY(i), width=1.02-y*.18;
    p.setXYZ(i,p.getX(i)*width,y*.91,p.getZ(i)*width*.86);
  }
  geo.computeVertexNormals();
  const bits=[geo];
  for (const sign of [-1,1]) {
    bits.push(new SphereGeometry(1,small?7:12,small?5:8).scale(.235,.17,.26).translate(sign*.43,-.735,.34));
    bits.push(new SphereGeometry(1,small?7:12,small?5:8).scale(.22,.28,.22).rotateZ(sign*-.65).translate(sign*.92,-.07,.15));
  }
  bits.push(new SphereGeometry(1,8,6).scale(.195,.225,.17).translate(-.105,.9,0));
  return mergeGeometries(bits);
}

// One draw per passenger, with the feet, little top knot and hands joined.
// Faces are projected on the front hemisphere so they turn with the baby.
function passenger(parent,geometry,tint) {
  const mat=new ShaderMaterial({
    uniforms:{fruit:{value:new Vector3(...tint)}, joy:{value:0}, blink:{value:0}},
    vertexShader:vertex,fragmentShader:`
      varying vec3 p,n,view;
      uniform vec3 fruit;
      uniform float joy,blink;
      float disc(vec2 q,vec2 r) {
        float d=length(q/r);
        return 1.-smoothstep(.94-fwidth(d)*.56,1.+fwidth(d)*.56,d);
      }
      void main(){
        vec3 N=normalize(n), V=normalize(view);
        float fres=pow(1.-abs(dot(N,V)),2.);
        vec3 c=fruit*(.72+.23*N.y+.19*N.z)+vec3(.095,.017,.05);
        c+=vec3(.42,.68,.4)*max(0.,-N.y)*.66;
        c+=fres*vec3(.74,.75,.57);
        vec3 H=normalize(V+vec3(-.55,.72,.43));
        c+=vec3(.88,.88,.94)*pow(max(0.,dot(H,N)),46.);
        if(p.z>.28) {
          vec2 q=vec2(abs(p.x),p.y);
          vec3 ink=vec3(.165,.026,.161);
          c=mix(c,vec3(1.,.19,.37),.67*disc(q-vec2(.59,-.16),vec2(.18,.1)));
          vec2 a=q-vec2(.355,.075);
          a.y-=blink*(.048-5.5*a.x*a.x);
          c=mix(c,ink,disc(a,vec2(.123,.176-.14*blink)));
          c+=vec3(1.)*(1.-blink)*disc(a-vec2(-.035,.058),vec2(.045));
          vec2 m=q-vec2(0.,-.218+q.x*q.x*1.36);
          c=mix(c,ink,disc(m,vec2(.164,.052+.134*joy)));
          c=mix(c,vec3(1.,.46,.51),joy*disc(m+vec2(0.,.095),vec2(.103,.054)));
          c+=.83*disc(p.xy-vec2(-.45,.54),vec2(.105,.052));
        }
        ${finish}
      }`,
  });
  const mesh=new Mesh(geometry,mat);
  parent.add(mesh);
  return mesh;
}

// The parked passengers retain their original fruit colour and move with
// their own seat. Use a lighter version of the same mesh at this distance.
function audience(inside) {
  const geo=dumpling(true);
  const rows=capacity.map(n=>Array.from({length:n},()=>passenger(inside,geo,palette[0])));
  return (t,s)=>{
    rows.forEach((row,i)=>row.forEach((m,j)=>{
      const color=s.rows[i][j];
      m.visible=!!color;
      if (!color) return;
      const beat=t*3.1+i+j*1.7;
      const wave=s.screen==='celebrate' ? Math.max(0,Math.sin(t*10+j+i)) : 0;
      const newArrival=s.phase==='seat' && i===s.last && j===s.slot;
      const impact=newArrival ? Math.sin(s.age*21)*Math.exp(-6*s.age) : 0;
      const squash=impact*.42+.048*Math.sin(beat*2)-.11*wave;
      const size=i===1 ? .119 : .108;
      m.position.copy(seat(i,j,s.clock));
      m.position.y+=.117*wave-.054*squash;
      m.rotation.set(-.1,.19*Math.sin(beat)-.073*m.position.x,.094*Math.sin(beat));
      m.scale.set(size*(1+squash),size*(1-squash),size);
      const uniforms=m.material.uniforms;
      uniforms.fruit.value.fromArray(palette[color-1]);
      uniforms.joy.value=newArrival ? 1 : .27+wave*.73;
      uniforms.blink.value=clamp((Math.sin(t*2+i+j*3)-.947)*19);
    }));
  };
}

// Separate batches keep even the smallest part of a trail on the right
// side of the stencil. Animate all the sparks with two draw calls.
function particles(parent) {
  const trail=new InstancedMesh(new SphereGeometry(1,7,4),new MeshBasicMaterial({toneMapped:false}),32);
  trail.frustumCulled=false;
  parent.add(trail);
  for(let i=0;i<32;i++) trail.setColorAt(i,new Color([0xffed61,0xff89b8,0x93fff9,0xfffdee][i%4]));
  return trail;
}
function ring(parent,r,t,color) {
  const m=new Mesh(new TorusGeometry(r,t,7,40),new MeshBasicMaterial({color,toneMapped:false}));
  parent.add(m);
  return m;
}
export function passengers({inside,front},layout) {
  const geo=dumpling(), crowd=audience(inside);
  const near=passenger(front,geo,palette[0]), far=passenger(inside,geo,palette[0]);
  const roomDots=particles(front), parkDots=particles(inside), temp=new Object3D();
  const goal=ring(inside,.173,.017,0xfff070);
  const splash=ring(inside,.218,.014,0xa4fff6);
  splash.material.transparent=true;
  splash.material.depthWrite=false;
  const bumper=new Mesh(new CylinderGeometry(.222,.17,.091,22),gold());
  const spring=ring(front,.201,.033,0x54fafe);
  spring.rotation.x=-Math.PI/2;
  front.add(bumper);
  let crossed=-1, lastZ=0;
  const depth=.199+(layout.z-layout.glass)/layout.s;
  function dot({x,y,z},r,angle=0) {
    temp.position.set(x,y,z);
    temp.scale.set(r,angle ? 2.43*r : r,r);
    temp.rotation.z=angle;
    temp.updateMatrix();
    const batch=z>0 ? roomDots : parkDots;
    batch.setMatrixAt(batch.count++,temp.matrix);
    batch.instanceMatrix.needsUpdate=true;
  }
  function animate(t,s,players,sound) {
    crowd(t,s);
    near.visible=far.visible=goal.visible=bumper.visible=spring.visible=false;
    roomDots.count=parkDots.count=0;
    const ripple=clamp((t-crossed)/.337);
    splash.visible=ripple<1;
    splash.scale.setScalar(.57+1.3*ripple);
    splash.material.opacity=1-ripple;
    if(s.screen!=='play') return;
    const i=s.target, at=launcher(i,s.giant,depth), u=clamp(s.age/(s.duration||1));
    const phase=s.phase;
    if(phase==='seat') {
      const loc=seat(s.last,s.slot,s.clock);
      const v=clamp(s.age/.58);
      if(v<1) for(let k=0;k<24;k++) {
        const a=k*2.4;
        dot({x:loc.x+Math.cos(a)*.42*v,y:loc.y+(.38+.266*Math.sin(a))*Math.sin(v*Math.PI),
          z:loc.z+.17*Math.cos(k)},.017*Math.sin(v*Math.PI),a+v*5);
      }
      return;
    }

    let pos=at, size=s.giant?.219:.165, squash=0, spin=0, joy=.25;
    if(phase==='drop') {
      const first=s.filled===0;
      const f=first ? clamp((u-.27)/.73) : u;
      const from=first ? {x:-1,y:.85-originY,z:depth} : {...at,y:at.y+.294};
      pos=arc(from,at,Math.max(from.y,at.y+.32),f);
      size*=clamp(f*4);
      spin=.25*Math.sin(2*Math.PI*f);
    } else if(phase==='pass') {
      const to=launcher(s.next,false,depth);
      pos=arc(at,to,.43,u);
      spin=Math.sign(at.x-to.x)*.47*Math.sin(Math.PI*u);
      joy=1;
    } else if(phase==='ready' || phase==='squash') {
      const waiting=phase==='ready', j=players[i];
      const wobble=Math.sin(s.age*22)*Math.exp(-6*s.age);
      squash=waiting ? .24*wobble+.045*Math.sin(t*6) : .32*u;
      pos.x-=.03*j.glance;
      pos.y+=.016*Math.sin(t*6)-(waiting ? .055*wobble : .1*u);
      spin=.105*Math.sin(t*4);
      joy=s.practice && s.age<.55 ? .6+.38*Math.sin(s.age*26) : .16+.47*s.gold;
      if(!s.retry) {
        const to=seat(i,s.slot,s.clock);
        goal.visible=true;
        goal.position.copy(to);
        goal.position.z+=.125;
        goal.scale.setScalar(1.03+.091*Math.sin(t*8));
        if(waiting) for(let k=0;k<10;k++) {
          const v=.08+.82*(k+(t*2.65)%1)/10;
          const p=arc(pos,to,Math.max(.755,to.y+.056),v);
          dot(p,.011+.013*(k%3===0));
        }
      }
    } else if (phase==='flight') {
      pos=trajectory(s,at,u);
      const direction=i===2 ? 1 : -1;
      spin=direction*(s.perfect && !s.giant ? u*Math.PI*2 : .38*Math.sin(Math.PI*u));
      squash=-.14*Math.sin(2*Math.PI*u);
      joy=s.retry ? .1 : 1;
      if(!s.retry) {
        const r=i===1 ? .119 : .108;
        size=s.from ? r : size+(r-size)*u;
      }
      for(let k=0;k<12;k++) {
        const v=u-(k+1)*.022;
        if(v<0) break;
        const p=trajectory(s,at,v);
        p.y+=Math.sin(k*2+t*8)*.028;
        dot(p,(.039-.0027*k)*clamp((1-u)*6));
      }
      if(lastZ>0 && pos.z<=0) {
        splash.position.set(pos.x,pos.y,-.015);
        crossed=t;
        sound?.chime?.('glass',i);
      }
    }
    if(i!==2 && (phase==='ready' ? s.valid&&!s.gold : s.bank&&(phase==='squash'||phase==='flight'))) {
      const k=phase==='flight' ? Math.exp(-(((u-.438)*25)**2)) : 0;
      const p=bankPoint(i,s.cursor);
      bumper.visible=spring.visible=true;
      bumper.position.set(p.x,p.y-.141-.07*k,p.z);
      bumper.scale.set(1+k*.29,1-k*.51,1+k*.29);
      spring.position.copy(bumper.position);
      spring.scale.copy(bumper.scale);
    }
    lastZ=pos.z;
    const baby=pos.z>0 ? near : far;
    baby.visible=true;
    baby.position.copy(pos);
    baby.rotation.set(-.1,-.16*pos.x,spin);
    baby.scale.set(size*(1+squash),size*(1-squash),size*.96);
    baby.material.uniforms.fruit.value.fromArray(palette[s.color-1]);
    baby.material.uniforms.joy.value=joy;
    baby.material.uniforms.blink.value=clamp((Math.sin(t*2.6)-.96)*25);
  }
  animate.dispose=()=>{roomDots.dispose();parkDots.dispose();};
  return animate;
}

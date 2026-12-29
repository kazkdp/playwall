import {
  Color, DynamicDrawUsage, InstancedMesh, MeshBasicMaterial, MeshStandardMaterial,
  Object3D, SphereGeometry, CircleGeometry,
} from 'three';
import { CAPACITY, GOLD, CHILLI } from './pond.js';
import { PAINT, IVORY, BRASS } from './paint.js';
import { tubePosition } from './booth.js';

const TINT = [0x3572ff,0xff5ab4,0xffffe1,0x94f336,0xff8a21,0x893bff];
const SPARKS = 96;
function pool(root,geo,material,size) {
  const mesh = new InstancedMesh(geo,material,size);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.setColorAt(0,new Color());
  mesh.instanceColor.setUsage(DynamicDrawUsage);
  mesh.count = 0; mesh.frustumCulled = false;
  root.add(mesh);
  const dummy = new Object3D(), color = new Color();
  return {
    reset() { mesh.count = 0; },
    put(x,y,z,c,r,h=r,d=r,turn=0) {
      dummy.position.set(x,y,z);
      dummy.scale.set(r,h,d);
      dummy.rotation.set(turn,0,turn*.63);
      dummy.updateMatrix();
      mesh.setMatrixAt(mesh.count,dummy.matrix);
      mesh.setColorAt(mesh.count++,color.setHex(c));
    },
    flush() {
      mesh.visible = mesh.count>0;
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
    },
  };
}

export function beads(root) {
  const marbles = pool(root,new SphereGeometry(1,18,12),
    new MeshStandardMaterial({roughness:.23,metalness:.13}),CAPACITY);
  const scores = pool(root,new SphereGeometry(1,12,8),
    new MeshStandardMaterial({roughness:.28,emissive:0x492111}),53);
  const shadow = pool(root,new CircleGeometry(1,14).rotateX(-Math.PI/2),
    new MeshBasicMaterial({transparent:true,opacity:.28,depthWrite:false}),CAPACITY+4);
  const fx = pool(root,new SphereGeometry(1,7,5),new MeshBasicMaterial({toneMapped:false}),SPARKS+CAPACITY+36);
  const sparks = Array.from({length:SPARKS},()=>({
    time:0, x:0, y:0, z:0, vx:0, vy:0, vz:0, c:0, smoke:false,
  }));
  const tubes = PAINT.map((_,i)=>tubePosition(i));
  let cursor = 0;
  function burst(h,smoke) {
    const count = smoke ? 12 : 64;
    for (let j=0; j<count; j++) {
      const p = sparks[cursor++%SPARKS], a = j*2.4, speed = smoke ? .25 : .35+.15*Math.sin(j);
      p.smoke = smoke;
      p.x = h.x*(smoke ? h.nose.zLocal : .28);
      p.z = h.z*(smoke ? h.nose.zLocal : .28);
      p.y = smoke ? .068 : .183;
      p.time = smoke ? .42 : 1.12;
      p.vx = speed*Math.sin(a); p.vz = speed*Math.cos(a);
      p.vy = smoke ? .18+.04*(j%4) : .61+.14*(j%5);
      p.c = smoke ? IVORY : TINT[j%6];
    }
  }
  function draw(s,dt,t) {
    marbles.reset(); shadow.reset(); fx.reset(); scores.reset();
    for (let j=0; j<CAPACITY; j++) {
      const b = s.balls[j];
      if (!b.live) continue;
      const y = b.r+b.height, x = b.x, z = b.z;
      const gold = b.kind===GOLD, hot = b.kind===CHILLI;
      marbles.put(x,y,z,gold ? 0xffc20c : hot ? 0xff1517 : TINT[b.tint],b.r);
      shadow.put(x,.0016,z,0x063256,b.r*1.1,1,b.r*1.1);
      // A hard painted catchlight complements the room reflection.
      fx.put(x-b.r*.37,y+b.r*.8,z+b.r*.42,IVORY,b.r*.21);
      if (hot || gold) {
        for (let k=0; k<8; k++) {
          const u = (t*2.8+k*.125)%1, a = t*6+k*2.4;
          const r = gold ? .033 : .01;
          fx.put(x+r*Math.sin(a),y+(gold ? .03*Math.sin(a*2) : .012+.055*u),z+r*Math.cos(a),
            gold || u>.69 ? IVORY : k%2 ? BRASS : 0xff4c0c,.004*(1-u),.009*(1-u),.003,a);
        }
      }
    }
    for (let i=0; i<4; i++) {
      const h = s.hippos[i], tube = tubes[i], size = Math.min(.0124,.124/Math.max(1,h.score));
      const d = .225-.185*h.reach;
      shadow.put(h.x*d,.0017,h.z*d,0x063256,.069,1,.069);
      for (let j=0; j<h.score; j++) {
        scores.put(tube.x,.026+size*(1+2*j),tube.z,PAINT[i],.013,size,.013);
      }
    }
    if (s.fountain>0) {
      const radius = .036+.04*(1-s.fountain);
      for (let i=0;i<12;i++) {
        const a = i*Math.PI/6+t*4;
        fx.put(radius*Math.sin(a),.008,radius*Math.cos(a),BRASS,.004,.031*s.fountain,.004,a);
      }
    }
    for (let j=0;j<SPARKS;j++) {
      const p = sparks[j];
      if (p.time<=0) continue;
      p.time -= dt;
      p.x += p.vx*dt; p.z += p.vz*dt; p.y += p.vy*dt;
      if (p.smoke) {
        const r = .025*Math.sin(Math.PI*Math.max(0,p.time)/.42);
        fx.put(p.x,p.y,p.z,p.c,r);
      } else {
        p.vy -= 2.55*dt;
        if (p.y>0) fx.put(p.x,p.y,p.z,p.c,.005,.012,.002,j+t*13);
      }
    }
    marbles.flush(); shadow.flush(); scores.flush(); fx.flush();
  }
  return { burst,draw };
}

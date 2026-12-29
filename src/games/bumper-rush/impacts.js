import { BoxGeometry, Color, InstancedMesh, MeshBasicMaterial, Object3D } from 'three';
import { PALETTE, GOLD, IVORY, PI, paint } from './paint.js';
import { BADGES, buildCone } from './prizes.js';

const COLORS={gum:0xff48cf, glove:0xff3049, cones:0xff8121, block:0x35f5ff,
  land:0xb7bfed, jump:0x42fff4, turbo:0x54ffff, boost:0x24ddff};
const STRENGTH={win:94,barrel:15,boost:2,land:20,glove:14,cones:8,block:24};

// All bursts reuse a fixed pool. Only one set of traffic cones can be in
// flight at a time given the separation between encounters.
export function impacts(road,lane,depth) {
  const pose=new Object3D(), tint=new Color();
  const cone=paint();
  buildCone(cone,0,0,1);
  const cones=cone.mesh();
  const dust=paint();
  dust.ball(0xfff8dd,0,0,0,1,1,1,7,false);
  const puff=dust.mesh();
  const boxes=new InstancedMesh(new BoxGeometry(1,1,1),new MeshBasicMaterial({toneMapped:false}),160);
  const chips=new InstancedMesh(cones.geometry,cones.material,3);
  const clouds=new InstancedMesh(puff.geometry,puff.material,20);
  const batches=[boxes,chips,clouds];
  for (const mesh of batches) {
    mesh.frustumCulled=false;
    mesh.count=0;
    mesh.setColorAt(0,tint);
    road.add(mesh);
  }
  const bits=Array.from({length:160},()=>({
    kind:'',x:0,y:0,z:0,vx:0,vy:0,vz:0,size:0,color:0,life:0,duration:0,turn:0,
  }));
  let cursor=0,trail=0;
  function burst(type,x,y,z,color) {
    const n=STRENGTH[type]??18;
    for (let i=0;i<n;i++) {
      const b=bits[cursor++%bits.length], sign=i%2?1:-1, a=i*2*PI/n;
      b.x=x;b.y=y;b.z=z;
      b.kind=type;
      b.turn=a;
      b.vx=(Math.random()-.5)*.64;
      b.vy=.16+Math.random()*.57;
      b.vz=Math.random()*.6-.27;
      b.size=.005;
      b.duration=.28;
      b.color=i%2 ? color : IVORY;
      if (type==='win') {
        b.x=sign*.33;
        b.vx=-sign*Math.random()*.66;
        b.vy+=.35;
        b.vz=-Math.random()*.6;
        b.size=.011;
        b.duration=1.35;
        b.color=PALETTE[i%PALETTE.length];
      } else if (type==='rail') {
        b.vx=-Math.sign(x)*Math.abs(b.vx);
        b.vz+=.34;
        b.color=i%4?color:0x37808b;
      } else if (type==='ring') {
        b.x+=.119*Math.cos(a);
        b.y+=.119*Math.sin(a);
        b.vx=.22*Math.cos(a);
        b.vy=.22*Math.sin(a)+.17;
        b.vz=.49;
        b.size=.009;
        b.duration=.38;
      } else if (type==='boost') {
        b.x+=sign*.029;
        b.vx*=.28;
        b.vy*=.23;
        b.vz=.83;
        b.duration=.17;
      } else if (type==='cones' && i<3) {
        b.kind='cone';
        b.x+=(i-1)*.046;
        b.vx=(i-1)*.39;
        b.vy=.79+.12*i;
        b.vz=.22+.1*i;
        b.duration=.78;
        b.size=i===1 ? 1.14 : .75;
      } else if (type==='smash') {
        b.size=.015;
        b.duration=.51;
        b.vy+=.21;
        if(i%3===1) b.color=PALETTE[i%6];
      } else if (type==='barrel') {
        b.size=.012;
        b.duration=.62;
        b.vy+=.22;
        b.color=[0xac4526,0xffab46,0xde6c16,0x363248][i%4];
      } else if (type==='land' || type==='jump') {
        b.x+=.065*Math.cos(a);
        b.z+=.065*Math.sin(a);
        b.vx=.34*Math.cos(a);
        b.vz=.34*Math.sin(a)+.25;
        b.vy=.14+Math.random()*.17;
        b.size=.012+.014*Math.random();
        b.duration=.32;
      } else if (type==='rub' || type==='glove' || type==='block') {
        // A short fan of sparks points away from the actual point of contact.
        b.vx=.79*Math.cos(a);
        b.vy=.68*Math.sin(a)+.27;
        b.vz*=.44;
        b.duration=.19+.06*Math.random();
      }
      b.life=b.duration;
    }
  }

  function cue(type,s,index) {
    const c=s.cars[0], other=s.cars[index];
    const x=c.x*lane, z=-depth;
    if (type==='rail') {
      burst('rail',.349*s.railSide,.043,z,0x28223d);
    } else if (type==='rub') {
      burst(type,(c.x+other.x)*lane*.5,.05+c.lift,z-(other.d-c.d)*.5,c.boost?0x52ffff:GOLD);
    } else if (type==='pop') {
      burst('ring',other.x*lane,.11+other.lift,z-(other.d-c.d),0x67faff);
    } else if (type==='smack' || type==='squash') {
      burst('rub',other.x*lane,.09+other.lift,z-(other.d-c.d),GOLD);
    } else if (type==='pickup') {
      burst(type,x,.14,z,BADGES[s.item].color);
    } else if (type==='perfect' || type==='ring' || type==='miss') {
      burst(type,x,.08+c.lift,z,GOLD);
    } else if (type==='hammer' || type==='puncher' || type==='ball') {
      burst('glove',x,.08,z,type==='ball'?0x67f8ff:GOLD);
    } else if (type==='win') {
      burst(type,x,.21,z,GOLD);
    } else if (type==='jump' || type==='land') {
      burst(type,x,.017+c.lift,z,COLORS[type]);
    } else if (type==='super'||type==='rockets'||type==='turbo') {
      burst('turbo',x,.064+c.lift,z+.08,type==='turbo'?COLORS.turbo:GOLD);
    } else if (type==='smash' || type==='kick' || type==='skid') {
      burst('smash',x,.069,z,s.stain==='balloons'?0xff2994:GOLD);
    } else if (type==='block') {
      burst('block',x,.07+c.lift,z,COLORS.block);
    } else if (type==='barrel' || type==='gum' || type==='cones' || type==='glove') {
      const row=s.rows[c.next-1];
      burst(type,row.blocked*lane,.063,z,COLORS[type]);
    }
  }

  function draw(s,dt) {
    const c=s.cars[0];
    if (dt && s.phase==='racing' && c.boost && (trail-=dt)<=0) {
      burst('boost',c.x*lane,.051+c.lift,.102-depth,COLORS.boost);
      trail=.033;
    }
    for (const mesh of batches) mesh.count=0;
    for (const b of bits) {
      if (b.life<=0) continue;
      b.life-=dt;
      const u=1-b.life/b.duration, t=u*b.duration;
      const cone=b.kind==='cone', plank=b.kind==='barrel';
      b.vy-=(cone || plank ? 3.9 : 1.46)*dt;
      b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt;
      if ((cone || plank) && b.y<.034 && b.vy<0) {
        b.y=.034;
        b.vy*=-.36;
        b.vx*=.68;
      }
      if (b.life<=0 || b.y<0 || b.z>-.055 || b.z< -3.48 || Math.abs(b.x)>.48) {
        b.life=0;
        continue;
      }
      pose.position.set(b.x,b.y,b.z);
      pose.rotation.set(t*13,b.turn+t*9,t*18);
      const k=b.size*Math.min(1,(1-u)*3);
      let mesh=boxes;
      if (cone) {
        mesh=chips;
        pose.rotation.set(t*9,b.turn,t*11*Math.cos(b.turn));
        pose.scale.setScalar(k);
      } else if (b.kind==='land' || b.kind==='gum') {
        mesh=clouds;
        const r=b.kind==='land' ? k*(.6+u) : 2*k;
        pose.scale.set(r,r*.8,r);
      } else if (b.kind==='rub' || b.kind==='glove' || b.kind==='block') {
        pose.rotation.set(0,0,b.turn);
        pose.scale.set(k*(8-5*u),k*1.36,k);
      } else {
        pose.scale.set(k,k*(plank?4.1:2.65),k*(plank?.54:.38));
      }
      if (mesh.count>=mesh.instanceMatrix.count) continue;
      pose.updateMatrix();
      mesh.setColorAt(mesh.count,tint.setHex(cone?0xffffff:b.color));
      mesh.setMatrixAt(mesh.count++,pose.matrix);
    }
    for (const mesh of batches) {
      if (mesh.count) mesh.instanceColor.needsUpdate=mesh.instanceMatrix.needsUpdate=true;
    }
  }
  return {cue,draw};
}

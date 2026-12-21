import {
  BufferGeometry, Color, DoubleSide, Float32BufferAttribute, InstancedMesh,
  Object3D, OctahedronGeometry, PlaneGeometry, TorusGeometry
} from '@iwsdk/core';
import { canvasTex, glowPlane, sfx } from '../kit.js';
import { ink, mesh, paint, place, plane, TAU, windowed } from './craft.js';
import { BLUE, SHIELD_Z, powers } from './rink.js';
import { coin } from './table.js';

const palette=[0xff6925,0x32c687,0xe351ad,0x21b9f8,0x9961ff];
const tone=(f,peak,d=.14,at=0,f2=f)=>sfx.tone({type:'triangle',f,f2,peak,d,at});

export function sound(event,side) {
  switch(event) {
    case 'rail': tone(530,.095,.069,0,287); tone(1220,.04,.06); break;
    case 'hit':
      tone(side===BLUE?376:291,.17,.097,0,94); tone(915,.08,.075);
      sfx.noise({f:1930,f2:470,peak:.092,d:.078}); break;
    case 'crash':
      tone(208,.21,.32,0,54);
      sfx.noise({f:1500,f2:240,peak:.25,d:.36});
      for(let i=0;i<9;i++) {
        const f=246+Math.random()*565;
        tone(f,.109-i*.007,.09,i*.053,f*.53);
      }
      break;
    case 'power': [523,784,1046].forEach((f,i)=>tone(f,.083,.27,i*.06)); break;
    case 'rescue':
      [659,988,1318].forEach((f,i)=>tone(f,.077,.3,i*.081)); break;
    case 'champion':
      [523,659,784,1046,784,1046].forEach((f,i)=>tone(f,.093,.34,.91+i*.12)); break;
    case 'ward': tone(932,.1,.48,0,1396); break;
    case 'warp': tone(300,.065,.23,0,1110); break;
    case 'serve': tone(784,.06,.24); break;
    case 'win':
      (side===BLUE?[392,523,659,784,1046]:[523,493,440,392,523]).forEach((f,i)=>tone(f,.108,.43,.24+i*.14));
      break;
    case 'build': [349,440,523,698,880,1046].forEach((f,i)=>tone(f,.046,.3,i*.15)); break;
  }
}

function tokens(){
  const map=canvasTex(5*192,192,g=>{
    for (let i=0;i<5;i++) {
      g.save(); g.translate(96+192*i,96);
      function circle(x,y,r,c) {
        g.fillStyle=c; g.beginPath(); g.arc(x,y,r,0,TAU); g.fill();
      }
      circle(0,0,94,'#802e19'); circle(0,0,90,'#ffd465');
      circle(0,0,79,'#452044'); circle(0,0,74,'#'+palette[i].toString(16));
      g.fillStyle='#fffaeb'; g.strokeStyle='#fffbea'; g.lineWidth=9; g.lineCap='round';
      if (i===0) {
        g.beginPath(); g.moveTo(-6,-60); g.bezierCurveTo(47,-29,51,49,2,53);
        g.bezierCurveTo(-34,52,-54,17,-25,-21); g.quadraticCurveTo(0,5,-6,-60); g.fill();
        circle(0,25,17,'#ffbf25');
      } else if (i===1) {
        g.beginPath(); g.moveTo(0,-54); g.lineTo(47,-35); g.quadraticCurveTo(49,29,0,55);
        g.quadraticCurveTo(-49,29,-47,-35); g.closePath(); g.stroke();
        g.fillRect(-5,-26,10,48); g.fillRect(-22,-13,44,10);
      } else if (i===2) {
        for (let j=0;j<3;j++) {circle(0,-31,23,'#fff4bf');g.rotate(TAU/3);}
      } else if (i===3) {
        for(let j=0;j<6;j++) {
          g.rotate(TAU/6); g.beginPath(); g.moveTo(0,0); g.lineTo(0,-56);
          g.moveTo(-14,-43); g.lineTo(0,-30); g.lineTo(14,-43); g.stroke();
        }
      } else {
        for (const x of [-25,25]) {
          g.beginPath();g.ellipse(x,0,21,46,.32,0,TAU);g.stroke();
        }
      }
      g.restore();
    }
  });
  map.repeat.set(.2,1);
  return map;
}

// Two strips meet at each bank point. Keep the recent path, including the
// contact itself, instead of extrapolating the current velocity through a wall.
function ribbon(root,seam,behind) {
  const g=new BufferGeometry(), capacity=3*33;
  const pos=new Float32BufferAttribute(new Float32Array(capacity*12),3);
  const colors=new Float32BufferAttribute(new Float32Array(capacity*16),4);
  const index=[];
  for(let i=0;i<capacity;i++) {
    const a=4*i;index.push(a,a+1,a+2,a+2,a+1,a+3);
  }
  g.setAttribute('position',pos); g.setAttribute('color',colors); g.setIndex(index);
  const m=mesh(root,g,ink({vertexColors:true,transparent:true,depthWrite:false,side:DoubleSide}));
  m.frustumCulled=false;
  return balls=>{
    let n=0;
    for(const b of balls) {
      let prev=b;
      for(let i=b.trail.length-1;i>=0;i--){
        const p=b.trail[i], strength=1-(b.age-p.time)/.31;
        if (strength<=0) break;
        const here=prev.z<seam, there=p.z<seam;
        if (here!==behind && there!==behind) { prev=p; continue; }
        let start=prev, end=p;
        if (here!==there) {
          const cut={ x:prev.x+(p.x-prev.x)*(seam-prev.z)/(p.z-prev.z), z:seam };
          if (here===behind) end=cut; else start=cut;
        }
        const dx=end.x-start.x,dz=end.z-start.z,d=Math.hypot(dx,dz);
        if (d<.0001) { prev=p; continue; }
        const w=(b.heat>0?.048:.019)*strength/d;
        for(const q of [start,end]) for(const sign of [-1,1]) {
          pos.setXYZ(n,q.x+sign*dz*w,.018,q.z-sign*dx*w);
          colors.setXYZW(n++,1,b.heat>0?.135:.73,.036,strength);
        }
        prev=p;
      }
    }
    g.setDrawRange(0,n*1.5); pos.needsUpdate=colors.needsUpdate=true;
  };
}

function shade(root,behind) {
  const map=canvasTex(64,64,g=>{
    const fade=g.createRadialGradient(32,32,9,32,32,32);
    fade.addColorStop(0,'#22203eb5'); fade.addColorStop(1,'#11224700');
    g.fillStyle=fade; g.fillRect(0,0,64,64);
  });
  const shadows=place(root,new InstancedMesh(new PlaneGeometry(1,1),ink({map,transparent:true,depthWrite:false}),8));
  shadows.frustumCulled=false;
  const cursor=new Object3D();
  cursor.rotation.x=-Math.PI/2;
  return (s,balls,seam)=>{
    let n=0;
    function draw(o,size) {
      if ((o.z<seam)!==behind) return;
      cursor.position.set(o.x+.017,.003,o.z+.011);
      cursor.scale.setScalar(size); cursor.updateMatrix();
      shadows.setMatrixAt(n++,cursor.matrix);
    }
    draw(s.blue,.542); draw(s.red,.477);
    for (const b of balls) draw(b,.274);
    for (const tower of s.towers) if (tower.up) draw(tower,.594);
    shadows.count=n; shadows.instanceMatrix.needsUpdate=true;
  };
}

function sparks(root) {
  const max=112, p=[], cursor=new Object3D(), color=new Color();
  const shards=place(root,new InstancedMesh(new OctahedronGeometry(1),ink(),max));
  shards.frustumCulled=false;
  return {
    burst(o,count,hue) {
      for(let i=0;i<count && p.length<max;i++){
        const a=Math.random()*TAU, v=(count>16?1.25:.5)*Math.random();
        p.push({x:o.x,z:o.z,y:count>20?.13:.04,vx:v*Math.sin(a),vz:v*Math.cos(a),vy:.29+v,
          life:(.16+Math.random()*.44)*(count>16?1:.58),hue:i%4===0?0xffffff:hue});
      }
    },
    tick(dt){
      let n=0;
      for(let i=p.length-1;i>=0;i--) {
        const q=p[i]; q.life-=dt;
        if (q.life<0) {p.splice(i,1);continue;}
        q.x+=q.vx*dt; q.z+=q.vz*dt; q.y+=q.vy*dt; q.vy-=3.7*dt;
        cursor.position.set(q.x,q.y,q.z);
        cursor.rotation.set(q.vz*5,q.life*6,-q.vx*4);
        const r=Math.min(.02,.078*q.life);
        cursor.scale.set(r*.65,r*2,r*.65); cursor.updateMatrix();
        shards.setMatrixAt(n,cursor.matrix); shards.setColorAt(n++,color.set(q.hue));
      }
      shards.count=n; shards.instanceMatrix.needsUpdate=true;
      if(n) shards.instanceColor.needsUpdate=true;
    }
  };
}

function enchantments(root,side) {
  const barrier=plane(root,2,.166,ink({color:paint(side),transparent:true,opacity:.58,side:DoubleSide,depthWrite:false}),
    0,.083,SHIELD_Z*side);
  const edge=plane(root,2,.014,ink({color:0xd4fffb,side:DoubleSide}),0,.16,SHIELD_Z*side);
  const ice=mesh(root,new OctahedronGeometry(.205,1),
    ink({color:0x43eaff,transparent:true,opacity:.52,depthWrite:false,wireframe:true}));
  return (b,t)=>{
    barrier.visible=edge.visible=b.shield>0;
    barrier.material.opacity=.45+Math.sin(t*9)*.14;
    ice.visible=b.ice>0; ice.position.set(b.x,.103,b.z);
    ice.rotation.y=t*.87;
  };
}

export function magic(near,far,seam) {
  const coins=Array.from({length:3},()=>coin(near));
  const glints=coins.map(()=>place(near,glowPlane(.355,0xffbd24,.77)));
  const map=tokens();
  const token=plane(far,.254,.254,ink({map,alphaTest:.45,side:DoubleSide}));
  const halos=[0x632aff,0xec00f9].map(c=>{
    const ring=mesh(near,new TorusGeometry(.157,.023,7,28),ink({color:c}));
    mesh(ring,new TorusGeometry(.127,.007,6,28),ink({color:0xffefd4}));
    return ring;
  });
  const shadows=[shade(near,false),shade(far,true)];
  const blue=enchantments(near,BLUE),red=enchantments(far,-BLUE);
  const dust=[sparks(near),sparks(far)];
  const flash=[place(near,glowPlane(.8,0xffb529)),place(far,glowPlane(.8,0xffb529))];
  flash.forEach(m=>{ m.visible=false; m.rotation.x=-.55; });
  const paths=[ribbon(near,seam,false),ribbon(far,seam,true)];
  const burst=(o,n,c)=>dust[Number(o.z<seam)].burst(o,n,c);
  return {
    event(e,o,side){
      if (e==='rescue') {
        burst(o,52,0x48edff);
        flash[0].material.color.set(0x44deff);
        flash[0].position.set(o.x,.18,o.z-.105);
        flash[0].material.opacity=1;
        flash[0].visible=true;
      }
      if (e==='crash') {
        const f=flash[Number(o.z<seam)];
        f.material.color.set(0xffb529);
        f.position.set(o.x,.144,o.z+.12);
        f.material.opacity=1;
        f.visible=true;
        burst(o,62,0xffbc25);
      }
      if (e==='rail' || e==='hit') burst(o,7,0xffc73d);
      if (e==='power'||e==='warp'||e==='ward') burst(o,18,palette[powers.indexOf(side)]??0x56faff);
      sound(e,side);
    },
    update(s,dt,t) {
      const balls=s.phase==='serve'||s.phase==='rally' ? s.balls : [];
      coins.forEach((m,i)=>{
        const b=balls[i], glow=glints[i]; glow.visible=m.visible=!!b;
        if(!b)return;
        windowed(m.material,b.z<seam);
        m.position.set(b.x,0,b.z);
        windowed(glow.material,b.z<seam);
        glow.position.set(b.x,.01,b.z);
        glow.material.color.set(b.heat>0?0xff500c:0xffcc53);
        glow.rotation.x=-Math.PI/2;
        const pulse=s.phase==='serve' ? 1.32+.3*Math.sin(t*6) : 1;
        glow.scale.setScalar(pulse);
        m.rotation.y=t*(b.heat>0?10:3);
        m.material.emissive.set(b.heat>0?0xff3300:0x994500);
        if (b.heat>0 && dt>0) burst(b,1,0xff6114);
      });
      for(const shade of shadows) shade(s,balls,seam);
      blue(s.blue,t); red(s.red,t);
      token.visible=!!s.pickup;
      if (s.pickup) {
        map.offset.x=powers.indexOf(s.pickup.kind)/5;
        token.position.set(s.pickup.x,.119+.025*Math.sin(t*5),s.pickup.z);
        token.rotation.set(-.65,.45*Math.sin(t*3),0);
      }
      halos.forEach((m,i)=>{
        m.visible=!!s.gates;
        if(s.gates){
          const o=s.gates.ends[i];
          m.position.set(o.x,.019,o.z);
          m.rotation.x=-Math.PI/2;
          m.scale.setScalar(1+.08*Math.sin(t*7));
          for(const piece of [m,...m.children]) windowed(piece.material,o.z<seam);
        }
      });
      for(const bank of dust)bank.tick(dt);
      for (const f of flash) {
        if (f.visible && (f.material.opacity-=dt*2.7)<=0) f.visible=false;
      }
      for(const path of paths) path(balls);
    }
  };
}

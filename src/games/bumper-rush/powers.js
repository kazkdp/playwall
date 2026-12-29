import { BoxGeometry, Color, InstancedMesh, MeshBasicMaterial, Object3D, Vector3, SphereGeometry, Quaternion } from 'three';
import { ITEMS, bubbleLift, target } from './arsenal.js';
import { PI, GOLD, RED, INK, IVORY } from './paint.js';
import { toy } from './toys.js';

const ease=x=>x*x*(3-2*x);
const clamp=x=>Math.max(0,Math.min(1,x));
const up=new Vector3(0,1,0);

export function powers(road,lane,depth) {
  const models={}, batches=[], tint=new Color(), pose=new Object3D();
  function pool(geometry,material,n) {
    const mesh=new InstancedMesh(geometry,material,n);
    mesh.count=0;
    mesh.frustumCulled=false;
    batches.push(mesh);
    road.add(mesh);
    return mesh;
  }
  for(const key of ITEMS) {
    const m=toy(key);
    models[key]=pool(m.geometry,m.material,6);
  }
  const mat=new MeshBasicMaterial({toneMapped:false});
  const bars=pool(new BoxGeometry(),mat,176), balls=pool(new SphereGeometry(1,7,5),mat,80);
  const glass=pool(new SphereGeometry(1,20,12),new MeshBasicMaterial({
    color:0x50dcff,transparent:true,opacity:.29,depthWrite:false,toneMapped:false,
  }),6);
  bars.setColorAt(0,tint);
  balls.setColorAt(0,tint);
  const dir=new Vector3(), orient=new Quaternion();
  function stamp(mesh,color) {
    if (pose.position.z>-.044 || pose.position.z< -3.54) return;
    pose.updateMatrix();
    if (color!==undefined) mesh.setColorAt(mesh.count,tint.setHex(color));
    mesh.setMatrixAt(mesh.count++,pose.matrix);
  }
  function put(key,x,y,z,k,rx=0,ry=0,rz=0,sy=k) {
    pose.position.set(x,y,z);
    pose.rotation.set(rx,ry,rz);
    pose.scale.set(k,sy,k);
    stamp(models[key]);
  }
  function ball(x,y,z,r,color) {
    pose.position.set(x,y,z);
    pose.scale.setScalar(r);
    stamp(color===undefined?glass:balls,color);
  }
  function line(x,y,z,xx,yy,zz,w,color) {
    dir.set(xx-x,yy-y,zz-z);
    const len=dir.length();
    if(len<.0001) return;
    pose.position.set((x+xx)/2,(y+yy)/2,(z+zz)/2);
    pose.quaternion.setFromUnitVectors(up,dir.multiplyScalar(1/len));
    pose.scale.set(w,len+w*.4,w);
    stamp(bars,color);
  }
  function wake(s,x,t) {
    const leader=s.cars[s.leader], gap=leader.d-s.cars[0].d;
    for (let side=-1;side<=1;side+=2) for (let i=0;i<5;i++) {
      const u=(i*.2+t*1.8)%1, v=u+.105;
      const dx=x-leader.x*lane, base=leader.x*lane+side*.053;
      line(base+u*(dx+side*.057),.048,-depth-gap*(1-u),
        base+v*(dx+side*.057),.048,-depth-gap*(1-v),
        .002+s.draft*.005,s.draft===1?0xffd537:0x83faff);
    }
  }
  function trapped(c,x,y,z,t) {
    if (c.bubble) {
      const r=.138*Math.min(1,(1.7-c.bubble)*9)*(1+.09*Math.sin(15*t));
      ball(x,y,z,r);
      ball(x-r*.52,y+r*.56,z+r*.68,.017,IVORY);
      ball(x-r*.19,y+r*.77,z+r*.59,.008,IVORY);
      for(let i=0;i<24;i++) {
        const a=i*PI/12,b=a+PI/12;
        line(x+r*Math.cos(a),y+r*Math.sin(a),z,x+r*Math.cos(b),y+r*Math.sin(b),z,.005,i%5?0x72faff:IVORY);
      }
    }
    if (c.chicken) {
      const k=Math.min(1,c.chicken*6), h=y+.097;
      put('chicken',x,h,z,k,.05,.45*Math.sin(13*t),.23*Math.sin(18*t));
      for(const sign of [-1,1]) line(x+.03*sign,h,z,x+.09*sign,h+.057*Math.sin(33*t),z,.028,GOLD);
    }
    if (c.soap || c.soot) {
      for(let j=0;j<9;j++) {
        const a=j*2.4+t, u=(t*2+j*.3)%1;
        ball(x+.067*Math.cos(a),y-.03+.125*u,z+.07*Math.sin(a),
          .025*(1-u)*Math.min(1,(c.soap+c.soot)*5),c.soot?0x433554:j%2?IVORY:0x90ffff);
      }
    }
  }
  function attack(a,s,x,y,z,t) {
    const c=s.cars[a.victim], type=a.type;
    const u=clamp(a.t/a.contact), back=clamp((a.t-a.contact)/(a.duration-a.contact));
    const dx=c.x*lane-x, dy=c.lift+bubbleLift(c)+.093-y, dz=s.cars[0].d-c.d;
    const yaw=Math.atan2(dx,dz), stretch=ease(u)*(1-ease(back));
    const tx=x+stretch*dx, ty=y+stretch*dy, tz=z+stretch*dz;
    if(type==='bonk') {
      const raise=ease(clamp(u/.52)), swing=ease(clamp((u-.52)/.48));
      const swingBack=ease(back), reach=swing*(1-swingBack)-.16*(raise-swing);
      const h=y+.215*raise*(1-swing)+(.068+dy)*swing+.13*Math.sin(PI*back);
      const xx=x+dx*reach, zz=z+dz*reach;
      const k=(.36+.64*raise)*(1-swingBack*.95);
      line(x,y,z,xx,h,zz,.024*k,0x8b3a21);
      line(x,y,z,x+.31*(xx-x),y+.31*(h-y),z+.31*(zz-z),.029*k,INK);
      // Keep the big striking face on the opponent, never stretch the head.
      pose.rotation.set(0,yaw,0);
      dir.set(xx-x,h-y,zz-z).normalize();
      if(dir.lengthSq()>.1) pose.quaternion.premultiply(orient.setFromUnitVectors(up,dir));
      pose.position.set(xx,h,zz).addScaledVector(dir,-.181*k);
      pose.scale.setScalar(k);
      stamp(models.bonk);
    } else if(type==='punch'||type==='plunger') {
      const n=type==='punch'?26:12;
      let px=x,py=y,pz=z;
      for (let i=1;i<=n;i++) {
        const v=i/n, r=.022*Math.sin(v*PI);
        const wave=type==='punch'?Math.cos(v*PI*12)*r:0;
        const xx=x+(tx-x)*v+wave*Math.cos(yaw), zz=z+(tz-z)*v-wave*Math.sin(yaw);
        const yy=y+(ty-y)*v+(type==='punch'?r*Math.sin(v*PI*12):-r*2*Math.cos(back*12));
        line(px,py,pz,xx,yy,zz,.009,i%2?0xaec8e5:IVORY);
        px=xx;py=yy;pz=zz;
      }
      pose.position.set(tx,ty,tz);
      pose.quaternion.setFromUnitVectors(up,dir.set(dx,dy,dz).normalize());
      pose.scale.setScalar(.56+.61*stretch);
      stamp(models[type]);
    } else if(type==='magnet') {
      put(type,x,y+.052,z,1-back,PI/2,yaw,0);
      for(let j=0;j<2;j++) for(let i=0;i<10;i++) {
        const f=(i/10+t*2)%1;
        ball(x+dx*f+.065*(j?1:-1)*Math.sin(f*PI),y+.08+dy*f,z+dz*f,.008*(1-back),j?RED:0x5affff);
      }
    } else if(type==='chicken') {
      if(!a.hit) put(type,tx,ty+.17*Math.sin(PI*u),tz,1,2*PI*u);
    } else if(type==='soap'||type==='bubble') {
      put(type,x,y,z,.85*(1-back),PI/2);
      for(let i=0;i<14;i++) {
        const v=clamp(u-i*.027+back*.9);
        if(v<1) ball(x+v*dx+.02*Math.sin(i*4),y+v*dy+.055*Math.sin(PI*v),z+v*dz,
          .014+i*.0008,i%2?0x5cfaff:IVORY);
      }
    }
  }
  return (s,t)=>{
    for(const mesh of batches) mesh.count=0;
    const p=s.cars[0], x=p.x*lane, y=p.lift+.104,z=-depth, a=s.action;
    if(s.leader && s.phase==='racing') wake(s,x,t);
    if(s.item && !a) {
      const k=.43*Math.min(1,1.3-s.pickup*3);
      put(s.item,x+.067,y+.008+.006*Math.sin(7*t),z+.039,k,0,0,-.31);
      const aim=target(s,s.item);
      if(aim) {
        const v=s.cars[aim], vx=v.x*lane, vz=z+p.d-v.d;
        for(let j=0;j<12;j++) {
          const f=j*PI/6+t;
          line(vx+.112*Math.sin(f),.015,vz+.112*Math.cos(f),
            vx+.112*Math.sin(f+.31),.015,vz+.112*Math.cos(f+.31),.009,0xffdc49);
        }
      }
    }
    if(s.tube || (s.block && !s.monster)) {
      const k=s.tube?Math.min(1,s.tube*3,(7-s.tube)*5):s.block/.34;
      const size=k+.16*Math.sin(s.block*10);
      put('tube',x,y-.049,z,size,0,t,.06*Math.sin(8*t),size*(.66+.11*s.armor));
      for(let i=0;i<s.armor;i++) ball(x+.043*(i-1),y-.015,z+.119,.009,GOLD);
    }
    if(s.monster) put('monster',x,p.lift,z,p.inflate*1.15);
    if(a?.type==='frog') {
      const k=Math.sin(PI*a.t/a.duration);
      for(const side of [-1,1]) {
        const xx=x+.055*side, h=p.lift;
        line(xx,h+.032,z,xx+.041*side,h-.05*k,z+.07,.021,0x57da25);
        line(xx+.041*side,h-.05*k,z+.07,xx,h-.13*k,z+.05,.016,0x1a923e);
        put('frog',xx,h-.13*k,z+.05,k);
      }
    } else if(a?.type==='rockets') {
      const e=clamp((a.t-1.5)/.36);
      for(const side of [-1,1]) {
        const xx=x+side*(.087+.14*e), h=y+.17*e*(1-e), zz=z+e*.23;
        put('rockets',xx,h,zz,1-e,-PI/2+e*6,e*side,side*.27);
        if(!e) line(xx,h,z+.06,xx,h,z+.21+.026*Math.sin(46*t),.027,GOLD);
      }
    } else if(a?.type==='bomb') {
      const u=clamp(a.t/a.contact), bz=z+.22*u;
      if(!a.hit) put('bomb',a.x*lane,.075+.072*Math.sin(u*PI),bz,.8+.2*Math.sin(27*t));
      else for(let j=0;j<10;j++) {
        const v=(a.t-a.contact)/.39;
        ball(a.x*lane+v*.22*Math.cos(3*j),.06+v*(.14+j*.018),bz+.12*v*Math.sin(3*j),
          .082*(1-v),j%2?0xff8423:0x473355);
      }
    } else if(a) attack(a,s,x,y,z,t);
    if(s.incoming) {
      const shot=s.incoming, c=s.cars[shot.shooter], mark=shot.x*lane;
      const u=clamp((shot.t-.98)/.34), fade=1-clamp((shot.t-1.32)/.26);
      if(!shot.hit) {
        for(let k=-1;k<=1;k+=2) for(let j=0;j<7;j++) {
          const xx=mark+k*.1, zz=z+.21-.07*j;
          line(xx,.011,zz,xx,.011,zz-.05,.016,j%2?GOLD:RED);
        }
        line(mark,.164,z,mark,.219,z,.018,RED);
        ball(mark,.141,z,.011,GOLD);
      }
      const from=Math.min(-.13,z+p.d-c.d);
      const xx=c.x*lane*(1-u)+mark*u, zz=from+(z-from)*u;
      const yy=.12+c.lift*(1-u)+.145*Math.sin(PI*u);
      if(shot.type==='punch') line(c.x*lane,.096,from,xx,yy,zz,.014,IVORY);
      put(shot.type,xx,yy,zz,(.58+.39*u)*fade,PI*u*.49);
    }
    for(let i=0;i<s.cars.length;i++) {
      const c=s.cars[i];
      trapped(c,c.x*lane,.084+c.lift+bubbleLift(c),z+p.d-c.d,t);
    }
    for(const mesh of batches) if(mesh.count) {
      mesh.instanceMatrix.needsUpdate=true;
      if(mesh.instanceColor) mesh.instanceColor.needsUpdate=true;
    }
  };
}

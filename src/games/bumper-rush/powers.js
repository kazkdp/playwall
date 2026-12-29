import { BoxGeometry, Color, InstancedMesh, Object3D, Vector3 } from 'three';
import { GUARD, PULSE, SHOT, ZAP } from './race.js';
import { PI, paint } from './paint.js';

const WAVE_COLORS=[0xff3377,0xffeaab,0xff95c6];

// Short bevelled bars form moving arcs, broken rings and lightning. Keep them
// in the portal, including when a shot goes to an opponent behind the driver.
export function powers(road,lane,depth) {
  const p=paint();
  p.box(0xffffff,0,0,0,1,1,1,0,false);
  const unit=p.mesh();
  const bars=new InstancedMesh(unit.geometry,unit.material,192);
  bars.frustumCulled=false;
  road.add(bars);
  const pose=new Object3D(), dir=new Vector3(), axis=new Vector3(0,0,1), tint=new Color();
  bars.setColorAt(0,tint);
  function line(x,y,z,xx,yy,zz,w,color) {
    if (z>-.022 || zz>-.022 || z< -3.5 || zz< -3.5 || Math.abs(x)>.39 || Math.abs(xx)>.39) return;
    dir.set(xx-x,yy-y,zz-z);
    const length=dir.length();
    if (length<.0001 || w<=.0001) return;
    pose.position.set((x+xx)/2,(y+yy)/2,(z+zz)/2);
    pose.quaternion.setFromUnitVectors(axis,dir.multiplyScalar(1/length));
    pose.scale.set(w,w,length+w*.45);
    pose.updateMatrix();
    bars.setMatrixAt(bars.count,pose.matrix);
    bars.setColorAt(bars.count++,tint.setHex(color));
  }
  function ring(x,y,z,r,angle,width,color,segments,fill=1) {
    const step=2*PI/segments;
    for (let i=0;i<segments;i++) {
      const a=angle+i*step,b=a+step*fill;
      line(x+r*Math.cos(a),y,z+r*Math.sin(a),x+r*Math.cos(b),y,z+r*Math.sin(b),width,color);
    }
  }
  function lightning(player,target,t,life) {
    const dx=lane*(target.x-player.x), dz=player.d-target.d;
    const step=Math.floor(t*24);
    let x=player.x*lane,y=player.lift+.113,z=-depth;
    for (let i=1;i<=12;i++) {
      const u=i/12, arc=Math.sin(PI*u);
      const xx=player.x*lane+u*dx+arc*.032*Math.sin(i*8+step*3);
      const yy=.113+player.lift*(1-u)+target.lift*u+arc*(.083+.033*Math.cos(i*13.8+step*4));
      const zz=-depth+u*dz;
      line(x,y,z,xx,yy,zz,.017*life,0xa049ff);
      line(x,y,z+.009,xx,yy,zz+.009,.007*life,0xfff6ff);
      if (i%3===0) {
        const k=i%2?1:-1;
        line(x,y,z,x+.05*k,y+.032,z+.02,.005*life,0xe8baff);
        line(x+.05*k,y+.032,z+.02,x+.047*k,y+.057,z+.025,.003*life,0xfff4ff);
      }
      x=xx;y=yy;z=zz;
    }
  }
  // Alternating open hexagonal facets leave the race number visible.
  const halo=paint();
  for (let i=0;i<10;i++) {
    const a=i*PI/5;
    for (let j=0;j<6;j++) {
      const b=j*PI/3;
      const edge=new BoxGeometry(.043,.003,.003).rotateZ(b+PI/2).rotateY(a);
      const x=.036*Math.cos(b), z=.122;
      halo.add(edge,j%3===0 ? 0x168cd9 : 0x58e8ff,
        x*Math.cos(a)+z*Math.sin(a),.036*Math.sin(b),z*Math.cos(a)-x*Math.sin(a),false);
    }
  }
  const shield=halo.mesh(road);
  return (s,t)=>{
    bars.count=0;
    const player=s.cars[0], x=player.x*lane, y=player.lift;
    shield.visible=s.guard>0 || s.block>0;
    if (shield.visible) {
      const crack=s.block ? 1-s.block/.34 : 0;
      const grow=Math.min(1,(GUARD-s.guard)*4);
      const size=.86+.14*grow+.11*Math.sin(grow*PI)+.38*crack;
      shield.position.set(x,.073+y,-depth);
      shield.scale.set(size,(.2+.8*grow)*(1-crack),size);
      shield.rotation.y=t*1.35;
      shield.material.color.setScalar(s.block ? 2 : s.guard<2 ? .78+.45*Math.cos(t*14) : 1);
      for (const side of [-1,1]) {
        ring(x,y+.073+side*.04*grow,-depth,size*.123,side*t,.005*(1-crack),0xaaffff,14,.78);
      }
    }
    if (s.pulse) {
      const u=1-s.pulse/PULSE;
      for (let i=0;i<3;i++) {
        const age=u-i*.095;
        if (age<0) continue;
        const r=.08+.91*(1-(1-age)**2);
        ring(s.pulseX*lane,.035+i*.016,-depth,r,t*.4,(.014-i*.002)*(1-age),
          WAVE_COLORS[i],36,i===1?1:.72);
      }
    }
    if (s.leader && s.phase==='racing') {
      const leader=s.cars[s.leader], gap=leader.d-player.d;
      // Flowing lines trace the wake. They turn gold when a pass is ready.
      for (let side=-1;side<=1;side+=2) for (let i=0;i<5;i++) {
        const u=(i*.2+t*1.8)%1, v=u+.105;
        const dx=x-leader.x*lane;
        const base=leader.x*lane+side*.053;
        line(base+u*(dx+side*.057),.048,-depth-gap*(1-u),
          base+v*(dx+side*.057),.048,-depth-gap*(1-v),
          .002+s.draft*.005,s.draft===1?0xffd537:0x83faff);
      }
    }
    const victim=s.cars[s.victim];
    if (s.shot) lightning(player,victim,t,Math.min(1,2*s.shot/SHOT));
    if (victim.stun) {
      const dz=-depth+player.d-victim.d;
      const a=t*11;
      for (let i=0;i<3;i++) {
        const b=a+i*PI*2/3;
        const xx=victim.x*lane+.074*Math.cos(b), zz=dz+.074*Math.sin(b);
        const yy=.198+victim.lift+.017*Math.sin(3*b+t);
        const d=.021*Math.min(1,4*victim.stun/ZAP);
        line(xx-d,yy,zz,xx+d,yy,zz,.006,0xffc444);
        line(xx,yy-d,zz,xx,yy+d,zz,.007,0xfff3ac);
      }
    }
    if (bars.count) bars.instanceMatrix.needsUpdate=bars.instanceColor.needsUpdate=true;
  };
}

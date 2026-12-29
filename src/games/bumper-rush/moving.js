import { CylinderGeometry, SphereGeometry, TorusGeometry } from 'three';
import { ARM, BALL, PIVOT, RING_Y, motion } from './obstacles.js';
import { GOLD, INK, IVORY, PI, RED, paint } from './paint.js';

function goldRing(road) {
  const p=paint();
  p.ring(0xcc5914,0,0,0,.122,.015,0,36);
  p.ring(0xffc416,0,0,.006,.122,.013,0,36);
  p.ring(0xfffbb8,0,0,.015,.121,.005,0,36);
  for (let i=0;i<8;i++) {
    const a=i*PI/4, x=.122*Math.cos(a),y=.122*Math.sin(a);
    p.box(GOLD,x,y,.017,.035,.035,.01,a+PI/4,false);
    p.box(i%2?IVORY:0xffffff,x,y,.024,.019,.019,.005,a+PI/4,false);
  }
  return p.mesh(road);
}

function beachBall(road) {
  const p=paint();
  for (const [i,color] of [RED,IVORY,GOLD,IVORY,0x00dafa,IVORY].entries()) {
    p.add(new SphereGeometry(BALL,6,14,i*PI/3,PI/3),color,0,0,0);
  }
  for (const side of [-1,1]) p.drum(IVORY,0,side*.069,0,.018,.005);
  return p.mesh(road);
}

function mallet(road) {
  const pillar=paint(), p=paint();
  pillar.box(INK,.146,PIVOT/2,0,.032,PIVOT,.04);
  pillar.box(GOLD,.146,PIVOT/2,.021,.013,PIVOT,.005);
  pillar.box(INK,.071,PIVOT,0,.18,.037,.04);
  pillar.drum(GOLD,0,PIVOT,.02,.031,.022,PI/2);
  pillar.drum(INK,0,PIVOT,.032,.017,.006,PI/2);
  p.drum(0x4d2d66,0,-ARM/2,0,.013,ARM);
  for (let i=0;i<6;i++) p.drum(i%2?IVORY:RED,0,-.051-i*.026,0,.016,.026);
  p.drum(RED,0,-ARM,0,.064,.113,PI/2);
  for (const side of [-1,1]) p.ring(GOLD,0,-ARM,.05*side,.06,.008);
  p.drum(IVORY,0,-ARM,.058,.052,.008,PI/2);
  p.drum(RED,0,-ARM,.064,.038,.006,PI/2);
  p.drum(IVORY,0,-ARM,.069,.018,.006,PI/2);
  return {stand:pillar.mesh(road),head:p.mesh(road)};
}

function ram(road) {
  const p=paint(), q=paint();
  // Piston axis is local +X. The padded face keeps its size as the bellows fold.
  for (let i=0;i<7;i++) {
    p.add(new CylinderGeometry(.046,.046,1/7,12).rotateZ(PI/2),
      i%2?GOLD:INK,(i+.5)/7,0,0);
  }
  q.add(new CylinderGeometry(.073,.073,.028,16).rotateZ(PI/2),0x8050ff,-.014,0,0);
  q.add(new TorusGeometry(.062,.009,6,18).rotateY(PI/2),IVORY,-.005,0,0);
  for (const side of [-1,1]) q.box(IVORY,-.013,.018*side,.072,.009,.046,.005,side*.41,false);
  return {stem:p.mesh(road),face:q.mesh(road)};
}

// Each model occurs at most once in the visible stretch of road.
export function moving(road,lane,depth) {
  const ring=goldRing(road), ball=beachBall(road), {stand,head}=mallet(road), {stem,face}=ram(road);
  const shadow=paint();
  shadow.drum(INK,0,0,0,.066,.002,0,.066);
  const spot=shadow.mesh(road);
  return (s,t)=>{
    ring.visible=ball.visible=spot.visible=stand.visible=head.visible=stem.visible=face.visible=false;
    const car=s.cars[0];
    for (let i=Math.max(0,car.next-1);i<s.count;i++) {
      const row=s.rows[i], z=car.d-row.d-depth;
      if (z< -3.4) break;
      if (row.ring && !row.collected) {
        const rz=car.d-row.ring-depth;
        if (rz<-.12 && rz> -3.44) {
          ring.visible=true;
          ring.position.set(row.pad*lane,RING_Y,rz);
          ring.rotation.z=t*1.75;
          ring.material.color.setScalar(1.15+.21*Math.sin(t*10));
        }
      }
      if (z>-.12 && !(row.hit && row.hazard==='ball')) continue;
      const side=row.blocked, x=side*lane, v=motion(row,s.age);
      const hit=row.hit ? s.age-row.struckAt : 0;
      if (row.hazard==='ball') {
        if (hit>.6 || z-.78*hit>-.10) continue;
        const lift=row.hit ? motion(row,row.struckAt)+hit*(1.45-2.1*hit) : v;
        ball.visible=spot.visible=true;
        ball.position.set(x+hit*(side||1)*.33,lift,z-.78*hit);
        ball.rotation.set(3*t,.7*t,.52);
        const k=Math.max(0,1-(lift-.08)*25);
        const size=Math.min(1,(.6-hit)*6);
        ball.scale.set(1+.08*k,1-.15*k,1+.08*k).multiplyScalar(size);
        spot.position.set(ball.position.x,.005,ball.position.z);
        spot.scale.setScalar(size*(1.1-lift));
      } else if (row.hazard==='hammer') {
        stand.visible=head.visible=true;
        stand.position.set(x,0,z);
        stand.rotation.y=side>0?0:PI;
        head.position.set(x,PIVOT,z);
        head.rotation.z=v+side*.17*Math.sin(19*hit)*Math.exp(-5*hit);
      } else if (row.hazard==='puncher') {
        stem.visible=face.visible=true;
        const length=.158*v*Math.max(0,1-hit*7);
        stem.position.set(side*.349,.09,z);
        stem.rotation.y=face.rotation.y=side>0?PI:0;
        stem.scale.x=length+.004;
        face.position.set(side*(.349-length),.09,z);
      }
    }
  };
}

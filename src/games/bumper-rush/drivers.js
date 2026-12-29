import { Group, Vector3 } from 'three';
import { GOLD, INK, IVORY, PI, PALETTE, paint } from './paint.js';

// The steering column belongs to the car. Shoulders, shoes and helmet
// rise independently when the driver comes up out of the bucket seat.
export function controls(body,i) {
  const pivot=new Group(), w=paint(), suit=paint();
  pivot.position.set(0,.087,-.041);
  pivot.rotation.x=-.58;
  body.add(pivot);
  w.ring(INK,0,0,0,.034,.0038,0,16);
  w.box(GOLD,0,0,0,.067,.004,.004);
  w.box(IVORY,0,.034,0,.007,.008,.008);
  w.drum(INK,0,0,0,.009,.009,PI/2);
  const wheel=w.mesh(pivot);
  suit.ball(PALETTE[i],0,0,0,.028,.028,.021,10);
  suit.drum(IVORY,0,.011,0,.024,.007);
  for(const side of [-1,1]) {
    suit.ball(INK,.018*side,-.012,-.021,.011,.011,.019);
    suit.ball(IVORY,.019*side,-.006,-.035,.012,.016,.012);
  }
  const torso=suit.mesh(body);
  const arms=[-1,1].map(side=>{
    const a=paint();
    a.drum(PALETTE[i],0,.017,0,.008,.034,0,.009,8);
    a.drum(INK,0,.033,0,.011,.008,0,.011,8);
    a.ball(IVORY,0,.045,0,.013,.014,.012,8);
    a.ball(IVORY,-side*.009,.041,.005,.007,.008,.006,6);
    for(let j=-1;j<=1;j++) a.ball(IVORY,j*.006,.055,0,.004,.005,.009,6);
    return a.mesh(body);
  });
  const up=new Vector3(0,1,0), reach=new Vector3(), raised=new Vector3();
  return (c,t,spin,stand,grip)=>{
    const a=wheel.rotation.z=-c.steer*.83;
    const cheer=Math.min(1,5*c.cheer,Math.max(0,8*(c.cheerDuration-c.cheer)));
    const panic=Math.min(1,spin*6+c.stun*4);
    const lift=.032*c.float+.048*stand+.012*cheer;
    torso.position.set(0,.056+lift,-.006);
    torso.rotation.x=.18*c.float*Math.sin(14*t);
    for(let j=0;j<2;j++) {
      const side=j?1:-1, arm=arms[j];
      arm.position.set(.026*side,.074+lift,-.005);
      reach.set(.034*side*Math.cos(a),.087+.028*side*Math.sin(a),-.041-.019*side*Math.sin(a));
      reach.sub(arm.position);
      const wave=Math.max(stand,panic,c.float*.83,j?cheer:0);
      raised.set(side*(.033+.013*Math.sin(17*t+side)),.057+.014*Math.cos(16*t+side),.006);
      reach.lerp(raised,wave);
      if(grip) reach.lerp(raised.set(.037*side,.041,-.002),grip);
      arm.scale.y=reach.length()/.045;
      arm.quaternion.setFromUnitVectors(up,reach.normalize());
    }
    return lift;
  };
}

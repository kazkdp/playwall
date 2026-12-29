import { Group, Vector3 } from 'three';
import { GOLD, INK, IVORY, PI, PALETTE, paint } from './paint.js';

// One articulated steering assembly per driver. A free arm can lift off
// the rim for a quick fist pump, with the other hand still on the wheel.
export function controls(body,i) {
  const pivot=new Group(), w=paint(), arm=paint();
  pivot.position.set(0,.087,-.041);
  pivot.rotation.x=-.58;
  body.add(pivot);
  w.ring(INK,0,0,0,.034,.0038,0,16);
  w.box(GOLD,0,0,0,.067,.004,.004);
  w.box(IVORY,0,.034,0,.007,.008,.008);
  w.drum(INK,0,0,0,.009,.009,PI/2);
  w.ball(IVORY,-.034,0,0,.01,.011,.012,8);
  const wheel=w.mesh(pivot);

  arm.drum(PALETTE[i],0,.017,0,.008,.034,0,.009,8);
  arm.drum(INK,0,.033,0,.011,.008,0,.011,8);
  arm.ball(IVORY,0,.045,0,.013,.014,.012,8);
  arm.ball(IVORY,-.009,.041,.005,.007,.008,.006,6);
  const hand=arm.mesh(body);
  hand.position.set(.028,.078,-.005);
  const up=new Vector3(0,1,0), reach=new Vector3();
  return (c,t)=>{
    const a=wheel.rotation.z=-c.steer*.83;
    const lift=Math.min(1,5*c.cheer,Math.max(0,8*(c.cheerDuration-c.cheer)));
    reach.set(.034*Math.cos(a)-.028,.009+.028*Math.sin(a),-.036-.019*Math.sin(a));
    reach.x+=lift*(.043+.009*Math.sin(16*t));
    reach.y+=lift*(.069+.013*Math.cos(16*t));
    reach.z+=lift*.032;
    hand.scale.y=reach.length()/.045;
    hand.quaternion.setFromUnitVectors(up,reach.normalize());
  };
}

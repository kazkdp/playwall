import { Group } from '@iwsdk/core';
import { Sculpt, GOLD, MINT, HAIR, LIGHT, enamel } from './sculpt.js';
import { clamp, damp, TAU } from './flight.js';
import { ribbon } from './ribbon.js';
import { skull } from './face.js';

const mint = 0x5ee5cc, ice = 0x99fce0, cream = 0xffedce, gold = 0xffbf36;
const coral = 0xf25160, peach = 0xff8b68;

const pivot = (parent,x,y,z) => {
  const g = new Group(); g.position.set(x,y,z); parent.add(g); return g;
};


function ear(parent,mat,s) {
  const b = new Sculpt();
  b.sweep([[0,0,0,.118],[s*.29,.476,-.069,.417],[s*.61,.44,-.229,.26],[s*.936,.31,-.229,.001]],ice,MINT,12,14,.48);
  b.sweep([[s*.061,.018,.081,.032],[s*.33,.38,.104,.333],[s*.615,.345,-.099,.168],[s*.877,.315,-.194,.001]],0xff866d,8,12,13,.293);
  b.sweep([[s*.09,.15,.107,.034],[s*.32,.17,.151,.077],[s*.374,.109,.064,.023],[s*.495,.147,.032,.001]],cream);
  b.oval([s*.297,.08,.123],[.041,.041,.041],gold,GOLD);
  const m = b.mesh(parent,mat);
  m.position.set(.735*s,.269,-.074);
  return m;
}

function whisker(parent,mat,s) {
  const b = new Sculpt();
  b.sweep([[0,0,0,.024],[s*.47,-.224,.21,.021],[s*.91,-.034,.038,.014],[s*1.01,.167,-.13,.012]],0xffcf69,LIGHT);
  b.sweep([[s*1.01,.167,-.13,.012],[s*1.167,.42,-.232,.012],[s*1.374,.332,-.18,.009],[s*1.307,.214,-.12,0]],0xffd46b,LIGHT);
  b.oval([s*1.307,.214,-.12],[.031,.031,.031],gold,LIGHT,[0,0,0],7);
  const m = b.mesh(parent,mat); m.position.set(.34*s,-.346,.888);
  return m;
}
function forelock(parent,mat) {
  const b = new Sculpt();
  for(const s of [-1,1]) {
    b.sweep([[s*.065,.67,.22,.26],[s*.38,1.133,.12,.33],[s*.54,.54,.22,.15],[s*.747,.693,.165,0]],coral,HAIR,11,13);
    b.sweep([[s*.095,.664,.325,.19],[s*.411,.99,.379,.213],[s*.561,.56,.37,.113],[s*.71,.56,.297,0]],peach,HAIR,10);
  }
  b.sweep([[-.19,.764,-.356,.19],[-.489,1.27,-.28,.35],[.466,1.23,-.51,.17],[.244,1.457,-.628,0]],coral,HAIR,11,14);
  b.sweep([[.141,.798,-.41,.183],[.509,1.389,.19,.46],[-.411,1.034,.277,.326],[-.286,.637,.27,.063]],0xff6d58,HAIR,12,14);
  b.sweep([[-.287,.721,.215,.146],[-.033,1.074,.682,.438],[.436,.605,.676,.238],[-.07,.264,.835,0]],coral,HAIR,14,15);
  b.sweep([[-.299,.69,.398,.064],[-.084,.973,.831,.19],[.286,.603,.879,.152],[-.103,.321,.86,0]],peach,HAIR,10,13);
  for (const s of [-1,1]) {
    b.sweep([[s*.36,.626,.072,.071],[s*.656,.966,.179,.165],
      [s*.646,.476,.435,.068],[s*.861,.568,.326,.001]],0xffae76,HAIR,8,11,.55);
  }
  return b.mesh(parent,mat);
}


function wing(parent,mat,side){
  const b=new Sculpt();
  for(let i=0;i<3;i++){
    const tip=side*(1.34-.22*i),z=.18-.33*i;
    b.sweep([[0,0,0,.09],[tip*.52,.15,z*.7,.24],[tip*.84,.29,z,.15],
      [tip,.48,z-.08,.005]],i===0?cream:ice,MINT,10,10,.34);
  }
  b.sweep([[0,0,.08,.08],[side*.38,.08,.22,.09],[side*.84,.21,.26,.08],[side*1.34,.48,.1,.008]],coral,HAIR,10);
  return b.mesh(parent,mat);
}

function paw(parent,mat,s) {
  const joint = pivot(parent,0,0,0), arm = new Sculpt(), toes = new Sculpt();
  arm.sweep([[s*.242,0,0,.137],[s*.582,-.042,0,.183],[s*.478,-.333,.133,.155],[s*.542,-.37,.227,.134]],mint,MINT,10);
  arm.mesh(joint,mat);
  toes.oval([0,0,.047],[.19,.143,.181],cream);
  for(let i=-1;i<=1;i++) {
    const z = .164-.048*Math.abs(i);
    toes.oval([.115*i,-.038,z],[.076,.088,.104],cream,0,[0,.22*i,0],8);
    toes.oval([.122*i,-.061,z+.081],[.039,.038,.043],0xff9982,0,[0,0,0],7);
  }
  const foot = toes.mesh(joint,mat);
  foot.position.set(s*.534,-.361,.194);
  return { joint, foot };
}

function plume(parent,mat) {
  const b = new Sculpt();
  for(let j=-3;j<=3;j++) {
    const arc = j/3, tip = 1.657-.51*Math.abs(arc);
    b.sweep([[0,0,0,.076],[arc*.64,.624,.35,.264],[arc*.78,-.444,.947,.15],
      [arc*.586-.14,.36+.23*arc,tip,.002]],j%2 ? coral : peach,HAIR,8,14,.63);
    if(j%2) b.sweep([[0,.049,0,.011],[arc*.649,.829,.49,.025],[arc*.735,-.245,.89,.014],
      [arc*.534-.18,.451+.23*arc,tip+.09,.001]],gold,GOLD,5,12);
  }
  return b.mesh(parent,mat);
}

function blossom(head,mat) {
  const b = new Sculpt();
  for(let j=0;j<5;j++){
    const a=j*TAU/5;
    b.oval([.101*Math.sin(a),.101*Math.cos(a),0],[.081,.113,.049],j%2?0xffb6c7:0xffd2db,0,[0,0,-a],8);
  }
  b.oval([0,0,.056],[.061,.062,.041],gold,GOLD);
  const m=b.mesh(head,mat);
  m.position.set(.597,.65,.444);
  return m;
}

export function makePip(parent,uniforms,tailSpark) {
  const rig = pivot(parent,0,0,0), head = pivot(rig,0,0,0);
  const mat = enamel(uniforms);
  const {expression,focus,breeze,regal,fade} = mat.uniforms;
  head.name = 'Pip';
  const nose = skull(head,mat), flower = blossom(head,mat);
  const locks = forelock(head,mat);
  const ears = [-1,1].map(s=>ear(head,mat,s));
  const whiskers = [-1,1].map(s=>whisker(head,mat,s));
  const wings=[1,-1].map(s=>wing(rig,mat,s));
  const feet = [1,-1,1,-1].map(s=>paw(rig,mat,s));
  const tail = plume(rig,mat), body = ribbon(rig,mat,tailSpark);
  const turn=angle=>Math.atan2(Math.sin(angle),Math.cos(angle));
  let yaw = 0, pitch = 0, heave = 0, swing = 0, opening = 0;
  return (state,dt,eye) => {
    const {pos,vel,scale,joy,tilt,sneeze,blink,wave,still,search,wind} = state;
    const t=state.time*state.pace;
    dt*=state.pace;
    // Keep the same physical dimensions on both sides of the window.
    // A longer spine is the only permanent change as Pip earns rings.
    const unit=.066*scale;
    const gaze=Math.atan2(eye.x-pos.x,eye.z-pos.z);
    const incline=Math.atan2(eye.y-pos.y,Math.max(.12,Math.hypot(eye.x-pos.x,eye.z-pos.z)));
    const speed=Math.min(1.6,vel.length()), horizontal=Math.hypot(vel.x,vel.z);
    const glance=gaze+search*.47*Math.sin(t*4.12);
    // Face along the actual 3D flight path, including away from the eye.
    // Use the shorter yaw arc across ±pi and hold heading in vertical climbs.
    const heading=horizontal>.048?Math.atan2(vel.x,vel.z):yaw;
    const curiosity=still*still;
    const rush=state.rush.pose;
    const next=state.gates[1].center;
    const lookAhead=state.visible>1 && !rush && !state.run?.ended?state.approach:0;
    const bank=turn(Math.atan2(next.x-pos.x,next.z-pos.z)-heading);
    const target=heading+turn(glance-heading)*curiosity+
      clamp(bank,-.8,.8)*.25*lookAhead*(1-curiosity);
    // The hoops approach along +Z, so the relative flight is into
    // the window. Keep looking down the course even at a steady palm.
    const stroke=state.rush.elapsed*state.pace*8.4;
    const tunnel=Math.PI-Math.atan2(vel.x,state.rush.speed)+.19*Math.sin(stroke)*rush;
    const steer=state.rush.breaking?turn(Math.PI-yaw):turn(target-yaw)*(1-rush)+turn(tunnel-yaw)*rush;
    yaw+=steer*damp(5.1+11*wind,dt);
    const slope=clamp(Math.atan2(vel.y,horizontal),-1.25,1.25);
    const nod=.057*Math.sin(t*3.8)*still-.21*joy+.57*sneeze;
    pitch+=((-slope*(1-still)-(.12+incline*.75)*still+nod)*(1-rush)
      -rush*(.10+.13*vel.y+.16*Math.cos(stroke)) - pitch)*damp(12,dt);
    heave += (vel.y-heave)*damp(4.7,dt);
    swing += (vel.x-swing)*damp(4.1,dt);
    const roll=rush*(.36*Math.sin(stroke-.7)-clamp(.38*vel.x,-.55,.55));
    head.position.copy(pos); head.rotation.set(pitch,yaw,tilt+roll+.21*state.snap,'YXZ');
    head.scale.setScalar(unit);
    locks.rotation.x = -.044*Math.sin(t*5)-.11*heave;
    locks.rotation.z = .09*swing;
    nose.position.y = -.277+.014*Math.sin(37*t)*(.45*wave+.87*sneeze);
    nose.scale.setScalar(1+.18*sneeze+.047*Math.sin(8*t));
    flower.visible = state.sky===2;
    flower.rotation.z = -.14+.12*Math.sin(3*t);
    opening+=(Math.max(.8*joy,sneeze,.29*wave,.27*wind)-opening)*damp(17,dt);
    expression.value.set(blink,blink,.60+.092*still-.082*wind,opening);
    focus.value.set(clamp(turn(glance-yaw)*still,-1,1)*(1-rush),still*(1-rush)*.45-.13,
      state.flash*.69,joy);
    breeze.value.set(.074*swing,.107*heave,.116*speed+.12*state.flourish,1);
    regal.value=state.royal;
    fade.value=1;
    for(let i=0;i<2;i++) {
      const s = i ? 1 : -1;
      const flop = -.168 + .099*Math.sin(4.2*t+i*.39) - .193*heave + .292*joy - .24*state.approach -
        .38*sneeze + .19*state.flash - .25*wind;
      ears[i].rotation.z = s*(flop-rush*(.3+.36*Math.sin(stroke-.9)))-.128*swing;
      ears[i].rotation.y = s*(.224*speed+.144*Math.sin(3.7*t+i)+.89*rush);
      whiskers[i].rotation.z = s*(.128*Math.sin(4.6*t+i)+.146*heave+.23*wave);
      whiskers[i].rotation.y = s*(.212*speed+.29*state.flourish+.068*Math.cos(t*4.3));
    }
    return body(state,dt,yaw,unit,tail,feet,wings);
  };
}

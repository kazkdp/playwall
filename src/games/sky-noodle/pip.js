import { keepsakes } from './treasures.js';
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

export function makePip(parent,uniforms) {
  const rig = pivot(parent,0,0,0), head = pivot(rig,0,0,0);
  const mat = enamel(uniforms);
  const {expression,focus,breeze,regal,fade} = mat.uniforms;
  head.name = 'Pip';
  const nose = skull(head,mat), flower = blossom(head,mat);
  const locks = forelock(head,mat), prize=keepsakes(rig,head,mat);
  const ears = [-1,1].map(s=>ear(head,mat,s));
  const whiskers = [-1,1].map(s=>whisker(head,mat,s));
  const feet = [1,-1,1,-1].map(s=>paw(rig,mat,s));
  const tail = plume(rig,mat), body = ribbon(rig,mat);
  let yaw = 0, pitch = 0, heave = 0, swing = 0, opening = 0;
  return (state,dt,eye) => {
    const { time:t, pos, vel, scale, size, joy, tilt, sneeze, blink, mode, phase,
      sleepy, pride, wave, shy, surprise, search, imp, nuzzle } = state;
    const unit = .072*scale*size, sniff = mode==='sniff' ? Math.sin(phase*9.6) : 0;
    const wake = state.waking;
    const gaze = Math.atan2(eye.x-pos.x,Math.max(.25,eye.z-pos.z));
    const p=state.play;
    const glance=p.attention*clamp((p.target.x-pos.x)*6,-1,1);
    const lead=mode==='follow'?clamp((state.butterfly.x-pos.x)*1.65,-.23,.23):0;
    const target = glance+lead+clamp(vel.x*1.13,-1.32,1.32)+gaze*.63+search*.7*Math.sin(t*5)+
      pride*.47*state.lookBack+imp*.31*state.lookBack+shy*.45;
    const speed = clamp(vel.length(),0,1.6);
    const audience=Math.max(state.beat,state.regal*.47);
    yaw += (target*(1-audience)+gaze*audience-yaw)*damp(8.8,dt);
    const incline=Math.atan2(eye.y-pos.y,Math.max(.26,eye.z-pos.z));
    const lift = -.57*incline*(1-state.regal)+.39*p.handover+.27*sleepy-.29*pride-.16*surprise+.16*wake+.134*nuzzle;
    pitch += (clamp(-vel.y*.74,-.83,.83)*(1-.56*state.regal)-.104-.23*state.beat-joy*.12-sniff*.28+sneeze*.59+lift-pitch)*damp(10,dt);
    heave += (vel.y-heave)*damp(4.7,dt);
    swing += (vel.x-swing)*damp(4.1,dt);
    head.position.copy(pos); head.rotation.set(pitch,yaw,tilt+sleepy*.228+.085*nuzzle,'YXZ');
    head.scale.setScalar(unit*(1+.014*Math.sin(t*(3.8-sleepy*1.7))+.077*sniff));
    locks.rotation.x = -.044*Math.sin(t*5)-.11*heave;
    locks.rotation.z = .09*swing;
    nose.position.y = -.277+.014*Math.sin(37*t)*(wake+sniff*.7+imp*.44);
    nose.scale.setScalar(1+.18*sneeze+.081*sniff+.047*Math.sin(8*t));
    flower.visible = state.flower;
    flower.rotation.z = -.14+.12*Math.sin(3*t);
    prize(state);
    const babble = mode==='sneeze' ? .44+.38*Math.sin(phase*24) : 0;
    opening += (Math.max(.79*surprise,.68*joy,sneeze,.31*p.carrying,.37*wave,babble,state.yawn)-opening)*damp(17,dt);
    expression.value.set(blink,Math.max(blink,wake,shy*.84),.6+.088*state.still+.103*surprise-.064*pride,opening);
    focus.value.set(clamp(gaze-yaw+glance*1.9+imp*state.lookBack,-1,1),state.still*.62-.17-wake-p.handover*.95,
      surprise+pride*.54-sleepy*.66,Math.max(joy,nuzzle,shy));
    breeze.value.set(.074*swing,.107*heave,.116*speed,1);
    regal.value = Math.max(state.regal,clamp((state.growth-3)*.16,0,.64));
    fade.value = state.opacity;
    rig.visible = state.opacity>.002;
    for(let i=0;i<2;i++) {
      const s = i ? 1 : -1;
      const flop = -.168 + .099*Math.sin(4.2*t+i*.39) - .193*heave + .292*joy -
        .38*sneeze + .3*pride + .354*surprise - .44*sleepy;
      ears[i].rotation.z = s*flop-.128*swing;
      ears[i].rotation.y = s*(.224*speed+.144*Math.sin(3.7*t+i));
      whiskers[i].rotation.z = s*(.128*Math.sin(4.6*t+i)+.146*heave-sleepy*.24+.34*wake);
      whiskers[i].rotation.y = s*(.212*speed+.068*Math.cos(t*4.3));
    }
    return body(state,dt,yaw,unit,tail,feet);
  };
}

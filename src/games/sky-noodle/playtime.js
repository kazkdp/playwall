import { Vector3 } from '@iwsdk/core';
import { clamp, damp, ease } from './flight.js';

const gifts=['lantern','star','flower','feather','bell'];
const secrets=['rainbow','dreamer','sibling','tail'];

// Reactions animate the face, paws and weather. They never write a flight
// target. The only handoff is after the sneeze when Pip is sitting still.
export function playtime(s,random) {
  const p=s.play={
    attention:0, target:s.butterfly, ink:0, weather:0, celebration:0,
    carrying:0, handover:0, deposit:0, gift:'', secret:'', secretTime:0, discovery:0,
  };
  const tip=new Vector3();
  let pet=0, blink=1.72, nextSpark=9, lastPet=-10, shy=0;
  return (dt,second,touches,still,speed)=>{
    const t=s.time, m=s.mode, age=s.phase, rest=m==='perch', flying=m==='follow';
    const emit=name=>s.events.push(name);
    pet=Math.max(0,pet-dt);
    let cup=false;
    if(second && s.hand && (rest || flying)){
      const touch=second.hand && touches.find(q=>q.id===second.id);
      if(touch) tip.set(touch.x,touch.y,touch.d);
      else tip.copy(second.shape?.palm??second);
      cup=rest && tip.distanceTo(s.guide)<.184;
      if(tip.distanceTo(s.pos)<.105*s.scale && tip.y>s.pos.y-.013 && t-lastPet>1.2) {
        lastPet=t; pet=.92; emit('purr');
      }
    }
    if(rest && age>=2 && age-dt<2) { p.gift=gifts[(s.round-1)%5]; emit('offer'); }
    if(!rest || age>5.72) p.gift='';
    if(p.gift) {
      p.carrying=ease((age-2)*3.2);
      p.deposit=Math.max(0,age-2.71);
      p.handover=ease(p.deposit/.78);
      if(p.deposit>=.76 && p.deposit-dt<.76) emit('gift');
    } else p.carrying=p.handover=0;
    p.secretTime=age-6;
    p.secret=rest && age>6 && age<11?secrets[(s.round-1)%4]:'';
    p.discovery=p.secret?ease(p.secretTime*1.8)*ease((11-age)*1.5):0;
    if(rest && age>=6 && age-dt<6) emit('secret');
    if(s.events.includes(s.reward) && s.count%4===0){
      p.celebration=5.8; p.weather=s.sky; emit('wonder');
    }
    p.celebration=m==='festival'?0:Math.max(0,p.celebration-dt);
    p.attention=(flying||m==='draw'||m==='race') ? .31:0;
    p.ink+=(Math.max(s.sky===3 ? .89:0,ease((s.growth-3.5)*.49))*.89-p.ink)*damp(5,dt);
    if(t>nextSpark && flying && still>2 && s.hand){
      nextSpark=t+9+random()*8; emit('hiccup'); s.sneeze=.53;
    }
    if(s.events.includes('purr')) shy=1;
    shy=Math.max(0,shy-dt);
    s.shy=ease(Math.sin(Math.PI*shy));
    s.search=ease((s.lost-.33)*2)*ease((3.6-s.lost)*2)*Number(flying);
    s.surprise=m==='sneeze'?ease((.62-age)*3):s.flash*.45;
    s.imp=flying?s.still*.48:0;
    s.wave=rest?ease(age*4)*ease((1.32-age)*3):0;
    s.pride=Math.max(s.pride-dt*1.2,0,s.flash*.56);
    s.nuzzle=ease(pet*3);
    s.cuddle+=(Number(cup)-s.cuddle)*damp(4,dt);
    const nap=rest && !pet && still>5;
    s.sleepy+=(Number(nap||m==='idle')-s.sleepy)*damp(nap?2.3:9,dt);
    s.waking=ease((1-s.opening)*2)*ease(s.opening*4);
    s.yawn=rest?Math.sin(Math.PI*ease((still-3.81)/1.2)):0;
    if(rest && still>=4 && still-dt<4) emit('yawn');
    s.joy=Math.max(pet,s.flash*.82,m==='sneeze' && age>.49 ? .86:0,s.wave*.66);
    if(t>blink+.18) blink=t+1.9+random()*2.7;
    const close=u=>Math.sin(Math.PI*clamp(u/.175,0,1));
    s.blink=Math.max(ease(pet*4),ease(s.sneeze*2),s.sleepy,close(t-blink),
      m==='sneeze'?Math.max(close(age-.46),close(age-.72)):0);
    s.paddle+=dt*(4.48+Math.min(6,speed*4)+s.pride*4);
  };
}

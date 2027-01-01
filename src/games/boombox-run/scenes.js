import {tempo,sections,clamp,hold,ramp} from './chart.js';

// Local beat, water.ogg in-point, duration, gain.
export const effects={
  intro:[[11,10.5,.4,.25],[16,7.68,1.1,.32]],
  swim:[[4,0,4,.16],[25,5.06,1.2,.26]],
  bubbles:[[0,10,1.6,.23],[46,10,1.6,.36]],
  chorus2:[[22,10.5,.78,.28],[46,10.5,.78,.3]],
  deep:[[7,10,1.32,.18],[18,10,1.7,.2],[23,0,4,.32]],
  shark:[[1,0,2.45,.24],[5,7.68,1.7,.4],[9,0,4,.38],[17,0,4,.39],
    [25,0,4,.37],[33,5.06,1.18,.46],[36,10.5,.46,.64],[37,11.12,.44,.42],[38,10,.92,.47]],
  whale:[[0,0,2.8,.16],[6,0,2.6,.19],[7,10.15,.65,.22],[10,10.5,.53,.22],
    [15,0,3.7,.14],[25.5,10.76,.19,.42],[27,7.68,.5,.24],[28,5.06,1.2,.54],[28.2,10,1.72,.68]],
  combination:[[1,10,.9,.29],[43,5.06,1.2,.44]],
  finalchorus:[[22,10,1.35,.32],[46,10,1.35,.32]],
  finale:[[3,5.06,1.1,.34],[7,10.5,.46,.43],[12,10,1.7,.42]],
};
export function itinerary(mode){
  const name=mode?.replace(/^dive-/,'');
  const first=sections.find(s=>s.name===name);
  return {start:first?.start??0,duration:tempo.duration,beat:tempo.beat,scenes:sections,
    at(seconds){for(const s of sections)if(seconds>=s.start&&seconds<s.end)return s;}};
}

// Only change the joke. Ignore breathing, tracking gaps and the first .8 s.
export function stillness(){
  const refs=[{},{},{}];
  let moved=false;
  function reset(){
    for(const q of refs)q.valid=false;
    moved=false;
  }
  function tick(b,eye,hands,dt){
    if(b<13.6){reset();return false;}
    if(b>26.8)return moved;
    for(let i=0;i<3;i++){
      const p=i?hands[i-1]:eye,q=refs[i];
      if(!p||i&&!p.linked||dt>.24){q.valid=false;continue;}
      if(!q.valid){
        q.valid=true;q.x=p.x;q.y=p.y;q.z=p.z;q.held=q.motion=0;
      }
      const d=Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z);
      q.motion+=(d-q.motion)*(1-Math.exp(-dt*8));
      q.held=q.motion>(i?.117:.089)?q.held+dt:0;
      if(q.held>.20)moved=true;
    }
    return moved;
  }
  return {reset,tick};
}

// Cap the leading forehead including its rotation. Retreat continues across
// the downbeat so neither the animal nor the sneeze is cut off.
export function whalePath(out,b,eye,w,h){
  const sleep=ramp(b,5.8,9.6),approach=ramp(b,12,21.6),away=ramp(b,29.2,35.5);
  const crest=Math.min(.139,w*.068,h*.108,eye.z-.54);
  const early=b<5.8;
  const yaw=early?1.48:.94-.76*approach+.98*away;
  out.yaw=yaw;out.shadow=early;
  out.x=early?-4.28+2.38*b:4.98*(1-sleep)+.98*sleep-.90*approach+5.6*away;
  out.y=early?.48+.18*Math.sin(b):.14+.037*Math.sin(b*1.64)-.095*approach+.87*away;
  out.z=early?-3.11:-4.85+sleep*2.39+(2.46+crest)*approach-5.56*away-.53*yaw*yaw;
  return out;
}
export function sharkPath(out,b,energy){
  const rise=ramp(b,3.4,7.7),chase=hold(b,8,12,28,35.8);
  const stuck=ramp(b,32,36),leave=ramp(b,39,40.5);
  out.x=-2.65+3.3*ramp(b,-3,5.4)+1.11*hold(b,-2,2,4.32,7.21)-.65*rise+chase*.39*Math.sin(b*.72)+leave*2.9;
  out.y=-.80+rise*.94+.088*Math.sin(b*1.33)-.15*stuck+.32*leave;
  out.z=-2.68+1.28*rise+chase*(.52-1.15*clamp(energy))+.68*stuck-3.6*leave;
  out.yaw=1.34*hold(b,-4,-2,6.55,10.6)+chase*.67*Math.cos(b*.72)+.93*leave;
  return out;
}

// A single reusable set of weights, sampled directly even after a seek.
export function direction(name,b,moved=false,out={}){
  const whale=name==='whale';
  out.look=whale?hold(b,7.3,9.2,27.96,29.6):hold(b,3.8,5,6.8,8.1);
  out.swim=whale?0:hold(b,7,8.6,33,35.8);
  out.stop=whale?hold(b,11.6,12.18,27.99,28.8):hold(b,35.4,36,37.2,38);
  out.reaction=whale?hold(b,28,28.44,29.12,30.8):hold(b,36,36.5,37,38);
  out.slip=whale?hold(b,22,25.68,27.76,28.47):0;
  out.catchEar=whale?hold(b,24,26.16,28.6,29.57):0;
  out.signal=whale?hold(b,8.5,9.81,11.15,12):Math.max(out.look,hold(b,28,29,31,32));
  out.hurry=!whale;
  out.listen=whale?hold(b,6,8,11,12):0;
  out.jolt=whale?hold(b,25.55,25.82,26.1,26.77):0;
  out.joy=whale?hold(b,29,30.3,32,34):hold(b,37.4,38.3,39.4,40);
  out.turn=whale?hold(b,29,30,32,34):0;
  out.peek=moved?hold(b,18,19,20,21):0;
  out.stroke=Math.PI*(b-8)*1.42;
  return out;
}

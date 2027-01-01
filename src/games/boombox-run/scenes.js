import { tempo,beatMap,clamp,hold,ramp } from './chart.js';

// Independent, editable cue sheets. Local beats always start at zero.
// Development foley only. No assumptions about the tempo of the final song.
export const scripts={
  whale:{
    map:beatMap([[0,0],[40,20]]),
    turns:[[0,'shadow'],[8,'sleep'],[15,'freeze'],[19,'inspect'],[26,'slip'],[32,'sneeze'],[35,'retreat']],
    effects:[[2,0,2.8,.22],[9,10.15,.65,.22],[13,10.5,.53,.22],
      [20,0,3.7,.19],[29.5,10.76,.19,.42],[32,10,1.72,.72],[35,0,2.34,.29]],
  },
  shark:{
    map:beatMap([[0,0],[36,18]]),
    turns:[[0,'fin'],[5,'look'],[9,'sprint'],[25,'arch'],[29,'stuck'],[32,'escape']],
    effects:[[1,0,2.45,.24],[7,7.68,1.7,.4],[10,0,4,.38],[18,0,4,.39],
      [26,5.06,1.18,.46],[29,10.5,.46,.64],[30,11.12,.44,.42],[32,10,.92,.47]],
  },
};
export function itinerary(mode){
  const playSong=mode!=='whale'&&mode!=='shark';
  // The main wall always plays the whole adventure. Only development builds
  // pass an optional scene selector here.
  const order=mode==='dive'?[]:
    ['whale','shark','dive-whale','dive-shark'].includes(mode)?[mode.split('-').at(-1)]:['shark','whale'];
  let duration=playSong?tempo.duration:0;
  const scenes=order.map(name=>{
    const sheet=scripts[name],start=duration;
    duration+=sheet.map.duration;
    return {name,start,end:duration,...sheet};
  });
  return {playSong,scenes,duration,beat:tempo.beat,at(seconds){
    return scenes.find(s=>seconds>=s.start&&seconds<s.end);
  }};
}
export function stageAt(scene,b){
  let i=scene.turns.length-1;
  while(i&&b<scene.turns[i][0])i--;
  return scene.turns[i][1];
}

// The freeze only changes a joke. Compare low-pass displacement from
// each stable reference. Drop a lost track and rebase on reacquisition.
export function stillness(){
  const refs=[{},{},{}];
  let moved=false;
  function reset(){
    for(const q of refs)q.valid=false;
    moved=false;
  }
  function tick(b,eye,hands,dt){
    if(b<16.6){reset();return false;}
    if(b>28.8)return moved;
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

// Nose is the leading vertex. A shallow portal can show a smaller cap.
// Keep the entire forehead on the far side of the live headset buffer.
export function whalePath(out,b,eye,w,h){
  const sleep=ramp(b,6.2,12.3),approach=ramp(b,17.6,24.8),away=ramp(b,34,40);
  const cap=Math.min(.139,w*.068,h*.108);
  const crest=Math.min(cap,eye.z-.54);
  const early=b<6.2;
  const yaw=early?1.48:.94-.76*approach+.98*away;
  out.yaw=yaw;out.shadow=early;
  // Account for rotation of the broad snout as well as the leading tip.
  out.x=early?-4.28+2.38*b:4.98*(1-sleep)+.98*sleep-.90*approach+5.6*away;
  out.y=early?.48+.18*Math.sin(b):.14+.037*Math.sin(b*1.64)-.095*approach+.87*away;
  out.z=early?-3.11:-4.85+sleep*2.39+(2.46+crest)*approach-5.56*away;
  if(!early)out.z-=.53*yaw*yaw;
  return out;
}
export function sharkPath(out,b,energy){
  const rise=ramp(b,4.3,8.2),chase=hold(b,8,13,24,28.8);
  const stuck=ramp(b,26,29),leave=ramp(b,32,36);
  out.x=-2.65+3.3*ramp(b,0,5.4)+1.11*hold(b,.93,3.5,4.32,7.21)-.65*rise+chase*.39*Math.sin(b*.72)+leave*2.9;
  out.y=-.765+rise*.905+.088*Math.sin(b*1.33)-.15*stuck+.32*leave;
  out.z=-2.68+1.28*rise+chase*(.52-1.15*clamp(energy))+.63*stuck-3.6*leave;
  out.yaw=1.34*hold(b,0,1,6.55,10.6)+chase*.67*Math.cos(b*.72)+.93*leave;
  return out;
}

// Drive the existing planted turns, wrists, helmet and compression with local
// cue time. Hold a real pose through the freeze rather than looping an idle.
export function direction(name,b,moved=false){
  const whale=name==='whale';
  const end=whale?40:36,home=ramp(b,end-4,end-1);
  const look=whale?hold(b,4.2,5.6,6.65,8):hold(b,4.4,5.8,7.6,9);
  const swim=whale?0:hold(b,8,10,27.3,29);
  const stop=whale?hold(b,15,15.56,32.08,32.8):hold(b,28,29,30.7,32);
  const reaction=whale?hold(b,32,32.44,33.12,34.8):hold(b,29,29.5,30,31);
  const slip=whale?hold(b,25,29.68,31.76,32.47):0;
  const catchEar=whale?hold(b,27,30.16,32.6,33.57):0;
  return {
    puppet:b<end-4?23+4*ramp(b,1.2,3.92):120.5+3.5*home,
    look,swim,stop,slip,catchEar,reaction,
    signal:whale?hold(b,9.5,10.81,13.6,14.79):look,
    hurry:!whale,listen:whale?hold(b,8,10,13.5,15.1):0,
    jolt:whale?hold(b,29.55,29.82,30.1,30.77):0,
    joy:hold(b,end-4.4,end-2.7,end-.44,end),
    turn:whale?hold(b,32.8,34,35,36):0,
    peek:moved?hold(b,26,26.58,27.25,28.1):0,
    stroke:Math.PI*(b-8)*1.42,
  };
}

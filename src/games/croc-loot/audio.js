import { audioOut } from '../kit.js';

// All voices terminate on PlayWall's game bus. No timer survives a ride.
export function orchestra() {
  const out=audioOut();
  if (!out) return null;
  const {ctx,noise,master}=out, bus=ctx.createGain();
  bus.gain.value=.76; bus.connect(master);
  const sources=new Set();
  function start(node,t,end) {
    sources.add(node);
    node.onended=()=>{sources.delete(node); node.disconnect();};
    node.start(t); if (end) node.stop(end);
  }
  function note(f,end,len,amp,delay=0,type='sine',pan=0) {
    const t=ctx.currentTime+delay;
    const gain=ctx.createGain(),osc=ctx.createOscillator(), stereo=ctx.createStereoPanner();
    stereo.pan.value=pan;osc.type=type;
    osc.frequency.setValueAtTime(f,t);osc.frequency.exponentialRampToValueAtTime(end,t+len);
    gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(amp,t+.006);
    gain.gain.exponentialRampToValueAtTime(.0001,t+len);
    osc.connect(gain).connect(stereo).connect(bus);start(osc,t,t+len+.01);
  }
  const water=ctx.createBufferSource(), filter=ctx.createBiquadFilter(), level=ctx.createGain();
  water.buffer=noise;water.loop=true;filter.type='bandpass';filter.frequency.value=1210;
  level.gain.value=.041;water.connect(filter).connect(level).connect(bus);start(water,ctx.currentTime);
  const scale=[392,494,587,659,784,988,1175,1318,1568];
  function chime(i,delay=0) {
    const f=scale[i];
    note(f*1.01,f,.54,.135,delay);
    note(f*2.04,f*2,.19,.048,delay);
  }
  function event(kind,p,s) {
    const pan=(p?.x??0)*1.8;
    switch (kind) {
      case 'rise': note(180,470,.25,.055,0,'triangle',pan); break;
      case 'warning': note(278,780,.21,.085,0,'triangle',pan);break;
      case 'tick': note(1140+p.warn*940,340,.059,.144,0,'triangle',pan); break;
      case 'clack':
        note(470,78,.116,.26,0,'triangle',pan);note(1330,288,.056,.16,.021,'triangle',pan); break;
      case 'caught':case 'laugh':
        for (let j=0;j<3;j++) note(304+j*60,148,.153,.133,.096+j*.136,'triangle',pan);
        break;
      case 'sulk':note(406,114,.33,.087,.069,'triangle',pan);break;
      case 'grab':chime(4);break;
      case 'steal':chime(6);break;
      case 'drop':note(491,133,.21,.09);break;
      case 'bank':
        note(241,82,.16,.19,0,'triangle');
        for (let i=0;i<Math.min(4,s.combo);i++) chime(Math.min(5,s.combo)+i,.036+.066*i);
        break;
      case 'light':chime(s.lights*2);break;
      case 'gold':case 'finish':case 'go':
        [0,2,4,5,7,8].forEach((i,j)=>chime(i,j*(kind==='finish' ? .136:.065)));
        note(98,196,.7,.12,0,'triangle'); break;
      case 'wind':for (let j=0;j<7;j++) note(470+j*61,177,.065,.078,j*.062,'triangle');break;
      case 'bell':chime(8);chime(5,.084);break;
    }
  }
  let bird=1,beat=0;
  return {event,update(s){
    if (s.time>bird) {
      bird=s.time+2.5+Math.random()*4;
      const pan=Math.random()*1.5-.75;
      note(1405,2320,.225,.034,0,'sine',pan);note(2201,1557,.32,.031,.19,'sine',pan);
    }
    if (s.time>=beat) {
      const fast=s.elapsed>=25&&s.phase==='play';
      beat=s.time+(fast ? .197:.285);
      if (s.phase==='play'||s.wind>0) {
        const i=[0,2,1,4,3,2,0,5][Math.floor(s.time*3.65)%8];
        note(scale[i]/2,scale[i]/2,.22,.035,0,'triangle');
        if (s.wind>0) note(591,119,.076,.082);
      }
    }
  },dispose(){
    for (const source of sources) {source.stop(); source.disconnect();}
    sources.clear(); bus.disconnect();
  }};
}

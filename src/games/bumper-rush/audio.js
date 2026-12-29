import { audioOut } from '../kit.js';

// Reusable Web Audio voices. Only the game owns these nodes. The context,
// game master and noise buffer belong to PlayWall.
export function engine() {
  const out = audioOut();
  if (!out) return null;
  const {ctx, master, noise} = out;
  function voice(type) {
    const src = type === 'noise' ? ctx.createBufferSource() : ctx.createOscillator();
    const filter = ctx.createBiquadFilter(), gain = ctx.createGain();
    if (type === 'noise') {
      src.buffer = noise;
      src.loop = true;
      filter.type = 'bandpass';
    } else {
      src.type = type;
      filter.frequency.value = type === 'sawtooth' ? 1450 : 4600;
    }
    gain.gain.value = 0;
    src.connect(filter).connect(gain).connect(master);
    src.start();
    return { src, filter, volume:gain.gain, gain, pitch:src.frequency ?? filter.frequency };
  }
  const motor=voice('triangle'), tone=voice('sine'), rubber=voice('triangle');
  const air=voice('noise'), click=voice('noise'), brass=voice('sawtooth'), horn=voice('sawtooth');
  const all = [motor,tone,rubber,air,click,brass,horn];
  let detent=0;
  function play(v,f,end,d,peak,delay=0,attack=.009) {
    const t=ctx.currentTime+delay;
    const {pitch,volume}=v;
    pitch.cancelScheduledValues(t);
    volume.cancelScheduledValues(t);
    pitch.setValueAtTime(f,t);
    pitch.exponentialRampToValueAtTime(end,t+d);
    volume.setValueAtTime(.0001,t);
    volume.linearRampToValueAtTime(peak,t+attack);
    volume.exponentialRampToValueAtTime(.0001,t+d);
  }
  function cue(event) {
    switch (event) {
      case 'beep': play(tone,503,503,.29,.16); break;
      case 'go': play(tone,1006,1006,.66,.19); play(rubber,503,503,.64,.09); break;
      case 'boost': play(air,390,5900,.72,.54,0,.19); play(tone,320,1790,.5,.11); break;
      case 'pickup': play(tone,790,1580,.27,.1); break;
      case 'zap': play(brass,1650,85,.33,.09); play(click,3500,240,.28,.55); break;
      case 'turbo': play(air,260,7400,1.14,.62,0,.1); play(tone,185,1230,.58,.14); break;
      case 'guard': play(tone,420,1240,.42,.14); play(air,4500,7200,.26,.13); break;
      case 'block': play(rubber,750,1480,.29,.16); play(click,4200,230,.19,.29); break;
      case 'pulse': play(air,3300,210,.58,.48); play(rubber,164,45,.5,.28); break;
      case 'gum': play(rubber,195,469,.14,.18); play(tone,283,74,.32,.11,.14); break;
      case 'glove': play(click,290,105,.18,.65); play(rubber,73,560,.4,.27); break;
      case 'cones':
        for (let j=0;j<3;j++) play(click,920-j*200,170,.13,.37,j*.07);
        break;
      case 'checkpoint': play(tone,810,1530,.31,.10); play(air,830,3800,.46,.27); break;
      case 'jump': play(air,290,6100,.59,.4,0,.16); play(rubber,260,820,.41,.11); break;
      case 'land':
        play(click,480,125,.19,.43);
        play(rubber,146,48,.22,.26);
        play(rubber,85,130,.13,.10,.17);
        break;
      case 'barrel':
        play(click,760,114,.25,.75);
        play(rubber,225,62,.42,.37);
        play(tone,1480,335,.67,.1,.09);
        break;
      case 'rub':
        play(click,580,120,.12,.64);
        play(rubber,270,64,.20,.31);
        play(tone,108,645,.26,.18,.05);
        play(tone,570,240,.20,.07,.27);
        break;
      case 'win':
        for (let i=0;i<4;i++) {
          const f=i===0?330:i===1?440:i===2?550:660;
          play(brass,f*.97,f,i===3?.85:.25,.094,i*.14);
          play(horn,f*.745,f*.75,i===3?.88:.27,.076,i*.14);
        }
        play(air,590,2040,1.63,.28,.19,.42);
        play(tone,810,1470,.74,.06,.4,.13);
        break;
      case 'lose':
        play(rubber,479,380,.21,.16);
        play(rubber,533,425,.3,.15,.16);
        play(brass,241,183,.43,.094,.36);
        play(brass,175,78,1.1,.13,.68,.08);
        play(horn,174,77,1,.07,.68,.08);
        break;
    }
  }
  return {
    cue,
    update(s, wheel) {
      const racing=s.phase==='racing' && wheel.tracked;
      const car=s.cars[0];
      motor.pitch.value=66+(racing ? car.speed*112+car.lift*190+Math.min(1,car.boost*5)*22 : 0);
      motor.volume.value=racing?.042:.009;
      const next=Math.floor(Math.max(0,Math.abs(wheel.drive)-.68)*26);
      if (wheel.held && next!==detent) play(click,1800,540,.063,.12);
      detent=next;
    },
    dispose() {
      for (const v of all) {
        v.src.stop();
        v.src.disconnect();
        v.filter.disconnect();
        v.gain.disconnect();
      }
    },
  };
}

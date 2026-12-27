import { PositionalAudio } from '@iwsdk/core';
import { audioOut } from '../kit.js';
import { relayTime } from './circuit.js';

// "Come fly with me": D F# A E' D'. The answer descends by a fourth.
// Each sky changes the harmony, voicing, tempo and counter-melody.
const call = [0,4,7,14,12];
const answer = [9,7,4,2,0];
const hoops = [0,4,7,9,12,14,12,9,7,14,16,19];
const ascent = [0,2,4,7,9,11,12,14,16,18,19,21,23,24,26];
const skies = [
  { key:0, pulse:.355, roots:[0,-3,-5,-7], lead:[0,4,7,14,12,9,7,4], color:'silk' },
  { key:-5, pulse:.464, roots:[-3,-5,-7,-3], lead:[12,9,7,4,2,4,7,0], color:'glass' },
  { key:5, pulse:.323, roots:[0,5,2,-5], lead:[4,7,12,9,14,7,4,2], color:'bamboo' },
  { key:-3, pulse:.412, roots:[-3,0,5,2], lead:[0,7,14,19,16,14,12,7], color:'bow' },
];
const partials = {
  silk:[0,1,.49,.21,.095,.051,.022],
  bamboo:[0,1,.17,.086,.031,.01],
  glass:[0,1,.093,.12,0,.024,.062],
  bow:[0,1,.45,.32,.14,.085,.065,.041,.03],
  voice:[0,1,.34,.19,.081,.045,.028],
};
const base = [0,7,12,19,14,12,7,12];
const freq = semitones=>293.665*2**(semitones/12);

// The SDK listener owns the context. PositionalAudio accepts a synth bus,
// whereas AudioSource expects files. Don't start the score during prewarm.
export function song(parent,listener) {
  let ctx,music,voice,spatial,impact,chime,master,echo,send,lowpass,air,swell,lift;
  let beacon,hum,pulse,roar,windBand,windLevel;
  let next=0,beat=0,key=0,sky=-1,quiet=false,variation=0,rising=false;
  const active=new Set(), waves={};
  function position(ear,bus,ref,rolloff,volume) {
    if(!ear){ bus.connect(master); return null; }
    const emitter=new PositionalAudio(ear);
    emitter.setRefDistance(ref); emitter.setRolloffFactor(rolloff); emitter.setVolume(volume);
    emitter.setNodeSource(bus); parent.add(emitter);
    return emitter;
  }
  function begin() {
    const ear=listener?.(), fallback=ear ? null : audioOut();
    ctx=ear?.context ?? fallback?.ctx;
    if(!ctx)return;
    for(const [name,harmonics] of Object.entries(partials)) {
      waves[name]=ctx.createPeriodicWave(new Float32Array(harmonics.length),new Float32Array(harmonics));
    }
    // One short noise buffer for all the breaths, little wing gusts
    // and the final sneeze. Shape each sound at its own point in time.
    air=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.85),ctx.sampleRate);
    const samples=air.getChannelData(0);
    for(let i=0;i<samples.length;i++) samples[i]=Math.random()*2-1;
    master=ctx.createGain(); master.gain.value=.58;
    master.connect(ear?.getInput() ?? fallback.master);
    music=ctx.createGain(); music.connect(master);
    // One quiet filtered reflection after the glass chime.
    echo=ctx.createDelay(.52); echo.delayTime.value=.267;
    lowpass=ctx.createBiquadFilter(); lowpass.frequency.value=2600;
    send=ctx.createGain(); send.gain.value=.167;
    music.connect(echo); echo.connect(lowpass); lowpass.connect(send); send.connect(master);
    voice=ctx.createGain();
    spatial=position(ear,voice,.58,.59,.62);
    // One quiet pickup follows Pip's approach. Release it immediately
    // on a turn away, before the glass chime or when tracking drops.
    swell=ctx.createGain(); swell.gain.value=0;
    lift=ctx.createOscillator();
    lift.setPeriodicWave(waves.silk);
    lift.connect(swell); swell.connect(voice); lift.start();
    // A short percussive tail stays at the crossing as Pip flies on.
    impact=ctx.createGain();
    chime=position(ear,impact,.78,.39,.78);
    // Reserve three of the 38 voices for the pickup, beacon and wind.
    pulse=ctx.createGain(); pulse.gain.value=0;
    hum=ctx.createOscillator(); hum.setPeriodicWave(waves.bamboo);
    hum.connect(pulse);
    beacon=position(ear,pulse,.87,.56,.65);
    hum.start();
    roar=ctx.createBufferSource();roar.buffer=air;roar.loop=true;
    windBand=ctx.createBiquadFilter();windBand.type='bandpass';windBand.Q.value=.51;
    windLevel=ctx.createGain();windLevel.gain.value=0;
    roar.connect(windBand);windBand.connect(windLevel);windLevel.connect(master);
    roar.start();
    next=ctx.currentTime+.07;
  }
  function tone(bus,at,f,duration,gain,attack=.009,end=f,wave='sine',sweep=duration*.71) {
    if(active.size>=35 || (bus===music && active.size>=23) || (bus===voice && active.size>=28))return;
    const osc=ctx.createOscillator(), env=ctx.createGain();
    if(waves[wave]) osc.setPeriodicWave(waves[wave]);
    else osc.type=wave;
    osc.frequency.setValueAtTime(f,at);
    osc.frequency.exponentialRampToValueAtTime(end,at+sweep);
    env.gain.setValueAtTime(.0001,at);
    env.gain.exponentialRampToValueAtTime(gain,at+attack);
    env.gain.exponentialRampToValueAtTime(.0001,at+duration);
    osc.connect(env); env.connect(bus);
    osc.onended=()=>{ active.delete(osc); osc.disconnect(); env.disconnect(); };
    active.add(osc); osc.start(at); osc.stop(at+duration+.01);
  }
  function puff(at,time,center,end,level,attack,bus=voice,filter='bandpass') {
    if(active.size>=35) return;
    const src=ctx.createBufferSource(), band=ctx.createBiquadFilter(), env=ctx.createGain();
    src.buffer=air;
    band.type=filter; band.Q.value=.72;
    band.frequency.setValueAtTime(center,at);
    band.frequency.exponentialRampToValueAtTime(end,at+time);
    env.gain.setValueAtTime(0,at);
    env.gain.linearRampToValueAtTime(level,at+attack);
    env.gain.exponentialRampToValueAtTime(.0001,at+time);
    src.connect(band); band.connect(env); env.connect(bus);
    src.onended=()=>{ active.delete(src); src.disconnect(); band.disconnect(); env.disconnect(); };
    active.add(src); src.start(at); src.stop(at+time+.008);
  }
  function bell(at,note,gain=.081) {
    const f=freq(key+note);
    tone(music,at,f,1.83,gain,.008,f,'glass');
    tone(music,at,f*2.008,.849,gain*.37);
  }
  function phrase(at,notes,pulse,octave,volume) {
    for(let i=0;i<notes.length;i++)bell(at+pulse*i,notes[i]+octave,volume);
  }
  function pip(at,from,to,time=.28,gain=.108) {
    const bend=1+.028*Math.sin(++variation*2.23);
    tone(voice,at,from*bend,time,gain,.032,to*bend,'voice');
    tone(voice,at+.021,from*1.98,time*.86,gain*.242,.027,to*2.02);
  }
  function event(name,t,s) {
    switch(name) {
      case 'landmark':
        if(s.sky===1)phrase(t,[0,4,7,9,12,16,19],.115,12,.042);
        else if(s.sky===3)tone(music,t,157,2.8,.069,.39,298,'bow');
        else puff(t,.78,650,2180,.093,.11);
        break;
      case 'seed': {
        // Each seed climbs one step, so a full trail plays a little run.
        const f=freq(key+12+ascent[(s.seedCount-1)%9]);
        tone(voice,t,f,.34,.075,.004,f,'glass');
        tone(voice,t,f*2.01,.16,.024);
        break;
      }
      case 'chain': bell(t,19,.048);bell(t+.076,24,.043);break;
      case 'tick': tone(master,t,568,.105,.097,.008,369,'bamboo');break;
      case 'checkpoint':
        tone(impact,t,122,.42,.29,.005,45,'sine',.15);
        phrase(t+.04,[0,7,12,16],.068,0,.082);
        bell(t+.34,24,.076);
        break;
      case 'perfect': phrase(t+.17,[7,11,14,19],.077,0,.073);break;
      case 'timeout': pip(t,716,262,.56);phrase(t,[7,4,0],.19,-12,.061);break;
      case 'finish':
        music.gain.cancelScheduledValues(t);
        music.gain.setTargetAtTime(.07,t,.025);
        music.gain.setTargetAtTime(1,t+.67,.061);
        puff(t,.69,2900,142,.12,.01,impact);
        tone(impact,t+.71,154,.51,.33,.005,42);
        phrase(t+.72,call,.122,0,.084);
        break;
      case 'recall': pip(t,756,407,.37); pip(t+.19,420,637); break;
      case 'hello': pip(t,392,610); pip(t+.17,593,775,.33); break;
      case 'question': pip(t,397,424,.2,.066); pip(t+.14,433,621,.34,.082); break;
      case 'portal': {
        const room=s.portal.direction>0;
        puff(t,.26,room?760:2350,room?2850:650,.072,.035);
        break;
      }
      case 'rush':
        tone(impact,t,340,.46,.087,.014,1360,'glass');
        puff(t,.52,470,3510,.14,.17);
        break;
      case 'breakout':
        if(s.road)bell(t,19,.09);
        chime?.position.copy(s.pos);
        tone(impact,t,168,.51,.39,.003,37,'sine',.15);
        tone(impact,t,282,.30,.13,.006,74,'silk',.13);
        puff(t,.61,3650,235,.23,.068,impact);
        break;
      case 'ring': {
        const {contact,precision}=s.struck;
        chime?.position.copy(contact);
        const chain=s.run?.banked && !s.struck.entry && s.run.chain>0;
        const note=s.road?ascent[(s.streak-1)%ascent.length]:chain?call[(s.run.chain-1)%3]:hoops[s.struck.index%hoops.length];
        const f=freq(key+(s.struck.tunnel?ascent[s.rush.streak-1]:note));
        if(s.struck.ruby)bell(t+.11,19,.083);
        music.gain.cancelScheduledValues(t);
        music.gain.setTargetAtTime(.58,t,.012);
        music.gain.setTargetAtTime(1,t+.092,.105);
        // Body, glass fracture and tuned bell start on one sample.
        // The rush travels with Pip, the bell stays at the break.
        tone(impact,t,135,.15,.26+.06*precision,.003,42,'sine',.09);
        puff(t,.028,2200,5200,.146+.051*precision,.001,impact,'highpass');
        tone(impact,t,2450,.109,.033+.023*precision,.0015,2410);
        tone(impact,t,f,.86,.104,.005,f,'glass');
        puff(t,.41,3610,362,.117+.049*precision,.038);
        tone(impact,t+.012,f*2.008,.51,.03+.031*precision);
        tone(impact,t+relayTime-.02,f*1.48,.41,.024+.029*precision,.02,f*1.5,'glass');
        if(s.count===3 && !s.struck.tunnel)pip(t+.16,576,949);
        break;
      }
      case 'lap':
        phrase(t+.14,call,.116,0,.051);
        for(const i of [-12,-5,0,4])tone(music,t,freq(key+i),2.8,.049,.26,freq(key+i)*1.002,'bow');
        break;
      case 'sneeze':
        puff(t,.49,4320,410,.237,.019);
        pip(t,966,185,.31,.16); phrase(t,answer,.074,12,.047);
        for(let i=0;i<3;i++)pip(t+.47+i*.142,827-i*62,612-i*53,.171,.082);
        break;
    }
  }

  function measure(s,at,score) {
    const bar=(beat>>3)%4, slot=beat%8, root=score.roots[bar];
    const quiet=!s.hand || s.still>.86;
    const f=freq(key+root+base[slot]-12);
    if(!quiet || slot%2===0) tone(music,at,f,1.79,quiet ? .028:.038,.022,f*.999,'silk');
    if(slot===0) {
      const bass=freq(key+root-12);
      tone(music,at,bass,3.79,quiet ? .025:.046,.385,bass*1.002,'bow');
    }
    if(quiet) {
      if(slot===2 || slot===6) bell(at,call[(beat>>2)%5],.021);
      return;
    }
    if((slot%2===0 && s.count>=1) || (slot===3 && bar===2)){
      const melody=freq(key+score.lead[(beat>>1)%8]);
      tone(music,at,melody*.988,1.79,.047,.134,melody,score.color);
    }
    if(s.count>=3 && (slot===0 || slot===5))tone(music,at,177,.249,.053,.006,73);
    if((s.count>=5 && slot%2) || s.wind>.8)bell(at,12+answer[beat%5],.018);
    if(slot===7 && bar===3) phrase(at,call,.206,12,.017);
  }

  function dispose() {
    if(quiet)return;
    quiet=true;
    roar?.stop();roar?.disconnect();windBand?.disconnect();windLevel?.disconnect();
    hum?.stop(); hum?.disconnect();
    lift?.stop(); lift?.disconnect(); swell?.disconnect();
    for(const src of active) { src.stop(); src.disconnect(); }
    active.clear();
    for(const emitter of [spatial,chime,beacon]) if(emitter) {
      emitter.disconnect(); emitter.gain.disconnect(); emitter.removeFromParent();
    }
    for(const bus of [send,lowpass,echo,music,voice,impact,pulse,master]) bus?.disconnect();
  }
  return {
    update(s) {
      if(quiet)return;
      try {
        if(!ctx) begin();
        if(!ctx || ctx.state!=='running')return;
        spatial?.position.copy(s.pos);
        const now=ctx.currentTime, score=skies[s.sky];
        if(sky!==s.sky) { sky=s.sky; key=score.key; beat=0; next=now+.076; }
        if(s.approach>(rising ? .025 : .10)) {
          const note=s.road?ascent[s.streak%ascent.length]:s.rush.active?ascent[s.rush.streak]:hoops[s.hoop.index%hoops.length];
          const pitch=freq(key+note-5*(1-s.approach));
          if(rising)lift.frequency.setTargetAtTime(pitch,now,.018);
          else lift.frequency.setValueAtTime(pitch,now);
          swell.gain.setTargetAtTime(.042*s.approach,now,.014);
          rising=true;
        } else if(rising) {
          swell.gain.setTargetAtTime(0,now,.014);
          rising=false;
        }
        {
          const energy=Math.max(s.road?s.wind:s.rush.energy,.32*s.flourish);
          windBand.frequency.setTargetAtTime(240+1220*energy*energy,now,.085);
          windLevel.gain.setTargetAtTime(energy<.002?0:.155*energy,now,.053);
        }
        if(next<now)next=now;
        while(next<now+.135) { measure(s,next,score); beat++; next+=score.pulse; }
        beacon?.position.copy(s.gates[1].center);
        const phase=(next-now)/score.pulse;
        const gain=!s.run?.ended && s.hand && !s.recalling && !s.rush.active && !s.hoop.entry ?
          .008+.005*Math.cos(phase*Math.PI*2)+.009*s.approach : 0;
        pulse.gain.setTargetAtTime(gain,now,.035);
        if(beat===1 || s.events.includes('ring'))
          hum.frequency.setTargetAtTime(freq(key+hoops[s.gates[1].index%hoops.length]-19),now,.075);
        // Reserve the downbeat before the last glass chord can fill the cap.
        if(s.events.includes('breakout'))event('breakout',now,s);
        for(const name of s.events)if(name!=='breakout')event(name,now,s);
      } catch (error) {
        if(import.meta.env?.DEV) console.warn('Sky Noodle audio unavailable',error);
        dispose();
      }
    }, dispose,
  };
}

import { PositionalAudio } from '@iwsdk/core';
import { audioOut } from '../kit.js';
import { relayTime } from './courses.js';

// "Come fly with me": D F# A E' D'. The answer descends by a fourth.
// Each sky changes the harmony, voicing, tempo and counter-melody.
const call = [0,4,7,14,12];
const answer = [9,7,4,2,0];
// The three banks in Ribbon Run share a rising figure. Let the last
// sweep resolve to the home note instead of restarting mid-phrase.
const hoops = [0,4,7,9,12,14, 12,9,7,12,14,16, 14,9,12,16,19,12];
const run = [12,14,16,19,21];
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
    next=ctx.currentTime+.07;
  }
  function tone(bus,at,f,duration,gain,attack=.009,end=f,wave='sine') {
    if(active.size>=38 || (bus===music && active.size>=30))return;
    const osc=ctx.createOscillator(), env=ctx.createGain();
    if(waves[wave]) osc.setPeriodicWave(waves[wave]);
    else osc.type=wave;
    osc.frequency.setValueAtTime(f,at);
    osc.frequency.exponentialRampToValueAtTime(end,at+duration*.71);
    env.gain.setValueAtTime(.0001,at);
    env.gain.exponentialRampToValueAtTime(gain,at+attack);
    env.gain.exponentialRampToValueAtTime(.0001,at+duration);
    osc.connect(env); env.connect(bus);
    osc.onended=()=>{ active.delete(osc); osc.disconnect(); env.disconnect(); };
    active.add(osc); osc.start(at); osc.stop(at+duration+.01);
  }
  function puff(at,time,center,end,level,attack,bus=voice) {
    if(active.size>=38) return;
    const src=ctx.createBufferSource(), band=ctx.createBiquadFilter(), env=ctx.createGain();
    src.buffer=air;
    band.type='bandpass'; band.Q.value=.72;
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
      case 'recall': pip(t,756,407,.37); pip(t+.19,420,637); break;
      case 'hello': pip(t,392,610); pip(t+.17,593,775,.33); break;
      case 'question': pip(t,397,424,.2,.066); pip(t+.14,433,621,.34,.082); break;
      case 'portal': {
        const room=s.portal.direction>0;
        puff(t,.26,room?760:2350,room?2850:650,.072,.035);
        break;
      }
      case 'bonk':
        tone(voice,t,330,.19,.14,.007,107,'voice');
        tone(voice,t+.095,139,.22,.072,.01,224,'voice');
        break;
      case 'ruby':
        phrase(t,[7,14,19],.045,12,.065);
        break;
      case 'bullseye':
        tone(impact,t+.028,freq(key+24+hoops[s.struck.index%hoops.length]),.4,.041,.004,undefined,'glass');
        break;
      case 'ring': {
        const {contact,precision}=s.struck;
        chime?.position.copy(contact);
        const f=freq(key+hoops[((s.count || s.gates.length)-1)%hoops.length]);
        // Soft knock and glass share the downbeat. A dead-centre pass
        // brings out the bright overtone, regardless of flight speed.
        music.gain.cancelScheduledValues(t);
        music.gain.setTargetAtTime(.58,t,.012);
        music.gain.setTargetAtTime(1,t+.092,.105);
        tone(impact,t,234,.154,.14+.036*precision,.004,94);
        // The intake stays on the rim. The softer rush follows Pip
        // across the plane, then the next gate lights on the fifth.
        puff(t,.116,1050,3810,.098,.012,impact);
        puff(t+.024,.31,3160,480,.09+.046*precision,.046);
        tone(impact,t,f,.86,.104,.005,f,'glass');
        tone(impact,t+.012,f*2.008,.51,.03+.031*precision);
        if(s.count)tone(impact,t+relayTime-.02,f*1.48,.41,.024+.029*precision,.02,f*1.5,'glass');
        if(s.count===3)pip(t+.16,576,949);
        break;
      }
      case 'lap':
        phrase(t+.14,call,.116,0,.051);
        for(let i=0;i<s.stars;i++)bell(t+.62+i*.18,12+call[i],.081);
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
    quiet=true;
    lift?.stop(); lift?.disconnect(); swell?.disconnect();
    for(const src of active) { src.stop(); src.disconnect(); }
    active.clear();
    for(const emitter of [spatial,chime]) if(emitter) {
      emitter.disconnect(); emitter.gain.disconnect(); emitter.removeFromParent();
    }
    for(const bus of [send,lowpass,echo,music,voice,impact,master]) bus?.disconnect();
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
          const pitch=freq(key+hoops[s.count%hoops.length]-5*(1-s.approach));
          if(rising)lift.frequency.setTargetAtTime(pitch,now,.018);
          else lift.frequency.setValueAtTime(pitch,now);
          swell.gain.setTargetAtTime(.042*s.approach,now,.014);
          rising=true;
        } else if(rising) {
          swell.gain.setTargetAtTime(0,now,.014);
          rising=false;
        }
        if(next<now)next=now;
        while(next<now+.135) { measure(s,next,score); beat++; next+=score.pulse; }
        // Neighbouring stars can be collected on the same frame.
        // Keep each pitch distinct even on a fast sweep.
        if(s.events.includes('bead')){
          let at=now;
          for(const bead of s.beads)if(bead.hit===s.time){
            tone(voice,at,freq(key+run[bead.note%run.length]),.24,.062,.006,undefined,'glass');
            at+=.036;
          }
        }
        for(const name of s.events)event(name,now,s);
      } catch (error) {
        if(import.meta.env?.DEV) console.warn('Sky Noodle audio unavailable',error);
        dispose();
      }
    }, dispose,
  };
}

import { PositionalAudio } from '@iwsdk/core';
import { audioOut } from '../kit.js';

// "Come fly with me": D F# A E' D'. The answer descends by a fourth.
// Each sky changes the harmony, voicing, tempo and counter-melody.
const call = [0,4,7,14,12];
const answer = [9,7,4,2,0];
const hoops = [...call,9,19];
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
  let ctx,music,voice,spatial,master,echo,send,lowpass,air;
  let next=0,beat=0,key=0,sky=-1,quiet=false,variation=0;
  const active=new Set(), waves={};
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
    if(ear) {
      spatial=new PositionalAudio(ear);
      spatial.setRefDistance(.58); spatial.setRolloffFactor(.59); spatial.setVolume(.62);
      spatial.setNodeSource(voice); parent.add(spatial);
    } else voice.connect(master);
    next=ctx.currentTime+.07;
  }
  function tone(bus,at,f,duration,gain,attack=.009,end=f,wave='sine') {
    if(active.size>=38)return;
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
  function puff(at,time,center,end,level,attack) {
    if(active.size>=38) return;
    const src=ctx.createBufferSource(), band=ctx.createBiquadFilter(), env=ctx.createGain();
    src.buffer=air;
    band.type='bandpass'; band.Q.value=.72;
    band.frequency.setValueAtTime(center,at);
    band.frequency.exponentialRampToValueAtTime(end,at+time);
    env.gain.setValueAtTime(0,at);
    env.gain.linearRampToValueAtTime(level,at+attack);
    env.gain.exponentialRampToValueAtTime(.0001,at+time);
    src.connect(band); band.connect(env); env.connect(voice);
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
      case 'hush':
        music.gain.cancelScheduledValues(t);
        music.gain.setTargetAtTime(.056,t,.083);
        puff(t+.55,.61,1750,238,.071,.24);
        break;
      case 'invite':
        pip(t,418,689,.29,.071);
        bell(t+.29,12,.04); bell(t+.49,s.play.kind==='gift'?19:16,.051); break;
      case 'find': if(!s.events.includes('won')) bell(t,call[s.play.index-1]+12,.062); break;
      case 'won': phrase(t,[7,12,16,19],.12,0,.059); pip(t+.22,547,864); break;
      case 'wonder':
        for(let i=0;i<4;i++) {
          const f=freq(key+call[i]);
          tone(music,t+.18*i,f,2.76,.034,.31,f*1.005,skies[s.sky].color);
        }
        break;
      case 'reply': pip(t+.58,790,557,.26,.074); break;
      case 'oops': pip(t,511,193,.19); break;
      case 'offer': pip(t,412,573,.32,.062); break;
      case 'gift': phrase(t,[0,7,14,16],.167,12,.042); break;
      case 'bye': pip(t,654,423,.41,.069); pip(t+.38,416,294,.59,.071); break;
      case 'tiny': puff(t,.23,3960,573,.138,.017); pip(t,1128,386,.18,.105); break;
      case 'secret': bell(t,16,.039); bell(t+.22,23,.039); break;
      case 'duet':
        for(let i=0;i<5;i++){
          const pitch=freq(key+call[i]);
          bell(t+.63*i,call[i],.049);
          pip(t+.63*i+.24,pitch*.91,pitch,.27,.083);
        }
        break;
      case 'hello': pip(t,392,610); pip(t+.17,593,775,.33); break;
      case 'perch': pip(t,530,298,.52,.08); break;
      case 'purr':
        for(let i=0;i<8;i++)pip(t+i*.084,234+i*6,186+i*7,.17,.055);
        break;
      case 'loop': case 'weave': case 'chase':
        pip(t,340,740,.39); pip(t+.29,706,577,.21); break;
      case 'peek': case 'wiggle': pip(t,492,792,.174); pip(t+.14,709,382,.21); break;
      case 'question': case 'dance': pip(t,397,424,.2,.066); pip(t+.14,433,621,.34,.082); break;
      case 'wave': pip(t,646,452,.32); pip(t+.31,594,391,.32); break;
      case 'yawn': puff(t+.29,.76,1398,420,.046,.27); pip(t,218,491,.67,.088); pip(t+.46,443,146,.85,.07); break;
      case 'heart': case 'praise': phrase(t,call,.128,0,.041); break;
      case 'catch': bell(t,19,.069); pip(t+.16,492,687); break;
      case 'release': phrase(t,[16,19,26],.085,0,.04); break;
      case 'hiccup': pip(t,196,882,.16); break;
      case 'sniff':
        puff(t,.29,810,2490,.075,.161);
        puff(t+.37,.41,987,3100,.085,.28);
        pip(t,336,479,.32,.065); pip(t+.37,409,686,.32,.075); break;
      case 'sneeze':
        puff(t,.49,4320,410,.237,.019);
        pip(t,966,185,.31,.16); phrase(t,answer,.074,12,.047); break;
      case 'giggle':
        for(let i=0;i<3;i++)pip(t+i*.142,827-i*62,612-i*53,.171,.082);
        break;
      case 'pop': tone(voice,t,1233,.187,.086,.015,96); break;
      case 'music': phrase(t+.069,call,.074,12,.038); bell(t,hoops[s.count-1]); break;
      case 'blossom': case 'moon': case 'butterfly': case 'twin': case 'crown': case 'sun':
        bell(t,hoops[s.count-1]); bell(t+.081,hoops[s.count-1]+12,.046);
        if(name==='butterfly')pip(t+.16,576,949);
        if(name==='twin')bell(t+.164,s.fork>0?7:9,.046);
        break;
      case 'coronation':
        music.gain.cancelScheduledValues(t);
        music.gain.setTargetAtTime(1,t,.072);
        phrase(t,call,.142,0,.061);
        for(const i of [-12,-5,0,4])tone(music,t,freq(key+i),3.8,.054,.31,freq(key+i)*1.002,'bow');
        break;
      case 'scatter': phrase(t,answer,.116,12,.052); break;
      case 'gather': pip(t+.55,752,394,.68,.063); break;
      case 'bloom': bell(t,call[beat%5]+7,.065); break;
      case 'dive': puff(t,.32,803,1810,.052,.13); tone(voice,t,530,.25,.051,.112,314); break;
    }
  }

  function measure(s,at,score) {
    if(s.mode==='festival' && s.phase<1.22) return;
    const bar=(beat>>3)%4, slot=beat%8, root=score.roots[bar];
    const quiet=s.mode==='perch'||s.sleepy>.43||s.mode==='return'||s.mode==='sniff';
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
    if((s.count>=5 && slot%2) || s.mode==='dance')bell(at,12+answer[beat%5],.018);
    if(slot===7 && bar===3) phrase(at,call,.206,12,.017);
  }

  function dispose() {
    quiet=true;
    for(const src of active) { src.stop(); src.disconnect(); }
    active.clear();
    if(spatial) { spatial.disconnect(); spatial.gain.disconnect(); spatial.removeFromParent(); }
    for(const bus of [send,lowpass,echo,music,voice,master]) bus?.disconnect();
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
        if(next<now)next=now;
        while(next<now+.135) { measure(s,next,score); beat++; next+=score.pulse; }
        for(const name of s.events)event(name,now,s);
      } catch (error) {
        if(import.meta.env?.DEV) console.warn('Sky Noodle audio unavailable',error);
        dispose();
      }
    }, dispose,
  };
}

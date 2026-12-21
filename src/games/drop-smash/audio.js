import { PositionalAudio } from 'three';
import { clamp } from './layout.js';

// Modal strike (base Hz, decay, downward sweep, noise share, noise cutoff,
// second mode ratio), plus a material-specific train of micro-impacts.
const voices={
  roll:[356,.197,.13,.7,917,3.14], wood:[183,.146,.43,.43,810,2.83], click:[944,.073,.09,.31,3420,1.52],
  latch:[490,.156,.16,.53,2600,3.07], pick:[281,.087,.33,.18,884,1.98],
  stretch:[267,.183,-.72,.28,500,1.37], water:[115,.143,.64,.33,912,2.35],
  slosh:[137,.285,.61,.85,1220,2.7], pop:[239,.092,.73,.79,3840,1.53],
  splash:[127,.43,.74,.94,3900,2.45], drip:[665,.082,-.74,.16,1670,1.45],
  run:[271,.344,.16,.92,2410,1.3], wash:[0,1.26,0,0,0,0],
  bottle:[513,.174,.034,.22,2640,2.76], flask:[359,.132,.02,.32,2200,3.18],
  marbles:[397,.124,.04,.19,2470,2.52], marble:[862,.078,.018,.14,2890,1.68],
  dice:[478,.146,.067,.23,1990,2.11], die:[552,.062,.22,.61,2100,1.75],
  spring:[317,.15,.14,.24,1830,2.93], ball:[165,.112,.49,.086,860,1.68],
  soda:[685,.137,.025,.16,2960,2.24], fizz:[463,.58,-.22,.94,5630,1.86],
  fracture:[1120,.30,.017,.46,4600,1.89], tinkle:[1320,.108,.012,.13,3310,1.43],
  melon:[81,.199,.56,.53,673,2.65], split:[134,.272,.73,.88,1651,1.69],
  seed:[953,.036,.35,.61,2330,2.36], paint:[209,.163,.68,.78,950,1.38],
  dye:[119,.218,.51,.87,783,1.42], beads:[1231,.114,.09,.4,2640,1.34],
  jelly:[106,.276,.36,.21,620,1.58], ice:[874,.228,.016,.24,4801,2.86],
  egg:[671,.109,.42,.79,3412,1.25], honey:[87,.319,.69,.68,435,1.65],
  cake:[102,.167,.61,.92,652,2.3], crunch:[138,.26,.4,.91,2230,2.2],
};
const breakup={
  bottle:['fracture','splash'],flask:['fracture','slosh'],beads:['fracture','beads'],
  ice:['crunch','tinkle'],melon:['split','slosh'],water:['pop','splash'],dye:['pop','dye'],
  honey:['fracture','honey'],jelly:['dye','jelly'],egg:['egg','slosh'],cake:['crunch','cake'],
  paint:['paint','dye'],marbles:['fracture','marble'],dice:['fracture','die'],
  spring:['fracture','ball'],soda:['fracture','fizz'],
};

// Short, damped resonances. Each water bubble has its own start time,
// radius (frequency), rising pitch and decay, independent of the hiss.
function resonator(out,rate,at,length,freq,level,sweep=0) {
  const start=Math.round(rate*at), n=Math.min(out.length-start,Math.round(rate*length));
  let phase=0;
  for(let i=0;i<n;i++) {
    const t=i/n;
    phase+=Math.PI*2*freq*(1+sweep*t)/rate;
    out[start+i]+=level*Math.sin(phase)*Math.min(1,i/19)*(1-t)**3;
  }
}

function waterSound(y,rate,key) {
  const wash=key==='wash', splash=key==='splash', soda=key==='fizz', drip=key==='drip';
  const duration=y.length/rate;
  const cutoff=wash ? .115:soda ? .52:.31;
  let slow=0, high=0, mid=0;
  for(let i=0;i<y.length;i++) {
    const t=i/y.length;
    high+=(Math.random()*2-1-high)*cutoff;
    mid+=(high-mid)*cutoff;
    slow+=(mid-slow)*.023;
    const env=wash ? Math.sin(Math.PI*t)**2 : Math.min(1,i/(rate*.013))*(1-t)**2;
    y[i]=(mid-slow)*env*(drip ? .1:1.26)*(.87+.13*Math.sin(17*t));
  }
  if(splash || key==='slosh') {
    resonator(y,rate,0,.14,126,.48,-.67);
    resonator(y,rate,.02,.21,199,.21,-.6);
  }
  const count=wash ? 24:soda ? 98:drip ? 1:splash ? 68:32;
  for(let i=0;i<count;i++) {
    const at=drip ? .002:duration*(wash ? .12+Math.random()*.7:Math.random()**1.4*.88);
    const f=drip ? 724:soda ? 1300+Math.random()*2100:(wash ? 320:185)+Math.random()**2*990;
    const gain=drip ? .64:(wash ? .058:soda ? .085:.17)*(1-at/duration);
    resonator(y,rate,at,drip ? .077:.015+19/f,f,gain,.22+Math.random()*.52);
  }
}

function synth(ctx,name,model) {
  const [pitch,duration,bend,noise,cutoff,ratio]=model;
  const rate=24000;
  const out=ctx.createBuffer(1,Math.round(rate*duration),rate), y=out.getChannelData(0);
  if(['fizz','run','wash','slosh','splash','drip'].includes(name)) {
    waterSound(y,rate,name);
  } else {
    const glass=['fracture','bottle','flask','marbles','soda','dice','spring','ice','tinkle'].includes(name);
    const rough=['roll','split','crunch','fracture','beads'].includes(name);
    const tone=(rough ? .15:.76)*(1-noise);
    resonator(y,rate,0,duration,pitch,tone,-bend);
    resonator(y,rate,0,duration*.65,pitch*ratio,tone*.41,-bend*.41);
    if(glass) {
      resonator(y,rate,0,.055,226,.33,-.13);
      resonator(y,rate,.003,duration*.86,pitch*1.47,.19);
    }
    let low=0;
    for(let i=0;i<y.length;i++){
      const t=i/y.length;
      low+=(Math.random()*2-1-low)*Math.min(.86,cutoff/rate*4);
      const env=name==='roll' ? Math.sin(Math.PI*t) : Math.min(1,i/23)*(1-t)**(glass ? 8:4);
      y[i]+=env*noise*low;
    }
    if(rough) {
      const n=name==='fracture'?22:name==='beads'?13:9;
      for(let j=0;j<n;j++){
        const t=(j+Math.random())/n;
        const f=pitch*(.58+Math.random()*1.23);
        const env=name==='roll' ? .14*Math.sin(t*Math.PI):.36*(1-t);
        resonator(y,rate,t*t*duration*.8,.02+Math.random()*.046,f,env);
      }
    }
  }
  // Preserve timbre, but keep variation in the generated sample from
  // making one particular launch unexpectedly loud.
  let peak=0;
  for(const sample of y) peak=Math.max(peak,Math.abs(sample));
  const gain=Math.min(1.4,.83/Math.max(.001,peak));
  for(let i=0;i<y.length;i++) y[i]*=gain;
  return out;
}

// Relative trims are applied before summing. No automatic make-up gain.
const trim={wash:.26,run:.48,tinkle:.45,fracture:.72,beads:.62,ice:.7,fizz:.58,
  marble:.8,click:.66,roll:.6,pick:.68,stretch:.62,latch:.62,drip:.63,slosh:.78};
const delayBetween={wash:1.5,tinkle:.089,beads:.072,marble:.058,die:.061,roll:.103,
  fracture:.076,drip:.067,splash:.078,pop:.069,run:.14,stretch:.09};
export function courtyardSound(root,listener,dock,court,gate) {
  const buffers=new Map(), pool=[], last=new Map();
  let ctx, mix, filter, limit, early, tail;
  function init() {
    const head=listener?.();
    if(!head) return;
    ctx=head.context;
    for(const [key,v] of Object.entries(voices)) buffers.set(key,synth(ctx,key,v));
    mix=ctx.createGain();
    filter=ctx.createBiquadFilter();
    filter.type='lowpass'; filter.frequency.value=4900; filter.Q.value=-3;
    limit=ctx.createWaveShaper();
    limit.curve=Float32Array.from({length:2049},(_,i)=>.26*Math.tanh((i/1024-1)/.26));
    mix.connect(filter).connect(limit).connect(head.getInput());
    early=ctx.createDelay(.2); early.delayTime.value=.061;
    tail=ctx.createGain(); tail.gain.value=.063;
    early.connect(tail).connect(mix);
    for(let i=0;i<13;i++) {
      const speaker=new PositionalAudio(head);
      speaker.panner.panningModel='equalpower';
      speaker.setRefDistance(1.1); speaker.setRolloffFactor(.48);
      speaker.gain.disconnect(); speaker.gain.connect(mix); speaker.gain.connect(early);
      root.add(speaker);
      pool.push({speaker,until:0});
    }
  }
  init();
  function trigger(key,p,amp,frame,delay=0,step=0) {
    const buffer=buffers.get(key);
    if(!buffer || ctx.state!=='running') return;
    const now=ctx.currentTime, at=now+delay;
    if((last.get(key)??-Infinity)>now-(delayBetween[key]??.038)) return;
    const voice=pool.find(v=>v.until<=now);
    if(!voice) return;
    const {speaker}=voice;
    if(voice.source) voice.source.disconnect();
    const src=ctx.createBufferSource();
    src.buffer=buffer;
    const pitch=key==='wash' ? 1:.91+Math.random()*.146+.064*amp-.008*(step??0);
    src.playbackRate.value=pitch;
    if (p) speaker.position.copy(p);
    else if(gate) speaker.position.fromArray(gate);
    if(frame) speaker.position.applyMatrix4(frame.matrix);
    const active=pool.reduce((n,v)=>n+(v.until>now?1:0),0);
    speaker.gain.gain.value=clamp(amp)*.162*(trim[key]??1)/Math.sqrt(1+active*.21);
    src.connect(speaker.panner);
    speaker.hasPlaybackControl=false;
    speaker.updateMatrixWorld(true);
    src.start(at);
    last.set(key,now);
    voice.source=src; voice.until=at+buffer.duration/pitch;
  }
  return {
    play(key,p,amp,broken=false,step,near=false) {
      if(!ctx) init();
      if(!ctx) return;
      const frame=near || !p || key==='stretch' || key==='wood' ? dock:court;
      if(broken && breakup[key]) {
        const [a,b]=breakup[key];
        trigger(a,p,amp,frame); trigger(b,p,amp*.86,frame,.034);
      } else {
        trigger(key,p,amp,frame,0,step);
        if((key==='bottle'||key==='flask'||key==='soda') && amp>.23) trigger('slosh',p,amp*.35,frame,.029);
      }
    },
    dispose() {
      for(const {speaker,source} of pool) {
        source?.stop(); source?.disconnect(); speaker.panner.disconnect(); speaker.gain.disconnect();
        speaker.removeFromParent();
      }
      early?.disconnect(); tail?.disconnect(); mix?.disconnect(); filter?.disconnect(); limit?.disconnect();
      buffers.clear(); pool.length=0;
    },
  };
}

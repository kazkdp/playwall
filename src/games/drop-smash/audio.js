import { PositionalAudio } from 'three';
import { knobs, clamp } from './layout.js';

// Modal strike (base Hz, decay, downward sweep, noise share, noise cutoff,
// second mode ratio), plus a material-specific train of micro-impacts.
const voices={
  roll:[356,.197,.13,.7,917,3.14], wood:[183,.146,.43,.43,810,2.83], click:[944,.073,.09,.31,3420,1.52],
  latch:[490,.156,.16,.53,2600,3.07], pick:[281,.087,.33,.18,884,1.98],
  stretch:[267,.183,-.72,.28,500,1.37], water:[115,.143,.64,.33,912,2.35],
  slosh:[137,.285,.61,.85,1220,2.7], pop:[239,.092,.73,.79,3840,1.53],
  splash:[127,.43,.74,.94,3900,2.45], drip:[665,.082,-.74,.16,1670,1.45],
  run:[271,.344,.16,.92,2410,1.3], wash:[83,1.12,.66,.97,1780,1.5],
  bottle:[513,.174,.034,.22,2640,2.76], flask:[359,.132,.02,.32,2200,3.18],
  marbles:[397,.124,.04,.19,2470,2.52], marble:[862,.078,.018,.14,2890,1.68],
  dice:[478,.146,.067,.23,1990,2.11], die:[552,.062,.22,.61,2100,1.75],
  spring:[317,.15,.14,.24,1830,2.93], ball:[165,.112,.49,.086,860,1.68],
  soda:[685,.137,.025,.16,2960,2.24], fizz:[463,.58,-.22,.94,5630,1.86],
  fracture:[1370,.324,.017,.51,6800,1.89], tinkle:[1682,.119,.012,.13,3310,1.43],
  melon:[81,.199,.56,.53,673,2.65], split:[134,.272,.73,.88,1651,1.69],
  seed:[953,.036,.35,.61,2330,2.36], paint:[209,.163,.68,.78,950,1.38],
  dye:[119,.218,.51,.87,783,1.42], beads:[1231,.114,.09,.4,2640,1.34],
  jelly:[106,.276,.36,.21,620,1.58], ice:[874,.228,.016,.24,4801,2.86],
  egg:[671,.109,.42,.79,3412,1.25], honey:[87,.319,.69,.68,435,1.65],
  cake:[102,.167,.61,.92,652,2.3], crunch:[138,.26,.4,.91,2230,2.2],
};
const breakup={
  bottle:['fracture','splash'],flask:['fracture','slosh'],beads:['fracture','beads'],
  ice:['crunch','tinkle'],melon:['split','dye'],water:['pop','splash'],dye:['pop','paint'],
  honey:['fracture','honey'],jelly:['dye','jelly'],egg:['egg','slosh'],cake:['crunch','cake'],
  paint:['latch','dye'],marbles:['fracture','marble'],dice:['fracture','die'],
  spring:['fracture','ball'],soda:['fracture','fizz'],
};

function synth(ctx,name,model) {
  const [pitch,duration,bend,noise,cutoff,ratio]=model;
  const rate=24000, frames=Math.round(rate*duration);
  const out=ctx.createBuffer(1,frames,rate), y=out.getChannelData(0);
  const glass=name==='fracture'||name==='beads';
  const spray=['fizz','run','wash','slosh','splash'].includes(name);
  let phase=0,low=0,prev=0;
  for(let i=0;i<frames;i++){
    const t=i/frames;
    phase+=Math.PI*2*pitch/rate*(1-bend*t)*(name==='jelly'?1+.39*Math.sin(t*17):1);
    const tone=.63*Math.sin(phase)+.26*Math.sin(phase*ratio)+.11*Math.sin(phase*3.67);
    low+=(Math.random()*2-1-low)*Math.min(.94,cutoff/rate*5);
    prev+=(low-prev)*.041;
    const attack=Math.min(1,i/(spray?390:28));
    const env=attack*(1-t)**(spray?1.22:2.85);
    y[i]=env*((low-prev*.7)*noise*1.6+tone*(1-noise));
  }
  if(glass||spray||['split','crunch','wood','latch','honey','roll'].includes(name)){
    const count=glass?21:spray?41:10;
    for(let j=0;j<count;j++){
      const t=Math.random()*.83, start=Math.floor(t*frames);
      const freq=(glass?1300:spray?350:pitch)*(.7+Math.random()*1.83);
      const n=Math.min(frames-start,Math.floor((.009+Math.random()*.042)*rate));
      for(let k=0;k<n;k++){
        const u=k/n;
        const tick=Math.sin(k*freq/rate*6.283*(spray?1+u*.54:1));
        y[k+start]+=(glass ? .3:.19)*tick*(1-u)**3*(1-t);
      }
    }
  }
  return out;
}

export function courtyardSound(root,listener) {
  const buffers=new Map(), pool=[], last=new Map();
  let ctx, compressor, early, tail;
  function init() {
    const head=listener?.();
    if(!head) return;
    ctx=head.context;
    for(const [key,v] of Object.entries(voices)) buffers.set(key,synth(ctx,key,v));
    compressor=ctx.createDynamicsCompressor();
    compressor.threshold.value=-21; compressor.knee.value=15; compressor.ratio.value=6;
    compressor.attack.value=.003; compressor.release.value=.16;
    compressor.connect(head.getInput());
    early=ctx.createDelay(.2); early.delayTime.value=.069;
    tail=ctx.createGain(); tail.gain.value=.117;
    early.connect(tail).connect(compressor);
    for(let i=0;i<13;i++) {
      const speaker=new PositionalAudio(head);
      speaker.panner.panningModel='equalpower';
      speaker.setRefDistance(.93); speaker.setRolloffFactor(.72);
      speaker.gain.disconnect(); speaker.gain.connect(compressor); speaker.gain.connect(early);
      root.add(speaker);
      pool.push({speaker,until:0});
    }
  }
  init();
  function trigger(key,p,amp,delay=0,step=0) {
    const buffer=buffers.get(key);
    if(!buffer || ctx.state!=='running') return;
    const now=ctx.currentTime, at=now+delay;
    if((last.get(key)??-1)>now-.029) return;
    const voice=pool.find(v=>v.until<=now);
    if(!voice) return;
    const {speaker}=voice;
    if(voice.source) voice.source.disconnect();
    const src=ctx.createBufferSource();
    src.buffer=buffer;
    const pitch=.91+Math.random()*.146+.064*amp-.008*(step??0);
    src.playbackRate.value=pitch;
    if (p) speaker.position.copy(p);
    else speaker.position.fromArray(knobs.gate);
    speaker.gain.gain.value=clamp(amp*.23,.017,.22);
    src.connect(speaker.panner);
    speaker.hasPlaybackControl=false;
    speaker.updateMatrixWorld(true);
    src.start(at);
    last.set(key,now);
    voice.source=src; voice.until=at+buffer.duration/pitch;
  }
  return {
    play(key,p,amp,broken=false,step) {
      if(!ctx) init();
      if(!ctx) return;
      if(broken && breakup[key]) {
        const [a,b]=breakup[key];
        trigger(a,p,amp); trigger(b,p,amp*.86,.034);
      } else {
        trigger(key,p,amp,0,step);
        if((key==='bottle'||key==='flask'||key==='soda') && amp>.23) trigger('slosh',p,amp*.35,.029);
      }
    },
    dispose() {
      for(const {speaker,source} of pool) {
        source?.stop(); source?.disconnect(); speaker.panner.disconnect(); speaker.gain.disconnect();
        speaker.removeFromParent();
      }
      early?.disconnect(); tail?.disconnect(); compressor?.disconnect();
      buffers.clear(); pool.length=0;
    },
  };
}

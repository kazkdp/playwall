import { JELLY, ICE, LAVA, POP, BLAST, RAINBOW } from './formations.js';

export const LIMIT=22;
// Mono Foley layers. Integrate swept partials and a resonant noise band once,
// then vary playback and spatial placement without rebuilding the waveform.
function sample(ctx,duration,layers) {
  const rate=ctx.sampleRate, buffer=ctx.createBuffer(1,Math.ceil(rate*duration),rate);
  const data=buffer.getChannelData(0);
  for(const [start,end,level,decay,delay=0,noise=0,attack=.002] of layers) {
    let phase=0,low=0,band=0;
    for(let i=Math.floor(delay*rate),j=0;i<data.length;i++,j++) {
      const t=j/rate, envelope=Math.min(1,t/attack)*Math.exp(-5*t/decay);
      const f=end+(start-end)*Math.exp(-t*4/decay);
      phase+=Math.PI*2*f/rate;
      const k=Math.min(.84,6.28*f/rate);
      low+=k*band;
      band+=k*(Math.random()*2-1-low-.63*band);
      data[i]+=level*envelope*((1-noise)*Math.sin(phase)+noise*band);
    }
  }
  return buffer;
}
function library(c) {
  const bank={};
  const make=(name,length,...layers)=>{ bank[name]=sample(c,length,layers); };
  make('power',.75,[90,272,.35,.74,0,0,.066],[810,2600,.12,.55,0,1,.11]);
  make('assemble',.52,...Array.from({length:6},(_,i)=>[1050+i*77,430,.2,.093,.055*i,.67]));
  make('ignite',.59,[176,510,.26,.5,0,0,.092],[352,1026,.14,.56,.05,.04,.12]);
  make('serve',.43,[396,200,.21,.37],[2600,390,.21,.42,0,.95,.05]);
  make('touch',.35,[309,104,.43,.22],[1750,570,.34,.093,0,.93],[831,860,.12,.24,.012]);
  make('smash',.42,[243,72,.56,.29],[990,340,.38,.14,0,.87],[552,720,.17,.34,.02]);
  make('bank',.38,[255,146,.27,.25],[635,623,.15,.29],[2470,910,.21,.12,0,.9]);
  make('hit',.21,[275,130,.47,.18],[3870,1870,.38,.084,.022,1],[1460,890,.21,.092,.046,.78]);
  make('break',.6,[1334,1311,.21,.31],[2117,2123,.17,.22,.009],[3238,3170,.08,.26,.025],
    [4700,2050,.26,.19,0,1],[1842,1750,.1,.19,.114],[2640,2490,.079,.22,.18],[1003,971,.068,.22,.262]);
  make('clatter',.26,[2510,1980,.12,.12,0,.53],[1404,1310,.08,.15,.042],[3292,3150,.067,.12,.105]);
  make('jelly',.34,[182,710,.44,.21],[114,350,.21,.21,.09],[870,1280,.2,.09,.02,.84]);
  make('ice',.5,[4700,3800,.38,.149,0,1],[2750,2710,.14,.36],[3980,3910,.084,.33,.093]);
  make('lava',.56,[172,62,.44,.41,0,.35],[680,210,.41,.25,.03,1],[3300,1700,.15,.47,.04,1]);
  make('pop',.38,...Array.from({length:5},(_,i)=>[265+i*42,810-i*51,.34,.096,.044*i,.24]));
  make('blast',.47,[195,56,.64,.42],[1260,161,.48,.3,0,.94]);
  make('rainbow',.64,...Array.from({length:6},(_,i)=>[568*1.167**i,561*1.167**i,.15,.29,i*.049,.08]));
  make('reveal',.83,[659,659,.14,.76,0,0,.03],[991,991,.1,.61,.125],[1648,1648,.06,.48,.24]);
  make('press',.45,[410,92,.57,.16],[1820,340,.49,.11,.016,.71],[317,290,.18,.41,.04]);
  make('charge',1.45,[83,428,.34,1.44,0,.02,.61],[171,868,.24,1.38,.07,.02,.68],[430,2600,.23,1.18,0,1,.5]);
  make('super',.59,[270,59,.63,.42],[1670,285,.51,.27,0,.85],[684,331,.22,.53,.013]);
  make('wave',.83,[106,47,.44,.68],[584,3210,.49,.78,0,.93,.17]);
  make('collapse',.7,[192,76,.37,.63],[2840,390,.38,.47,0,.93]);
  make('cheer',1,[523,523,.15,.5,.04],[784,784,.14,.58,.14],[1047,1047,.12,.64,.25],[1569,1569,.06,.61,.28]);
  make('recover',.37,[387,196,.2,.28],[254,476,.17,.26,.096]);
  return bank;
}

const special={[JELLY]:'jelly',[ICE]:'ice',[LAVA]:'lava',[POP]:'pop',[BLAST]:'blast',[RAINBOW]:'rainbow'};
export function soundscape(output) {
  let ctx,bus,compressor,bank,pan,gain,hum;
  const voices=new Set(), next={};
  function open() {
    if(ctx) return;
    const out=output();
    if(!out) return;
    ctx=out.ctx;
    bus=ctx.createGain();
    bus.gain.value=.58;
    compressor=ctx.createDynamicsCompressor();
    compressor.threshold.value=-17;
    compressor.knee.value=9;
    compressor.ratio.value=7;
    compressor.attack.value=.004;
    compressor.release.value=.14;
    bus.connect(compressor).connect(out.master);
    bank=library(ctx);
    gain=ctx.createGain();
    gain.gain.value=0;
    pan=ctx.createStereoPanner();
    gain.connect(pan).connect(bus);
    hum=[1,2.014].map(k=>{
      const osc=ctx.createOscillator();
      osc.frequency.value=110*k;
      osc.connect(gain);
      osc.start();
      return osc;
    });
    sound('power');
  }
  function release(v) {
    v.source.onended=null;
    v.source.disconnect();
    v.panner.disconnect();
    voices.delete(v);
  }
  function sound(name,x=0,kind=0) {
    if(!ctx) return;
    const now=ctx.currentTime;
    const minor=name==='clatter'||name==='hit'||name==='break';
    if(minor && (now<next[name] || voices.size>=LIMIT-6)) return;
    if(voices.size>=LIMIT) {
      const old=voices.values().next().value;
      old.source.stop();
      release(old);
    }
    next[name]=now+(name==='clatter'?.091:.046);
    const source=ctx.createBufferSource(), panner=ctx.createStereoPanner();
    source.buffer=bank[(name==='break' && special[kind]) || name];
    source.playbackRate.value=.965+.07*Math.random();
    panner.pan.value=Math.tanh(x*.82);
    source.connect(panner).connect(bus);
    const v={source,panner};
    voices.add(v);
    source.onended=()=>release(v);
    source.start();
  }
  function update(state) {
    if(!ctx) return;
    const b=state.orb,t=ctx.currentTime;
    const close=Math.max(0,1-b.p.distanceTo(state.head)*.54);
    const f=97+46*close+Math.min(28,b.v.length()*7)+b.charge*65;
    hum[0].frequency.setTargetAtTime(f,t,.054);
    hum[1].frequency.setTargetAtTime(f*2.014,t,.069);
    pan.pan.setTargetAtTime(Math.tanh(b.p.x-state.head.x),t,.03);
    const quiet=state.phase==='press'||state.phase==='waiting';
    gain.gain.setTargetAtTime(quiet?.001:.007+.027*close+.017*b.charge,t,.05);
  }
  function dispose() {
    if(!ctx) return;
    for(const v of voices) {v.source.stop();release(v);}
    for(const osc of hum) {osc.stop();osc.disconnect();}
    for(const node of [gain,pan,compressor,bus]) node.disconnect();
    ctx=bank=hum=gain=pan=compressor=bus=null;
  }
  return {open,sound,update,dispose,get count(){return voices.size;}};
}

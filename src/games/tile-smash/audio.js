import { JELLY, ICE, LAVA, POP, BLAST, RAINBOW, MIRROR } from './formations.js';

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
  make('ice',.5,[4700,3800,.31,.149,0,1],[396,132,.35,.3,.02,.47],[178,74,.3,.34,.089],[2750,2710,.14,.36],[3980,3910,.084,.33,.093]);
  make('lava',.56,[172,62,.44,.41,0,.35],[680,210,.41,.25,.03,1],[3300,1700,.15,.47,.04,1]);
  make('pop',.38,...Array.from({length:5},(_,i)=>[265+i*42,810-i*51,.34,.096,.044*i,.24]));
  make('blast',.47,[195,56,.64,.42],[1260,161,.48,.3,0,.94],[3390,760,.2,.38,.071,.91],[480,435,.23,.42,.03]);
  make('rainbow',.64,...Array.from({length:6},(_,i)=>[568*1.167**i,561*1.167**i,.15,.29,i*.049,.08]));
  make('mirror',.59,[1094,1087,.21,.44],[1781,1790,.1,.48],[4122,1722,.17,.12,0,.81],[442,1220,.19,.34,.016]);
  make('pressure',.32,[73,186,.41,.56,0,.3,.16],[1140,3400,.2,.53,.03,1,.18]);
  make('shield',.49,[241,194,.43,.45],[532,489,.28,.34],[2310,301,.28,.16,0,.65],[321,1030,.13,.25,.083]);
  make('duo',.63,[127,51,.64,.48],[1760,240,.45,.28,0,.74],[360,1100,.22,.48,.08]);
  make('latch',.41,[670,135,.48,.19,0,.53],[893,861,.14,.32,.015],[137,63,.38,.34,.043]);
  make('unlock',.91,[108,266,.31,.97,0,.44,.22],[713,122,.46,.21,0,.72],
    [490,94,.48,.26,.19,.69],[357,88,.53,.28,.36,.56],[91,380,.38,.65,.26,.01,.14]);
  for(let i=1;i<=3;i++) {
    const f=484*1.226**(i-1);
    make('key'+i,.85,[2470,1070,.25,.16,0,.93],[f,f,.24,.7],[f*1.51,f*1.5,.16,.54,.093],
      [f*2.04,f*2,.11,.56,.184],[230,720,.19,.87,0,.07,.13],[3120,2730,.1,.24,.23,.68]);
  }
  make('charge',1.45,[83,428,.34,1.44,0,.02,.61],[171,868,.24,1.38,.07,.02,.68],[430,2600,.23,1.18,0,1,.5]);
  make('super',.59,[270,59,.63,.42],[1670,285,.51,.27,0,.85],[684,331,.22,.53,.013]);
  make('wave',.83,[106,47,.68,.68],[2870,270,.5,.21,0,.82],[194,92,.37,.57,.12],[584,3210,.49,.78,0,.93,.17]);
  make('collapse',.7,[192,76,.37,.63],[2840,390,.38,.47,0,.93]);
  make('cheer',1,[523,523,.15,.5,.04],[784,784,.14,.58,.14],[1047,1047,.12,.64,.25],[1569,1569,.06,.61,.28]);
  make('recover',.37,[387,196,.2,.28],[254,476,.17,.26,.096]);
  return bank;
}

const special={[JELLY]:'jelly',[ICE]:'ice',[LAVA]:'lava',[POP]:'pop',[BLAST]:'blast',[RAINBOW]:'rainbow',[MIRROR]:'mirror'};
// The shared game bus is independent of the SDK listener. Positions are
// transformed into head space locally, without altering the shared listener.
import { Matrix4, Vector3 } from 'three';
export function soundscape(output) {
  let ctx,bus,compressor,bank,pan,gain,hum,air,airGain,active=0,streak=0,last=-1;
  const pool=[], next={}, pos=new Vector3(), view=new Matrix4();
  function panner() {
    if(!ctx.createPanner) return ctx.createStereoPanner();
    const node=ctx.createPanner();
    node.panningModel='equalpower';
    node.refDistance=1.2;
    node.rolloffFactor=.23;
    return node;
  }
  function locate(node,x,y,z) {
    pos.set(x,y,z).applyMatrix4(view);
    if(node.positionX) {
      node.positionX.value=pos.x; node.positionY.value=pos.y; node.positionZ.value=pos.z;
    } else node.pan.value=Math.tanh(pos.x);
  }
  function open() {
    if(ctx) return;
    const out=output();
    if(!out) return;
    ctx=out.ctx;
    bus=ctx.createGain(); bus.gain.value=.54;
    compressor=ctx.createDynamicsCompressor();
    compressor.threshold.value=-16; compressor.knee.value=8;
    compressor.ratio.value=12; compressor.attack.value=.003; compressor.release.value=.13;
    bus.connect(compressor).connect(out.master);
    bank=library(ctx);
    for(let i=0;i<LIMIT;i++) {
      const node=panner(), volume=ctx.createGain();
      volume.connect(node).connect(bus);
      pool.push({node,volume,source:null,rank:0,start:0});
    }
    gain=ctx.createGain(); gain.gain.value=0;
    pan=panner();
    gain.connect(pan).connect(bus);
    hum=[1,2.014].map(k=>{
      const osc=ctx.createOscillator();
      osc.frequency.value=110*k; osc.connect(gain); osc.start();
      return osc;
    });
    air=ctx.createBufferSource();
    air.buffer=sample(ctx,1.3,[[870,780,.72,18,0,1]]);
    air.loop=true;
    airGain=ctx.createGain(); airGain.gain.value=0;
    air.connect(airGain).connect(pan);
    air.start();
    sound('power');
  }
  function release(v) {
    v.source.onended=null;
    v.source.disconnect();
    v.source=null;
    active--;
  }
  function sound(name,x=0,kind=0,y=0,z=-1.72,force=0,size=1) {
    if(!ctx) return;
    const now=ctx.currentTime;
    const event=(name==='break' && special[kind]) || name;
    const rank=name==='clatter'?0:name==='hit'||name==='break'?
      (kind===BLAST||kind===RAINBOW||kind===LAVA?2:1):
      name==='bank'||name==='recover'||name==='pressure'?2:3;
    if(rank<3 && (now<next[event] || active>=LIMIT-(rank===2?4:6))) return;
    let slot=pool[0];
    for(const v of pool) {
      if(!v.source) {slot=v; break;}
      if(v.rank<slot.rank || (v.rank===slot.rank && v.start<slot.start)) slot=v;
    }
    if(slot.source) {slot.source.stop(); release(slot);}
    next[event]=now+(rank===0?.105:rank===1?.054:.039);
    if(name==='break') {streak=now-last<.23?Math.min(8,streak+1):0; last=now;}
    const source=ctx.createBufferSource();
    source.buffer=bank[event];
    source.playbackRate.value=(.976+.048*Math.random())*
      (rank<3?(1+.024*streak+.042*force)/Math.sqrt(size):1+.064*force);
    slot.volume.gain.value=rank>=3?1:rank===2?.85:.77-.038*streak;
    locate(slot.node,x,y,z);
    slot.rank=rank; slot.start=now; slot.source=source;
    source.connect(slot.volume);
    source.onended=()=>release(slot);
    active++; source.start();
  }
  function update(state,root,head) {
    if(!ctx) return;
    if(head) view.copy(head.matrixWorld).invert().multiply(root.matrixWorld);
    else view.makeTranslation(-state.head.x,-state.head.y,-state.head.z);
    const b=state.orb,t=ctx.currentTime,speed=Math.min(6,b.v.length());
    const close=Math.max(0,1-b.p.distanceTo(state.head)*.54);
    const f=97+46*close+speed*5+b.charge*65;
    hum[0].frequency.setTargetAtTime(f,t,.054);
    hum[1].frequency.setTargetAtTime(f*(2.014+b.charge*.49),t,.069);
    locate(pan,b.p.x,b.p.y,b.p.z);
    const quiet=state.phase==='waiting'||state.phase==='gather'||state.phase==='launch'||state.stage.wave;
    gain.gain.setTargetAtTime(quiet?.001:.006+.023*close+.014*b.charge,t,.05);
    airGain.gain.setTargetAtTime(quiet?0:.012*speed*(.25+close),t,.043);
  }
  function dispose() {
    if(!ctx) return;
    for(const v of pool) {
      if(v.source) {v.source.stop(); release(v);}
      v.volume.disconnect(); v.node.disconnect();
    }
    pool.length=0;
    for(const osc of [...hum,air]) {osc.stop(); osc.disconnect();}
    for(const node of [airGain,gain,pan,compressor,bus]) node.disconnect();
    for(const key in next) delete next[key];
    streak=0; last=-1;
    ctx=bank=hum=gain=pan=compressor=bus=air=airGain=null;
  }
  return {open,sound,update,dispose,get count(){return active;}};
}

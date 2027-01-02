import { Matrix4, Vector3 } from 'three';
import { ease } from './layout.js';

// duration, resonant partial, sweep ratio, breath, level, priority.
// Render each transient once. The only one-shot nodes are the buffer
// sources themselves. Pan in the headset frame: kit has its own context.
const sounds={
  pleat:[.108,512,.7,.29,.17,2],frost:[.21,1850,.47,.79,.135,1],mallet:[.68,392,1,.025,.19,2],
  pluck:[.155,392,2.24,.085,.19,2],skid:[.164,1041,.23,.41,.14,1],
  bop:[.098,364,.39,.17,.16,0],
  moss:[.065,305,.62,.72,.075,0],step:[.079,617,.47,.28,.095,0],
  rustle:[.38,850,.63,.97,.14,1],snap:[.32,197,.69,.36,.48,3],
  test:[.185,325,.81,.21,.21,2],timber:[.3,119,.92,.075,.23,2],
  // A joint: soft wooden body, two ratchet teeth, then one bar of a tune.
  clack:[.3,139,.52,.31,.55,3],lock:[.12,610,1.42,.34,.21,2],note:[1.1,392,1,0,.26,3],
  pop:[.19,468,2.1,.2,.3,2],lean:[.3,690,1.36,.12,.07,1],
  creak:[.24,385,.61,.32,.15,1],
  visitor:[.54,872,1.48,.014,.09,2],
  plink:[.29,1064,.79,.035,.053,1],
  chime:[.47,1712,1.17,.04,.095,1],
  bounce:[.32,201,4.3,.13,.25,2],land:[.12,271,.6,.42,.14,1],
  palm:[.21,730,1.43,.22,.13,2],hello:[.29,784,1.29,.13,.135,2],
  surprise:[.36,905,.56,.18,.18,2],puff:[.45,659,.53,.93,.16,2],
  flower:[.7,419,2.44,.15,.12,2],wing:[.46,226,.71,.97,.24,1],
  ribbit:[.52,172,1.5,.10,.42,3],lick:[.16,300,3.6,.3,.34,3],gulp:[.34,240,.38,.1,.4,3],spit:[.3,180,3.2,.5,.42,3],
  splosh:[.4,620,.42,.6,.34,3],gloop:[.42,210,2.5,.16,.36,3],patter:[.12,1150,.6,.55,.07,1],
  ting:[.22,2350,1.25,.06,.085,1],
  huff:[.34,188,.55,.5,.3,2],tread:[.07,210,.5,.5,.12,0],
  boing:[.5,146,2.6,.05,.36,3],shoo:[.51,1320,.35,.14,.26,3],
  saved:[.52,1318,1.5,.03,.17,2],gust:[2.9,420,1.6,1,.5,3],
  call:[.75,881,1.37,.13,.26,3],cheer:[.77,841,1.26,.17,.23,3],
  lark:[.79,2380,1.27,.03,.073,0],frog:[.61,296,.57,.09,.099,0],
  bell:[1.53,681,1,0,.154,2],tinkle:[1.25,1487,1,0,.042,0],grass:[1.14,1200,1,1,.078,0],
  // A frozen lake sings: a crack far off, heard through a mile of ice.
  ice:[1.5,1750,.11,0,.052,0],
  whale:[3.1,172,1.62,0,.12,0],drip:[.26,820,1.9,0,.07,0],
  creek:[.89,2012,.61,.985,.067,0],insect:[.58,4100,.94,.26,.036,0],
};
function sound(ctx,name,[duration,base,ratio,noise]){
  const sr=24000,buf=ctx.createBuffer(1,sr*duration,sr),d=buf.getChannelData(0);
  const wooden=/^(pleat|mallet|snap|clack|lock|test|timber|step)$/.test(name);
  const voice=/hello|surprise|shoo|call|cheer|insect/.test(name);
  let angle=0,low=0,high=0;
  for(let i=0;i<d.length;i++){
    const t=i/sr,k=t/duration;
    const hz=base*ratio**k*(voice?1+.13*Math.sin(t*31)+.045*Math.sin(t*109):1);
    angle+=6.283185*hz/sr;
    if(name==='bell'||name==='tinkle'){
      // A short brass attack, then a pair of slowly beating partials.
      d[i]=Math.min(1,i/38)*(1-k)*(.51*Math.sin(angle)*Math.exp(-3*t)+
        .19*Math.sin(angle*1.004)*Math.exp(-4*t)+.27*Math.sin(angle*2.76)*Math.exp(-8*t)+
        .21*Math.sin(angle*4.17)*Math.exp(-15*t));
      continue;
    }
    if(name==='whale'||name==='drip'){
      // A long call sliding up through the water, or one drop off a leaf.
      const whale=name==='whale',glide=whale?angle+2.2*Math.sin(t*6.1)+5*Math.sin(t*1.7):angle;
      d[i]=(whale?Math.sin(k*Math.PI)**1.6:Math.min(1,i/90)*Math.exp(-15*k))*
        (.6*Math.sin(glide)+.2*Math.sin(glide*2.01)*(1-k)+.07*Math.sin(glide*3.02));
      continue;
    }
    if(name==='lark'||name==='frog'||name==='ribbit'){
      const bird=name==='lark',pulse=(k*(bird?4:2))%1;
      const arc=Math.sin(pulse*Math.PI);
      const chirp=angle+(bird?16:4)*Math.sin(pulse*6.28);
      d[i]=arc**4*(.58*Math.sin(chirp)+.23*Math.sin(chirp*2.04))*
        (bird?.84+.14*Math.sin(57*t):.68+.3*Math.cos(227*t));
      continue;
    }
    if(name==='note'){
      // A struck wooden bar: warm fundamental, quick fourth partial.
      d[i]=Math.min(1,i/60)*(1-k)*(.66*Math.sin(angle)*Math.exp(-4.2*t)+.2*Math.sin(angle*3.93)*Math.exp(-13*t)+
        .11*Math.sin(angle*2.002)*Math.exp(-6*t)+.09*Math.sin(angle*9.2)*Math.exp(-42*t));
      continue;
    }
    const white=Math.random()*2-1;
    low+=(white-low)*.09;high+=(white-high)*.64;
    const tap=.68*Math.sin(angle)+.27*Math.sin(angle*2.013)+.19*Math.sin(angle*3.21)*Math.exp(-6*k);
    const env=name==='gust'?Math.sin(k**.6*Math.PI)**1.5*(.8+.2*Math.sin(t*9)):voice?Math.sin(k*Math.PI)**.73*(.64+.35*Math.cos(t*34)):
      Math.min(1,i/72)*Math.exp(-k*(noise>.7?3:6))*(1-k);
    // A dry attack, then the hollow body and a much shorter edge knock.
    const grain=wooden?(.46*(high-low)*Math.exp(-39*k)+.27*Math.sin(angle*2.73)*Math.exp(-9*k)):0;
    d[i]=grain*Math.min(1,i/14)+env*((1-noise)*tap+noise*(high-low))*(name==='wing'?.55+.45*Math.cos(t*52):1);
  }
  return buf;
}
// The two existing looping voices follow the near and far banks.
const beds=[[340,560],[358,726],[520,818],[441,1080],[372,690],[290,1420]];
const calls=[['drip','whale'],['insect','insect'],['frog','tinkle'],['grass','lark'],['insect','tinkle'],['ice','tinkle']];
// G, C, E, G. The last joint lands on the octave and the chord opens above.
const tune=[1,4/3,5/3,2];
export function audio(output){
  const toEar=new Matrix4(),ear=new Vector3(),pool=[],buffers={},loops=[];
  const landmark=new Vector3();
  let ctx,bus,hum,next=0,lastStep=0,lastCall=0,bells=0,previousMap=-1;
  function open(){
    const out=output();
    if(!out||ctx)return;
    ctx=out.ctx;
    bus=ctx.createDynamicsCompressor();bus.threshold.value=-18;bus.ratio.value=5;bus.connect(out.master);
    for(const name in sounds) buffers[name]=sound(ctx,name,sounds[name]);
    for(let i=0;i<10;i++){
      const pan=ctx.createPanner(),gain=ctx.createGain();
      pan.panningModel='equalpower';pan.refDistance=.55;pan.rolloffFactor=.83;
      gain.connect(pan);pan.connect(bus);
      pool.push({pan,gain,until:0,rank:-1,point:new Vector3()});
    }
    const osc=ctx.createOscillator(),level=ctx.createGain(),pan=ctx.createPanner();
    osc.type='triangle';level.gain.value=0;osc.connect(level);level.connect(pan);pan.connect(bus);osc.start();
    hum={src:osc,gain:level,pan};
    for(let i=0;i<2;i++){
      const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain(),pan=ctx.createPanner();
      src.buffer=out.noise;src.loop=true;src.playbackRate.value=i?.74:.43;
      filter.type='bandpass';filter.frequency.value=i?1130:478;filter.Q.value=.68;
      gain.gain.value=0;src.connect(filter);filter.connect(gain);gain.connect(pan);pan.connect(bus);
      src.start();loops.push({src,filter,gain,pan});
    }
  }
  function move(pan,p){
    ear.copy(p).applyMatrix4(toEar);
    pan.positionX.value=ear.x;pan.positionY.value=ear.y;pan.positionZ.value=ear.z;
  }
  function play(name,point,type='',delay=0,mul=1){
    if(!ctx)return;
    if(name==='click'){
      play('clack',point);play('lock',point,'',.1);play('lock',point,'',.17,1.2);
      play('note',point,'',.05,tune[type%tune.length]);
      return;
    }
    if(name==='tight'){
      play('creak',point,'',.12,.62);
      [2,2.5,3,4].forEach((m,i)=>play('note',point,'',.5+i*.115,m));
      return;
    }
    const now=ctx.currentTime,[duration,,, ,vol,rank]=sounds[name];
    if(!rank && now-lastStep<.057)return;
    if(!rank)lastStep=now;
    if(name==='hello'&&now-lastCall<.24)return;
    if(name==='hello')lastCall=now;
    let slot;
    for(const v of pool){
      if(v.until<=now){slot=v;break}
      if(v.rank<rank && (!slot || v.rank<slot.rank))slot=v;
    }
    if(!slot)return;
    if(slot.src){slot.src.stop();slot.src.disconnect()}
    const rate=name==='mallet'?tune[type%4]*(type<4?.75:1.5):name==='visitor'?.67+.068*type:name==='bell'?1:name==='note'?mul:(type==='puff'?1.37:type==='chanterelle'?1.09:type==='brown'?.68:type==='parasol'?1.18:type==='ink'?.86:type==='glow'?1.29:1)*(.9+Math.random()*.2)*mul;
    slot.until=now+delay+duration/rate;slot.rank=rank;
    slot.point.copy(point);move(slot.pan,point);slot.gain.gain.value=vol;
    const src=ctx.createBufferSource();slot.src=src;
    src.buffer=buffers[name];src.playbackRate.value=rate;src.connect(slot.gain);src.start(now+delay);
    if(name==='snap'){play('timber',point,'',.034);play('creak',point,'',.09);play('rustle',point,'',.17)}
    if(name==='cheer'){play('hello',point,'brown',.085);play('chime',point,'',.27)}
    if(name==='palm')play('hello',point,type,.17);
    if(name==='step'&&Math.random()<.075)play('rustle',point,'',.04,1.8);
  }
  function update(s,root,head){
    if(!ctx)return;
    if(head)toEar.copy(head.matrixWorld).invert().multiply(root.matrixWorld);
    for(const v of pool)if(v.until>ctx.currentTime)move(v.pan,v.point);
    const {map,time,wind,light,villages}=s.world;
    const {dark,rain}=light,l=s.layout,gale=s.trouble?.force??0;
    if(previousMap!==map){previousMap=map;next=ctx.currentTime+1.4}
    if(map===2 && villages[2].count!==bells){
      bells=villages[2].count;
      play('bell',landmark.set(l.x,l.y+.74,l.depth+.39),'',.083);
    }
    // The joint sings higher as two ends come together.
    const near=s.track.chain?.hum??0,point=s.track.chain?.lean;
    if(point)move(hum.pan,point.from.x[point.end?12:0]);
    // The same voice buzzes for a pair of wings.
    const t=s.trouble,buzz=t?.buzz??0;
    if(buzz)move(hum.pan,t.p);
    hum.gain.gain.setTargetAtTime(s.phase!=='crossing'?0:buzz?buzz*(.10+.05*Math.sin(time*61)):.1*near,ctx.currentTime,.02);
    hum.src.frequency.setTargetAtTime(buzz?104+34*t.vel.length()+(t.mode==='aim'?40*ease(t.time):0):196*2**(near*1.35),ctx.currentTime,.03);
    for(let i=0;i<2;i++){
      const loop=loops[i];
      landmark.copy(i?s.track.exit.start:s.track.entry.end);
      move(loop.pan,landmark);
      // Slow swells wash against each window in turn.
      const swish=map===0?.012+.04*Math.max(0,Math.sin(time*.52+i*2.4))**2:0;
      const breeze=.039+.009*Math.sin(time+i)+wind*(map===3?.057:.018);
      const level=i&&time<3.58?0:swish+breeze+.039*rain+.16*gale;
      loop.gain.gain.setTargetAtTime(level,ctx.currentTime,.21);
      loop.filter.frequency.setTargetAtTime(beds[map][i]+123*Math.sin(time*.63)+rain*740+gale*420,ctx.currentTime,.24);
    }
    if(ctx.currentTime>next){
      next=ctx.currentTime+2.6+Math.random()*4.7;
      const far=time>3.58&&Math.random()<.52;
      const call=rain>.52?'creek':calls[map][+(map===1?dark>.49:Math.random()<.48)];
      landmark.set((Math.random()-.5)*l.w,l.y+(call==='frog'||call==='drip'?-.23:call==='whale'||call==='ice'?-.1:.45),far?l.depth+.43:-.56);
      play(call,landmark);
    }
  }
  return {open,play,update,dispose(){
    for(const v of [...pool,...loops,...(hum?[hum]:[])]){
      v.src?.stop();v.src?.disconnect();v.filter?.disconnect();v.pan.disconnect();v.gain.disconnect();
    }
    bus?.disconnect();ctx=null;pool.length=loops.length=0;
    for(const k in buffers)delete buffers[k];
  }};
}

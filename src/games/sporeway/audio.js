import { Matrix4, Vector3 } from 'three';

// duration, resonant partial, sweep ratio, breath, level, priority.
// Render each transient once. The only one-shot nodes are the buffer
// sources themselves. Pan in the headset frame: kit has its own context.
const sounds={
  pluck:[.155,392,2.24,.085,.19,2],skid:[.164,1041,.23,.41,.14,1],
  bop:[.098,364,.39,.17,.16,0],
  moss:[.065,305,.62,.72,.075,0],step:[.079,617,.47,.28,.095,0],
  rustle:[.38,850,.63,.97,.14,1],snap:[.32,197,.69,.36,.48,3],
  test:[.185,325,.81,.21,.21,2],timber:[.3,119,.92,.075,.23,2],
  creak:[.24,385,.61,.32,.15,1],seesaw:[.39,284,1.49,.38,.14,1],
  chime:[.47,1712,1.17,.04,.095,1],slide:[.59,749,.42,.72,.14,1],
  bounce:[.32,201,4.3,.13,.25,2],land:[.12,271,.6,.42,.14,1],
  palm:[.21,730,1.43,.22,.13,2],hello:[.29,784,1.29,.13,.135,2],
  surprise:[.36,905,.56,.18,.18,2],puff:[.45,659,.53,.93,.16,2],
  flower:[.7,419,2.44,.15,.12,2],wing:[.46,226,.71,.97,.24,1],
  bird:[.56,1824,1.27,.084,.2,3],shoo:[.51,1320,.35,.14,.26,3],
  call:[.75,881,1.37,.13,.26,3],cheer:[.77,841,1.26,.17,.23,3],
  creek:[.89,2012,.61,.985,.067,0],insect:[.58,4100,.94,.26,.036,0],
};
function sound(ctx,name,[duration,base,ratio,noise]){
  const sr=24000,buf=ctx.createBuffer(1,sr*duration,sr),d=buf.getChannelData(0);
  const wooden=/^(snap|test|timber|step)$/.test(name);
  const voice=/hello|surprise|shoo|call|bird|cheer|insect/.test(name);
  let angle=0,low=0,high=0;
  for(let i=0;i<d.length;i++){
    const t=i/sr,k=t/duration;
    const hz=base*ratio**k*(voice?1+.13*Math.sin(t*31)+.045*Math.sin(t*109):1);
    angle+=6.283185*hz/sr;
    const white=Math.random()*2-1;
    low+=(white-low)*.09;high+=(white-high)*.64;
    const tap=.68*Math.sin(angle)+.27*Math.sin(angle*2.013)+.19*Math.sin(angle*3.21)*Math.exp(-6*k);
    const env=voice?Math.sin(k*Math.PI)**.73*(.64+.35*Math.cos(t*34)):
      Math.min(1,i/72)*Math.exp(-k*(noise>.7?3:6))*(1-k);
    // A dry attack, then the hollow body and a much shorter edge knock.
    const grain=wooden?(.46*(high-low)*Math.exp(-39*k)+.27*Math.sin(angle*2.73)*Math.exp(-9*k)):0;
    d[i]=grain*Math.min(1,i/14)+env*((1-noise)*tap+noise*(high-low))*(name==='wing'?.55+.45*Math.cos(t*52):1);
  }
  return buf;
}
export function audio(output){
  const toEar=new Matrix4(),ear=new Vector3(),pool=[],buffers={},loops=[];
  let ctx,bus,next=0,lastStep=0,lastCall=0;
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
    const rate=(type==='puff'?1.37:type==='chanterelle'?1.09:type==='brown'?.68:type==='parasol'?1.18:type==='ink'?.86:type==='glow'?1.29:1)*(.9+Math.random()*.2)*mul;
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
    for(let i=0;i<2;i++){
      const l=loops[i];
      move(l.pan,i?s.track.exit.start:s.track.entry.end);
      const breeze=.052+.013*Math.sin(s.world.time+i)+.016*s.world.wind;
      const level=i&&s.world.time<3.58?0:breeze*(s.def.mood==='rain'?1.46:.81);
      l.gain.gain.setTargetAtTime(level,ctx.currentTime,.21);
      l.filter.frequency.value=(i?1030:460)+91*Math.sin(s.world.time*.63);
    }
    if(ctx.currentTime>next){
      next=ctx.currentTime+2+Math.random()*4;
      play(s.def.mood==='night'?'insect':Math.random()<.48?'creek':'creak',s.track.entry.end);
    }
  }
  return {open,play,update,dispose(){
    for(const v of [...pool,...loops]){
      v.src?.stop();v.src?.disconnect();v.filter?.disconnect();v.pan.disconnect();v.gain.disconnect();
    }
    bus?.disconnect();ctx=null;pool.length=loops.length=0;
    for(const k in buffers)delete buffers[k];
  }};
}

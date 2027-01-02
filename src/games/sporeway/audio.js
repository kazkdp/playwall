import { Matrix4, Vector3 } from 'three';
import { cast, cues, materials, scenery, surface, warnings } from './cues.js';
import { score } from './score.js';

// Vite includes the compressed takes in this game's lazy chunk. Start decoding
// during hidden construction, before opened(). Keep PCM private to one visit.
const files=import.meta.env
  ? import.meta.glob('./sounds/*.ogg',{eager:true,query:'?inline',import:'default'})
  : {};

const bars=[1,4/3,5/3,2];
export function audio(output,assets=files){
  const out=output();
  if(!out)return {open(){},play(){},update(){},dispose(){}};
  const {ctx,master}=out;
  const bank=new Map(),recent=new Map(),lastTake=new Map(),slots=[];
  const toEar=new Matrix4(),ear=new Vector3(),at=new Vector3();
  const pending=new AbortController();
  let opened=false,closed=false,decoded=false,state,trip,incident;
  let ship,gangway,nextAir,nextBuzz,nextPull,lastFoot=-1;
  const music=score(strike);
  const ready=Promise.all(Object.entries(assets).map(async ([path,url])=>{
    try{
      const response=await fetch(url,{signal:pending.signal});
      if(!response.ok)return;
      const sample=await ctx.decodeAudioData(await response.arrayBuffer());
      if(!closed)bank.set(path.split('/').pop().slice(0,-4),sample);
    }catch{
      // A damaged take only removes that variation. No retry on the frame path.
    }
  })).then(()=>{decoded=true});

  // Bound even sixteen identical, coincident peaks. Filter after saturation
  // so neither pitching up nor the soft knee can reintroduce sharp highs.
  const limit=ctx.createWaveShaper(),low=ctx.createBiquadFilter(),roll=ctx.createBiquadFilter();
  limit.curve=Float32Array.from({length:2049},(_,i)=>.46*Math.tanh((i-1024)/471));
  for(const filter of [low,roll]){
    filter.type='lowpass';filter.frequency.value=3950;filter.Q.value=-3;
  }
  limit.connect(low);low.connect(roll);roll.connect(master);
  // A source can start only once. Prepare its replacement on the ended
  // event, so the usual hit doesn't allocate or wire nodes in the XR frame.
  function arm(v){
    const src=ctx.createBufferSource();
    src.connect(v.gain);
    src.onended=()=>{
      src.disconnect();
      if(!closed&&v.src===src)arm(v);
    };
    v.src=src;v.used=false;
  }
  for(let i=0;i<16;i++){
    const pan=ctx.createPanner(),gain=ctx.createGain();
    pan.panningModel='equalpower';pan.refDistance=.75;pan.rolloffFactor=.4;
    gain.connect(pan);pan.connect(limit);
    const slot={pan,gain,until:0,point:new Vector3(),last:new Vector3(),src:null,musical:false};
    arm(slot);slots.push(slot);
  }
  function move(v,force=false){
    ear.copy(v.point).applyMatrix4(toEar);
    // A native AudioParam write crosses threads. Ignore tiny changes per
    // axis but always position a new attack exactly.
    const {last,pan}=v;
    if(force||Math.abs(last.x-ear.x)>.002)pan.positionX.value=last.x=ear.x;
    if(force||Math.abs(last.y-ear.y)>.002)pan.positionY.value=last.y=ear.y;
    if(force||Math.abs(last.z-ear.z)>.002)pan.positionZ.value=last.z=ear.z;
  }
  function sample(key){
    if(!materials.includes(key))return bank.get(key);
    const last=lastTake.get(key);
    let index=last?(last+Math.floor(Math.random()*3))%4+1:1;
    for(let i=0;i<4;i++){
      const b=bank.get(key+index);
      if(b&&index!==last){lastTake.set(key,index);return b}
      index=index%4+1;
    }
    return bank.get(key+last);
  }
  // Reserve four places for warnings, locks and the door. Never cut off a
  // playing waveform or let a delayed attack borrow the same slot twice.
  function strike(key,p,level,rate=1,delay=0,musical=false,priority=false){
    const now=ctx.currentTime;
    let i=0;
    while(i<slots.length&&slots[i].until>now)i++;
    if(i>=(priority?16:12))return;
    const buffer=sample(key);
    if(!buffer)return;
    const v=slots[i],start=now+delay;
    v.follow=key==='boat'?p:null;
    v.point.copy(p);move(v,true);
    // The main thread can still be waiting for the ended event.
    if(v.used){v.src.onended=null;v.src.disconnect();arm(v)}
    const src=v.src;
    v.used=true;v.until=start+buffer.duration/rate;v.musical=musical;
    v.gain.gain.setValueAtTime(level,now);
    src.buffer=buffer;src.playbackRate.value=rate;src.start(start);
  }
  function play(name,p,type){
    if(!opened||!decoded||closed||!state||!cues[name])return;
    const now=ctx.currentTime;
    const step=name==='step'||name==='tread'||name==='moss'||name==='land'||name==='bop';
    if(step&&now-lastFoot<.065)return;
    if(step)lastFoot=now;
    if(now<(recent.get(name)??0))return;
    recent.set(name,now+(name==='hello'?.19:name==='click'?.035:.073));
    const cue=cues[name],base=cue[0],level=cue[1];
    const voice=cast[type]??cast.red;
    let key=base,rate=cue[2]??1;
    if(name==='click'||name==='snap'){
      strike(base,p,level,.96+Math.random()*.07,0,false,true);
      strike('ratchet',p,.39,1,.048,false,true);
      music.joint(p);
      return;
    }
    // Onset is placed by the incident below. Later gusts follow the same side.
    if(name==='gust'&&state.trouble){
      if(!incident)return;
      const l=state.layout;
      p=at.set(l.x-state.trouble.dir*.74,l.y+.18,l.depth/2);
    }
    if(name==='step')key=surface(state,p.z);
    if(name==='visitor'&&Number.isFinite(type))rate=.67+.068*type;
    // The Singing Planks climb G, C, E, G as the samples do in score.js.
    if(name==='mallet')rate=bars[type%4]*(type<4?.89:1.78);
    if(name==='chime'&&state.phase==='open')key='door';
    if(name==='cheer')key=state.folk.length<=3?'cheer3':'cheer12';
    if(name==='hello'){
      key=voice[0];
      if(voice[3]&&Math.random()<.43)strike(voice[3],p,.26,voice[1]*.94,voice[2]);
    }
    if(name==='hello'||name==='surprise'||name==='saved'||name==='palm'||name==='puff'||step)rate*=voice[1];
    strike(key,p,level,rate*(.967+.066*Math.random()),0,false,name==='cheer'||key==='door');
  }
  function update(s,root,head){
    if(!opened||!decoded||closed)return;
    state=s;
    const now=ctx.currentTime;
    if(head)toEar.copy(head.matrixWorld).invert().multiply(root.matrixWorld);
    const t=s.trouble,danger=!!t&&t.mode!=='wait'&&t.mode!=='done'&&t.mode!=='again';
    for(const v of slots)if(v.until>now){
      if(v.follow)v.point.copy(v.follow);
      move(v);
      if(danger&&!incident&&v.musical)v.gain.gain.setTargetAtTime(0,now,.047);
    }
    const {map,light}=s.world,l=s.layout;
    if(trip!==s.track){
      trip=s.track;ship=gangway=incident=false;
      nextAir=now+2.4;nextBuzz=nextPull=0;
      music.reset(map,now);recent.clear();
    }
    if(!ship&&s.ship.scale>.2){
      ship=true;strike('boat',s.ship.p,.45);
    }
    if(!gangway&&s.ship.plank>.55){
      gangway=true;strike('wood',s.ship.p,.43,.82);
    }
    if(danger&&!incident){
      // Wind comes from the player's side. The other incidents give the
      // actual source (including the loose wheel and the frog's perch).
      const p=t.kind==='wind'?at.set(l.x-t.dir*.74,l.y+.18,l.depth/2):t.seat??t.p;
      strike(warnings[t.kind],p,.57,1,0,false,true);
    }
    incident=danger;
    if(t?.buzz&&now>=nextBuzz){
      nextBuzz=now+.34;strike('bug',t.p,.29*t.buzz,t.mode==='aim'?1.18:.92);
    }
    const chain=trip.chain,lean=chain?.lean;
    if(lean&&chain.hum>.05&&now>=nextPull){
      nextPull=now+.31;strike('rope',lean.from.x[lean.end?12:0],.28*chain.hum,.8+.44*chain.hum);
    }
    music.update(s,now,danger);
    if(!danger&&now>nextAir){
      nextAir=now+4+Math.random()*8;
      const far=Math.random()<.5;
      at.set(l.x+(Math.random()-.5)*l.w,l.y+.32,far?l.depth+.35:-.38);
      strike(light.rain>.55?'rain':scenery[map][+(Math.random()<.35+.3*light.dark)],at,.19,.83+.23*Math.random());
    }
  }
  return {ready,open(){opened=true},play,update,dispose(){
    if(closed)return;
    closed=true;pending.abort();roll.disconnect();low.disconnect();limit.disconnect();
    for(const v of slots){
      v.src.onended=null;
      if(v.used)v.src.stop();
      v.src.disconnect();v.gain.disconnect();v.pan.disconnect();
    }
    slots.length=0;bank.clear();state=trip=null;
  }};
}

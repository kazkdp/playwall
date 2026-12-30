import { PositionalAudio } from 'three';
import { clamp, far } from './layout.js';

export const voiceCount=28;
export const delayBetween={crash:1.2,duck:.05,coin:.012,cash:.05,spin:.2,boing:.02,thump:.05,slime:.05,fanfare:1,chime:.5,slosh:.25,snap:.041,fracture:.017,clink:.014,knock:.03,marble:.011,pop:.018,skitter:.03,
  candy:.011,rattle:.05,shake:.05,egg:.02,wood:.045,thud:.028,splash:.024};
const files={
  clink:['clink_1','clink_2','clink_3','clink_4','clink_5','clink_6','clink_7','clink_8'], knock:['knock_1','knock_2'],
  fracture:['shatter_1','shatter_2','shatter_3','shatter_4','shatter_5'],
  marble:['marble_1','marble_2','marble_3','marble_4'],crash:['crash_1','crash_2','crash_3'],slosh:['slosh'],snap:['snap'],
  skitter:['skitter_1','skitter_2','skitter_3','skitter_4'],pop:['balloon_pop'],
  candy:['candy_1','candy_2','candy_3','candy_4','candy_5'],rattle:['rattle_1','rattle_2','rattle_3'],shake:['shake_1','shake_2','shake_3'],egg:['egg_1','egg_2','egg_3'],splash:['splat_heavy','splash_2','splash_3'],
  split:['melon_split'],duck:['duck_1','duck_2','duck_3','duck_4'],
  coin:['coin_1','coin_2','coin_3','coin_4','coin_5'],cash:['cash_1','cash_2','cash_3'],spin:['spin_1','spin_2'],boing:['boing_1','boing_2','boing_3'],
  thump:['boing_1','boing_2'],slime:['slime_1','slime_2','slime_3','slime_4','slime_5'],fanfare:['fanfare'],chime:['chime'],wood:['wood_roll'],thud:[],
};
const clips=import.meta.env ? import.meta.glob('./sfx/*.{ogg,mp3}',{query:'?url',import:'default',eager:true}):{};
const lengths={marble:.06,slosh:.33,snap:.13,fracture:2.22,clink:.47,skitter:.19,candy:.05,rattle:.3,shake:.3,egg:.18,pop:.21,splash:.54,
  split:.39,duck:.22,coin:.13,cash:.4,spin:.6,boing:.2,thump:.15,slime:.4,fanfare:1.2,chime:.9,wood:.14,thud:.26};
// How long a sound may wait behind a neighbour before it is dropped.
const patience={coin:.03,boing:.05,duck:.04,slime:.08,fanfare:1,chime:.5,fracture:.13,clink:.06,skitter:.09,marble:.03,candy:.03,knock:.05};
const modes={marble:2900,snap:2350,clink:1182,candy:1200,egg:1700,rattle:2600,shake:1300,duck:1500,coin:3800,cash:3200,spin:3600,boing:240,thump:160,fanfare:784,chime:1568,skitter:2000,thud:87,wood:264,pop:215};
export function synth(ctx,key){
  const rate=48000, duration=lengths[key], out=ctx.createBuffer(1,Math.round(rate*duration),rate);
  const y=out.getChannelData(0),rnd=Math.random;
  function ping(at,freq,len,gain,bend=0) {
    const start=Math.floor(at*rate),count=Math.min(y.length-start,Math.floor(len*rate));
    let phase=0;
    for(let j=0;j<count;j++){
      const t=j/count;
      phase+=Math.PI*2*freq*(1+t*bend)/rate;
      y[j+start]+=Math.sin(phase)*Math.min(1,j/10)*gain*(1-t)**3;
    }
  }
  const wet=key==='slosh'||key==='splash'||key==='slime';
  if(wet){
    let rumble=0;
    for(let i=0;i<y.length;i++){
      const u=i/y.length, white=rnd()*2-1;
      rumble+=.13*(white-rumble);
      const env=Math.min(1,i/68)*(1-u)**1.6;
      y[i]=(rumble*1.42+white*.14)*env;
    }
    for(let i=0;i<108;i++) ping(rnd()*duration*.87,220+4200*rnd()**2,.01+rnd()*.062,.06+rnd()*.09,.59);
  }else if(key==='split'){
    // A low thump under a series of short, damped rind cracks.
    ping(0,126,.24,.85,-.64);
    for(let i=0;i<18;i++){
      const start=Math.floor(.18*rate*rnd()**2), n=Math.floor(rate*(.015+rnd()*.065));
      let pulp=0;
      for(let j=0;j<n;j++){
        pulp+=.28*(rnd()*2-1-pulp);
        y[start+j]+=pulp*(1-j/n)**2;
      }
    }
  }else{
    const f=modes[key]??910;
    ping(0,f,duration,.79,key==='thud'||key==='pop'?-.42:0);
    ping(.0006,f*2.68,duration*.72,.38,-.009);
    ping(.0011,f*4.15,duration*.4,.23);
    const length=key==='pop'?.016:key==='fracture'?.0024:.006;
    for(let j=0;j<rate*length;j++)y[j]+=(rnd()*2-1)*(1-j/(rate*length))*(key==='fracture'?2:.62);
    if(key==='fracture'){
      for(let i=0;i<284;i++){
        const t=rnd()**2.43;
        const hz=4000+rnd()*11000;
        ping(t*duration*.96,hz,.013+rnd()*.088,(.09+.36*rnd())*(1-t)**1.6);
        ping(t*duration*.97,hz*.327,.02+rnd()*.131,.19*(1-t));
      }
    }
  }
  let peak=.001;
  for(let i=0;i<y.length;i++)peak=Math.max(peak,Math.abs(y[i]));
  for(let i=0;i<y.length;i++)y[i]*=.88/peak;
  return out;
}
export function courtyardSound(root,listener,L,assets=clips){
  const pool=[], buffers={},last={},takes={},nodes=[];
  const abort=new AbortController();
  async function sample(name){
    for(const ext of ['ogg','mp3']){
      const url=assets['./sfx/'+name+'.'+ext];
      if(!url||ended)continue;
      try{
        const res=await fetch(url,{signal:abort.signal});
        if(res.ok)return await ctx.decodeAudioData(await res.arrayBuffer());
      }catch{/* Try another format, then fall back locally. */}
    }
  }
  let ctx,court=null,ended=false,bed=null,big=null;
  async function init(){
    const head=listener?.();if(!head||ended||ctx)return;
    ctx=head.context;
    const mix=ctx.createGain(), limit=ctx.createWaveShaper();
    limit.curve=Float32Array.from({length:4097},(_,i)=>{
      const x=i/2048-1,a=Math.abs(x);
      return Math.sign(x)*(a<=.68?a:.68+.17*(1-Math.exp(-6*(a-.68))));
    });
    mix.connect(limit).connect(head.getInput());
    nodes.push(mix,limit);
    for(const side of [-1,1]){
      const delay=ctx.createDelay(.12),send=ctx.createGain(),pan=ctx.createStereoPanner();
      delay.delayTime.value=side<0?.032:.074;
      pan.pan.value=side*.68;send.gain.value=side<0?.112:.081;
      mix.connect(delay).connect(send).connect(pan).connect(mix);
      nodes.push(delay,send,pan);
    }
    // A short, quiet tail from the stone walls of the court.
    if(ctx.createConvolver){
      const room=ctx.createConvolver(),send=ctx.createGain();
      const n=Math.round(ctx.sampleRate*.75),ir=ctx.createBuffer(2,n,ctx.sampleRate);
      for(let c=0;c<2;c++){
        const y=ir.getChannelData(c);
        let low=0;
        for(let i=0;i<n;i++){
          const t=i/ctx.sampleRate;
          // Stone and air take the highs first.
          low+=(.62*Math.exp(-t*3.4)+.05)*(Math.random()*2-1-low);
          y[i]=t<.012?0:low*Math.exp(-t*7.5);
        }
      }
      room.buffer=ir;send.gain.value=.1;court=room;
      mix.connect(send);send.connect(room);room.connect(limit);
      nodes.push(room,send);
    }
    // Everything but the big crash runs through `bed`, which steps back for a
    // moment when a whole load goes at once.
    bed=ctx.createGain();bed.connect(mix);nodes.push(bed);
    for(let i=0;i<=voiceCount;i++){
      const speaker=new PositionalAudio(head);
      speaker.panner.panningModel='equalpower';speaker.setRefDistance(1.12);speaker.setRolloffFactor(.42);
      speaker.gain.disconnect();speaker.gain.connect(i<voiceCount?bed:mix);speaker.hasPlaybackControl=false;
      root.add(speaker);
      const tone=ctx.createBiquadFilter?.();
      if(tone){tone.type='lowpass';tone.connect(speaker.panner);nodes.push(tone);}
      // The further down it lands, the more of it comes back off the walls.
      let echo=null;
      if(court){echo=ctx.createGain();echo.gain.value=0;speaker.gain.connect(echo);echo.connect(court);nodes.push(echo);}
      const voice={speaker,tone,echo,until:0,source:null};
      if(i<voiceCount)pool.push(voice);else big=voice;
    }
    // Bound cold-start network time. Avoid synthesizing long, unused
    // fracture buffers on the render thread when real takes are present.
    const timer=setTimeout(()=>abort.abort(),3000);
    try{
      await Promise.all(Object.entries(files).map(async([key,names])=>{
        const decoded=(await Promise.all(names.map(sample))).filter(Boolean);
        if(ended)return;
        if(decoded.length)buffers[key]=decoded;
        else if(key!=='knock'&&key!=='crash')buffers[key]=[synth(ctx,key)];
      }));
    }finally{clearTimeout(timer);}
  }
  function place(speaker,p){
    speaker.position.copy(p);
    speaker.position.applyMatrix4(p.z>0?L.dock:L.matrix);
    speaker.updateMatrixWorld(true);
  }
  // Ten smashes in a row are only ten smashes. When they come together this
  // goes over the top: one deep blow and a long rain of glass.
  function crash(p,amp){
    const list=buffers.crash, now=ctx.currentTime;
    if(!list||now-(last.crash??-9)<delayBetween.crash)return;
    last.crash=now;
    big.source?.stop();big.source?.disconnect();
    const source=ctx.createBufferSource(), {speaker}=big;
    takes.crash=((takes.crash??Math.floor(Math.random()*list.length))+1)%list.length;
    source.buffer=list[takes.crash];source.playbackRate.value=1.06-.16*clamp(amp);
    place(speaker,p);
    speaker.gain.gain.value=.34+.42*clamp(amp);
    if(big.echo)big.echo.gain.value=.3;
    if(big.tone)big.tone.frequency.value=9000+6000*clamp(amp);
    source.connect(big.tone??speaker.panner);source.start(now);big.source=source;
    const g=bed.gain;
    g.cancelScheduledValues(now);g.setTargetAtTime(1-.5*clamp(amp),now,.012);g.setTargetAtTime(1,now+.3,.35);
  }
  function play(key,p,amp,pitch=1){
    if(!ctx||ctx.state!=='running'||ended)return;
    if(key==='crash'){crash(p,amp);return;}
    // Use lower, weightier glass for a jug or a hard strike. Both types
    // share the clink cooldown even when alternating between them.
    const bank=key==='clink' && pitch<.8 && buffers.knock?'knock':key;
    const now=ctx.currentTime, list=buffers[bank];
    if(!list)return;
    // Stagger simultaneous fractures instead of dropping a whole row.
    const at=Math.max(now,(last[key]??-1)+(delayBetween[key]??.024));
    if(at-now>(patience[key]??.004))return;
    let active=0, slot=null;
    for(let i=0;i<pool.length;i++){
      if(pool[i].until>now)active++;
      else if(!slot)slot=pool[i];
    }
    // Leave room for a whole wave of primary breaks during runoff.
    if(active>=voiceCount-7 && (key==='slosh'||key==='skitter'||['marble','coin','duck','boing','knock'].includes(key)))return;
    if(!slot&&key==='fracture'){
      slot=pool[0];for(let i=1;i<pool.length;i++)if(pool[i].until<slot.until)slot=pool[i];
    }
    if(!slot)return;
    const speaker=slot.speaker;
    slot.source?.stop();slot.source?.disconnect();
    const source=ctx.createBufferSource();
    const prev=takes[bank];
    let index=Math.floor(Math.random()*(list.length-(prev===undefined?0:1)));
    if(list.length>1 && index>=prev)index++;
    takes[bank]=index;
    source.buffer=list[index];
    source.playbackRate.value=pitch*(.95+Math.random()*.1);
    place(speaker,p);
    speaker.gain.gain.value=clamp(amp)*(key==='fracture'||key==='fanfare'?.54:.42)/Math.sqrt(1+active*.16);
    // Gentle touches are dull. Hard blows excite the bright glass modes, and
    // air and distance take the top off again.
    const down=clamp(-p.z/far);
    if(slot.echo)slot.echo.gain.value=.05+.3*down;
    if(slot.tone)slot.tone.frequency.value=(2600+15000*clamp(amp)**.8)*(1-.45*down);
    source.connect(slot.tone??speaker.panner);source.start(at);
    slot.source=source;slot.until=at+source.buffer.duration/source.playbackRate.value;last[key]=at;
  }
  return {ready:init(),play,ensure(){if(!ctx&&listener?.())init();},
    dispose(){
      ended=true;abort.abort();
      for(const {speaker,source} of big?[...pool,big]:pool){
        source?.stop();source?.disconnect();speaker.panner.disconnect();speaker.gain.disconnect();speaker.removeFromParent();
      }
      for(const node of nodes)node.disconnect();
      for(const key of Object.keys(buffers))delete buffers[key];
      nodes.length=pool.length=0;
    }};
}

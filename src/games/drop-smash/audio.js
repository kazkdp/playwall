import { PositionalAudio } from 'three';
import { clamp, frameOffset } from './layout.js';

export const voiceCount=28, rollVoices=4;
export const delayBetween={slosh:.25,snap:.041,drip:.16,fracture:.017,clink:.014,knock:.03,marble:.011,clang:.031,pop:.018,skitter:.03,
  fizz:.08,wood:.045,thud:.028,wash:1.25,splash:.024};
const files={
  clink:['clink_1','clink_2','clink_3','clink_4','clink_5','clink_6','clink_7','clink_8'], knock:['knock_1','knock_2'],
  fracture:['shatter_1','shatter_2','shatter_3','shatter_4','shatter_5'],
  roll:['roll_loop'],marble:['marble_1','marble_2','marble_3','marble_4'],drip:['drip'],slosh:['slosh'],snap:['snap'],
  skitter:['skitter_1','skitter_2','skitter_3','skitter_4'],clang:['clang'],pop:['balloon_pop'],fizz:['cola_fizz'],splash:['splat_heavy','splash_2','splash_3'],
  split:['melon_split'],ceramic:['ceramic_break'],egg:['egg_splat'],wood:['wood_roll'],wash:['rinse_wave'],thud:[],
};
const clips=import.meta.env ? import.meta.glob('./sfx/*.{ogg,mp3}',{query:'?url',import:'default',eager:true}):{};
const lengths={roll:1.2,marble:.06,drip:.21,slosh:.33,snap:.13,fracture:2.22,clink:.47,skitter:.19,clang:1.27,pop:.21,fizz:.91,splash:.54,
  split:.39,ceramic:.76,egg:.22,wood:.14,wash:1.29,thud:.26};
// How long a sound may wait behind a neighbour before it is dropped.
const patience={fracture:.13,clink:.06,skitter:.09,marble:.03,knock:.05};
const modes={marble:2900,snap:2350,clink:1182,clang:414,ceramic:716,skitter:2000,thud:87,wood:264,egg:189,pop:215};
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
  const wet=key==='drip'||key==='slosh'||key==='wash'||key==='fizz'||key==='splash'||key==='egg';
  if(wet){
    let rumble=0;
    for(let i=0;i<y.length;i++){
      const u=i/y.length, white=rnd()*2-1;
      rumble+=.13*(white-rumble);
      const env=key==='wash'?Math.sin(Math.PI*u)**2:Math.min(1,i/68)*(1-u)**1.6;
      y[i]=(rumble*1.42+white*(key==='fizz'?.56:.14))*env;
    }
    for(let i=0;i<108;i++) ping(rnd()*duration*.87,220+4200*rnd()**2,.01+rnd()*.062,.06+rnd()*.09,.59);
  }else if(key==='roll'){
    // Fallback rumble: smoothed noise, faded into itself at the seam.
    let low=0;
    const seam=Math.floor(rate*.1);
    for(let i=0;i<y.length;i++){low+=.06*(rnd()*2-1-low);y[i]=low;}
    for(let i=0;i<seam;i++)y[y.length-seam+i]=y[y.length-seam+i]*(1-i/seam)+y[i]*i/seam;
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
    if(key==='fracture'||key==='ceramic'){
      const glass=key==='fracture';
      for(let i=0;i<(glass?284:68);i++){
        const t=rnd()**2.43;
        const hz=glass?4000+rnd()*11000:f*(.58+rnd()*4);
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
  const pool=[], rolls=[], buffers={},last={},takes={},nodes=[];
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
  let ctx,ended=false;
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
      room.buffer=ir;send.gain.value=.17;
      mix.connect(send);send.connect(room);room.connect(limit);
      nodes.push(room,send);
    }
    for(let i=0;i<voiceCount+rollVoices;i++){
      const speaker=new PositionalAudio(head);
      speaker.panner.panningModel='equalpower';speaker.setRefDistance(1.12);speaker.setRolloffFactor(.42);
      speaker.gain.disconnect();speaker.gain.connect(mix);speaker.hasPlaybackControl=false;
      root.add(speaker);
      const tone=ctx.createBiquadFilter?.();
      if(tone){tone.type='lowpass';tone.connect(speaker.panner);nodes.push(tone);}
      if(i<voiceCount)pool.push({speaker,tone,until:0,source:null});
      else rolls.push({speaker,tone,source:null,owner:null});
    }
    // Bound cold-start network time. Avoid synthesizing long, unused
    // fracture buffers on the render thread when real takes are present.
    const timer=setTimeout(()=>abort.abort(),3000);
    try{
      await Promise.all(Object.entries(files).map(async([key,names])=>{
        const decoded=(await Promise.all(names.map(sample))).filter(Boolean);
        if(ended)return;
        if(decoded.length)buffers[key]=decoded;
        else if(key!=='knock')buffers[key]=[synth(ctx,key)];
      }));
    }finally{clearTimeout(timer);}
  }
  function place(speaker,p){
    speaker.position.copy(p);
    if(p.z<0)speaker.position.x+=frameOffset(L,p.x,p.y,p.z);
    speaker.position.applyMatrix4(p.z>0?L.dock:L.matrix);
    speaker.updateMatrixWorld(true);
  }
  // Up to four bodies rumble continuously. Volume and pitch track the
  // actual surface speed and cut out while the body is in the air.
  function roll(bodies){
    if(!ctx||ctx.state!=='running'||ended||!buffers.roll)return;
    const now=ctx.currentTime, loudest=[];
    for(const b of bodies)if(b.live&&!b.broken&&b.rumble>.04){
      let i=loudest.length;
      while(i>0&&loudest[i-1].rumble<b.rumble)i--;
      loudest.splice(i,0,b);
      if(loudest.length>rollVoices)loudest.pop();
    }
    for(const v of rolls)if(v.owner&&!loudest.includes(v.owner)){
      v.owner=null;v.speaker.gain.gain.setTargetAtTime(0,now,.03);
    }
    for(const b of loudest){
      let v=rolls.find(a=>a.owner===b);
      if(!v){
        v=rolls.find(a=>!a.owner);if(!v)continue;
        v.owner=b;
        if(!v.source){
          v.source=ctx.createBufferSource();v.source.buffer=buffers.roll[0];v.source.loop=true;
          v.speaker.gain.gain.value=0;
          v.source.connect(v.tone??v.speaker.panner);
          v.source.start(now,Math.random()*buffers.roll[0].duration);
        }
      }
      place(v.speaker,b.live&&!b.placed?b.seen:b.p);
      v.speaker.gain.gain.setTargetAtTime(.22*clamp(b.rumble/1.6)**1.3,now,.022);
      v.source.playbackRate.setTargetAtTime(clamp(.62+.42*b.rumble,.6,1.7)*b.voice*(b.type==='jug'||b.type==='melon'?.7:1),now,.04);
      if(v.tone)v.tone.frequency.setTargetAtTime(700+2600*clamp(b.rumble/1.6),now,.04);
    }
  }
  function play(key,p,amp,pitch=1){
    if(!ctx||ctx.state!=='running'||ended)return;
    // Use lower, weightier glass for a jug or a hard strike. Both types
    // share the clink cooldown even when alternating between them.
    const bank=key==='clink' && pitch<.8 && buffers.knock?'knock':key;
    const now=ctx.currentTime, list=buffers[bank];
    if(!list)return;
    // Stagger simultaneous fractures instead of dropping a whole row.
    const at=Math.max(now,(last[key]??-1)+(delayBetween[key]??.024));
    if(at-now>(patience[key]??.004))return;
    let active=0, slot=key==='wash'?pool[0]:null;
    for(let i=1;i<pool.length;i++){
      if(pool[i].until>now)active++;
      else if(!slot)slot=pool[i];
    }
    // Leave room for a whole wave of primary breaks during runoff.
    if(active>=voiceCount-7 && (key==='slosh'||key==='drip'||key==='skitter'||key==='marble'||key==='knock'))return;
    if(!slot&&key==='fracture'){
      slot=pool[1];for(let i=2;i<pool.length;i++)if(pool[i].until<slot.until)slot=pool[i];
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
    source.playbackRate.value=key==='wash'?1:pitch*(.95+Math.random()*.1);
    place(speaker,p);
    speaker.gain.gain.value=clamp(amp)*(key==='wash'?.055:key==='fracture'?.54:.42)/Math.sqrt(1+active*.16);
    // Gentle touches are dull. Hard blows excite the bright glass modes.
    if(slot.tone)slot.tone.frequency.value=key==='wash'?20000:2600+15000*clamp(amp)**.8;
    source.connect(slot.tone??speaker.panner);source.start(at);
    slot.source=source;slot.until=at+source.buffer.duration/source.playbackRate.value;last[key]=at;
  }
  return {ready:init(),play,roll,ensure(){if(!ctx&&listener?.())init();},
    dispose(){
      ended=true;abort.abort();
      for(const {speaker,source} of [...pool,...rolls]){
        source?.stop();source?.disconnect();speaker.panner.disconnect();speaker.gain.disconnect();speaker.removeFromParent();
      }
      for(const node of nodes)node.disconnect();
      for(const key of Object.keys(buffers))delete buffers[key];
      nodes.length=pool.length=rolls.length=0;
    }};
}

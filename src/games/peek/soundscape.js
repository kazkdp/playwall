import { PositionalAudio } from 'three';
import { SOLID, REEF, POWDER } from './nooks.js';

// One shared non-musical noise buffer, shaped in real time. The far sound
// stays in the world. A separate near emitter follows the touched cluster.
// Centre frequency, bandwidth (Q), gust speed, peak gain in world order.
const air=[
  [690,.6,1.23,.048],[2630,2.7,.86,.016],[164,2,.47,.023],[1020,.88,.88,.028],
  [420,.6,.59,.031],[820,1.8,.62,.026],[1450,.79,1.27,.024],[318,2.2,.57,.039],
  [268,.7,1.42,.047],[525,1.45,.85,.029]
];
// Leaf brush, airy puff, snow crunch, stone scrape and underwater swish.
const contacts=[[2860,970,.26,.13],[960,220,.47,.15],[4200,1270,.31,.13],
  [346,89,.22,.27],[240,930,.42,.15]];

export function soundscape(stage,listener){
  const ear=listener?.(),ctx=ear?.context;
  if(!ctx)return {air(){},touch(){},quiet(){},dispose(){}};
  const buffer=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);
  const samples=buffer.getChannelData(0);
  for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
  function emitter(){
    const audio=new PositionalAudio(ear),input=ctx.createGain();
    audio.setRefDistance(.84);audio.setRolloffFactor(.45);
    audio.setNodeSource(input);stage.add(audio);
    return {audio,input};
  }
  const far=emitter(),close=emitter(),live=new Set();
  let theme=-1,wind=null;
  function noise(output,q){
    const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),env=ctx.createGain();
    source.buffer=buffer;
    filter.type='bandpass';filter.Q.value=q;
    env.gain.value=0;
    source.connect(filter);filter.connect(env);env.connect(output.input);
    live.add(source);
    source.onended=()=>{
      live.delete(source);source.disconnect();filter.disconnect();env.disconnect();
    };
    return {source,freq:filter.frequency,level:env.gain};
  }
  function quiet(){
    if(theme<0)return;
    theme=-1;
    wind.level.setTargetAtTime(0,ctx.currentTime,.033);
    wind.source.stop(ctx.currentTime+.16);
    wind=null;
    close.input.gain.setTargetAtTime(0,ctx.currentTime,.02);
  }
  return {
    quiet,
    air(gate,id,time){
      if(ctx.state!=='running')return;
      const [hz,q,pace,volume]=air[id],now=ctx.currentTime;
      if(theme!==id){
        quiet();theme=id;
        wind=noise(far,q);
        wind.source.loop=true;
        wind.source.start(now,Math.random());
        const side=.96*Math.sin(time*.33+id),s=Math.sin(gate.yaw),c=Math.cos(gate.yaw);
        far.audio.position.set(gate.x-2*s+side*c,gate.y+.7,gate.z-2*c-side*s);
      }
      const wave=.5+.31*Math.sin(time*pace)+.18*Math.sin(time*1.67*pace+id);
      wind.freq.setTargetAtTime(hz*(.75+.62*wave),now,.22);
      wind.level.setTargetAtTime(volume*(.29+.71*wave),now,.21);
    },
    touch(pos,m){
      if(ctx.state!=='running' || live.size>10)return;
      close.audio.position.copy(pos);
      close.input.gain.setTargetAtTime(1,ctx.currentTime,.003);
      const [from,to,length,gain]=contacts[m];
      const count=m===POWDER?4:m===SOLID || m===REEF?2:1;
      for(let j=0;j<count;j++){
        const start=ctx.currentTime+j*.046,end=start+length/(1+j*.45);
        const {source,freq,level}=noise(close,m===REEF?4:1);
        freq.setValueAtTime(from*(.92+.22*Math.random()),start);
        freq.exponentialRampToValueAtTime(to,start+.82*(end-start));
        level.setValueAtTime(0,start);
        level.linearRampToValueAtTime(gain/(j+1),start+.013);
        level.exponentialRampToValueAtTime(.0001,end);
        source.start(start,Math.random());source.stop(end);
      }
    },
    dispose(){
      for(const s of live)s.stop();
      for(const {audio} of [far,close]){
        audio.disconnect();audio.gain.disconnect();audio.removeFromParent();
      }
    }
  };
}

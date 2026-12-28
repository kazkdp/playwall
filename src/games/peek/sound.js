import { PositionalAudio } from 'three';
import { LINES } from './lines.js';

// Peek's voice. One small file holds every spoken line, and lines.js says
// where each one starts. It plays from where Peek is, through the SDK
// listener. Until it has loaded, or if it can't, he squeaks instead.
export function voice(group, listener) {
  const last={};
  // Never the same line twice in a row. Without sound the game still
  // waits for the length of the line, so the timing doesn't change.
  function pick(kind){
    const all=LINES[kind];
    let i=Math.floor(Math.random()*all.length);
    if(all.length>1 && i===last[kind])i=(i+1)%all.length;
    last[kind]=i;
    return all[i];
  }
  const ear=listener?.();
  if(!ear?.context)return {say:kind=>pick(kind)[1],talk:()=>0,move(){},squeak(){},giggle(){},dispose(){}};
  const ctx=ear.context;
  const src=new PositionalAudio(ear);
  src.setRefDistance(1);src.setRolloffFactor(.7);
  const input=ctx.createGain(),meter=ctx.createAnalyser();
  meter.fftSize=512;input.connect(meter);
  src.setNodeSource(input);group.add(src);
  const live=new Set(),wave=new Float32Array(meter.fftSize),stop=new AbortController();
  let buffer=null,line=null,gone=false,open=0;
  fetch(new URL('./peek-voice.ogg',import.meta.url),{signal:stop.signal})
    .then(r=>r.ok?r.arrayBuffer():null).then(b=>b && ctx.decodeAudioData(b))
    .then(b=>{if(b && !gone)buffer=b;}).catch(()=>{});
  function play(node,start,length,offset){
    node.connect(input);live.add(node);
    node.onended=()=>{node.disconnect();live.delete(node);if(line===node)line=null;};
    node.start(start,offset,length);
  }
  function squeak(pos,happy=false,quiet=false){
    if(ctx.state!=='running' || live.size>6)return;
    line?.stop();line=null;
    src.position.copy(pos);
    for(let i=0;i<(happy?4:2);i++){
      const start=ctx.currentTime+.01+i*.128;
      const osc=ctx.createOscillator(), gain=ctx.createGain();
      const f=(happy?750:quiet?465:558)*(1+Math.sin(i*2.4)*.13);
      osc.frequency.setValueAtTime(f*.7,start);
      osc.frequency.exponentialRampToValueAtTime(f*1.34,start+.042);
      osc.frequency.exponentialRampToValueAtTime(f*.82,start+.121);
      gain.gain.setValueAtTime(0,start);
      gain.gain.linearRampToValueAtTime(quiet?.014:.058,start+.019);
      gain.gain.exponentialRampToValueAtTime(.0001,start+.132);
      osc.connect(gain);gain.connect(input);live.add(osc);
      osc.onended=()=>{osc.disconnect();gain.disconnect();live.delete(osc);};
      osc.start(start);osc.stop(start+.14);
    }
  }
  return {
    squeak,
    giggle(pos){if(!line)squeak(pos,false,true);},
    move(pos){src.position.copy(pos);},
    // Speaks a line from `pos` and returns how long it takes in seconds.
    say(kind,pos){
      const [offset,length]=pick(kind);
      if(ctx.state!=='running')return length;
      if(!buffer){squeak(pos,true);return length;}
      // One mouth: a new line cuts off the old one.
      line?.stop();
      src.position.copy(pos);
      line=ctx.createBufferSource();line.buffer=buffer;
      play(line,0,length,offset);
      return length;
    },
    // How wide his mouth is, 0 to 1, from what is actually being heard.
    talk(){
      if(!line)return 0;
      meter.getFloatTimeDomainData(wave);
      let sum=0;
      for(const v of wave)sum+=v*v;
      open+=(Math.min(1,Math.sqrt(sum/wave.length)*5)-open)*.5;
      return open;
    },
    dispose(){
      gone=true;stop.abort();
      for(const o of live)o.stop();
      input.disconnect();meter.disconnect();src.gain.disconnect();src.removeFromParent();
    }
  };
}

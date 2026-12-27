import { PositionalAudio } from 'three';

// A tiny squeak with a sliding pitch, attached to the correct crack.
// Use the SDK listener. No new audio context and no external sound files.
export function voice(group, listener) {
  const ear=listener?.();
  if(!ear?.context)return {call(){},dispose(){}};
  const ctx=ear.context;
  const src=new PositionalAudio(ear);
  src.setRefDistance(.7);src.setRolloffFactor(.8);
  const input=ctx.createGain();
  src.setNodeSource(input);group.add(src);
  const live=new Set();
  return {
    call(pos,happy=false){
      if(ctx.state!=='running'||live.size>6)return;
      src.position.copy(pos);
      for(let i=0;i<(happy?4:2);i++){
        const start=ctx.currentTime+.01+i*.128;
        const osc=ctx.createOscillator(), gain=ctx.createGain();
        const f=(happy?750:558)*(1+Math.sin(i*2.4)*.13);
        osc.frequency.setValueAtTime(f*.7,start);
        osc.frequency.exponentialRampToValueAtTime(f*1.34,start+.042);
        osc.frequency.exponentialRampToValueAtTime(f*.82,start+.121);
        gain.gain.setValueAtTime(0,start);
        gain.gain.linearRampToValueAtTime(.058,start+.019);
        gain.gain.exponentialRampToValueAtTime(.0001,start+.132);
        osc.connect(gain);gain.connect(input);live.add(osc);
        osc.onended=()=>{osc.disconnect();gain.disconnect();live.delete(osc);};
        osc.start(start);osc.stop(start+.14);
      }
    },
    dispose(){
      for(const o of live)o.stop();
      input.disconnect();src.disconnect();src.gain.disconnect();src.removeFromParent();
    }
  };
}

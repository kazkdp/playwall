import { PositionalAudio } from '@iwsdk/core';
import { instruments } from './sounds.js';

// All spatialisation goes through IWSDK's shared listener. Own only our
// emitters, procedural buffers and nodes. Never resume or close the context.
export function orchestra(parent,listener) {
  if(!listener?.context) return null;
  const ctx=listener.context, bank=instruments(ctx);
  const nodes=[],speakers=[],loops=[],active=new Set();
  function gain(bus,level=0) {
    const g=ctx.createGain();
    g.gain.value=level; nodes.push(g);
    if(bus) g.connect(bus);
    return g;
  }
  function speaker() {
    const emitter=new PositionalAudio(listener),bus=gain(null,.67);
    emitter.panner.panningModel='equalpower';
    emitter.setRefDistance(.88);
    emitter.setRolloffFactor(.66);
    emitter.setNodeSource(bus);
    parent.add(emitter);
    speakers.push({emitter});
    return {emitter,bus};
  }
  const vacuum=speaker(),voice=speaker();
  function play(bus,key,rate,delay=0) {
    if(active.size>=12) return;
    const source=ctx.createBufferSource();
    source.buffer=bank[key];source.playbackRate.value=rate;
    source.connect(bus);active.add(source);
    source.onended=()=>{active.delete(source);source.disconnect();};
    source.start(ctx.currentTime+delay);
  }
  const chorus=gain(voice.bus,.12);
  const bell=gain(vacuum.bus,.18);
  function event(name,w,s) {
    if(name==='jam') play(bell,'jam',1.12);
    if(name==='pop') {
      const rate=2**([0,4,7][w.index]/12);
      play(bell,'pop',rate);
      play(bell,'box',.75*rate,.025);
      if(w.triple) play(bell,'belch',.84,.09);
    }
    if(name==='burp') {
      play(bell,'belch',1.18);
      for(let i=0;i<3;i++) play(bell,'ha',1+i*.13,.19+i*.19);
    }
    if(name==='laugh') {
      voice.emitter.position.set(w.x,s.grid.y+.16,w.z);
      const pitch=w.kind===1?.83:w.kind===0?1.23:1;
      play(chorus,'ha',pitch);play(chorus,'ha',pitch*1.22,.14);
    }
  }
  function bed(key) {
    const source=ctx.createBufferSource(),out=gain(vacuum.bus);
    source.buffer=bank[key];source.loop=true;
    source.connect(out);source.start();loops.push(source);
    return (level,speed)=>{
      out.gain.setTargetAtTime(level,ctx.currentTime,.024);
      source.playbackRate.setTargetAtTime(speed,ctx.currentTime,.045);
    };
  }
  const water=bed('wet'),straw=bed('straw'),wind=bed('wind');
  function update(s,ray) {
    if(ray) vacuum.emitter.position.copy(ray);
    const p=s.pull;
    wind(ray?.on?.027:0,.73+.32*p);
    water(.39*p,.78+.44*p+.041*Math.sin(s.elapsed*22));
    straw(.34*s.straw,.87+.34*s.straw);
  }
  function dispose() {
    for(const source of active) {source.onended=null;source.stop();source.disconnect();}
    active.clear();
    for(const source of loops) {source.stop();source.disconnect();}
    // Three disconnects each specific bus → panner edge. Do that before
    // disconnecting the remaining outputs of our gain pool.
    for(const {emitter} of speakers) {
      emitter.disconnect();emitter.gain.disconnect();emitter.removeFromParent();
    }
    for(const node of nodes) node.disconnect();
  }
  return {event,update,dispose};
}

import ascent from './audio/ascent.ogg?url';
import canopy from './audio/canopy.ogg?url';
import calls from './audio/calls.ogg?url';
import ribbon from './audio/ribbon.ogg?url';
import winch from './audio/winch.ogg?url';

// Local, lazy Vite assets. Preload compressed bytes behind the opening hex.
// Decoding can finish independently of the first frame or a silent device.
export function samples() {
  const controller=new AbortController(), loaded={}, buffers={}, voices=new Set();
  let ctx=null;
  for(const [key,url] of Object.entries({calls,winch,canopy,ribbon,ascent})) {
    loaded[key]=fetch(url,{signal:controller.signal})
      .then(r=>r.ok?r.arrayBuffer():null).catch(()=>null);
  }
  function start(context) {
    ctx=context;
    for(const key of Object.keys(loaded)) {
      loaded[key].then(async bytes=>{
        if(!bytes || !ctx) return;
        const buffer=await ctx.decodeAudioData(bytes);
        if(ctx) buffers[key]=buffer;
      }).catch(()=>{}); // Devices without an Opus decoder retain the synth cues.
      delete loaded[key];
    }
  }
  function play(key,bus,volume,{offset=0,length=0,rate=1,delay=0,loop=false}={}) {
    const buffer=buffers[key];
    if(!ctx || !buffer || offset>=buffer.duration) return null;
    const source=ctx.createBufferSource(), gain=ctx.createGain();
    source.buffer=buffer;source.loop=loop;source.playbackRate.value=rate;
    const when=ctx.currentTime+delay;
    gain.gain.setValueAtTime(0,when);
    gain.gain.linearRampToValueAtTime(volume,when+(loop ? .45:.006));
    if(length) {
      const end=when+length/rate;
      gain.gain.setValueAtTime(volume,end-.026);
      gain.gain.linearRampToValueAtTime(0,end);
    }
    source.connect(gain);gain.connect(bus);
    voices.add(source);
    source.onended=()=>{
      source.disconnect();gain.disconnect();voices.delete(source);
    };
    source.start(when,offset);
    if(length) source.stop(when+length/rate);
    return {source,gain:gain.gain};
  }
  return {start,play,dispose(){
    controller.abort();
    for(const voice of voices) voice.stop();
    voices.clear();
    for(const key of Object.keys(buffers)) delete buffers[key];
    ctx=null;
  }};
}

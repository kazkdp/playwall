import cues from './cues.wav?url';

// Local, pitch-shifted Flite (slt) renders. One mono cue sheet, no speech
// service or system voice dependency. Cues may be skipped while decoding.
const lines={
  bounce:[0,.569], tap:[.570,.496], more:[1.067,.647],
  middle:[1.715,.993], win:[2.709,.470],
};
export function prompts(ctx,outputs) {
  const request=new AbortController();
  let buffer=null, current=null, last=-Infinity;
  fetch(cues,{signal:request.signal})
    .then(r=>r.arrayBuffer()).then(bytes=>ctx.decodeAudioData(bytes))
    .then(audio=>{ if (!request.signal.aborted) buffer=audio; })
    .catch(()=>{}); // The on-stage demonstration always works without sound.
  function stop() {
    current?.stop();
    current=null;
    last=-Infinity;
  }
  return {
    say(word,i) {
      if (!buffer || ctx.currentTime-last<1.1) return;
      last=ctx.currentTime;
      const source=ctx.createBufferSource(), gain=ctx.createGain();
      const [offset,length]=lines[word];
      source.buffer=buffer;
      source.playbackRate.value=[.96,1,1.06][i];
      gain.gain.value=.36;
      source.connect(gain).connect(outputs[i]);
      source.onended=()=>{
        if (current===source) current=null;
        source.disconnect();
        gain.disconnect();
      };
      current=source;
      source.start(last,offset,length);
    },
    stop,
    dispose() { stop(); request.abort(); buffer=null; },
  };
}

// Keep the browser's pitch-preserving media clock. IWSDK buffer playback changes
// the pitch with the rate. Inject the media element to test cleanup without a DOM.
export function soundtrack(element, out, onBlocked) {
  const ctx=out?.ctx;
  const source=ctx?.createMediaElementSource(element);
  const volume=ctx?.createGain();
  if(source)source.connect(volume).connect(out.master);
  function duck(duration){
    if(!volume||disposed)return;
    const a=volume.gain,t=ctx.currentTime;
    a.cancelScheduledValues(t);
    a.setTargetAtTime(duration?.61:1,t,.027);
    if(duration)a.setTargetAtTime(1,t+duration,.086);
  }
  element.preservesPitch=true;
  let disposed=false, generation=0;
  function play(rate) {
    if (disposed) return;
    duck(0);
    const id=++generation;
    element.currentTime=0;
    element.playbackRate=rate;
    if (ctx?.state==='suspended') ctx.resume().catch(()=>{});
    element.play().catch(error=>{
      if (!disposed && generation===id) onBlocked(error);
    });
  }
  function dispose() {
    if (disposed) return;
    disposed=true;
    element.pause();
    source?.disconnect();volume?.disconnect();
    element.removeAttribute('src');
    element.load();
  }
  return { play, duck, dispose, get time(){return element.currentTime;} };
}

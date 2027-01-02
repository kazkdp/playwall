// A suspended AudioContext freezes currentTime. Explicit XR visibility pauses
// also stop sources, then reschedule only the unplayed portion of each stem.
export function transport(ctx,map){
  const duration=map.duration;
  let origin=0,offset=0,playing=false,paused=false;
  return {
    get playing(){return playing;},
    get paused(){return paused;},
    get origin(){return origin;},
    get seconds(){return playing?Math.max(0,Math.min(duration,ctx.currentTime-origin)):offset;},
    get beat(){return map.beat(this.seconds);},
    get bar(){return this.beat/4;},
    start(at=0){playing=true;paused=false;this.seek(at);},
    seek(at){
      if(!Number.isFinite(at))return;
      offset=Math.max(0,Math.min(duration,at));
      origin=ctx.currentTime-offset;
    },
    pause(){
      if(!playing)return false;
      offset=this.seconds;playing=false;paused=true;return true;
    },
    resume(){
      if(!paused||offset>=duration)return false;
      origin=ctx.currentTime-offset;playing=true;paused=false;return true;
    },
    finish(){playing=paused=false;offset=duration;},
  };
}

// Listen to the XR session as well as the page. A system overlay can suspend
// immersion without changing document.hidden. Resume only with a tracked pose.
export function watchVisibility(page,session,interrupt){
  const hidden=()=>page.hidden||Boolean(session?.visibilityState&&session.visibilityState!=='visible');
  const changed=()=>{if(hidden())interrupt();};
  page.addEventListener('visibilitychange',changed);
  session?.addEventListener('visibilitychange',changed);
  session?.addEventListener('end',interrupt);
  return {
    hidden,
    dispose(){
      page.removeEventListener('visibilitychange',changed);
      session?.removeEventListener('visibilitychange',changed);
      session?.removeEventListener('end',interrupt);
    },
  };
}

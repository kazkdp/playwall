// A small WebAudio workbench synth. Never request audio until a user gesture.
let ctx, master, noise;
export function wake(){
  if(!ctx){
    ctx=new AudioContext();
    master=ctx.createGain();master.gain.value=.36;master.connect(ctx.destination);
    noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);
    const channel=noise.getChannelData(0);
    for(let i=0;i<channel.length;i++) channel[i]=Math.random()*2-1;
  }
  ctx.resume();
}
function shape(node,t,d,peak,attack=.012){
  const g=ctx.createGain();g.gain.setValueAtTime(.0001,t);
  g.gain.linearRampToValueAtTime(peak,t+attack);
  g.gain.exponentialRampToValueAtTime(.0001,t+d);
  node.connect(g);g.connect(master);
}
function hiss(t,f,d,v){
  const src=ctx.createBufferSource();src.buffer=noise;
  const eq=ctx.createBiquadFilter();eq.type='bandpass'; eq.Q.value=.8;
  eq.frequency.setValueAtTime(f,t);eq.frequency.exponentialRampToValueAtTime(f*.42,t+d*.65);
  src.connect(eq);shape(eq,t,d,v);src.start(t,Math.random()*.7);src.stop(t+d);
}
export function chuff(i){
  if(!ctx)return;
  const t=ctx.currentTime;
  hiss(t,640+i%2*100,.28,i%4?.36:.55);hiss(t+.03,3600,.08,.065);
}
export function whistle(){
  wake();const t=ctx.currentTime;hiss(t,1700,1.2,.17);
  for(const [freq,gain] of [[462,.18],[583,.13],[699,.10],[925,.035],[1164,.015]]){
    const o=ctx.createOscillator();o.frequency.setValueAtTime(freq*.91,t);
    o.frequency.exponentialRampToValueAtTime(freq,t+.11);
    o.frequency.linearRampToValueAtTime(freq*1.006,t+.54);
    o.frequency.exponentialRampToValueAtTime(freq*.93,t+1.1);
    const g=ctx.createGain();o.connect(g);g.connect(master);
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(gain,t+.10);
    g.gain.linearRampToValueAtTime(.78*gain,t+.52);g.gain.exponentialRampToValueAtTime(.0001,t+1.35);
    o.start(t);o.stop(t+1.36);
  }
}

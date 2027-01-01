const hz=m=>440*2**((m-69)/12);
const rate=24000, tau=Math.PI*2;
function synth(ctx,seconds){
  const buffer=ctx.createBuffer(1,Math.ceil(seconds*rate),rate),data=buffer.getChannelData(0);
  let seed=960;
  const noise=()=>((seed=Math.imul(seed,1664525)+1013904223|0)/2147483648);
  function hit(time,kind,note,gain,duration){
    const start=Math.round(time*rate),n=Math.min(data.length-start,Math.round(duration*rate));
    const f=tau*hz(note-2); // C major, matching the recorded master
    for(let i=0;i<n;i++){
      const t=i/rate,p=t*f,u=i/n;
      const a=Math.min(1,t*310)*(1-u)**2;
      let y;
      if(kind==='pop')y=Math.sin(p*(1+t*8))+.55*noise()*Math.exp(-t*92);
      else y=Math.sin(p+.16*Math.sin(34*t))+.36*Math.sin(p*2.995)*Math.exp(-t*11)+.15*Math.sin(2*p);
      data[start+i]+=a*y*gain;
    }
  }
  return {buffer,hit};
}

export function pops(ctx){
  return [74,78,81,83,86,88,90,93].map(note=>{
    const {buffer,hit}=synth(ctx,.6);
    hit(0,'pop',52,.41,.092);hit(.012,'bell',note,.28,.54);hit(.037,'bell',note+12,.065,.34);
    return buffer;
  });
}

// A short phrase follows the player's rhythm. A pair shares a single arrival
// beat, so the second hand can finish the chord even a little late.
export function melody(){
  let last=-Infinity,step=0;
  const played=new Set();
  return {
    reset(){last=-Infinity;played.clear();step=0;},
    hit(b,event){
      const duet=played.has(event.arrival);
      step=b-last>4.5?0:(step+1)%6;
      last=b;played.add(event.arrival);
      return duet?7:step;
    },
  };
}

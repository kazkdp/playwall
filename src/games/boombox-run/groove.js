// Local fallback arrangement for interrupted downloads. Render once into a mono Web Audio buffer
// so the beat survives a dropped frame without running a timer or worklet.
import { END, tempo } from './chart.js';

const hz=m=>440*2**((m-69)/12);
const rate=24000, tau=Math.PI*2;
function synth(ctx,seconds){
  const buffer=ctx.createBuffer(1,Math.ceil(seconds*rate),rate),data=buffer.getChannelData(0);
  let seed=960;
  const noise=()=>((seed=Math.imul(seed,1664525)+1013904223|0)/2147483648);
  function hit(time,kind,note,gain,duration){
    const start=Math.round(time*rate),n=Math.min(data.length-start,Math.round(duration*rate));
    const f=tau*hz(note-2); // C major, matching the recorded master
    let lp=0;
    for(let i=0;i<n;i++){
      const t=i/rate,p=t*f,u=i/n;
      const a=Math.min(1,t*310)*(1-u)**2;
      let y;
      switch(kind){
        case 'kick':
          y=Math.sin(322*t+15*(1-Math.exp(-t*42)))*1.2+.22*Math.sin(660*t)*Math.exp(-t*23);break;
        case 'clap':
          lp+=.46*(noise()-lp);
          y=lp*(u<.24?1.1+.9*Math.sin(412*t):1)+.27*Math.sin(1190*t)*Math.exp(-t*35);break;
        case 'sand':{
          const r=noise();y=r-lp;lp=r;break;
        }
        case 'bass':
          y=Math.sin(p)+.46*Math.sin(2*p)+.15*Math.sin(3*p)*Math.exp(-7*t);break;
        case 'key':
          y=Math.sin(p+1.24*Math.exp(-t*10)*Math.sin(p*2))+.24*Math.sin(p*1.007);break;
        case 'pop':
          y=Math.sin(p*(1+t*8))+.55*noise()*Math.exp(-t*92);break;
        default:
          y=Math.sin(p+.16*Math.sin(34*t))+.36*Math.sin(p*2.995)*Math.exp(-t*11)+.15*Math.sin(2*p);
      }
      data[start+i]+=a*y*gain;
    }
  }
  return {buffer,hit};
}

const changes=[
  [38,57,61,64,66],[45,55,59,61,64],[47,57,59,62,66],[43,55,59,62,69],
  [40,55,59,62,66],[43,57,59,62,67],[45,55,57,62,64],[38,54,57,61,64],
];
const hooks=[
  [66,69,0,76,74,0,69,0],[0,64,66,0,71,69,0,0],
  [71,0,74,76,0,78,0,74],[0,71,0,69,67,0,62,0],
];
export function backing(ctx){
  const {buffer,hit}=synth(ctx,tempo.seconds(END));
  for(let bar=0;bar<32;bar++){
    const pool=bar>=8&&bar<16,bubbles=bar>=16&&bar<24;
    const hush=bar===24||bar===25,finale=bar===31;
    const chord=changes[bar%8],start=4*bar;
    const play=(beat,...pars)=>hit(tempo.seconds(start+beat),...pars);
    for(let k=0;k<4;k++){
      if(finale&&k>=2)break;
      if(!hush||k===0)play(k,'kick',0,hush?.17:.39,.31);
      if(k%2&&!hush)play(k,'clap',0,.22,.22);
      if(hush)continue;
      play(k+.52,'sand',0,.059,pool?.18:.103);
      if(bar%4===3||pool)play(k+.78,'sand',0,.028,.062);
    }
    if(bar%4===3&&!finale)for(let i=0;i<3;i++)play(3.27+.25*i,'clap',0,.083+i*.021,.14);
    for(const b of (hush?[0]:finale?[0,.75]:[0,.78,1.5,2,2.73,3.5])){
      play(b,'bass',chord[0]+(b===.78||b===2.73?12:b===1.5?7:0),.20,hush?.94:b%1?.23:.45);
    }
    for(const b of (hush||finale?[0]:pool?[.52,2,3.5]:[.52,1.74,2.52,3.48])){
      for(let i=1;i<5;i++)play(b+i*.009,'key',chord[i],.045,hush||finale?1.81:pool?.66:.34);
    }
    if(hush||finale)continue;
    const motif=hooks[bar%4];
    for(let i=0;i<8;i++){
      const note=motif[i];
      if(!note||(bubbles&&i%4!==1)||(bar<8&&bar%2===0&&i<4))continue;
      const at=i*.5+(i%2?.023:0);
      play(at,'bell',note,pool?.106:.082,.39);
      play(at+.75,'bell',note,.021,.32);
    }
  }
  for(let i=0;i<5;i++)hit(62+i*.145,'bell',[62,66,69,76,74][i],.14,1.28);
  const data=buffer.getChannelData(0);
  for(let i=0;i<data.length;i++)data[i]=Math.tanh(data[i]*1.18);
  return buffer;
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

import { random, TAU } from './craft.js';
import { clamp } from './math.js';

// Render short mono instruments once. Playing back a syllable costs a
// single buffer source even though its pitch and vowel both move.
export function instruments(ctx) {
  const rate=24000,rng=random(3541);
  const bank={};
  function make(name,duration,sample,attack=.004){
    const buffer=ctx.createBuffer(1,Math.ceil(rate*duration),rate);
    const data=buffer.getChannelData(0);
    let peak=.001;
    for(let i=0;i<data.length;i++){
      const t=i/rate, u=t/duration;
      const env=clamp(t/attack)*clamp((duration-t)/.022);
      const x=env*sample(t,u);
      peak=Math.max(peak,Math.abs(x));
      data[i]=x;
    }
    for(let i=0;i<data.length;i++) data[i]/=peak;
    bank[name]=buffer;
  }
  const sin=Math.sin, exp=Math.exp;
  function struck(name,f,duration,modes,attack){
    make(name,duration,t=>{
      let x=0;
      for(const [multiple,damping,level] of modes)
        x+=level*exp(-damping*t)*sin(TAU*f*multiple*t);
      return x;
    },attack);
  }
  struck('box',440,1.26,[[1,4,1],[2.004,6,.27],[3.04,16,.25],[5.19,39,.16]]);
  function slide(name,duration,curve,timbre,attack){
    let phase=0;
    make(name,duration,(t,u)=>{
      phase+=TAU*curve(t,u)/rate;
      return timbre(phase,t,u);
    },attack);
  }
  slide('pop',.19,(t,u)=>96+1140*exp(-((u-.24)**2)/.019),
    (a,t,u)=>(sin(a)+.32*sin(2*a))*exp(-3*u),.001);
  slide('jam',.21,(t,u)=>220+230*u+32*sin(t*141),
    (a,t,u)=>(sin(a)+.19*sin(a*3))*sin(Math.PI*u));
  slide('belch',.37,(t,u)=>78+45*sin(4.5*u)+9*sin(128*t)+4*rng(),
    (a,t,u)=>(sin(a)+.55*sin(a*2)+.38*sin(a*4))*sin(Math.PI*u)*(.71+.29*sin(108*t)));
  // Formant-like harmonic envelopes. Sweep from rounded oo to open ah
  // to keep the chatter speech-like without any recorded dialogue.
  slide('ha',.134,(t,u)=>405-97*u+53*sin(Math.PI*u)+6*sin(t*42),
      (a,t,u)=>{
        const open=sin(Math.PI*u);
        return open*(sin(a)+(.23+.38*open)*sin(2*a)+.19*sin(3*a)+
          .13*open*sin(4*a)+.06*sin(6*a))*(1+.08*sin(96*t));
      },.009);
  // A mouthful of resonators. Tiny bubbles chirp upwards as they
  // collapse. Near empty, draw air in broken, lower, glottal bursts.
  for(const bottom of [false,true]) {
    const duration=bottom?1.93:3.79;
    const bubbles=Array.from({length:bottom?5:12},()=>({phase:0,age:1}));
    let air=0,body=0;
    make(bottom?'straw':'wet',duration,(t,u)=>{
      const flutter=.5+.5*sin(49*t+2*sin(23*t)+sin(14*t));
      const gate=bottom?.06+.94*flutter**2:.69+.31*flutter;
      let sum=0;
      for(const b of bubbles) {
        if(b.age>.08 && rng()<(bottom?8:13)/rate) {
          b.age=b.phase=0;
          b.pitch=(bottom?92:140)+(bottom?320:940)*rng()**2;
          b.damp=28+b.pitch*.055;
        }
        if(b.age<.10) {
          b.phase+=TAU*b.pitch*(1+6*b.age)/rate;
          sum+=(sin(b.phase)+.19*sin(2*b.phase))*exp(-b.age*b.damp);
          b.age+=1/rate;
        }
      }
      air+=.29*(rng()*2-1-air);
      body+=.065*(air-body);
      const throat=sin(TAU*114*t+2.9*sin(48*t)+sin(17*t));
      return gate*(sum+1.25*(air-body)+throat*(bottom?.56:.15))*clamp((1-u)*55);
    });
  }
  let hiss=0;
  make('wind',1.67,()=>hiss+=.12*(rng()*2-1-hiss));
  return bank;
}

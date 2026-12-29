import { MathUtils } from 'three';
import { solid } from './geometry.js';
import { batch, band, arc, TAU } from './mechanisms.js';

function turbine() {
  const g=solid();
  let last=arc(1.41,-.58);
  for(const [r,z,c,k] of [
    [1.41,-.32,0x203253],[1.34,-.23,0x86a4c4],[1.27,-.23,0x0c162c],
    [1.26,-.21,0x3fddfc,.84],[1.22,-.21,0x36517d],[1.16,-.26,0x071129],
    [1.08,-.21,0x6282ac],[1.02,-.2,0x243354],[.96,-.32,0x081232],
  ]) {
    const next=arc(r,z);
    g.strip(last,next,c,k,false);
    last=next;
  }
  g.cap(last.slice(1),[0,0,-.41],0x0c1329);
  for(let i=0;i<24;i++) {
    const a=i*TAU/24;
    band(g,1.36,1.29,-.19,0x111931,0,a,.16,3);
    band(g,1.339,1.298,-.182,0x9cffff,.84,a+.03,.088,2);
    band(g,1.15,1.09,-.17,0xff9c16,1,a,.17,3);
  }
  return g;
}

function iris() {
  const g=solid(), start=-Math.PI/3+.017, angle=-2*start;
  let last=arc(1.01,.11,start,angle,16);
  for(const [r,z,c] of [[.96,.19,0x68829f],[.66,.19,0x25385c],[.61,.16,0x111831],
    [.44,.16,0x172744],[.4,.19,0x8598ae],[.19,.19,0x2d4870],[.13,.12,0x12182a]]) {
    const next=arc(r,z,start,angle,16);
    g.strip(last,next,c,0,false);
    last=next;
  }
  band(g,.573,.468,.173,0xffac18,1,start+.12,angle-.24,16);
  for(let i=-2;i<=2;i++) band(g,.92,.8,.199,0x62d4ff,.67,i*.24-.052,.104,2);
  return g;
}
function starCore() {
  const g=solid();
  function star(r,z) {
    return Array.from({length:10},(_,i)=>{
      const a=i*TAU/10,k=i%2?.49*r:r;
      return [-Math.sin(a)*k,Math.cos(a)*k,z];
    });
  }
  let last=star(1,-.32);
  for(const [r,z,c,k] of [
    [1,-.06,0xae4803,.25],[.956,0,0xffc533,.7],[.88,.02,0xfff7aa,1.6],
    [.819,.043,0xdb6307,.36],[.76,.06,0xffd028,.89],
  ]) {
    const next=star(r,z);
    g.strip(last,next,c,k);
    last=next;
  }
  for(let i=0;i<10;i++) g.tri(last[i],last[(i+1)%10],[0,0,.36],i%2?0xff9616:0xffda51,1.4);
  return g;
}

export function star(root,s) {
  const rotor=batch(root,turbine(),3), lock=batch(root,iris(),3), key=batch(root,starCore(),1);
  const smooth=MathUtils.smoothstep;
  return state=>{
    const {phase,time:t}=state, r=s.star.r, a=s.age;
    const open=phase==='awaken'?smooth(t,0,.72):s.wave||state.orb.charge>0?1:0;
    const settle=phase==='celebrate'?1-smooth(t,.34,.95):1;
    const lift=open*settle;
    const kick=phase==='wave'?Math.sin(t*14)*Math.exp(-t*4):0;
    const z=s.star.z-r*(kick*.69+s.pulse*.31);
    const spin=a*(.13+s.collected*.11)*(1-lift)+kick*.37;
    const glow=.31+.15*s.collected+lift+.4*s.pulse;
    rotor.begin(); lock.begin(); key.begin();
    rotor.put(0,0,z,r,r,r,spin,glow);
    rotor.put(0,0,z-.19,r*1.33,r*1.33,r,-spin*.72,glow*.59);
    const rear=Math.min(s.half,s.roof)*.66;
    rotor.put(0,0,-4.21,rear,rear,.41,a*.088,.35+lift);
    for(const k of s.keys) {
      const on=Number.isFinite(k.link)?smooth(k.link,.43,.76)*settle:0;
      const angle=(k.index+.25)*TAU/3;
      const d=r*((1-smooth(a,0,.5))+.21*on+lift*1.04);
      const h=r*(1-.38*lift);
      lock.put(Math.cos(angle)*d,Math.sin(angle)*d,z-lift*.16,h,h,h,angle+lift*.46,.026+on*1.8+s.pulse);
    }
    const size=r*(.58+.12*s.collected+.24*lift+.12*kick);
    key.put(0,0,z+r*(lift*.34-.14),size,size,size,.15*(1-lift)*Math.sin(a),.025+lift*(1.34+.23*Math.sin(6*a)));
    rotor.end(); lock.end(); key.end();
  };
}

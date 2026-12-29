// Deterministic synthetic hand stream. Only the normal and palm samples
// drive play. No collision or score overrides, including during recovery.
import { makeRally } from './rally.js';
import { advance } from './formations.js';
import { BUBBLE } from './physics.js';

export function play(level,style='gentle',width=1.1,height=.66,eye=1.35,limit=42) {
  let recovery=0, broken=0, pre=0, reason='return budget', launches=0;
  const g=makeRally(width,height,0,{
    sound(name) {if(name==='recover') recovery++; if(name==='super') {launches++; pre=broken;}},
    burst() {broken++;},
  },eye);
  const {state}=g, {stage:s,orb:b,head}=state;
  for(let i=0;i<level;i++) advance(s);
  const palm={x:-.14,y:-.19,z:eye-.44}, normal={x:0,y:0,z:-1};
  const input=[{id:'left',hand:true,shape:{palm,normal}}];
  let n=-1,elapsed=0,keys=0,banks=0,assist=0;
  if(style==='seated') { head.y=-.08; palm.y=-.47; palm.z=eye-.35; }
  for(let frame=0;frame<72*limit*4;frame++) {
    if(n!==state.returns) {
      n=state.returns;
      const t=s.keys.find(o=>o.alive);
      if(style==='central') {
        normal.x=.024+.018*Math.sin(n*2.1);
        normal.y=.014*Math.cos(n*1.41);
      } else if(t && style!=='still') {
        const spread=style==='accurate'?.32:style==='inaccurate'?3.28:1.94;
        const a=n*2.38+.35+level*.9;
        const k=(eye-.54+1.72)/(eye-.54-t.z);
        let x=(palm.x+(t.x-palm.x)*k)/s.dx+.37+spread*Math.cos(a);
        let y=(palm.y+(t.y-palm.y)*k)/s.dy+spread*.83*Math.sin(a);
        if(style==='bank' && n%3===0) x=n%2?-9:9;
        if(style==='limited') {x*=.38; y*=.38;}
        const u=x/6.7,v=y/4.7;
        const f=1+Math.sqrt(Math.max(0,1-u*u-v*v));
        normal.x=u/f; normal.y=v/f;
      }
    }
    if(style==='push') palm.z+=Math.max(-.38/72,Math.min(.2/72,
      eye-(state.phase==='incoming' && b.p.z>eye-.84?.51:.41)-palm.z));
    g.update(1/72,input);
    elapsed++;
    if(b.p.distanceTo(head)<BUBBLE+b.r-1e-6) throw Error('head clearance');
    if(Math.abs(b.p.z)<.009 && (Math.abs(b.p.x)>width/2 || Math.abs(b.p.y)>height/2))
      throw Error('doorway '+JSON.stringify([level,style,width,height,state.phase,b.p]));
    if(s.number!==level+1) {reason='complete';break;}
    keys=s.collected; banks=s.banks; assist=s.assists;
    if(state.returns>=limit && !launches) break;
  }
  return {level:level+1,style,returns:state.returns,tiles:launches?pre:broken,keys,banks,
    seconds:Math.round(elapsed/72),assist,recovery,launches,reason};
}

if(import.meta.main) {
  const styles=process.argv.slice(2);
  for(const style of styles.length?styles:['still','central','gentle','accurate','inaccurate','push','bank','limited']) {
    console.table(Array.from({length:8},(_,i)=>play(i,style)));
  }
}

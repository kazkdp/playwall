import { chain } from './links.js';
import { fern,sampleFern } from './fern.js';
import { rope,sampleRope } from './rope.js';
import { stones,sampleStones } from './stones.js';
import { fan,sampleFan } from './fan.js';
import { winder,sampleMat } from './winder.js';
import { zipline } from './zip.js';
import { boat } from './boat.js';
import { vines } from './vine.js';
import { scales } from './scales.js';
import { wheels,samplePetals } from './wheels.js';
import { drawbridge,sampleDraw } from './drawbridge.js';

import { link } from './links.js';
import { unroll } from './fern.js';
import { unwind } from './rope.js';
import { sail } from './boat.js';
import { swing } from './vine.js';
import { weigh } from './scales.js';
import { spin } from './wheels.js';
import { pop } from './stones.js';
import { sweep } from './fan.js';
import { wind } from './winder.js';
import { glide } from './zip.js';
import { draw } from './drawbridge.js';
import { linkage } from './linkage.js';
import { frond } from './frond.js';
import { coracle } from './coracle.js';
import { peapod } from './peapod.js';
import { balance } from './balance.js';
import { daisies } from './daisies.js';
import { bascule } from './bascule.js';
import { tightrope } from './tightrope.js';
import { popups } from './popups.js';
import { plume } from './plume.js';
import { snail } from './snail.js';
import { lift } from './lift.js';

// Reach behind and ahead of the shoulder for a solo. Min/max are the
// useful lengths in a shared span. A carrier boards at its first edge,
// never by marking open air as linked.
const part=(edge,min,max,back,ahead,make,play,draw,point,sample,carrier=false)=>
  ({edge,min,max,back,ahead,make,play,draw,point,sample,carrier});
const groups=(t,kind)=>t.edges.filter(e=>e.kind===kind).map(edge=>({edge,start:edge.start,end:edge.end}));
function turners(l,a,b,d,t){
  const w=wheels(l,groups(t,'petals'),d.wheels);
  for(const p of w.parts)p.edge.live=(u,out)=>samplePetals(p,u,out);
  return w;
}
function cups(l,a,b,d,t){
  const e=t.edges[1];e.linked=true;
  e.live=(u,out)=>{out.lerpVectors(e.start,e.end,u);out.y-=(.05+.004*e.load)*Math.sin(Math.PI*u);return out};
  return scales(l,a,t.nodes[1]);
}
export const spans={
  links:part('link',.36,.49,.41,.60,(l,a,b,d)=>chain(l,a,b,d.links,d.units),link,linkage,
    c=>c.joined?c.cord.pos:c.pieces.find(p=>p.home)?.pos??c.far.p),
  fern:part('frond',.29,.53,.18,.56,fern,unroll,frond,f=>f.lip,sampleFern),
  rope:part('rope',.28,.50,.21,.53,rope,unwind,tightrope,r=>r.held?r.post:r.ring,sampleRope),
  draw:part('draw',.36,.48,.41,.41,drawbridge,draw,bascule,d=>d.leaves.find(l=>!l.hooked)?.ring,sampleDraw),
  boat:part('ferry',.42,.56,.31,.59,boat,sail,coracle,f=>f.knob,null,true),
  wheels:part('petals',.23,.36,.42,.59,turners,spin,daisies,w=>w.list.find(f=>!f.fixed)?.c),
  scales:part('cup',.52,.91,.112,Infinity,cups,weigh,balance,w=>w.knob,null,true),
  vine:part('swing',.43,.56,.37,.60,(l,a,b,d,t)=>vines(l,groups(t,'swing'),d.vine),swing,peapod,v=>v.list[0].knob,null,true),
  stones:part('stones',.26,.44,.37,.55,stones,pop,popups,t=>t.list.find(f=>!f.fixed)?.c,sampleStones),
  fan:part('fan',.35,.50,.41,.41,fan,sweep,plume,f=>f.knob[1],sampleFan),
  winder:part('mat',.32,.51,Infinity,.43,winder,wind,snail,w=>w.knob,sampleMat),
  zip:part('zip',.39,.90,.11,Infinity,zipline,glide,lift,z=>z.list.find(f=>!f.away)?.knob,null,true),
};
export const kindOf=d=>Object.keys(spans).find(k=>d[k]);
export function mount(l,d,t){
  const kind=kindOf(d),spec=spans[kind],start=t.nodes[0],end=t.nodes.at(-1);
  const state=spec.make(l,start,end,d,t);
  t[kind==='links'?'chain':kind]=state;
  if(spec.sample)t.edges[0].live=(u,out)=>spec.sample(state,u,out);
  return {kind,spec,state,start,end,track:t,ready:()=>spec.carrier||t.edges[0].linked};
}

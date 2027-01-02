import { arch,setStones,sampleArch,nextStone } from './arch.js';
import { prism,shine,sampleBud } from './prism.js';
import { dew,pour,sampleDew } from './dew.js';
import { arcade,blossoms,runoff } from './jewels.js';
import { lantern,unfold,sampleLantern } from './lantern.js';
import { ice,wipe,sampleIce } from './ice.js';
import { chimes,tap,sampleKeys } from './chimes.js';
import { bellows } from './bellows.js';
import { rime } from './rime.js';
import { marimba } from './marimba.js';
import { chain,link } from './links.js';
import { fern,sampleFern,unroll } from './fern.js';
import { rope,sampleRope,unwind } from './rope.js';
import { stones,sampleStones,pop } from './stones.js';
import { fan,sampleFan,sweep } from './fan.js';
import { winder,sampleMat,wind } from './winder.js';
import { zipline,glide } from './zip.js';
import { boat,sail } from './boat.js';
import { vines,swing } from './vine.js';
import { scales,weigh } from './scales.js';
import { wheels,samplePetals,spin } from './wheels.js';
import { drawbridge,sampleDraw,draw } from './drawbridge.js';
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
const part=(name,edge,min,max,back,ahead,make,play,draw,point,sample,carrier=false)=>
  ({name,edge,min,max,back,ahead,make,play,draw,point,sample,carrier});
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
  arch:part('Arch','arch',.30,.45,.31,.42,arch,setStones,arcade,nextStone,sampleArch),
  prism:part('Crystal','prism',.30,.45,.30,.41,prism,shine,blossoms,f=>f.p,sampleBud),
  dew:part('Dew','dew',.32,.46,.31,.40,dew,pour,runoff,f=>f.tilt<1?f.lip.p:f.cup.p,sampleDew),
  lantern:part('Lantern','lantern',.30,.45,.30,.42,lantern,unfold,bellows,f=>f.ring,sampleLantern),
  ice:part('Ice','ice',.28,.44,.30,.43,ice,wipe,rime,f=>f.floes.find(t=>t.clear<1)?.p,sampleIce),
  chimes:part('Chimes','chimes',.28,.44,.32,.42,chimes,tap,marimba,f=>f.keys.find(t=>!t.set)?.p,sampleKeys),
  rope:part('Twine','rope',.28,.50,.21,.53,rope,unwind,tightrope,r=>r.held?r.post:r.ring,sampleRope),
  fern:part('Frond','frond',.29,.53,.18,.56,fern,unroll,frond,f=>f.lip,sampleFern),
  wheels:part('Flower','petals',.23,.36,.42,.59,turners,spin,daisies,w=>w.list.find(f=>!f.fixed)?.c),
  draw:part('Gate','draw',.36,.48,.41,.41,drawbridge,draw,bascule,d=>d.leaves.find(l=>!l.hooked)?.ring,sampleDraw),
  fan:part('Plume','fan',.35,.50,.41,.41,fan,sweep,plume,f=>f.knob[1],sampleFan),
  stones:part('Caps','stones',.26,.44,.37,.55,stones,pop,popups,t=>t.list.find(f=>!f.fixed)?.c,sampleStones),
  winder:part('Snail','mat',.32,.51,Infinity,.43,winder,wind,snail,w=>w.knob,sampleMat),
  links:part('Braid','link',.36,.49,.41,.60,(l,a,b,d,t)=>chain(l,a,b,d.links,d.units,t.trail?.kind==='stones'?-.14:undefined),link,linkage,
    c=>c.joined?c.cord.pos:c.pieces.find(p=>p.home)?.pos??c.far.p),
  boat:part('Shell','ferry',.42,.56,.31,.59,boat,sail,coracle,f=>f.knob,null,true),
  vine:part('Swing','swing',.43,.56,.37,.60,(l,a,b,d,t)=>vines(l,groups(t,'swing'),d.vine),swing,peapod,v=>v.list[0].knob,null,true),
  zip:part('Leaf','zip',.39,.90,.11,Infinity,zipline,glide,lift,z=>z.list.find(f=>!f.away)?.knob,null,true),
  scales:part('Acorn','cup',.52,.91,.112,Infinity,cups,weigh,balance,w=>w.knob,null,true),
};
export const kindOf=d=>Object.keys(spans).find(k=>d[k]);
export function mount(l,d,t){
  const kind=kindOf(d),spec=spans[kind],start=t.nodes[0],end=t.nodes.at(-1);
  const state=spec.make(l,start,end,d,t);
  const key=kind==='links'?'chain':kind;
  t[key]=state;
  if(spec.sample)t.edges[0].live=(u,out)=>spec.sample(state,u,out);
  const ready=spec.carrier?()=>!!state.boarding:()=>t.edges[0].linked;
  return {kind,key,spec,state,start,end,track:t,ready};
}

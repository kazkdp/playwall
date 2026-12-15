import {Vector3,MathUtils} from 'three';
import {clearance} from './room-route.js';
import {wave} from './greetings.js';

const ease=MathUtils.smoothstep;

// Hang from existing sleepers, clear of the stones, bridge and lower line.
// Skip a fitting altogether if a good placement isn't available.
export function hangers(path,segments,context,stones){
 const clear=clearance(context),out=[];
 for(const [kind,side] of [['Bell',-1],['pendant',1]]){
   let best,score=Infinity;
   for(const seg of segments){
     const {p,pitch,s}=seg;
     if(seg.idx<0||p.z*context.scale<.28||p.x*side<.053||Math.abs(pitch)>.18)continue;
     if(path.spec.bridge&&Math.abs(s-path.centre)<path.spec.bays*path.spec.span/2+.1)continue;
     if(stones.some(o=>o.p.distanceToSquared(p)<.075)||out.some(o=>o.p.distanceToSquared(p)<.16))continue;
     const cost=Math.abs(p.x-.32*side)+Math.abs(p.z-(context.eye?.z??1.15)+.41)+Math.abs(p.y);
     if(cost>=score||!clear(p,.12,.18,.03))continue;
     if(segments.some(b=>Math.abs(b.s-s)>.39&&b.p.y<=p.y&&b.p.y>p.y-.48&&
       Math.hypot(b.p.x-p.x,b.p.z-p.z)<.26))continue;
     best=seg;score=cost;
   }
   if(!best)continue;
   const p=best.p.clone();p.y-=.021;
   out.push({p,kind,size:1,i:best.idx,swing:0,age:10,latched:false});
 }
 return out;
}

// Use the wall's IWSDK palm, fingertip and grip samples. A light brush
// is proximity to a moving instance, with no selection or grab ownership.
export function charms(root,sfx){
 const local=new Vector3(),where=new Vector3(),last=new Vector3();
 let goodbye,catchAge=0,owner,seen=false;
 function toRail(p){return local.copy(p).sub(root.position).divideScalar(root.scale.x)}
 function brush(item,hands,dt){
   item.age+=dt;
   item.swing=.54*Math.sin(12*item.age)*Math.exp(-2.31*item.age);
   let range=Infinity;
   for(const hand of hands){
     if(hand.assist||hand.active||hand.shape?.curl>.65)continue;
     const p=hand.shape?.tip??hand.shape?.palm??(hand.hand===false?hand:null);
     if(!p)continue;
     const v=toRail(p);
     range=Math.min(range,Math.hypot(v.x-item.p.x,v.y-item.p.y+.063,v.z-item.p.z)*root.scale.x);
   }
   if(Number.isFinite(range)&&range>.096)item.latched=false;
   if(range>.052||item.latched||item.age<1.1)return false;
   item.latched=true;item.age=0;
   const bell=item.kind==='Bell',f=bell?988:1568;
   sfx.tone({f,d:1.37,peak:.047});
   sfx.tone({f:f*2.54,d:.47,peak:.013});
   return bell;
 }
 return {reset(){goodbye=wave();owner=undefined;seen=false;catchAge=0},
   update(state,call,items,hands,dt,lead,glow){
     if(state.phase!=='gold'&&state.phase!=='lap'&&state.phase!=='return')return;
     for(const item of items)if(brush(item,hands,dt))state.rang=true;
     if(state.phase==='return'&&!call.waved&&goodbye(hands,dt)){
       call.waved=true;
       call.reply=call.age??0;
     }
     if(state.phase!=='lap'||seen)return;
     for(const hand of hands){
       const shape=hand.shape;
       if(!shape?.palm||hand.assist||hand.active||shape.curl>.43||!(shape.normal?.y>.32))continue;
       const p=toRail(shape.palm);
       if(p.z<.1)continue;
       if(!owner){
         const dy=lead.position.y-p.y;
         if(dy<.04||dy>.31||Math.hypot(p.x-lead.position.x,p.z-lead.position.z)>.21)continue;
         owner=hand.id;
         where.copy(lead.position);where.y-=.031;
       }else if(owner!==hand.id||last.distanceTo(p)*root.scale.x>.13)continue;
       last.copy(p);
       catchAge+=dt;
       const t=catchAge,settle=ease(t,0,.54),release=ease(t,1.12,1.97);
       for(let i=0;i<3;i++){
         const a=2.1*i+t*3.1,r=.028+.055*release;
         glow(MathUtils.lerp(where.x,p.x,settle)+r*Math.sin(a),
           MathUtils.lerp(where.y,p.y+.027,settle)+.014*Math.cos(a)+release*(.11+.039*i),
           MathUtils.lerp(where.z,p.z,settle)+r*Math.cos(a),
           (.009+.006*Math.sin(i+t*6)**2)*ease(t,0,.19)*(1-release));
       }
       if(t>=1.97)seen=true;
       return;
     }
     if(owner)seen=true;
   }};
}

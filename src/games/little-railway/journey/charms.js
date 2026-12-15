import {Vector3,MathUtils} from 'three';
import {wave} from './greetings.js';

const ease=MathUtils.smoothstep;

export function charms(root){
 const local=new Vector3(),where=new Vector3(),last=new Vector3();
 let goodbye,catchAge=0,owner,seen=false;
 function toRail(p){return local.copy(p).sub(root.position).divideScalar(root.scale.x)}
 return {reset(){goodbye=wave();owner=undefined;seen=false;catchAge=0},
   update(state,call,hands,dt,lead,glow){
     if(state.phase!=='lap'&&state.phase!=='return')return;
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

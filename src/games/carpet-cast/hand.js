import { Vector3 } from 'three';
import { clamp, finite } from './placement.js';

// SDK grip translation only. Steering is relative, including for seated
// players. A stroke spends one lift until the player relaxes their hand.
export function scoopHand() {
  const anchor=new Vector3(), neutral=new Vector3(), offset=new Vector3();
  let lost=0,low=0,high=0,source;
  const h={owner:null,anchor,offset,tracked:false,armed:true,lift:0,threshold:.04,
    centre(){neutral.copy(anchor);offset.set(0,0,0);},
    resetStroke(){low=high=anchor.y;h.lift=0;h.armed=true;},
    spend(){high=anchor.y;h.armed=false;h.lift=0;},
    read(hands,eye,floor,dt){
      let same=null,other=null;
      for(const v of hands){
        if(!finite(v)||v.y<floor-.1||v.y>eye.y+1||Math.abs(v.x)>10||Math.abs(v.z)>10)continue;
        if(v.id===h.owner)same=v;
        if(!other||(v.hand&&!other.hand)||(v.hand===other.hand&&v.y>other.y))other=v;
      }
      if(!same&&h.owner!==null)lost+=dt;
      const v=same||(h.owner===null||lost>.65?other:null);
      if(!v){h.tracked=false;h.lift=0;return;}
      if(!h.tracked||source!==v.hand||h.owner!==v.id){
        neutral.copy(v).sub(offset);
        anchor.copy(v);h.resetStroke();
        h.owner=v.id;source=v.hand;
      }
      h.tracked=true;lost=0;
      anchor.lerp(v,1-Math.exp(-dt*24));
      offset.subVectors(anchor,neutral);
      if(!h.armed){
        high=Math.max(high,anchor.y);
        if(high-anchor.y>.024)h.resetStroke();
      }
      low=Math.min(low,anchor.y);
      h.threshold=clamp((eye.y-floor)*.026,.028,.044);
      h.lift=h.armed?anchor.y-low:0;
    },
    steer(out,hole,reach){
      const k=reach/Math.max(.21,Math.hypot(offset.x,offset.z));
      out.set(hole.x+offset.x*k,hole.y+.023,hole.z+offset.z*k);
    },
  };
  return h;
}

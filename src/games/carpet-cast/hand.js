import { Vector3 } from 'three';
import { clamp, finite } from './placement.js';

// The SDK grip translation is the only control signal. In particular neither
// the palm normal nor a controller ray is projected down to the carpet.
export function handline() {
  const anchor = new Vector3(), neutral = new Vector3(), offset = new Vector3();
  let lost = 0, span = .28, low = 0, source;
  const h = { owner:null, anchor, offset, tracked:false, lift:0, threshold:.05,
    bite() { low=anchor.y; h.lift=0; },
    read(hands, eye, floor, dt) {
      let same=null, other=null;
      for (const v of hands) {
        if (!finite(v) || v.y < floor-.1 || v.y > eye.y+1 || Math.abs(v.x)>10 || Math.abs(v.z)>10) continue;
        if (v.id===h.owner) same=v;
        if (!other || (v.hand && !other.hand) || (v.hand===other.hand && v.y>other.y)) other=v;
      }
      if (!same && h.owner!==null) lost+=dt;
      const v = same || (h.owner===null || lost>.65 ? other : null);
      if (!v) { h.tracked=false; h.lift=0; return; }
      if (!h.tracked || source!==v.hand || h.owner!==v.id) {
        span = clamp((eye.y-floor)*.19,.215,.34);
        // Preserve lure position across gaps, even if the other hand takes over.
        neutral.copy(v).sub(offset);
        anchor.copy(v);
        h.bite();
        h.owner=v.id; source=v.hand;
      }
      h.tracked=true; lost=0;
      anchor.lerp(v,1-Math.exp(-dt*24));
      offset.subVectors(anchor,neutral);
      low=Math.min(low,anchor.y);
      h.threshold=clamp(Math.min(span*.22,(eye.y-low)*.22),.028,.067);
      h.lift=anchor.y-low;
    },
    steer(out, hole) {
      const extent=hole.r*.66;
      const k=extent/Math.max(.23,Math.hypot(offset.x,offset.z));
      const depth=clamp(-offset.y/span,-.07,1)*1.24-.075;
      out.set(hole.x+offset.x*k+hole.sx*Math.max(depth,0),hole.y-depth,
        hole.z+offset.z*k+hole.sz*Math.max(depth,0));
    },
    reset() { neutral.copy(anchor); offset.set(0,0,0); h.bite(); },
  };
  return h;
}

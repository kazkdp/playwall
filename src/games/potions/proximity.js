// The existing wall-local grips drive scenery only. Fade on tracking loss,
// so an absent hand never sweeps through the garden on its way to the origin.
const clamp = x => Math.max(0,Math.min(1,x));
export function trackHands(grips, hands, dt) {
  const follow = 1-Math.exp(-24*dt), release = Math.exp(-10*dt);
  for (let i=0; i<2; i++) {
    const p = grips[i];
    const id = i ? 'right' : 'left';
    const h = hands?.[0]?.id===id ? hands[0] : hands?.[1]?.id===id ? hands[1] : null;
    if (!h || !Number.isFinite(h.x+h.y+h.z)) {
      p.w *= release;
      continue;
    }
    // Reacquisition far from the last sample must not brush all the
    // intervening foliage on a single tracked frame.
    if(Math.hypot(h.x-p.x,h.y-p.y,h.z-p.z)>.34) p.w=0;
    const k = p.w<.01 ? 1 : follow;
    p.x += (h.x-p.x)*k;
    p.y += (h.y-p.y)*k;
    p.z += (h.z-p.z)*k;
    p.w += (1-p.w)*follow;
  }
}

// The same field displaces stem joints on the GPU and perched insects on CPU.
export function brush(p, magic, amount) {
  let near = 0;
  for (const hand of magic.grips.value) {
    if (hand.w<.001) continue;
    const x=p.x-hand.x, y=p.y-hand.y, z=p.z-hand.z;
    const d=Math.sqrt(x*x+y*y+z*z);
    const attenuation=clamp(1-d/.22)**2*hand.w;
    const k=amount*attenuation/Math.max(.055,d);
    p.x+=x*k;
    p.y+=(y+.022)*k;
    p.z+=z*k;
    near=Math.max(near,attenuation);
  }
  return near;
}

export const BRUSH = /* glsl */ `
  uniform vec4 grips[2];
  vec3 brushed(vec3 p, float amount) {
    for (int i=0;i<2;++i) {
      vec3 gap=p-grips[i].xyz;
      float d=length(gap);
      float f=max(0.,1.-d/.22);
      p+=(gap+vec3(0.,.022,0.))*(amount*f*f*grips[i].w/max(.055,d));
    }
    return p;
  }
`;

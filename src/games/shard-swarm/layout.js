// Metres in the junction. The centre of the pad is (0,0,0), Y up.
// Each mouth uses the original combat frame: +Z points towards the pad.
export const R = 1.12;
export const HEIGHT = 2.40;
export const DOOR = 1.54;
// The plane of the original PlayWall is exactly ENTRY from the pad.
// Head position is only ever a measurement in this coordinate frame.
export const ENTRY = 1.50;
export const FRONT_DEPTH = ENTRY + R;
export const PAD = .48;
export const MOUTHS = [
  { id: 'front', yaw: 0,          color: 0x53eaff, kind: 'tunnel' },
  { id: 'left',  yaw: Math.PI/2,  color: 0xbc95ff, kind: 'tunnel' },
  { id: 'right', yaw: -Math.PI/2, color: 0x638497, kind: 'sealed' },
  { id: 'rear',  yaw: Math.PI,    color: 0x65ffcf, kind: 'exit' },
];
export const LANES = MOUTHS.filter(m => m.kind === 'tunnel');

export function aimLane(x, z, previous = -1, count = LANES.length) {
  let best = -1, score = .18;
  for (let i = 0; i < count; i++) {
    const angle = LANES[i].yaw;
    const dot = -x*Math.sin(angle) - z*Math.cos(angle);
    if (dot <= .18) continue;
    const weight = dot + (previous === i ? .09 : 0);
    if (weight > score) { best = i; score = weight; }
  }
  return best;
}

// Segment vs rectangle in the proposed pad's XZ plane (including oblique walls).
export function intersects(a,b,half,near,far) {
  let lo = 0, hi = 1;
  for (const [v, d, min, max] of [[a.x,b.x-a.x,-half,half],[a.z,b.z-a.z,near,far]]) {
    if (Math.abs(d)<1e-6) {
      if (v<min || v>max) return false;
    } else {
      const t=(min-v)/d, u=(max-v)/d;
      lo=Math.max(lo,Math.min(t,u));
      hi=Math.min(hi,Math.max(t,u));
    }
  }
  return lo<=hi;
}
export const blocksRoute = (a,b) => intersects(a,b,1.02,-1.02,1.02)
  || intersects(a,b,.62,.95,ENTRY+.08);

// Require crossing the *fixed wall* before the pad can arm. Walking away,
// looking around, or losing a frame can never move the destination.
export function passage() {
  const s = { phase:'outside', entered:false, open:0, fighting:false, warning:0 };
  let lastZ=null;
  function interrupt() {
    lastZ=null;
    s.entered=s.fighting=false;
    s.phase='clear';
    s.warning=0;
  }
  function step(x,z,dt) {
    const side=Math.abs(x), edge=Math.max(side,Math.abs(z));
    const inDoor=side<DOOR/2-.12;
    if (z>=ENTRY) s.entered=false;
    else if (lastZ!==null && lastZ>=ENTRY && inDoor) s.entered=true;
    lastZ=z;
    const atPad=edge<=(s.fighting ? PAD : PAD-.07);
    if (z>=ENTRY) s.phase='outside';
    else if (!inDoor || z<-.60 || !s.entered) s.phase='clear';
    else if (!atPad) s.phase='walk';
    else s.phase='centre';
    s.warning=s.entered && z<.52 ? Math.max(0,Math.min(1,(edge-.28)/.18)) : 0;
    if (s.phase==='centre') s.open=Math.min(1,s.open+dt/1.18);
    s.fighting=s.phase==='centre' && s.open>=1;
    return s;
  }
  return {s,step,interrupt};
}

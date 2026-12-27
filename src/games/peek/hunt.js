// Wall-local metres. The adult's wall faces +z. Keep the openings stationary
// for the entire visit, even when the player turns to look behind them.
export const clamp = v => Math.min(1, Math.max(0, v));
export function ease(v) { const t = clamp(v); return t*t*(3-2*t); }
export const finite = p => p && Number.isFinite(p.x+p.y+p.z);
export const THEMES = ['Palm Cay','Firefly Hollow','Moonrise','Buttercup Hill',
  'Cloud Sea','First Snow','Toadstool Wood','Painted Mesa','Coral Garden','Crown Keep'];

function blocked(eye, x, z, boxes) {
  // Test the whole approach, including the space beyond the slit for hands.
  for (const b of boxes) {
    if (b.max.y < eye.y-1.5 || b.min.y > eye.y+.36) continue;
    for (let k=1; k<=12; k++) {
      const u=k/12, px=eye.x+(x-eye.x)*u, pz=eye.z+(z-eye.z)*u;
      if (px>b.min.x-.34 && px<b.max.x+.34 && pz>b.min.z-.34 && pz<b.max.z+.34) return true;
    }
  }
  return false;
}

export function layout(eye, space, boxes=[], heading=0) {
  const gates=[];
  function place(a,r,close=false) {
    a+=heading;
    const dx=-Math.sin(a), dz=-Math.cos(a);
    const x=eye.x+dx*r, z=eye.z+dz*r;
    if (!close) {
      const endX=x+dx*.54, endZ=z+dz*.54;
      if (!(endX>=space.x0+.12 && endX<=space.x1-.12 &&
            endZ>=space.z0+.12 && endZ<=space.z1-.12)) return;
      if (blocked(eye,endX,endZ,boxes)) return;
    }
    if (gates.some(g=>Math.hypot(g.x-x,g.z-z)<.68)) return;
    gates.push({x,y:eye.y-.035,z,yaw:a,windowOnly:close});
  }
  if (space?.scanned && !space.tooClose) {
    for (const i of [0,1,-1,2,-2,3,-3,4,-4,5]) place(i*Math.PI/5,1.18);
    if (gates.length<3) {
      gates.length=0;
      for(const i of [0,1,-1,2,-2,3]) place(i*Math.PI/3,.76);
    }
  }
  // Unknown space: stationary look-and-point play. Never ask for a step
  // or enable surround just because a default bounding box exists.
  if (gates.length<2) {
    gates.length=0;
    for(const a of [0,1.27,-1.27]) place(a,.62,true);
  }
  // The player may have just reached for a hex at the edge of the wall.
  // If every safe approach is out of view, add a stationary front window
  // so the opening trick works without asking them to turn or move.
  if (!gates.some(g=>Math.cos(g.yaw-heading)>.78)) place(0,.62,true);
  gates.sort((a,b)=>Math.cos(b.yaw-heading)-Math.cos(a.yaw-heading));
  return gates;
}

// Adapted from Little Railway's Sunstone threshold (447256f). A shared
// head pose decides for both eyes. A miss requires a fresh front approach.
export function crossing() {
  let armed=false, inside=false;
  return function step(p,ready) {
    if (!ready || !finite(p) || p.z<-.16 || Math.abs(p.x)>.195 || Math.abs(p.y)>.39) {
      armed=inside=false;
    } else if (inside) {
      if (p.z>.048) inside=false;
    } else if (p.z>.06) armed=true;
    else if (armed && p.z<-.012) {
      inside=Math.abs(p.x)<.15 && Math.abs(p.y)<.33 && p.z>-.105;
      armed=false;
    }
    return inside;
  };
}

export function choose(gates,eye,forward,current) {
  if (!finite(eye) || !finite(forward)) return -1;
  let best=-1, score=-Infinity;
  gates.forEach((g,i)=>{
    const x=eye.x-g.x, z=eye.z-g.z, y=eye.y-g.y;
    const d=Math.hypot(x,y,z), front=x*Math.sin(g.yaw)+z*Math.cos(g.yaw);
    // In fallback mode remove the view before a face can fill the
    // aperture. Hysteresis prevents flutter at the viewing distance.
    if (g.windowOnly && front<(i===current ? .38 : .44)) return;
    if (i===current && !g.windowOnly && front>=-.012 && front<.19 &&
        Math.abs(x*Math.cos(g.yaw)-z*Math.sin(g.yaw))<.2 && Math.abs(y)<.4) {
      best=i;score=Infinity;return;
    }
    if (front<0 || d>2.6 || front<d*.25) return;
    const facing=-(x*forward.x+y*forward.y+z*forward.z)/Math.max(d,.001);
    if (facing<.58 && d>.39) return;
    const s=facing-.45*d+(i===current ? .045 : 0)+(d<.39?2:0);
    if (s>score) {score=s;best=i;}
  });
  return best;
}

export function headingOf(forward) {
  return finite(forward) && Math.hypot(forward.x,forward.z)>.18
    ? Math.atan2(-forward.x,-forward.z) : 0;
}

export function round(n,previous,random=Math.random) {
  const count=THEMES.length;
  // Palm Cay is the first, wordless demonstration. After that, shuffle
  // the hiding place. Don't repeat a spot on consecutive rounds.
  const target=previous ? (previous.target+1+Math.floor(random()*(n-1)))%n : 0;
  // A smaller room still sees the whole set over successive rounds.
  const start=previous ? (previous.start+n)%count : 0;
  return {target,start,themes:Array.from({length:n},(_,i)=>(start+i)%count),
    side:random()<.5?-1:1, revealed:false, seen:new Set()};
}

// PlayWall supplies tracking-gated palm, fingertip and aim in stage space.
// A moving toy needs contact at its current pose, not a fixed SDK button.
export function tag(point,eye,hands,tips,windowOnly) {
  const near=(x,y,z)=>Math.hypot(x-point.x,y-point.y,z-point.z)<.124;
  if (!windowOnly) {
    for (const h of hands) {
      const p=h.shape?.palm||h;
      if (near(p.x,p.y,p.z)) return h;
    }
    for (const t of tips) if (near(t.x,t.y,t.d)) return t;
  }
  for (const h of hands) {
    if (h.start && finite(h.dir)) {
      const x=point.x-h.x,y=point.y-h.y,z=point.z-h.z;
      const d=x*h.dir.x+y*h.dir.y+z*h.dir.z;
      if (d>0 && Math.hypot(x-d*h.dir.x,y-d*h.dir.y,z-d*h.dir.z)<.16+.08*d) return h;
    }
    // Reach assist for seated players. A short, directed hand extension
    // toward an exposed toy counts from the viewer's side of the opening.
    const p=h.shape?.palm||h;
    const vx=point.x-eye.x,vy=point.y-eye.y,vz=point.z-eye.z;
    const x=p.x-eye.x,y=p.y-eye.y,z=p.z-eye.z;
    const u=(x*vx+y*vy+z*vz)/Math.max(.001,vx*vx+vy*vy+vz*vz);
    if (u>0 && u<1 && Math.hypot(x,y,z)>.28 &&
        Math.hypot(x-u*vx,y-u*vy,z-u*vz)<.105) return h;
  }
  return null;
}

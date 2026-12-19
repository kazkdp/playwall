import { Vector3 } from '@iwsdk/core';

// Fractions of the usable width and depth, with height in metres from
// eye level. The low outbound lane and high return share one shoulder.
const bank=[
  [0,-.34,0], [1,-.29,.41], [.86,-.03,1], [.24,.30,.78], [0,.22,0],
];
// A shallow room gets a standing loop alongside the window.
const shallow=[
  [0,-.30,0], [.72,-.36,.44], [1,-.02,1], [.72,.32,.57], [0,.26,0],
];
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const margin=.265;

function clear(a,b,boxes){
  if(!boxes)return true;
  // Reject the entire lane if a rim or the connection to the next
  // opening would overlap a furnished part of the scan.
  for(let i=0;i<boxes.length;i++){
    const {min,max}=boxes[i];
    if(Math.max(a.x,b.x)<min.x-margin || Math.min(a.x,b.x)>max.x+margin ||
       Math.max(a.y,b.y)<min.y-margin || Math.min(a.y,b.y)>max.y+margin ||
       Math.max(a.z,b.z)<min.z-margin || Math.min(a.z,b.z)>max.z+margin)continue;
    return false;
  }
  return true;
}

function lane(sign){
  const points=bank.map(()=>new Vector3());
  const lip=new Vector3();
  function fit(eye,area,w,h,glass,depth,lift){
    const inner=Math.max(.84,sign*eye.x+.94);
    const limit=area?(sign>0?area.x1:-area.x0):Infinity;
    const outer=Math.min(area?.scanned?1.85:1.60,limit-margin);
    const floor=(area?.floorY??-1.4)+margin+.36;
    const ceiling=(area?.ceilY??1.2)-margin-.32;
    const start=Math.max(glass+margin,(area?.z0??0)+margin);
    if(outer<inner || floor>ceiling || depth<start)return false;
    const curve=depth<start+.48?shallow:bank;
    const base=clamp(eye.y+lift,floor,ceiling);
    for(let i=0;i<bank.length;i++){
      const point=curve[i], p=points[i];
      p.set(sign*(inner+(outer-inner)*point[0]),base+point[1],start+(depth-start)*point[2]);
      if(i && p.distanceTo(points[i-1])<.37)return false;
      if(i && !clear(p,points[i-1],area?.obstacles))return false;
      if(i===0 || i===bank.length-1){
        lip.set(sign*w*.64,clamp(p.y,-h*.55,h*.55),glass);
        if(!clear(p,lip,area?.obstacles))return false;
      }
    }
    return true;
  }
  function plan(eye,area,w,h,glass){
    // Without a real scan use a compact lateral arc. Only a known
    // room can invite a turn beyond the player's shoulders.
    const far=Math.min((area?.z1??3.5)-margin,area?.scanned?Math.min(2.15,eye.z+.86):Math.min(.94,eye.z));
    for(let depth=far;depth>=glass+margin;depth-=.24){
      if(fit(eye,area,w,h,glass,depth,0) || fit(eye,area,w,h,glass,depth,.36))return true;
    }
    return false;
  }
  return {points,plan,valid:false};
}

export function roomWings(w,h,glass){
  const left=lane(-1),right=lane(1),anchor=new Vector3();
  function fit(eye,area){
    anchor.copy(eye);
    left.valid=left.plan(eye,area,w,h,glass);
    right.valid=right.plan(eye,area,w,h,glass);
  }
  function point(row){
    if(row.wing===undefined)return null;
    const first=row.side>0?right:left, other=row.side>0?left:right;
    const use=first.valid?first:other;
    return use.valid?use.points[row.wing]:null;
  }
  return {fit,point,anchor};
}

// Smoothly extend the outer reach without affecting the central push.
// Invert the same quadratic for targeting, reacquisition and room stops.
export function spread(v,gain,inverse){
  if(v<=0 || !gain)return v;
  if(!inverse)return v+gain*v*v/(v+.09);
  const b=.09-v;
  return (Math.sqrt(b*b+.36*v*(1+gain))-b)/(2*(1+gain));
}
export function sideways(x,z,inverse){
  const t=clamp((z-.025)/.34,0,1);
  return Math.sign(x)*(.18+spread(Math.abs(x)-.18,2.45*t*t*(3-2*t),inverse));
}

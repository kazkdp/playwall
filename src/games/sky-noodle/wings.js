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
// High outbound return, a climbing sweep and a descending hook. The
// shoulder always separates the two lanes, including on the return.
const figures=[bank,
  [[0,.25,0],[.84,.32,.48],[1,.08,1],[.42,-.32,.73],[0,-.28,0]],
  [[0,-.34,0],[.78,-.35,.53],[1,-.12,1],[.66,.28,.80],[0,.30,0]],
  [[0,.34,0],[.78,.35,.53],[1,.12,1],[.66,-.28,.80],[0,-.30,0]],
];
// Keep the full opening on short turns. Climb through a pair when
// there is no depth for a third ring at the outside of the bend.
const triple=[[0,-.30,0],[1,0,1],[0,.30,0]];
const pair=[[0,-.24,0],[1,.24,1]];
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

function lane(sign,figure=0,low=false){
  const points=bank.map(()=>new Vector3());
  const lip=new Vector3();
  let count=0;
  function fit(eye,area,w,h,glass,start,depth,inner,outer,lift,curve){
    const size=curve.length;
    const flip=size<5 && figure%2?-1:1;
    const floor=(area?.floorY??-1.4)+margin+(size===5?.36:-curve[0][1]);
    const ceiling=(area?.ceilY??1.2)-margin-(size===5?.32:-curve[0][1]);
    if(floor>ceiling)return false;
    const base=clamp(eye.y+lift,floor,ceiling);
    // Use the lower part of a known room on the outside shoulder.
    // A lifted retry takes the ordinary arc over furniture instead.
    const dip=low && area?.scanned && !lift && size===5 && Number.isFinite(area.floorY);
    // A close stance leaves less hand travel before the rest pose.
    const drop=clamp(.44+3*(eye.z-.60),.44,.99);
    const bottom=dip?Math.max(area.floorY+.40,eye.y-drop):base;
    for(let i=0;i<size;i++){
      const point=curve[i], p=points[i];
      p.set(sign*(inner+(outer-inner)*point[0]),base+flip*point[1],start+(depth-start)*point[2]);
      if(dip && bottom<base-.40){
        const j=figure%2?size-1-i:i;
        if(j===0)p.y=base+.57*(bottom-base);
        if(j===1)p.y=bottom;
        if(j===2)p.y=base+.25*(bottom-base);
      }
      if(i && p.distanceTo(points[i-1])<.37)return false;
      if(i && !clear(p,points[i-1],area?.obstacles))return false;
      if(i===0 || i===size-1){
        lip.set(sign*w*.64,clamp(p.y,-h*.55,h*.55),glass);
        if(!clear(p,lip,area?.obstacles))return false;
      }
    }
    return true;
  }
  function plan(eye,area,w,h,glass,size=5,span=.94){
    // Without a real scan use a compact lateral arc. Only a known
    // room can invite a turn beyond the player's shoulders.
    const far=Math.min((area?.z1??3.5)-margin,area?.scanned?Math.min(2.15,eye.z+.86):Math.min(.94,eye.z));
    const start=Math.max(glass,area?.z0??0)+margin;
    const inner=Math.max(span-.10,sign*eye.x+span);
    const limit=area?(sign>0?area.x1:-area.x0):Infinity;
    const edge=Math.min(area?.scanned?1.85:1.60,limit-margin);
    count=0;
    if(edge<inner || far<start)return false;
    // A cabinet at the outside of a bank can leave a clear lane
    // closer to the shoulder. Try narrower turns before giving up.
    for(let outer=edge;outer>=inner;outer=Math.max(inner,outer-.24)){
      for(let depth=far;depth>=start;depth=Math.max(start,depth-.24)){
        const curve=size===2?pair:size===3?triple:depth<start+.48?shallow:figures[figure];
        if(fit(eye,area,w,h,glass,start,depth,inner,outer,0,curve) ||
           fit(eye,area,w,h,glass,start,depth,inner,outer,.36,curve) ||
           (size<5 && fit(eye,area,w,h,glass,start,depth,inner,outer,-.36,curve))){
          count=size;
          return true;
        }
        if(depth===start)break;
      }
      if(outer===inner || size===5 || !area?.obstacles?.length)break;
    }
    return false;
  }
  function safe(eye,area,w,h,glass){
    if(!area)return false;
    for(let i=0;i<count;i++){
      const p=points[i];
      if(sign*(p.x-eye.x)<.64-1e-7 || p.x<area.x0+margin || p.x>area.x1-margin ||
        p.y<area.floorY+margin || p.y>area.ceilY-margin ||
        p.z>area.z1-margin || p.z<(area.z0??0)+margin ||
        (!area.scanned && p.z>eye.z))return false;
      if(i && !clear(points[i-1],p,area.obstacles))return false;
      if(i===0 || i===count-1){
        lip.set(sign*w*.64,clamp(p.y,-h*.55,h*.55),glass);
        if(!clear(p,lip,area.obstacles))return false;
      }
    }
    return true;
  }
  return {points,plan,safe,sign,valid:false,get count(){return count;}};
}

// Fit each complete manoeuvre before launch. Keep a valid route fixed
// across leans and scan refreshes. If a scan closes a lane, refit that
// shoulder and let the caller exclude this attempt from records.
export function plannedWings(w,h,glass,route){
  // Each leg owns its points even when two worlds share a figure.
  const choices=route.legs.map(({side,figure,sky})=>[lane(side,figure,sky<2),lane(-side,figure,sky<2)]);
  const fits=[[5,.94],[5,.72],[3,.64],[2,.64]];
  const anchor=new Vector3(), plans=[],sides=[];
  let locked=false, revision=0;
  function bestFit(leg,eye,area,previous){
    // Prefer a longer clear turn on either side. When a scan changes
    // mid-race keep the approach and only shorten the affected lane.
    const limit=previous?.count??5;
    for(const [size,span] of fits){
      if(size>limit)continue;
      for(const choice of choices[leg]){
        if(previous && previous!==choice)continue;
        if(choice.plan(eye,area,w,h,glass,size,span))return choice;
      }
    }
    return null;
  }
  function fit(eye,area){
    anchor.copy(eye);
    for(let i=0;i<(locked||4);i++){
      if(locked){
        if(plans[i] && !plans[i].safe(eye,area,w,h,glass)){
          plans[i]=bestFit(i,eye,area,plans[i]);
          revision++;
        }
        continue;
      }
      plans[i]=bestFit(i,eye,area);
      sides[i]=plans[i]?.sign;
    }
  }
  return {anchor,fit,lock:value=>{locked=value;revision=0;},
    get locked(){return !!locked;},
    get revision(){return revision;},
    side:leg=>sides[leg],
    count:leg=>plans[leg]?.count??0,
    point(row){
      const plan=plans[row.leg];
      return plan && row.wing<plan.count?plan.points[row.wing]:null;
    }};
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
// Keep ordinary strokes near the pane linear for longer. Concentrate
// the extra reach at the very outside of a committed shoulder turn.
export function roomDepth(z,inverse){
  return .39+spread(z-.39,4.0,inverse);
}
export function sideways(x,z,inverse){
  const t=clamp((z-.025)/.34,0,1);
  return Math.sign(x)*(.30+spread(Math.abs(x)-.30,3.0*t*t*(3-2*t),inverse));
}

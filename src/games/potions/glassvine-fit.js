// One physical plant in PlayWall metres. The wall is z=0, the room is +z.
// Solve the low geometry once, before creating any per-colour routes.
import { CatmullRomCurve3, Vector3 } from 'three';
import { computeRackLayout } from './layout.js';
import { soilPoint } from './wetlands/meadow.js';

const {min,max,sin,cos,PI}=Math;

export function windowFit(w,h) {
  const trim=min(.05,max(.018,.028*w),.058*h);
  const span=.5*w-.5*trim;
  const rise=min(.12*h,.11*w);
  return {trim,span,rise,top:.5*h-.5*trim};
}

export function shootBase(w,h,side) {
  return new Vector3(side*.425*w,h*(side<0?.349:.323),.041);
}

// Test the segment from an eye to the low jet against a parked glass.
// Use the whole cylinder, including the neck, to leave a little headroom.
function hidden(slots,x,y,z,targetY,targetZ) {
  const dy=targetY-y,dz=targetZ-z;
  for(const b of slots) {
    const a=(b.y-.114*b.scale-y)/dy,bottom=(b.y+.136*b.scale-y)/dy;
    const lo=max(0,min(a,bottom)),hi=min(1,max(a,bottom));
    if(lo>hi) continue;
    const t=max(lo,min(hi,((x-b.x)*x+(b.z-z)*dz)/(x*x+dz*dz)));
    if(Math.hypot(x*(1-t)-b.x,z+t*dz-b.z)<.035*b.scale) return true;
  }
  return false;
}

function reach(w,h,space,eye,scale,y) {
  // Leave room for the cradle and for the player to lean over the Heart.
  const cap=space?.scanned && Number.isFinite(space.z1) ? max(.05,space.z1-.146*scale-.028) : .42;
  const low=h>=.9 && Number.isFinite(space?.floorY) && Math.abs(space.floorY+h*.5)<.14;
  const fallback=min(cap,.055+.025*scale);
  if(!low || !(eye?.z>.68 && eye.z<4 && eye.y>y+.28)) return fallback;
  const layouts=Array.from({length:6},(_,i)=>computeRackLayout(i+3,w,h,eye.y).slots);
  let best=Infinity,depth=fallback;
  for(let cm=18;cm<=42;cm+=3) {
    const d=cm/100;
    if(d>cap || d>eye.z-.48) continue;
    let score=Math.abs(cm-30)*.01;
    for(const slots of layouts) for(const lean of [0,-.20,.20]) {
      for(let j=0;j<=8;j++) {
        const height=y+.01*j;
        if(hidden(slots,lean-.032,eye.y,eye.z,height,d) || hidden(slots,lean+.032,eye.y,eye.z,height,d)) {
          score+=lean===0 ? 100 : 1;
          break;
        }
      }
    }
    if(score<best) { best=score; depth=d; }
  }
  return depth;
}

export function glassvineFit(w,h,space,eye) {
  const scale=min(.61*w,.91*h,.94);
  const y=-h*.5+.064*scale;
  const heart=new Vector3(0,y,reach(w,h,space,eye,scale,y));
  const heel=heart.clone().addScaledVector(new Vector3(0,-.047,.049),scale);
  const soil=soilPoint(w,h);
  const side=min(.365*w,.49);
  const floor=-h*.5;
  const stalk=new CatmullRomCurve3([
    heel,
    heart.clone().addScaledVector(new Vector3(-.135,-.026,.029),scale),
    new Vector3(-side*.74,floor+.036*scale,heart.z+.006*scale),
    new Vector3(-side,floor+.034*scale,heart.z*.57),
    new Vector3(-side*.97,floor+.042*scale,.002),
    new Vector3(soil.x-.048*scale,soil.y+.025*scale,soil.z*.65),
    soil,
  ]);
  return {heart,heel,scale,soil,stalk};
}

// A second branch follows the inside bank to the east. Both branches
// share the very same soil joint and end at the existing canopy seats.
export function runner(w,h,side,plant) {
  const {span,trim}=windowFit(w,h);
  const {soil,scale}=plant;
  const base=shootBase(w,h,side);
  const p=[soil];
  if(side>0) {
    for(let i=1;i<=8;i++) {
      const t=i/8;
      p.push(new Vector3(soil.x+(.35*w-soil.x)*t,
        soil.y+scale*(.028+.022*sin(7*t)**2),soil.z*(1-.42*t+.13*sin(8*t))));
    }
  }
  const start=p.at(-1);
  p.push(new Vector3(side*.39*w,start.y+.074*h,soil.z*.34));
  const low=start.y+.134*h;
  for(let i=0;i<13;i++) {
    const u=i/13,phase=side*.86+u*PI*(side<0?3.54:3.1);
    const x=span-trim*(.76+1.19*cos(phase))-.04*scale*(1-u)**8;
    p.push(new Vector3(side*x,low+(base.y-low)*u,.021+.006*sin(phase)));
  }
  p.push(base);
  return new CatmullRomCurve3(p);
}

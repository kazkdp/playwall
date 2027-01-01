import {clamp, ramp, smooth} from './chart.js';

// Calibration is frozen for a run. Bop stays on the floor near the window.
// In short rooms use the upper end of the height range and move off centre.
export function placement(base,space){
  const z=Math.max(.24,Math.min(base.z*.24,base.z-1.45,space.z1-.25));
  const x=base.x*.64+(base.z<1.05?(base.x>0?-.32:.32):0);
  const scale=.98+.10*clamp((1.5-base.z)/.72);
  return {x:Math.max(space.x0+.25,Math.min(space.x1-.25,x)),y:space.floorY,z,scale};
}

export function tracker(){
  return {valid:false,linked:false,x:0,y:0,z:0,px:0,py:0,pz:0,lift:0,
    speed:0,wave:0,direction:0,extreme:0,age:0,buzz:null};
}
export function sample(h,p,dt,glass,baseY){
  h.wave=0;
  if(!p||!Number.isFinite(p.x+p.y+p.z)){
    h.valid=h.linked=false;h.speed=h.lift=h.direction=0;return;
  }
  const z=p.z-glass;
  const distance=Math.hypot(p.x-h.x,p.y-h.y,z-h.z);
  h.linked=h.valid&&dt>0&&dt<.28&&distance<.68;
  h.px=h.linked?h.x:p.x;h.py=h.linked?h.y:p.y;h.pz=h.linked?h.z:z;
  h.x=p.x;h.y=p.y;h.z=z;h.valid=true;
  h.speed=h.linked?distance/dt:0;
  const lift=clamp((p.y-baseY+.42)/.43);
  h.lift+=(lift-h.lift)*(h.linked?1-Math.exp(-dt*10):1);
  h.age+=dt;
  if(!h.linked||h.age>1.25||lift<.26){
    h.extreme=p.x;h.direction=0;h.age=0;
  }else if(!h.direction&&Math.abs(p.x-h.extreme)>.065){
    h.direction=Math.sign(p.x-h.extreme);h.extreme=p.x;
  }else if(h.direction){
    const dx=(p.x-h.extreme)*h.direction;
    if(dx>0)h.extreme=p.x;
    if(dx<-.062){h.wave=1;h.direction=0;h.extreme=p.x;h.age=0;}
  }
}

// Closest approach in relative space catches a fast palm AND a moving bubble.
export function contact(h,p,r,prev=p){
  if(!h.valid)return false;
  const x=h.x-p.x,y=h.y-p.y,z=h.z-p.z;
  if(!h.linked)return x*x+y*y+z*z<=r*r;
  const u=h.px-prev.x-x,v=h.py-prev.y-y,w=h.pz-prev.z-z;
  const t=clamp(-(x*u+y*v+z*w)/(u*u+v*v+w*w||1));
  return (x+t*u)**2+(y+t*v)**2+(z+t*w)**2<=r*r;
}
export function leaned(state,offset,side,dt){
  const shift=-side*offset;
  state.held=shift>.052?state.held+Math.min(.09,dt):0;
  return shift>.135||state.held>.23;
}

export function bubbleAt(p,e,b,base,eye){
  const travel=e.arrival-e.start,u=clamp((b-e.start)/travel),drift=Math.max(0,b-e.arrival);
  const side=e.side||-1;
  const reach=Math.min(.39,Math.max(.21,base.z*.53));
  const lane=e.side*.235;
  p.x=base.x*u+lane*(1+.33*(1-u))+.056*Math.sin(6.283*u)+side*.20*drift;
  p.y=(base.y-.24+e.height)*u+.04*Math.sin(3.142*u)+drift*.125;
  p.z=-1.18+(base.z-reach+1.18)*u+drift*.36;
  // A miss passes to the outside of the temple, even for a high bubble.
  const room=.21+e.radius;
  const dz=p.z-eye.z;
  const min=room-(dz*dz+(p.y-eye.y)**2)/(2*room);
  if((p.x-eye.x)*side<min)p.x=eye.x+side*min;
  return p;
}

// Max hypot(x, |y|+.007, |z|+.023) over every clown and tang vertex
// is .11504 m. Include all shader motion in every bank and orientation.
export const HEAD_GAP=.40;
export const fishRadius=length=>.116*length/.206;
export function fishLength(width,height,space,base,side){
  const room=(side>0?space.x1-base.x:base.x-space.x0);
  return Math.max(.80,Math.min(1.55,width*.99,height*1.62,room*.74,base.z*.67+.32));
}
export function fishAt(p,e,b,base,eye,length,width,height){
  const s=e.side,t=b-e.arrival,u=clamp((b-e.start)/(e.arrival-e.start));
  const gap=HEAD_GAP+fishRadius(length);
  // Match the slope at the glass. A short room needs an earlier slowdown
  // so the safety diversion does not look like a sideways kick at the pane.
  const approach=.56+(base.z/3-.56)*ramp(t,-5.5,-3);
  const departure=base.z/3+Math.max(0,.39-base.z/3)*ramp(t,0,2.2);
  // Through glass at t=-3, through the neutral plane on the arrival beat.
  const depth=t<-3?(t+3)*approach:t<0?base.z*(1+t/3):t*departure+base.z;
  const entry=width*.117;
  const out=ramp(depth,-.48,base.z+.08);
  const arc=smooth(u)*.12*Math.sin(u*Math.PI*2);
  const lane=base.x*out+s*(entry+(gap+.08-entry)*out+arc+.17*smooth(t/3));
  p.y=Math.min(.09,height*.095)+Math.sin(u*6.283)*height*.065+
    (base.y-.19)*out+.065*Math.sin(t*1.35);
  p.z=depth;
  // Smooth upper bound on the horizontal radius of the exclusion sphere.
  // Ease in before it reaches the head. Only divert toward the committed side.
  const dz=depth-eye.z;
  const residual=gap*gap-dz*dz-(p.y-eye.y)**2;
  const limit=Math.sqrt(.5*(residual+Math.hypot(residual,.065)));
  const divert=(limit+s*(eye.x-lane))*ramp(residual,-.50,0);
  p.x=lane+s*Math.max(0,divert);
  return p;
}

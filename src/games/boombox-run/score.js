import {clamp, ramp, smooth} from './chart.js';

// Calibration is frozen for a run. Bop stays on the floor near the window.
// In short rooms use the upper end of the height range and move off centre.
export function placement(base,space){
  const z=Math.max(.14,Math.min(base.z*.20,base.z-1.2,space.z1-.32));
  const x=base.x*.64+((base.x>0?-1:1)*(.46-.34*ramp(base.z,.86,1.65)));
  const scale=2*(.98+.10*clamp((1.5-base.z)/.72));
  return {x:Math.max(space.x0+.39,Math.min(space.x1-.39,x)),y:space.floorY,z,scale};
}

export function tracker(){
  return {valid:false,linked:false,x:0,y:0,z:0,px:0,py:0,pz:0,lift:0,
    offered:0,across:0,forward:0,curl:0,confidence:0,speed:0,wave:0,direction:0,extreme:0,age:0,buzz:null};
}
export function sample(h,p,dt,glass,baseY,tip=false){
  h.wave=0;
  if(!p||!Number.isFinite(p.x+p.y+(tip?p.d:p.z))){
    h.valid=h.linked=false;h.speed=h.lift=h.direction=0;return;
  }
  const z=(tip?p.d:p.z)-glass;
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

// Mirror independently in player space. Only the pose is damped. Contact
// and gesture recognition keep using the actual, unsmoothed palm samples.
export function mirrorHand(h,base,curl,dt){
  const blend=1-Math.exp(-dt*18);
  h.confidence+=((h.valid?1:0)-h.confidence)*blend;
  if(!h.valid)return;
  const across=Math.max(-.59,Math.min(.59,h.x-base.x));
  const forward=clamp((base.z-h.z-.04)/.45);
  h.across+=(across-h.across)*blend;
  h.forward+=(forward-h.forward)*blend;
  h.curl+=(clamp(curl??0)-h.curl)*blend;
}

// An air high five needs no touch against a distant wall. A raised palm
// may move forward, rise into the offer, or rest briefly in the strike zone.
export function highFive(h,target,eye,dt){
  if(!h.linked){h.offered=0;return false;}
  const raised=h.y>eye.y-.29&&h.z<eye.z-.135&&Math.abs(h.x-eye.x)<.64;
  h.offered=raised&&h.y>eye.y-.13?h.offered+dt:0;
  return !!h.wave||contact(h,target,.175)||
    (raised&&(h.pz-h.z>dt*.055||h.y-h.py>dt*.12||h.offered>.34));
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
  const lane=e.side*.235,handY=base.y-.24+e.height;
  // Enter low and buoyant. Slow down through palm range and float upwards
  // beyond it, with continuous depth velocity on the arrival beat.
  const startY=Math.min(-.09,handY-.13);
  p.x=base.x*smooth(u)+lane*(1+.33*(1-u))+.044*Math.sin(6.283*u)*(1-u)
      +side*(.18*drift+.06*Math.sin(drift*1.4));
  p.y=startY+(handY-startY)*u+drift*(.075+.032*drift);
  const distance=base.z-reach+1.18;
  p.z=-1.18+distance*u+(distance-.27*travel)*u*u*(1-u)+drift*.27;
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
  return .70*Math.max(.80,Math.min(1.55,width*.99,height*1.62,room*.74,base.z*.67+.32));
}
export function fishAt(p,e,b,base,eye,length,width,height,avoiding=0){
  const s=e.side,t=b-e.arrival,u=clamp((b-e.start)/(e.arrival-e.start));
  // Match the slope at the glass. A short room needs an earlier slowdown
  // so the safety diversion does not look like a sideways kick at the pane.
  const approach=.56+(base.z/3-.56)*ramp(t,-5.5,-3);
  const departure=base.z/3+Math.max(0,.39-base.z/3)*ramp(t,0,2.2);
  // Through glass at t=-3, through the neutral plane on the arrival beat.
  const depth=t<-3?(t+3)*approach:t<0?base.z*(1+t/3):t*departure+base.z;
  const entry=width*.117;
  const out=ramp(depth,-.32,base.z);
  const arc=smooth(u)*.10*Math.sin(u*Math.PI*2);
  // Aim through the original shoulder lane. A lean opens that lane, while
  // staying put forces the fish to bank outwards. Never change sides.
  const shoulder=.28+.30*length;
  const lane=base.x*out+s*(entry+(shoulder-entry)*out+arc+.22*smooth(t/3)
    +avoiding*.14*ramp(t,-3,-.45)*(1-ramp(t,.6,2.5)));
  p.y=(.065+.055*Math.sin(6.283*u))*(1-out)
      +(base.y-.305-.165*length)*out+.035*Math.sin(t*1.35);
  p.z=depth;

  // The deformed mesh fits inside a capsule running along local X. Bound
  // the rotated centre line on each axis before inflating by the head gap.
  // YZX rotation makes its y component sin(bank) and x component
  // cos(yaw)*cos(bank). Use the full half-length for z.
  const half=fishSpine(length),gap=HEAD_GAP+fishGirth(length);
  const dx=half*Math.sin(Math.min(Math.PI/2,fishTurn(t)+.07));
  const dy=Math.max(0,Math.abs(p.y-eye.y)-half*.18);
  const dz=Math.max(0,Math.abs(depth-eye.z)-half);
  const residual=gap*gap-dz*dz-dy*dy;
  const limit=dx+Math.sqrt(.5*(residual+Math.hypot(residual,.06)));
  const divert=(limit+s*(eye.x-lane))*ramp(residual,-.38,0);
  p.x=lane+s*Math.max(0,divert);
  return p;
}

export const fishTurn=t=>.04+.97*(1-ramp(t,-6.5,-3.1))+.22*holdTurn(t);
const holdTurn=t=>ramp(t,-4,-3)*(1-ramp(t,-3,-1.4));
export const fishSpine=length=>.055*length/.206;
export const fishGirth=length=>.070*length/.206;

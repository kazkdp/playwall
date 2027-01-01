import {clamp, ramp, smooth} from './chart.js';

// Place the soles on the ray from the neutral eye to the usable glass centre.
// Preserve the original room-dependent sizing curve, scaled up exactly 25%.
export function placement(base,space){
  const z=Math.max(.075,Math.min(base.z*.22,base.z-1.36,space.z1-.32));
  const centre=Math.max(space.x0+.22,Math.min(space.x1-.22,0));
  const x=centre+(base.x-centre)*clamp(z/base.z);
  return {x,y:space.floorY,z,scale:1.25*(.99+.075*ramp(base.z,1.25,2.5))};
}

// Capture once per invitation. Even when standing far away, the palm stays
// within bent-elbow reach. The elbow can telescope all the way back to Bop.
export function offerPalm(out,base,space,hand,side){
  const size=ramp(base.y-space.floorY,.84,1.58);
  const drop=.17+.065*size;
  const tracked=hand?.valid&&hand.y>base.y-.42;
  const reach=.295+.063*size;
  out.x=Math.max(space.x0+.09,Math.min(space.x1-.09,base.x+side*(.092+.026*size)));
  out.y=base.y-drop+(tracked?.028*Math.tanh((hand.y-base.y+drop)*7):0);
  out.z=base.z-Math.min(Math.max(.16,base.z-.15),reach+
    (tracked?.024*Math.tanh((base.z-hand.z-reach)*7):0));
  return out;
}

// Estimate reach from eye-to-floor distance rather than assuming adult arms.
// Cap the spread on each side independently when close to a scanned boundary.
export function reachProfile(base,space){
  const size=.78+.22*ramp(base.y-space.floorY,.90,1.5);
  const scale=Math.min(size,.80+.20*ramp(base.z,.55,1.15));
  return {size,depth:Math.min(size,Math.max(.46,(base.z-.15)/.405)),
    left:Math.min(scale,Math.max(.35,(base.x-space.x0-.06)/.37)),
    right:Math.min(scale,Math.max(.35,(space.x1-base.x-.06)/.37))};
}

export function tracker(){
  return {intent:0,grace:0,travel:0,valid:false,linked:false,x:0,y:0,z:0,px:0,py:0,pz:0,lift:0,
    spent:false,hitX:0,hitY:0,hitZ:0,latched:false,release:{x:0,y:0,z:0},across:0,forward:0,curl:0,confidence:0,speed:0,wave:0,direction:0,extreme:0,age:0,buzz:null};
}
export function sample(h,p,dt,glass,baseY,tip=false){
  h.wave=0;
  if(!p||!Number.isFinite(p.x+p.y+(tip?p.d:p.z))){
    h.valid=h.linked=false;h.speed=h.lift=h.direction=h.intent=h.grace=h.travel=0;return;
  }
  const z=(tip?p.d:p.z)-glass;
  const distance=Math.hypot(p.x-h.x,p.y-h.y,z-h.z);
  h.linked=h.valid&&dt>0&&dt<.28&&distance<.68;
  h.px=h.linked?h.x:p.x;h.py=h.linked?h.y:p.y;h.pz=h.linked?h.z:z;
  h.x=p.x;h.y=p.y;h.z=z;h.valid=true;
  h.speed=h.linked?distance/dt:0;
  // Displacement from last contact. A little more lateral travel than vertical
  // keeps a repeated 3cm horizontal wiggle from chaining an entire phrase.
  if(h.spent&&h.linked&&(.68*(h.x-h.hitX))**2+(1.3*(h.y-h.hitY))**2+(1.3*(h.z-h.hitZ))**2>.0415**2)h.spent=false;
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

// Closest point of the tracked palm sweep to the offered palm plane.
// A normal and wrist improve alignment but are never a pose requirement.
// A wave is handled separately. A grip is a proxy only for controllers.
export function highFive(h,target,point){
  if(!h.linked||h.missingPalm)return false;
  const normal=h.normal, wrist=h.wrist;
  const aligned=normal&&normal.z<-.45&&wrist&&Math.abs(wrist.y-h.y)<.14;
  const rx=aligned?.087:.078,rz=aligned?.046:.039;
  const dx=(h.x-h.px)/rx,dy=(h.y-h.py)/rx,dz=(h.z-h.pz)/rz;
  const x=(target.x-h.px)/rx,y=(target.y-h.py)/rx,z=(target.z-h.pz)/rz;
  const u=clamp((x*dx+y*dy+z*dz)/(dx*dx+dy*dy+dz*dz||1));
  if((x-dx*u)**2+(y-dy*u)**2+(z-dz*u)**2>1)return false;
  if(point){
    point.x=h.px+rx*dx*u;point.y=h.py+rx*dy*u;point.z=h.pz+rz*dz*u;
  }
  return true;
}
export function separation(h,target){
  return Math.hypot(h.x-target.x,h.y-target.y,h.z-target.z);
}
export function salute(h,target,point,enabled){
  if(!h.valid)return false;
  // Measure release from contact, even while Bop retracts or swaps wrists.
  const r=h.release;
  if(h.latched&&h.linked&&separation(h,r)>.147&&Math.hypot(h.px-r.x,h.py-r.y,h.pz-r.z)>.12)h.latched=false;
  if(!enabled||h.latched||!highFive(h,target,point))return false;
  h.latched=true;
  r.x=point?.x??target.x;r.y=point?.y??target.y;r.z=point?.z??target.z;
  return true;
}

// Measure the player's own advance against the pad that was actually shown.
// Moving the pad through a stationary hand cannot accumulate reach credit.
export function approach(h,pad,dt){
  if(!h.linked){
    h.intent=h.travel=h.grace=h.direction=0;
    return;
  }
  const distance=separation(h,pad);
  const closing=Math.hypot(h.px-pad.x,h.py-pad.y,h.pz-pad.z)-distance;
  h.grace=Math.max(0,h.grace-dt);
  h.intent=Math.max(0,h.intent-dt);
  h.travel=Math.max(0,h.travel*Math.exp(-dt*3)+closing);
  if(distance<.225||distance<.38&&h.travel>.035)h.grace=.34;
  if(h.travel>.011&&distance<.26)h.intent=.23;
  if(h.grace>0)h.wave=h.direction=0;
}
export function greet(hands,shown,target,point,dt,canTap,canWave){
  let hit=null,wave=false,approaching=false;
  for(const h of hands){
    approach(h,target,dt);
    approaching||=h.grace>0&&h.travel>.008;
    wave||=!!h.wave;
    // Catch a quick through-sweep even if both endpoints miss the pad.
    const travel=Math.hypot(h.px-h.x,h.py-h.y,h.pz-h.z);
    const tap=(h.intent>0&&travel>.0003)||travel>.02;
    if(!hit&&salute(h,shown,point,canTap&&tap))hit=h;
  }
  return hit||(!approaching&&canWave&&wave?'wave':null);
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

// Latch the hand and its fingertip together. No swept segment across lost
// tracking, or from an old bubble position across a seek.
export function tryPop(h,tip,p,prev,e){
  if(p.z<=.02)return false;
  const palm=h.linked&&!h.spent&&contact(h,p,e.radius+.071,prev);
  const finger=tip?.linked&&!tip.spent&&contact(tip,p,e.radius+.028,prev);
  if(!palm&&!finger)return false;
  remember(h);
  if(tip?.valid)remember(tip);
  return true;
}
function remember(h){
  h.hitX=h.x;h.hitY=h.y;h.hitZ=h.z;h.spent=true;
}

export function bubbleAt(p,e,b,base,eye,fit){
  const travel=e.arrival-e.start,u=clamp((b-e.start)/travel),late=Math.max(0,b-e.arrival);
  // Glide through a broad time window, then accelerate past the shoulder.
  const drift=.21*late+.93*Math.max(0,late-1.2)**1.27;
  const side=e.side||-1;
  const reach=e.reach*(fit?.depth??1);
  const lane=e.lane*((side<0?fit?.left:fit?.right)??1);
  const handY=base.y-e.drop*(fit?.size??1);
  // Approach a single stroke along its arc. The butterfly grows apart while
  // the drumming pair arrive from below the player's palms.
  const spread=e.pattern==='butterfly'?.26+.74*ramp(u,.16,.92):1;
  const startY=Math.min(-.09,handY-.13);
  p.x=base.x*smooth(u)+lane*spread+.036*Math.sin(6.283*u)*(1-u)
      +side*(.18*drift+.06*Math.sin(drift*1.4));
  p.y=startY+(handY-startY)*(1-(1-u)**1.45)+drift*(.075+.032*drift);
  const distance=base.z-reach+1.18;
  p.z=-1.18+distance*u+(distance-.057*travel)*u*u*(1-u)+drift*.27;
  // A miss passes to the outside of the temple, even for a high bubble.
  const room=.21+e.radius;
  const dz=p.z-eye.z;
  const residual=room*room-dz*dz-(p.y-eye.y)**2;
  if(residual>-.05){
    const min=Math.sqrt(.5*(residual+Math.hypot(residual,.014)));
    p.x+=side*Math.max(0,min-(p.x-eye.x)*side)*ramp(residual,-.05,0);
  }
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
  const span=e.arrival-e.cross,rate=base.z/span;
  // Match the slope at the glass. A short room needs an earlier slowdown
  // so the safety diversion does not look like a sideways kick at the pane.
  const approach=.56+(rate-.56)*ramp(b,e.cross-2.5,e.cross);
  const departure=rate+Math.max(0,.39-rate)*ramp(t,0,2.2);
  // Through glass at the crossing beat, through the neutral plane on the arrival beat.
  const depth=b<e.cross?(b-e.cross)*approach:t<0?base.z*(1+t/span):t*departure+base.z;
  const entry=width*.117;
  const out=ramp(depth,-.32,base.z);
  // Present a broad flank in the reef before angling through the opening.
  const arc=.38*(1-ramp(b,e.warn-.7,e.cross))+.07*Math.sin(u*Math.PI*2)*smooth(u);
  // Aim through the original shoulder lane. A lean opens that lane, while
  // staying put forces the fish to bank outwards. Never change sides.
  const shoulder=.28+.30*length;
  const lane=base.x*out+s*(entry+(shoulder-entry)*out+arc+.22*smooth(t/3)
    +avoiding*.14*ramp(b,e.cross,e.arrival-.45)*(1-ramp(t,.6,2.5)));
  p.y=(.065+.055*Math.sin(6.283*u))*(1-out)
      +(base.y-.305-.165*length)*out+.035*Math.sin(t*1.35);
  // Skim over the guide before dipping toward the shoulder. Use the
  // calibrated eye height, never the live lean, to choose the crest.
  const crest=Math.min(height*.22,Math.max(.055,base.y+.185));
  p.y+=crest*ramp(b,e.cross-2.6,e.cross)*(1-ramp(b,e.cross+.42,e.arrival-.18));
  p.z=depth;

  // The deformed mesh fits inside a capsule running along local X. Bound
  // the rotated centre line on each axis before inflating by the head gap.
  // YZX rotation makes its y component sin(bank) and x component
  // cos(yaw)*cos(bank). Use the full half-length for z.
  const half=fishSpine(length),gap=HEAD_GAP+fishGirth(length);
  const dx=half*Math.sin(Math.min(Math.PI/2,fishTurn(t,span)+.07));
  const dy=Math.max(0,Math.abs(p.y-eye.y)-half*.18);
  const dz=Math.max(0,Math.abs(depth-eye.z)-half);
  const residual=gap*gap-dz*dz-dy*dy;
  const limit=dx+Math.sqrt(.5*(residual+Math.hypot(residual,.06)));
  const divert=(limit+s*(eye.x-lane))*ramp(residual,-.38,0);
  p.x=lane+s*Math.max(0,divert);
  return p;
}

export function fishTurn(t,span=3){
  const since=t+span;
  return .04+1.09*(1-ramp(since,-3.5,-.1))+.22*ramp(since,-1,0)*(1-ramp(since,0,1.6));
}
export const fishSpine=length=>.055*length/.206;
export const fishGirth=length=>.070*length/.206;

// Test the deformed fish capsule against Bop's current articulated pose.
// Using a containing box for the segment includes banking and tail yaw.
// A rounded corner on the clearance bound begins the bank before contact.
export function clearGuide(p,e,b,length,parts){
  const side=e.side,half=fishSpine(length);
  const dx=half*Math.sin(Math.min(Math.PI/2,fishTurn(b-e.arrival,e.arrival-e.cross)+.07));
  for(const q of parts){
    const r=fishGirth(length)+q.radius+.023;
    const dz=Math.max(0,Math.abs(p.z-q.z)-half);
    const dy=Math.max(0,Math.abs(p.y-q.y)-.18*half);
    const residual=r*r-dz*dz-dy*dy;
    if(residual<-.095)continue;
    const bound=dx+Math.sqrt(.5*(residual+Math.hypot(residual,.028)));
    p.x+=side*Math.max(0,bound+side*(q.x-p.x))*ramp(residual,-.095,0);
  }
  return p;
}

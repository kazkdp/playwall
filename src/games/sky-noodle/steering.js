import { Vector3 } from '@iwsdk/core';
import { farDepth } from './courses.js';

const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function ease(x){
  x=clamp(x,0,1);
  return x*x*(3-2*x);
}
const alpha=(hz,dt)=>1-1/(1+2*Math.PI*hz*dt);
const finite=p=>p && Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z);

export const speedLimit=1.54;
export const handGrace=.080;
const pinchGrace=.16;
const returnDepth=.16*3.5;
const outerRoom=.67; // Beyond the deepest room gate at any launch distance.

// A single reversible curve, independent of hand speed. Keep the
// first two gates linear, then spread the distant turn over more reach.
const taperStart=.50, taper=.21;
function depth(z) {
  const x=-z-taperStart;
  return x>0 ? -taperStart-x/(1+taper*x) : z;
}
function travel(z) {
  const x=-z-taperStart;
  return x>0 ? -taperStart-x/(1-taper*x) : z;
}

function point(h) {
  return h.hand && finite(h.shape?.palm) ? h.shape.palm : h;
}

function tracked(h,p,eye){
  return finite(p) && h.id && p.z>=-.035 && Math.abs(p.z-eye.z)<=1.05 &&
    Math.abs(p.x-eye.x)<=.95 && Math.abs(p.y-eye.y)<=.94;
}

// The hand that touched the wall can still be retreating when the game
// opens. Watch each palm independently until one moves towards the sky.
// Never treat acquisition, vertical lifting or a pinch as the launch.
function firstPush(){
  const makeArm=()=>({origin:new Vector3(),last:new Vector3(),frame:-1});
  const arms={left:makeArm(),right:makeArm()};
  let frame=0;
  return (hands,eye,dt)=>{
    frame++;
    let pick=null,best=.012;
    for(const h of hands){
      const p=point(h),a=arms[h.id];
      if(!a || !tracked(h,p,eye) || h.active || h.start || p.y<eye.y-.52)continue;
      const start=a.origin;
      if(a.frame!==frame-1 || a.hand!==!!h.hand || a.joint!==(p!==h) ||
         a.last.distanceToSquared(p)>(.02+dt*1.7)**2 || p.z>start.z ||
         Math.hypot(p.x-start.x,p.y-start.y)>.021){
        start.copy(p);
        a.first=frame;
      }
      a.frame=frame;a.hand=!!h.hand;a.joint=p!==h;a.last.copy(p);
      const push=start.z-p.z;
      if(push>best && push>Math.abs(p.y-start.y) && frame-a.first>=2){
        pick=h;best=push;
      }
    }
    if(!pick)return null;
    const arm=arms[pick.id];
    arm.source=pick;
    return arm;
  };
}

// The wall can keep both hands tracked even with one down by the player's
// side. Measure an offer from actual palm travel, independent of handedness,
// array order, finger motion and the instantaneous speed reported by XR.
function handoff(filtered) {
  const resting=new Vector3(), start=new Vector3(), previous=new Vector3();
  let watching=false, elapsed=0, cooldown=0;
  return (owner,other,eye,dt,blocked)=>{
    cooldown=Math.max(0,cooldown-dt);
    if(blocked || cooldown || !owner || !other || !!owner.hand!==!!other.hand ||
       owner.active || owner.start || other.active || other.start) {
      watching=false;
      return false;
    }
    // Test rest on the same filtered coordinates that drive Pip, so
    // sub-centimetre jitter cannot indefinitely delay an offer.
    const a=filtered, b=point(other);
    if(!watching || previous.distanceToSquared(b)>(.082+dt*2.6)**2) {
      watching=true; elapsed=0;
      resting.copy(a); start.copy(b);
    }
    previous.copy(b);
    // A deliberate sweep with the current pilot always has priority.
    if(resting.distanceToSquared(a)>.01**2) {
      resting.copy(a); start.copy(b); elapsed=0;
    }
    elapsed+=dt;
    // Slowly forget old movement so drifts cannot accumulate into a swap.
    start.lerp(b,alpha(.34,dt));
    const raised=b.y>eye.y-.62 && b.y>=start.y-.018;
    const offered=raised && start.distanceToSquared(b)>.031**2;
    // A low pilot may simply be diving. Require the spare hand to
    // move even when it is already higher than the steering hand.
    if(elapsed<.16 || !offered)return false;
    // Give the outgoing hand time to settle. The caller will rebase
    // the new one at the current head position before flight resumes.
    watching=false; cooldown=.42;
    return true;
  };
}

// A straight drop from a hover can start well above the lap. Recognise
// it before the vertical gain turns it into a deep dive. Slow descents,
// banks and strokes already in motion stay under the player's control.
function handRest(last,velocity){
  const start=new Vector3(), raised=new Vector3();
  let idle=0, age=Infinity, dropping=0, resting=false, quiet=0;
  return (p,eye,dt,continuous,enabled,selecting,returned)=>{
    if(!continuous || !enabled || selecting){idle=dropping=0;age=Infinity;}
    if(!enabled){resting=false;quiet=0;return;}
    if(selecting){quiet=0;return resting?'rest':undefined;}
    const below=eye.y-p.y;
    if(below>.61 || (below>.52 && eye.z-p.z<.20) || returned)resting=true;
    if(!resting && continuous){
      idle=velocity.lengthSq()<.04**2?idle+dt:0;
      if(idle>.18){start.copy(last);age=0;}
      age+=dt;
      const drop=start.y-p.y;
      const fall=last.y-p.y;
      // Judge speed over the stroke. Optical tracking can repeat a
      // pose on one frame and cover twice the distance on the next.
      if(drop<.016 || below<=.20 || fall<-.003 || Math.hypot(p.x-start.x,p.z-start.z)>drop*.45)dropping=0;
      else if(age<=.12 && fall>.48*dt)dropping=.045;
      else if(dropping && fall>.002 && drop>.42*age)dropping=.045;
      else dropping=Math.max(0,dropping-dt);
      if(!dropping)return;
      // Keep processing short dips against the old neutral. Only a
      // sustained drop can release the hand and set a new neutral.
      if(drop<.12)return 'dropping';
      resting=true;
    }
    if(!resting)return;
    idle=dropping=0;age=Infinity;
    if(below>.50 || !continuous)quiet=0;
    else {
      if(!quiet || raised.distanceToSquared(p)>.014**2){raised.copy(p);quiet=0;}
      quiet+=dt;
    }
    if(quiet<.12)return 'rest';
    resting=false;quiet=0;
    return 'resume';
  };
}

// The SDK supplies the palm in wall coordinates and the discrete select
// gesture. Steering and recall have no grab or poke target.
export function pilotInput(waitForPush=false) {
  const opening=waitForPush?firstPush():null;
  const last=new Vector3(), palm=new Vector3(), filtered=new Vector3();
  const velocity=new Vector3(), delta=new Vector3();
  const pinch=new Vector3(), atRest=handRest(last,velocity);
  const sample={palm,reset:false,roll:0,id:null,controller:false,down:false,pressed:false,released:false,pending:false,held:0,moved:false};
  const parked={resting:true};
  let source=null,hand=false,normal=0,joints=false,lost=0,down=false,held=0,sweep=false;
  const offer=handoff(filtered);
  return (hands,eye,dt,locked=false,rush)=>{
    // Only the opening uses this choice. Later handoffs retain the
    // existing rest, tracking grace and clutch behaviour.
    const launch=opening && !source?opening(hands,eye,dt):null;
    if(opening && !source && !launch)return null;
    let best=-1, owner=null, other=null;
    for(const h of hands) {
      const p=point(h);
      if(!tracked(h,p,eye))continue;
      if(source===h.id && hand===!!h.hand){ owner=h; continue; }
      const score=(h.hand?12:0)+(h.active?5:0)+(h.speed>.15?3:0)+
        (p.y>eye.y-.52?1:0)+(h.id==='right'?.1:0);
      if(score>best){ best=score; other=h; }
    }
    const swap=offer(owner,other,eye,dt,locked || held>0 || lost>0);
    const selected=launch?launch.source:swap?other:owner??other;
    if(!selected || (!owner && source && lost<.32)){
      lost+=dt;
      held=0;
      return null;
    }
    const p=point(selected), joint=p!==selected;
    const tilt=selected.shape?.normal?.x;
    const roll=Number.isFinite(tilt)?tilt:0;
    const selecting=!!(selected.active || selected.start) && !selected.end;
    const same=source===selected.id && hand===!!selected.hand;
    // A hand at the player's side can stay tracked the whole time.
    // Once down, wait out the lift. Take neutral where the hand settles,
    // never at the edge of the camera's view or mid-reach.
    const gap=lost>0;
    const jump=last.distanceToSquared(p);
    const jumpLimit=(.082+dt*2.6)**2;
    // Keep the original reference across a few missing frames only
    // for the same, nearby palm. Never join up two different poses.
    const resume=gap && same && hand && !down && !selecting && !locked &&
      lost<=handGrace && joint===joints && jump<Math.min(.058,.012+1.25*(dt+lost))**2;
    if(resume)dt+=lost;
    const rest=atRest(p,eye,dt,resume || (same && !gap && jump<=jumpLimit),
      selected.hand && !locked && !down,selecting,same && lost>=.32);
    if(rest==='rest'){
      source=selected.id;hand=true;held=lost=0;
      last.copy(p);
      return parked;
    }
    sample.reset=rest==='resume' || !same || (gap && !resume) ||
      (!down && !selecting && (joint!==joints || jump>jumpLimit));
    sample.dropping=rest==='dropping';
    lost=0; source=selected.id; hand=!!selected.hand;
    // Let a continuous palm sweep carry on through an incidental curl.
    // A pinch from rest, a joint switch or a jump in the closing pose
    // must not steer while the gesture is being confirmed.
    if(hand && selecting){
      if(!held || sample.reset)sweep=!sample.reset && velocity.lengthSq()>.04**2;
      if(!joint || !joints || jump>(.008+1.25*dt)**2)sweep=false;
    }
    // Remember movement from the start of a pinch, including the
    // confirmation interval. Repositioning has no recall deadline.
    if(!held || sample.reset){pinch.copy(p);sample.moved=false;}
    if(selecting && pinch.distanceToSquared(p)>.038**2)sample.moved=true;
    held=selecting?(sample.reset?0:held)+dt:0;
    sample.held=held;
    const tentative=hand && selecting && held<pinchGrace;
    sample.pending=tentative && !sweep;
    sample.down=selecting && !tentative;
    sample.pressed=!sample.reset && sample.down && !down;
    sample.released=!sample.reset && !sample.pending && !sample.down && down;
    sample.id=source; sample.controller=!hand;
    down=sample.down;
    // The automatic exit owns motion. Let the current pose settle the
    // reference without carrying filter lag into the first free frame.
    if(sample.reset || rush?.breaking){
      palm.copy(p); filtered.copy(p); normal=roll;
      velocity.setScalar(0); last.copy(p); joints=joint;
      if(launch){
        // Keep the first centimetre of depth in the filtered stroke.
        // Start lateral steering from the chosen palm's current pose.
        palm.z=filtered.z=last.z=launch.origin.z;
        return sample;
      }
    }
    // A false select never incurs the release delay of an intentional clutch.
    if(sample.pending)return sample;
    joints=joint;
    // Adaptive One Euro filter, with one shared cutoff to keep curves
    // intact. The small radial margin catches involuntary motion at rest.
    velocity.lerp(delta.subVectors(p,last).multiplyScalar(1/dt),alpha(1.65,dt));
    // Keep Silk's shallow response to tremor. Move towards Direct's
    // faster tracking only during a sustained sweep.
    // In the tunnel a push must not change the XY cutoff or consume
    // the lateral dead zone. Still track depth for the exit reference.
    const speed=rush?.active?Math.hypot(velocity.x,velocity.y):velocity.length();
    const intent=clamp((speed-.04)/.13,0,1);
    const cutoff=Math.min(21,1.65+speed*(27+17*intent));
    filtered.lerp(p,alpha(cutoff,dt));
    last.copy(p);
    if(rush?.active)palm.z=filtered.z;
    const slack=hand?.0034:.0027;
    const d=palm.distanceTo(filtered);
    if(d>slack)palm.lerp(filtered,1-slack/d);
    const bank=clamp(roll-normal,-.85,.85);
    sample.roll=sample.reset?0:sample.roll+(bank-sample.roll)*(1-Math.exp(-10*dt));
    return sample;
  };
}

// A fixed, reversible hand-to-position map. Small sweeps are for aiming.
// Long sweeps gradually open up the room without a separate mode switch.
function reach(d,gain) {
  const extra=Math.max(0,Math.abs(d)-.105);
  const ramp=extra<.12?extra*extra/.24:extra-.06;
  return d*gain+Math.sign(d)*ramp*2.5;
}

// There is less tracked space below a relaxed forearm. Keep the
// first two centimetres for aiming, then shorten the downward stroke.
function vertical(d) {
  const down=Math.max(0,-d-.02);
  return reach(d,1.92)-.85*(down<.05?down*down/.10:down-.025);
}

// If an exit pull or the glass leaves very little reach, make up
// the shortfall in the outer sweep. Keep the first 30% at the same
// precision for both hands. The ramp and its slope are continuous.
function extension(d,available,extra) {
  if(extra<=0 || d<=available*.3)return 0;
  const x=d/available-.3;
  return extra*(x<.4?x*x/.4:2*x-.4);
}

export function steering(width,pace=1) {
  const depthGain=3.5*pace;
  // A deep tunnel exit must still leave enough elbow room to pull
  // back to the window. Blend away only the extra reach on that pull.
  let deepPull=0;
  const origin=new Vector3(), anchor=new Vector3();
  // On a compact setup the exit pull and glass leave less travel.
  // Otherwise keep a short initial reach from magnifying every nudge.
  const minSide=.045+.07*ease((width-.60)/.40);
  let minPush,pushRoom,rightRoom,pushExtra,rightExtra,centre,excess;
  let pullSpan=0, pullExtra=0;
  let guard=null, atGuard=0, farthest=0, unflown=0, back=0;
  function lateral(x,position) {
    origin.x=x; anchor.x=position;
    rightRoom=Math.max(minSide,width*.5+.045-.22-.018-x);
    const courseRight=Math.min(.5,width*.43)*1.16;
    rightExtra=Math.min(5*rightRoom,courseRight-position-pace*reach(rightRoom,1.94));
  }
  function longitudinal(z,position) {
    farthest=back=unflown=0;
    origin.z=z; anchor.z=travel(position);
    pushRoom=Math.max(minPush,z-.099);
    deepPull=pace<1?clamp(-anchor.z-.18,0,.59):0;
    const range=anchor.z+(pace<1?-travel(-.97):farDepth)+.068;
    pushExtra=Math.min(14.5*pushRoom,range-depthGain*pushRoom);
  }
  // For a tucked starting hand, save a few centimetres of elbow room
  // during the middle of the pull. Keep normal precision at both ends.
  function roomDepth(z){
    return pullExtra && z>0 ? z+pullExtra*ease(z/pullSpan) : z;
  }
  function roomTravel(z){
    if(!pullExtra || z<=0)return z;
    if(z>=pullSpan+pullExtra)return z-pullExtra;
    // A lean can bring the guard into the ramp. Invert only on exit.
    let lo=0, hi=z;
    for(let i=0;i<16;i++){
      const mid=(lo+hi)*.5;
      if(roomDepth(mid)<z)lo=mid;
      else hi=mid;
    }
    return (lo+hi)*.5;
  }
  function reset(palm,pilot,eye,front){
    guard=null;
    minPush=.055+.09*ease((eye.z-.60)/.20);
    lateral(palm.x,pilot.x);
    origin.y=palm.y; anchor.y=pilot.y;
    // On reacquisition far behind, fold the unreachable part of the
    // return into the first 16 cm, including the old shoulder offset.
    centre=pilot.z>0?clamp((pilot.length()-.73)/.27,0,1):0;
    excess=Math.max(0,pilot.z-returnDepth);
    longitudinal(palm.z,pilot.z-excess);
    // Fix this at acquisition. Looking around or bending a little must
    // never steer. Re-gripping in the room already gives fresh reach.
    const available=eye.z-palm.z+(anchor.z+deepPull)/depthGain-.23;
    pullExtra=pilot.z<=0?clamp(front-depthGain*available,0,.28*front):0;
    pullSpan=front-pullExtra;
  }
  function destination(palm,out,pilot) {
    // A sweep past the shoulder may clear the guard. Commit the new
    // reference only when the hand actually pushes away from it.
    if(guard!==null && palm.z<atGuard-1e-7) {
      // Compute the hand position at the glass first. This keeps the
      // short-reach assist entirely in the sky even on a close launch.
      longitudinal(atGuard-roomTravel(guard)/depthGain,0);
      excess=0;
    }
    out.subVectors(palm,origin);
    out.x=pace*reach(out.x,1.94)+extension(out.x,rightRoom,rightExtra);
    out.y=pace*vertical(out.y);
    const push=-out.z*depthGain+extension(-out.z,pushRoom,pushExtra)
      -deepPull*ease((out.z-.025)/.19);
    const progress=ease(push/returnDepth);
    out.z=roomDepth(depth(anchor.z-push+excess*(1-progress)));
    out.x+=anchor.x*(1-centre*progress);
    out.y+=anchor.y*(1-centre*progress);
    if(progress===1 && (excess || centre)) {
      anchor.x*=1-centre; anchor.y*=1-centre;
      excess=centre=0;
    }
    if(out.z<=0)farthest=0;
    const pushBack=farthest-out.z, far=ease((farthest-outerRoom)/.30);
    back=ease(pushBack/returnDepth)*far;
    if(!back){
      // Remember any lag at the outside of the turn. A held pull
      // reaches its full depth and clears this term on its own.
      unflown=out.z>outerRoom?clamp(1-pilot.z/out.z,0,.75):0;
    }else{
      // A reversal can already be underway while Pip is still flying
      // out. Blend away the unflown distance over the first 1.2 cm.
      const trim=Math.max(.64*back,far*unflown*ease(pushBack/.042));
      // Shorten the distant section. The curve rejoins direct steering
      // with the same position and slope at the pane.
      out.z-=trim*out.z*out.z/(out.z+.10);
    }
    return out;
  }
  // Only physical stops slide a reference. Velocity limits, steering
  // around a shoulder and routing through the aperture never do.
  function boundary(palm,limits,viewerStop,requestedZ) {
    // When recovering from behind, the target can brush the sphere
    // while Pip is still rounding the shoulder. Keep the recovery intact.
    const recovering=((centre || excess) && palm.z<origin.z) || back>0;
    guard=recovering ? null : viewerStop;
    atGuard=palm.z;
    if(viewerStop===null && !centre && !excess)farthest=Math.max(farthest,requestedZ);
    if(Number.isFinite(limits.x))lateral(palm.x,limits.x);
    if(Number.isFinite(limits.y)){origin.y=palm.y; anchor.y=limits.y;}
    if(Number.isFinite(limits.z)){
      longitudinal(palm.z,roomTravel(limits.z));
      excess=0;
    }
  }
  return {reset,destination,boundary,get returning(){return back;}};
}

import { Vector3 } from '@iwsdk/core';

import { shortReturns, rowAt, streamRow, lineSeconds, flightPace, exitDistance } from './circuit.js';
import { clearance } from './room.js';
import { plannedWings, roomWings, sideways, roomDepth, spread } from './wings.js';

export const start=new Vector3();
// The waist of the flared inner wall is the scoring circle, at z=0.
// All three dimensions below are fractions of the route's ring radius.
export const bore=1, rim=1.15, halfDepth=.146;
export const farDepth=.90;

// Preserve the launch exactly through ring two. Beyond it the projection
// eases off instead of multiplying every aiming correction by 5.6.
// Continue the opening parabola with the same depth and slope at the join.
const bend=.50, run=bend-.42;
const join=bend+4.6*run*run/.32, slope=1+4.6*run/.16, easeDepth=.35;
function stretch(z) {
  if(z>bend)return join+slope*(z-bend)/(1+easeDepth*(z-bend));
  const x=Math.max(0,z-.42);
  return z+4.6*(x*x/.32);
}
function unstretch(z) {
  if(z<=.42)return z;
  if(z>join)return bend+(z-join)/(slope-easeDepth*(z-join));
  const y=z-.42;
  return .42+2*y/(1+Math.sqrt(1+57.5*y));
}

// Beyond the opening the circuit can fan out in the virtual sky.
// Match both value and derivative at the join. Keep the inverse exact
// so reaching a gate, stopping, and picking up a hand use the same map.
const skyJoin=.56, skyStart=stretch(skyJoin);
const skySlope=slope/(1+easeDepth*(skyJoin-bend))**2;
// Keep the same pilot reach. The crest at .97 is now six stage metres
// from the glass. Leave a little room to follow through the ring.
const reach=.97-skyJoin, skyCurve=(6-skyStart-reach*skySlope)/(reach*reach);
const tipSlope=skySlope+2*skyCurve*reach, taper=14;
function skyDepth(z){
  // Leave 22 cm of follow-through beyond the crest. Holding a full
  // push should still let Pip bank across the next opening.
  if(z>.97)return 6+Math.log1p(taper*tipSlope*(z-.97))/taper;
  const x=z-skyJoin;
  return x<=0?stretch(z):skyStart+x*(skySlope+skyCurve*x);
}
function skyTravel(z){
  if(z>6)return .97+Math.expm1(taper*(z-6))/(taper*tipSlope);
  const y=z-skyStart;
  return y<=0?unstretch(z):skyJoin+2*y/(skySlope+Math.sqrt(skySlope**2+4*skyCurve*y));
}

// Compare the angular discs in each eye, including the metal rim. Depth
// separation alone can put a shortcut right inside the gold opening.
export function separate(a,b,eye){
  for(let side=-1;side<=1;side+=2){
    const x=eye.x+.034*side;
    const ax=a.center.x-x,ay=a.center.y-eye.y,az=a.center.z-eye.z;
    const bx=b.center.x-x,by=b.center.y-eye.y,bz=b.center.z-eye.z;
    const da=Math.hypot(ax,ay,az),db=Math.hypot(bx,by,bz);
    const ra=1.17*a.radius,rb=1.17*b.radius;
    if(da<=ra || db<=rb)return false;
    const angle=Math.asin(ra/da)+Math.asin(rb/db)+.012;
    if(ax*bx+ay*by+az*bz>da*db*Math.cos(angle))return false;
  }
  return true;
}

// Previews and the ribbon end together. Keep the first target live
// even if a lean lines it up with one of the later openings.
export function visibleGates(gates,count,eye,cut){
  for(let i=1;i<count;i++){
    if(cut && !separate(gates[i],cut,eye))return i;
    for(let j=0;j<i;j++)if(!separate(gates[i],gates[j],eye))return i;
  }
  return count;
}

const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));

// Continue the launch sight line through the glass. Near the viewer the
// projection would converge to a point, so level off before the face guard.
function perspective(z,distance) {
  const extra=z-.32*distance;
  return extra<=0?z:.32*distance+extra/(1+extra/(.15*distance));
}

// Use the sky's angular response in the middle. Ease out the contraction
// over the outer sweep so the shoulders and wide room rings stay reachable.
function project(x,edge,k) {
  const t=clamp((Math.abs(x)/edge-.4)/.6,0,1);
  return x*(1-k*(1-t*t*(3-2*t)));
}

function unproject(x,edge,k) {
  if(Math.abs(x)>=edge)return x;
  if(Math.abs(x)<=edge*.4*(1-k))return x/(1-k);
  // Only the transition band needs inversion. It is strictly monotone.
  let lo=edge*.4, hi=edge;
  for(let i=0;i<32;i++) {
    const mid=(lo+hi)*.5;
    if(project(mid,edge,k)<Math.abs(x))lo=mid;
    else hi=mid;
  }
  return Math.sign(x)*(lo+hi)*.5;
}

export function gateSlot(){
  return {
    index:-1,pilot:new Vector3(),center:new Vector3(),normal:new Vector3(),
    right:new Vector3(),up:new Vector3(),contact:new Vector3(),exit:new Vector3(),
    arm:0,radius:0,depth:halfDepth,hit:-10,tailPending:false,stream:0,precision:0,
    entry:false,tunnel:false,room:false,
    lip:{center:new Vector3(),normal:new Vector3(),arm:.32},
  };
}

export function airspace(width,height,glass=-.018,route=rowAt) {
  const w=Math.min(width*.43,.5), h=Math.min(height*.41,.28);
  const scale=Math.min(1,width/.99,height/.67);
  const eye=new Vector3(), slope=new Vector3();
  const wings=route.world?plannedWings(w,h,glass,route):route===streamRow?roomWings(w,h,glass):null;
  const vertical=new Vector3(0,1,0);
  // Only three live openings. Recycle old slots after the shatter, with
  // space for overlapping bursts and the tail to cross the previous plane.
  const all=Array.from({length:9},gateSlot);
  const gates=all.slice(0,3), slots=all.length;
  // A smaller optional opening on the chord between gates 3 and 5.
  // Keep a separate slot so a cut can shatter while 5 is already live.
  const ruby=gateSlot();
  ruby.ruby=true;
  if(route.world)all.push(ruby);
  const before=new Vector3(),after=new Vector3(),work=new Vector3(),view=new Vector3(),best=new Vector3();
  let head=0, bounds;
  let near,extent,turn,roomTurn,viewerZ;
  // A wide wall used to frame the same half-metre turn as a small
  // one. Open the projected line across the available sky without
  // changing arm reach or the way through the physical aperture.
  let spanX=1,spanY=1,skyScale=1;
  function fan(z,span){
    const t=clamp(-z/.55,0,1);
    return 1+(span-1)*t*t*(3-2*t);
  }
  function expand(z) {
    if(route.world && z<0)return -skyDepth(-z);
    if(wings && z>0)return roomDepth(z,false);
    if(z>turn)return 2*roomTurn-stretch(2*turn-z);
    return z<0?-stretch(-z):stretch(z);
  }
  function pilotDepth(z) {
    if(route.world && z<0)return -skyTravel(-z);
    if(wings && z>0)return roomDepth(z,true);
    if(z>roomTurn)return 2*turn-unstretch(2*roomTurn-z);
    return z<0?-unstretch(-z):unstretch(z);
  }
  // Beyond a shoulder, use the same reversible reach as the outer
  // bank below waist height. A floor pass must not require dropping
  // the palm into the rest gesture. Leave the pane and sky untouched.
  function downward(x,y,z,inverse){
    if(!route.world || y>=-.22 || z<=.20)return y;
    const u=clamp(Math.min((z-.20)/.33,(Math.abs(x)-.30)/.38),0,1);
    return -.22-spread(-y-.22,5*u*u*(3-2*u),inverse);
  }
  function toWorld(p,out) {
    const z=expand(p.z), distance=eye.z-glass;
    const d=perspective(z,distance), k=d/distance;
    let x=z>0?project(p.x,w,k):p.x*(1-k)*fan(z,spanX);
    if(wings && z>.025)x=sideways(x,z,false);
    const y=z>0?project(p.y,h,k):p.y*(1-k)*fan(z,spanY);
    x+=slope.x*d;
    return out.set(x,downward(x,y,z,false)+slope.y*d,glass+z);
  }
  function toPilot(p,out) {
    const z=p.z-glass, distance=eye.z-glass;
    const d=perspective(z,distance), k=d/distance;
    let x=p.x-slope.x*d;
    if(wings && z>.025)x=sideways(x,z,true);
    const y=downward(p.x,p.y-slope.y*d,z,true);
    return out.set(z>0?unproject(x,w,k):x/((1-k)*fan(z,spanX)),
      z>0?unproject(y,h,k):y/((1-k)*fan(z,spanY)),pilotDepth(z));
  }
  function locate(i,out){
    if(i<0)return out.set(0,0,glass);
    const row=route(i);
    const room=wings?.point(row);
    if(room)return out.copy(room);
    if(row.z<0){
      if(route.world && (row.wing!==undefined || row.home)){
        // Use the remaining sky slots and the home gate for a single
        // curve back to the checkpoint after a short shoulder turn.
        const leg=row.leg??row.bank, count=wings.count(leg);
        if(shortReturns[count] && route.legs[leg].room===5){
          const [x,y,z]=shortReturns[count][(row.wing??5)-count];
          return toWorld(work.set(wings.side(leg)*x*w,(row.figure%2?-1:1)*y*h,z),out);
        }
      }
      const side=row.bank===undefined?null:wings.side(row.bank);
      const flip=side && side!==row.side?-1:1;
      // A sky-only return stays deep. Do not send the hand all the
      // way to the glass and immediately push it back for the flag.
      if(row.home && !side)return toWorld(work.set(.77*row.side*w,1.10*row.y*h,-.92),out);
      return toWorld(work.set(row.x*w*flip,row.y*h,row.z),out);
    }
    const margin=row.radius*scale*rim;
    const shallow=clamp((.25-near)/.15,0,1);
    const roomZ=near*row.z+shallow*(.056+near*(row.z-.5)*.32-near*row.z);
    out.set(row.x*w,row.y*h,glass+roomZ);
    if(!bounds)return out;
    const top=bounds.ceilY-margin-.04;
    out.x=clamp(out.x,bounds.x0+margin+.04,bounds.x1-margin-.04);
    out.z=Math.min(out.z,bounds.z1-margin-.04);
    out.y=clamp(out.y,bounds.floorY+margin+.12,top);
    // Use the same stage-space furniture as room.target. Clear the
    // opening itself, including its lower lip, above scanned surfaces.
    if(bounds.obstacles)for(const box of bounds.obstacles){
      const {min,max}=box;
      if(out.x<min.x-margin-.11 || out.x>max.x+margin+.11 ||
         out.z<min.z-margin-.11 || out.z>max.z+margin+.11 ||
         out.y<min.y-margin-.11 || out.y>max.y+margin+.11)continue;
      const lift=max.y+margin+.13;
      if(lift<=top)out.y=lift;
      else {
        const left=min.x-margin-.13,right=max.x+margin+.13;
        out.x=clamp(Math.abs(left-out.x)<Math.abs(right-out.x)?left:right,
          bounds.x0+margin+.04,bounds.x1-margin-.04);
      }
    }
    return out;
  }

  function opening(out,c){
    return out.set(Math.sign(c.x)*w*.64,clamp(c.y,-h*.55,h*.55),glass);
  }
  function position(q,i){
    q.index=i;
    const c=locate(i,q.center),n=q.normal,row=route(i);
    q.entry=!!row.entry;
    q.leg=row.leg;
    q.line=!!row.line;
    q.quick=!!row.quick;
    q.landmark=!!row.landmark;
    q.split=!!row.split;
    q.room=!!wings && c.z>glass;
    toPilot(c,q.pilot);
    if(i && route(i-1).entry)toWorld(work.set(0,0,pilotDepth(-exitDistance)),before);
    else locate(i-1,before);
    locate(i+1,after);
    if(q.room && (before.z<glass || after.z<glass)){
      // Both the scoring tangent and the visible path use the opening.
      opening(q.lip.center,c);
      q.lip.normal.set(.46*Math.sign(c.x),0,1).normalize();
      if(before.z<glass)before.copy(q.lip.center);
      else {after.copy(q.lip.center);q.lip.normal.negate();}
    }else if(wings && !q.room){
      if(before.z>glass && !route(i-1).entry)opening(before,before);
      if(after.z>glass)opening(after,after);
    }
    before.sub(c).negate();
    after.sub(c);
    const a=before.length(), b=after.length();
    q.arm=Math.min(2*a*b/Math.max(.001,a+b),1.4*Math.min(a,b));
    before.normalize();after.normalize();
    n.addVectors(before,after).normalize();
    if(!i || (route.world && route(i-1).entry))n.set(0,0,-1);
    if(q.entry)n.set(0,0,before.z>0?1:-1);
    // A side-on aperture disappears at a bank. Tilt the shared path
    // tangent just enough to read its face, preserving both approaches.
    view.subVectors(eye,c).normalize();
    let sight=Math.abs(n.dot(view));
    const skyTurn=route.world && !q.room;
    const minimum=skyTurn?.53:.36;
    if(sight<minimum){
      // At a hairpin the two sides have different limits. Search
      // both, projecting out any component facing against the course.
      best.copy(n);
      for(let sign=-1;sign<=1;sign+=2){
        work.copy(n).addScaledVector(view,sign*(skyTurn?.78:.47));
        for(let j=0;j<4;j++){
          const axis=j%2?after:before;
          work.addScaledVector(axis,Math.max(0,.04-work.dot(axis)));
        }
        work.normalize();
        const f=Math.abs(work.dot(view));
        if(f>sight && work.dot(before)>.01 && work.dot(after)>.01){best.copy(work);sight=f;}
      }
      n.copy(best);
    }
    if(n.lengthSq()<.5)n.set(0,0,1);
    q.right.crossVectors(vertical,n);
    if(q.right.lengthSq()<1e-8)q.right.set(1,0,0);
    q.right.normalize();q.up.crossVectors(n,q.right);
    const dz=c.z-glass, factor=1-dz/(eye.z-glass);
    const size=row.z>0?clamp(factor,.85,1):1+(i===0?1:.79)*(factor-1);
    q.radius=row.radius*scale*size*fan(dz,skyScale);
    q.depth=halfDepth;
    if(q.room){
      q.radius=clamp(.135+.034*c.distanceTo(eye),.16,.195);
      q.arm=Math.min(q.arm,.66);
    }else if(row.z>0){
      // Bound the whole rim between the window and viewer, even when
      // the player has stepped much closer than the launch distance.
      const reach=Math.min(dz-.002,viewerZ-c.z-clearance);
      // Keep both cubic handles outside the viewer guard, including on a lean.
      q.arm=Math.min(q.arm,3*Math.max(.002,viewerZ-c.z-clearance)/Math.max(.001,Math.abs(n.z)));
      const span=rim*Math.hypot(n.x,n.y)+halfDepth*Math.abs(n.z);
      q.radius=Math.min(q.radius,Math.max(.005,reach)/span);
    }
  }
  function shortcut(){
    if(!route(head).cut)return;
    locate(head-1,before);locate(head+1,after);
    ruby.index=head;
    ruby.landmark=gates[0].landmark;
    // The optional inside line cuts across the bend, with its own
    // clear lane on the opposite side of the projected horizon.
    ruby.center.lerpVectors(before,after,.5);
    toPilot(ruby.center,work);
    ruby.radius=.60*gates[0].radius;
    const sign=Math.sign(gates[0].pilot.y);
    ruby.available=false;
    // Start on the inside chord. Move just far enough across the
    // horizon to show clear sky between both rims in each eye.
    for(let j=0;j<=11;j++){
      work.y=-sign*j*.035*h;
      toWorld(work,ruby.center);
      if(!separate(ruby,gates[0],eye) || !separate(ruby,gates[1],eye))continue;
      if(before.distanceTo(ruby.center)+ruby.center.distanceTo(after)>=
        before.distanceTo(gates[0].center)+gates[0].center.distanceTo(after))return;
      ruby.available=true;
      break;
    }
    if(!ruby.available)return;
    ruby.pilot.copy(work);
    ruby.normal.subVectors(after,before).normalize();
    view.subVectors(eye,ruby.center).normalize();
    ruby.normal.addScaledVector(view,ruby.normal.dot(view)<0?-.69:.69).normalize();
    ruby.right.crossVectors(vertical,ruby.normal).normalize();
    ruby.up.crossVectors(ruby.normal,ruby.right);
  }
  function update(){
    for(let i=0;i<3;i++)position(gates[i],head+i);
    shortcut();
  }
  function advance(){
    head++;
    gates[0]=gates[1];gates[1]=gates[2];
    const fresh=gates[2]=all[(head+2)%slots];
    fresh.hit=-10;fresh.precision=0;fresh.tailPending=false;
    position(fresh,head+2);
    shortcut();
  }
  function fitDeck(){
    // Leave space between projected rims, including oblique views.
    const pitch=.238*scale*skyScale+.005;
    route.fit(1+Math.floor(1.54*w*spanX/pitch),1+Math.floor(1.36*h*spanY/pitch),wings);
  }
  function place(x,y,z,area){
    bounds=area;
    eye.set(x,y,Math.max(.43,z));
    viewerZ=eye.z;
    const distance=eye.z-glass;
    if(route.world){
      const limit=clamp(distance*1.75,1,2);
      spanX=clamp(width*.43/w,1,limit);
      spanY=clamp(height*.41/h,1,limit);
      skyScale=Math.sqrt(Math.min(spanX,spanY));
    }
    slope.set(clamp(x/distance,-.52,.52),clamp(y/distance,-.75,.75),0);
    extent=near=clamp(distance-.38,.09,.63);
    roomTurn=Math.max(.42,extent*.88+.007);
    turn=unstretch(roomTurn);
    wings?.fit(eye,area);
    if(route.world)fitDeck();
    update();
  }
  function fit(eyeZ,area,eyeX=eye.x,eyeY=eye.y){
    // Never change the projection calibrated at launch. Fit just the
    // room side to the current viewer with some hysteresis on retreat.
    const limit=eyeZ-clearance-glass;
    const adjust=near>limit || (near!==extent && limit>=near+.095);
    const next=adjust?clamp(limit-.035,.09,extent):near;
    const moved=wings && Math.abs(eyeX-wings.anchor.x)>.12;
    if(next===near && area===bounds && eyeZ>=viewerZ && !moved)return false;
    if(moved)wings.anchor.set(eyeX,eyeY,eyeZ);
    if(wings && (moved || area!==bounds)){
      wings.fit(wings.anchor,area);
      if(route.world && !head && !wings.locked)fitDeck();
    }
    if(eyeZ<viewerZ || next!==near)viewerZ=eyeZ-.008;
    const q=gates[0],c=q.center,n=q.normal;
    const x=c.x,y=c.y,z=c.z,nx=n.x,ny=n.y,nz=n.z;
    near=next;bounds=area;
    update();
    // A fresh scan of identical furniture must not cost a crossing.
    return c.x!==x || c.y!==y || c.z!==z || n.x!==nx || n.y!==ny || n.z!==nz;
  }
  place(0,.23,.8);
  function reset(x,y,z,area){
    head=0;
    for(let i=0;i<3;i++)gates[i]=all[i];
    for(const gate of all){gate.hit=-10;gate.precision=0;gate.tailPending=false;}
    wings?.lock?.(false);
    place(x,y,z,area);
  }
  // Fit the clock to both hand travel and the distance Pip covers
  // under the speed cap. Remove the fitted line's available credits
  // from the starting allowance so extra easy gates cannot farm time.
  function measure(legs){
    const sectors=[],p=new Vector3(),prev=new Vector3(),last=new Vector3();
    let key='still/',reference=0;
    for(let leg=0;leg<legs;leg++){
      let travel=0,depth=0,sky=0,credits=0;
      if(leg){
        prev.set(0,0,pilotDepth(-exitDistance));
        toWorld(prev,last);
      }
      const {first,count,line}=route.legs[leg];
      key+=line+'-';
      for(let i=0;i<=count;i++){
        locate(first+i,p);
        toPilot(p,work);
        if(i || leg){
          const row=route(first+i);
          if(!row.entry)credits+=row.quick?lineSeconds:1;
          if(p.z<glass && last.z<glass)sky+=p.distanceTo(last);
          travel+=work.distanceTo(prev);
          depth+=Math.abs(Math.max(glass,p.z)-Math.max(glass,last.z));
        }
        if(route(first+i).wing===0)key+=p.z<=glass?'S':(p.x>0?'R':'L')+wings.count(leg);
        last.copy(p);prev.copy(work);
      }
      // Calibrated against 480 scripted flights at 0.75 pace.
      const steps=count+Number(leg>0);
      reference+=1.5*travel+.18*sky+.55*steps-1-credits;
      const cost=Math.round((travel*3.05+depth/1.95)/flightPace*2)/2;
      sectors.push(cost);
      key+=Math.round(travel*10)+'-'+Math.round(depth*10)+'.';
    }
    return {key,sectors,reference};
  }
  return {gates,all,scale,glass,place,fit,advance,toWorld,toPilot,pilotDepth,eye,
    measure,reset,wings,get skyScale(){return skyScale;},get cut(){return route(head).cut && ruby.available?ruby:null;}};

}

export function side(p,q) {
  return (p.x-q.center.x)*q.normal.x+(p.y-q.center.y)*q.normal.y+(p.z-q.center.z)*q.normal.z;
}

// The dragon's head must actually traverse the open disk. A lateral
// swipe, a near approach, a hover or a pass through the metal all miss.
// Either face works, so turning around after a miss is enough to recover.
export function passes(a,b,q,contact) {
  const before=side(a,q), after=side(b,q);
  if(before===0 || before*after>0) return false;
  const u=before/(before-after);
  const x=a.x+(b.x-a.x)*u-q.center.x;
  const y=a.y+(b.y-a.y)*u-q.center.y;
  const z=a.z+(b.z-a.z)*u-q.center.z;
  if(x*x+y*y+z*z >= (q.radius*bore)**2)return false;
  contact?.lerpVectors(a,b,u);
  return true;
}

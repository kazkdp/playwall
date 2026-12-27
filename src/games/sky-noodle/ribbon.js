import { Color, DynamicDrawUsage, Matrix4, Vector3 } from '@iwsdk/core';
import { Sculpt, SCALE } from './sculpt.js';
import { TAU, clamp, crest, damp, ease } from './flight.js';
import { slipstream } from './wind.js';
import { passes, side } from './courses.js';

const spans = 64, sides = 16;
const bands = [0x53dccc,0x68b9fb,0xae97f5,0xf496c1,0xff9969,0xffd568,0xb1eb96,0x62ebcf].map(c => new Color(c));
const vectors = () => Array.from({ length: spans+1 }, () => new Vector3());
const yAxis = new Vector3(0,1,0);
const sn = [], cs = [];
for(let i=0;i<=sides;i++) {
  sn.push(Math.sin(i*TAU/sides)); cs.push(Math.cos(i*TAU/sides));
}

// The head leaves a bounded arc-length history. Sample the same flight
// path for every joint, then enforce length and curvature constraints.
export function ribbon(parent, mat, tailSpark) {
  const points = vectors(), right = vectors(), up = vectors(), tangent = vectors();
  const wind=slipstream(parent,mat.uniforms,points,right,up);
  const offset = new Vector3(), normal = new Vector3(), radial = new Vector3();
  const forward = new Vector3(), turn = new Vector3(), pose = new Matrix4();
  const guide=new Vector3(), perpendicular=new Vector3();
  const ink = new Color(), sunlit = new Color(0xffec8b);
  const skin = new Sculpt();
  skin.grid(sides,spans,(u,h,i) => {
    skin.vertex(offset,yAxis,0x74e3cb,SCALE,u,h);
  });
  // Individually tapered, overlapping locks. Sample their bases directly
  // from the transported spine so they never float away on a tight turn.
  const crestStart = skin.xyz.length/3, locks=19, strands=6;
  for(let j=0;j<locks;j++) {
    skin.grid(strands,5,(u,h)=>skin.vertex(offset,yAxis,j%3?0xf05356:0xff8162,10,u,h));
  }
  const m = skin.mesh(parent,mat);
  m.name = 'Undulating scales and crest'; m.frustumCulled = false;
  const { position,normal: normals,color } = m.geometry.attributes;
  for(const a of [position,normals,color]) a.setUsage(DynamicDrawUsage);

  const history=Array.from({length:384},()=>new Vector3());
  let flick=0, extension=0;
  let cursor=0, count=0, initialized=false, sway=.95, blend=0;
  function updateSpine(state,dt,yaw,unit) {
    const {pos,growth,scale,ceiling,still,eye}=state;
    const time=state.time*state.pace;
    const spacing=.0042*scale;
    if(!count || pos.distanceTo(history[cursor])>.32) {
      history[cursor].copy(pos); count=1;
    }
    const d=history[cursor].distanceTo(pos);
    if(d>=spacing){
      cursor=(cursor+1)%history.length;
      history[cursor].copy(pos); count=Math.min(count+1,history.length);
    }
    let index=cursor, left=count, dist=0, here=pos, end=history[index];
    let segment=here.distanceTo(end);
    // Relax into a swimming pose when stationary. Keep the old path
    // while decelerating so the rest of Pip clears the rim behind him.
    blend+=(1-still*still-blend)*damp(still>.6?1.68:13,dt);
    if(blend<.025 && still>.99)count=1;
    // A slight stretch through the neck as Pip lines up. The nose
    // stays on the pilot's exact trajectory and never changes size.
    extension+=(.032*state.approach-extension)*damp(12,dt);
    // Leave room for the plume between the one-metre lock and the
    // glass. A grown tail should never disappear through the pane.
    const length=.52+.24*(state.boost??0)+.144*growth+extension;
    const ds=scale*(length+state.rush.pose*(.70-length))/spans;
    // Trail just below the line of sight so a low weave doesn't cut
    // the plume off at the sill. Ease out of this pose on breakout.
    const sight=1/Math.max(.9,eye.z-pos.z);
    const trailX=(eye.x-pos.x)*sight-clamp(.26*state.vel.x,-.51,.51);
    const trailY=(eye.y-pos.y)*sight-.36-clamp(.16*state.vel.y,-.20,.12);
    // Keep the same link limit even on a fully grown dragon.
    const stretch=Math.min(.043*scale*state.snap,12*(.0224-ds));
    const maxTurn=Math.min(.34,ds/(unit*.92)), limit=Math.cos(maxTurn), arc=Math.sin(maxTurn);
    const side=Math.abs(pos.x)>.078?Math.sign(pos.x):Math.sign(sway)||1;
    sway+=(side-sway)*damp(2.5,dt);
    points[0].copy(pos);
    for(let i=1;i<=spans;i++) {
      const u=i/spans, p=points[i], prev=points[i-1], wanted=i*ds+stretch*Math.min(1,i/12);
      while(left>0 && dist+segment<wanted){
        dist+=segment; here=end;
        index=(index+history.length-1)%history.length;
        end=history[index]; segment=here.distanceTo(end); left--;
      }
      const wave=time*2.8-u*(7.8+growth*1.04);
      const curl=ease((u-.67)/.33);
      const a=-yaw+(yaw-sway*(1.37+curl*1.97)+.26*Math.sin(wave*.82))*ease(u*5);
      const inward=ease((Math.abs(prev.x)/scale-.29)/.19);
      turn.set(Math.sin(a)-inward*Math.sign(prev.x)*1.4,
        .77*Math.sin(wave)-clamp(prev.y/scale*2.4,-.68,.68),
        -Math.cos(a)-.18-inward*.62).normalize();
      if(initialized){
        forward.copy(tangent[i]).lerp(turn,damp(6.3,dt));
        if(left && segment>0) {
          guide.lerpVectors(here,end,(wanted-dist)/segment).sub(prev);
          guide.y+=.065*ds*Math.sin(wave);
          if(guide.lengthSq()>1e-10) forward.lerp(guide.normalize(),blend);
        }
        if(i>1)forward.lerp(tangent[i-1],.14);
      } else forward.copy(turn);
      if(state.rush.pose>0){
        // A swimming stroke travels from neck to plume. Keep a
        // broad side profile even when the palm holds perfectly still.
        const phase=state.rush.elapsed*state.pace*8.4-u*5.6;
        const sweep=(.66+.39*u)*Math.sin(phase);
        guide.set(trailX+sweep,trailY+.35*Math.cos(phase)-.22*state.snap,1);
        forward.lerp(guide,state.rush.pose);
      }
      // Turn the flowing tail aside as it passes a shoulder. The old
      // depth plane would have cut off the entire back half of the room.
      if(prev.distanceToSquared(eye)<.45**2) {
        radial.subVectors(prev,eye);
        forward.addScaledVector(radial.normalize(),.92*ease((.45-prev.distanceTo(eye))/.13));
      }
      if(prev.z>ceiling-.063)forward.z-=.5*ease((prev.z-ceiling+.063)/.062);
      if(forward.lengthSq()<.001)forward.copy(turn);
      forward.normalize();
      if (i>1) {
        const last = tangent[i-1], dot = forward.dot(last);
        if (dot < limit) {
          perpendicular.copy(forward).addScaledVector(last,-dot);
          if (perpendicular.lengthSq() < .0001) {
            perpendicular.set(1,0,0);
            if (Math.abs(last.x)>.9) perpendicular.set(0,1,0);
            perpendicular.addScaledVector(last,-last.dot(perpendicular));
          }
          forward.copy(last).multiplyScalar(limit).addScaledVector(perpendicular.normalize(),arc);
        }
      }
      tangent[i].copy(forward);
      p.copy(prev).addScaledVector(tangent[i],ds+(i<=12?stretch/12:0));
      if(p.distanceToSquared(eye)<.32**2) {
        radial.subVectors(prev,eye).normalize();
        tangent[i].addScaledVector(radial,-tangent[i].dot(radial)+.06).normalize();
        p.copy(prev).addScaledVector(tangent[i],ds+(i<=12?stretch/12:0));
      }
      p.z=Math.min(p.z,ceiling);
    }
    initialized = true;
    tangent[0].copy(tangent[1]);
    for(let i=0;i<=spans;i++) {
      const t = tangent[i];
      if (i<spans) t.lerp(tangent[i+1],.5).normalize();
      // Parallel transport avoids a half-twist through vertical loops.
      const r = right[i];
      r.crossVectors(t,i ? up[i-1] : yAxis);
      if (r.lengthSq() < .001) r.set(1,0,0);
      r.normalize();
      up[i].crossVectors(r,t).normalize();
    }
  }

  return (state,dt,yaw,unit,tail,feet,wings) => {
    updateSpine(state,dt,yaw,unit);
    const { growth, wave, struck } = state;
    const t=state.time*state.pace;
    // One crest of light follows the scales, independent of speed or
    // whether the player pauses immediately after threading a gate.
    const front=crest(state);
    wind(state,front);
    for(let i=0;i<=spans;i++) {
      const u = i/spans, p = points[i], r = right[i], top = up[i];
      const band = Math.max(0,(growth+1.9)*u - 1.9);
      const index = Math.floor(band);
      ink.copy(bands[index]).lerp(bands[Math.min(7,index+1)],ease((band-index)*4));
      const pulse=front<1.19?ease(1-Math.abs(u-front)/.19):0;
      if(pulse)ink.lerp(sunlit,pulse*(.62+.34*struck.precision));
      const radius = unit * (1+.115*pulse)*(.47-.067*u-.28*ease((u-.62)/.38)) *
        (1+.028*Math.sin(2.9*t-u*8)+.046*Math.sin(TAU*band));
      for(let j=0;j<=sides;j++) {
        radial.copy(r).multiplyScalar(sn[j]).addScaledVector(top,cs[j]);
        offset.copy(p).addScaledVector(radial,radius);
        const k = i*(sides+1)+j;
        position.setXYZ(k,offset.x,offset.y,offset.z);
        normals.setXYZ(k,radial.x,radial.y,radial.z);
        if (cs[j]>=-.56) {
          const glint = 1+.1*cs[j]+.06*Math.sin(17*u+t+sn[j]*4);
          color.setXYZ(k,ink.r*glint,ink.g*glint,ink.b*glint);
        }
      }
    }
    for(let lock=0;lock<locks;lock++) {
      const start=Math.floor(2+lock*3.19);
      for(let j=0;j<6;j++) {
        const u=j/5, i=start+Math.min(j,3), p=points[i], r=right[i], top=up[i], dir=tangent[i];
        const w=unit*(.46-.075*i/spans-.26*ease((i/spans-.6)/.4));
        const flutter=Math.sin(t*4.8-lock*.51), base=.78+(.76+.074*growth)*Math.sin(u*1.94)+.13*flutter*u;
        const thickness=(1-u)*(.34+.22*Math.sin(u*Math.PI));
        for(let a=0;a<=strands;a++){
          const angle=a*TAU/strands, x=Math.cos(angle), y=-Math.sin(angle);
          normal.copy(r).multiplyScalar(x).addScaledVector(top,y).addScaledVector(dir,.21*u).normalize();
          offset.copy(p).addScaledVector(top,w*(base+thickness*y)).addScaledVector(r,w*(x*thickness+u*.28*flutter))
            .addScaledVector(dir,w*u*u*1.39);
          const k=crestStart+(6*lock+j)*(strands+1)+a;
          position.setXYZ(k,offset.x,offset.y,offset.z);
          normals.setXYZ(k,normal.x,normal.y,normal.z);
        }
      }
    }
    position.needsUpdate = normals.needsUpdate = color.needsUpdate = true;
    for(let i=0;i<4;i++) {
      const j = i<2 ? 9 : 41;
      const {joint:leg,foot} = feet[i];
      leg.position.copy(points[j]).addScaledVector(up[j],-.397*unit);
      pose.makeBasis(right[j],up[j],forward.copy(tangent[j]).negate());
      leg.quaternion.setFromRotationMatrix(pose);
      const stroke = state.paddle+i*2.83;
      leg.rotateX(.52*Math.sin(stroke)-.17);
      foot.rotation.x=.354*Math.sin(stroke-.8);
      if(i===0) leg.rotateZ(wave*(1.94+.46*Math.sin(19*t)));
      leg.scale.setScalar(unit*(i<2?1:.83));
    }
    for(let i=0;i<2;i++){
      const wing=wings[i],side=i?-1:1,j=14;
      wing.visible=!!state.road;
      if(!wing.visible)continue;
      wing.position.copy(points[j]).addScaledVector(right[j],side*.31*unit);
      pose.makeBasis(right[j],up[j],forward.copy(tangent[j]).negate());
      wing.quaternion.setFromRotationMatrix(pose);
      wing.rotateY(side*(.19+1.24*state.boost));
      wing.rotateZ(side*.35*Math.sin(state.paddle*1.7)*(1-state.boost));
      wing.scale.setScalar(unit);
    }
    // More than one hoop can be threaded at once. Only a real crossing
    // by the plume in the same direction gets the little finishing kick.
    const tip=points[spans];
    if(state.events.includes('ring') && !struck.tunnel)struck.tailPending=true;
    for(let i=0;i<state.all.length;i++){
      const q=state.all[i];
      if(!q.tailPending)continue;
      if(!state.hand || state.recalling || t-q.hit>2.5)q.tailPending=false;
      else if(side(tail.position,q)*q.stream<0 && passes(tail.position,tip,q)){
        q.tailPending=false;
        flick=1;
        tailSpark?.(tip,state.scale);
      }
    }
    tail.position.copy(tip);
    pose.makeBasis(forward.copy(right[spans]).negate(),up[spans],tangent[spans]);
    tail.quaternion.setFromRotationMatrix(pose);
    tail.rotateZ(.55*Math.sin(3*t)); tail.rotateY(.37*Math.cos(t*4)+.65*flick*Math.sin(7*(1-flick)));
    flick=Math.max(0,flick-dt*3.7);
    tail.scale.setScalar(unit*1.37);
    return points;
  };
}

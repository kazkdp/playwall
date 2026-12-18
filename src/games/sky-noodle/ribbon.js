import { Color, DynamicDrawUsage, Matrix4, Vector3 } from '@iwsdk/core';
import { Sculpt, SCALE } from './sculpt.js';
import { TAU, clamp, damp, ease } from './flight.js';

const spans = 64, sides = 16;
const bands = [0x53dccc,0x68b9fb,0xae97f5,0xf496c1,0xff9969,0xffd568,0xb1eb96,0x62ebcf].map(c => new Color(c));
const vectors = () => Array.from({ length: spans+1 }, () => new Vector3());
const yAxis = new Vector3(0,1,0);
const sn = [], cs = [];
for(let i=0;i<=sides;i++) {
  sn.push(Math.sin(i*TAU/sides)); cs.push(Math.cos(i*TAU/sides));
}

// A length-constrained wake. Let each section trail its neighbour, then
// bend it gently towards a swimming pose. No frame history to exhaust when
// the player stops, reverses direction, or gains length while hovering.
export function ribbon(parent, mat) {
  const points = vectors(), right = vectors(), up = vectors(), tangent = vectors();
  const offset = new Vector3(), normal = new Vector3(), radial = new Vector3();
  const forward = new Vector3(), turn = new Vector3(), pose = new Matrix4();
  const oldPrev = new Vector3(), oldAxis = new Vector3(), perpendicular = new Vector3();
  const ink = new Color();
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

  let initialized = false, sway = .95;
  function updateSpine(state,dt,yaw,unit) {
    const { pos, time, growth, vel, scale, ceiling } = state;
    const resting = ease((1-state.size)/.26);
    const p=state.play;
    const chasing=p.secret==='tail'?p.discovery:0;
    const heart=p.farewell==='heart'?p.goodbye:0;
    const curlUp = Math.max(state.sleepy, state.cuddle, state.shy, chasing, heart);
    const tuck = ease(curlUp);
    const length = scale * (.64+.239*growth)*(1-.39*resting)*(1+.71*state.regal);
    const ds = (length*(1-tuck)+scale*.41*tuck)/spans;
    const cruise = clamp(vel.length()*1.34,0,1);
    const bend = damp(1.8+6*(1-cruise)+tuck*9,dt);
    const inertia = (.08+.92*cruise)*(1-tuck);
    const maxTurn = Math.min(.34,ds/(unit*(.91-.26*tuck))), limit = Math.cos(maxTurn), arc = Math.sin(maxTurn);
    // Rest in a broad S to the inside of the window. Hysteresis keeps
    // the tail on one side when the player moves around the centre.
    const side = Math.abs(pos.x)>.078 ? Math.sign(pos.x) : Math.sign(sway)||1;
    sway += (side - sway)*damp(2.5,dt);
    oldPrev.copy(points[0]);
    points[0].copy(pos);
    for(let i=1;i<=spans;i++) {
      const u = i/spans, p = points[i], prev = points[i-1];
      const wave = time*(2.74-state.sleepy*1.3) - u*(7.8 + growth*1.18);
      const curl = ease((u-.67)/.33);
      const a = -yaw + (yaw - sway*(1.49+curl*1.83) + .27*Math.sin(wave*.83)) * ease(u*6.5);
      const steerIn = ease((Math.abs(prev.x)/scale-.29)/.17);
      const lift = clamp(-prev.y/scale*2.7,-.74,.74);
      turn.set(Math.sin(a)-steerIn*Math.sign(prev.x)*1.44, .87*Math.sin(wave)+lift,
        -Math.cos(a)-.12-steerIn*.62).normalize();
      if(tuck>0) {
        const arc = u*TAU*1.03;
        oldAxis.set(-Math.sin(arc)*side,-.12+state.shy*.45*ease((u-.69)/.3),-Math.cos(arc)).normalize();
        if(chasing) {
          oldAxis.y+=chasing*.29*Math.sin(time*4.46+arc);
          oldAxis.applyAxisAngle(yAxis,chasing*1.08*Math.sin(time*4.46));
        }
        if(heart) {
          const a=(u+.5)*TAU;
          // The tail draws one heart against the wall as Pip waves goodbye.
          oldAxis.set(3*Math.sin(a)**2*Math.cos(a),-.77*Math.sin(a)+.66*Math.sin(2*a)+
            .45*Math.sin(3*a)+.276*Math.sin(4*a),-.112).normalize();
        }
        turn.lerp(oldAxis,tuck).normalize();
      }
      if (initialized) {
        // Keep the preceding frame's heading at rest. Pulling from
        // absolute positions alone can fold a stationary tail over itself.
        oldAxis.subVectors(p,oldPrev).normalize();
        forward.subVectors(p,prev).normalize().lerp(oldAxis,1-inertia);
        forward.lerp(turn,bend);
        if (i>1) forward.lerp(tangent[i-1],.24);
        if (i<5) forward.lerp(turn,.58*(1-i/5));
        if (forward.lengthSq() < .001) forward.copy(turn);
      } else forward.copy(turn);
      oldPrev.copy(p);
      if (prev.z > pos.z + unit*.45) forward.z -= .45*(1-tuck);
      if (prev.z > ceiling-.09) forward.z -= .34;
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
      p.copy(prev).addScaledVector(tangent[i],ds);
      // Keep even the far tip inside the kingdom during the giant dance.
      const back = Math.max(0,state.regal*2-1);
      p.z = Math.min(p.z,ceiling*(1-back)-back*.48);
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

  return (state,dt,yaw,unit,tail,feet) => {
    updateSpine(state,dt,yaw,unit);
    const { time:t, growth, sleepy, wave } = state;
    for(let i=0;i<=spans;i++) {
      const u = i/spans, p = points[i], r = right[i], top = up[i];
      const band = Math.max(0,(growth+1.9)*u - 1.9);
      const index = Math.floor(band);
      ink.copy(bands[index]).lerp(bands[Math.min(7,index+1)],ease((band-index)*4));
      const radius = unit * (.47-.067*u-.28*ease((u-.62)/.38)) *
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
        const flutter=Math.sin(t*4.8-lock*.51), base=.78+.76*Math.sin(u*1.94)+.13*flutter*u;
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
      leg.rotateX((.52*Math.sin(stroke)-.17)*(1-sleepy)+.61*sleepy);
      foot.rotation.x=.354*Math.sin(stroke-.8)+sleepy*.41;
      if(i===0) leg.rotateZ(wave*(1.94+.46*Math.sin(19*t)));
      leg.scale.setScalar(unit*(i<2?1:.83));
    }
    tail.position.copy(points[spans]);
    pose.makeBasis(forward.copy(right[spans]).negate(),up[spans],tangent[spans]);
    tail.quaternion.setFromRotationMatrix(pose);
    tail.rotateZ(.55*Math.sin(3*t)); tail.rotateY(.37*Math.cos(t*4));
    if(state.shy>0) {
      // The tucked plume comes up like a fan across the muzzle.
      tail.rotateX(-1.25*state.shy);
    }
    tail.scale.setScalar(unit*1.62);
    return points;
  };
}

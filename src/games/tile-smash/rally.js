import { Vector3, MathUtils } from 'three';
import { makeStage, advance, strike, tickStage, sweepStage, WALL, BACK } from './formations.js';
import { aim, avoidHead, collidingTile, contactTime, intercept, palm, track, RADIUS, SUPER } from './physics.js';

const { clamp, smoothstep } = MathUtils;
const ease = t => smoothstep(t,0,1);

export function makeRally(width, height, glassZ, fx, eye = 1.35) {
  const s = makeStage(width, height, eye);
  const left = palm('left'), right = palm('right');
  const head = new Vector3(0,.16,eye);
  const b = {
    p: new Vector3(0,0,-1.27), prev: new Vector3(), v: new Vector3(),
    r: RADIUS, charge: 0, surge: 0, power: 0,
  };
  const state = { phase: 'opening', time: 0, clock: 0, stage: s, orb: b, left, right, head, returns: 0 };
  const start = new Vector3(), target = new Vector3(), gate = new Vector3(), shot = new Vector3();
  const wave = new Vector3();
  state.wave = wave;
  let selected = left, duration = 0, pause = '', lastSide = 0, nextMiss = 0;
  function enter(phase) {
    state.phase = phase;
    state.time = 0;
    start.copy(b.p);
  }
  function choose(r) {
    if (!selected.valid || (left.valid && right.valid)) {
      selected = left.valid && (!right.valid || lastSide > 0) ? left : right;
    }
    intercept(target, state, selected, r);
  }
  function doorway(from, to) {
    const k = -from.z / (to.z-from.z || 1);
    gate.lerpVectors(from,to,k);
    const inset = Math.min(b.r+.02, height*.41, width*.41);
    gate.x = clamp(gate.x, inset-width*.5, width*.5-inset);
    gate.y = clamp(gate.y, inset-height*.5, height*.5-inset);
    gate.z = 0;
  }
  function approach(superShot) {
    choose(superShot ? SUPER : RADIUS);
    enter(superShot ? 'charge' : 'incoming');
    doorway(start,target);
    duration = Math.max(.35, -start.z / (superShot ? 2.45 : 2.75));
    fx.sound(superShot ? 'charge' : 'serve', target.x);
  }
  function flyIn(dt) {
    const charged = state.phase === 'charge';
    const t = state.time;
    if (t < duration) {
      const f = t/duration;
      b.p.lerpVectors(start,gate,f);
      if (charged) {
        b.charge = ease(f);
        b.r = RADIUS + (Math.min(SUPER, height*.37, width*.37)-RADIUS)*ease((f-.36)/.64);
      }
      // A return through the back of the formation can dislodge a tile.
      if (!charged && b.prev.z < WALL) {
        const tile = collidingTile(s,b);
        if (tile) strike(s,tile,fx,b.p,b.v);
      }
    } else {
      const roomTime = Math.max(.43, target.z/(charged ? .74 : 1.05));
      const f = Math.min(1,(t-duration)/roomTime);
      b.p.lerpVectors(gate,target, f*(1.45-.45*f));
      if (charged) b.r += (SUPER-b.r)*Math.min(1,dt*9);
      if (f === 1) {
        enter(charged ? 'ready' : 'recover');
        nextMiss = .26;
      }
    }
    avoidHead(b,head);
    b.v.subVectors(b.p,b.prev).divideScalar(dt);
  }
  function hover(dt) {
    const ready = state.phase === 'ready';
    if (!selected.valid) selected = left.valid ? left : right;
    intercept(target,state,selected,b.r);
    if (ready) {
      target.y += .018*Math.sin(state.time*4);
      b.r += (SUPER-b.r)*Math.min(1,dt*9);
    } else if (state.time > nextMiss) {
      fx.sound('recover', b.p.x);
      nextMiss += 2.6;
    }
    if (!ready) {
      const a = state.time * 4.6;
      target.x += .07*Math.sin(a);
      target.z -= .125*(1-Math.cos(a));
      target.y += .045*Math.sin(a*2);
    }
    b.p.lerp(target,1-Math.exp(-dt*5));
    avoidHead(b,head);
    b.v.set(0,0,1);
  }
  function contact(a,z) {
    if (b.p.z < .005) return;
    const l = contactTime(b,left,a,z), r = contactTime(b,right,a,z);
    if (!Number.isFinite(Math.min(l,r))) return;
    const h = l <= r ? left : right;
    const superShot = b.charge > .99;
    h.pulse = .19;
    h.contact.copy(b.p).sub(h.p).clampLength(0,.06).add(h.p);
    lastSide = h === left ? -1 : 1;
    state.returns++;
    b.surge = .25;
    b.power = superShot ? 1 : smoothstep(-h.v.z,.035,.43);
    if (superShot) shot.set(0,0,WALL);
    else {
      aim(shot,s,b,h);
      s.shots++;
    }
    doorway(b.p,shot);
    // On very wide/short openings the sill can deflect the return. Bias
    // repeated neutral misses by at most one gentle angular step from the gate.
    if (!superShot && s.revealed && s.failed >= 2 && Math.abs(h.n.z) > .97 && h.v.lengthSq()<.06) {
      const k = WALL/s.star.z;
      const dx = gate.x + (s.star.x-gate.x)*k - shot.x;
      const dy = gate.y + (s.star.y-gate.y)*k - shot.y;
      const f = Math.min(.67, .19/(Math.hypot(dx,dy)||1));
      shot.x += dx*f;
      shot.y += dy*f;
    }
    b.v.subVectors(shot,gate).normalize().multiplyScalar(4.45+b.power*.95);
    enter(superShot ? 'launch' : 'return');
    fx.sound(superShot ? 'super' : b.power > .48 ? 'smash' : 'touch', b.p.x);
  }
  function collision(tile) {
    strike(s,tile,fx,b.p,b.v);
    // One nearby seam opens for a light push, or after several missed shots.
    if (b.power > .46 || s.failed >= 2 || s.shots > 7) {
      let best = Infinity, neighbor;
      for (const t of s.tiles) {
        if (!t.alive || t.crack || t.z !== tile.z) continue;
        const d = ((t.x-b.p.x)/s.dx)**2 + ((t.y-b.p.y)/s.dy)**2;
        if (d < best && d < 2.35) { best = d; neighbor = t; }
      }
      if (neighbor) neighbor.delay = Math.min(.062,neighbor.delay);
    }
    s.failed = 0;
    b.surge = .12;
    approach(false);
  }
  function arena(dt) {
    const p = b.p, v = b.v;
    if (p.z > 0) {
      const f = Math.min(1,state.time*3.8/Math.max(.001,start.z));
      p.lerpVectors(start,gate,f);
      if (f === 1 && state.phase === 'return') enter('arena');
      return;
    }
    p.addScaledVector(v,dt);
    if (state.phase === 'launch') {
      if (p.z <= WALL+.14) {
        wave.copy(p);
        sweepStage(s,p);
        fx.sound('wave',p.x);
        enter('wave');
      }
      return;
    }
    const side = s.half-b.r, top = s.roof-b.r;
    if (Math.abs(p.x) > side || Math.abs(p.y) > top) {
      if (Math.abs(p.x) > side) { v.x *= -1; p.x = clamp(p.x,-side,side); }
      if (Math.abs(p.y) > top) { v.y *= -1; p.y = clamp(p.y,-top,top); }
      fx.sound('bank',p.x);
    }
    const hit = collidingTile(s,b);
    if (hit) { collision(hit); return; }
    const star = s.star;
    const extra = Math.min(.54,s.failed*.1+Math.max(0,s.shots-6)*.045);
    if (Math.abs(p.z-star.z) <= b.r+.05 &&
        Math.hypot(p.x-star.x,p.y-star.y) < star.r*(.83+extra)+b.r) {
      enter('press');
      fx.sound('press',star.x);
    } else if (p.z <= BACK+b.r) {
      s.failed++;
      fx.sound('bank',p.x);
      approach(false);
    }
  }
  function step(dt,a,z) {
    state.time += dt;
    state.clock += dt;
    const t = state.time;
    tickStage(s,dt,fx);
    b.prev.copy(b.p);
    b.surge = Math.max(0,b.surge-dt);
    switch (state.phase) {
      case 'opening':
        if (t > .18) { enter('assemble'); fx.sound('assemble'); }
        break;
      case 'assemble':
        if (t > .49) { enter('serve'); fx.sound('ignite'); }
        break;
      case 'serve':
        if (t > .26) approach(false);
        break;
      case 'incoming': case 'charge':
        flyIn(dt);
        if (state.phase !== 'charge' || b.p.z > .04) contact(a,z);
        break;
      case 'ready': case 'recover':
        hover(dt);
        contact(a,z);
        break;
      case 'return': case 'arena': case 'launch': arena(dt); break;
      case 'press':
        if (t >= .24) approach(true);
        break;
      case 'wave':
        b.p.z = start.z - .88*ease(t/.57);
        b.charge = 1-ease(t/.68);
        b.r = RADIUS + (SUPER-RADIUS)*b.charge;
        if (t > .69 && !s.remaining) {
          enter('celebrate');
          fx.sound('collapse');
          fx.sound('cheer');
        }
        break;
      case 'celebrate':
        b.p.lerpVectors(start,shot.set(0,0,-1.27),ease(t/1.06));
        if (t > 1.12) {
          advance(s);
          enter('opening');
          fx.sound('power');
        }
        break;
    }
    avoidHead(b,head);
  }
  function update(delta,hands = [], stale = false) {
    if (!(delta > 0) || state.phase === 'disposed') return;
    const dt = Math.min(.055,delta);
    track(left,hands,dt,glassZ,stale || delta > .12);
    track(right,hands,dt,glassZ,stale || delta > .12);
    const tracked = left.ready || right.ready;
    if (!tracked && ['incoming','recover','charge','ready','serve'].includes(state.phase)) {
      pause = state.phase;
      state.phase = 'waiting';
    }
    if (state.phase === 'waiting') {
      avoidHead(b,head);
      if (!tracked) return;
      state.phase = pause;
      if (pause === 'incoming' || pause === 'charge') {
        if (b.p.z >= 0) enter(pause === 'charge' ? 'ready' : 'recover');
        else approach(pause === 'charge');
      }
    }
    const n = Math.ceil(dt*144);
    for (let i=0; i<n; i++) step(dt/n,i/n,(i+1)/n);
  }
  return { state, update };
}

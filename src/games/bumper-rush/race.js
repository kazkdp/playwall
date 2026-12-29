import { clamp } from './steering.js';
import { climb, fly, resetFlight } from './flight.js';
import { award, bump, driving, interrupt, resetRewards } from './rewards.js';
import { clearance } from './obstacles.js';
import { steerAI, response } from './rivals.js';
import { course, ITEMS } from './course.js';

const SPEED = [.86,.93,1,1.07];
export const PULSE = .54;
export const GUARD = 8;
export const GUM = 1.35;
export const CHARGE = 12;
export const GRID = [0, -1, 0, 1, -1, 1];
export const START = [0, .118, .35, .118, -.17, -.17];
export const REBOUND = .42;
export const ZAP = .78, SHOT = .28, PICKUP = .42;
export const SPIN = .89;
export const LIMIT = 1.13;
export const PAD = .91;
const LEAD = 1;
// Match the rounded rectangles of the new skirts. X is in lanes, Z in metres.
// Allow a few millimetres of overlap for the rubber to compress.
const WIDTH = .158/.235, LENGTH = .174;

export function race(emit) {
  const cars = GRID.map(() => ({ x: 0, d: 0, vx: 0, speed: 0, boost: 0, kick: 0, aim: 0, next: 0, cooldown: 0, bounce: 0, side: 0, fore: 0, stun: 0, jump: 0 }));
  const player = cars[0];
  const s = { cars, heat:0, trophies:0, lap:0 };
  let rows;

  function grid() {
    const route = course(s.heat,s.lap);
    rows = route.rows;
    Object.assign(s,{
      rows, count:rows.length, gates:route.gates, length:route.gates.at(-1),
      phase:'grid', age:0, sector:0, checkpoint:0, speed:SPEED[s.heat], light:-1, rank:4,
      spin:0, gum:0, charge:0, item:null, pickup:0, guard:0, block:0, pulse:0, pulseX:0, target:1, shot:0, victim:0,
      hits:0, boosts:0, jumps:0, pickups:0, sprint:0, photo:false, elapsed:0,
    });
    resetRewards(s);
    for (let i = 0; i < cars.length; i++) {
      const c = cars[i];
      c.d = START[i];
      c.x = c.aim = GRID[i];
      c.vx = c.kick = c.next = c.speed = c.boost = c.cooldown = c.bounce = c.stun = c.side = c.fore = 0;
      c.decision=c.look=c.cheer=c.steer=0;
      c.cheerDuration=.64;
      c.ahead=START[i]>.05;
      c.crossed=Infinity;
      resetFlight(c);
    }
  }

  function drive(c, i, dt, turn) {
    const r = c.next < s.count ? rows[c.next] : null;
    c.boost = Math.max(0, c.boost - dt);
    if (fly(c,dt) && !i) {
      emit('land');
      if (s.straight>=.13) {
        c.boost+=.48;
        s.perfects++;
        award(s,'PERFECT');
        emit('perfect');
      }
    }
    c.cooldown = Math.max(0, c.cooldown - dt);
    c.bounce = Math.max(0,c.bounce-dt);
    c.stun = Math.max(0,c.stun-dt);
    c.kick *= Math.exp(-7 * dt);
    let pace = 1;
    if (i) {
      steerAI(s,c,i,r);
      const gap = player.d - c.d;
      // Form a queue before narrow gates. Being alongside a bumper means
      // conceding a little road, never steering through the barrel.
      if (r && r.mask && r.d - c.d < .65) {
        for (let j=0;j<cars.length;j++) {
          const other = cars[j], ahead = other.d - c.d;
          if (j === i || ahead < 0 || ahead >= .155) continue;
          const lane = j ? other.aim : other.x;
          if (Math.abs(lane - c.aim) < .6) pace = Math.min(pace, .82);
        }
      }
      const chase = clamp(gap * (gap<0 ? .045 : .20), -.04, .24) * clamp((s.length-player.d)/8,0,1);
      pace += chase + .068 * Math.sin(c.d * .8 + i * 2) +
        (i === LEAD ? .041 + .003 * s.heat : i === 2 ? .028 : .006);
      if (c.boost) pace += i === LEAD ? .35 : .30;
    } else {
      c.aim = turn * LIMIT;
      pace+=s.draft*.085;
      if (c.boost) pace += .43;
      if (s.gum) pace *= .54;
      if (s.spin) pace = .24;
    }
    if (c.stun) pace *= .36;
    c.speed += (pace * s.speed - c.speed) * (1 - Math.exp(-12 * dt));
    const old = c.x;
    c.x = clamp(old + (c.aim - old) * (1 - Math.exp(-(i ? response(i) : 16) * dt)) + c.kick * dt, -LIMIT, LIMIT);
    c.d += c.speed * dt;
    if (i) clearGate(c);
    if (r?.reward==='ramp' && (i || !s.spin)) climb(c,r);
    c.vx = (c.x - old) / dt;
    const prev=rows[c.next-1];
    if (!i && prev?.ring && c.d>=prev.ring && c.before<prev.ring &&
        c.jump && c.lift>.13 && Math.abs(c.x-prev.pad)<.36) {
      prev.collected=true;
      s.rings++;
      c.boost+=.38;
      award(s,'GOLD RING',.25);
      emit('ring');
    }
    if (!r || c.d < r.d) return;
    c.next++;
    const gap=!i && r.hazard && !c.jump ? clearance(r,s.age,c.x) : Infinity;
    if (gap<0) {
      r.struckAt=s.age;
      r.hit=true;
      if (s.guard) {
        s.guard=0;
        s.block=.34;
        emit('block');
        return;
      }
      s.hits++;
      interrupt(s);
      c.boost=0;
      if (r.hazard==='gum') {
        s.gum=GUM;
      } else if (r.hazard==='glove' || r.hazard==='hammer' || r.hazard==='puncher') {
        c.kick=(r.blocked ? -r.blocked : c.x>=0 ? 1 : -1)*17;
        c.bounce=REBOUND;
        c.side=Math.sign(c.kick);
        c.fore=-.35;
        c.speed*=.36;
      } else if (r.hazard==='cones' || r.hazard==='ball') {
        c.speed*=r.hazard==='ball' ? .43 : .15;
        c.bounce=REBOUND;
        c.side=Math.sign(c.x-r.blocked);
        c.fore=-1;
      } else {
        s.spin=SPIN;
      }
      emit(r.hazard);
      return;
    }
    if (!s.spin && gap<.047) {
      s.misses++;
      award(s,'NEAR MISS',.16);
      emit('miss');
    }
    if (Math.abs(r.pad-c.x) > .52 || (!i && s.spin)) return;
    if (r.reward==='strip' || r.reward==='ramp') {
      const ramp = r.reward==='ramp';
      if (ramp && !c.jump) return;
      c.boost = Math.max(c.boost, i ? .65 : ramp ? 1.16 : PAD);
      if (!i) {
        s.gum=0;
        s.boosts++;
        if (ramp) s.jumps++;
        emit(ramp?'jump':'boost');
      }
    } else if (!i && ITEMS.includes(r.reward) && !s.item) {
      s.item=r.reward;
      s.pickup=PICKUP;
      s.pickups++;
      emit('pickup');
    }
  }

  function clearGate(c) {
    if (c.climb) return;
    for (let j = Math.max(0,c.next-1); j <= c.next && j < s.count; j++) {
      const row = rows[j];
      if (row.mask && Math.abs(c.d-row.d) < .16) {
        c.x = clamp(c.x,c.aim-.20,c.aim+.20);
      }
    }
  }

  function contacts(impact) {
    for (let i = 0; i < cars.length; i++) {
      const a = cars[i];
      for (let j = i + 1; j < cars.length; j++) {
        const b = cars[j], dx = a.x - b.x, dz = Math.abs(a.d-b.d)/LENGTH;
        if (dz>=1 || Math.abs(dx)>=WIDTH) continue;
        const overlap=WIDTH*Math.cbrt(1-dz*dz*dz)-Math.abs(dx);
        if (overlap<=0) continue;
        // Compare the physical heights of the skirts, including the climb.
        if (Math.abs(a.lift-b.lift)>.136) continue;
        const sign = dx >= 0 ? 1 : -1;
        if (impact && !i && !b.cooldown && !s.spin) {
          // One spring response per contact. Boost adds punch, never hand speed.
          const punch = a.boost ? 1.3 : 1;
          a.kick = sign * 3;
          b.kick = -sign * 8 * punch;
          b.speed *= .78;
          a.bounce = b.bounce = REBOUND;
          a.side = sign;
          b.side = -sign;
          // Signed longitudinal component of the contact normal. A nose
          // strike loads the front skirt, the opposite car takes a rear hit.
          a.fore = (a.d-b.d)/LENGTH;
          b.fore = -a.fore;
          b.cooldown = 1.15;
          bump(s,j);
          emit('rub', sign, j);
        }
        // Resolve overlap, with most of the deflection taken by the rival.
        const share = a.climb ? 0 : b.climb ? 1 : i ? .5 : .15;
        if (!b.climb) b.x = clamp(b.x - sign * overlap * (1 - share), -LIMIT, LIMIT);
        a.x = clamp(a.x + sign * overlap * share, -LIMIT, LIMIT);
        clearGate(b);
        if (i) clearGate(a);
        // The rail or a narrow gate can prevent lateral separation.
        const separation = Math.abs(a.x-b.x)/WIDTH;
        if (separation < 1) {
          const distance = LENGTH*Math.cbrt(1-separation**3);
          if (Math.abs(b.d-a.d) < distance) {
            if (i && a.d < b.d) a.d = b.d-distance;
            else b.d = a.d + (b.d > a.d ? distance : -distance);
          }
        }
      }
    }
  }

  function drivers(dt) {
    for (let i=0;i<cars.length;i++) {
      const c=cars[i];
      c.cheer=Math.max(0,c.cheer-dt);
      if (i) {
        // Wait for the bumper to clear before celebrating. A little hysteresis
        // prevents frantic waves when two cars trade inches at the line.
        const gap=c.d-player.d;
        if (s.age>1 && Math.abs(gap)>.095 && c.ahead!==(gap>0)) {
          c.ahead=gap>0;
          const winner=gap>0 ? c : player;
          if (!winner.cheer && !winner.stun && !s.spin) winner.cheer=.64;
        }
      }
      const other=i ? player : cars[s.target];
      const dx=c.x-other.x;
      const glance=Math.abs(c.d-other.d)<.32 && Math.abs(dx)>.25 ? Math.sign(dx)*.76 : 0;
      c.look+=(glance-c.look)*(1-Math.exp(-9*dt));
      const steer=i ? clamp(c.aim-c.x,-1,1) : c.aim/LIMIT;
      c.steer+=(steer-c.steer)*(1-Math.exp(-16*dt));
    }
  }

  function aim() {
    // Nearest rival in either direction. A small margin keeps the indicator
    // steady while opponents trade places.
    let best = Infinity;
    for (let i=1; i<cars.length; i++) {
      const c = cars[i];
      const range = Math.hypot(c.d-player.d, (c.x-player.x)*.235);
      const cost = range + (c.stun ? 2 : 0) - (i===s.target ? .06 : 0);
      if (cost < best) { best = cost; s.target = i; }
    }
  }

  function useButtons(wheel) {
    if (s.spin) return;
    // The hub is a rechargeable engine control. Only the side button stores loot.
    if (wheel.boost && s.charge>=1) {
      s.charge=0;
      s.gum=0;
      player.boost = Math.max(PAD,player.boost) + .82;
      emit('turbo');
    }
    if (!wheel.fire || !s.item) return;
    const item=s.item;
    s.item=null;
    s.pickup=0;
    if (item==='zap') {
      s.victim=s.target;
      const c=cars[s.victim];
      c.stun=ZAP;
      c.boost=0;
      s.shot=SHOT;
      emit('zap',0,s.victim);
    } else if (item==='guard') {
      s.guard=GUARD;
      s.gum=0;
      emit('guard');
    } else if (item==='pulse') {
      s.pulse=PULSE;
      s.pulseX=player.x;
      for (let i=1;i<cars.length;i++) {
        const c=cars[i], dx=c.x-player.x;
        if (Math.hypot(c.d-player.d,dx*.235)>.95) continue;
        c.side=dx>=0 ? 1 : -1;
        c.fore=0;
        c.bounce=REBOUND;
        c.kick=c.side*15;
        c.speed*=.3;
        c.boost=0;
        c.cooldown=.45;
      }
      emit('pulse');
    }
  }

  function tick(dt, turn) {
    // Keep physical hand tracking and the post-race timer in real time.
    // Slow every racer equally for the last fraction of a metre.
    if (s.phase==='racing' && player.d>=s.length-.26) {
      s.photo=true;
      dt*=.28;
    }
    s.elapsed+=dt;
    s.age += dt;
    s.block = Math.max(0,s.block-dt);
    s.pickup = Math.max(0,s.pickup-dt);
    s.shot = Math.max(0,s.shot-dt);
    s.pulse = Math.max(0,s.pulse-dt);
    s.guard = Math.max(0,s.guard-dt);
    s.gum = Math.max(0,s.gum-dt);
    s.checkpoint = Math.max(0,s.checkpoint-dt);
    if (s.phase === 'finish') {
      for (const c of cars) {
        // Roll over the stripe together after the result has been locked.
        if (s.age<1.15) c.d+=c.speed*dt*.24*(1-s.age/1.15);
        c.boost=Math.max(0,c.boost-dt);
        c.cheer=Math.max(0,c.cheer-dt);
        c.steer*=Math.exp(-6*dt);
        c.look*=Math.exp(-6*dt);
        c.vx*=Math.exp(-6*dt);
        fly(c,dt);
        c.stun = Math.max(0,c.stun-dt);
        c.bounce = Math.max(0,c.bounce-dt);
      }
      if (s.age >= 2.1) {
        if (s.rank === 1) {
          s.heat = Math.min(3, s.heat + 1);
          s.lap++;
        }
        grid();
      }
      return;
    }
    if (s.phase === 'countdown') {
      const light = Math.min(2, Math.floor(s.age / .68));
      if (s.light !== light) {
        s.light = light;
        emit(light === 2 ? 'go' : 'beep');
      }
      if (light !== 2) return;
      s.phase = 'racing';
      s.age = 0;
    }
    if (s.phase !== 'racing') return;
    s.spin = Math.max(0, s.spin - dt);
    s.charge=Math.min(1,s.charge+dt/CHARGE);
    driving(s,turn,dt);
    if (s.sector<2 && player.d>=s.gates[s.sector]) {
      s.sector++;
      s.checkpoint=1.5;
      emit('checkpoint');
    }
    // Ease up the pace through both flying checkpoints.
    s.sprint=clamp((player.d-s.length+6)/2,0,1);
    const targetSpeed=SPEED[s.heat]*(1+s.sector*.12+.14*s.sprint);
    s.speed+=(targetSpeed-s.speed)*(1-Math.exp(-dt*1.6));
    for (let i=0;i<cars.length;i++) {
      const c=cars[i];
      c.before=c.d;
      drive(c,i,dt,turn);
    }
    contacts(true);
    // A deflected rival may have displaced a neighbour against the rail.
    contacts(false);
    aim();
    drivers(dt);
    s.rank = 1;
    // Interpolate crossing times so two cars within the same tick are
    // ranked by the instant they crossed, even if a bumper rebounds.
    for (const c of cars) {
      if (c.crossed===Infinity && c.d>=s.length) {
        c.crossed=s.age-dt*clamp((c.d-s.length)/Math.max(.00001,c.d-c.before),0,1);
      }
    }
    for (let i=1;i<cars.length;i++) {
      const c=cars[i];
      if (c.crossed<player.crossed || (player.crossed===Infinity && c.d>player.d)) s.rank++;
    }
    if (player.d >= s.length) {
      s.phase = 'finish';
      if (s.rank===1) player.cheer=player.cheerDuration=1.5;
      s.age = 0;
      if (s.rank === 1) s.trophies = Math.min(3, s.heat + 1);
      emit(s.rank === 1 ? 'win' : 'lose');
    }
  }
  grid();
  s.update = (dt, wheel) => {
    s.elapsed=0;
    if (wheel.tracked === false && (s.phase === 'countdown' || s.phase === 'racing')) return;
    if (s.phase === 'racing') useButtons(wheel);
    if (s.phase === 'grid' && wheel.touch) { s.phase = 'countdown'; s.age = 0; }
    const steps = Math.ceil(dt * 90);
    for (let i = 0; i < steps; i++) tick(dt / steps, wheel.drive);
  };
  return s;
}

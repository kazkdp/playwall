import { PATCHES, RUN, section } from './route.js';
import { clamp } from './steering.js';
import { launch, climb, fly, resetFlight } from './flight.js';
import { award, bump, driving, interrupt, resetRewards } from './rewards.js';
import { advanceToys, encounter } from './encounters.js';
import { clearance } from './obstacles.js';
import { steerAI, response } from './rivals.js';
import { course, ITEMS } from './course.js';

import { incoming, equipment, fire, flatten, knock, resetArsenal, shield } from './arsenal.js';
const SPEED = [.86,.93,1,1.07];
export const GUM = 1.35;
export const CHARGE = 12;
export const GRID = [0, -1, 0, 1, -1, 1];
export const START = [0, .118, .35, .118, -.17, -.17];
export const REBOUND = .42;
export const PICKUP = .42;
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
  const s = { cars, heat:0, trophies:0, lap:0, round:0 };
  let rows;

  function grid() {
    const route = course(s.heat,s.lap,s.round);
    rows = route.rows;
    Object.assign(s,{
      rows, count:rows.length, gates:route.gates, length:route.gates.at(-1),
      phase:'grid', age:0, sector:0, checkpoint:0, speed:SPEED[s.heat], light:-1, rank:4,
      spin:0, gum:0, charge:0, item:null, pickup:0, target:1,
      splatter:0, stain:null, tyre:null, jelly:0,
      railSide:0,railAt:0,railTime:0,railReady:true,
      hits:0, boosts:0, jumps:0, pickups:0, sprint:0, photo:false, elapsed:0,
    });
    resetRewards(s);
    resetArsenal(s);
    for (let i = 0; i < cars.length; i++) {
      const c = cars[i];
      c.d = START[i];
      c.x = c.aim = GRID[i];
      c.vx = c.kick = c.next = c.speed = c.boost = c.cooldown = c.bounce = c.stun = c.side = c.fore = 0;
      c.flat=0;
      c.super=c.surge=c.drag=c.wind=0;
      c.decision=c.look=c.cheer=c.steer=0;
      c.cheerDuration=.64;
      c.ahead=START[i]>.05;
      c.crossed=Infinity;
      resetFlight(c);
    }
  }

  function drive(c, i, dt, turn) {
    const r = c.next < s.count ? rows[c.next] : null;
    c.flat=Math.max(0,c.flat-dt);
    c.boost = Math.max(0, c.boost - dt);
    c.super=Math.min(c.boost,Math.max(0,c.super-dt));
    c.surge=Math.max(0,c.surge-dt);
    c.wind=Math.max(0,c.wind-dt);
    c.drag=Math.max(0,c.drag-dt);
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
      // Rivals spend a short catch-up burst in open road. Let the player
      // escape during a boost, and leave the final sprint entirely to pace.
      const close=clamp((s.length-player.d-2)/5,0,1);
      const offset=i===LEAD ? .28 : i===2 ? .08 : -.14*i;
      const chase=clamp((gap+offset)*(gap>0 ? .83 : .12),-.07,player.boost ? .27 : .62)*close;
      pace += chase + .068 * Math.sin(c.d * .8 + i * 2) +
        (i === LEAD ? .041 + .003 * s.heat : i === 2 ? .028 : .006);
      if (c.boost) pace += i === LEAD ? .48 : .44;
    } else {
      c.aim = turn * LIMIT;
      pace+=s.draft*.085;
      if (c.boost) pace=c.super ? 2.1 : 1.6;
      if (c.drag) pace=.6;
      if (s.gum) pace *= .54;
      if (s.spin) pace = .24;
    }
    if (c.chicken || c.soap) {
      c.kick+=dt*72*Math.sin(s.age*(c.chicken?15:9));
      pace*=.63;
    }
    if (i && c.drag) pace*=.56;
    if (c.bubble) pace=.21;
    if (c.stun || c.flat>.26) pace *= .36;
    c.speed += (pace * s.speed - c.speed) * (1 - Math.exp(-12 * dt));
    const old = c.x;
    c.x = clamp(old + (c.aim - old) * (1 - Math.exp(-(i ? response(i) : 16) * dt)) + c.kick * dt, -LIMIT, LIMIT);
    c.d += c.speed * dt;
    if (i) clearGate(c);
    if (r?.reward==='ramp' && (i || !s.spin)) climb(c,r);
    c.vx = (c.x - old) / dt;
    const prev=rows[c.next-1];
    if (!i && prev?.ring && c.d>=prev.ring && c.before<prev.ring &&
        c.jump && c.trick===prev.kind && c.lift>.13 && Math.abs(c.x-prev.pad)<.36) {
      prev.collected=true;
      s.rings++;
      c.boost+=.38;
      award(s,'GOLD RING',.25);
      emit('ring');
    }
    if (!i && prev?.kind==='monster' && c.before<prev.d+.88 && c.d>=prev.d+.88 &&
        c.lift<.08 && Math.abs(c.x-prev.pad)<.57) {
      prev.broken=true;
      if (!shield(s,emit) && !c.boost) {
        c.speed*=.3;
        c.drag=.5;
        s.hits++;
        interrupt(s);
      }
      emit('smash');
    }
    if (!r || c.d < r.d) return;
    c.next++;
    if (!i && c.jump && r.reward==='ramp' && c.trick!==r.kind) return;
    const gap=!i && r.hazard && !c.jump ? clearance(r,s.age,c.x) : Infinity;
    if (gap<0) {
      encounter(s,r,emit);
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
      if (!i && !ramp && c.boost>0) {
        c.super=1.17;
        award(s,'SUPER!');
        emit('super');
      }
      c.surge=.34;
      c.drag=0;
      c.boost = Math.max(c.boost,c.super, i ? .65 : ramp ? 1.16 : PAD);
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
        const armored=!i && (s.armor || s.monster);
        const scale=armored ? 1.32 : 1;
        if (dz>=scale || Math.abs(dx)>=WIDTH*scale || a.bubble || b.bubble) continue;
        const overlap=WIDTH*scale*Math.cbrt(1-(dz/scale)**3)-Math.abs(dx);
        if (overlap<=0) continue;
        // Compare the physical heights of the skirts, including the climb.
        const diff=a.lift-b.lift;
        if (!i && impact && !b.flat && a.jump && a.jump<a.airtime*.45 &&
            !b.jump && diff>.086 && diff<.145 && Math.abs(dx)<.5 && dz<.82) {
          flatten(b);
          launch(a,'bounce',.46,.54);
          award(s,'SQUASH!',.18);
          emit('squash',0,j);
          continue;
        }
        if (Math.abs(diff)>.136 || a.flat>.28 || b.flat>.28) continue;
        const sign = dx >= 0 ? 1 : -1;
        if (impact && !i && !b.cooldown && !s.spin) {
          // One spring response per contact. Boost adds punch, never hand speed.
          if (armored) {
            knock(b,-sign,22);
            if (s.monster) flatten(b);
            shield(s,emit);
            bump(s,j);
            continue;
          }
          const punch = a.super ? 1.8 : a.boost ? 1.3 : 1;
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
        if (player.boost && gap<=0 && c.before>player.before && Math.abs(c.x-player.x)<1.25) c.wind=.45;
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
      if (player.boost) {
        player.super=1.2;
        award(s,'SUPER!');
        emit('super');
      }
      player.surge=.34;
      player.drag=0;
      player.boost = Math.max(PAD,player.boost) + .82;
      emit('turbo');
    }
    if (wheel.fire) fire(s,emit);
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
    equipment(s,dt,emit);
    s.pickup = Math.max(0,s.pickup-dt);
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
        s.round++;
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
    advanceToys(s,dt,emit);
    incoming(s,dt,emit);
    if (s.sector<2 && player.d>=s.gates[s.sector]) {
      s.sector++;
      s.checkpoint=1.5;
      emit('checkpoint');
    }
    // Ease up the pace through both flying checkpoints.
    s.sprint=clamp((player.d-s.length+6)/2,0,1);
    const drop=section(player.d*RUN/s.length,PATCHES.drop,.84);
    const targetSpeed=SPEED[s.heat]*(1+s.sector*.12+.14*s.sprint+.068*drop);
    s.speed+=(targetSpeed-s.speed)*(1-Math.exp(-dt*1.6));
    for (let i=0;i<cars.length;i++) {
      const c=cars[i];
      c.before=c.d;
      drive(c,i,dt,turn);
    }
    contacts(true);
    // A deflected rival may have displaced a neighbour against the rail.
    contacts(false);
    // Keep an enlarged skirt inside the rails. The ring is soft enough to
    // flex against a curb, while the metal body still clears it.
    const reach=s.tube ? .83 : LIMIT-.19*player.inflate;
    player.x=clamp(player.x,-reach,reach);
    s.railTime=Math.max(0,s.railTime-dt);
    // A hard shove or a deliberate trip to full lock flexes the bumper once.
    // Holding the rim there must not produce a repeated rattle.
    if (Math.abs(player.x)<reach-.16 && !s.railTime) s.railReady=true;
    if (s.railReady && Math.abs(player.x)>LIMIT-.014 && !player.jump && !player.climb) {
      s.railReady=false;
      s.railTime=.38;
      s.railAt=player.d;
      s.railSide=Math.sign(player.x);
      player.side=-s.railSide;
      player.fore=0;
      player.kick=-s.railSide*3.3;
      player.bounce=REBOUND;
      emit('rail');
    }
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
      s.incoming=null;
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

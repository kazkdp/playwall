import { arena, point, follow, aimFor, cast, advance, canCatch, divert, mix, clamp } from './flight.js';
import { formation, updateSquad, contacts } from './encounters.js';

// IWSDK supplies the select edges and paired poses. The stock 7 cm
// OneHandGrabbable can't catch at a distance or steer after release.
const grip = h => h?.shape?.tip ?? h;
const sign = id => id === 'left' ? -1 : 1;

export function play(width, height, eye, gate, signal) {
  const state = { phase: 'ready', side: 'right', round: 0, throws: 0, keys: 0, best: 0, catches: 0, loops: 0, blocks: 0 };
  const pose = point(eye.x+.146, eye.y-.231, eye.z-.415);
  let wave = formation(arena(width, height, eye), 0);
  let owner = null, flight = null, preview = null, tilt = 0;
  let absent = 0, hold = 0, push = 0, catchTime = 0, age = 0;

  function event(type, p, count = 0) {
    if (type === 'key') {
      state.keys++;
      state.best = Math.max(count, state.best);
    }
    if (type === 'shield') state.blocks++;
    signal(type, p, count, owner);
  }

  function take(h) {
    owner = h.id;
    state.side = owner;
    absent = hold = push = 0;
    state.phase = 'held';
    const { x, y, z } = grip(h);
    Object.assign(pose, { x, y, z });
  }

  function rest() {
    flight = preview = owner = null;
    state.phase = 'ready';
  }

  function update(dt, hands) {
    age += dt;
    catchTime = Math.max(0, catchTime - dt);
    updateSquad(wave, dt, gate);
    if (wave.rest > 1.45 && !flight) {
      wave = formation(arena(width, height, eye), ++state.round);
      event('wave', gate);
    }
    const active = hands.find(h => h.active || h.start);
    if (!owner && active) { take(active); event('pick', pose); }
    const hand = hands.find(h => h.id === owner);
    const tracked = grip(hand);
    if (flight) {
      // Subdivide for consistent contacts at 72/90 Hz and through hitches.
      const steps = Math.ceil(dt * 120);
      for (let i = 0; i < steps; i++) {
        advance(flight, dt/steps, tracked, hand?.shape?.palm ?? tracked);
        contacts(flight, wave, event);
        Object.assign(pose, flight.p);
        state.phase = flight.mode;
        const other = hands.find(h => h.id !== owner && h.active && canCatch(flight, grip(h), true));
        const catcher = other || (canCatch(flight, tracked, hand?.active) ? hand : null);
        if (catcher) {
          state.catches++;
          event('catch', pose, flight.combo);
          catchTime = .26;
          rest();
          state.side = catcher.id;
          if (catcher.active) take(catcher);
          break;
        }
        if (flight.t >= 1) {
          if (!tracked && flight.loops >= 1) { rest(); break; }
          divert(flight, 'loop', sign(owner));
          state.loops++;
          event('loop', pose);
        }
      }
    } else if (owner) {
      if (!hand) {
        // Losing tracking is never a throw.
        absent += dt;
        if (absent > .24) rest();
      } else if (!hand.active && !hand.start) {
        if (!absent && preview && hold > .045) {
          flight = cast(wave.a, pose, preview.aim, push);
          flight.anchor = preview.anchor;
          preview = null;
          state.phase = 'out';
          state.throws++;
          event('throw', pose);
        } else rest();
      } else {
        absent = 0;
        hold += dt;
        const prevZ = pose.z;
        follow(pose, tracked, 43, dt);
        push = mix(push, clamp((prevZ-pose.z)/Math.max(.001,dt), 0, .4), 1-Math.exp(-17*dt));
        const bank = hand.shape?.normal?.y ?? hand.roll ?? 0;
        tilt = mix(tilt, clamp(bank, -1, 1), hold === dt ? 1 : 1-Math.exp(-16*dt));
        const aim = aimFor(wave.a, eye, pose, sign(owner), tilt, wave.keys, !state.round);
        preview = cast(wave.a, pose, aim, push);
        // Opening the fingers moves the pinch midpoint even on a still
        // hand. Steer from palm displacement and catch at the fingertips.
        if (hand.shape?.palm) preview.anchor = { ...hand.shape.palm };
      }
    } else {
      const near = grip(hands.find(h => h.id === state.side) || hands[0]);
      const perch = point(eye.x + sign(state.side)*.147, eye.y-.235, Math.max(.12, eye.z-.42));
      if (near && near.z < eye.z-.16 && Math.abs(near.x-eye.x) < .53) {
        perch.x = mix(perch.x, near.x, .61);
        perch.y = mix(perch.y, near.y+.055, .66);
        perch.z = mix(perch.z, near.z-.032, .74);
      }
      perch.y += .009*Math.sin(age*2.8);
      follow(pose, perch, catchTime ? 6 : 10, dt);
    }
    state.bend = preview?.curl ?? flight?.curl ?? 0;
    state.phaseTime = flight?.t ?? 0;
    state.formation = wave.kind;
    state.remaining = wave.keys.reduce((n, k) => n + !k.off, 0);
    state.position = pose;
  }
  return {
    update, state, pose,
    get wave() { return wave; }, get flight() { return flight; },
    get preview() { return preview; }, get bank() { return tilt; },
    get catchTime() { return catchTime; },
  };
}

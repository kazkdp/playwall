import { bird, clamp, delivery, launch, sheet, startSpot, STEP, step, winners } from './rink.js';
import { Push } from './push.js';
import { plan } from './rival.js';

export const ease = v => clamp(v) ** 2 * (3 - 2 * clamp(v));
export const WALK = 1.45, THINK = 1.84, CHEER = 3.35, RETURN = 2.8;

export function createMatch(layout, mode, notify = () => {}, random = Math.random) {
  const ice = sheet(mode), push = new Push();
  const state = { board: [], round: 1, phase: '', time: 0, winners: [], layout, ice };
  let accumulator = 0, think, decision;
  function phase(name) {
    state.phase = name; state.time = 0;
    notify(name, state);
  }
  function next() {
    const n = state.board.length, red = (state.round + n) % 2 === 0;
    state.start = startSpot(state.board);
    state.active = bird((n >> 1) + (red ? 3 : 0), red ? 'red' : 'blue', state.start.x, state.start.s);
    state.turn = state.active.team;
    state.target = { x: state.start.x * layout.scale, y: layout.y, z: layout.z - state.start.s * layout.scale };
    state.preview = state.intent = decision = null;
    state.armed = false; push.reset();
    phase('walk');
  }
  function pose(input) {
    const b = state.active;
    state.preview = input && delivery(state.board, state.start, input.angle, input.push, layout.scale);
    const p = state.preview ?? state.start;
    b.x = p.x; b.s = p.s; b.yaw = Math.PI - (p.angle ?? 0);
  }
  function fire(input) {
    pose(input);
    state.board.push(launch(state.active, state.preview));
    state.armed = false; state.preview = null; accumulator = 0;
    phase('slide');
  }
  function hit(a, b, impact, nx, ns) { notify('hit', state, a, b, impact, nx, ns); }
  next();
  return {
    state,
    cancel() { push.reset(); if (state.phase === 'ready') { state.armed = false; pose(null); } },
    update(dt, hands) {
      state.time += dt;
      const t = state.time;
      switch (state.phase) {
        case 'walk':
          if (t >= WALK) {
            if (state.turn === 'red') {
              think = plan(state.board, state.start, ice, state.round, layout.scale, random);
              phase('think');
            } else phase('ready');
          }
          break;
        case 'ready': {
          const input = push.read(dt, hands, state.target, layout.scale);
          if (input) fire(input);
          else { state.armed = push.armed; pose(push.preview); }
          break;
        }
        case 'think':
          decision ??= think();
          if (decision) {
            state.intent = decision.intent;
            pose({ angle: decision.angle + .08 * Math.sin(7 * t) * (1 - ease(t - .32)),
              push: decision.push * ease((t - 1.18) / .66) });
            if (t >= THINK) fire(decision);
          }
          break;
        case 'slide':
          accumulator += dt;
          while (accumulator >= STEP) {
            accumulator -= STEP;
            if (step(state.board, ice, hit)) { phase('settle'); break; }
          }
          break;
        case 'settle':
          if (t > .48) {
            if (state.board.length < 6) next();
            else {
              state.winners = winners(state.board).map(b => b.id);
              phase('cheer');
            }
          }
          break;
        case 'cheer':
          if (t > CHEER) phase('return');
          break;
        case 'return':
          if (t > RETURN) {
            state.round++; state.board.length = state.winners.length = 0; next();
          }
          break;
      }
    },
  };
}

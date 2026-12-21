import { bird, clamp, delivery, launch, sheet, startSpot, STEP, step, winners } from './rink.js';
import { Push } from './push.js';
import { plan } from './rival.js';

export const ease = v => clamp(v) ** 2 * (3 - 2 * clamp(v));
export const WALK = .96, DIVE = .66, CHEER = 3.35, RETURN = 2.8;

export function createMatch(layout, mode, notify = () => {}, random = Math.random) {
  const ice = sheet(mode), push = new Push();
  const state = { board: [], round: 1, phase: '', time: 0, winners: [], layout, ice };
  let accumulator = 0, think, decision;
  function phase(name) {
    state.phase = name; state.time = 0;
    notify(name, state);
  }
  function resetPush() {
    push.reset();
    state.armed = state.committed = false;
    state.preview = null;
  }
  function next() {
    const n = state.board.length, red = (state.round + n) % 2 === 0;
    state.start = startSpot(state.board);
    state.active = bird((n >> 1) + (red ? 3 : 0), red ? 'red' : 'blue', state.start.x, state.start.s);
    state.turn = state.active.team;
    state.target = { x: state.start.x * layout.scale, y: layout.y, z: layout.z - state.start.s * layout.scale };
    state.intent = decision = null;
    resetPush();
    // Red plans while jumping from its bench. Only blue waits for input.
    if (red) think = plan(state.board, state.start, ice, state.round, layout.scale, random);
    phase(red ? 'dive' : 'walk');
  }
  function pose(shot) {
    const b = state.active;
    const p = shot ?? state.start;
    b.x = p.x; b.s = p.s; b.yaw = Math.PI - (p.angle ?? 0);
  }
  function aim(input, fraction = 1) {
    return input && delivery(state.board, state.start, input.angle, input.push * fraction, layout.scale);
  }
  function fire(input) {
    state.board.push(launch(state.active, aim(input)));
    resetPush();
    accumulator = 0;
    phase('slide');
  }
  function hit(a, b, impact, nx, ns) { notify('hit', state, a, b, impact, nx, ns); }
  next();
  return {
    state,
    update(dt, hands, touches, frameGap) {
      state.time += dt;
      const t = state.time;
      switch (state.phase) {
        case 'walk':
          if (t >= WALK) phase('ready');
          break;
        case 'ready': {
          const input = push.read(dt, hands, state.target, layout.scale, touches, frameGap);
          if (input) fire(input);
          else {
            state.armed = push.armed;
            state.preview = aim(push.preview);
            pose(state.preview);
            const wasCommitted = state.committed;
            state.committed = push.committed;
            if (!wasCommitted && state.committed) notify('push', state);
          }
          break;
        }
        case 'dive':
          decision ??= think();
          if (decision) {
            state.intent = decision.intent;
            if (t >= DIVE) fire(decision);
            else {
              // Accelerate through the same delivery as blue, with no aim pause.
              const glide = clamp((t - DIVE + .18) / .18);
              pose(aim(decision, glide * glide));
            }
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
          if (t > (state.board.length === 6 ? .48 : .22)) {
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

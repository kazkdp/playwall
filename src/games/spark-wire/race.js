import { CatmullRomCurve3, Vector3 } from 'three';

export const WIRE = .008;
export const GRIP_Y = -.111, GRIP_Z = .079;
export const SEGMENTS = 512;
const RECOIL = .4, REFIT = .2;
const noHands = [];
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smooth = u => u * u * (3 - 2 * u);

// Keep the play plane fixed after entry. PlaySystem reserves a 22 cm disc
// around the home ring in XY, regardless of how far forward the hand is.
export function layout(width, height, eye) {
  const scale = clamp(Math.min(width / 1.1, height / .66), .81, 1.09);
  const span = .74 * scale;
  return {
    scale, span,
    x: Math.min(0, width / 2 + .045 - .27 - span / 2),
    y: clamp(eye.y - .175, -height / 2 + .22, height / 2 - .11),
    z: clamp(eye.z - .505, .16, .38),
  };
}

// Points in fractions of the span and metres above the sockets. Each end
// has a straight lead so the ring parks squarely against its stop.
const plans = [
  { clearance: .050, speed: .090, nodes: [], bends: [
    [.08, 0], [.23, .077], [.46, -.047], [.68, .085], [.87, -.022], [.94, 0],
  ] },
  { clearance: .041, speed: .130, nodes: [3], bends: [
    [.07, 0], [.21, .125], [.368, -.082], [.55, .153], [.74, -.085], [.884, .042], [.95, 0],
  ] },
  { clearance: .034, speed: .171, nodes: [1, 8], bends: [
    [.055, 0], [.13, .134], [.184, .134], [.214, -.05], [.254, -.106], [.301, -.106], [.37, .008],
    [.455, -.015], [.54, .14], [.6, .14], [.64, -.065], [.717, -.112], [.835, .065], [.94, 0],
  ] },
  { clearance: .028, speed: .212, nodes: [4, 15], bends: [
    [.055, 0], [.125, -.105], [.177, -.105], [.24, -.026], [.3, .145], [.355, .145], [.437, .071],
    [.45, .032], [.407, -.028], [.438, -.063], [.469, -.054], [.523, -.005], [.561, -.013],
    [.61, -.109], [.659, -.109], [.74, .128], [.792, .128], [.874, -.068], [.912, -.068], [.964, 0],
  ] },
];

export function tracks(fit) {
  return plans.map(plan => {
    const points = [new Vector3(-fit.span / 2, 0, 0)];
    for (const [u, y] of plan.bends) points.push(new Vector3((u - .5) * fit.span, y * fit.scale, 0));
    points.push(new Vector3(fit.span / 2, 0, 0));
    const curve = new CatmullRomCurve3(points);
    curve.arcLengthDivisions = SEGMENTS * 4;
    const path = curve.getSpacedPoints(SEGMENTS);
    const length = curve.getLength();
    const nodes = plan.nodes.map(index => {
      // Two successive points of the same height span a rounded crest.
      const crest = points[index + 1].clone();
      if (points[index + 2].y === crest.y) crest.lerp(points[index + 2], .5);
      let best = 0;
      for (let i = 1; i <= SEGMENTS; i++) {
        if (path[i].distanceToSquared(crest) < path[best].distanceToSquared(crest)) best = i;
      }
      return best / SEGMENTS;
    });
    return { path, curve, length, clearance: plan.clearance, speed: plan.speed, nodes };
  });
}

export function at(track, t, out) {
  const f = clamp(t, 0, 1) * SEGMENTS, i = Math.min(SEGMENTS - 1, Math.floor(f));
  return out.copy(track.path[i]).lerp(track.path[i + 1], f - i);
}

export function angle(track, t) {
  const i = Math.round(t * SEGMENTS);
  const a = track.path[Math.max(0, i - 2)], b = track.path[Math.min(SEGMENTS, i + 2)];
  return Math.atan2(b.y - a.y, b.x - a.x);
}

// Project onto segments, not sample points. A bounded arc neighbourhood
// per 3 mm of swept movement keeps adjacent folds from stealing the ring.
function project(s) {
  const track = s.track, path = track.path;
  const reach = Math.ceil(.022 / track.length * SEGMENTS);
  const center = Math.round(s.t * SEGMENTS);
  const end = Math.min(center + reach, SEGMENTS);
  let best = Infinity;
  for (let i = Math.max(0, center - reach); i < end; i++) {
    const a = path[i], b = path[i + 1];
    const dx = b.x - a.x, dy = b.y - a.y;
    const x = s.x - a.x, y = s.y - a.y;
    const u = clamp((x * dx + y * dy) / (dx * dx + dy * dy), 0, 1);
    const d2 = (x - dx * u) ** 2 + (y - dy * u) ** 2;
    if (d2 < best) {
      best = d2;
      s.t = (i + u) / SEGMENTS;
    }
  }
  return Math.sqrt(best);
}

// IWSDK provides selection and joint poses via PlaySystem. The SDK's free
// 6-DOF grab does not support loose fists, fixed depth or shock recoil.
export function race(fit, courses, emit) {
  const s = {
    fit, track: courses[0], course: 0, trophies: 0, master: 0,
    phase: 'ready', time: 0, held: null, t: 0, spark: 0, freeze: 0,
    x: -fit.span / 2, y: 0, warning: 0, spent: 0, missed: 0, refit: 0,
  };
  const point = new Vector3();
  let ox = 0, oy = 0, pinch = false, from = 0, ex = 0, ey = 0;
  function center(t) {
    s.t = t;
    at(s.track, t, point);
    s.x = point.x;
    s.y = point.y;
  }
  function reset() {
    s.phase = 'ready';
    s.held = null;
    s.time = s.freeze = s.spark = s.spent = s.missed = s.refit = s.warning = 0;
    center(0);
  }
  function rebase(p) {
    ox = s.x - p.x;
    oy = s.y - p.y;
  }
  function reachable(p) {
    return p && Math.hypot(p.x - fit.x - s.x, p.y - fit.y - s.y - GRIP_Y,
      p.z - fit.z - GRIP_Z) <= .12;
  }
  function input(hands) {
    if (s.held) {
      for (let i = 0; i < hands.length; i++) {
        const h = hands[i], pose = h.shape;
        if (!h.hand || h.id !== s.held) continue;
        if (!h.active && !(pose?.pinch > .43 || pose?.curl > .27)) break;
        const p = pinch ? pose?.tip : pose?.palm;
        if (p && Number.isFinite(p.x + p.y + p.z)) return p;
        break;
      }
      s.held = null;
    }
    for (let i = 0; i < hands.length; i++) {
      const h = hands[i], pose = h.shape;
      if (!h.hand || !pose) continue;
      const closed = pose.curl >= .46 && reachable(pose.palm);
      const selected = (h.active || pose.pinch >= .7) && reachable(pose.tip);
      if (!closed && !selected) continue;
      // A fist can also put thumb and forefinger together. Keep the same
      // anchor through gesture changes to avoid a jump on the wire.
      pinch = selected && (!closed || pose.curl < .68);
      const p = pinch ? pose.tip : pose.palm;
      s.held = h.id;
      rebase(p);
      if (s.phase === 'ready') {
        s.phase = 'race';
        s.time = 0;
        s.spark = -1.8 * s.track.speed / s.track.length;
      }
      emit('grab');
      return p;
    }
    return null;
  }
  function transition(phase) {
    from = s.t;
    at(s.track, from, point);
    ex = s.x - point.x;
    ey = s.y - point.y;
    s.warning = s.time = 0;
    s.phase = phase;
    if (phase !== 'shock') s.held = null;
    emit(phase);
  }
  function move(dt, p) {
    const track = s.track;
    const alpha = 1 - Math.exp(-dt / .045);
    const dx = (p.x + ox - s.x) * alpha, dy = (p.y + oy - s.y) * alpha;
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / .003));
    for (let k = 0; k < n; k++) {
      s.x += dx / n;
      s.y += dy / n;
      const dist = project(s);
      s.warning = clamp((dist / track.clearance - .75) * 4, 0, 1);
      if (dist > track.clearance) {
        if (s.refit > 0) {
          center(s.t);
          rebase(p);
          s.warning = 0;
          return;
        }
        for (let i = 0; i < track.nodes.length; i++) {
          if (Math.abs(s.t - track.nodes[i]) * track.length < .07) s.missed |= 1 << i;
        }
        s.spark += .052 / track.length;
        transition('shock');
        return;
      }
      for (let i = 0; i < track.nodes.length; i++) {
        if ((s.spent | s.missed) & (1 << i) || s.t < track.nodes[i]) continue;
        s.spent |= 1 << i;
        s.spark = Math.max(Math.min(0, s.spark), s.spark - .068 / track.length);
        s.freeze = 1.5;
        emit('freeze');
      }
      if ((1 - s.t) * track.length < .016) {
        center(1);
        s.trophies = s.course + 1;
        transition('win');
        return;
      }
    }
  }
  function step(dt, hands = noHands) {
    s.time += dt;
    if (s.phase === 'win') {
      // Rewind along the outgoing wire before it folds into the new one.
      center(1 - smooth(clamp((s.time - .57) / .64, 0, 1)));
      if (s.time >= 1.8) {
        if (s.course === courses.length - 1) s.master++;
        else s.course++;
        s.track = courses[s.course];
        reset();
      }
      return;
    }
    if (s.phase === 'caught') {
      const u = smooth(clamp((s.time - .24) / .88, 0, 1));
      center(from * (1 - u));
      s.x += ex * (1 - u);
      s.y += ey * (1 - u);
      if (s.time >= 1.12) reset();
      return;
    }
    const p = input(hands);
    if (s.phase === 'ready') return;
    s.refit = Math.max(0, s.refit - dt);
    const running = Math.max(0, dt - s.freeze);
    s.freeze = Math.max(0, s.freeze - dt);
    s.spark += running * s.track.speed * (1 + .13 * Math.min(s.master, 5)) / s.track.length;
    if (s.phase === 'shock') {
      const u = smooth(Math.min(1, s.time / RECOIL));
      center(Math.max(0, from - u * .038 / s.track.length));
      s.x += ex * (1 - u);
      s.y += ey * (1 - u);
      if (s.time >= RECOIL) {
        s.phase = 'race';
        s.refit = REFIT;
        if (p) rebase(p);
      }
    } else if (p) move(dt, p);
    if (s.phase !== 'win' && s.spark >= s.t) transition('caught');
  }
  return { state: s, step };
}

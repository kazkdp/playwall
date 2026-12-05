// Flying origami for Throw! (Kas on Quest, 2026-12-05 14:50: toys that sit
// on the wall are boring; "nothing beats the paper plane"; things should
// burst out and fly around the room, sometimes in formation; hit them with
// paint and they drop).
// Every flyer comes out of the wall (the game decides how it looks: `emit`),
// flies a lazy loop between the wall and the player, and after a while flies
// back into the wall. A ball that passes close paints it: it takes the colour,
// tumbles and flutters to the floor, lies there and fades.
// Waves: a lone plane, a V of five planes, a school of fish swimming through
// the air in a line, a pair of cranes flapping side by side, a loose cloud of
// butterflies. When every member of a formation is painted the game is told
// (`onFormation`) for a bonus.
// Coordinates: the wall frame (x right, y up, z out of the wall into the
// room), inside `parent` (the game's unclipped group). Models are built
// facing -z (forward) with +y up, so `lookAt` (which takes a world point)
// turns them along their flight.
import {
  Group, Mesh, BufferGeometry, BufferAttribute, EdgesGeometry, LineSegments, LineBasicMaterial,
  MeshStandardMaterial, DoubleSide, Color, Vector3,
} from '@iwsdk/core';
import { rand, pick, clamp01 } from '../kit.js';
import { make as makeOrigami, PAPER } from './origami.js';

const HIT_R = .1;            // generous: these are moving
const NEAR_EYE = .5;         // never closer than this to the head

// ---- the paper butterfly: two pairs of folded wings on a thin body ----
function sheet(tris, mat, edge) {
  const pos = [];
  for (const t of tris) for (const p of t) pos.push(...p);
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.computeVertexNormals();
  const m = new Mesh(g, mat);
  m.add(new LineSegments(new EdgesGeometry(g, 1), edge));
  return m;
}
function butterfly(color) {
  const mat = new MeshStandardMaterial({ color, roughness: .85, side: DoubleSide, flatShading: true, emissive: color, emissiveIntensity: .1 });
  const edge = new LineBasicMaterial({ color: new Color(color).multiplyScalar(.5), transparent: true, opacity: .5 });
  const root = new Group();
  root.add(sheet([[[0, .004, .03], [-.004, 0, -.03], [.004, 0, -.03]]], mat, edge));   // body
  const wings = [];
  for (const s of [1, -1]) {
    const pivot = new Group(); root.add(pivot);
    pivot.add(sheet([[[0, 0, .012], [s * .07, .01, .03], [s * .05, .004, -.016]], [[0, 0, -.002], [s * .05, .004, -.016], [s * .036, 0, -.05]]], mat, edge));
    wings.push({ pivot, s });
  }
  return {
    root, mat, edge, paper: new Color(color),
    tick(dt, t) { for (const w of wings) w.pivot.rotation.z = w.s * (.25 + Math.sin(t * 14) * .7); },
  };
}

// a model in flight orientation (forward -z, up +y)
function model(kind, gold, paper = pick(PAPER)) {
  if (kind === 'butterfly') return butterfly(paper);
  const toy = makeOrigami(kind === 'fish' ? 'fish' : kind === 'crane' ? 'crane' : 'plane', paper, gold);
  const wrap = new Group(); wrap.add(toy.root);
  // the plane is drawn seen from above (nose +x, keel +z); crane and fish side-on (nose +x, up +y)
  if (kind === 'plane') toy.root.rotation.set(Math.PI / 2, Math.PI / 2, 0, 'YXZ');
  else toy.root.rotation.y = Math.PI / 2;
  return { root: wrap, mat: toy.mat, edge: toy.edge, paper: toy.paper, tick: (dt, t) => toy.tick(dt, t, .6) };
}

const SPEC = {
  // speed: radians/s round the loop; members: offsets {lag (radians behind), side (m), up (m)}
  plane: { w: [.75, .95], members: [{ lag: 0, side: 0, up: 0 }] },
  v: { kind: 'plane', w: [.7, .85], members: [{ lag: 0, side: 0, up: 0 }, { lag: .16, side: .14, up: .02 }, { lag: .16, side: -.14, up: .02 }, { lag: .32, side: .28, up: .04 }, { lag: .32, side: -.28, up: .04 }] },
  fish: { kind: 'fish', w: [.55, .7], members: [0, 1, 2, 3, 4, 5].map(i => ({ lag: i * .13, side: 0, up: 0, wig: .03 })) },
  cranes: { kind: 'crane', w: [.45, .55], members: [{ lag: 0, side: .12, up: 0 }, { lag: .05, side: -.12, up: .03 }] },
  butterflies: { kind: 'butterfly', w: [.5, .7], members: [0, 1, 2, 3, 4].map(() => ({ lag: rand(0, .4), side: rand(-.2, .2), up: rand(-.12, .12), wig: .05 })) },
};
export const WAVES = Object.keys(SPEC);

// parent: the group flyers live in; floor(): the floor's y; head(): the head
// in wall coordinates; emit({points, kind, papers, formation}): the wall makes
// the wave (draws it, opens a portal) and returns the seconds until it comes
// out; land({x, y, kind, paper}): a flyer reached the wall again;
// onFormation(pos, n): every member of a wave was painted.
export function createFlyers({ parent, PW, PH, floor, head, emit = () => .25, land = () => {}, onFormation = () => {} }) {
  const list = [], waves = [];
  const _a = new Vector3(), _b = new Vector3(), _l = new Vector3(), _up = new Vector3(0, 1, 0), _look = new Vector3();

  // a lane: a lazy loop between the wall and the player, a little below the eyes
  function lane() {
    const hp = head();
    const zFar = Math.max(.55, Math.min(1.3, hp.z - NEAR_EYE));
    const figure8 = Math.random() < .4;
    return {
      cx: rand(-.15, .15), cy: Math.max(-PH / 2 + .05, Math.min(PH / 2 + .25, hp.y - rand(.1, .4))),
      ax: rand(.5, .8) + PW * .15, ay: rand(.04, .12), az: (zFar - .3) / 2, cz: .3 + (zFar - .3) / 2,
      figure8, dir: Math.random() < .5 ? -1 : 1,
    };
  }
  function path(L, a, out) {
    const x = L.cx + Math.sin(a) * L.ax;
    const z = L.cz + (L.figure8 ? Math.sin(2 * a) : Math.cos(a)) * L.az;
    return out.set(x, L.cy + Math.sin(a * 2 + .7) * L.ay, z);
  }
  // keep away from the eyes
  function safe(p) {
    const hp = head(), d = p.distanceTo(hp);
    if (d < NEAR_EYE) p.sub(hp).multiplyScalar(NEAR_EYE / Math.max(d, 1e-3)).add(hp);
    p.y = Math.max(floor() + .35, p.y);
    return p;
  }

  // a wave comes out of the wall
  function spawn(name = pick(WAVES), gold = false) {
    const S = SPEC[name], kind = S.kind ?? name;
    const L = lane(), w = rand(...S.w) * L.dir;
    const n = S.members.length, formation = n > 2;
    const ex = rand(-PW / 2 + .18, PW / 2 - .18), ey = rand(-PH / 2 + .14, PH / 2 - .14);
    // a pair is drawn side by side; a formation pours out of one portal
    const points = S.members.map((M, i) => formation ? [ex, ey] : [Math.max(-PW / 2 + .1, Math.min(PW / 2 - .1, ex + (i - (n - 1) / 2) * .2)), ey]);
    const papers = S.members.map(() => pick(PAPER));
    const wave = { name, members: [], painted: 0, a: rand(0, Math.PI * 2), w, L, t: 0, done: false };
    const delay = emit({ points, kind, papers, formation, dir: Math.sign(w) });
    S.members.forEach((M, i) => {
      const toy = model(kind, gold && i === 0, papers[i]);
      const holder = new Group(); holder.add(toy.root); parent.add(holder);
      holder.visible = false;
      const from = new Vector3(points[i][0], points[i][1], formation ? -.03 : .012);
      const f = { kind, toy, holder, wave, M, gold: gold && i === 0, paper: papers[i], state: 'wait', t: -delay - (formation ? i * .16 : i * .06), pos: from.clone(), from, vel: new Vector3(), life: rand(12, 18), home: null, fall: null, spin: new Vector3(rand(-6, 6), rand(-4, 4), rand(-6, 6)), phase: rand(0, 6) };
      list.push(f); wave.members.push(f);
    });
    waves.push(wave);
    return wave;
  }
  // where member M of a wave wants to be now
  function slot(f, out) {
    const W = f.wave, M = f.M, a = W.a - M.lag * Math.sign(W.w);
    path(W.L, a, out); path(W.L, a + .02 * Math.sign(W.w), _b);
    _l.subVectors(_b, out).cross(_up).normalize();     // to the side of its way
    out.addScaledVector(_l, M.side + (M.wig ? Math.sin(f.t * 3 + f.phase) * M.wig : 0));
    out.y += M.up + (M.wig ? Math.cos(f.t * 2.3 + f.phase) * M.wig * .6 : 0);
    return safe(out);
  }

  function update(dt, t) {
    for (const W of waves) { W.t += dt; W.a += W.w * dt; }
    for (const f of list.slice()) {
      f.t += dt;
      f.toy.tick?.(dt, t + f.phase);
      const prev = _a.copy(f.pos);
      if (f.state === 'wait') {
        if (f.t >= 0) { f.state = 'out'; f.t = 0; f.holder.visible = true; }
        else continue;
      }
      if (f.state === 'out') {
        // out of the wall and into its place in the wave
        const k = clamp01(f.t / 1.1), e = k * k * (3 - 2 * k);
        f.pos.lerpVectors(f.from, slot(f, _b), e);
        f.holder.scale.setScalar(.35 + .65 * clamp01(f.t / .25));   // unfolds as it leaves the page
        if (k >= 1) f.state = 'fly';
      } else if (f.state === 'fly') {
        slot(f, f.pos);
        if (f.t > f.life) { f.state = 'home'; f.t = 0; f.from.copy(f.pos); f.home = new Vector3(rand(-PW / 2 + .12, PW / 2 - .12), rand(-PH / 2 + .1, PH / 2 - .1), .01); }
      } else if (f.state === 'home') {
        // back onto the page, where it turns into a drawing again
        const k = clamp01(f.t / 1.3);
        f.pos.lerpVectors(f.from, f.home, k * k);
        f.holder.scale.setScalar(1 - .6 * clamp01((k - .7) / .3));
        if (k >= 1) { land({ x: f.home.x, y: f.home.y, kind: f.kind, paper: f.paper, dir: Math.sign(f.vel.x) || 1 }); remove(f); continue; }
      } else if (f.state === 'fall') {
        const F = f.fall;
        if (f.pos.y > floor() + .03) {
          F.v.y -= 2.4 * dt; F.v.multiplyScalar(Math.exp(-1.6 * dt));
          f.pos.addScaledVector(F.v, dt);
          f.holder.rotation.x += f.spin.x * dt; f.holder.rotation.z += f.spin.z * dt;
        } else {
          f.pos.y = floor() + .01; F.landed += dt;
          if (F.landed > 1.2) f.holder.scale.setScalar(Math.max(.001, 1 - (F.landed - 1.2) / .5));
          if (F.landed > 1.7) { remove(f); continue; }
        }
        f.holder.position.copy(f.pos);
        continue;
      }
      if (dt > 0) f.vel.subVectors(f.pos, prev).divideScalar(dt);
      f.holder.position.copy(f.pos);
      if (f.vel.lengthSq() > 1e-6) {
        // nose along the flight; lookAt takes a world point, +z goes backwards
        f.holder.lookAt(parent.localToWorld(_look.copy(f.pos).sub(f.vel)));
        f.holder.rotateZ(Math.max(-.6, Math.min(.6, -f.wave.w * .9)));    // bank into the turn
      }
      if (f.gold) f.holder.scale.setScalar(1.15 + Math.sin(t * 6) * .05);
    }
    for (let i = waves.length - 1; i >= 0; i--) if (!waves[i].members.some(f => list.includes(f))) waves.splice(i, 1);
  }

  // the flyer a ball at p (wall frame, radius r) touches, or null
  function hitTest(p, r) {
    let best = null, bd = HIT_R + r;
    for (const f of list) {
      if (f.state !== 'fly' && f.state !== 'out') continue;
      if (f.state === 'out' && f.t < .3) continue;
      const d = p.distanceTo(f.pos);
      if (d < bd) { bd = d; best = f; }
    }
    return best;
  }
  // paint it: it takes the colour and tumbles down; returns {pos, formation (all of its wave painted)}
  function paint(f, color, push = null) {
    f.state = 'fall'; f.t = 0;
    f.fall = { v: f.vel.clone().multiplyScalar(.3).add(push ? push.clone().multiplyScalar(.25) : _b.set(0, 0, 0)), landed: 0 };
    f.toy.mat.color.copy(f.toy.paper).lerp(new Color(color), .78);
    f.toy.mat.emissive?.set(color).multiplyScalar(.15);
    f.toy.edge.color.set(color).multiplyScalar(.5);
    const W = f.wave; W.painted++;
    const all = W.members.length > 1 && W.painted === W.members.length && !W.done;
    if (all) { W.done = true; onFormation(f.pos.clone(), W.members.length); }
    return { pos: f.pos.clone(), formation: all };
  }
  function remove(f) {
    const i = list.indexOf(f); if (i >= 0) list.splice(i, 1);
    f.holder.removeFromParent();
    f.holder.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
  }
  // the round is over: everyone flying is painted in turn (the game calls paint)
  const flying = () => list.filter(f => f.state === 'fly' || f.state === 'out' || f.state === 'wait');
  function dispose() { for (const f of list.slice()) remove(f); waves.length = 0; }
  return { spawn, update, hitTest, paint, flying, dispose, list, waves, get airborne() { return list.filter(f => f.state !== 'fall').length; } };
}

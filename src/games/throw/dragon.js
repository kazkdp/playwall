// The paper dragon for Throw! (round 3C, Kas 2026-12-05: "I love all your
// ideas"). Twice a round a long origami dragon tears its way out of one side
// of the wall and snakes across it to the other side, where it tears back
// in. Each hit paints one of its body folds; paint them all and it bursts
// into confetti and paper bits (a big bonus). If it gets across first, it
// just goes home: no penalty.
// Coordinates: the wall frame, in the clipped game group (z out of the wall).
import {
  Group, Mesh, BufferGeometry, BufferAttribute, SphereGeometry, MeshStandardMaterial, MeshBasicMaterial,
  EdgesGeometry, LineSegments, LineBasicMaterial, DoubleSide, Color, Vector3,
} from '@iwsdk/core';
import { rand, clamp01, sfx } from '../kit.js';

const SEGS = 6;          // body folds to paint
const GAP = .062;        // distance between folds along the path
const SPEED = .065;      // m/s along the path (about 20 s on the wall)
const HIT_R = .05;
const PAPERS = [0xffb3a7, 0xffd59e, 0xffe38a, 0xb5f0c8, 0xa8d8ff, 0xd5c2ff];

function sheet(tris, mat, edgeMat) {
  const pos = [];
  for (const t of tris) for (const p of t) pos.push(...p);
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.computeVertexNormals();
  const m = new Mesh(g, mat);
  m.add(new LineSegments(new EdgesGeometry(g, 1), edgeMat));
  return m;
}
const paperMat = c => new MeshStandardMaterial({ color: c, roughness: .88, side: DoubleSide, flatShading: true, emissive: c, emissiveIntensity: .08 });
const edgeMat = c => new LineBasicMaterial({ color: new Color(c).multiplyScalar(.55), transparent: true, opacity: .5 });

// a body fold: a diamond with a raised ridge and two little fins
function fold(color) {
  const mat = paperMat(color), edge = edgeMat(color);
  const F = [.036, 0, .004], B = [-.036, 0, .004], U = [0, .026, .004], D = [0, -.026, .004], R = [0, 0, .026];
  const root = sheet([[F, U, R], [U, B, R], [B, D, R], [D, F, R], [[-.01, .022, .006], [.012, .024, .008], [-.004, .05, .014]]], mat, edge);
  return { root, mat, edge, paper: new Color(color) };
}
function head() {
  const color = 0xff8a7a, mat = paperMat(color), edge = edgeMat(color);
  const root = new Group();
  // snout and jaw, cheeks, two horns
  root.add(sheet([
    [[.07, .004, .006], [.01, .03, .006], [.016, .002, .03]], [[.07, .004, .006], [.016, .002, .03], [.012, -.026, .006]],
    [[.01, .03, .006], [-.03, .02, .006], [.016, .002, .03]], [[.012, -.026, .006], [.016, .002, .03], [-.03, -.016, .006]],
    [[-.03, .02, .006], [-.03, -.016, .006], [.016, .002, .03]],
    [[-.012, .024, .008], [-.03, .02, .006], [-.05, .06, .004]], [[.002, .028, .008], [-.012, .026, .008], [-.016, .068, .004]],
  ], mat, edge));
  for (const y of [.012]) {
    const eye = new Mesh(new SphereGeometry(.0065, 10, 8), new MeshBasicMaterial({ color: 0x1b1430 }));
    eye.position.set(.024, y, .024); root.add(eye);
    const glint = new Mesh(new SphereGeometry(.0022, 6, 5), new MeshBasicMaterial({ color: 0xffffff }));
    glint.position.set(.026, y + .003, .03); root.add(glint);
  }
  return { root, mat, edge };
}
function tail() {
  const color = 0xff8a7a, mat = paperMat(color), edge = edgeMat(color);
  const root = sheet([[[.02, .014, .006], [.02, -.014, .006], [-.07, .03, .004]], [[.02, .014, .006], [-.07, .03, .004], [-.03, 0, .02]]], mat, edge);
  return { root, mat, edge };
}

// group: the wall group; tears: tear.js; PW, PH: wall size
export function createDragon({ group, tears, PW, PH }) {
  let D = null;

  function start() {
    if (D) return false;
    const dir = Math.random() < .5 ? 1 : -1;
    const x0 = -dir * (PW / 2 - .08), x1 = dir * (PW / 2 - .08);
    const cy = rand(-PH * .18, PH * .18), amp = Math.min(.14, PH * .22), wave = rand(5.5, 7.5);
    const root = new Group(); root.position.z = .006; group.add(root);
    const h = head(), tl = tail();
    const folds = [];
    for (let i = 0; i < SEGS; i++) { const f = fold(PAPERS[i % PAPERS.length]); root.add(f.root); folds.push({ ...f, painted: false, pop: 0, d: (i + 1) * GAP }); }
    root.add(h.root); root.add(tl.root);
    const len = Math.abs(x1 - x0);
    D = { dir, x0, x1, cy, amp, wave, root, head: h, tail: tl, folds, s: 0, len, total: len + (SEGS + 1.5) * GAP, t: 0, state: 'go', boom: 0, parts: [] };
    tears.tear(x0, cy, .09, 1.8);
    sfx.tone({ type: 'sawtooth', f: 180, f2: 120, a: .02, d: .4, peak: .04 });   // a low paper growl
    sfx.noise({ type: 'bandpass', f: 900, f2: 400, q: 2, a: .05, d: .35, peak: .06 });
    return true;
  }
  // a point on the path, `s` metres from the start
  function at(s, out) {
    const u = clamp01(s / D.len);
    out.set(D.x0 + (D.x1 - D.x0) * u, D.cy + Math.sin(s * D.wave) * D.amp * Math.min(1, s / .12), 0);
    return out;
  }
  const _a = new Vector3(), _b = new Vector3();
  function place(obj, s) {
    // before the start or past the end it is behind the wall (hidden)
    const vis = s > .005 && s < D.len - .005;
    obj.visible = vis;
    if (!vis) return;
    at(s, _a); at(s + .01, _b);
    obj.position.set(_a.x, _a.y, 0);
    obj.rotation.z = Math.atan2(_b.y - _a.y, _b.x - _a.x);
    // in from the tear: grow over the first few cm, shrink into the far one
    const k = Math.min(1, s / .06, (D.len - s) / .06);
    obj.scale.setScalar(Math.max(.001, k));
  }

  function update(dt, t) {
    if (!D) return;
    D.t += dt;
    if (D.state === 'go') {
      D.s += SPEED * dt * (D.t < .4 ? 0 : 1);
      if (D.s > D.len - .02 && !D.exitTorn) { D.exitTorn = true; tears.tear(D.x1, at(D.len, _a).y, .09, 1.9); }
      place(D.head.root, D.s);
      D.folds.forEach((f, i) => {
        place(f.root, D.s - f.d);
        if (f.pop > 0) { f.pop = Math.max(0, f.pop - dt * 3); f.root.scale.multiplyScalar(1 + .45 * f.pop); }
        f.root.position.z = Math.sin(t * 6 + i * .9) * .004;
      });
      place(D.tail.root, D.s - (SEGS + 1) * GAP);
      if (D.s - (SEGS + 1.5) * GAP > D.len) end();
    } else if (D.state === 'boom') {
      D.boom += dt;
      for (const p of D.parts) {
        p.v.y -= 1.6 * dt; p.o.position.addScaledVector(p.v, dt);
        p.o.rotation.x += p.spin.x * dt; p.o.rotation.y += p.spin.y * dt;
        p.o.scale.setScalar(Math.max(.001, 1 - clamp01((D.boom - .8) / .6)));
      }
      if (D.boom > 1.5) end();
    }
  }
  // the fold (or null) a ball arriving at (x, y) hits
  // extra: a wider reach (giant and bomb balls)
  function hitTest(x, y, extra = 0) {
    if (!D || D.state !== 'go') return null;
    let best = null, bd = HIT_R + extra;
    for (const f of D.folds) {
      if (!f.root.visible) continue;
      const d = Math.hypot(f.root.position.x - x, f.root.position.y - y);
      if (d < bd) { bd = d; best = f; }
    }
    if (!best) {
      // the head and tail take paint too, onto the nearest unpainted fold
      for (const o of [D.head.root, D.tail.root]) {
        if (o.visible && Math.hypot(o.position.x - x, o.position.y - y) < HIT_R + extra) { best = D.folds.find(f => !f.painted && f.root.visible) ?? null; break; }
      }
    }
    return best;
  }
  // paint a fold; returns {pos, painted (new), done (the last fold)}
  function paint(f, color) {
    const pos = f.root.position.clone(); pos.z = .04;
    const fresh = !f.painted;
    f.painted = true; f.pop = 1;
    f.mat.color.copy(f.paper).lerp(new Color(color), .8); f.mat.emissive.set(color).multiplyScalar(.15);
    f.edge.color.set(color).multiplyScalar(.5);
    const done = D.folds.every(q => q.painted);
    if (done) burst();
    return { pos, fresh, done };
  }
  // the end of a round: every fold left takes a colour in turn, then it bursts
  function finale(colors) {
    if (!D || D.state !== 'go') return null;
    const pos = D.head.root.position.clone();
    D.folds.forEach((f, i) => { if (!f.painted) { f.painted = true; f.mat.color.copy(f.paper).lerp(new Color(colors[i % colors.length]), .8); } });
    burst();
    return pos;
  }
  function burst() {
    D.state = 'boom'; D.boom = 0;
    for (const o of [D.head.root, D.tail.root, ...D.folds.map(f => f.root)]) {
      if (!o.visible) continue;
      D.parts.push({ o, v: new Vector3(rand(-.5, .5), rand(.2, .9), rand(.2, .6)), spin: new Vector3(rand(-8, 8), rand(-8, 8), 0) });
    }
  }
  function end() {
    if (!D) return;
    D.root.removeFromParent();
    D.root.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
    D = null;
  }
  return {
    start, update, hitTest, paint, finale, dispose: end,
    get active() { return !!D; },
    get state() { return D ? { state: D.state, s: D.s, len: D.len, painted: D.folds.filter(f => f.painted).length, folds: D.folds.map(f => [f.root.position.x, f.root.position.y, f.root.visible, f.painted]) } : null; },
  };
}

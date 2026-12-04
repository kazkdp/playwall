// Origami paper toys for Throw! (Kas, 2026-12-04: "really good looking
// origami type of paper creations"). Each one is folded flat paper: a few
// flat-shaded triangles with soft crease lines, in a pastel paper colour.
// Coordinates: x right, y up, z out of the wall, metres; each toy is about
// 15 cm across and sits with its back on z = 0.
// make(kind, paperColor, gold) returns {root, mats, top, r, tick(dt, t, k)}:
// mats are the paper materials (the paint tints them), top is the z of the
// front-most fold (where paint lands), r the hit radius, tick animates the
// folds (k: 0..1 how lively).
import {
  Group, Mesh, BufferGeometry, BufferAttribute, EdgesGeometry, LineSegments, LineBasicMaterial,
  MeshStandardMaterial, DoubleSide, Color,
} from '@iwsdk/core';

export const PAPER = [0xffd9a0, 0xffb3c8, 0xa6ecc6, 0xa8cdff, 0xffe46b, 0xcdb6ff, 0xffbf99];
export const KINDS = ['crane', 'frog', 'boat', 'plane', 'fish'];

const S = 1.25; // overall scale

function sheet(tris, mat, edgeMat) {
  const pos = [];
  for (const t of tris) for (const p of t) pos.push(p[0] * S, p[1] * S, p[2] * S);
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.computeVertexNormals();
  const m = new Mesh(g, mat);
  const e = new LineSegments(new EdgesGeometry(g, 1), edgeMat);
  m.add(e);
  return m;
}
function paperMat(color, gold) {
  return gold
    ? new MeshStandardMaterial({ color: 0xffd34d, metalness: .65, roughness: .32, emissive: 0x7a5200, emissiveIntensity: .35, side: DoubleSide, flatShading: true })
    : new MeshStandardMaterial({ color, roughness: .88, side: DoubleSide, flatShading: true, emissive: color, emissiveIntensity: .08 });
}

// ---- the crane: body, neck, head, tail and two flapping wings ----
function crane(mat, edge) {
  const root = new Group();
  const A = [0, .002, .026], B = [-.032, 0, .004], T = [0, .024, .006], F = [.032, 0, .004], U = [0, -.022, .004];
  root.add(sheet([[B, T, A], [T, F, A], [F, U, A], [U, B, A]], mat, edge));
  // neck and head (bent down at the tip), tail
  root.add(sheet([[[.018, .004, .012], [.03, -.008, .006], [.07, .068, .004]], [[.07, .068, .004], [.066, .058, .01], [.094, .055, .004]]], mat, edge));
  root.add(sheet([[[-.018, .004, .012], [-.03, -.008, .006], [-.076, .064, .004]]], mat, edge));
  const wings = [];
  for (const s of [1, -1]) {
    const pivot = new Group(); pivot.position.set(0, .01 * S, .014 * S);
    pivot.add(sheet([[[-.026, 0, 0], [.026, 0, 0], [-.006, .07, .03 * s]]], mat, edge));
    root.add(pivot); wings.push({ pivot, s });
  }
  return {
    root, top: .03, r: .085,
    tick(dt, t, k) { for (const w of wings) w.pivot.rotation.x = w.s * (-.15 + Math.sin(t * (2.2 + 3 * k)) * (.35 + .25 * k)); },
  };
}

// ---- the frog: a folded body with a ridge, eye bumps on top, legs tucked
// along the bottom; it hops ----
function frog(mat, edge) {
  const root = new Group();
  const body = new Group(); root.add(body);
  const L = [-.046, -.012, .004], R = [.046, -.012, .004], TL = [-.024, .024, .004], TR = [.024, .024, .004], A = [0, .004, .034], F = [0, -.026, .02];
  body.add(sheet([[L, TL, A], [TL, TR, A], [TR, R, A], [R, F, A], [F, L, A]], mat, edge));
  for (const s of [-1, 1]) {
    const e = [s * .024, .024, .004];
    // an eye: a little pyramid on the top corner
    body.add(sheet([[e, [e[0] + s * .012, e[1] + .006, .008], [e[0] - s * .004, e[1] + .016, .016]], [e, [e[0] - s * .004, e[1] + .016, .016], [e[0] - s * .016, e[1] + .002, .014]]], mat, edge));
    // back leg folded under the side, foot sticking out
    body.add(sheet([[[s * .046, -.012, .004], [s * .062, -.03, .008], [s * .026, -.026, .018]]], mat, edge));
    // front foot under the chin
    body.add(sheet([[[s * .006, -.024, .02], [s * .022, -.036, .014], [s * .018, -.02, .022]]], mat, edge));
  }
  return {
    root, top: .036, r: .08, body,
    tick(dt, t, k) { body.scale.y = 1 + Math.sin(t * 2.4) * .03; },
  };
}

// ---- the paper boat: hull and sail; it rocks ----
function boat(mat, edge) {
  const root = new Group();
  const hull = [[-.068, .002, .014], [.068, .002, .014], [.04, -.03, .006], [-.04, -.03, .006]];
  const back = hull.map(p => [p[0], p[1], -p[2] + .006]);
  root.add(sheet([[hull[0], hull[2], hull[1]], [hull[0], hull[3], hull[2]], [back[0], back[1], back[2]], [back[0], back[2], back[3]],
    [hull[0], back[0], hull[3]], [back[0], back[3], hull[3]], [hull[1], hull[2], back[1]], [back[1], hull[2], back[2]]], mat, edge));
  const ap = [0, .062, .008], m0 = [0, .002, .02];
  root.add(sheet([[[-.04, .002, .01], m0, ap], [m0, [.04, .002, .01], ap]], mat, edge));
  return { root, top: .022, r: .08, tick(dt, t, k) { root.rotation.z = Math.sin(t * (1.6 + k)) * (.1 + .08 * k); } };
}

// ---- the dart plane, seen from above (keel towards you); it glides ----
function plane(mat, edge) {
  const root = new Group();
  const N = [.075, 0, .006], Lw = [-.05, .05, .004], Rw = [-.05, -.05, .004], C = [-.05, 0, .006], K = [-.05, 0, .028];
  root.add(sheet([[N, C, Lw], [N, Rw, C], [N, K, C]], mat, edge));
  return { root, top: .028, r: .08, tick() {} };
}

// ---- the fish: a folded diamond body and a tail; it swims ----
function fish(mat, edge) {
  const root = new Group();
  const nose = [.06, 0, .006], top = [0, .034, .006], bot = [0, -.034, .006], mid = [.004, 0, .03], tl = [-.04, 0, .01];
  root.add(sheet([[nose, top, mid], [nose, mid, bot], [top, tl, mid], [mid, tl, bot]], mat, edge));
  const tail = new Group(); tail.position.set(-.04 * S, 0, .01 * S);
  tail.add(sheet([[[0, 0, 0], [-.036, .03, -.004], [-.026, 0, .004]], [[0, 0, 0], [-.026, 0, .004], [-.036, -.03, -.004]]], mat, edge));
  root.add(tail);
  return { root, top: .03, r: .08, tick(dt, t, k) { tail.rotation.y = Math.sin(t * (5 + 4 * k)) * .5; } };
}

const MAKERS = { crane, frog, boat, plane, fish };

export function make(kind, paperColor, gold = false) {
  const mat = paperMat(paperColor, gold);
  const edge = new LineBasicMaterial({ color: gold ? 0x8a6200 : new Color(paperColor).multiplyScalar(.55), transparent: true, opacity: .45 });
  const toy = MAKERS[kind](mat, edge);
  return { ...toy, top: toy.top * S, r: toy.r * S, kind, mat, edge, paper: new Color(gold ? 0xffd34d : paperColor), gold };
}

// Folded-paper toys built to fly round the room (Kas 2026-12-05 15:47: the
// old origami was made for the flat board, e.g. the fish had one empty side;
// toys that fly about must work from every side).
// Each body is a closed folded solid (an elongated octahedron, the shape a
// folded paper body really has) with flat folds for wings, fins, neck and
// tail, drawn on both sides. Built facing -z (forward) with +y up, about
// 16-22 cm long.
// The set: the paper dart (the hero), the crane, the fish, the butterfly and
// the swallow.
// Paint (`splat`): the paint spreads over the toy from where the ball hit, a
// wet bright edge running ahead of it (per-vertex colours, so it follows the
// folds), with a white flash at the hit.
import {
  Group, Mesh, BufferGeometry, BufferAttribute, EdgesGeometry, LineSegments, LineBasicMaterial,
  MeshStandardMaterial, SphereGeometry, MeshBasicMaterial, DoubleSide, Color, Vector3,
} from '@iwsdk/core';
import { AssetManager } from '@iwsdk/core';
import { rand, clamp01 } from '../kit.js';
import FISH_URL from './models/origami_fish.glb?url';

// Kas's own fish model (2026-12-05 20:48, a look test): 25 cm, nose +z.
// Loaded through the SDK's AssetManager; until it arrives the folded fish is used.
let fishModel = null;
AssetManager.loadGLTF(FISH_URL, 'throw-origami-fish').then(g => { fishModel = g.scene; }).catch(() => {});

export const PAPER = [0xffd9a0, 0xffb3c8, 0xa6ecc6, 0xa8cdff, 0xffe46b, 0xcdb6ff, 0xffbf99];
export const KINDS = ['plane', 'crane', 'fish', 'butterfly', 'swallow'];
const GOLD = 0xffd34d;

const mirror = p => [-p[0], p[1], p[2]];
// a closed folded body: nose and tail points on the z axis, a ridge on top,
// a keel below and two side folds
function body(nose, tail, top, bottom, side) {
  const N = nose, B = tail, T = top, U = bottom, R = side, L = mirror(side);
  return [[N, T, L], [N, R, T], [N, L, U], [N, U, R], [B, L, T], [B, T, R], [B, U, L], [B, R, U]];
}

function build(tris, toy, parent) {
  const pos = [];
  for (const t of tris) for (const p of t) pos.push(...p);
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  const col = new Float32Array(pos.length);
  for (let i = 0; i < col.length; i += 3) { col[i] = toy.paper.r; col[i + 1] = toy.paper.g; col[i + 2] = toy.paper.b; }
  g.setAttribute('color', new BufferAttribute(col, 3));
  g.computeVertexNormals();
  const m = new Mesh(g, toy.mat);
  m.add(new LineSegments(new EdgesGeometry(g, 1), toy.edge));
  parent.add(m); toy.meshes.push(m);
  return m;
}
// a hinged part (wing, tail) that the toy animates
function hinge(toy, parent, at, tris) {
  const p = new Group(); p.position.set(...at); parent.add(p);
  build(tris, toy, p);
  return p;
}

const MODELS = {
  // the dart: long nose, swept wings with a little lift at the tips, a
  // two-layer keel underneath
  plane(toy, root) {
    const N = [0, 0, -.115], C = [0, .006, .09], Lw = [-.08, .02, .09], Kl = [-.004, -.036, .082];
    build([[N, Lw, C], [N, C, mirror(Lw)], [N, C, Kl], [N, mirror(Kl), C], [N, Kl, mirror(Kl)],
      // the folded-under wing layer, a touch below
      [N, [-.045, .008, .09], [0, .002, .09]], [N, [0, .002, .09], [.045, .008, .09]]], toy, root);
    return (dt, t) => { root.rotation.z = Math.sin(t * 1.3) * .06; };
  },
  // the crane: folded body, a long neck with the head bent down, a tail
  // spike, big flapping wings
  crane(toy, root) {
    build(body([0, 0, -.034], [0, 0, .034], [0, .03, 0], [0, -.022, 0], [.017, .004, 0]), toy, root);
    const Nt = [0, .085, -.09];
    build([[[-.003, .004, -.026], [0, .022, -.012], Nt], [[.003, .004, -.026], Nt, [0, .022, -.012]],
      [Nt, [0, .078, -.078], [0, .062, -.118]],
      [[-.003, .004, .026], [0, .085, .1], [0, .022, .012]], [[.003, .004, .026], [0, .022, .012], [0, .085, .1]]], toy, root);
    const wings = [-1, 1].map(s => hinge(toy, root, [s * .008, .026, 0],
      [[[0, 0, -.03], [0, 0, .034], [s * .055, .006, .03]], [[0, 0, -.03], [s * .055, .006, .03], [s * .115, .03, .012]]]));
    return (dt, t, k) => { const a = Math.sin(t * (4 + 3 * k)) * .55 + .1; wings[0].rotation.z = -a; wings[1].rotation.z = a; };
  },
  // the fish: a fat folded body, a forked tail that swishes, a back fin,
  // side fins and two dark eyes
  fish(toy, root) {
    const swim = new Group(); root.add(swim);
    build(body([0, 0, -.095], [0, 0, .045], [0, .042, -.02], [0, -.036, -.02], [.019, 0, -.02]), toy, swim);
    build([[[0, .036, -.035], [0, .062, .002], [0, .024, .018]],
      [[.016, -.01, -.035], [.042, -.03, -.004], [.012, -.016, -.006]], [mirror([.016, -.01, -.035]), mirror([.012, -.016, -.006]), mirror([.042, -.03, -.004])]], toy, swim);
    const tail = hinge(toy, swim, [0, 0, .045], [[[0, 0, 0], [0, .042, .05], [0, 0, .032]], [[0, 0, 0], [0, 0, .032], [0, -.042, .05]]]);
    for (const s of [-1, 1]) {
      const e = new Mesh(toy.eyeGeo, toy.eyeMat); e.position.set(s * .0125, .01, -.06); swim.add(e);
    }
    return (dt, t, k) => { tail.rotation.y = Math.sin(t * (6 + 4 * k)) * .55; swim.rotation.y = -Math.sin(t * (6 + 4 * k) - .8) * .1; };
  },
  // the butterfly: a slim body, fore and hind wings on each side
  butterfly(toy, root) {
    build(body([0, 0, -.035], [0, 0, .035], [0, .007, 0], [0, -.006, 0], [.006, 0, 0]), toy, root);
    const wings = [-1, 1].map(s => hinge(toy, root, [s * .004, .004, 0],
      [[[0, 0, -.022], [s * .08, .006, -.05], [s * .066, .004, .006]], [[0, 0, -.022], [s * .066, .004, .006], [0, 0, .004]],
        [[0, 0, -.002], [s * .062, .002, .018], [s * .03, 0, .06]], [[0, 0, -.002], [s * .03, 0, .06], [0, 0, .03]]]));
    return (dt, t) => { const a = .3 + Math.sin(t * 14) * .75; wings[0].rotation.z = -a; wings[1].rotation.z = a; };
  },
  // the swallow: a sleek body, long swept wings, a forked tail; quick beats
  // then a glide
  swallow(toy, root) {
    build(body([0, 0, -.07], [0, 0, .04], [0, .02, -.012], [0, -.016, -.012], [.016, 0, -.012]), toy, root);
    build([[[0, .002, .032], [-.032, 0, .11], [-.006, .002, .06]], [[0, .002, .032], [.006, .002, .06], [.032, 0, .11]],
      [[0, 0, -.07], [0, .012, -.05], [0, 0, -.085]]], toy, root);
    const wings = [-1, 1].map(s => hinge(toy, root, [s * .01, .01, -.016],
      [[[0, 0, -.016], [s * .06, .008, .004], [0, 0, .024]], [[0, 0, -.016], [s * .125, .014, .05], [s * .06, .008, .004]]]));
    return (dt, t) => {
      const c = t % 2.2, beat = c < 1.1 ? Math.sin(c * 22) * .6 : .12 + Math.sin(t * 2) * .04;
      wings[0].rotation.z = -beat; wings[1].rotation.z = beat;
    };
  },
};

const _v = new Vector3(), _c = new Color();
// make(kind, paperColor, gold) -> {root, mat, edge, paper, tick(dt, t, k), meshes}
export function make(kind, paperColor, gold = false) {
  const paper = new Color(gold ? GOLD : paperColor);
  const mat = new MeshStandardMaterial({ vertexColors: true, roughness: gold ? .35 : .86, metalness: gold ? .55 : 0, side: DoubleSide, flatShading: true, emissive: gold ? 0x6a4600 : 0x000000, emissiveIntensity: gold ? .35 : 0 });
  const edge = new LineBasicMaterial({ color: paper.clone().multiplyScalar(.55), transparent: true, opacity: .5 });
  const toy = { kind, paper, gold, mat, edge, meshes: [], root: new Group(), paint: null, flash: 0 };
  toy.eyeGeo = new SphereGeometry(.0042, 8, 6); toy.eyeMat = new MeshBasicMaterial({ color: 0x1d1a26 });
  let anim;
  if (kind === 'fish' && fishModel) {
    // the model: turned to face -z, a little smaller, its own materials (cloned so paint stays on this one)
    const m = fishModel.clone(true), swim = new Group();
    m.rotation.y = Math.PI; m.scale.setScalar(.75);
    m.traverse(o => { if (o.isMesh) { o.userData.shared = true; o.material = o.material.clone(); toy.glbMats = (toy.glbMats ?? []).concat(o.material); } });
    swim.add(m); toy.root.add(swim);
    anim = (dt, t, k) => { swim.rotation.y = Math.sin(t * (6 + 4 * k)) * .12; };
  } else anim = (MODELS[kind] ?? MODELS.plane)(toy, toy.root);
  toy.tick = (dt, t, k = .6) => { anim(dt, t, k); tickPaint(toy, dt); };
  return toy;
}

// paint the toy: hit is the ball's contact point (world space); colors: one
// colour, or several for a rainbow ball (bands round the hit)
export function splat(toy, hit, colors) {
  toy.root.updateWorldMatrix(true, true);
  const cols = colors.map(c => new Color(c));
  let far = 0;
  const parts = toy.meshes.map(m => {
    const pos = m.geometry.attributes.position, n = pos.count;
    const d = new Float32Array(n), target = new Float32Array(n * 3), base = Float32Array.from(m.geometry.attributes.color.array);
    for (let i = 0; i < n; i++) {
      _v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
      d[i] = _v.distanceTo(hit) + rand(0, .012);       // a ragged edge
      far = Math.max(far, d[i]);
      const c = cols.length > 1 ? cols[Math.floor(d[i] / .028) % cols.length] : cols[0];
      _c.copy(toy.paper).lerp(c, .88);
      target[i * 3] = _c.r; target[i * 3 + 1] = _c.g; target[i * 3 + 2] = _c.b;
    }
    return { m, d, target, base };
  });
  toy.paint = { t: 0, far, parts };
  // a loaded model has no paper colours to spread over: it takes the paint all at once
  for (const m of toy.glbMats ?? []) { m.color?.lerp(cols[0], .8); if (m.emissive) m.emissive.copy(cols[0]).multiplyScalar(.15); }
  toy.flash = 1;
  toy.edge.color.copy(cols[0]).multiplyScalar(.45);
}
const SPREAD = 1.1;     // m/s: the paint runs over the toy in about a fifth of a second
function tickPaint(toy, dt) {
  if (toy.flash > 0) {
    toy.flash = Math.max(0, toy.flash - dt * 6);
    toy.mat.emissive.setRGB(toy.flash, toy.flash, toy.flash); toy.mat.emissiveIntensity = 1;
  }
  const P = toy.paint;
  if (!P || P.done) return;
  P.t += dt;
  const r = .01 + P.t * SPREAD;
  for (const { m, d, target, base } of P.parts) {
    const col = m.geometry.attributes.color, a = col.array;
    for (let i = 0; i < d.length; i++) {
      const k = clamp01((r - d[i]) / .03);
      const wet = k > 0 && k < 1 ? (1 - Math.abs(k * 2 - 1)) * .35 : 0;   // a bright wet edge
      for (let j = 0; j < 3; j++) a[i * 3 + j] = base[i * 3 + j] + (target[i * 3 + j] - base[i * 3 + j]) * k + (1 - target[i * 3 + j]) * wet;
    }
    col.needsUpdate = true;
  }
  if (r > P.far + .04) P.done = true;
}
export function disposeToy(toy) {
  toy.root.traverse(o => { if (o.geometry && o.geometry !== toy.eyeGeo && !o.userData.shared) o.geometry.dispose(); });
  toy.mat.dispose(); toy.edge.dispose(); toy.eyeGeo.dispose(); toy.eyeMat.dispose();
  for (const m of toy.glbMats ?? []) m.dispose();
}

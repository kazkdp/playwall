// Flumpkins, the Kiln-Sprite look (Kas, 2026-12-05): a sculpted creature of
// matte charcoal stone and terracotta clay with glowing cracks and crystal
// nubs, glossy dark eyes set in its sockets, and two detached floating pebble
// hands (Rayman style, no arms). Kas made the models with another AI (Meshy);
// they live in ./models and are loaded once through the SDK's AssetManager.
//
//   kiln_body.glb  the body (10k triangles, 1024 px WebP PBR maps), plus two
//                  simplified copies of the same mesh: "mid" (3.5k, used past
//                  0.9 m by a THREE.LOD) and "lite" (1.5k, the tiny ones in the jar)
//   kiln_hand.glb  one hand (1k triangles, 512 px maps), mirrored for the left
//
// The cracks and crystals were generated pure white. tools/kiln-glow-mask.py
// baked them into an emissive mask (and darkened them in the albedo), so one
// model glows in any creature colour: emissive = the colour, and each creature
// pulses and flashes its own glow. Geometry and textures are shared by every
// creature; each active one has its own clone of its colour's material (same
// shader program, so no extra compiles) so its glow can react on its own.
//
// Per creature: body, eyes (both eyeballs in one mesh), two eyelids and two
// hands = 6 draw calls. The jar's tiny ones: body and eyes.
//
// Units: a Flumpkin is built at "body radius" 1 and scaled to r. The model is
// 2 units tall (so 2r in metres), its origin on the ground between the feet,
// face towards +z. The middle of the body is at cy * r.
//
// Characters (2026-12-05): the model-specific numbers live in CHARACTERS
// below: "flame" (the default now), "mushroom" and "kiln"; pick one with
// ?flumpkin=mushroom (or kiln) on the page URL. A new character = its GLBs in
// ./models (run the two tools on it) + one CHARACTERS entry.
import * as THREE from '@iwsdk/core';
import { AssetManager } from '@iwsdk/core';
import KILN_BODY_URL from './models/kiln_body.glb?url';
import KILN_HAND_URL from './models/kiln_hand.glb?url';
import MUSHROOM_BODY_URL from './models/mushroom_body.glb?url';
import FLAME_BODY_URL from './models/flame_body.glb?url';
import { makeLeaks, softBody, makeFireShell, eyeWhiteMaterial } from './creature-fx.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

export const FLUFF_COLOURS = [
  { name: 'pink', base: '#ff6fae', light: '#ffc6e0', dark: '#c4306f', belly: '#fff0f6', iris: '#ff4f9a', bulb: 0xff9ecb, css: '#ff5fa8' },
  { name: 'green', base: '#3fd69a', light: '#b8f7dc', dark: '#118a5e', belly: '#effff7', iris: '#13b878', bulb: 0x7dffcf, css: '#22c98a' },
  { name: 'blue', base: '#4f9dff', light: '#c4e0ff', dark: '#1f59c2', belly: '#f0f7ff', iris: '#2f7cf0', bulb: 0x8fd0ff, css: '#3d95ff' },
  { name: 'yellow', base: '#ffcb2e', light: '#fff1ad', dark: '#cf8a00', belly: '#fffbea', iris: '#e59a00', bulb: 0xffe066, css: '#ffc21a' },
  { name: 'purple', base: '#9d74ff', light: '#ddd2ff', dark: '#5a34c4', belly: '#f6f2ff', iris: '#7b4cf0', bulb: 0xc5b0ff, css: '#9466ff' },
  { name: 'orange', base: '#ff8a3a', light: '#ffd3b0', dark: '#c94f00', belly: '#fff5ec', iris: '#f06a10', bulb: 0xffb27a, css: '#ff7d26' },
  // the rare golden one (not in the normal mix): glitters and is quick
  { name: 'golden', base: '#ffcd45', light: '#fff3b8', dark: '#c48600', belly: '#fffbe6', iris: '#d99000', bulb: 0xfff3b0, css: '#ffb800', gold: true },
];
export const GOLD = 6;

// Each colour has its own build and temper, so the six read as six characters:
// w/h stretch the body; hand = hand size; bounce = how lively.
const BUILD = [
  { w: 1.0, h: 1.0, hand: 1.0, bounce: 1.0 },    // pink: the classic
  { w: 1.08, h: .92, hand: .95, bounce: .85 },  // green: wide and easygoing
  { w: .95, h: 1.08, hand: 1.05, bounce: 1.1 }, // blue: tall and curious
  { w: 1.03, h: .97, hand: 1.12, bounce: 1.25 },// yellow: bouncy, big hands
  { w: .97, h: 1.04, hand: 1.0, bounce: .9 },   // purple: shy
  { w: 1.1, h: .93, hand: 1.08, bounce: 1.15 }, // orange: chunky and cheeky
  { w: 1.0, h: 1.02, hand: 1.05, bounce: 1.3 }, // golden
];

// ---- characters: everything that depends on the model, so another creature
// is one more entry here (Kas, 2026-12-05: "how easy is it to change the
// character?"). All sizes in the model's own metres, measured from the GLB.
// body: GLB with nodes body/mid/lite (tools/kiln-lods.mjs) and a baked glow
// mask (tools/kiln-glow-mask.py); hand: a GLB, or null to use the Kiln pebble
// hand in a plain colour (handColor); eye: socket centre and eyeball radius;
// halfW: the body's half-width where the hands rest, at handY; lid: eyelid
// colour; cap: a part the hands must keep out of (y range and radius) ----
export const CHARACTERS = {
  // Kiln-Sprite: 14 cm stone body, sockets at y 9.7 cm, x +-2.15 cm
  kiln: { body: KILN_BODY_URL, hand: KILN_HAND_URL, height: .14, eye: { y: .097, x: .0215, z: .0235, r: .0098 }, halfW: .0526, handY: 1.12, lid: 0x241d1a },
  // Mushroom (Kas, 2026-12-05 14:06): 18 cm, a stem with eye sockets
  // (y 6.9 cm, x +-2.15 cm, 1.5 cm across) under a wide cap (7-18 cm up,
  // 9.6 cm round); the white gills under the cap glow
  // Soot-Ember flame (Kas, 2026-12-05 15:35): an 18 cm charcoal flame-drop with
  // vent slits that glow, light leaking out of them and a flame licking up
  // from its crest (creature-fx.js); sockets at y 8.2 cm, x +-2.45 cm
  // flame: no hands (Kas 19:37: they were made for another creature), a fire shell and a soft
  // jelly body (Calcifer, Kas 19:34), big white glowing eyes with dark pupils that look at things
  flame: { body: FLAME_BODY_URL, hand: null, noHands: true, handColor: 0x2a2830, height: .18, eye: { y: .082, x: .0245, z: .0405, r: .0086 }, halfW: .059, handY: .67, lid: 0x1d1c22, leaks: true, flicker: true, fire: true, eyeStyle: 'white', glowMul: 1.5 },
  mushroom: { body: MUSHROOM_BODY_URL, hand: null, handColor: 0x8a7458, height: .18, eye: { y: .069, x: .0215, z: .0262, r: .0078 }, halfW: .046, handY: .5, lid: 0x7d6a52, cap: { lo: .068, hi: .18, r: .1 } },
};
// which one: ?flumpkin=kiln|mushroom on the page URL, else the default
export const CHARACTER = (() => {
  try { const q = new URLSearchParams(globalThis.location?.search ?? '').get('flumpkin'); if (q && CHARACTERS[q]) return q; } catch { /* no URL */ }
  return 'flame';
})();
const CH = CHARACTERS[CHARACTER];

// ---- the model, in unit space: every character is built 2 units tall ----
const MODEL_H = CH.height;
const K = 2 / MODEL_H;           // model metres -> units
export const BODY_CY = 1.0;      // the middle of the body, for hits and bubbles
const EYE_Y = CH.eye.y * K, EYE_X = CH.eye.x * K, EYE_Z = CH.eye.z * K, EYE_R = CH.eye.r * K;
const HAND_K = (2 / .14) * 1.0;  // the hand model is 3 cm (same hand size for every character)
const BODY_HALF_W = CH.halfW * K;
const HAND_HALF_T = .007;        // the hand model's half-thickness (m)
// where a resting hand floats: against the body's side with a tiny gap (Kas, 2026-12-05)
const SIDE = (s, hk) => V(s * (BODY_HALF_W + HAND_HALF_T * hk + .05), CH.handY, .12);
// a cap the hands keep out of: raised hands go over it, others round its rim
const CAP = CH.cap && { lo: CH.cap.lo * K, hi: CH.cap.hi * K, r: CH.cap.r * K + .12 };
function keepOut(p) {
  if (!CAP || p.y < CAP.lo - .1) return p;
  if (p.y > (CAP.lo + CAP.hi) / 2) { p.y = Math.max(p.y, CAP.hi + .12); return p; }
  const d = Math.hypot(p.x, p.z);
  if (d < CAP.r) { if (d < 1e-3) p.x = CAP.r; else { p.x *= CAP.r / d; p.z *= CAP.r / d; } }
  return p;
}

// ---- eyes: dark, wet-glossy beads seated in the sockets (they catch the room's
// light as highlights), with stone eyelids that blink, squint and tilt for moods.
// No glow in the eyes (Kas, 2026-12-05). ----
function eyesGeo(seg) {
  const parts = [-1, 1].map(s => new THREE.SphereGeometry(EYE_R, seg, Math.round(seg * .7)).translate(s * EYE_X, 0, EYE_Z));
  return mergeGeos(parts);
}
function mergeGeos(list) {
  const gs = list.map(g => g.index ? g.toNonIndexed() : g);
  let n = 0; for (const g of gs) n += g.attributes.position.count;
  const out = new THREE.BufferGeometry();
  for (const k of ['position', 'normal']) {
    const arr = new Float32Array(n * 3); let o = 0;
    for (const g of gs) { arr.set(g.attributes[k].array, o); o += g.attributes[k].array.length; }
    out.setAttribute(k, new THREE.BufferAttribute(arr, 3));
  }
  out.computeBoundingSphere();
  out.userData.shared = true;
  return out;
}
const EYES_GEO = eyesGeo(20), EYES_LITE_GEO = eyesGeo(10);
// pupils (white eyes only): small dark lenses on the front of each eye
const PUPIL_GEO = new THREE.SphereGeometry(EYE_R * .42, 14, 10).scale(1, 1.15, .45);
PUPIL_GEO.userData.shared = true;
// an eyelid: the top of a slightly bigger ball, a stone cap that rolls down over the eye.
// Rotation x: -.5 = open (tucked back into the socket), ~1.75 = shut.
const LID_GEO = new THREE.SphereGeometry(EYE_R * 1.1, 18, 8, 0, Math.PI * 2, 0, Math.PI * .5).rotateX(-.25);
LID_GEO.userData.shared = true;

// ---- loading: once, through the SDK's AssetManager (its GLTFLoader and cache) ----
const MODEL = { state: 'idle', body: null, mid: null, lite: null, hand: null, bodyMat: null, handMat: null, waiting: new Set() };
function loadModel() {
  if (MODEL.state !== 'idle') return;
  MODEL.state = 'loading';
  Promise.all([AssetManager.loadGLTF(CH.body, `flumpkin-body-${CHARACTER}`), AssetManager.loadGLTF(CH.hand ?? KILN_HAND_URL, 'flumpkin-hand')]).then(([b, h]) => {
    const meshes = {};
    b.scene.traverse(o => { if (o.isMesh) meshes[o.name] = o; });
    const body = meshes.body ?? Object.values(meshes)[0];
    MODEL.body = body.geometry; MODEL.mid = (meshes.mid ?? body).geometry; MODEL.lite = (meshes.lite ?? meshes.mid ?? body).geometry;
    MODEL.bodyMat = body.material;
    h.scene.traverse(o => { if (o.isMesh && !MODEL.hand) { MODEL.hand = o.geometry; MODEL.handMat = o.material; } });
    // no hand of its own: the pebble hand's shape in a plain colour that does not glow
    if (!CH.hand) MODEL.handMat = new THREE.MeshStandardMaterial({ color: CH.handColor ?? 0x777777, roughness: .8, metalness: 0, emissive: 0x000000 });
    shareAll();
    MODEL.state = 'ready';
  }).catch(err => {
    // no model: a plain stone pebble keeps the game playable
    console.warn('[Flumpkin] model failed to load, using a pebble', err);
    MODEL.body = MODEL.mid = MODEL.lite = new THREE.SphereGeometry(MODEL_H / 2, 20, 14).scale(.75, 1, .66).translate(0, MODEL_H / 2, 0);
    MODEL.hand = new THREE.SphereGeometry(.012, 10, 8).scale(1, 1.3, .6).translate(0, .015, 0);
    MODEL.bodyMat = MODEL.handMat = new THREE.MeshStandardMaterial({ color: 0x2a2624, roughness: .95 });
    shareAll();
    MODEL.state = 'ready';
  }).then(() => { for (const fn of MODEL.waiting) fn(); MODEL.waiting.clear(); });
}
// The model's geometry and textures are cached and shared: games must not dispose them.
function shareAll() {
  for (const g of [MODEL.body, MODEL.mid, MODEL.lite, MODEL.hand]) g.userData.shared = true;
  for (const m of [MODEL.bodyMat, MODEL.handMat]) {
    m.side = THREE.FrontSide;
    for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap']) if (m[k]) m[k].userData.shared = true;
  }
}

// One material per colour (and per model part), the stone with its cracks lit in that colour.
function stoneMaterial(base, col) {
  const m = base.clone();
  m.emissive = new THREE.Color(col.base);
  m.emissiveIntensity = 3;
  if (col.gold) { m.color = new THREE.Color('#f2c46a'); m.metalness = .55; m.roughness = .55; }
  if (!m.emissiveMap) { m.emissiveIntensity = .15; if (!CH.hand && base === MODEL.handMat) m.emissive.set(0x000000); } // the fallback pebble has no mask
  return m;
}

export function fluffkinKit() {
  loadModel();
  const T = { value: 0 };
  const cache = new Map();
  const once = (key, make) => cache.get(key) ?? cache.set(key, make()).get(key);
  const mats = {
    body: k => once('b' + k, () => stoneMaterial(MODEL.bodyMat, FLUFF_COLOURS[k])),
    hand: k => once('h' + k, () => stoneMaterial(MODEL.handMat, FLUFF_COLOURS[k])),
    get eyes() { return once('eyes', () => new THREE.MeshStandardMaterial({ color: 0x07060a, roughness: .05, metalness: 0, envMapIntensity: 1.6 })); },
    get pupil() { return once('pupil', () => new THREE.MeshBasicMaterial({ color: 0x140c10 })); },
    get lid() { return once('lid', () => new THREE.MeshStandardMaterial({ color: CH.lid, roughness: .9, metalness: 0 })); },
  };

  // Make one Flumpkin. r = body radius in metres; lite = the little ones in the jar;
  // limb > 1 gives a small Flumpkin bigger hands that float a little further out.
  function makeFluffkin(ci, r = .09, lite = false, limb = 1) {
    const k = ci % FLUFF_COLOURS.length, col = FLUFF_COLOURS[k], B = BUILD[k];
    const root = new THREE.Group();          // origin on the ground
    const body = new THREE.Group();          // squash & stretch around the bottom
    root.add(body);
    const unit = new THREE.Group();          // the unit-sized creature
    unit.scale.set(r * B.w, r * B.h, r * B.w);
    body.add(unit);
    // eyes: one pivot at eye height, so a blink or a squint closes both
    const eyeRig = new THREE.Group(); eyeRig.position.y = EYE_Y; unit.add(eyeRig);
    // the flame: big white-hot eyes with dark pupils (Calcifer); black beads didn't work on it (Kas 19:34)
    const eyeMat = CH.eyeStyle === 'white' ? eyeWhiteMaterial(col.base) : mats.eyes;
    eyeRig.add(new THREE.Mesh(lite ? EYES_LITE_GEO : EYES_GEO, eyeMat));
    const pupils = CH.eyeStyle === 'white' && !lite ? [-1, 1].map(s => {
      const m = new THREE.Mesh(PUPIL_GEO, mats.pupil); m.position.set(s * EYE_X, 0, EYE_Z + EYE_R * .9); eyeRig.add(m); return m;
    }) : null;
    const lids = lite ? [] : [-1, 1].map(s => {
      const m = new THREE.Mesh(LID_GEO, mats.lid); m.position.set(s * EYE_X, 0, EYE_Z); eyeRig.add(m); return m;
    });
    const f = {
      root, body, unit, col, ci, k, r, lite, B, limb, cy: BODY_CY * r * B.h,
      squash: 0, squashV: 0, blinkT: Math.random() * 2, blink: 0, mood: 'smile', t: Math.random() * 10, prevVel: V(),
      eye: { rig: eyeRig, lids, pupils, lid: [0, 0], tilt: [0, 0], size: 1, look: new THREE.Vector2(), wander: new THREE.Vector2(), wanderT: 0 },
      lean: new THREE.Vector2(), leanV: new THREE.Vector2(),
      eyeMat, lookJit: new THREE.Vector2(), jitT: 0, glow: 2.5, flash: 0, phase: Math.random() * 6.28,
      // about four in ten have a heartbeat glow; the rest glow steady and breathe
      pulser: Math.random() < .4, pulseRate: .8 + Math.random() * .5,
      hands: [V(-1.2, .8, .3), V(1.2, .8, .3)], handV: [V(), V()], handQ: [new THREE.Quaternion(), new THREE.Quaternion()],
      handMeshes: [], glowMeshes: [], mat: null,
      dispose() { MODEL.waiting.delete(attach); if (f.mat) f.mat.dispose(); if (f.handMat) f.handMat.dispose(); f.leaks?.dispose(); f.fire?.dispose(); if (eyeMat !== mats.eyes) eyeMat.dispose(); },
    };
    f.hk = HAND_K * B.hand * Math.pow(limb, .35);
    for (let i = 0; i < 2; i++) f.hands[i].copy(SIDE(i ? 1 : -1, f.hk));
    // the stone parts arrive when the model has loaded (at once after the first time)
    function attach() {
      if (lite) {
        const m = new THREE.Mesh(MODEL.lite, mats.body(k)); m.scale.setScalar(K); unit.add(m);
        return;
      }
      // its own clone of the colour's material, so its glow can pulse and flash on its own
      f.mat = mats.body(k).clone();
      if (!CH.noHands) f.handMat = mats.hand(k).clone();
      // soft and alive: the body wobbles a little, leans like jelly when it moves, glows at its edge
      if (CH.fire) { f.soft = softBody(f.mat, MODEL_H); f.soft.uRimCol.value.set(col.base); }
      const lod = new THREE.LOD();
      for (const [geo, d] of [[MODEL.body, 0], [MODEL.mid, .9]]) {
        const m = new THREE.Mesh(geo, f.mat); m.scale.setScalar(K); lod.addLevel(m, d * Math.max(1, r / .062)); f.glowMeshes.push(m);
      }
      unit.add(lod);
      // light leaking out of its vents, a flame on its crest
      if (CH.leaks) { f.leaks = makeLeaks(); for (const m of f.leaks.meshes) { m.scale.setScalar(K); unit.add(m); } }
      // fire all over: flames licking up its outline
      if (CH.fire) { f.fire = makeFireShell(MODEL.mid, MODEL_H); f.fire.mesh.scale.setScalar(K); unit.add(f.fire.mesh); }
      for (let i = 0; i < (CH.noHands ? 0 : 2); i++) {
        const s = i ? 1 : -1, hk = f.hk;
        const h = new THREE.Mesh(MODEL.hand, f.handMat);
        h.scale.set(s * hk, hk, hk);         // one hand model, mirrored for the left
        h.position.copy(f.hands[i]);
        unit.add(h); f.handMeshes.push(h); f.glowMeshes.push(h);
      }
    }
    if (MODEL.state === 'ready') attach(); else MODEL.waiting.add(attach);
    return f;
  }

  // ---- poses: where each hand wants to be (unit space, s = -1 left, +1 right),
  // and how it is turned: [pitch, yaw, roll] for the right hand (the left mirrors).
  // Pitch 0 = fingers up, palm forward; + tips the fingers forward. ----
  const ROT = [0, 0, 0];
  function handTarget(f, s, o, out) {
    const t = f.t, m = f.mood, ph = f.phase + (s > 0 ? 1.3 : 0);
    const set = (x, y, z, p, yw, rl) => { ROT[0] = p; ROT[1] = yw; ROT[2] = rl; return out.set(x, y, z); };
    if (o.flail) return set(s * (.9 + .1 * Math.sin(t * 17 + s * 2)), 1.5 + .3 * Math.sin(t * 13 + s * 1.7), .3 + .2 * Math.cos(t * 15 + s), .4 * Math.sin(t * 16 + s), 0, -.4 + .4 * Math.sin(t * 14));
    // climbing: the hands take turns reaching up and pulling, palms on the glass behind
    if (o.climb) { const c = t * 7 + (s > 0 ? Math.PI : 0); return set(s * (.78 + .08 * Math.cos(c)), 1.85 + .4 * Math.sin(c), -.55, -.25, Math.PI, -.15); }
    if (o.cling) return set(s * .9, 2.0 + .05 * Math.sin(t * 3 + s), -.5, -.2, Math.PI, -.25);
    // peekaboo: hands over its eyes; now and then one slides aside to peek
    if (o.peek) {
      const pk = (t * .9) % 1, side = Math.floor(t * .9) % 2 ? 1 : -1, open = pk > .55 && s === side ? Math.sin((pk - .55) / .45 * Math.PI) : 0;
      return set(s * (.36 + .4 * open), EYE_Y - .08 - .25 * open, .72 - .2 * open, .05, Math.PI, s * .15 * open);
    }
    if (o.dazed) return set(s * (.95 + .05 * Math.sin(t * 5.5 + s)), .7 + .1 * Math.sin(t * 5.5 + s * 2), .25, Math.PI - .2, -Math.PI / 2, .2 * Math.sin(t * 5.5));
    if (o.clap) { const c = Math.max(0, Math.sin(t * 13)); return set(s * (.13 + .14 * c), 1.0, .72, .25, -Math.PI / 2, 0); }
    if (o.scratch && s === o.scratch) return set(s * .26, 1.88 + .04 * Math.sin(t * 22), .05, -.7, 0, s * .2 * Math.sin(t * 22));
    if (m === 'oh') return set(s * .88, 1.05, .35, .15, -1.3, 0);                                   // hands to cheeks
    if (m === 'cheeky') return set(s * (.92 + .06 * Math.sin(t * 19 + s)), 1.65, .4, .1, -.4, .3 * Math.sin(t * 19));
    if (m === 'happy' || o.wiggle) return set(s * (.78 + .05 * Math.sin(t * 9)), 1.8 + .1 * Math.sin(t * 12 + s * 1.4), .2, .1, 0, -.35 + .25 * Math.sin(t * 12 + s)); // cheering
    if (o.air) return set(s * .92, 1.45 + .1 * Math.sin(t * 15 + s), .1, .4, 0, -.8);
    if (o.wave && s === o.wave) return set(s * (.9 + .08 * Math.sin(t * 9)), 1.75, .3, .05, 0, -.2 - .5 * Math.sin(t * 9));
    if (o.beg) return set(s * .55, 1.35 + .05 * Math.sin(t * 7 + s), .75, .5, -.2, 0);              // hands out to you: pick me up!
    // resting: against its side with a tiny gap, palm in, fingers down, bobbing a little
    const S = SIDE(s, f.hk);
    return set(S.x, S.y + .035 * Math.sin(t * 2.2 + ph), S.z + .02 * Math.sin(t * 1.7 + ph), Math.PI + .1, -Math.PI / 2, .05 * Math.sin(t * 1.9 + ph));
  }
  const holdL = V(), gripL = V(), _a = V(), _d = V(), _acc = V(), _inv = new THREE.Matrix4(), _lt = V(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ');

  // Animate one Flumpkin. vel = its velocity (any space with y up); opts:
  // still, air, wiggle, flail, cling, climb, wave (-1 / 1: which hand), beg, sleepy,
// charge (0-1, hit and about to burst), peek (hands over eyes), dazed, clap, scratch (-1 / 1), doze, near (0-1: your hand is close),
// tilt (-1..1: head tilt),
  // lookAt (world point), hold ({ at: world point }: the hand on that side holds
  // on there), grip ({ at: world point }: both hands hold on there, side by side).
  function animateFluffkin(f, dt, vel, opts = {}) {
    f.t += dt;
    // squash & stretch: one main spring (stretch when rising or falling, squash on landing)
    const acc = _acc.copy(vel).sub(f.prevVel).divideScalar(Math.max(dt, 1e-3));
    f.prevVel.copy(vel);
    f.squashV += (-f.squash * 140 - f.squashV * 10) * dt;
    f.squash += f.squashV * dt;
    const stretch = clamp(Math.abs(vel.y) * .06 * f.B.bounce, 0, .16) + f.squash * .8; // stone: a little stiffer than the gummy one
    const breath = opts.still ? Math.sin(f.t * 2.4) * .015 : 0;
    const sy = 1 + stretch + breath, sxz = 1 / Math.sqrt(Math.max(.4, sy)); // keeps its volume
    f.body.scale.set(sxz, sy, sxz);
    // a little lean into its own motion
    f.body.rotation.x = clamp(-acc.z * .004, -.12, .12) * (f.lite ? 0 : 1);
    // a curious head tilt (towards your hand), a dozing nod, a dazed sway
    f.tilt = (f.tilt ?? 0) + ((opts.tilt ?? 0) * .28 - (f.tilt ?? 0)) * Math.min(1, dt * 6);
    f.body.rotation.z = f.tilt + (opts.dazed ? .16 * Math.sin(f.t * 5.5) : 0);
    if (opts.doze) f.body.rotation.x += .1 + .07 * Math.sin(f.t * 1.3);

    // ---- eyes: blink; the lids show the mood (half shut and happy, wide open in
    // surprise, one lid down and cheeky, tilted when curious) ----
    const eye = f.eye, m = f.mood;
    f.blinkT -= dt;
    if (f.blinkT <= 0) { f.blinkT = 1.6 + Math.random() * 3.2; f.blink = .14; if (Math.random() < .2) f.blinkT = .25; } // sometimes a double blink
    f.blink = Math.max(0, f.blink - dt);
    let lid = [-.5, -.5], tilt = [0, 0], size = 1;
    if (m === 'happy') { lid = [.55, .55]; tilt = [-.25, -.25]; size = .94; }
    else if (m === 'oh') { lid = [-.8, -.8]; size = 1.12; }
    else if (m === 'cheeky') { lid = [-.1, .75]; tilt = [.2, -.3]; }
    else if (opts.sleepy || opts.doze) lid = opts.doze ? [1.3 + .2 * Math.sin(f.t * 1.3), 1.3 + .2 * Math.sin(f.t * 1.3)] : [.8, .8];
    else if (opts.dazed) lid = [.55 + .2 * Math.sin(f.t * 4), .85 - .2 * Math.sin(f.t * 4)];
    else if (opts.peek) lid = [-.7, -.7];
    else if (opts.air || opts.flail) { lid = [-.8, -.8]; size = 1.08; }
    else if (opts.lookAt) {
      // curious: the lid on the side it is looking towards lifts a little
      f.unit.updateWorldMatrix(true, false);
      _lt.copy(opts.lookAt).applyMatrix4(_inv.copy(f.unit.matrixWorld).invert());
      const side = clamp(_lt.x / Math.max(1, Math.abs(_lt.z)), -1, 1);
      lid = [-.5 + side * .2, -.5 - side * .2]; tilt = [side * .12, side * .12];
    }
    // glowing eyes (the flame): the lids sit further back so the fire shows; they still blink and shut
    if (eye.pupils) lid = lid.map(v => v - .25);
    // pupils: on what it looks at, or wandering about now and then
    if (eye.pupils) {
      if (opts.lookAt && !(m === 'oh' || opts.air || opts.flail)) {
        f.unit.updateWorldMatrix(true, false); _lt.copy(opts.lookAt).applyMatrix4(_inv.copy(f.unit.matrixWorld).invert());
        _lt.y -= EYE_Y; const z = Math.max(1, Math.abs(_lt.z));
        eye.wander.set(clamp(_lt.x / z, -1, 1), clamp(_lt.y / z, -1, 1));
      } else if ((eye.wanderT -= dt) <= 0) {
        eye.wanderT = .6 + Math.random() * 1.8;
        eye.wander.set((Math.random() * 2 - 1) * .8, (Math.random() * 2 - 1) * .5);
        if (opts.dazed) eye.wanderT = .15;
      }
      eye.look.lerp(eye.wander, Math.min(1, dt * 18));
      for (let i = 0; i < 2; i++) {
        const p = eye.pupils[i], s = i ? 1 : -1;
        p.position.set(s * EYE_X + eye.look.x * EYE_R * .36, eye.look.y * EYE_R * .3, EYE_Z + EYE_R * (.9 - .12 * eye.look.lengthSq()));
        p.scale.setScalar(m === 'oh' ? .7 : m === 'happy' ? 1.15 : 1);
      }
    }
    if (f.blink > 0) lid = [1.75, 1.75];
    if (eye.pupils) size *= 1.18; // big Calcifer eyes
    eye.size += (size - eye.size) * Math.min(1, dt * 10);
    eye.rig.scale.setScalar(eye.size);
    for (let i = 0; i < eye.lids.length; i++) {
      eye.lid[i] += (lid[i] - eye.lid[i]) * Math.min(1, dt * (f.blink > 0 ? 40 : 14));
      eye.tilt[i] += (tilt[i] - eye.tilt[i]) * Math.min(1, dt * 10);
      eye.lids[i].rotation.set(eye.lid[i], 0, (i ? -1 : 1) * eye.tilt[i]);
    }
    if (f.lite) return;

    // ---- glow: strong; the cracks breathe (or beat, for the pulsers), blaze when
    // it's excited, flash when startled ----
    let glow;
    if (f.pulser) { const ph = (f.t * f.pulseRate + f.phase) % 1; glow = 2.2 + 2.6 * (Math.exp(-ph * 9) + .6 * Math.exp(-Math.max(0, ph - .18) * 9) * (ph > .18 ? 1 : 0)); }
    else glow = 3.0 + .6 * Math.sin(f.t * 1.7 + f.phase);
    if (m === 'happy') glow = 4.5 + 1.0 * Math.sin(f.t * 14);
    else if (m === 'cheeky') glow = 3.8 + 1.2 * Math.sin(f.t * 19);
    else if (m === 'oh') glow = 5;
    else if (opts.air || opts.flail) glow = 4.2;
    else if (opts.sleepy || opts.doze) glow = .9 + .3 * Math.sin(f.t * 1.3);
    if (opts.dazed) glow = 1.6 + 1.8 * Math.abs(Math.sin(f.t * 11));
    // it notices your hand: the cracks light up as you come close
    if (opts.near) glow += opts.near * 2.5;
    // charge (0-1): hit, the energy inside builds up before it bursts out: the cracks blaze
    if (opts.charge != null) { glow = 4 + 18 * opts.charge * opts.charge; f.glow = glow; f.flash = 0; }
    if (m === 'oh' && f.flash <= 0 && f.glow < 4 && opts.charge == null) f.flash = 1;
    f.flash = Math.max(0, f.flash - dt * 2.5);
    f.glow += (glow - f.glow) * Math.min(1, dt * (f.pulser ? 20 : 8));
    // a fire inside (the flame): the glow churns
    const churn = CH.flicker ? 1 + .14 * Math.sin(f.t * 23 + f.phase) + .08 * Math.sin(f.t * 41 + f.phase * 2) : 1;
    if (f.mat?.emissiveMap) { const e = (f.glow + f.flash * 3) * churn * (CH.glowMul ?? 1); for (const ms of f.glowMeshes) ms.material.emissiveIntensity = e; }
    if (f.eyeMat?.uniforms) { f.eyeMat.uniforms.uK.value = clamp(.85 + f.glow * .04 + f.flash * .3, .8, 1.6) * churn; f.eyeMat.uniforms.uTime.value = f.t + f.phase; }
    // soft body: a jelly lean that lags behind its moves and wobbles back (model space, metres)
    if (f.soft) {
      // it trails behind its velocity (drag) and gets a kick from sudden changes
      f.root.getWorldQuaternion(_q).invert(); _d.copy(vel).applyQuaternion(_q); _a.copy(acc).applyQuaternion(_q);
      const tx = -_d.x * .012 - _a.x * .0006, tz = -_d.z * .012 - _a.z * .0006;
      f.leanV.x += ((tx - f.lean.x) * 220 - f.leanV.x * 9) * dt;
      f.leanV.y += ((tz - f.lean.y) * 220 - f.leanV.y * 9) * dt;
      f.lean.addScaledVector(f.leanV, dt).clampLength(0, .022);
      f.soft.uSoft.value.y = f.t + f.phase; f.soft.uLean.value.copy(f.lean);
      f.soft.uRim.value = clamp(.5 + f.glow * .16 + f.flash * .6, .4, 2.5) * churn;
    }
    if (f.fire) f.fire.set(f.col.base, clamp(.7 + f.glow * .12 + f.flash * .5 + (opts.charge ?? 0) * 1.5, .6, 3) * churn, f.t + f.phase * 3, f.lean);
    // the leaking light: soft when it rests, flaring long and bright when it is excited, moving fast or about to burst
    if (f.leaks) {
      const sp = Math.min(1.5, vel.length());
      f.leaks.set(f.col.base, clamp(.75 + f.glow * .17 + f.flash * .5, .6, 3) * churn, clamp(.8 + f.glow * .11 + sp * .6, .7, 3), f.t + f.phase * 3);
    }

    // ---- hands: each springs towards its pose, and lags behind sudden moves ----
    f.root.getWorldQuaternion(_q).invert();
    _acc.applyQuaternion(_q).divideScalar(f.r);
    if (opts.hold) { f.unit.updateWorldMatrix(true, false); holdL.copy(opts.hold.at).applyMatrix4(_inv.copy(f.unit.matrixWorld).invert()); }
    if (opts.grip) { f.unit.updateWorldMatrix(true, false); gripL.copy(opts.grip.at).applyMatrix4(_inv.copy(f.unit.matrixWorld).invert()); }
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1;
      keepOut(handTarget(f, s, opts, _a));
      // holding a friend's hand, or something with both hands: this hand goes to a point in the world
      if (opts.grip) { _a.set(gripL.x + s * .28, gripL.y, gripL.z); ROT[0] = 1.4; ROT[1] = -.7; ROT[2] = 0; }
      else if (opts.hold && Math.sign(holdL.x) === s) { _a.copy(holdL); ROT[0] = 1.3; ROT[1] = -.5; ROT[2] = .3; }
      _d.copy(_acc).multiplyScalar(-.0025); if (_d.lengthSq() > .09) _d.setLength(.3);
      _a.add(_d);
      const h = f.hands[i], hv = f.handV[i];
      hv.addScaledVector(_d.subVectors(_a, h), 170 * dt).multiplyScalar(Math.max(0, 1 - 14 * dt));
      h.addScaledVector(hv, dt);
      // turn: the pose, tipped a little by how the hand is moving (it trails behind)
      _e.set(ROT[0] + clamp(hv.z * .08, -.5, .5), s * ROT[1], s * ROT[2] - clamp(hv.x * .08, -.5, .5));
      _q.setFromEuler(_e);
      f.handQ[i].slerp(_q, Math.min(1, dt * 12));
      const hm = f.handMeshes[i];
      if (hm) { hm.position.copy(h); hm.quaternion.copy(f.handQ[i]); }
    }
  }

  return { makeFluffkin, animateFluffkin, time: T };
}

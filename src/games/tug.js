// Tug-o-War (design: project file game-ideas/tug-o-war-design.md; round 2
// after Kas's first Quest test). A room game.
//
// A thick braided rope sticks out of the game's portal like the pull-ring's
// cord: a short stub with a fat knot. Something inside the portal holds the
// other end: a Flumpkin (sometimes a big one, a tiny one, or three in a
// chain), small and far away at first. Grab the rope (fist, pinch, trigger)
// and pull, hand over hand. The creature pulls back: the rope comes out a
// little slower than your hand moves and slides through your fist (you see
// the braid slip and hear a rasp), and every few pulls it braces ("hup!") and
// yanks a short bit back. Each bit of rope brings it closer to the glass and
// bigger, until its face squashes on the portal, the portal bulges and POP:
// it flies out into the room, tumbles on the floor, sits up dizzy, then hops
// over to stand beside you and cheers along with every pull. Four helpers
// make it easier; the fifth pop is a party and everyone goes home through
// the portal. The pulled rope coils into a pile on the floor and the far
// tail behind you vanishes into it, so there is no limit. Let go and the
// rope drops; the stub stays sticking out of the portal.
//
// Resistance without force feedback: while held, the rope moves a fraction of
// the hand's motion (a control/display ratio below 1, the "pseudo-haptic"
// trick for weight in VR), shown by the braid sliding through the fist, with
// sound and the creature straining. It never stops dead, and hand speed past
// 1.2 m/s gives nothing extra (don't reward force).
//
// Why custom code: IWSDK 1.2.0's physics (Havok) has bodies, shapes and
// manipulation but no joints, ropes or constraints, and its grab components
// move one rigid object, so the rope is a small verlet chain and the grab is
// PlaySystem's `hands` (grip point + SDK select state, or a fist from the
// hand joints, `shape.curl`). The creature inside the portal is drawn through
// the portal's own stencil mask (glass-wall.js PORTAL_REF), so it only shows
// inside the hex.
//
// Coordinates: the game group's (wall-local metres, +z out into the room, the
// glass at z = room.glassZ). Rope points run from the knot (index 0) to the
// portal end (last, pinned in the portal).
import * as THREE from '@iwsdk/core';
import { sfx, canvasTex, addMat, textures, PENTA, RAINBOW } from './kit.js';
import { fluffkinKit } from './fluffkin-model.js';
import { stencil, PORTAL_REF } from '../play/glass-wall.js';
import { GAMES } from './index.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const rand = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];

// Tuning (first guesses; Kas tunes on Quest).
const SEG = .03;          // rope point spacing
const MAXN = 170;         // most points out of the portal at once
const ROPE_R = .027;      // the rope is about 5.4 cm thick: a real tug-of-war rope
const KNOT_R = .052;
const GRAB_R = .09;       // a hand grabs within 9 cm of the rope
const GRACE = .3;         // a holding hand that loses tracking keeps holding this long
const SPEED_CAP = 1.2;    // pulling faster than this gives nothing extra
const BACK_MAX = .7;      // a hand more than this far behind where it grabbed stops counting
const TICK = .04;         // a soft click (and a controller buzz) every 4 cm gained
const TAUT = .985;        // the held part counts as tight past this fraction of its length
const GRAV = 9.8 * .6;
const STUB_N = 9;         // the stub sticking out of the portal: 9 points, about 25 cm
const STIFF = 8;          // the last points before the portal hold their shape (like a cord out of a socket)
const TAIL_MAX = 1.05;    // rope behind the rearmost hand beyond this vanishes into the pile
const HELPERS_MAX = 4;
const YANK = .12;         // how far a yank slides the rope back through the hand
const COLOR = 0xff9a3c;

// What's on the other side. k: how much of the hand's motion the rope follows
// (lower = pulls harder); need: metres of rope to pull; size: body scale.
const KINDS = {
  one: { need: 2.0, k: .8, n: 1, size: 1, voice: 1 },
  big: { need: 2.6, k: .64, n: 1, size: 1.45, voice: .62 },
  chain: { need: 2.4, k: .72, n: 3, size: .85, voice: 1.15 },
  tiny: { need: 1.5, k: .68, n: 1, size: .55, voice: 1.7 },
};
const KIND_BAG = ['one', 'one', 'one', 'big', 'chain', 'tiny', 'one', 'big', 'chain', 'one', 'tiny'];
// Two-tone rope colours, a new one each round.
const ROPES = [['#fff3df', '#ff8a2a'], ['#fff6c8', '#2fbf74'], ['#e9f4ff', '#3f82ff'], ['#ffe9f3', '#ff4f9a'], ['#f3eaff', '#8a5cff'], ['#fffbe0', '#f0a800'], ['#e6fbff', '#14b8c8']];

function braidTexture([light, dark]) {
  const t = canvasTex(128, 64, (g, w, h) => {
    g.fillStyle = light; g.fillRect(0, 0, w, h);
    g.fillStyle = dark;
    for (let k = -2; k < 4; k++) { g.beginPath(); g.moveTo(k * w / 2, 0); g.lineTo(k * w / 2 + w / 4, 0); g.lineTo(k * w / 2 + w * .75, h); g.lineTo(k * w / 2 + w / 2, h); g.fill(); }
    // strand grooves, so it reads as a braided rope and not a striped tube
    g.strokeStyle = 'rgba(60,25,0,.22)'; g.lineWidth = 3;
    for (let k = -2; k < 6; k++) { g.beginPath(); g.moveTo(k * w / 4, 0); g.lineTo(k * w / 4 + w / 2, h); g.stroke(); }
    g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 2;
    for (let k = -2; k < 6; k++) { g.beginPath(); g.moveTo(k * w / 4 + 6, 0); g.lineTo(k * w / 4 + w / 2 + 6, h); g.stroke(); }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// The live preview in the portal: a warm hole with a rope poking out and two
// eyes peering from the dark behind it.
const preview = {
  back(g, w, h) {
    const gr = g.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w * .6);
    gr.addColorStop(0, '#5a2a10'); gr.addColorStop(.6, '#2a1208'); gr.addColorStop(1, '#120804'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(w * (.5 + s * .07), h * .42, w * .045, h * .055, 0, 0, 7); g.fill(); }
    g.fillStyle = '#1a0a04'; for (const s of [-1, 1]) { g.beginPath(); g.arc(w * (.5 + s * .07), h * .43, w * .025, 0, 7); g.fill(); }
  },
  build(group, { r, depth }) {
    const mat = new THREE.MeshStandardMaterial({ color: COLOR, roughness: .8 });
    const pts = [V(0, -r * .1, 0), V(r * .1, -r * .3, depth * .4), V(-r * .05, -r * .45, depth * .8), V(r * .05, -r * .5, depth)];
    const rope = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, r * .08, 8), mat);
    const knot = new THREE.Mesh(new THREE.SphereGeometry(r * .15, 14, 10), mat); knot.position.copy(pts[3]);
    const g2 = new THREE.Group(); g2.add(rope, knot); group.add(g2);
    return { update(dt, t) { g2.rotation.z = Math.sin(t * 2.2) * .12; g2.position.z = Math.sin(t * 1.3) * depth * .08; } };
  },
};

export default {
  id: 'tug', title: 'Tug-o-War', color: COLOR, room: true, preview,
  icon(g, w, h) {
    g.strokeStyle = '#ff9a3c'; g.lineWidth = w * .09; g.lineCap = 'round';
    g.beginPath(); g.moveTo(w * .15, h * .3); g.quadraticCurveTo(w * .5, h * .75, w * .82, h * .5); g.stroke();
    g.fillStyle = '#ff9a3c'; g.beginPath(); g.arc(w * .82, h * .5, w * .1, 0, 7); g.fill();
  },
  create({ PW, PH, group, fx, room: hook, head: headObj }) {
    const portal = hook ? hook.portal : { x: 0, y: PH * .15, r: .12 };
    const glassZ = hook ? hook.glassZ : 0;
    const PR = portal.r;
    const A = V(portal.x, portal.y, glassZ - .01);          // where the rope goes into the portal
    const slot = GAMES.findIndex(g => g.id === 'tug');
    const REF = hook && slot >= 0 && slot < 16 ? PORTAL_REF(slot) : null;
    const clip = obj => { if (REF != null) stencil(obj, REF); return obj; };

    // ---- the player's head and the floor, in group coordinates ----
    const head = V(0, 0, 1.4), headW = V(0, 1.4, 1), inv = new THREE.Matrix4();
    let floorY = -1.3;
    function updateRoom() {
      group.updateWorldMatrix(true, false);
      inv.copy(group.matrixWorld).invert();
      floorY = -group.matrixWorld.elements[13];               // the wall is upright: world y = 0 is here
      if (headObj) { headObj.getWorldPosition(headW); head.copy(headW).applyMatrix4(inv); }
      else group.localToWorld(headW.copy(head));
    }
    updateRoom();
    const toWorld = (p, out = V()) => group.localToWorld(out.copy(p));

    // ---- the rope: verlet points ----
    const pts = [];   // {p, o (last position), m (place along the rope, metres)}
    const node = (p, m) => ({ p: p.clone(), o: p.clone(), m });
    const N = () => pts.length;
    let mTop = 0;

    let braid = braidTexture(ROPES[0]);
    const ropeMat = new THREE.MeshStandardMaterial({ map: braid, roughness: .9, metalness: 0 });
    const RS = 10, ringV = RS + 1;
    const pos = new Float32Array(MAXN * ringV * 3), nor = new Float32Array(MAXN * ringV * 3), uv = new Float32Array(MAXN * ringV * 2);
    const idx = [];
    for (let i = 0; i < MAXN - 1; i++) for (let j = 0; j < RS; j++) { const a = i * ringV + j, b = a + ringV; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2).setUsage(THREE.DynamicDrawUsage));
    geo.setIndex(idx);
    const ropeMesh = new THREE.Mesh(geo, ropeMat); ropeMesh.frustumCulled = false; group.add(ropeMesh);
    // The knot: a fat lumpy ball at the free end, easy to find and to hold.
    const knot = new THREE.Group();
    for (const [x, y, z, s] of [[0, 0, 0, 1], [.018, .014, -.012, .72], [-.018, -.01, .012, .72], [0, -.018, -.014, .68], [0, .016, .016, .6]]) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(KNOT_R * s, 18, 12), ropeMat); b.position.set(x, y, z); knot.add(b);
    }
    group.add(knot);
    // Where the rope comes out: a chunky collar, like the pull-ring's socket.
    const collar = new THREE.Mesh(new THREE.TorusGeometry(ROPE_R * 1.55, .011, 12, 28), new THREE.MeshStandardMaterial({ color: 0xffb36b, roughness: .5, emissive: 0x6a2c00, emissiveIntensity: .4 }));
    collar.position.set(A.x, A.y, glassZ + .006); group.add(collar);
    // Inside the portal: the rope runs back to whoever is pulling (drawn only inside the hex).
    const inner = clip(new THREE.Mesh(new THREE.CylinderGeometry(ROPE_R * .85, ROPE_R * .85, 1, 10, 1, true), new THREE.MeshStandardMaterial({ map: braid, roughness: .9 })));
    const innerMat = inner.material;
    inner.frustumCulled = false; group.add(inner);
    // The portal flares in the game's colour as you pull; a big flash at the pop.
    const flare = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), addMat(COLOR, 0));
    flare.scale.setScalar(PR * 2.8); flare.position.set(A.x, A.y, glassZ + .008); flare.renderOrder = 3; group.add(flare);
    let flareK = 0;
    // The portal's skin bulging out when the creature presses its face on it.
    const bulge = new THREE.Mesh(new THREE.SphereGeometry(PR * .82, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0xfff1e0, roughness: .15, metalness: 0, transparent: true, opacity: .28, depthWrite: false }));
    bulge.rotation.x = Math.PI / 2; bulge.position.set(A.x, A.y, glassZ + .002); bulge.visible = false; group.add(bulge);

    // The coil on the floor: one long flat spiral tube, shown up to the length pulled in.
    const COIL_T = 900, coilPts = [];
    for (let k = 0; k <= 240; k++) {
      const a = k / 240 * Math.PI * 2 * 9, turn = a / (Math.PI * 2);
      const rr = .09 + (turn % 3) * .05 + Math.floor(turn / 3) * .015;
      coilPts.push(V(Math.cos(a) * rr, ROPE_R + turn / 3 * .045, Math.sin(a) * rr));
    }
    const coilCurve = new THREE.CatmullRomCurve3(coilPts), coilLen = coilCurve.getLength();
    const coilGeo = new THREE.TubeGeometry(coilCurve, COIL_T, ROPE_R, RS, false);
    { const u = coilGeo.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, u.getX(i) * coilLen / .08); }
    const coil = new THREE.Mesh(coilGeo, ropeMat); coil.visible = false; group.add(coil);
    const pile = { len: 0, set: false, x: 0, z: 0, shown: 0 };

    // ---- creatures ----
    const kitIn = fluffkinKit(), kitOut = fluffkinKit();   // inside: stencilled to the portal; outside: free
    const inside = [];        // pulling from inside the portal: {f, dx, dz, s}
    const outside = [];       // in the room: {f, state, t, pos, ...}
    let helpers = 0;          // helper places taken
    const stars = [];

    // ---- the round ----
    // phase: 'emerge' (stub pushes out), 'pull' (waiting or being pulled),
    // 'popped' (the creature flew out; the loose rope stays a moment), 'gone' (next one coming)
    const S = { phase: 'emerge', t: 0, progress: 0, ticks: 0, idle: 0, strokes: 0, yankAt: 4, brace: 0, yank: 0, yankLeft: 0, reel: 0, loose: false,
      kind: 'one', ci: 0, round: 0, need: 2, k: .8, ropeI: 0, lastHands: [], clock: 0, partyT: null, pressed: false };
    const grips = { left: newGrip(), right: newGrip() };
    let lead = null;
    function newGrip() { return { holding: false, fi: 0, off: V(), at: V(), from: V(), lost: 0, closed: false, vAway: 0, lastAt: V(), dPrev: 0, hand: null }; }

    function newRope() {
      pts.length = 0; mTop = 0; lead = null; S.loose = false;
      for (const g of Object.values(grips)) g.holding = false;
      pts.push(node(A, 0), node(A, SEG)); mTop = SEG;
      Object.assign(S, { phase: 'emerge', t: 0, progress: 0, ticks: 0, idle: 0, strokes: 0, yankAt: Math.floor(rand(3, 6)), brace: 0, yank: 0, reel: 0 });
      pile.len = 0; pile.set = false; pile.shown = 0; coil.visible = false;
      // a new rope colour and a new creature
      S.ropeI = (S.ropeI + 1 + Math.floor(Math.random() * (ROPES.length - 1))) % ROPES.length;
      const old = braid; braid = braidTexture(ROPES[S.ropeI]); ropeMat.map = braid; innerMat.map = braid; ropeMat.needsUpdate = innerMat.needsUpdate = true; old.dispose();
      S.kind = pick(KIND_BAG); S.ci = Math.floor(Math.random() * 6);
      const K = KINDS[S.kind];
      S.need = Math.max(1.2, K.need - .25 * helpers);
      S.k = Math.min(.95, K.k + .04 * helpers);
      for (const c of inside) { group.remove(c.f.root); c.f.dispose(); }
      inside.length = 0;
      for (let j = 0; j < K.n; j++) {
        const f = kitIn.makeFluffkin(S.kind === 'chain' ? (S.ci + j * 2) % 6 : S.ci, .1);
        clip(f.root); group.add(f.root);
        inside.push({ f, dx: j === 0 ? 0 : (j === 1 ? -.36 : .36), dz: j === 0 ? 0 : -.15, s: j === 0 ? 1 : .8 });
      }
      ropeMesh.visible = knot.visible = collar.visible = true;
      updateRoom();
      sfx.tone({ type: 'sine', f: 160, f2: 420, a: .01, d: .28, peak: .12 });
      sfx.tone({ type: 'triangle', f: 420, f2: 300, at: .2, d: .18, peak: .06 });
      fx.burst(V(A.x, A.y, glassZ + .02), { n: 10, colors: [COLOR, 0xffffff], speed: .25, life: .5, size: .01, grav: .1 });
    }

    function feedTo(fi, len) {
      while ((N() - 1 - fi) * SEG < len) {
        if (N() >= MAXN) { if (!trimEnd(true)) break; fi--; }
        mTop += SEG; pts.push(node(A, mTop));
      }
    }
    // Coil the oldest rope (the knot end) into the pile: rope lying on the
    // floor, and the far tail more than TAIL_MAX behind your hands.
    function trimEnd(force = false) {
      if (N() <= STUB_N) return false;
      const held = Object.values(grips).filter(g => g.holding);
      if (!force) {
        const rear = held.length ? Math.min(...held.map(g => g.fi)) : Infinity;
        const behind = held.length > 0 && rear * SEG > TAIL_MAX;
        let onFloor = rear > 14;
        if (onFloor) for (let i = 0; i < 12; i++) if (pts[i].p.y > floorY + ROPE_R + .025) { onFloor = false; break; }
        if (!behind && !onFloor) return false;
      }
      const p = pts.shift().p;
      if (!pile.set) { pile.set = true; pile.x = p.x; pile.z = clamp(p.z, glassZ + .3, 4); }
      pile.len += SEG;
      for (const g of held) g.fi = Math.max(0, g.fi - 1);
      return true;
    }
    function reelIn() { if (N() > 3) { pts.pop(); mTop = pts[N() - 1].m; } }

    // The rope point nearest to p (within r), as {fi (fractional index), d}.
    const _s = V(), _t = V();
    function nearest(p, r) {
      let best = null;
      for (let i = 0; i < N() - 1; i++) {
        const a = pts[i].p, b = pts[i + 1].p;
        _s.subVectors(b, a); const L2 = _s.lengthSq();
        const k = L2 > 0 ? clamp(_t.subVectors(p, a).dot(_s) / L2, 0, 1) : 0;
        const d = _t.copy(a).addScaledVector(_s, k).distanceTo(p);
        if (d < r && (!best || d < best.d)) best = { fi: Math.min(i + k, N() - 2), d };
      }
      if (N()) { const dk = pts[0].p.distanceTo(p) - KNOT_R; if (dk < r && (!best || dk < best.d)) best = { fi: 0, d: Math.max(0, dk) }; }
      return best;
    }
    function ropeAt(fi, out) {
      const i = clamp(Math.floor(fi), 0, N() - 1), j = Math.min(N() - 1, i + 1);
      return out.lerpVectors(pts[i].p, pts[j].p, fi - i);
    }

    // ---- hands ----
    const _h = V(), away = V();
    function updateHands(dt, hands) {
      const seen = new Set(), canGrab = S.phase === 'pull' || S.phase === 'popped';
      for (const h of hands) {
        const g = grips[h.id]; if (!g) continue; seen.add(h.id);
        _h.set(h.x, h.y, h.z);
        // closed: pinch or trigger (SDK select), or a fist (hand joints), with a little hysteresis
        const curl = h.shape?.curl ?? 0;
        const closed = h.active || curl > (g.holding ? .42 : .58);
        g.lost = 0; g.hand = h;
        if (g.holding) {
          if (!closed) { letGo(g); g.closed = closed; continue; }
          g.vAway = dt > 0 ? _t.subVectors(_h, g.lastAt).dot(away.subVectors(_h, A).normalize()) / dt : 0;
          g.lastAt.copy(_h); g.at.copy(_h);
          g.off.multiplyScalar(Math.exp(-dt / .12));   // the rope settles into the fist
        } else if (closed && canGrab) {
          const n = nearest(_h, g.closed ? GRAB_R * .6 : GRAB_R);   // a fresh close is more generous
          if (n) grab(g, h, n);
        }
        g.closed = closed;
      }
      // tracking grace: a holding hand that vanished keeps holding briefly where it was
      for (const [id, g] of Object.entries(grips)) {
        if (seen.has(id)) continue;
        g.closed = false;
        if (g.holding) { g.lost += dt; g.vAway = 0; if (g.lost > GRACE) letGo(g); }
      }
      // the lead hand: whichever holding hand is pulling away from the portal more
      const held = Object.entries(grips).filter(([, g]) => g.holding);
      if (!held.length) lead = null;
      else if (held.length === 1) lead = held[0][0];
      else {
        const cur = lead && grips[lead]?.holding ? lead : held[0][0];
        const other = held.find(([id]) => id !== cur);
        if (other[1].vAway > grips[cur].vAway + .15) { lead = other[0]; regrip(other[1]); } else lead = cur;
      }
    }
    function grab(g, h, n) {
      g.holding = true; g.fi = n.fi; g.at.set(h.x, h.y, h.z); g.lastAt.copy(g.at); g.from.copy(g.at);
      g.off.subVectors(ropeAt(n.fi, _t), g.at); g.vAway = 0;
      g.dPrev = A.distanceTo(g.at);
      if (S.phase === 'pull') S.strokes++;
      sfx.tone({ type: 'sine', f: 190, f2: 120, d: .06, peak: .08 });
      sfx.noise({ type: 'lowpass', f: 900, d: .04, peak: .03 });
      h.buzz?.(.35, 25);
    }
    function regrip(g) {
      const n = nearest(g.at, .2); if (!n) return;
      g.fi = n.fi; g.off.subVectors(ropeAt(n.fi, _t), g.at); g.from.copy(g.at); g.dPrev = A.distanceTo(g.at);
    }
    function letGo(g) {
      if (!g.holding) return;
      g.holding = false;   // the rope just drops (the stub stays sticking out of the portal)
      sfx.tone({ type: 'sine', f: 140, f2: 110, d: .05, peak: .03 });
    }

    // ---- simulation ----
    const _a = V(), _d = V(), _u = V(), _st = V();
    function simulate(dt, t) {
      const n = N(), damp = .985, g2 = GRAV * dt * dt, last = S.loose ? n : n - 1;
      for (let i = 0; i < last; i++) {
        const q = pts[i]; _a.subVectors(q.p, q.o).multiplyScalar(damp);
        q.o.copy(q.p); q.p.add(_a); q.p.y -= g2;
      }
      const L = lead ? grips[lead] : null;
      const target = L ? _d.copy(L.at).add(L.off) : null;
      const guide = Object.values(grips).find(g => g.holding && g !== L);
      const tight = L && A.distanceTo(target) > (n - 1 - L.fi) * SEG * .93;
      // the stub near the portal keeps its shape (pokes out and droops a little), unless pulled tight
      const stiffW = S.loose || tight ? 0 : L ? .12 : .4;
      const wave = smooth((S.idle - 4) / 1);   // waiting a while: the stub wiggles for attention
      for (let it = 0; it < 14; it++) {
        for (let i = 0; i < n - 1; i++) {
          const a = pts[i].p, b = pts[i + 1].p;
          _a.subVectors(b, a); const d = _a.length() || 1e-6, k = (d - SEG) / d * .5;
          if (i + 1 === n - 1 && !S.loose) a.addScaledVector(_a, k * 2);
          else { a.addScaledVector(_a, k); b.addScaledVector(_a, -k); }
        }
        if (!S.loose) pts[n - 1].p.copy(A);
        if (stiffW > 0) for (let j = 1; j < Math.min(STIFF, n); j++) {
          const s = j * SEG, w = stiffW * (1 - j / STIFF);
          _st.set(A.x + Math.sin(t * 6 + j * .5) * .036 * j / STIFF * wave, A.y - .55 * s * s - .02 * s, A.z + s);
          pts[n - 1 - j].p.lerp(_st, w);
        }
        if (target) {
          // the hand holds the rope between two points (fi is fractional): pin both, straight through the fist
          const i0 = clamp(Math.floor(L.fi), 0, n - 2), f = L.fi - i0;
          _u.subVectors(target, A); if (_u.lengthSq() < 1e-8) _u.set(0, 0, 1); _u.normalize();
          pts[i0].p.copy(target).addScaledVector(_u, f * SEG);
          if (i0 + 1 < n - 1 || S.loose) pts[i0 + 1].p.copy(target).addScaledVector(_u, -(1 - f) * SEG);
        }
        if (guide) { const gi = clamp(Math.round(guide.fi), 0, n - 2); pts[gi].p.lerp(_t.copy(guide.at).add(guide.off), .35); }
        for (let i = 0; i < (S.loose ? n : n - 3); i++) {
          const p = pts[i].p;
          if (p.y < floorY + ROPE_R) { p.y = floorY + ROPE_R; const o = pts[i].o; o.x += (p.x - o.x) * .5; o.z += (p.z - o.z) * .5; }
          if (p.z < glassZ + ROPE_R + .005) p.z = glassZ + ROPE_R + .005;
        }
      }
    }

    // ---- sounds (all synthesised) ----
    const V0 = () => KINDS[S.kind].voice;
    const SND = {
      hup: () => { const v = V0(); sfx.tone({ type: 'triangle', f: 300 * v, f2: 520 * v, a: .01, d: .1, peak: .09 }); sfx.tone({ type: 'triangle', f: 520 * v, f2: 380 * v, at: .1, d: .08, peak: .06 }); },
      grunt: () => { const v = V0(); sfx.tone({ type: 'sine', f: 190 * v, f2: 140 * v, a: .02, d: .16, peak: .05 }); sfx.noise({ type: 'lowpass', f: 500 * v, d: .12, peak: .02 }); },
      zip: () => { sfx.noise({ type: 'bandpass', f: 3200, f2: 900, q: 3, a: .005, d: .22, peak: .06 }); sfx.tone({ type: 'sine', f: 700, f2: 350, d: .2, peak: .025 }); },
      rasp: sp => sfx.noise({ type: 'bandpass', f: 1400 + 900 * sp, q: 5, d: .05, peak: .012 + .014 * sp }),
      creak: sp => sfx.noise({ type: 'bandpass', f: 380 + 700 * sp + 200 * Math.random(), q: 9, d: .07, peak: .025 + .02 * sp }),
      stretch: k => sfx.tone({ type: 'sine', f: 180 + 380 * k, f2: 220 + 420 * k, a: .03, d: .18, peak: .025 + .03 * k }),
      squeak: () => { const v = V0(); sfx.tone({ type: 'sine', f: 900 * v, f2: 1500 * v, a: .01, d: .12, peak: .05 }); },
      pop: () => {
        sfx.tone({ type: 'sine', f: 240, f2: 1000, a: .004, d: .12, peak: .22 }); sfx.noise({ type: 'highpass', f: 1600, d: .1, peak: .1 });
        sfx.tone({ type: 'sine', f: 80, f2: 50, d: .25, peak: .12 });
        [0, 2, 4].forEach((i, k) => sfx.tone({ type: 'triangle', f: PENTA[i + 2], at: .1 + k * .08, d: .25, peak: .08 }));
      },
      wee: v => sfx.tone({ type: 'sine', f: 560 * v, f2: 1300 * v, a: .04, d: .5, peak: .07 }),
      oof: (v, big) => { sfx.tone({ type: 'sine', f: big ? 150 : 300 * Math.min(1.4, v), f2: big ? 50 : 130, d: big ? .25 : .08, peak: big ? .2 : .08 }); sfx.noise({ type: 'lowpass', f: big ? 300 : 700, d: big ? .2 : .06, peak: big ? .1 : .04 }); },
      giggle: v => { for (let i = 0; i < 4; i++) sfx.tone({ type: 'triangle', f: 900 * v * (1.3 - i * .06), f2: 900 * v * (1.05 - i * .05), at: i * .075, a: .006, d: .06, peak: .07 }); },
      cheer: v => sfx.tone({ type: 'triangle', f: 700 * v, f2: 1100 * v, a: .02, d: .14, peak: .05 }),
      dizzy: () => { for (let i = 0; i < 3; i++) sfx.tone({ type: 'sine', f: 1500 - i * 200, at: i * .12, d: .1, peak: .025 }); },
      party: () => { sfx.success(); for (let i = 0; i < 6; i++) sfx.tone({ type: 'triangle', f: pick(PENTA) * 2, at: .3 + i * .09, d: .12, peak: .05 }); },
    };

    // ---- per frame ----
    function update(dt, t, touches, hands) {
      dt = Math.min(dt, 1 / 30);
      updateRoom();
      kitIn.time.value = kitOut.time.value = t;
      S.t += dt; S.clock += dt;
      S.lastHands = hands;
      updateHands(dt, hands);

      if (S.phase === 'emerge') {
        // the stub pushes out of the portal, a point at a time
        if (N() < STUB_N && S.t > N() * .035) { mTop += SEG; pts.push(node(A, mTop)); }
        if (N() >= STUB_N && S.t > .5) { S.phase = 'pull'; S.idle = 0; }
      }
      const L = lead ? grips[lead] : null;
      if (S.phase === 'pull' && !L) S.idle += dt; else S.idle = 0;
      if (S.phase === 'pull' && S.idle > 4 && Math.random() < dt * .5) SND.grunt();

      // pulling: rope slides out of the portal, a little slower than the hand
      if (L && S.phase === 'pull') {
        const tgt = _d.copy(L.at).add(L.off), dNow = A.distanceTo(tgt);
        const have = (N() - 1 - L.fi) * SEG, need = dNow / TAUT;
        if (need > have - SEG * .5) {
          const inc = Math.max(0, dNow - L.dPrev);
          // the creature holds on: only part of the hand's motion pulls rope out; the rest slips through the fist
          const k = L.fi > 2 && S.brace <= 0 ? S.k : 1;
          const slip = inc * (1 - k);
          L.fi = Math.max(0, L.fi - slip / SEG);
          feedTo(L.fi, need);
          let gain = Math.min(inc * k, k * SPEED_CAP * dt);
          if (_a.subVectors(L.at, L.from).dot(away.subVectors(L.from, A).normalize()) > BACK_MAX) gain = 0;
          const speed = inc / dt;
          if (gain > 0) {
            S.progress += gain;
            flareK = Math.min(1, flareK + gain * 6);
            const ticks = Math.floor(S.progress / TICK);
            if (ticks > S.ticks) {
              S.ticks = ticks;
              const sp = clamp(speed / SPEED_CAP, 0, 1);
              sfx.tone({ type: 'triangle', f: PENTA[ticks % 5] * .5, d: .035, peak: .045 });
              SND.creak(sp); if (slip > 0) SND.rasp(sp);
              L.hand?.buzz?.(.22, 14);
              cheerHelpers();
              if (ticks % 6 === 0) SND.grunt();
            }
          }
          // every few pulls it braces ("hup!") and then yanks a bit back through your hand
          if (S.brace <= 0 && S.yank <= 0 && S.strokes >= S.yankAt && S.progress > .3 && S.progress / S.need < .8 && speed > .1) { S.brace = .6; SND.hup(); }
        }
        L.dPrev = dNow;
        if (S.progress >= S.need) pop();
      }
      if (S.brace > 0) {
        S.brace -= dt;
        if (S.brace <= 0) {
          const L1 = lead ? grips[lead] : null;
          if (L1 && S.phase === 'pull') { S.yanks = (S.yanks ?? 0) + 1; S.yank = .25; S.yankLeft = Math.min(YANK, S.progress / 3); SND.zip(); L1.hand?.buzz?.(.7, 120); }
          S.yankAt = S.strokes + Math.floor(rand(3, 6));
        }
      }
      if (S.yank > 0) {
        S.yank -= dt;
        const L2 = lead ? grips[lead] : null;
        if (!L2 || S.phase !== 'pull') S.yank = 0;
        else {
          // the rope slides back into the portal through the closed hand (the hand itself never moves)
          const a = Math.min(S.yankLeft, YANK / .25 * dt);
          S.yankLeft -= a; S.progress = Math.max(0, S.progress - a); S.ticks = Math.floor(S.progress / TICK);
          S.reel += a; L2.fi = Math.max(0, L2.fi - a / SEG);
          while (S.reel >= SEG) { S.reel -= SEG; reelIn(); }
          if (Math.random() < dt * 40) fx.spark({ pos: L2.at.clone(), vel: V(rand(-.3, .3), rand(.1, .5), rand(-.3, .3)), color: pick([0xffe08a, 0xffffff, COLOR]), life: .35, size: .008, grav: 1 });
        }
      }
      if (S.phase === 'pull') trimEnd();
      if (S.phase === 'popped' && S.t > 2.4) { S.phase = 'gone'; S.t = 0; poof(); }
      else if (S.phase === 'gone' && S.t > (S.partyT != null ? 3.4 : 1.6)) newRope();

      if (S.phase !== 'gone') simulate(dt, t);
      updateInside(dt, t);
      updateOutside(dt, t, touches, hands);
      draw(dt, t);
    }

    // ---- the creature(s) inside the portal ----
    const _g = V(), _gw = V(), _v0 = V(), UP = V(0, 1, 0);
    function updateInside(dt, t) {
      if (!inside.length) { inner.visible = false; bulge.visible = false; return; }
      const K = KINDS[S.kind], frac = clamp(S.progress / S.need, 0, 1);
      const pulling = !!lead && S.phase === 'pull';
      const press = smooth((frac - .8) / .2);       // the last fifth: face on the glass
      const strain = S.brace > 0 ? 1 : S.yank > 0 ? 1.4 : pulling ? .6 : 0;
      inside.forEach((c, j) => {
        const f = c.f, r = PR * lerp(.2, .42, smooth(frac)) * K.size * c.s;
        const depth = lerp(PR * .95, r * .75 + .004, smooth(frac / .8)) - c.dz * PR;
        const bob = pulling ? Math.sin(t * 9 + j) * .004 : Math.sin(t * 2 + j) * .002;
        const peek = S.idle > 4 ? smooth((S.idle - 4) / .5) * (.5 + .5 * Math.sin(S.idle * 1.3)) * PR * .3 : 0; // waiting: it peeks out
        f.root.position.set(A.x + c.dx * PR + Math.sin(t * 13) * .002 * strain, A.y - PR * .62 + bob, glassZ - depth + peek);
        f.root.rotation.x = j === 0 && press > 0 ? lerp(-.35, -.05, press) : -(.3 + .25 * strain + (S.yank > 0 ? .25 : 0));
        // braced: puffs up; pressed on the glass: squashed flat
        const sc = r / .1, puff = S.brace > 0 ? 1 + .15 * Math.sin(Math.min(1, (.6 - S.brace) / .3) * Math.PI / 2) : 1;
        if (j === 0 && press > 0) f.root.scale.set(sc * (1 + .25 * press), sc * (1 - .05 * press), sc * (1 - .45 * press));
        else f.root.scale.setScalar(sc * puff);
        f.mood = S.brace > 0 ? 'oh' : (strain > .5 || press > .3) ? 'happy' : 'smile';
        // both mittens on the rope, in front of its tummy
        _g.set(f.root.position.x, f.root.position.y + r * 1.0, f.root.position.z + r * 1.25);
        kitIn.animateFluffkin(f, dt, _v0.set(0, 0, 0), { grip: { at: toWorld(_g, _gw) }, lookAt: headW, still: !pulling });
        if (j === 0) {
          // the rope inside runs from the glass back to its mittens
          _d.subVectors(A, _g); const len = _d.length();
          inner.visible = len > .005 && S.phase !== 'popped' && S.phase !== 'gone';
          if (inner.visible) { inner.position.copy(_g).addScaledVector(_d, .5); inner.scale.set(1, len, 1); inner.quaternion.setFromUnitVectors(UP, _d.normalize()); }
        }
      });
      // the portal's skin bulges out under its face
      bulge.visible = press > 0;
      if (press > 0) { bulge.scale.set(1, 1 + .05 * Math.sin(t * 20) * press, .02 + press * .55); bulge.material.opacity = .18 + .2 * press; }
      if (press > 0 && !S.pressed) { S.pressed = true; SND.squeak(); }
      if (press > 0 && Math.random() < dt * 6 * press) SND.stretch(press);
      if (press <= 0) S.pressed = false;
    }

    // ---- POP: out into the room ----
    function pop() {
      S.phase = 'popped'; S.t = 0; S.loose = true; S.brace = S.yank = 0; S.round++;
      const K = KINDS[S.kind], c = V(A.x, A.y, glassZ + .03);
      fx.burst(c, { n: 30, colors: [COLOR, 0xffffff, 0xffe08a], speed: .7, life: .8, size: .018, grav: .3 });
      fx.burst(c, { n: 14, colors: RAINBOW, tex: 'star', speed: .5, life: .9, size: .016, grav: .5 });
      SND.pop();
      for (const h of S.lastHands) h.buzz?.(.8, 60);
      flareK = 1.6; bulge.visible = false; inner.visible = false;
      const end = pts[N() - 1]; end.o.copy(end.p).add(V(0, -.01, -.04));   // the far end flies out loose
      const party = helpers >= HELPERS_MAX;
      inside.forEach((ci, j) => {
        group.remove(ci.f.root); ci.f.dispose();
        const f = kitOut.makeFluffkin(ci.f.ci, .075 * K.size * ci.s);
        f.root.position.copy(c); group.add(f.root);
        // a landing spot on the floor in front of you, to one side; the arc stays well below your face
        const side = Math.random() < .5 ? -1 : 1;
        const to = V(clamp(head.x + side * rand(.3, .55), -PW / 2 - .5, PW / 2 + .5), floorY, clamp(head.z - rand(.35, .6), glassZ + .35, Math.max(glassZ + .4, head.z - .25)));
        outside.push({ f, state: 'fly', t: -j * .22, from: c.clone(), to, pos: c.clone(), prev: c.clone(), dur: .85, big: S.kind === 'big', v: K.voice * (ci.s < 1 ? 1.1 : 1), spin: side, join: !party });
      });
      inside.length = 0;
      if (party) startParty();
    }
    function poof() {
      for (let i = 0; i < N(); i += 5) fx.burst(pts[i].p, { n: 3, colors: [COLOR, 0xffffff], speed: .15, life: .5, size: .012, grav: 0 });
      if (pile.set) fx.burst(V(pile.x, floorY + .05, pile.z), { n: 14, colors: [COLOR, 0xffffff], speed: .3, life: .6, size: .014, grav: 0, up: .5 });
      sfx.noise({ type: 'bandpass', f: 1200, f2: 3000, q: 1.2, d: .25, peak: .04 });
      ropeMesh.visible = knot.visible = coil.visible = inner.visible = false;
      for (const g of Object.values(grips)) g.holding = false;
      lead = null;
    }
    // The fifth pop: a party, then everyone hops home and the team starts again.
    function startParty() {
      S.partyT = 0;
      later(1.4, () => { SND.party(); for (const c of outside) fx.confetti(V(c.pos.x, c.pos.y + .25, c.pos.z), 24); });
      for (const c of outside) if (c.state === 'helper' || c.state === 'hop') { c.state = 'party'; c.t = 0; }
    }
    // a tiny scheduler on game time (no real timers, so nothing outlives the game)
    const queue = [];
    function later(s, fn) { queue.push({ fn, at: S.clock + s }); }

    // ---- creatures in the room ----
    const _p = V(), _vel = V();
    function helperSpot(j) {
      const s = j % 2 ? 1 : -1, row = Math.floor(j / 2);
      return V(clamp(head.x + s * (.48 + row * .2), -PW / 2 - .9, PW / 2 + .9), floorY, clamp(head.z - .05 + row * .22, glassZ + .5, 5));
    }
    function cheerHelpers() {
      for (const c of outside) if (c.state === 'helper') { c.f.squashV -= 2.2; c.lean = .45; if (Math.random() < .35) SND.cheer(c.v); }
    }
    function updateOutside(dt, t, touches, hands) {
      for (let i = queue.length - 1; i >= 0; i--) if (S.clock >= queue[i].at) { const fn = queue[i].fn; queue.splice(i, 1); fn(); }
      const pokes = [...touches.map(q => V(q.x, q.y, q.d)), ...hands.map(h => V(h.x, h.y, h.z))];
      for (let n = outside.length - 1; n >= 0; n--) {
        const c = outside[n], f = c.f;
        c.t += dt; c.prev.copy(c.pos);
        const opts = { lookAt: headW };
        if (c.state === 'fly') {
          if (c.t < 0) { f.root.visible = false; continue; }
          f.root.visible = true;
          if (!c.wee) { c.wee = true; SND.wee(c.v); }
          const k = clamp(c.t / c.dur, 0, 1), up = Math.max(.25, c.from.y - c.to.y) * .45;
          c.pos.lerpVectors(c.from, c.to, k); c.pos.y = lerp(c.from.y, c.to.y, k) + 4 * up * k * (1 - k);
          f.root.rotation.x += dt * 9 * c.spin;
          opts.flail = true; opts.air = true;
          if (k >= 1) {
            c.state = 'tumble'; c.t = 0; c.pos.y = floorY; SND.oof(c.v, c.big); f.squashV = -6;
            if (c.big) for (const h of hands) h.buzz?.(.9, 140);   // a floor-shaking thump
            c.roll = V(c.to.x - c.from.x, 0, c.to.z - c.from.z).normalize().multiplyScalar(.35);
          }
        } else if (c.state === 'tumble') {
          // bounce twice and roll over once or twice
          const k = clamp(c.t / .9, 0, 1);
          c.pos.x += c.roll.x * dt / .9; c.pos.z += c.roll.z * dt / .9;
          c.pos.y = floorY + Math.abs(Math.sin(k * Math.PI * 2)) * .09 * (1 - k);
          f.root.quaternion.setFromAxisAngle(_a.set(c.roll.z, 0, -c.roll.x).normalize(), -k * Math.PI * 2 * (c.big ? 1 : 2));
          opts.flail = true;
          if (k >= 1) { c.state = 'dizzy'; c.t = 0; f.root.rotation.set(0, 0, 0); SND.dizzy(); addStars(c); }
        } else if (c.state === 'dizzy') {
          f.root.rotation.set(0, Math.atan2(head.x - c.pos.x, head.z - c.pos.z), Math.sin(c.t * 5) * .18 * (1 - c.t / 1.6));
          opts.sleepy = true;
          if (c.t > 1.6) {
            removeStars(c); f.squashV = -4; SND.giggle(c.v);
            if (c.join && helpers < HELPERS_MAX) { c.slot = helpers++; c.state = 'hop'; c.t = 0; c.hopFrom = c.pos.clone(); c.hopTo = helperSpot(c.slot); }
            else { c.state = 'home'; c.t = 0; c.hopFrom = c.pos.clone(); }
          }
        } else if (c.state === 'hop') {
          const k = clamp(c.t / .7, 0, 1);
          c.pos.lerpVectors(c.hopFrom, c.hopTo, smooth(k)); c.pos.y = floorY + Math.sin(k * Math.PI) * .18;
          f.root.rotation.set(0, Math.atan2(c.hopTo.x - c.hopFrom.x, c.hopTo.z - c.hopFrom.z), 0);
          opts.air = k > .1 && k < .9;
          if (k >= 1) { c.state = 'helper'; c.t = 0; c.lean = 0; }
        } else if (c.state === 'helper') {
          // pulls along with you: faces the wall, half turned to you, mittens out on an invisible rope
          const spot = helperSpot(c.slot);
          if (spot.distanceTo(c.pos) > .5) { c.state = 'hop'; c.t = 0; c.hopFrom = c.pos.clone(); c.hopTo = spot; }
          c.lean = Math.max(0, (c.lean ?? 0) - dt * 1.5);
          const toWall = Math.atan2(A.x - c.pos.x, A.z - c.pos.z), toYou = Math.atan2(head.x - c.pos.x, head.z - c.pos.z);
          f.root.rotation.set(-(.12 + c.lean * .5), toWall + Math.atan2(Math.sin(toYou - toWall), Math.cos(toYou - toWall)) * .45, 0, 'YXZ');
          _g.set(0, f.cy * 1.6, f.r * 2.4).applyEuler(f.root.rotation).add(c.pos);
          opts.grip = { at: toWorld(_g, V()) };
          f.mood = c.lean > .2 ? 'happy' : 'smile';
        } else if (c.state === 'party') {
          c.pos.y = floorY + Math.abs(Math.sin(c.t * 7 + n)) * .12;
          opts.wiggle = true; f.mood = 'happy';
          if (c.t > 3) { c.state = 'home'; c.t = 0; c.hopFrom = c.pos.clone(); }
        } else if (c.state === 'home') {
          // a big hop back into the portal
          const k = clamp(c.t / .9, 0, 1);
          c.pos.lerpVectors(c.hopFrom, _p.set(A.x, A.y, glassZ - .05), smooth(k)); c.pos.y += Math.sin(k * Math.PI) * .35;
          f.root.scale.setScalar(Math.max(.01, 1 - smooth((k - .7) / .3)));
          opts.air = true;
          if (k >= 1) { fx.burst(V(A.x, A.y, glassZ + .03), { n: 8, colors: [COLOR, 0xffffff], speed: .2, life: .4, size: .01 }); removeStars(c); group.remove(f.root); f.dispose(); outside.splice(n, 1); continue; }
        }
        // touch one: it giggles and bounces
        if (c.state === 'helper' || c.state === 'dizzy') {
          _vel.set(c.pos.x, c.pos.y + f.cy, c.pos.z);
          const near = pokes.some(p => p.distanceTo(_vel) < f.r * 1.6 + .05);
          if (near && !c.touched) { SND.giggle(c.v); f.squashV = -5; f.mood = 'happy'; }
          c.touched = near;
        }
        f.root.position.copy(c.pos);
        _vel.subVectors(c.pos, c.prev).divideScalar(Math.max(dt, 1e-3));
        kitOut.animateFluffkin(f, dt, _vel, opts);
        if (c.stars) c.stars.forEach((s, i) => { const a = t * 4 + i * Math.PI * 2 / 3; s.position.set(c.pos.x + Math.cos(a) * f.r * 1.3, c.pos.y + f.cy * 2.3, c.pos.z + Math.sin(a) * f.r * 1.3); });
      }
      if (S.partyT != null) { S.partyT += dt; if (!outside.length) { S.partyT = null; helpers = 0; } }
    }
    function addStars(c) {
      c.stars = [0, 1, 2].map(() => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(.035, .035), new THREE.MeshBasicMaterial({ map: textures().star, color: 0xffe066, transparent: true, depthWrite: false, toneMapped: false }));
        group.add(m); stars.push(m); return m;
      });
    }
    function removeStars(c) { for (const m of c.stars ?? []) { group.remove(m); m.geometry.dispose(); m.material.dispose(); stars.splice(stars.indexOf(m), 1); } c.stars = null; }

    // ---- drawing the rope ----
    const T = V(), Nn = V(), B = V(), prevN = V(0, 1, 0), P = V();
    function draw(dt, t) {
      const n = N();
      flareK *= Math.exp(-dt * 3);
      flare.material.opacity = (S.phase === 'gone' ? 0 : .16) + .55 * Math.min(1, flareK);
      flare.scale.setScalar(PR * (2.8 + Math.max(0, flareK - 1) * 3));
      collar.visible = S.phase !== 'gone';
      if (!ropeMesh.visible || !n) return;
      const L = lead ? grips[lead] : null;
      const tight = L ? clamp((A.distanceTo(pts[Math.floor(L.fi)].p) / Math.max(SEG, (n - 1 - L.fi) * SEG) - .93) / .06, 0, 1) : 0;
      prevN.set(0, 1, 0);
      for (let i = 0; i < n; i++) {
        const a = pts[Math.max(0, i - 1)].p, b = pts[Math.min(n - 1, i + 1)].p;
        T.subVectors(b, a); if (T.lengthSq() < 1e-10) T.set(0, 0, 1); T.normalize();
        Nn.copy(prevN).addScaledVector(T, -prevN.dot(T)); if (Nn.lengthSq() < 1e-6) Nn.set(1, 0, 0).addScaledVector(T, -T.x); Nn.normalize(); prevN.copy(Nn);
        B.crossVectors(T, Nn);
        P.copy(pts[i].p);
        // taut: a fine quiver along the tight part
        if (tight > 0 && L && i > L.fi && i < n - 1) { const w = Math.sin((i - L.fi) / (n - 1 - L.fi) * Math.PI); P.addScaledVector(Nn, Math.sin(t * 70 + i * .9) * .004 * tight * w); }
        for (let j = 0; j <= RS; j++) {
          const ang = j / RS * Math.PI * 2, c = Math.cos(ang), s = Math.sin(ang), o = i * ringV + j;
          const nx = Nn.x * c + B.x * s, ny = Nn.y * c + B.y * s, nz = Nn.z * c + B.z * s;
          pos[o * 3] = P.x + nx * ROPE_R; pos[o * 3 + 1] = P.y + ny * ROPE_R; pos[o * 3 + 2] = P.z + nz * ROPE_R;
          nor[o * 3] = nx; nor[o * 3 + 1] = ny; nor[o * 3 + 2] = nz;
          uv[o * 2] = pts[i].m / .08; uv[o * 2 + 1] = j / RS;
        }
      }
      geo.attributes.position.needsUpdate = geo.attributes.normal.needsUpdate = geo.attributes.uv.needsUpdate = true;
      geo.setDrawRange(0, Math.max(0, n - 1) * RS * 6);
      knot.position.copy(pts[0].p);
      if (n > 1) knot.quaternion.setFromUnitVectors(V(0, 0, 1), T.subVectors(pts[0].p, pts[1].p).normalize());
      if (pile.set && pile.len > 0) {
        coil.visible = true;
        pile.shown += (pile.len - pile.shown) * Math.min(1, dt * 6);
        coil.position.set(pile.x, floorY, pile.z);
        coilGeo.setDrawRange(0, Math.min(COIL_T, Math.floor(pile.shown / coilLen * COIL_T)) * RS * 6);
      }
    }

    newRope();
    const api = {
      get state() {
        return { phase: S.phase, kind: S.kind, need: +S.need.toFixed(2), k: S.k, progress: +S.progress.toFixed(3), points: N(), lead, holding: Object.fromEntries(Object.entries(grips).map(([k, g]) => [k, g.holding])),
          fi: lead ? +grips[lead].fi.toFixed(2) : null, pile: +pile.len.toFixed(2), knot: pts[0]?.p.toArray().map(v => +v.toFixed(3)), floorY: +floorY.toFixed(3),
          brace: S.brace > 0, yank: S.yank > 0, yanks: S.yanks ?? 0, rounds: S.round, inside: inside.length, outside: outside.map(c => c.state), helpers, stencil: REF };
      },
    };
    if (import.meta.env?.DEV) { api.rope = () => pts.map(q => q.p.toArray()); api.setProgress = k => { S.progress = k * S.need; }; api.creature = () => inside[0] ? toWorld(inside[0].f.root.position).toArray() : null; window.__gameApi = api; }
    return {
      update,
      get state() { return api.state; },
      dispose() {
        for (const c of [...inside, ...outside]) c.f.dispose();
        for (const m of stars) { m.geometry.dispose(); m.material.dispose(); }
        queue.length = 0;
      },
    };
  },
};

// Flumpkin Catch: grab them and put them in the bird cage (Kas, 2026-12-07:
// "the player needs to grab them by hand and then put them in a bird cage,
// then the game is done, that's it").
//
// 10 to 15 Flumpkins (Kas's StarSoot soot sprites, 20% bigger than before)
// pour out of the game's portal and play all over the room: they hop about,
// climb onto real furniture (always on top of it, never inside), cling to the
// wall pane, hold hands, pull faces at you and now and then dodge a hand.
// Grab one (the SDK's own grab: pinch or squeeze), and it wriggles and kicks in
// your hand. Bring it to the bird cage (touch the cage with it, or let go near
// it) and the door flips open and it hops in. Let go anywhere else and it drops
// and runs off. When every one is in the cage they all cheer, and the sign on
// the cage shows how long it took. Touch the cage's glowing latch to let them
// all out and play again.
//
// Coordinates are wall-local metres (x across, y up, z out of the wall into
// the room). The wall is always upright, so -y is straight down and the real
// floor is at y = -(height of the wall centre).
//
// Grabbing is custom (see "grabbing" below: a closing hand, an open hand they
// hop into, or two cupped hands; SDK OneHandGrabbable needed a precise pinch). Furniture comes from the SDK's scene understanding (room setup) and the
// room's extent from its planes (`space()`).
import * as THREE from '@iwsdk/core';
import { ContactShadow } from '@iwsdk/core';
import { rand, pick, canvasTex, backdrop, sfx, PENTA } from '../kit.js';
import { fluffkinKit, FLUFF_COLOURS } from './fluffkin-model.js';
import { VOID_GEO, voidMaterial } from './space-hole.js';
import { makeCage, cageSlots, CAGE_R, CAGE_H } from './cage.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UPV = V(0, 1, 0);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lerp = (a, b, k) => a + (b - a) * k;
const easeOut = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const yawTo = (dx, dz) => Math.atan2(dx, dz);
const angleLerp = (a, b, k) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return a + d * k; };

const C_R = .0768;           // Flumpkin radius: 20% bigger than the old .064 (Kas, 2026-12-07)
const SEP = .32;             // how close two Flumpkins on the ground may stand (centre to centre)
const BUDDY_GAP = .24;
const MIN_N = 10, MAX_N = 15; // how many come out (Kas: "10 - 15 of them")
const CAGE_FLOOR = .72;      // the cage's floor above the real floor: easy for a child to reach
const CAGE_SCALE = .8;       // a Flumpkin in the cage, so 15 fit
const HOP = 1.1;             // hop time multiplier
const DODGE = .08;           // chance a free one hops away from a reaching hand (rare: catching should be easy)
const FALL_G = 6;            // a dropped one falls a bit floaty

// ---- sounds (played through the shared synth or each Flumpkin's own voice) ----
// Creature voices come from where each Flumpkin is: a PositionalAudio on the
// SDK's AudioListener (on the player's head), fed by this little synth.
let NOISE = null;
function busEnv(g, t, o) {
  const a = o.a ?? .005, d = o.d ?? .2, peak = o.peak ?? .2;
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d);
  return t + a + d + .02;
}
function busTone(o) {
  const c = o.bus.context, t = c.currentTime + (o.at ?? 0), osc = c.createOscillator(), g = c.createGain();
  osc.type = o.type ?? 'sine'; osc.frequency.setValueAtTime(o.f ?? 440, t);
  if (o.f2) osc.frequency.exponentialRampToValueAtTime(o.f2, t + (o.a ?? .005) + (o.d ?? .2));
  osc.connect(g).connect(o.bus); osc.start(t); osc.stop(busEnv(g, t, o));
}
function busNoise(o) {
  const c = o.bus.context, t = c.currentTime + (o.at ?? 0);
  if (!NOISE || NOISE.sampleRate !== c.sampleRate) { NOISE = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = NOISE.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  src.buffer = NOISE; f.type = o.type ?? 'bandpass'; f.Q.value = o.q ?? 1; f.frequency.setValueAtTime(o.f ?? 1500, t);
  if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + (o.a ?? .005) + (o.d ?? .2));
  src.connect(f).connect(g).connect(o.bus); src.start(t); src.stop(busEnv(g, t, o));
}
const tone = o => { if (o.bus) { try { busTone(o); return; } catch { /* fall back */ } } sfx.tone(o); };
const noise = o => { if (o.bus) { try { busNoise(o); return; } catch { /* fall back */ } } sfx.noise(o); };
const SND = {
  rift() {
    tone({ type: 'sine', f: 55, f2: 190, a: .05, d: .7, peak: .3 });
    noise({ type: 'bandpass', f: 300, f2: 2400, q: 1.5, a: .2, d: .5, peak: .1 });
    [1318.5, 1760, 2349.3].forEach((f, i) => tone({ f, at: .35 + i * .06, d: .4, peak: .04 }));
  },
  chirp(p = 900, bus) { tone({ bus, type: 'triangle', f: p, f2: p * 1.5, a: .01, d: .08, peak: .12 }); tone({ bus, type: 'triangle', f: p * 1.5, f2: p * 1.12, at: .09, a: .01, d: .11, peak: .1 }); },
  giggle(p = 900, bus) { for (let i = 0; i < 4; i++) tone({ bus, type: 'triangle', f: p * (1.3 - i * .06), f2: p * (1.05 - i * .05), at: i * .075, a: .006, d: .06, peak: .09 }); },
  wee(p = 900, bus) { tone({ bus, type: 'sine', f: p * .7, f2: p * 1.7, a: .03, d: .3, peak: .08 }); },
  land(bus) { tone({ bus, f: 300, f2: 130, d: .07, peak: .07 }); noise({ bus, type: 'lowpass', f: 700, d: .05, peak: .04 }); },
  pop(freq = 1000, vol = .6, bus) { noise({ bus, type: 'bandpass', f: freq * 2, q: 2.5, a: .002, d: .05, peak: .12 * vol }); tone({ bus, f: freq, f2: freq * .5, a: .002, d: .06, peak: .1 * vol }); },
  close() { noise({ type: 'bandpass', f: 2400, f2: 500, a: .1, d: .5, peak: .06 }); [1568, 1318.5, 1046.5].forEach((f, i) => tone({ f, at: i * .09, d: .35, peak: .05 })); },
  // picked up: a surprised "eep!"
  eep(p = 900, bus) { tone({ bus, type: 'triangle', f: p * 1.1, f2: p * 2.2, a: .006, d: .12, peak: .14 }); tone({ bus, type: 'sine', f: p * 2.2, f2: p * 1.8, at: .12, a: .01, d: .1, peak: .06 }); },
  // wriggling: little cross squeaks
  squirm(p = 900, bus) { const f = p * rand(1.1, 1.6); tone({ bus, type: 'triangle', f, f2: f * rand(.7, 1.3), a: .006, d: rand(.05, .1), peak: .07 }); },
  // the cage door: a bright metal clink
  clink() { [2637, 3520].forEach((f, i) => tone({ type: 'triangle', f, at: i * .03, a: .002, d: .18, peak: .05 })); noise({ type: 'highpass', f: 4000, a: .001, d: .04, peak: .03 }); },
  // one more in the cage: a note that climbs with the count
  caged(n) { const f = PENTA[Math.min(PENTA.length - 1, n % PENTA.length)] * (n >= PENTA.length ? 2 : 1); tone({ type: 'sine', f, a: .004, d: .4, peak: .1 }); tone({ type: 'triangle', f: f * 1.5, at: .08, a: .004, d: .3, peak: .05 }); },
  party() { [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => { tone({ type: 'square', f, at: i * .08, d: .16, peak: .035 }); tone({ f, at: i * .08, d: .5, peak: .09 }); }); },
  open() { [784, 988, 1175, 1568].forEach((f, i) => tone({ type: 'triangle', f, at: i * .06, d: .2, peak: .05 })); },
  // a big sleepy yawn: a long falling sigh
  yawn(p = 900, bus) { tone({ bus, type: 'sine', f: p * .55, f2: p * .9, a: .25, d: .5, peak: .06 }); tone({ bus, type: 'sine', f: p * .9, f2: p * .4, at: .7, a: .05, d: .7, peak: .06 }); },
  // "ah... ah... choo!"
  ahh(p = 900, bus) { tone({ bus, type: 'triangle', f: p * .8, f2: p * 1.1, a: .1, d: .35, peak: .05 }); },
  choo(p = 900, bus) { noise({ bus, type: 'bandpass', f: 2600, f2: 900, q: .8, a: .004, d: .16, peak: .14 }); tone({ bus, type: 'triangle', f: p * 1.4, f2: p * .7, a: .004, d: .12, peak: .08 }); },
  // giving up in your hand: a little deflating sigh
  sigh(p = 900, bus) { tone({ bus, type: 'sine', f: p * .9, f2: p * .5, a: .03, d: .45, peak: .06 }); },
  // whoops: a wobbly falling note
  oops(p = 900, bus) { tone({ bus, type: 'triangle', f: p * 1.2, f2: p * .6, a: .01, d: .25, peak: .07 }); },
  // rattling the cage bars
  rattle() { for (let i = 0; i < 3; i++) tone({ type: 'triangle', f: rand(2200, 3200), at: i * .05, a: .002, d: .06, peak: .025 }); },
};

// A soft round shadow under each Flumpkin, so they sit on the real floor.
let shadowTex = null;
const blobShadowTex = () => shadowTex ?? (shadowTex = (() => {
  const t = canvasTex(64, 64, g => { const gr = g.createRadialGradient(32, 32, 2, 32, 32, 31); gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
  t.userData.shared = true; return t;
})());

// Furniture labels from Quest's room setup that are not furniture to play on
const SKIP_LABELS = ['wall', 'floor', 'ceiling', 'door', 'door frame', 'window', 'window frame', 'wall art', 'global mesh', 'invisible wall face'];
// things to keep out of but never stand on
const NO_TOP = ['lamp', 'plant', 'screen'];

export default {
  create({ PW, PH, group, fx, room: hook, head: headObj, listener: getListener = () => null, world = null, space = null }) {
    const kit = fluffkinKit();
    const _a = V(), _b = V(), _c = V(), _d = V(), _g = V();

    // ---- where things are: the player's head and the floor, in wall coordinates ----
    const headW = V(0, 1.4, 2), head = V(0, 0, 1.5), headRight = V(1, 0, 0), headFwd = V(0, 0, -1);
    const inv = new THREE.Matrix4(), _q = new THREE.Quaternion();
    const room = { floorY: -1.3 };
    const ROAM_R = 2.1, roamC = V(0, 0, 1.5), headFwdL = V(0, 0, 1), _ft = V();
    let roamSet = false, box = null, boxT = 0;
    function updateRoom(dt) {
      group.updateWorldMatrix(true, false);
      inv.copy(group.matrixWorld).invert();
      if (headObj) { headObj.getWorldPosition(headW); headObj.getWorldQuaternion(_q); headRight.set(1, 0, 0).applyQuaternion(_q); headFwd.set(0, 0, -1).applyQuaternion(_q); }
      head.copy(headW).applyMatrix4(inv);
      headFwdL.copy(headFwd).transformDirection(inv).setY(0).normalize();
      // the wall is upright: local y is world y, so the floor (world y = 0) is here
      room.floorY = -group.matrixWorld.elements[13];
      // the space they roam: a circle round where you stand (follows you slowly)...
      if (!roamSet) { roamC.copy(head); roamSet = true; } else { roamC.x += (head.x - roamC.x) * .01; roamC.z += (head.z - roamC.z) * .01; }
      // ...inside the real room (the room scan), and only in front of the wall when a real wall is close behind it
      boxT -= dt;
      if (boxT <= 0 && space) { boxT = 1; try { box = space(); } catch { box = null; } }
    }

    // ---- the wall: a deep-space window the hole opens in (only when not launched from the glass wall) ----
    const back = backdrop(PW, PH, (g, w, h) => {
      const gr = g.createRadialGradient(w / 2, h * .45, 10, w / 2, h / 2, w * .7);
      gr.addColorStop(0, '#2a1a5e'); gr.addColorStop(1, '#090418'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(255,255,255,${.2 + Math.random() * .6})`; const s = Math.random() < .1 ? 3 : 1.5; g.fillRect(Math.random() * w, Math.random() * h, s, s); }
    }, 1024);
    back.frustumCulled = false;
    if (!headObj) back.onBeforeRender = (r, s, cam) => { headW.setFromMatrixPosition(cam.matrixWorld); _q.setFromRotationMatrix(cam.matrixWorld); headRight.set(1, 0, 0).applyQuaternion(_q); headFwd.set(0, 0, -1).applyQuaternion(_q); };
    if (!hook) group.add(back);

    // ---- real furniture (the SDK's scene understanding of Quest's room setup) ----
    // Every piece is a box the Flumpkins never go inside. Tables, sofas, beds
    // and the like (tops between 15 cm and 1.3 m) are also tops they stand on:
    // a hop that ends over one lands on top of it. Refreshed every two seconds;
    // with no room setup the list is empty and they stay on the floor.
    const obstacles = [];   // {x0, x1, z0, z1, y (top), top (can stand on), label}
    let surfT = 0;
    const _bx = new THREE.Box3();
    function updateObstacles(dt) {
      surfT -= dt;
      if (surfT > 0) return;
      surfT = 2;
      let list = [];
      try { list = hook?.furniture?.() ?? []; } catch { list = []; }
      obstacles.length = 0;
      for (const f of list) {
        const label = (f.label || '').toLowerCase();
        if (SKIP_LABELS.includes(label)) continue;
        _bx.set(_a.fromArray(f.min), _b.fromArray(f.max)).applyMatrix4(inv);
        const up = _bx.max.y - room.floorY, w = _bx.max.x - _bx.min.x, d = _bx.max.z - _bx.min.z;
        if (up < .04 || w > 6 || d > 6) continue;
        obstacles.push({ x0: _bx.min.x, x1: _bx.max.x, z0: _bx.min.z, z1: _bx.max.z, y: _bx.max.y, label, top: !NO_TOP.includes(label) && up > .15 && up < 1.3 && w > .25 && d > .25 });
      }
      // the cage and its stand: keep out from under it
      if (cage) obstacles.push({ x0: cage.root.position.x - CAGE_R - .05, x1: cage.root.position.x + CAGE_R + .05, z0: cage.root.position.z - CAGE_R - .05, z1: cage.root.position.z + CAGE_R + .05, y: cage.root.position.y + cage.topY, label: 'cage', top: false });
    }
    // The ground at (x, z): {y, sf (the top it is, or null for the floor)}, or
    // null where a Flumpkin can't stand (against or inside a piece of furniture,
    // too near the edge of a top, or outside the room).
    function groundAt(x, z) {
      let y = room.floorY, sf = null;
      for (const o of obstacles) {
        const out = C_R + .02;
        if (x < o.x0 - out || x > o.x1 + out || z < o.z0 - out || z > o.z1 + out) continue;
        const m = .07;
        if (o.top && x > o.x0 + m && x < o.x1 - m && z > o.z0 + m && z < o.z1 - m) { if (o.y > y) { y = o.y; sf = o; } continue; }
        return null;
      }
      return { y, sf };
    }
    // does a hop from a to b (arc height h over the straight line) clear every piece of furniture?
    // (the top it starts on or lands on doesn't count)
    const onTop = (o, p) => o.top && Math.abs(o.y - p.y) < .03 && p.x > o.x0 && p.x < o.x1 && p.z > o.z0 && p.z < o.z1;
    function pathClear(a, b, h) {
      for (const u of [.2, .4, .6, .8]) {
        const x = lerp(a.x, b.x, u), z = lerp(a.z, b.z, u), y = lerp(a.y, b.y, u) + 4 * h * u * (1 - u);
        for (const o of obstacles) {
          if (x < o.x0 - .04 || x > o.x1 + .04 || z < o.z0 - .04 || z > o.z1 + .04 || y >= o.y + .02) continue;
          if (onTop(o, a) || onTop(o, b)) continue;
          return false;
        }
      }
      return true;
    }
    // inside the room, round you, and not inside the glass wall itself
    const insideRoom = (p, margin = .2) => Math.hypot(p.x - roamC.x, p.z - roamC.z) < ROAM_R - margin
      && !(Math.abs(p.z) < .14 && Math.abs(p.x) < PW / 2 + .1)
      && (!box || (p.x > box.x0 && p.x < box.x1 && p.z > box.z0 && p.z < box.z1));
    // a hop from in front of the glass to behind it (or back) has to go round its ends
    function throughGlass(a, b) {
      if ((a.z > 0) === (b.z > 0)) return false;
      const u = a.z / (a.z - b.z), x = a.x + (b.x - a.x) * u;
      return Math.abs(x) < PW / 2 + .12;
    }
    // how high a hop must go to get from a to b
    const hopH = (a, b, h) => { const rise = b.y - a.y; return rise > .02 ? Math.max(h, rise + .12) : h; };

    // ---- the bird cage, standing on the floor beside the wall ----
    let cage = null;
    const slots = cageSlots();
    const cageInv = new THREE.Matrix4();
    function placeCage() {
      updateRoom(0); updateObstacles(0);
      const portalX = hook ? hook.portal.x : 0;
      const side = portalX > .05 ? -1 : 1;
      const cands = [
        V(side * (PW / 2 + .4), 0, .35), V(-side * (PW / 2 + .4), 0, .35),
        V(side * (PW / 2 - .1), 0, .55), V(-side * (PW / 2 - .1), 0, .55), V(0, 0, .6),
      ];
      let at = cands[0];
      for (const p of cands) {
        if (box && (p.x < box.x0 + .3 || p.x > box.x1 - .3 || p.z > box.z1 - .3 || p.z < box.z0)) continue;
        let ok = true;
        for (const k of [[0, 0], [.3, 0], [-.3, 0], [0, .3], [0, -.3]]) { const g = groundAt(p.x + k[0], p.z + k[1]); if (!g || g.sf) { ok = false; break; } }
        if (ok) { at = p; break; }
      }
      cage = makeCage({ standH: CAGE_FLOOR });
      cage.root.position.set(at.x, room.floorY + CAGE_FLOOR, at.z);
      // the door faces where you are standing
      cage.root.rotation.y = yawTo(head.x - at.x, head.z - at.z);
      group.add(cage.root);
      surfT = 0;
    }
    placeCage();
    const cageLocal = (p, out = V()) => out.copy(p).applyMatrix4(cageInv);
    const cageToWall = (p, out = V()) => out.copy(p).applyMatrix4(cage.root.matrix);
    const cageCentre = (out = V()) => cageToWall(_g.set(0, CAGE_H * .5, 0), out);
    // a held one touching the cage (a generous zone round it)
    const _cl = V();
    const inCage = p => { cageLocal(p, _cl); return Math.hypot(_cl.x, _cl.z) < CAGE_R + .1 && _cl.y > -.08 && _cl.y < cage.topY + .08; };

    // ---- the hole in the wall they come out of ----
    const portals = [];
    function sparkles(pos, n, colors, speed = .8, size = .03) {
      for (let i = 0; i < n; i++) fx.spark({ pos, vel: _d.set(rand(-1, 1), rand(-.4, 1), rand(-1, 1)).normalize().multiplyScalar(speed * rand(.4, 1)), tex: 'star', color: colors[i % colors.length], life: rand(.5, .9), grav: .4, drag: 2, size, spin: 4 });
    }
    function suckIn(p) {
      const a = rand(0, Math.PI * 2), rr = p.R * rand(1.5, 2.1);
      const from = _a.set(p.P.x + Math.cos(a) * rr, p.P.y + Math.sin(a) * rr, p.P.z + rand(0, .05));
      const vel = _b.subVectors(p.P, from).multiplyScalar(2.2).add(_c.set(-Math.sin(a), Math.cos(a), 0).multiplyScalar(.5));
      fx.spark({ pos: from, vel, color: pick([0xb38cff, 0x8ff7ff, 0xff9ecb]), life: .45, grav: 0, drag: .5, size: .012 });
    }
    const holeR = clamp(Math.min(PW, PH) * .26, .1, .22);
    // Launched from the glass wall, they pour out of the game's own portal (the wall keeps it open)
    const homePortal = hook ? { P: V(hook.portal.x, hook.portal.y, hook.glassZ + .004), n: V(0, 0, 1), R: hook.portal.r, Rmax: hook.portal.r, state: 'open', age: 0, fixed: true } : null;
    if (homePortal) portals.push(homePortal);
    function openPortal(P) {
      const p = { P: P.clone(), n: V(0, 0, 1), R: 0, Rmax: holeR, state: 'opening', age: 0 };
      p.mat = voidMaterial(); p.mesh = new THREE.Mesh(VOID_GEO, p.mat);
      p.mesh.position.copy(p.P); p.mesh.scale.setScalar(.001); p.mesh.renderOrder = 3;
      group.add(p.mesh); portals.push(p); SND.rift();
      return p;
    }
    function closePortal(p) { if (p.fixed || p.state !== 'open') return; p.state = 'closing'; p.age = 0; SND.close(); }
    function updatePortal(p, dt, t) {
      p.age += dt;
      if (p.fixed) { if (pouring() && Math.random() < dt * 8) suckIn(p); return; }
      const u = p.mat.uniforms; u.uTime.value = t;
      if (p.state === 'opening') {
        const k = p.age / .55;
        p.R = p.Rmax * (k < 1 ? Math.sin(k * Math.PI * .62) / Math.sin(Math.PI * .62) + .12 * Math.sin(k * Math.PI) : 1);
        u.uFlash.value = Math.max(0, 1 - p.age * 4);
        if (p.age > .55) { p.state = 'open'; p.age = 0; sparkles(p.P, 10, [0xb38cff, 0x8ff7ff, 0xffffff], 1.1); }
      } else if (p.state === 'open') {
        p.R = p.Rmax * (1 + .035 * Math.sin(t * 3.1)); u.uFlash.value = 0;
        if (Math.random() < dt * 6) suckIn(p);
      } else if (p.state === 'closing') {
        const k = smooth(p.age / .6);
        p.R = p.Rmax * (1 - k);
        if (p.age > .6) { group.remove(p.mesh); p.mat.dispose(); portals.splice(portals.indexOf(p), 1); return; }
      }
      p.mesh.scale.setScalar(Math.max(.001, p.R));
    }
    const portalMouth = (p, out = V()) => out.copy(p.P).addScaledVector(p.n, .17).addScaledVector(UPV, -C_R * .95);
    const portalInside = (p, out = V()) => out.copy(p.P).addScaledVector(p.n, -.04).addScaledVector(UPV, -C_R * .95);

    // ---- grabbing (Kas 2026-12-08: "make it easy") ----
    // Custom on purpose: the SDK's OneHandGrabbable only holds on a pinch inside
    // a 7 cm sphere at the hand, which was too fiddly for a child on a moving
    // creature. Here a hand simply closes round one (any finger curl, or a
    // pinch, or a controller's trigger) within REACH of the palm; an open hand
    // held near one makes it hop into the palm by itself; and two cupped hands
    // round one scoop it up. Either hand works, and each can hold one.
    // The stage entity (copying the game group's pose) carries the SDK contact shadows.
    const stageRoot = new THREE.Group();
    const stageEntity = world ? world.createTransformEntity(stageRoot) : null;
    function syncStage() { group.matrixWorld.decompose(stageRoot.position, stageRoot.quaternion, stageRoot.scale); }
    const REACH = .19;        // palm to Flumpkin centre for a closing hand to catch it
    const LURE = .32;         // an open hand this near: it hops into your palm
    const grabbers = new Map();
    const grabberOf = id => grabbers.get(id) ?? grabbers.set(id, { id, palm: V(), up: V(0, 1, 0), vel: V(), prev: null, closed: false, closeT: 9, lostT: 0, seen: false, holding: null, lureC: null, lureT: 0, hand: true, speed: 0 }).get(id);
    const isHeld = c => c.demoHeld || !!c.heldBy;
    const catchable = c => c.grabbable && ['idle', 'taunt', 'walk', 'hop', 'crouch', 'cling', 'fall', 'stumble'].includes(c.state) && !c.heldBy && !c.demoHeld;
    function nearestFree(p, r) {
      let best = null, bd = r;
      for (const c of creatures) { if (!catchable(c)) continue; const d = creatureCenter(c, _g).distanceTo(p); if (d < bd) { bd = d; best = c; } }
      return best;
    }
    function updateGrabbers(dt, hands) {
      for (const g of grabbers.values()) g.seen = false;
      for (const h of hands) {
        const g = grabberOf(h.id); g.seen = true; g.lostT = 0; g.hand = !!h.hand;
        const sh = h.shape;
        if (sh) { g.palm.set(sh.palm.x, sh.palm.y, sh.palm.z); g.up.set(sh.normal.x, sh.normal.y, sh.normal.z).normalize(); }
        else { g.palm.set(h.x, h.y, h.z); g.up.set(0, 1, 0); }
        if (g.prev) { _a.subVectors(g.palm, g.prev).divideScalar(Math.max(dt, 1e-3)); g.vel.lerp(_a, Math.min(1, dt * 20)); } else g.prev = V();
        g.prev.copy(g.palm); g.speed = g.vel.length();
        // closed: fingers curled (or a pinch); a controller: the trigger
        const curl = sh ? Math.max(sh.curl, (sh.pinch ?? 0) > .85 ? 1 : 0) : (h.active ? 1 : 0);
        const was = g.closed;
        if (!g.closed && curl > .5) g.closed = true; else if (g.closed && curl < .32) g.closed = false;
        if (g.closed && !was) g.closeT = 0; else g.closeT += dt;
        if (g.holding) {
          const c = g.holding;
          if (!creatures.includes(c) || c.heldBy !== g) { g.holding = null; continue; }
          c.holdMode = g.closed ? 'fist' : 'palm';
          // let go: an open hand turned over, or flung open fast (a throw); a controller lets go with the trigger
          if (!g.closed && (!g.hand || g.up.y < -.15 || (was && g.speed > 1.4))) { drop(c, g.vel); continue; }
          continue;
        }
        // a hand closing round one (just closed, or closing as it arrives)
        if (g.closed && g.closeT < .35) { const c = nearestFree(g.palm, REACH); if (c) { hold(c, g, 'fist'); continue; } }
        // an open hand held out near it, palm up: it hops in
        if (!g.closed && g.hand && g.up.y > .2) {
          const c = nearestFree(g.palm, LURE);
          if (c && c === g.lureC) g.lureT += dt; else { g.lureC = c; g.lureT = 0; }
          if (c && g.lureT > .22 && c.state !== 'fall' && c.state !== 'cling' && g.speed < 1.2) { hopIn(c, g); g.lureC = null; }
        } else g.lureC = null;
      }
      // two cupped hands round one
      const gs = [...grabbers.values()].filter(g => g.seen && !g.holding);
      if (gs.length === 2 && gs[0].palm.distanceTo(gs[1].palm) < .34) {
        _b.addVectors(gs[0].palm, gs[1].palm).multiplyScalar(.5);
        const c = nearestFree(_b, .17);
        if (c) hold(c, gs[0].palm.distanceTo(_b) < gs[1].palm.distanceTo(_b) ? gs[0] : gs[1], 'palm');
      }
      // a hand gone (tracking lost, or it went to the pull-ring): what it held drops
      for (const g of grabbers.values()) {
        if (g.seen) continue;
        g.lostT += dt; g.prev = null; g.closed = false; g.lureC = null;
        if (g.holding && g.lostT > .35) drop(g.holding, _a.set(0, 0, 0));
      }
    }
    // where a held one sits: on the open palm, or poking out of a fist
    function holdPoint(c, g, out) {
      const lift = c.holdMode === 'palm' ? C_R * 1.05 : C_R * .55;
      if (g.up.y > .2 || !g.hand) return out.copy(g.palm).addScaledVector(g.hand ? g.up : UPV, lift);
      return out.copy(g.palm).addScaledVector(g.up, lift * .8);
    }
    function hold(c, g, mode) {
      if (g.holding) return;
      g.holding = c; c.heldBy = g; c.holdMode = mode;
      startHeld(c);
      h0Buzz(g);
    }
    function h0Buzz(g) { handsNow.find(h => h.id === g.id)?.buzz?.(.5, 40); }
    function hopIn(c, g) {
      endBuddy(c);
      g.holding = c; c.heldBy = g; c.holdMode = 'palm';
      c.state = 'jumpIn'; c.t = 0; c.hop = null; c.cling = null; c.surf = null; c.fidget = null;
      c.jump = { from: creatureCenter(c, V()) };
      setMood(c, 'happy', 1); SND.wee(c.pitch * 1.15, c.bus);
    }
    function drop(c, vel) {
      const g = c.heldBy;
      if (g) { g.holding = null; g.lureC = null; }
      c.heldBy = null;
      c.dropVel = V().copy(vel);
    }

    // ---- the Flumpkins ----
    const creatures = [];
    const creatureCenter = (c, out = V()) => out.copy(c.f.root.position).addScaledVector(UPV, c.f.cy * c.f.root.scale.y);
    const shadowMat = new THREE.MeshBasicMaterial({ map: blobShadowTex(), transparent: true, depthWrite: false, toneMapped: false });
    const shadowGeo = new THREE.PlaneGeometry(C_R * 2.6, C_R * 2.6).rotateX(-Math.PI / 2);
    let colourBag = [];
    const nextColour = () => { if (!colourBag.length) colourBag = [0, 1, 2, 3, 4, 5].sort(() => Math.random() - .5); return colourBag.pop(); };
    function newCreature(ci, pos, extra) {
      const f = kit.makeFluffkin(ci, C_R);
      const shadow = makeShadow();
      const c = { f, ci, shadow, bounce: rand(.85, 1.25), speed: rand(.85, 1.15), quirk: pick(['yawn', 'sneeze', 'spin']), state: 'peek', t: 0, pos: pos.clone(), yaw: 0, targetYaw: 0, vel: V(), prev: pos.clone(), hop: null, idleT: 0, surf: null,
        pitch: 820 + ci * 55 + rand(-40, 40), moodT: 0, grow: 0, waveCool: rand(1, 4), waveT: 0, waveSide: 1, begs: Math.random() < .5,
        dodgeCool: rand(0, 2), handNear: false, shyT: 0, hv: V(), hc: V(), squirmT: 0, ...extra };
      f.root.position.copy(c.pos); f.root.scale.setScalar(.01);
      group.add(f.root); creatures.push(c);
      c.grabbable = true;
      // its own voice, heard from where it is
      const L = getListener();
      if (L) {
        try {
          c.bus = L.context.createGain(); c.bus.gain.value = 2.4;
          c.audio = new THREE.PositionalAudio(L); c.audio.setRefDistance(.8); c.audio.setRolloffFactor(1.1);
          if (creatures.filter(o => o.audio).length > 12) c.audio.panner.panningModel = 'equalpower';
          c.audio.setNodeSource(c.bus); f.root.add(c.audio);
        } catch { c.bus = null; c.audio = null; }
      }
      return c;
    }
    function removeCreature(c) {
      group.remove(c.f.root); dropShadow(c.shadow);
      c.f.dispose();
      if (c.heldBy) { c.heldBy.holding = null; c.heldBy = null; }
      if (c.audio) { const a = c.audio, b = c.bus; c.audio = null; c.bus = null; setTimeout(() => { try { b.disconnect(); a.panner.disconnect(); a.gain.disconnect(); } catch { /* gone */ } }, 1500); }
      const i = creatures.indexOf(c); if (i >= 0) creatures.splice(i, 1);
    }
    function setMood(c, m, secs = .6) { c.f.mood = m; c.moodT = secs; }
    function startHop(c, to, h, T, next, { scamper = true } = {}) {
      const dist = Math.hypot(to.x - c.pos.x, to.z - c.pos.z);
      c.hop = { from: c.pos.clone(), to: to.clone(), h: hopH(c.pos, to, h * c.bounce), T: T * c.speed, t: 0, next, surf: to.surf ?? null };
      // a short way on the same level: it scampers there on its tiny feet instead of hopping
      if (scamper && next === 'idle' && !c.buddy && dist < .5 && Math.abs(to.y - c.pos.y) < .02 && Math.random() < .6) {
        c.hop.T = .1 + dist / (.5 / c.speed); c.state = 'walk'; c.t = 0;
        c.targetYaw = yawTo(to.x - c.pos.x, to.z - c.pos.z);
        return;
      }
      c.state = 'crouch'; c.t = 0;
      const dx = to.x - c.pos.x, dz = to.z - c.pos.z;
      if (dx * dx + dz * dz > .0025) c.targetYaw = yawTo(dx, dz);
    }
    const hopTime = (a, b, h) => (.36 + Math.hypot(b.x - a.x, b.z - a.z) * .2 + Math.max(0, b.y - a.y) * .3 + Math.max(0, h - .25) * .4) * HOP;
    const taken = (p, c, gap = SEP) => creatures.some(o => o !== c && (o.state !== 'caged' && o.state !== 'enter') && ((o.hop && o.state !== 'held' && o.hop.to.distanceTo(p) < gap) || o.pos.distanceTo(p) < gap));
    // a place to hop to: on the floor or on top of a piece of furniture, never inside one
    function floorTarget(from, dmin, dmax, awayFrom = null, c = null) {
      let best = null, bestS = Infinity;
      for (let k = 0; k < 20; k++) {
        let a = Math.random() * Math.PI * 2;
        if (awayFrom) a = Math.atan2(from.z - awayFrom.z, from.x - awayFrom.x) + rand(-.9, .9);
        const d = rand(dmin, dmax);
        const p = V(from.x + Math.cos(a) * d, 0, from.z + Math.sin(a) * d);
        if (!insideRoom(p, .2) || throughGlass(from, p)) continue;
        const g = groundAt(p.x, p.z); if (!g) continue;
        p.y = g.y; p.surf = g.sf;
        const hd = Math.hypot(p.x - head.x, p.z - head.z);
        if (hd < .55) continue;
        if (!pathClear(from, p, hopH(from, p, .2))) continue;
        let s = Math.abs(hd - 1.3) * .6 + Math.random() * .8;
        if (_ft.set(p.x - head.x, 0, p.z - head.z).normalize().dot(headFwdL) < -.3) s += .35; // mostly where you can see them
        if (taken(p, c, SEP * 1.3)) s += 3;
        if (s < bestS) { bestS = s; best = p; }
      }
      return best;
    }
    // out of the hole: flung into the room in front of the wall
    function flingTarget(p, c) {
      for (let k = 0; k < 30; k++) {
        const a = rand(-1.1, 1.1), d = rand(.5, k < 20 ? 1.8 : 1.1);
        const q = V(p.P.x + Math.sin(a) * d, 0, Math.cos(a) * d + .15);
        if (!insideRoom(q, .2) || Math.hypot(q.x - head.x, q.z - head.z) < (k < 20 ? .8 : .5)) continue;
        const g = groundAt(q.x, q.z); if (!g) continue;
        q.y = g.y; q.surf = g.sf;
        if (k < 20 && taken(q, c, SEP * 1.2)) continue;
        return q;
      }
      const g = groundAt(p.P.x * .7, Math.min(.7, head.z * .5));
      const q = V(p.P.x * .7, g ? g.y : room.floorY, Math.min(.7, head.z * .5)); q.surf = g?.sf ?? null; return q;
    }
    // jump up onto the wall pane and cling there like a sticker, sliding slowly down
    function tryCling(c) {
      const yLo = Math.max(-PH / 2 + .06, room.floorY + .45), yHi = PH / 2 - .22;
      if (yHi < yLo) return false;
      for (let k = 0; k < 10; k++) {
        const F = V(rand(-PW / 2 + .15, PW / 2 - .15), rand(yLo, yHi) - C_R * .95, C_R * 1.02);
        if (F.distanceTo(c.pos) > 2.5) continue;
        if (portals.some(p => Math.hypot(p.P.x - F.x, p.P.y - F.y) < p.Rmax + .15) || taken(F, c, SEP * 1.1)) continue;
        startHop(c, F, .2, (.5 + Math.hypot(F.x - c.pos.x, F.z - c.pos.z) * .15 + Math.max(0, F.y - c.pos.y) * .25) * HOP, 'cling');
        c.cling = { slide: rand(.025, .06), T: rand(2.5, 4.5), climb: Math.random() < .55 ? rand(.06, .1) : 0, dx: rand(-.04, .04) };
        return true;
      }
      return false;
    }
    // climb onto a nearby table, sofa or bed on purpose
    function hopOnFurniture(c) {
      const tops = obstacles.filter(o => o.top && Math.hypot((o.x0 + o.x1) / 2 - c.pos.x, (o.z0 + o.z1) / 2 - c.pos.z) < 2.6);
      if (!tops.length) return false;
      const sf = c.surf && Math.random() < .7 ? (tops.find(o => o.label === c.surf.label && Math.abs(o.y - c.surf.y) < .02) ?? pick(tops)) : pick(tops);
      for (let k = 0; k < 8; k++) {
        const q = V(rand(sf.x0 + .09, sf.x1 - .09), 0, rand(sf.z0 + .09, sf.z1 - .09));
        const g = groundAt(q.x, q.z); if (!g || g.sf !== sf) continue;
        q.y = g.y; q.surf = sf;
        if (taken(q, c) || throughGlass(c.pos, q) || !insideRoom(q, .1) || Math.hypot(q.x - head.x, q.z - head.z) < .45) continue;
        const h = hopH(c.pos, q, .18);
        if (!pathClear(c.pos, q, h)) continue;
        startHop(c, q, h, hopTime(c.pos, q, h), 'idle');
        if (q.y - c.pos.y > .2) { SND.wee(c.pitch * 1.1, c.bus); setMood(c, 'happy', .8); }
        return true;
      }
      return false;
    }
    // ---- buddies: now and then two hold hands and hop about together ----
    const free = o => o.state === 'idle' && !o.buddy && !o.surf;
    function tryBuddy(c) {
      if (!free(c) || Math.random() > .1 || creatures.filter(o => o.buddy).length >= 6) return false;
      let best = null, bd = .55;
      for (const o of creatures) { if (o === c || !free(o)) continue; const d = Math.hypot(o.pos.x - c.pos.x, o.pos.z - c.pos.z); if (d < bd) { bd = d; best = o; } }
      if (!best) return false;
      c.buddy = best; best.buddy = c; c.lead = true; best.lead = false; c.buddyHops = Math.floor(rand(3, 6));
      setMood(c, 'happy', .8); setMood(best, 'happy', .8); SND.giggle(c.pitch, c.bus);
      return true;
    }
    function endBuddy(c) { const o = c.buddy; c.buddy = null; c.lead = false; if (o && o.buddy === c) { o.buddy = null; o.lead = false; o.idleT = o.t + rand(.2, .6); } }
    function buddyHop(c) {
      const o = c.buddy;
      if (o.state !== 'idle') { c.idleT = c.t + .1; return; }
      if (c.buddyHops-- <= 0) { endBuddy(c); chooseNext(c); return; }
      const to = floorTarget(c.pos, .35, .85, null, c);
      if (!to || to.surf) { endBuddy(c); return; }
      _a.set(to.x - c.pos.x, 0, to.z - c.pos.z).normalize();
      const side = Math.sign((o.pos.x - c.pos.x) * -_a.z + (o.pos.z - c.pos.z) * _a.x) || 1;
      const to2 = V(to.x - _a.z * side * BUDDY_GAP, to.y, to.z + _a.x * side * BUDDY_GAP);
      const g2 = groundAt(to2.x, to2.z);
      if (!g2 || g2.sf || !insideRoom(to2, .15) || throughGlass(o.pos, to2)) { endBuddy(c); chooseNext(c); return; }
      const h = rand(.1, .2), T = hopTime(c.pos, to, h);
      startHop(c, to, h, T, 'idle'); startHop(o, to2, h, T, 'idle');
      if (Math.random() < .3) SND.wee(c.pitch, c.bus);
    }
    function chooseNext(c) {
      if (c.buddy) { if (c.lead) buddyHop(c); else c.idleT = c.t + .2; return; }
      if (tryBuddy(c)) { c.idleT = c.t + .35; c.buddy.idleT = c.buddy.t + 5; return; }
      const hd = Math.hypot(c.pos.x - head.x, c.pos.z - head.z);
      if (!c.surf && Math.random() < .12 && tryCling(c)) return;
      if (Math.random() < (c.surf ? .55 : .25) && hopOnFurniture(c)) return;
      if (hd > .9 && hd < 3.2 && Math.random() < .14) { c.state = 'taunt'; c.t = 0; setMood(c, 'cheeky', 1.4); SND.giggle(c.pitch, c.bus); return; }
      let to = null, h = rand(.12, .26);
      if (hd < .75) { to = floorTarget(c.pos, .7, 1.2, head, c); if (to) { h = .2; setMood(c, 'oh', .5); SND.chirp(c.pitch * 1.2, c.bus); } }
      if (!to) to = floorTarget(c.pos, .35, 1.05, null, c);
      if (!to) { to = c.pos.clone(); to.surf = c.surf; h = .1; }
      startHop(c, to, h, hopTime(c.pos, to, h), 'idle');
    }
    // a hand reaching for it: now and then it hops out of the way, giggling; otherwise it hides its eyes
    function handReach(c, hand) {
      if (c.dodgeCool <= 0 && Math.random() < DODGE && c.state === 'idle' && !c.buddy) {
        const to = floorTarget(c.pos, .35, .55, hand, c);
        if (to) { startHop(c, to, .2, .3 * HOP, 'idle', { scamper: false }); c.dodgeCool = rand(4, 7); setMood(c, 'cheeky', 1); SND.giggle(c.pitch * 1.15, c.bus); return; }
      }
      // mostly it holds its arms up to be picked up
      c.begT = rand(1.5, 2.5); setMood(c, 'happy', .6); SND.chirp(c.pitch * 1.3, c.bus);
    }

    let handsNow = [];   // this frame's hands and controllers (wall coordinates)
    // ---- keep them apart on the ground: no piles of Flumpkins ----
    const grounded = c => (c.state === 'idle' || c.state === 'taunt') && c.f.root.scale.y > .5;
    function separate(dt) {
      const k = Math.min(1, dt * 8);
      for (const c of creatures) if (grounded(c)) c.hc.copy(c.pos);
      for (let i = 0; i < creatures.length; i++) {
        const a = creatures[i]; if (!grounded(a)) continue;
        for (let j = i + 1; j < creatures.length; j++) {
          const b = creatures[j]; if (!grounded(b) || Math.abs(a.pos.y - b.pos.y) > .06) continue;
          const want = a.buddy === b ? BUDDY_GAP * .9 : SEP * .85;
          let dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d = Math.hypot(dx, dz);
          if (d >= want) continue;
          if (d < 1e-4) { dx = Math.random() - .5; dz = Math.random() - .5; d = Math.hypot(dx, dz); }
          const push = (want - d) * .5 * k;
          a.pos.x -= dx / d * push; a.pos.z -= dz / d * push; b.pos.x += dx / d * push; b.pos.z += dz / d * push;
        }
      }
      // a push may never move one into a piece of furniture or off the edge of a top
      for (const c of creatures) {
        if (!grounded(c) || c.hc.distanceToSquared(c.pos) < 1e-10) continue;
        const g = groundAt(c.pos.x, c.pos.z);
        if (!g || Math.abs(g.y - c.pos.y) > .02) { c.pos.x = c.hc.x; c.pos.z = c.hc.z; }
      }
    }

    // ---- the round: how many, how many caged, how long it took ----
    const round = { total: 0, spawned: 0, caged: 0, time: 0, running: false, over: false, overT: 0, best: 0, spawnT: 1.2, releasing: 0 };
    try { round.best = +window.localStorage.getItem('playwall.fluffkin.cageTime') || 0; } catch { /* no storage */ }
    const pouring = () => !round.over && round.spawned < round.total;
    const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
    let ownPortal = null;
    function newRound() {
      round.total = MIN_N + Math.floor(Math.random() * (MAX_N - MIN_N + 1));
      round.spawned = 0; round.caged = 0; round.time = 0; round.running = false; round.over = false; round.overT = 0; round.spawnT = 1.2;
      cage.setLatch(0);
      cage.drawSign(`0 / ${round.total}`);
    }
    newRound();
    function spawnNext(dt) {
      if (!pouring()) { if (ownPortal && !creatures.some(c => c.state === 'peek')) { closePortal(ownPortal); ownPortal = null; } return; }
      let p = homePortal;
      if (!p) {
        if (!ownPortal) ownPortal = openPortal(V(clamp(-cage.root.position.x * .3, -PW / 2 + holeR, PW / 2 - holeR), clamp(PH * .1, -PH / 2 + holeR, PH / 2 - holeR), .004));
        if (ownPortal.state !== 'open') return;
        p = ownPortal;
      }
      round.spawnT -= dt;
      if (round.spawnT > 0) return;
      round.spawnT = rand(.35, .65);
      if (round.spawned === 0) { round.running = true; if (homePortal) { SND.rift(); sparkles(p.P, 8, [0xb38cff, 0x8ff7ff, 0xffffff], .9); } }
      round.spawned++;
      newCreature(nextColour(), portalInside(p), { portal: p });
    }

    // ---- into the cage ----
    function cageIt(c) {
      if (c.heldBy) { c.heldBy.holding = null; c.heldBy = null; }
      c.demoHeld = false; c.grabbable = false; endBuddy(c);
      const slot = slots[round.caged % slots.length];
      round.caged++;
      c.slot = slot; c.cageN = round.caged; c.slotAt = null;
      c.state = 'enter'; c.t = 0; c.cling = null; c.hop = null; c.surf = null;
      c.enter = { from: cageLocal(creatureCenter(c, V())), scale0: c.f.root.scale.x };
      cage.openDoor(.75); SND.clink(); SND.wee(c.pitch * 1.2, c.bus);
      setMood(c, 'oh', .6);
      cage.drawSign(`${round.caged} / ${round.total}`);
      if (round.caged >= round.total) finish();
    }
    function finish() {
      round.over = true; round.overT = 0; round.running = false;
      const first = !round.best || round.time < round.best;
      if (first) { round.best = round.time; try { window.localStorage.setItem('playwall.fluffkin.cageTime', String(round.best)); } catch { /* no storage */ } }
      cage.drawSign(`All ${round.total}!`, first ? `${fmt(round.time)}  best!` : `${fmt(round.time)}  best ${fmt(round.best)}`);
    }
    // touch the glowing latch: the door opens and they all jump out again
    function releaseAll() {
      newRound();
      round.spawned = round.total = creatures.length; round.running = true;
      cage.drawSign(`0 / ${round.total}`);
      cage.openDoor(creatures.length * .22 + 1); SND.open(); cage.bump(.6);
      const inCage = creatures.filter(c => c.state === 'caged' || c.state === 'enter').sort((a, b) => (a.slot.perch - b.slot.perch) || (b.slot.z - a.slot.z));
      inCage.forEach((c, i) => { c.hugWith = null; c.state = 'leave'; c.t = 0; c.leaveAt = .3 + i * .22; });
    }

    // ---- popping numbers over the cage ----
    const popTex = new Map(), pops = [];
    function popText(text, at, color = '#ffffff', size = .07) {
      if (!popTex.has(text + color)) popTex.set(text + color, canvasTex(192, 96, (g, w, h) => { g.font = 'bold 68px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 10; g.strokeStyle = 'rgba(30,10,60,0.85)'; g.strokeText(text, w / 2, h / 2); g.fillStyle = color; g.fillText(text, w / 2, h / 2); }));
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: popTex.get(text + color), transparent: true, depthWrite: false, depthTest: false, toneMapped: false }));
      sp.position.copy(at); sp.scale.set(size * 2, size, 1); sp.renderOrder = 10; group.add(sp);
      pops.push({ sp, t: 0, size });
    }
    function updatePops(dt) {
      for (let i = pops.length - 1; i >= 0; i--) {
        const P = pops[i]; P.t += dt;
        const k = P.t / .9;
        if (k >= 1) { group.remove(P.sp); P.sp.material.dispose(); pops.splice(i, 1); continue; }
        P.sp.position.y += dt * .18;
        const sc = P.size * (k < .15 ? easeOut(k / .15) * 1.3 : 1.3 - .3 * Math.min(1, (k - .15) * 4));
        P.sp.scale.set(sc * 2, sc, 1); P.sp.material.opacity = 1 - smooth((k - .6) / .4);
      }
    }

    // ---- one Flumpkin, every frame ----
    const _hold = V(), _grip = V();
    function updateCreature(c, dt) {
      const f = c.f;
      c.t += dt;
      if (c.moodT > 0) { c.moodT -= dt; if (c.moodT <= 0) f.mood = 'smile'; }
      c.dodgeCool -= dt;
      const opts = { still: false, air: false, wiggle: false, lookAt: headW };
      let scale = 1;
      if (c.buddy && (c.buddy.buddy !== c || !creatures.includes(c.buddy) || !['idle', 'hop', 'crouch', 'taunt'].includes(c.buddy.state) || !['idle', 'hop', 'crouch', 'taunt'].includes(c.state))) endBuddy(c);
      if (c.buddy && c.buddy.pos.distanceTo(c.pos) < BUDDY_GAP * 2.2) opts.hold = { at: _hold.addVectors(c.pos, c.buddy.pos).multiplyScalar(.5).addScaledVector(UPV, f.cy * .55).applyMatrix4(group.matrixWorld) };
      switch (c.state) {
        case 'peek': {
          const p = c.portal, k = Math.min(1, c.t / .16);
          c.grow = easeOut(k);
          if (c.t < dt * 1.5) SND.pop(420 + c.pitch * .25, .6, c.bus);
          c.pos.lerpVectors(portalInside(p, _c), portalMouth(p, _d), k);
          c.targetYaw = c.yaw = 0;
          opts.air = true;
          if (k >= 1) {
            c.grow = 1;
            const F = flingTarget(p, c);
            if (Math.random() < .4) SND.wee(c.pitch, c.bus);
            setMood(c, Math.random() < .5 ? 'happy' : 'oh', .7);
            const h = Math.max(rand(.12, .3), F.y - c.pos.y + .12);
            c.hop = { from: c.pos.clone(), to: F, h, T: (.45 + Math.hypot(F.x - c.pos.x, F.z - c.pos.z) * .17 + Math.sqrt(Math.max(0, c.pos.y - F.y)) * .25) * HOP, t: 0, next: 'idle', surf: F.surf ?? null };
            c.targetYaw = yawTo(F.x - c.pos.x, F.z - c.pos.z);
            c.state = 'hop'; c.t = 0;
          }
          break;
        }
        case 'cling': {
          c.targetYaw = 0;
          if (c.cling.climb && c.pos.y < PH / 2 - .16 && c.t > .3) { c.pos.y += c.cling.climb * (.6 + .4 * Math.sin(c.t * 14)) * dt; c.pos.x = clamp(c.pos.x + c.cling.dx * dt, -PW / 2 + .1, PW / 2 - .1); opts.climb = true; c.cling.T = Math.max(c.cling.T, c.t + .5); }
          else { if (c.cling.climb) { c.cling.climb = 0; c.cling.T = c.t + rand(1, 2); } c.pos.y -= c.cling.slide * dt; }
          opts.cling = true; opts.wiggle = !opts.climb && Math.sin(c.t * 3 + c.pitch) > .7;
          if (c.t < dt * 1.5) { SND.land(c.bus); if (Math.random() < .5) SND.giggle(c.pitch, c.bus); }
          if (c.t > c.cling.T || c.pos.y < Math.max(room.floorY + .3, -PH / 2 - C_R)) {
            const base = _c.set(c.pos.x, room.floorY, .45);
            const to = floorTarget(base, .2, .8, null, c) || (() => { const g = groundAt(base.x, base.z); const q = base.clone(); q.y = g ? g.y : room.floorY; q.surf = g?.sf ?? null; return q; })();
            c.cling = null;
            startHop(c, to, .12, (.45 + Math.sqrt(Math.max(0, c.pos.y - to.y)) * .3) * HOP, 'idle');
          }
          break;
        }
        case 'taunt': {
          // pulls a face at you: hands at its ears, bouncing
          opts.nyah = true; opts.wiggle = true;
          c.targetYaw = yawTo(head.x - c.pos.x, head.z - c.pos.z);
          c.pos.y = groundY(c) + Math.abs(Math.sin(c.t * 9)) * .045;
          if (c.t > 1.4) { c.pos.y = groundY(c); chooseNext(c); }
          break;
        }
        case 'crouch': {
          // getting ready: it squats down low with its arms swung back
          f.squash += (-.22 - f.squash) * Math.min(1, dt * 26); f.squashV = 0;
          opts.still = true; opts.crouch = true;
          if (c.t > .14) { c.state = 'hop'; c.t = 0; f.squashV = 4.5; }
          break;
        }
        case 'walk': {
          // scampering: a quick little bob and a waddle; StarSoot pitter-patters its feet
          const h = c.hop; h.t += dt;
          const u = Math.min(1, h.t / h.T);
          c.pos.lerpVectors(h.from, h.to, smooth(u));
          c.pos.y += Math.abs(Math.sin(c.t * 22)) * .008;
          opts.lean = .09 * Math.sin(c.t * 22);
          if (u >= 1) { c.pos.copy(h.to); c.surf = h.surf ?? c.surf; c.state = 'idle'; c.t = 0; landIdle(c); }
          break;
        }
        case 'stumble': {
          // a wobbly landing: it tips, flails, catches itself and shakes it off
          const k = c.t / .9;
          opts.flail = k < .55; opts.lean = c.stumbleSide * .55 * Math.sin(Math.min(1, k * 1.6) * Math.PI) * (1 - k * .5);
          if (k > .6 && k < .95) opts.lean += .12 * Math.sin(c.t * 40);
          if (k >= 1) { c.state = 'idle'; c.t = 0; landIdle(c); setMood(c, 'happy', .6); SND.giggle(c.pitch, c.bus); }
          break;
        }
        case 'hop': {
          const h = c.hop; h.t += dt;
          const u = Math.min(1, h.t / h.T);
          c.pos.lerpVectors(h.from, h.to, u);
          c.pos.y += 4 * h.h * u * (1 - u);
          // stretched tall with arms up on the way up, round with arms out on the way down
          if (u < .45) { opts.rise = true; f.squash = .14 * (1 - u / .45); f.squashV = 0; } else opts.air = true;
          if (u >= 1) {
            c.pos.copy(h.to); f.squashV -= 6.5; SND.land(c.bus);
            c.surf = h.next === 'cling' ? null : h.surf;
            c.state = h.next; c.t = 0;
            if (c.state === 'idle') {
              // now and then the landing goes wrong
              if (!c.buddy && h.h > .14 && Math.random() < .12) { c.state = 'stumble'; c.stumbleSide = Math.random() < .5 ? -1 : 1; SND.oops(c.pitch, c.bus); setMood(c, 'oh', .6); }
              else landIdle(c);
            }
          }
          break;
        }
        case 'fall': {
          // let go away from the cage: it drops (with the swing of your hand) and lands on whatever is under it
          const v = c.fv;
          v.y -= FALL_G * dt;
          _a.copy(c.pos); c.pos.addScaledVector(v, dt);
          // bounce off the room's walls and the glass
          if (box) {
            if (c.pos.x < box.x0 + .05 || c.pos.x > box.x1 - .05) { c.pos.x = _a.x; v.x *= -.4; }
            if (c.pos.z < box.z0 + .05 || c.pos.z > box.z1 - .05) { c.pos.z = _a.z; v.z *= -.4; }
          }
          if ((_a.z > 0) !== (c.pos.z > 0) && Math.abs(c.pos.x) < PW / 2 + .05 && Math.abs(c.pos.y) < PH / 2 + .1) { c.pos.z = _a.z; v.z *= -.4; }
          let g = groundAt(c.pos.x, c.pos.z);
          if (!g) {
            // over the edge of a table, a lamp or a tall cupboard: on top of a table it
            // lands a little further in; beside or below a thing it is moved just clear of it
            const out = C_R + .03;
            const o = obstacles.find(o => c.pos.x > o.x0 - out && c.pos.x < o.x1 + out && c.pos.z > o.z0 - out && c.pos.z < o.z1 + out);
            if (o && o.top && c.pos.y >= o.y - .03) { c.pos.x = clamp(c.pos.x, o.x0 + .09, o.x1 - .09); c.pos.z = clamp(c.pos.z, o.z0 + .09, o.z1 - .09); g = groundAt(c.pos.x, c.pos.z); }
            else if (o && c.pos.y < o.y + .02) {
              const dx0 = c.pos.x - (o.x0 - out), dx1 = (o.x1 + out) - c.pos.x, dz0 = c.pos.z - (o.z0 - out), dz1 = (o.z1 + out) - c.pos.z, m = Math.min(dx0, dx1, dz0, dz1);
              if (m === dx0) { c.pos.x = o.x0 - out - .005; v.x = -Math.abs(v.x) * .3; } else if (m === dx1) { c.pos.x = o.x1 + out + .005; v.x = Math.abs(v.x) * .3; }
              else if (m === dz0) { c.pos.z = o.z0 - out - .005; v.z = -Math.abs(v.z) * .3; } else { c.pos.z = o.z1 + out + .005; v.z = Math.abs(v.z) * .3; }
              g = groundAt(c.pos.x, c.pos.z);
            }
            if (!g) g = { y: o && c.pos.y >= o.y ? o.y : room.floorY, sf: null, edge: true };
          }
          opts.air = true; opts.wiggle = true;
          c.targetYaw = yawTo(head.x - c.pos.x, head.z - c.pos.z);
          if (c.pos.y <= g.y && !g.edge) {
            c.pos.y = g.y; c.surf = g.sf; f.squashV -= 6; SND.land(c.bus); SND.giggle(c.pitch, c.bus);
            sparkles(_a.copy(c.pos).addScaledVector(UPV, .02), 5, [0xffffff, FLUFF_COLOURS[c.ci].bulb], .4, .016);
            c.state = 'idle'; c.t = 0; landIdle(c); setMood(c, 'happy', .9);
            c.idleT = rand(.5, .9); c.dodgeCool = 0; c.runAway = true;
          } else if (c.pos.y < room.floorY) { c.pos.y = room.floorY; v.set(0, 0, 0); }
          break;
        }
        case 'idle': {
          opts.still = true;
          c.targetYaw = yawTo(head.x - c.pos.x, head.z - c.pos.z);
          // you look at it: it waves hello (now and then)
          c.waveCool -= dt;
          if (c.waveCool <= 0 && c.waveT <= 0) {
            creatureCenter(c, _g).applyMatrix4(group.matrixWorld).sub(headW);
            if (_g.length() < 3.5 && _g.normalize().dot(headFwd) > .965) { c.waveT = 1.6; c.waveCool = rand(5, 9); c.waveSide = Math.random() < .5 ? -1 : 1; SND.chirp(c.pitch * 1.1, c.bus); }
          }
          if (c.waveT > 0) { c.waveT -= dt; opts.wave = c.waveSide; if (c.t > c.idleT) c.idleT = c.t + dt; }
          if (c.begs && hd0(c) < 1.1) opts.beg = true;
          if (c.fidget === 'clap') { opts.clap = (c.t % 1.6) < 1.05; }
          else if (c.fidget === 'scratch') opts.scratch = c.fidgetSide;
          else if (c.fidget === 'cheer') opts.cheer = true;
          else if (c.fidget === 'wave2') opts.wave2 = true;
          else if (c.fidget === 'doze') { opts.doze = true; opts.lookAt = null; }
          else if (c.fidget === 'yawn') {
            const k = Math.sin(Math.PI * clamp(c.t / 2.2, 0, 1));
            opts.yawn = k; f.squash = .1 * k; f.squashV = 0;
            if (c.t < dt * 1.5) SND.yawn(c.pitch, c.bus);
            if (c.t > 2.2) { c.fidget = null; c.idleT = c.t + .3; }
          } else if (c.fidget === 'sneeze') {
            const k = clamp(c.t / 1.3, 0, 1);
            opts.sneeze = k;
            if (c.t < dt * 1.5) SND.ahh(c.pitch, c.bus);
            if (k >= .75 && !c.sneezed) {
              c.sneezed = true; SND.choo(c.pitch, c.bus); f.squashV -= 5;
              // a puff of soot blown out in front
              _a.set(Math.sin(c.yaw), 0, Math.cos(c.yaw));
              for (let i = 0; i < 9; i++) fx.spark({ pos: creatureCenter(c, _b).addScaledVector(_a, f.r * .9), vel: _d.copy(_a).multiplyScalar(rand(.25, .5)).add(_c.set(rand(-.12, .12), rand(-.05, .15), rand(-.12, .12))), tex: 'dot', color: pick([0x1c1b22, 0x2c2a33, 0x3a3842]), life: rand(.6, 1), grav: -.05, drag: 2.5, size: rand(.018, .03) });
            }
            if (k >= 1) { c.fidget = null; c.sneezed = false; c.idleT = c.t + .4; setMood(c, 'happy', .6); }
          } else if (c.fidget === 'spin') {
            // a happy spin on the spot
            const k = clamp(c.t / .9, 0, 1);
            c.spin = smooth(k) * Math.PI * 2; opts.cheer = true;
            if (c.t < dt * 1.5) { SND.giggle(c.pitch * 1.1, c.bus); setMood(c, 'happy', 1); }
            if (k >= 1) { c.fidget = null; c.spin = 0; c.idleT = c.t + .3; }
          }
          // now and then it glances at a friend
          c.glanceT = (c.glanceT ?? rand(2, 5)) - dt;
          if (c.glanceT <= 0) { c.glanceT = rand(3, 7); c.glanceAt = Math.random() < .6 ? pick(creatures.filter(o => o !== c && o.state !== 'caged')) ?? null : null; c.glanceEnd = c.t + rand(1, 1.8); }
          if (c.glanceAt && c.t < c.glanceEnd && creatures.includes(c.glanceAt) && !opts.doze) opts.lookAt = creatureCenter(c.glanceAt, _hold).applyMatrix4(group.matrixWorld);
          opts.wiggle = Math.sin(c.t * 2.3 + c.pitch) > .92;
          if (c.t > c.idleT) {
            // dropped: it runs off, away from you
            if (c.runAway) { c.runAway = false; const to = floorTarget(c.pos, .5, 1, head, c); if (to) { startHop(c, to, .2, hopTime(c.pos, to, .2) * .8, 'idle'); break; } }
            chooseNext(c);
          }
          break;
        }
        case 'jumpIn': {
          // it hops up into your open hand
          const g = c.heldBy;
          if (!g) { c.state = 'fall'; c.fv = V(0, 0, 0); break; }
          const k = Math.min(1, c.t / .32), u = smooth(k);
          holdPoint(c, g, _b);
          _a.lerpVectors(c.jump.from, _b, u).addScaledVector(UPV, Math.sin(k * Math.PI) * .12);
          c.pos.copy(_a).addScaledVector(UPV, -f.cy);
          opts.rise = k < .5; opts.air = k >= .5;
          c.targetYaw = yawTo(head.x - c.pos.x, head.z - c.pos.z);
          if (k >= 1) { startHeld(c); f.squashV -= 5; }
          break;
        }
        case 'held': {
          // in your hand: it follows the hand; in a fist it struggles, on an open palm it sits and plays
          if (c.demoHeld) _a.copy(c.demoAt);
          else { holdPoint(c, c.heldBy, _b); _a.copy(c.hc).lerp(_b, Math.min(1, dt * 30)); }
          c.hv.lerp(_b.subVectors(_a, c.hc).divideScalar(Math.max(dt, 1e-3)), Math.min(1, dt * 15)); c.hc.copy(_a);
          c.pos.copy(_a).addScaledVector(UPV, -f.cy);
          c.targetYaw = yawTo(head.x - c.pos.x, head.z - c.pos.z);
          opts.lookAt = headW;
          if (c.holdMode === 'palm' && !c.demoHeld) {
            // sitting on your palm: happy, bouncing a little, waving or cheering, feet swinging
            c.floppy = false; opts.kick = true;
            c.palmAct = c.palmAct ?? 'cheer'; c.palmT = (c.palmT ?? 0) - dt;
            if (c.palmT <= 0) { c.palmT = rand(1.2, 2.4); c.palmAct = pick(['cheer', 'wave2', 'clap', 'wave']); if (Math.random() < .5) SND.chirp(c.pitch * 1.1, c.bus); }
            if (c.palmAct === 'cheer') opts.cheer = true; else if (c.palmAct === 'wave2') opts.wave2 = true; else if (c.palmAct === 'clap') opts.clap = (c.t % 1.4) < 1; else opts.wave = 1;
            if (c.moodT <= 0) setMood(c, 'happy', 1);
            c.pos.y += Math.abs(Math.sin(c.t * 6)) * .01;
            if (inCage(_a)) { cageIt(c); return; }
            break;
          }
          // it struggles, then gives up and goes floppy for a moment, then struggles again
          c.phaseT -= dt;
          if (c.phaseT <= 0) {
            c.floppy = !c.floppy; c.phaseT = c.floppy ? rand(.9, 1.6) : rand(1.3, 2.2);
            if (c.floppy) { SND.sigh(c.pitch, c.bus); setMood(c, 'smile', c.phaseT); } else { SND.eep(c.pitch * 1.1, c.bus); setMood(c, 'oh', .8); f.squashV += 4; }
          }
          if (c.floppy) opts.floppy = true;
          else {
            opts.held = true;
            // in a struggle it sometimes bursts out giggling (tickled)
            if (c.t > 1 && Math.random() < dt * .35) setMood(c, 'happy', .6);
            c.squirmT -= dt;
            if (c.squirmT <= 0) { c.squirmT = rand(.25, .6); SND.squirm(c.pitch, c.bus); }
          }
          // touching the cage with it: in it goes
          if (inCage(_a)) { cageIt(c); return; }
          break;
        }
        case 'enter': {
          // through the door and onto its place, shrinking a little to fit
          const E = c.enter, k = Math.min(1, c.t / .6), u = smooth(k);
          const door = _b.copy(cage.doorPoint).setZ(cage.doorPoint.z + .06);
          const to = _c.set(c.slot.x, c.slot.y + f.cy * CAGE_SCALE, c.slot.z);
          // a curve from where you let go, in through the door, to its place
          const a = 1 - u;
          _a.set(a * a * E.from.x + 2 * a * u * door.x + u * u * to.x, a * a * E.from.y + 2 * a * u * door.y + u * u * to.y + Math.sin(u * Math.PI) * .06, a * a * E.from.z + 2 * a * u * door.z + u * u * to.z);
          cageToWall(_a, c.pos).addScaledVector(UPV, -f.cy * lerp(E.scale0, CAGE_SCALE, u));
          scale = lerp(E.scale0, CAGE_SCALE, u);
          opts.air = true;
          c.targetYaw = yawTo(head.x - c.pos.x, head.z - c.pos.z);
          if (k >= 1) {
            c.state = 'caged'; c.t = 0; c.act = null; c.actT = 0; f.squashV -= 4;
            cage.bump(.5); SND.caged(c.cageN); SND.giggle(c.pitch, c.bus); setMood(c, 'happy', .8);
            popText(`${c.cageN}`, cageToWall(_a.set(0, cage.topY + .12, 0)), '#ffe066', .07);
            sparkles(creatureCenter(c, _a), 6, [0xffe066, 0xffffff, FLUFF_COLOURS[c.ci].bulb], .45, .018);
            if (round.over) party();
          }
          break;
        }
        case 'caged': updateCaged(c, dt, opts); scale = CAGE_SCALE; break;
        case 'leave': {
          scale = CAGE_SCALE;
          if (c.t < c.leaveAt) { updateCaged(c, dt, opts); break; }
          // out through the door and off into the room
          const from = cageToWall(_a.copy(cage.doorPoint).setZ(cage.doorPoint.z + .05)).addScaledVector(UPV, -f.cy);
          c.pos.copy(from); c.surf = null; scale = 1;
          const to = floorTarget(c.pos, .5, 1.3, cageCentre(_d), c) ?? floorTarget(c.pos, .3, 1.5, null, c);
          c.grabbable = true;
          if (to) { startHop(c, to, .3, hopTime(c.pos, to, .3) + .15, 'idle'); SND.wee(c.pitch, c.bus); setMood(c, 'happy', 1); }
          else { c.state = 'fall'; c.fv = V(rand(-.3, .3), .8, .6); }
          break;
        }
      }
      if (c.state === 'idle' || c.state === 'taunt' || c.state === 'cling' || c.state === 'walk') nearHands(c, opts, dt);
      c.yaw = angleLerp(c.yaw, c.targetYaw, Math.min(1, dt * 9));
      if (c.state !== 'idle' || c.fidget !== 'spin') c.spin = 0;
      f.root.position.copy(c.pos); f.root.rotation.set(0, c.yaw + (c.spin || 0), 0);
      if (c.state === 'held') f.root.rotation.z = c.floppy ? clamp(-c.hv.x * .25, -.5, .5) + .1 * Math.sin(c.t * 2.1) : .25 * Math.sin(c.t * 7);
      f.root.scale.setScalar(Math.max(.01, c.state === 'peek' ? c.grow : scale));
      c.vel.subVectors(c.pos, c.prev).divideScalar(Math.max(dt, 1e-3)); c.prev.copy(c.pos);
      kit.animateFluffkin(f, dt, c.state === 'held' ? _g.set(0, 0, 0) : c.vel, opts);
      updateShadow(c);
    }
    const hd0 = c => Math.hypot(c.pos.x - head.x, c.pos.z - head.z);
    const groundY = c => c.surf ? c.surf.y : room.floorY;
    function landIdle(c) {
      c.idleT = rand(.35, 1.1);
      if (Math.random() < .3) setMood(c, 'happy', .7);
      // now and then it stays a while and fidgets: claps, scratches its head, cheers, waves both arms, or (far from you) dozes off
      c.fidget = null;
      if (!c.buddy && Math.random() < .3) {
        c.fidget = hd0(c) > 1.6 && Math.random() < .3 ? 'doze' : pick(['clap', 'scratch', 'cheer', 'wave2', c.quirk, c.quirk, 'yawn', 'sneeze', 'spin']);
        c.fidgetSide = Math.random() < .5 ? -1 : 1; c.idleT = c.fidget === 'spin' ? 1.3 : c.fidget === 'sneeze' ? 1.8 : c.fidget === 'yawn' ? 2.6 : rand(2.2, 3.8);
        c.sneezed = false; c.spin = 0;
      }
    }
    // a hand coming close: it blushes and tilts its head, hides its eyes or hops away
    function nearHands(c, opts, dt) {
      const ctr = creatureCenter(c, _a);
      let best = null, bd = 9;
      for (const h of handsNow) { const d = Math.hypot(h.x - ctr.x, h.y - ctr.y, h.z - ctr.z); if (d < bd) { bd = d; best = h; } }
      if (bd < .3 && !c.handNear) { c.handNear = true; handReach(c, _b.set(best.x, best.y, best.z)); }
      else if (bd > .42) c.handNear = false;
      if (c.begT > 0) { c.begT -= dt; opts.beg = true; if (c.state === 'idle') c.idleT = Math.max(c.idleT, c.t + .1); c.fidget = null; }
      const near = clamp(1 - (bd - .12) / .45, 0, 1);
      // its eyes follow a hand that comes near
      if (best && bd < .8 && !opts.doze) opts.lookAt = _hold.set(best.x, best.y, best.z).applyMatrix4(group.matrixWorld);
      if (near > 0 && best) {
        opts.near = near;
        const lx = (best.x - c.pos.x) * Math.cos(c.yaw) - (best.z - c.pos.z) * Math.sin(c.yaw);
        if (near > .15 && !opts.peek) opts.tilt = -Math.sign(lx) * Math.min(1, near * 1.6);
        if (c.state === 'idle' && near > .3) c.targetYaw = yawTo(best.x - c.pos.x, best.z - c.pos.z);
        if (c.fidget === 'doze' && near > .35) { c.fidget = null; setMood(c, 'oh', .6); SND.chirp(c.pitch * 1.3, c.bus); c.idleT = c.t + .5; }
      }
    }
    // in the cage: it waves, cheers, grips the bars and peers out, claps, bounces;
    // on the perch its feet swing. All of them cheer when the last one is in.
    // in the cage: it waves, cheers, claps, bounces, grips the bars and peers out,
    // rattles the bars, plays peekaboo, or hugs the one next to it.
    const CAGE_ACTS = ['wave', 'cheer', 'grip', 'clap', 'bounce', 'wave2', 'grip', 'wave', 'rattle', 'hug', 'hug', 'peekaboo'];
    const BAR_ACTS = ['grip', 'rattle'];
    function endHug(c) { const o = c.hugWith; c.hugWith = null; if (o && o.hugWith === c) { o.hugWith = null; o.actT = Math.min(o.actT, .3); } }
    function updateCaged(c, dt, opts) {
      const f = c.f, s = c.slot;
      c.actT -= dt;
      if (c.act === 'hug' && (!c.hugWith || !creatures.includes(c.hugWith) || c.hugWith.state !== 'caged')) { c.hugWith = null; c.actT = Math.min(c.actT, 0); }
      if (c.actT <= 0) {
        endHug(c);
        c.act = pick(s.perch ? CAGE_ACTS.filter(a => !BAR_ACTS.includes(a)) : CAGE_ACTS); c.actT = rand(1.8, 4);
        if (c.act === 'hug') {
          // a cuddle with a neighbour on the same level who isn't busy hugging
          const o = creatures.find(o => o !== c && o.state === 'caged' && !o.hugWith && o.slot.perch === s.perch && Math.hypot(o.slot.x - s.x, o.slot.z - s.z) < .2);
          if (o) { c.hugWith = o; o.hugWith = c; o.act = 'hug'; o.actT = c.actT; SND.giggle(c.pitch, c.bus); setMood(c, 'happy', 1.2); setMood(o, 'happy', 1.2); }
          else c.act = 'wave2';
        }
        if (c.act === 'rattle') SND.chirp(c.pitch * 1.2, c.bus);
        else if (Math.random() < .35) SND.chirp(c.pitch * rand(1, 1.3), c.bus);
      }
      const partyOn = round.over && round.overT < 5;
      const act = partyOn ? 'party' : c.act;
      let bounce = 0;
      if (act === 'party') { opts.cheer = true; bounce = Math.abs(Math.sin(c.t * 8 + c.pitch)) * .035; }
      else if (act === 'wave') opts.wave = c.pitch % 2 > 1 ? 1 : -1;
      else if (act === 'wave2') opts.wave2 = true;
      else if (act === 'cheer') opts.cheer = true;
      else if (act === 'clap') opts.clap = (c.t % 1.4) < 1;
      else if (act === 'bounce') bounce = Math.abs(Math.sin(c.t * 7)) * .03;
      else if (act === 'peekaboo') opts.peek = true;
      if (s.perch) { opts.kick = true; }
      // where it sits, in the cage (which rocks a little)
      _a.set(s.x, s.y + bounce, s.z);
      if (act === 'hug' && c.hugWith) {
        // lean in towards its friend and wrap both arms round
        const o = c.hugWith.slot;
        _a.x += (o.x - s.x) * .22; _a.z += (o.z - s.z) * .22;
        opts.grip = { at: cageToWall(_grip.set((s.x + o.x) / 2, s.y + f.cy * CAGE_SCALE, (s.z + o.z) / 2)).applyMatrix4(group.matrixWorld) };
        opts.lean = .1 * Math.sin(c.t * 3);
      }
      if (act === 'grip' || act === 'rattle') {
        // it scoots to the bars and holds them, peering out at you
        const r = Math.hypot(s.x, s.z) || 1;
        _a.x = s.x / r * (CAGE_R - .075); _a.z = s.z / r * (CAGE_R - .075);
        opts.grip = { at: cageToWall(_grip.set(s.x / r * CAGE_R, s.y + .1, s.z / r * CAGE_R)).applyMatrix4(group.matrixWorld) };
        if (act === 'rattle') {
          // shaking the bars: the body jiggles, the cage rattles
          opts.lean = .14 * Math.sin(c.t * 24); _a.y += Math.abs(Math.sin(c.t * 24)) * .006;
          c.rattleT = (c.rattleT ?? 0) - dt;
          if (c.rattleT <= 0) { c.rattleT = .28; SND.rattle(); cage.bump(.12); }
          if (c.moodT <= 0) setMood(c, 'cheeky', .6);
        }
      }
      c.slotAt = c.slotAt ?? _a.clone();
      c.slotAt.lerp(_a, Math.min(1, dt * 6));
      cageToWall(c.slotAt, c.pos);
      // it faces you (or, gripping, the bars it holds)
      c.targetYaw = act === 'grip' || act === 'rattle' ? cage.root.rotation.y + Math.atan2(s.x, s.z)
        : act === 'hug' && c.hugWith ? yawTo(c.hugWith.pos.x - c.pos.x, c.hugWith.pos.z - c.pos.z) : yawTo(head.x - c.pos.x, head.z - c.pos.z);
      if (Math.random() < dt * .08) setMood(c, 'happy', .6);
    }
    // Soft shadows: the SDK's ContactShadow on a node that is moved under each
    // Flumpkin (it doesn't follow by itself), growing fainter and wider as it
    // rises. Without the SDK world (tests), a painted blob instead.
    function makeShadow() {
      if (stageEntity) {
        const node = new THREE.Group();
        const e = world.createTransformEntity(node, { parent: stageEntity }).addComponent(ContactShadow, { size: [.2, .2], opacity: .62, color: [.02, .02, .05, 1], height: .002 });
        return { node, e };
      }
      const m = new THREE.Mesh(shadowGeo, shadowMat); m.renderOrder = 1; group.add(m);
      return { node: m, e: null };
    }
    function dropShadow(sh) { if (sh.e) { sh.e.dispose({ disposeResources: false }); sh.node.removeFromParent(); } else group.remove(sh.node); }
    function updateShadow(c) {
      const hidden = ['cling', 'peek', 'caged', 'enter', 'leave'].includes(c.state);
      const g = groundAt(c.pos.x, c.pos.z);
      const gy = ['idle', 'taunt', 'walk', 'stumble'].includes(c.state) ? groundY(c) : g ? (g.y <= c.pos.y + .01 ? g.y : room.floorY) : room.floorY;
      const above = c.pos.y - gy;
      const sh = c.shadow, k = clamp(1 - above / 1.4, 0, 1);
      sh.node.visible = !hidden && above < 1.4 && above > -.02;
      sh.node.position.set(c.pos.x, gy + (sh.e ? 0 : .003), c.pos.z);
      const sc = c.f.root.scale.x;
      if (sh.e) {
        const size = .19 * sc * (1 + (1 - k) * 1.2);
        const v = sh.e.getVectorView(ContactShadow, 'size'); v[0] = size; v[1] = size;
        sh.e.setValue(ContactShadow, 'opacity', .62 * k * k);
      } else sh.node.scale.setScalar(Math.max(.01, (.55 + .45 * k) * sc));
    }

    // ---- picking up and letting go ----
    function startHeld(c) {
      endBuddy(c);
      c.state = 'held'; c.t = 0; c.hop = null; c.cling = null; c.surf = null; c.fidget = null; c.shyT = 0;
      creatureCenter(c, c.hc); c.hv.set(0, 0, 0);
      if (c.holdMode === 'palm') { setMood(c, 'happy', 1); SND.giggle(c.pitch, c.bus); } else { setMood(c, 'oh', 1); SND.eep(c.pitch, c.bus); }
      c.squirmT = .3; c.floppy = false; c.phaseT = rand(1.4, 2.2); c.palmT = 0;
      c.f.squashV += 4;
      sparkles(creatureCenter(c, _a), 5, [0xffffff, FLUFF_COLOURS[c.ci].bulb], .4, .016);
    }
    function letGo(c) {
      // near the cage: it goes in; anywhere else it drops and runs off
      if (creatureCenter(c, _a).distanceTo(cageCentre(_b)) < .45) { cageIt(c); return; }
      c.state = 'fall'; c.t = 0;
      c.fv = V().copy(c.demoVel ?? c.dropVel ?? c.hv); c.demoVel = null; c.dropVel = null;
      if (c.fv.length() > 3) c.fv.setLength(3);
      setMood(c, 'oh', .6); SND.wee(c.pitch, c.bus);
    }
    // the falling one keeps its own velocity (updateCreature measures the others from their motion)
    function updateHolds() {
      for (const c of creatures) {
        const held = isHeld(c);
        if (c.demoHeld && c.grabbable && c.state !== 'held') startHeld(c);
        else if (!held && (c.state === 'held' || c.state === 'jumpIn')) letGo(c);
      }
    }

    // ---- the end: a party in the cage ----
    function party() {
      SND.party(); cage.bump(2.2); cage.openDoor(0);
      const at = cageToWall(_a.set(0, cage.topY + .05, 0));
      fx.confetti(at, 40);
    }
    function updateRound(dt, touches, hands) {
      if (round.running) round.time += dt;
      if (round.over) {
        round.overT += dt;
        // after the cheering: the latch glows; touch it to let them all out
        const ready = round.overT > 4;
        cage.setLatch(ready ? 1 : 0);
        if (ready) {
          const L = cageToWall(_a.copy(cage.latchPoint));
          const near = touches.some(q => Math.hypot(q.x - L.x, q.y - L.y, q.d - L.z) < .1) || hands.some(h => Math.hypot(h.x - L.x, h.y - L.y, h.z - L.z) < .09);
          if (near) releaseAll();
        }
      }
    }

    const api = {
      cage, creatures, round, portals, obstacles, homePortal, head, room, groundAt, slots, hook, grabbers,
      get box() { return box; },
      // dev helpers (IWER has no reliable pinch on a moving target): hold one without a hand
      demoGrab(i) { const c = creatures[i]; if (!c || !c.grabbable) return false; c.demoHeld = true; c.demoAt = creatureCenter(c, V()); return true; },
      demoMove(i, x, y, z) { const c = creatures[i]; if (c?.demoAt) c.demoAt.set(x, y, z); },
      demoRelease(i, vx = 0, vy = 0, vz = 0) { const c = creatures[i]; if (!c) return; c.demoHeld = false; c.demoVel = V(vx, vy, vz); },
      cageAll() { for (const c of creatures) if (c.grabbable && c.state !== 'peek') cageIt(c); },
      releaseAll,
    };
    if (import.meta.env?.DEV) window.__fluff = api;
    const state = { get caught() { return round.caged; }, get total() { return round.total; }, get over() { return round.over; }, get time() { return round.time; }, get creatures() { return creatures.length; }, get held() { return creatures.filter(c => c.state === 'held').length; } };
    return {
      state,
      api,
      update(dt, t, touches, hands) {
        dt = Math.min(dt, .05);
        kit.time.value = t; kit.viewer.copy(headW);
        updateRoom(dt);
        group.updateMatrixWorld(true);
        cage.root.updateMatrix(); cageInv.copy(cage.root.matrix).invert();
        syncStage();
        handsNow = hands;
        updateObstacles(dt);
        spawnNext(dt);
        for (const p of [...portals]) updatePortal(p, dt, t);
        updateGrabbers(dt, hands);
        updateHolds();
        for (const c of [...creatures]) updateCreature(c, dt);
        separate(dt);
        cage.update(dt, t);
        updatePops(dt);
        updateRound(dt, touches, hands);
      },
      dispose() {
        for (const c of [...creatures]) removeCreature(c);
        cage.dispose();
        if (stageEntity) { stageEntity.dispose({ disposeResources: false }); stageRoot.removeFromParent(); }
        for (const P of pops) P.sp.material.dispose();
        for (const tx of popTex.values()) tx.dispose();
      },
    };
  },
};

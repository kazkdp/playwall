// Flumpkin Catch: catch them and send them home (Kas, 2026-12-07: "the
// player needs to grab them by hand and then put them in ... then the game is
// done"; 2026-12-08: the cage became their own world, seen through the wall).
//
// Rounds (Kas, 2026-12-08, endless, no menus): 5 Eager Runners, then 7 with
// Cheeky Dashers (dodge ONE fast hand from the front; two hands corral them)
// and Floaters (puff up and drift to about eye level), then 8 and The Big One
// (2.7x, needs both hands, the Soot World rumbles when it goes home). Then a
// new cycle, livelier each time. From round 2 a settled one may sneak back
// out (1 in round 2, 2 in round 3). The glass wall is their home, the Soot
// World (soot-world.js): push or toss one through the glass and it hops to
// its house, which lights up with its lantern and the next bead on the beam.
// Each finished cycle unlocks one Soot World layer for good (localStorage
// playwall_fluffkin_cycles). They play all over the room: hop about, climb
// onto real furniture (on top, never inside), cling to the wall pane, hold
// hands and pull faces at you.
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
import { rand, pick, canvasTex, sfx, PENTA } from '../kit.js';
import { fluffkinKit, FLUFF_COLOURS } from './fluffkin-model.js';
import { VOID_GEO, voidMaterial } from './space-hole.js';
import { makeSootWorld } from './soot-world.js';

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
const BIG_K = 2.7;           // The Big One: this many times a Flumpkin's size
const HOP = 1.1;
const KNOCK_RATE = 2.2;      // fist beats a second (each arm) when they bang on the glass             // hop time multiplier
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
  // a Floater puffing up: a rising airy whistle
  puff(p = 900, bus) { tone({ bus, type: 'sine', f: p * .5, f2: p * 1.3, a: .15, d: .6, peak: .06 }); noise({ bus, type: 'bandpass', f: 1200, f2: 2600, a: .2, d: .5, peak: .02 }); },
  // The Big One arrives: a deep happy "hoo-hoo"
  // a little fist on the glass: a soft thump and a tiny glassy tick
  knock(p = 900, bus) { tone({ bus, type: 'sine', f: 210, f2: 95, a: .003, d: .09, peak: .14 }); noise({ bus, type: 'lowpass', f: 900, a: .002, d: .05, peak: .06 }); tone({ bus, type: 'triangle', f: p * 2.4, a: .002, d: .035, peak: .012 }); },
  // looking back at you: a small pleading "mm-mm?"
  plead(p = 900, bus) { tone({ bus, type: 'triangle', f: p * .95, f2: p * 1.05, a: .02, d: .14, peak: .07 }); tone({ bus, type: 'triangle', f: p * 1.05, f2: p * 1.35, at: .17, a: .02, d: .2, peak: .07 }); },
  bigHello() { [196, 247, 294].forEach((f, i) => tone({ type: 'triangle', f, f2: f * 1.2, at: i * .14, a: .02, d: .35, peak: .12 })); },
  // The Big One goes home: a big warm chord
  bigHome() { [130.8, 196, 261.6, 329.6, 392, 523.3].forEach((f, i) => tone({ type: i < 2 ? 'triangle' : 'sine', f, at: i * .05, a: .04, d: 1.6, peak: .09 })); },
  // the soot storm: a long rising and falling howl
  wind() { noise({ type: 'bandpass', f: 300, f2: 900, q: 1.2, a: 1.2, d: 5.5, peak: .05 }); noise({ type: 'bandpass', f: 700, f2: 1500, q: 2, at: 1.4, a: 1, d: 4, peak: .03 }); },
  // flung out through the glass
  whoosh() { noise({ type: 'bandpass', f: 2400, f2: 600, q: 1.5, a: .02, d: .35, peak: .05 }); },
  // a cheeky one about to sneak out: a sly little giggle from the wall
  sneaky() { [1320, 1180, 1400, 1250].forEach((f, i) => tone({ type: 'triangle', f, at: .1 + i * .09, a: .005, d: .07, peak: .05 })); },
  // through the glass: a soft gloopy bloop
  bloop(p = 900) { tone({ type: 'sine', f: p * .9, f2: p * .32, a: .005, d: .22, peak: .12 }); tone({ type: 'sine', f: p * .45, f2: p * .9, at: .12, a: .01, d: .2, peak: .06 }); },
  // one more home: a note that climbs with the count
  home(n) { const f = PENTA[Math.min(PENTA.length - 1, n % PENTA.length)] * (n >= PENTA.length ? 2 : 1); tone({ type: 'sine', f, a: .004, d: .4, peak: .1 }); tone({ type: 'triangle', f: f * 1.5, at: .08, a: .004, d: .3, peak: .05 }); },
  party() { [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => { tone({ type: 'square', f, at: i * .08, d: .16, peak: .035 }); tone({ f, at: i * .08, d: .5, peak: .09 }); }); },
  // a big sleepy yawn: a long falling sigh
  yawn(p = 900, bus) { tone({ bus, type: 'sine', f: p * .55, f2: p * .9, a: .25, d: .5, peak: .06 }); tone({ bus, type: 'sine', f: p * .9, f2: p * .4, at: .7, a: .05, d: .7, peak: .06 }); },
  // "ah... ah... choo!"
  ahh(p = 900, bus) { tone({ bus, type: 'triangle', f: p * .8, f2: p * 1.1, a: .1, d: .35, peak: .05 }); },
  choo(p = 900, bus) { noise({ bus, type: 'bandpass', f: 2600, f2: 900, q: .8, a: .004, d: .16, peak: .14 }); tone({ bus, type: 'triangle', f: p * 1.4, f2: p * .7, a: .004, d: .12, peak: .08 }); },
  // giving up in your hand: a little deflating sigh
  sigh(p = 900, bus) { tone({ bus, type: 'sine', f: p * .9, f2: p * .5, a: .03, d: .45, peak: .06 }); },
  // whoops: a wobbly falling note
  oops(p = 900, bus) { tone({ bus, type: 'triangle', f: p * 1.2, f2: p * .6, a: .01, d: .25, peak: .07 }); },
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

    // without the SDK head (tests) the head stays where it is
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

    // ---- their home: the Soot World behind the glass ----
    const glassZ = hook ? hook.glassZ : 0;
    const homeKit = fluffkinKit({ pool: 'home' });
    const soot = makeSootWorld({ PW, PH, kit: homeKit, signSide: hook && hook.portal.x > .05 ? -1 : 1 });
    soot.root.position.z = glassZ; group.add(soot.root);
    // a Flumpkin (its centre) at the glass, inside the window: through it goes
    const atGlass = (p, r = .075) => p.z < glassZ + r && p.z > glassZ - .2 && Math.abs(p.x) < PW / 2 - .03 && Math.abs(p.y) < PH / 2 - .02;
    const nearGlass = p => p.z < glassZ + .32 && p.z > glassZ && Math.abs(p.x) < PW / 2 + .05 && Math.abs(p.y) < PH / 2 + .05;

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
    const catchable = c => c.grabbable && ['idle', 'taunt', 'walk', 'hop', 'crouch', 'cling', 'bang', 'fall', 'stumble', 'float'].includes(c.state) && !c.heldBy && !c.demoHeld;
    function nearestFree(p, r) {
      let best = null, bd = r;
      for (const c of creatures) { if (!catchable(c) || c.big) continue; const d = creatureCenter(c, _g).distanceTo(p); if (d < bd) { bd = d; best = c; } }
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
          if (c.big) continue;   // The Big One: both hands, handled below
          if (!creatures.includes(c) || c.heldBy !== g) { g.holding = null; continue; }
          c.holdMode = g.closed ? 'fist' : 'palm';
          // let go: an open hand turned over, or flung open fast (a throw); a controller lets go with the trigger
          if (!g.closed && (!g.hand || g.up.y < -.15 || (was && g.speed > 1.4))) { drop(c, g.vel); continue; }
          continue;
        }
        // a hand closing round one (just closed, or closing as it arrives)
        if (g.closed && g.closeT < .35) { const c = nearestFree(g.palm, REACH); if (c) { hold(c, g, 'fist'); continue; } }
        // one hand on The Big One: it wobbles and giggles ("use both hands!")
        const B = round.big && typeof round.big === 'object' && creatures.includes(round.big) ? round.big : null;
        if (B && !B.heldBy && creatureCenter(B, _c).distanceTo(g.palm) < B.f.r + .08 && (B.wobbleCool ?? 0) <= 0) {
          B.wobbleT = .8; B.wobbleCool = 1.2; SND.giggle(B.pitch, B.bus); setMood(B, 'happy', .8); B.f.squashV += 3;
        }
        // an open hand held out near it, palm up: it hops in
        if (!g.closed && g.hand && g.up.y > .2) {
          const c = nearestFree(g.palm, LURE);
          if (c && c === g.lureC) g.lureT += dt; else { g.lureC = c; g.lureT = 0; }
          if (c && g.lureT > .22 && c.state !== 'fall' && c.state !== 'cling' && g.speed < 1.2) { hopIn(c, g); g.lureC = null; }
        } else g.lureC = null;
      }
      // The Big One: two hands either side of it lift it; it drops when they part (or one goes)
      const B = round.big && typeof round.big === 'object' && creatures.includes(round.big) ? round.big : null;
      if (B) {
        B.wobbleCool = (B.wobbleCool ?? 0) - dt;
        if (B.heldBy) {
          const g1 = B.heldBy, g2 = B.twoHand;
          if (!g1.seen || !g2?.seen || g1.palm.distanceTo(g2.palm) > B.f.r * 2 + .3) {
            _a.addVectors(g1.vel, g2?.vel ?? g1.vel).multiplyScalar(.5);
            drop(B, _a);
          }
        } else if (catchable(B)) {
          const hs = [...grabbers.values()].filter(g => g.seen && !g.holding);
          if (hs.length === 2) {
            const ctr = creatureCenter(B, _c), reach = B.f.r + .14;
            if (hs[0].palm.distanceTo(ctr) < reach && hs[1].palm.distanceTo(ctr) < reach && hs[0].palm.distanceTo(hs[1].palm) > B.f.r * .8) {
              hs[0].holding = B; hs[1].holding = B; B.heldBy = hs[0]; B.twoHand = hs[1]; B.holdMode = 'palm';
              startHeld(B); h0Buzz(hs[0]); h0Buzz(hs[1]);
            }
          }
        }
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
      if (c.big && c.twoHand) return out.addVectors(g.palm, c.twoHand.palm).multiplyScalar(.5).addScaledVector(UPV, c.f.r * .25);
      // a closed hand: it dangles below your fist, holding on to your fingers (never inside the paw)
      if (c.holdMode === 'fist' && g.hand) {
        const a = g.anchor ?? (g.anchor = V());
        a.copy(g.palm).addScaledVector(g.up, .03);
        const L = C_R * 1.6, sx = c.swingX ?? 0, sz = c.swingZ ?? 0;
        return out.set(a.x + Math.sin(sx) * L, a.y - Math.cos(sx) * Math.cos(sz) * L, a.z + Math.sin(sz) * L);
      }
      // an open palm: it sits on top of the paw's pads
      const lift = c.holdMode === 'palm' ? C_R * 1.35 : C_R * .55;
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
      if (c.twoHand) { c.twoHand.holding = null; c.twoHand = null; }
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
    // kinds: 'eager' (wants to be caught), 'dasher' (cheeky, dodges one hand),
    // 'floater' (puffs up and drifts into the air), 'big' (The Big One: two hands)
    function newCreature(ci, pos, extra) {
      const big = extra?.kind === 'big';
      const f = kit.makeFluffkin(ci, big ? C_R * BIG_K : C_R);
      if (big) { f.glow.set(0xffc36b); f.glowK = 2.2; }
      const shadow = makeShadow();
      const c = { f, ci, shadow, bounce: rand(.85, 1.25), speed: rand(.85, 1.15), quirk: pick(['yawn', 'sneeze', 'spin']), state: 'peek', t: 0, pos: pos.clone(), yaw: 0, targetYaw: 0, vel: V(), prev: pos.clone(), hop: null, idleT: 0, surf: null,
        pitch: 820 + ci * 55 + rand(-40, 40), moodT: 0, grow: 0, waveCool: rand(1, 4), waveT: 0, waveSide: 1, begs: Math.random() < .5,
        dodgeCool: rand(0, 2), handNear: false, shyT: 0, hv: V(), hc: V(), squirmT: 0, ...extra };
      f.root.position.copy(c.pos); f.root.scale.setScalar(.01);
      group.add(f.root); creatures.push(c);
      c.grabbable = true;
      c.kind = c.kind ?? 'eager'; c.big = big; c.base = 1; c.floatCool = rand(2, 4);
      if (c.kind === 'dasher') { c.bounce *= 1.35; c.speed *= .85; c.pitch += 160; c.begs = false; }
      if (c.kind === 'floater') { c.base = 1.08; c.pitch -= 120; f.glow.lerp(new THREE.Color(0x9fd8ff), .6); }
      if (big) { c.pitch = 420; c.bounce = .7; c.speed = 1.3; c.begs = false; }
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
      if (c.twoHand) { c.twoHand.holding = null; c.twoHand = null; }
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
    const taken = (p, c, gap = SEP) => creatures.some(o => o !== c && o.state !== 'home' && ((o.hop && o.state !== 'held' && o.hop.to.distanceTo(p) < gap) || o.pos.distanceTo(p) < gap));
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
    // ---- "let us back in!" (Kas, 2026-12-08) ----
    // Nothing tells a child the glass is the way home (no words, no tags), so
    // once the twister has gone a couple of them hop up onto the glass, turn
    // their backs to you and bang on it with their little fists, now and then
    // looking back over their shoulder at you. Their houses inside flicker.
    // It happens again later if nobody has gone home for a while.
    function tryBang(c) {
      const yLo = Math.max(-PH / 2 + .08, room.floorY + .35), yHi = Math.min(PH / 2 - .2, yLo + .3);
      if (yHi < yLo) return false;
      for (let k = 0; k < 12; k++) {
        const F = V(clamp(c.pos.x * .6 + rand(-.25, .25), -PW / 2 + .16, PW / 2 - .16), rand(yLo, yHi) - C_R * .95, C_R * 1.25);
        if (F.distanceTo(c.pos) > 3) continue;
        if (portals.some(p => Math.hypot(p.P.x - F.x, p.P.y - F.y) < p.Rmax + .12) || taken(F, c, SEP * 1.1)) continue;
        endBuddy(c);
        startHop(c, F, .22, (.5 + Math.hypot(F.x - c.pos.x, F.z - c.pos.z) * .15 + Math.max(0, F.y - c.pos.y) * .25) * HOP, 'bang', { scamper: false });
        c.knock = { T: rand(4.2, 5.4), n: [null, null], lookT: rand(1.2, 1.8), lookSide: Math.random() < .5 ? -1 : 1 };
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
    function startFloat(c) {
      endBuddy(c);
      // up to about eye level: never more than 20 cm above your eyes
      const top = clamp(head.y + rand(-.4, .05), c.pos.y + .4, head.y + .2);
      if (top <= c.pos.y + .2) { c.floatCool = 2; c.idleT = c.t + .5; return; }
      c.float = { y0: c.pos.y, top, up: 1.4, stay: rand(4, 6) };
      c.state = 'float'; c.t = 0; c.hop = null; c.surf = null; c.fidget = null;
      setMood(c, 'happy', 1.2); SND.puff(c.pitch, c.bus);
    }
    function chooseNext(c) {
      // The Big One just bumbles about on the floor, giggling
      if (c.big) {
        const to = floorTarget(c.pos, .3, .8, null, c);
        if (to && !to.surf) { startHop(c, to, .12, hopTime(c.pos, to, .12) * 1.3, 'idle', { scamper: false }); if (Math.random() < .4) SND.giggle(c.pitch, c.bus); }
        else c.idleT = c.t + 1;
        return;
      }
      // a Floater now and then puffs up and drifts into the air
      if (c.kind === 'floater' && c.floatCool <= 0 && Math.random() < .55) { startFloat(c); return; }
      // an Eager Runner often hops towards you, wanting to be picked up
      if (c.kind === 'eager' && Math.random() < .35) {
        const d = Math.hypot(c.pos.x - head.x, c.pos.z - head.z);
        if (d > 1) {
          // a hop or two closer, stopping about 75 cm from you
          const stop = Math.max(.75, d - .7), to = V(head.x + (c.pos.x - head.x) / d * stop, 0, head.z + (c.pos.z - head.z) / d * stop);
          const g = insideRoom(to, .2) && !throughGlass(c.pos, to) ? groundAt(to.x, to.z) : null;
          if (g && pathClear(c.pos, to, .2)) { to.y = g.y; to.surf = g.sf; startHop(c, to, .22, hopTime(c.pos, to, .22), 'idle'); if (Math.random() < .5) SND.chirp(c.pitch * 1.2, c.bus); return; }
        }
      }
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
      if (c.kind === 'dasher' || c.big) return;   // Dashers dodge in nearHands; The Big One just giggles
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

    // ---- rounds (Kas, 2026-12-08): 5, then 7, then 8 + The Big One; then a new cycle, forever ----
    // Round 1 is all Eager Runners; 2 and 3 mix in Cheeky Dashers and
    // Floaters (more of them each cycle). From round 2 a settled one may sneak
    // back out (1 in round 2, 2 in round 3, spaced). Each finished cycle
    // unlocks one more layer of the Soot World for good.
    const ROUND_N = [5, 7, 8];
    const round = { cycle: 0, n: 1, total: 0, spawned: 0, time: 0, running: false, phase: 'play', wait: 0, spawnT: 1.2, kinds: [], sneaks: 0, sneakT: 0, big: null, bigT: 0 };
    let cyclesDone = 0;
    try { cyclesDone = +window.localStorage.getItem('playwall_fluffkin_cycles') || 0; } catch { /* no storage */ }
    soot.setUnlocks(Math.min(5, cyclesDone));
    const pouring = () => round.phase === 'play' && round.spawned < round.total;
    function kindsFor(n, cycle) {
      const N = ROUND_N[n - 1];
      if (n === 1) return Array(N).fill('eager');
      const more = Math.min(cycle, 3);
      const dash = Math.min(N - 2, (n === 2 ? 2 : 3) + Math.floor(more / 2));
      const flo = Math.min(N - 1 - dash, (n === 2 ? 2 : 3) + Math.ceil(more / 2));
      const k = [...Array(dash).fill('dasher'), ...Array(flo).fill('floater')];
      while (k.length < N) k.push('eager');
      return k.sort(() => Math.random() - .5);
    }
    let ownPortal = null;
    // the bangers' schedule: wait = seconds to the next one; first = the round's opening pair
    const knock = { first: true, wait: 1.2 };
    let portalShut = false;
    function startRound(n) {
      knock.first = true; knock.wait = 1.2;
      round.n = n; round.total = ROUND_N[n - 1]; round.time = 0; round.running = false; round.phase = 'play';
      round.sneaks = 0; round.sneakT = 8; round.big = null; round.spawnT = 1.2;
      round.kinds = kindsFor(n, round.cycle);
      soot.beginRound(round.total, { big: n === 3 });
      // a soot twister sweeps through their world and blows them all out through the glass
      round.spawned = round.total;
      soot.storm(round.total, (ci, at) => { comeOut(ci, at); SND.whoosh(); }, nextColour, { onSuck: () => SND.wee(1300) });
      SND.wind();
    }
    // out through the glass at `at` (on the glass, game coordinates)
    function comeOut(ci, at, kind = null) {
      const P = { P: V(at.x, at.y, glassZ + .004), n: V(0, 0, 1), R: .1, Rmax: .1, state: 'open', age: 0, fixed: true };
      newCreature(ci, portalInside(P), { portal: P, kind: kind ?? round.kinds.pop() ?? 'eager' });
      round.running = true;
    }
    function portalNow() {
      if (homePortal) return homePortal;
      if (!ownPortal) ownPortal = openPortal(V(0, clamp(PH * .1, -PH / 2 + holeR, PH / 2 - holeR), .004));
      return ownPortal.state === 'open' ? ownPortal : null;
    }
    function spawnNext(dt) {
      // The Big One, once the regular ones of round 3 are all home
      if (round.phase === 'big' && !round.big) {
        round.bigT -= dt;
        // through the glass like the rest (the wall's hole stays shut: Kas 2026-12-08)
        const p = round.bigT <= 0 ? (hook ? { P: V(rand(-.15, .15) * PW, clamp(-PH * .1, -PH / 2 + .2, PH / 2 - .2), glassZ + .004), n: V(0, 0, 1), R: .18, Rmax: .18, state: 'open', age: 0, fixed: true } : portalNow()) : null;
        if (p) {
          round.big = newCreature(pick([0, 1, 2, 3, 4, 5]), portalInside(p), { portal: p, kind: 'big' });
          soot.bigOut(); SND.bigHello(); sparkles(p.P, 16, [0xffd28a, 0xffffff, 0xffb347], 1.2, .03);
        }
        return;
      }
      if (!pouring()) { if (ownPortal && !creatures.some(c => c.state === 'peek')) { closePortal(ownPortal); ownPortal = null; } return; }
      const p = portalNow();
      if (!p) return;
      round.spawnT -= dt;
      if (round.spawnT > 0) return;
      round.spawnT = rand(.35, .65);
      if (!round.running) { round.running = true; if (homePortal) { SND.rift(); sparkles(p.P, 8, [0xb38cff, 0x8ff7ff, 0xffffff], .9); } }
      round.spawned++;
      newCreature(nextColour(), portalInside(p), { portal: p, kind: round.kinds.pop() ?? 'eager' });
    }

    // ---- home: through the glass into the Soot World ----
    function goHome(c) {
      const at = creatureCenter(c, V());
      at.set(clamp(at.x, -PW / 2 + .06, PW / 2 - .06), clamp(at.y, -PH / 2 + .05, PH / 2 - .05), glassZ);
      const ci = c.ci, pitch = c.pitch, big = !!c.big, r = c.f.r;
      if (big) { SND.bigHome(); handsNow.forEach(h => h.buzz?.(1, 120)); soot.rumble(1); }
      else { SND.bloop(pitch); SND.wee(pitch * 1.2); handsNow.forEach(h => h.buzz?.(.4, 40)); }
      sparkles(_a.copy(at).setZ(glassZ + .03), big ? 24 : 8, [0xffffff, FLUFF_COLOURS[ci].bulb, 0xffe066], big ? .9 : .5, big ? .03 : .016);
      removeCreature(c);
      if (!knock.first) knock.wait = Math.max(knock.wait, 25);
      if (big) round.big = 'home';
      soot.arrive(ci, at, { r, pitch, big, onHome(n, total, isBig) {
        if (isBig) { cycleEnd(); return; }
        SND.home(n - 1); SND.giggle(pitch);
        if (n >= total && round.phase === 'play') regularDone();
      } });
    }
    function regularDone() {
      if (round.n === 3) { round.phase = 'big'; round.bigT = 1.2; return; }
      round.phase = 'party'; round.wait = 4;
      soot.party(); SND.party();
      fx.confetti(_a.set(0, PH * .2, glassZ + .05), 30);
    }
    function cycleEnd() {
      round.phase = 'party'; round.wait = 8; round.running = false;
      cyclesDone++;
      try { window.localStorage.setItem('playwall_fluffkin_cycles', String(cyclesDone)); } catch { /* no storage */ }
      soot.setUnlocks(Math.min(5, cyclesDone), true);
      soot.party({ float: true }); SND.party(); SND.bigHome();
      fx.confetti(_a.set(0, PH * .2, glassZ + .05), 50);
    }
    // dev: send them all back out at once (same as the next round starting)
    function releaseAll() { startRound(round.n); }
    startRound(1);

    // ---- popping numbers ----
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
      c.dodgeCool -= dt; c.floatCool -= dt;
      if (c.state !== 'float' && c.puff && c.puff !== 1) c.puff = Math.max(1, c.puff - dt * .5);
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
        case 'bang': {
          // its back to you, both little fists pounding on the glass (KNOCK_RATE beats a second each)
          const K = c.knock;
          c.pos.y -= .004 * dt;
          const look = c.t > K.lookT && c.t < K.lookT + .9;
          if (c.t > K.lookT + .9) { K.lookT = c.t + rand(1.3, 2); K.lookSide = -K.lookSide; }
          if (look) {
            // a look back over its shoulder at you: "please?"
            c.targetYaw = Math.PI - K.lookSide * 1.35; opts.lookAt = headW; opts.cling = true;
            if (!K.pled) { K.pled = true; SND.plead(c.pitch, c.bus); setMood(c, 'oh', .8); }
          } else {
            K.pled = false;
            c.targetYaw = Math.PI; opts.lookAt = null;
            opts.bang = c.t * KNOCK_RATE * Math.PI * 2;
            for (const [i, s] of [[0, -1], [1, 1]]) {
              // a fist lands each time its arm's beat comes round (see animateFluffkin's bang)
              const n = Math.floor((opts.bang + (s > 0 ? 0 : Math.PI)) / (Math.PI * 2));
              if (K.n[i] === null) K.n[i] = n;
              if (n !== K.n[i]) {
                K.n[i] = n;
                const at = _a.set(c.pos.x + s * .035, c.pos.y + f.cy * 1.15, glassZ + .006);
                SND.knock(c.pitch, c.bus); f.squashV -= 1.2;
                fx.spark({ pos: at, vel: _d.set(rand(-.15, .15), rand(-.05, .15), .12), tex: 'dot', color: pick([0xffffff, FLUFF_COLOURS[c.ci].bulb]), life: .35, grav: 0, drag: 3, size: .012 });
              }
            }
          }
          if (c.t > K.T) {
            const base = _c.set(c.pos.x, room.floorY, .45);
            const to = floorTarget(base, .2, .7, null, c) || (() => { const g = groundAt(base.x, base.z); const q = base.clone(); q.y = g ? g.y : room.floorY; q.surf = g?.sf ?? null; return q; })();
            c.knock = null;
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
            c.surf = h.next === 'cling' || h.next === 'bang' ? null : h.surf;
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
          // let go: it drops (with the swing of your hand) and lands on whatever is under it
          const v = c.fv;
          v.y -= FALL_G * dt;
          _a.copy(c.pos); c.pos.addScaledVector(v, dt);
          // bounce off the room's walls and the glass
          if (box) {
            if (c.pos.x < box.x0 + .05 || c.pos.x > box.x1 - .05) { c.pos.x = _a.x; v.x *= -.4; }
            if (c.pos.z < box.z0 + .05 || c.pos.z > box.z1 - .05) { c.pos.z = _a.z; v.z *= -.4; }
          }
          // thrown at the wall from the front: into the glass and home it goes (from behind it bounces off)
          if (_a.z > glassZ && c.pos.z <= glassZ + C_R * .6 && atGlass(_b.set(c.pos.x, c.pos.y + f.cy, glassZ))) { goHome(c); return; }
          if ((_a.z > glassZ) !== (c.pos.z > glassZ) && Math.abs(c.pos.x) < PW / 2 + .05 && Math.abs(c.pos.y) < PH / 2 + .1) { c.pos.z = _a.z; v.z *= -.4; }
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
          if (c.glanceT <= 0) { c.glanceT = rand(3, 7); c.glanceAt = Math.random() < .6 ? pick(creatures.filter(o => o !== c && o.state !== 'home')) ?? null : null; c.glanceEnd = c.t + rand(1, 1.8); }
          if (c.glanceAt && c.t < c.glanceEnd && creatures.includes(c.glanceAt) && !opts.doze) opts.lookAt = creatureCenter(c.glanceAt, _hold).applyMatrix4(group.matrixWorld);
          opts.wiggle = Math.sin(c.t * 2.3 + c.pitch) > .92;
          if (c.t > c.idleT) {
            // dropped: it runs off, away from you
            if (c.runAway) { c.runAway = false; const to = floorTarget(c.pos, .5, 1, head, c); if (to) { startHop(c, to, .2, hopTime(c.pos, to, .2) * .8, 'idle'); break; } }
            chooseNext(c);
          }
          break;
        }
        case 'float': {
          // a Floater: puffs up, drifts up to about your eye level, bobs about, then sinks back down
          const F = c.float;
          if (c.t < F.up) {
            const k = smooth(c.t / F.up);
            c.pos.y = lerp(F.y0, F.top, k); c.puff = 1 + .18 * k;
          } else if (c.t < F.up + F.stay) {
            c.pos.y = F.top + Math.sin((c.t - F.up) * 2.2) * .03;
            c.pos.x += Math.sin(c.t * .7 + c.pitch) * .05 * dt; c.pos.z += Math.cos(c.t * .6 + c.pitch) * .05 * dt;
            c.puff = 1.18 + .03 * Math.sin(c.t * 5);
          } else {
            const g = groundAt(c.pos.x, c.pos.z);
            const gy = g ? g.y : room.floorY;
            c.pos.y -= dt * .35; c.puff = Math.max(1, (c.puff ?? 1) - dt * .4);
            if (c.pos.y <= gy) { c.pos.y = gy; c.surf = g?.sf ?? null; c.puff = 1; f.squashV -= 4; SND.land(c.bus); c.state = 'idle'; c.t = 0; landIdle(c); c.floatCool = rand(3, 6); }
          }
          if (box) { c.pos.x = clamp(c.pos.x, box.x0 + .15, box.x1 - .15); c.pos.z = clamp(c.pos.z, box.z0 + .15, box.z1 - .15); }
          opts.air = true; opts.kick = true; opts.cheer = c.t < F.up + F.stay;
          c.targetYaw = yawTo(head.x - c.pos.x, head.z - c.pos.z);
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
            if (atGlass(_a, c.big ? f.r * .9 : .075)) { goHome(c); return; }
            if (nearGlass(_a)) { opts.wave2 = true; opts.lookAt = _grip.set(_a.x, _a.y, glassZ - .5).applyMatrix4(group.matrixWorld); }
            break;
          }
          // close to the glass it stops struggling and reaches for home
          if (nearGlass(_a)) {
            opts.kick = true; c.floppy = false;
            if (c.heldBy?.hand && c.heldBy.anchor) { opts.dangle = true; opts.grip = { at: _grip.copy(c.heldBy.anchor).applyMatrix4(group.matrixWorld) }; c.swingX = lerp(c.swingX ?? 0, 0, Math.min(1, dt * 6)); } else opts.cheer = true;
            opts.lookAt = _hold.set(_a.x, _a.y, glassZ - .5).applyMatrix4(group.matrixWorld);
            if (c.moodT <= 0) setMood(c, 'happy', .5);
            if (atGlass(_a)) { goHome(c); return; }
            break;
          }
          // it struggles, then gives up and goes floppy for a moment, then struggles again
          c.phaseT -= dt;
          if (c.phaseT <= 0) {
            c.floppy = !c.floppy; c.phaseT = c.floppy ? rand(.9, 1.6) : rand(1.3, 2.2);
            if (c.floppy) { SND.sigh(c.pitch, c.bus); setMood(c, 'smile', c.phaseT); } else { SND.eep(c.pitch * 1.1, c.bus); setMood(c, 'oh', .8); f.squashV += 4; }
          }
          // dangling: it swings like a pendulum as your hand moves, kicking when it struggles
          if (c.heldBy?.hand && c.heldBy.anchor) {
            const v = c.heldBy.vel, wig = c.floppy ? 0 : .22 * Math.sin(c.t * 7);
            c.swingX = lerp(c.swingX ?? 0, clamp(-v.x * .35, -.7, .7) + wig, Math.min(1, dt * 6));
            c.swingZ = lerp(c.swingZ ?? 0, clamp(-v.z * .35, -.6, .6), Math.min(1, dt * 6));
            opts.dangle = true; opts.kick = true;
            opts.grip = { at: _grip.copy(c.heldBy.anchor).applyMatrix4(group.matrixWorld) };
          }
          if (c.floppy) opts.floppy = true;
          else {
            opts.held = true;
            // in a struggle it sometimes bursts out giggling (tickled)
            if (c.t > 1 && Math.random() < dt * .35) setMood(c, 'happy', .6);
            c.squirmT -= dt;
            if (c.squirmT <= 0) { c.squirmT = rand(.25, .6); SND.squirm(c.pitch, c.bus); }
          }
          break;
        }
      }
      if (c.state === 'idle' || c.state === 'taunt' || c.state === 'cling' || c.state === 'walk') nearHands(c, opts, dt);
      // a Dasher is perkier: a cheeky head tilt and a little bounce on the spot
      if (c.kind === 'dasher' && c.state === 'idle' && !opts.tilt) { opts.tilt = .55 * Math.sin(c.t * 3.1 + c.pitch); if (Math.sin(c.t * 6) > .95) f.squashV -= .6; }
      c.yaw = angleLerp(c.yaw, c.targetYaw, Math.min(1, dt * 9));
      if (c.state !== 'idle' || c.fidget !== 'spin') c.spin = 0;
      f.root.position.copy(c.pos); f.root.rotation.set(0, c.yaw + (c.spin || 0), 0);
      if (c.state === 'held' && c.holdMode === 'fist' && c.heldBy?.anchor && c.heldBy.hand) f.root.rotation.z = c.swingX ?? 0;
      else if (c.state === 'held') f.root.rotation.z = c.floppy ? clamp(-c.hv.x * .25, -.5, .5) + .1 * Math.sin(c.t * 2.1) : .25 * Math.sin(c.t * 7);
      f.root.scale.setScalar(Math.max(.01, (c.state === 'peek' ? c.grow : scale) * c.base * (c.puff ?? 1)));
      if (c.wobbleT > 0) { c.wobbleT -= dt; f.root.rotation.z += Math.sin(c.t * 22) * .18 * Math.min(1, c.wobbleT * 2); }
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
      // a Cheeky Dasher: ONE hand coming at it fast from the front and it giggles and zips sideways
      // (two hands corralling it, or catching it while it gets its breath back, and it can't)
      if (c.kind === 'dasher' && c.dodgeCool <= 0 && !c.dodgeTo && best && bd < .42 && (c.state === 'idle' || c.state === 'taunt' || c.state === 'walk') && !c.buddy) {
        const fast = best.speed > .5;
        const other = handsNow.some(h => h !== best && Math.hypot(h.x - ctr.x, h.y - ctr.y, h.z - ctr.z) < .55);
        const toHand = _c.set(best.x - c.pos.x, 0, best.z - c.pos.z), front = Math.cos(c.yaw) * toHand.z + Math.sin(c.yaw) * toHand.x > 0;
        if (fast && !other && front) {
          toHand.normalize();
          const side = Math.random() < .5 ? -1 : 1;
          for (const sd of [side, -side]) {
            const d = rand(.4, .6), to = V(c.pos.x - toHand.z * sd * d + toHand.x * -.1, 0, c.pos.z + toHand.x * sd * d + toHand.z * -.1);
            const g = insideRoom(to, .2) && !throughGlass(c.pos, to) ? groundAt(to.x, to.z) : null;
            if (g && !taken(to, c)) { to.y = g.y; to.surf = g.sf; c.dodgeTo = to; c.dodgeAt = c.t + .16; c.idleT = c.t + 1; c.state = 'idle'; c.hop = null; c.dodgeCool = 3.5; setMood(c, 'cheeky', 1); SND.giggle(c.pitch * 1.15, c.bus); break; }
          }
        }
      }
      if (c.dodgeTo && c.t >= c.dodgeAt) { const to = c.dodgeTo; c.dodgeTo = null; startHop(c, to, .14, .26 * HOP, 'idle', { scamper: false }); opts.nyah = true; }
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
      const hidden = ['cling', 'bang', 'peek'].includes(c.state);
      const g = groundAt(c.pos.x, c.pos.z);
      const gy = ['idle', 'taunt', 'walk', 'stumble'].includes(c.state) ? groundY(c) : g ? (g.y <= c.pos.y + .01 ? g.y : room.floorY) : room.floorY;
      const above = c.pos.y - gy;
      const sh = c.shadow, k = clamp(1 - above / 1.4, 0, 1);
      sh.node.visible = !hidden && above < 1.4 && above > -.02;
      sh.node.position.set(c.pos.x, gy + (sh.e ? 0 : .003), c.pos.z);
      const sc = c.f.root.scale.x * (c.big ? BIG_K : 1);
      if (sh.e) {
        const size = .19 * sc * (1 + (1 - k) * 1.2);
        const v = sh.e.getVectorView(ContactShadow, 'size'); v[0] = size; v[1] = size;
        sh.e.setValue(ContactShadow, 'opacity', .62 * k * k);
      } else sh.node.scale.setScalar(Math.max(.01, (.55 + .45 * k) * sc));
    }

    // ---- picking up and letting go ----
    function startHeld(c) {
      endBuddy(c);
      c.state = 'held'; c.t = 0; c.hop = null; c.cling = null; c.knock = null; c.surf = null; c.fidget = null; c.shyT = 0;
      creatureCenter(c, c.hc); c.hv.set(0, 0, 0);
      if (c.holdMode === 'palm') { setMood(c, 'happy', 1); SND.giggle(c.pitch, c.bus); } else { setMood(c, 'oh', 1); SND.eep(c.pitch, c.bus); }
      c.squirmT = .3; c.floppy = false; c.phaseT = rand(1.4, 2.2); c.palmT = 0;
      c.f.squashV += 4;
      sparkles(creatureCenter(c, _a), 5, [0xffffff, FLUFF_COLOURS[c.ci].bulb], .4, .016);
    }
    function letGo(c) {
      // at the glass: home it goes; anywhere else it drops and runs off
      if (atGlass(creatureCenter(c, _a))) { goHome(c); return; }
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

    // Once the twister has gone and every one is out: the wall's hole shuts (it
    // looked like the only way home), then a couple of them bang on the glass;
    // later, if nobody has gone home for a while, one bangs again.
    function updateKnocks(dt) {
      if (round.phase !== 'play' || soot.storming || creatures.some(c => c.state === 'peek')) return;
      if (!portalShut && hook) { portalShut = true; hook.setPortal?.(false); }
      knock.wait -= dt;
      if (knock.wait > 0) return;
      const want = knock.first ? 2 : 1;
      const free = creatures.filter(c => c.state === 'idle' && !c.big && !c.buddy && !c.knock).sort((a, b) => Math.abs(a.pos.x) + a.pos.z * .5 - Math.abs(b.pos.x) - b.pos.z * .5);
      let n = 0;
      for (const c of free) { if (n >= want) break; if (tryBang(c)) { n++; if (n === 1) SND.plead(c.pitch, c.bus); } }
      if (n) { knock.first = false; knock.wait = 25; } else knock.wait = .5;
    }
    function updateRound(dt) {
      if (round.running) round.time += dt;
      updateKnocks(dt);
      if (round.phase === 'party') {
        round.wait -= dt;
        if (round.wait <= 0) { const next = round.n === 3 ? 1 : round.n + 1; if (next === 1) round.cycle++; startRound(next); }
        return;
      }
      // a cheeky one sneaks back out (1 in round 2, 2 in round 3, spaced; never once all are home or The Big One is out)
      const cap = round.n === 1 ? 0 : round.n === 2 ? 1 : 2;
      round.sneakT -= dt;
      const loose = () => creatures.some(c => !c.big && c.state !== 'peek');
      const canSneak = () => round.phase === 'play' && soot.home >= 2 && soot.home < round.total && loose();
      if (round.sneaks < cap && round.sneakT <= 0 && canSneak() && Math.random() < dt / 5) {
        if (soot.sneakOut((ci, at) => { comeOut(ci, at, Math.random() < .5 ? 'dasher' : 'eager'); SND.giggle(1150); }, canSneak)) {
          round.sneaks++; round.sneakT = 15; SND.sneaky();
        }
      }
    }

    const _hl = V();
    const api = {
      soot, creatures, round, portals, obstacles, homePortal, head, room, groundAt, hook, grabbers, glassZ,
      get box() { return box; },
      // dev helpers (IWER has no reliable pinch on a moving target): hold one without a hand
      demoGrab(i) { const c = creatures[i]; if (!c || !c.grabbable) return false; c.demoHeld = true; c.demoAt = creatureCenter(c, V()); return true; },
      demoMove(i, x, y, z) { const c = creatures[i]; if (c?.demoAt) c.demoAt.set(x, y, z); },
      demoRelease(i, vx = 0, vy = 0, vz = 0) { const c = creatures[i]; if (!c) return; c.demoHeld = false; c.demoVel = V(vx, vy, vz); },
      sneak() { round.sneakT = 0; round.sneaks = 0; return soot.sneakOut((ci, at) => comeOut(ci, at, 'dasher')); },
      startRound,
      knockNow() { knock.wait = 0; },
      bigNow() { round.n = 3; round.phase = 'big'; round.bigT = 0; round.big = null; },
      homeAll() { for (const c of [...creatures]) if (c.grabbable && c.state !== 'peek') goHome(c); },
      releaseAll,
    };
    if (import.meta.env?.DEV) window.__fluff = api;
    const state = { get caught() { return soot.home; }, get home() { return soot.home; }, get total() { return round.total; }, get round() { return round.n; }, get cycle() { return round.cycle; }, get phase() { return round.phase; }, get over() { return round.phase === 'party'; }, get time() { return round.time; }, get creatures() { return creatures.length; }, get held() { return creatures.filter(c => c.state === 'held').length; } };
    return {
      state,
      api,
      update(dt, t, touches, hands) {
        dt = Math.min(dt, .05);
        kit.time.value = t; kit.viewer.copy(headW);
        updateRoom(dt);
        group.updateMatrixWorld(true);
        syncStage();
        handsNow = hands;
        updateObstacles(dt);
        spawnNext(dt);
        for (const p of [...portals]) updatePortal(p, dt, t);
        updateGrabbers(dt, hands);
        updateHolds();
        for (const c of [...creatures]) { if (creatures.includes(c)) updateCreature(c, dt); }
        // a Flumpkin held close to the glass: its house calls it
        const near = creatures.find(c => c.state === 'held' && nearGlass(creatureCenter(c, _a)));
        // ...and one banging on the glass makes the houses behind it flicker too
        const banger = near ? null : creatures.find(c => c.state === 'bang' && c.t > .2);
        soot.beckon(near ? near.pos.x : banger ? banger.pos.x : null);
        separate(dt);
        soot.update(dt, t, _hl.copy(head).setZ(head.z - glassZ), headW);
        updatePops(dt);
        updateRound(dt);
      },
      dispose() {
        for (const c of [...creatures]) removeCreature(c);
        soot.dispose();
        if (stageEntity) { stageEntity.dispose({ disposeResources: false }); stageRoot.removeFromParent(); }
        for (const P of pops) P.sp.material.dispose();
        for (const tx of popTex.values()) tx.dispose();
      },
    };
  },
};

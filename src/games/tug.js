// Tug-o-War, step 1: the rope pull (design: project file game-ideas/tug-o-war-design.md).
// A room game. A chunky braided rope wiggles out of the game's own portal and
// its knot floats at chest height in front of the glass. Grab it (pinch, fist,
// trigger) and pull, hand over hand: the rope always moves 1:1 with the hand
// that holds it, and new rope slides out of the portal as you pull. The rope
// you pull in drops and coils on the floor by your feet. Let go and it stays
// where it was. After 2 m of rope, the far end pops out of the portal (a
// placeholder for the creature reveal, which is step 2) and a new rope comes.
// No timer, score or fail state.
//
// Why custom code: IWSDK 1.2.0's physics (Havok) has bodies and shapes but no
// joints, ropes or constraints in its public API, and its grab components move
// one rigid object. So the rope is a small verlet chain here, and the grab is
// the hands' grip point plus pinch/trigger (PlaySystem `hands`) or a fist (the
// SDK hand joints, `hands[i].shape.curl`).
//
// Coordinates: the game group's (wall-local metres, x across, y up, +z out into
// the room; the glass is at z = room.glassZ). The rope's points run from the
// knot end (index 0) to the portal end (last, pinned in the portal).
import * as THREE from '@iwsdk/core';
import { sfx, canvasTex, addMat, PENTA } from './kit.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const easeOutBack = t => { t = clamp(t, 0, 1); const c = 1.6; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; };

// Tuning (first guesses from the design; Kas tunes on Quest).
const SEG = .03;          // rope point spacing
const MAXN = 170;         // most points out of the portal at once (5 m)
const ROPE_R = .017;      // the rope is about 3.4 cm thick
const GRAB_R = .08;       // a hand grabs within 8 cm of the rope
const GRACE = .3;         // a holding hand that loses tracking keeps holding this long
const SPEED_CAP = 1.2;    // pulling faster than this gives nothing extra (don't reward force)
const BACK_MAX = .7;      // a hand more than this far behind where it grabbed stops counting
const NEED = 2.0;         // rope to pull before the pop
const TICK = .04;         // a soft click (and a controller buzz) every 4 cm
const TAUT = .985;        // the held part counts as taut past this fraction of its length
const GRAV = 9.8 * .55;   // a little floaty: soft, heavy-ish rope, never whippy
const COLOR = 0xff9a3c;

// The two-tone braid, scrolled along the rope by each point's own place in
// it (m), so the pattern visibly slides through your hand as you pull.
function braidTexture() {
  const t = canvasTex(128, 64, (g, w, h) => {
    g.fillStyle = '#fff3df'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ff8a2a';
    for (let k = -2; k < 4; k++) {
      g.beginPath();
      g.moveTo(k * w / 2, 0); g.lineTo(k * w / 2 + w / 4, 0); g.lineTo(k * w / 2 + w / 4 + w / 2, h); g.lineTo(k * w / 2 + w / 2, h); g.fill();
    }
    g.fillStyle = 'rgba(120,50,0,.18)';
    for (let k = 0; k < 8; k++) g.fillRect(0, k * h / 8, w, 1.5);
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
    const curve = new THREE.CatmullRomCurve3(pts);
    const rope = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, r * .06, 8), mat);
    const knot = new THREE.Mesh(new THREE.SphereGeometry(r * .12, 14, 10), mat); knot.position.copy(pts[3]);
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
    const A = V(portal.x, portal.y, glassZ - .015);        // where the rope comes out of the portal
    const away = V();                                          // unit vector from the portal to the held point

    // ---- the player's head and the floor, in group coordinates ----
    const head = V(0, 0, 1.4), _w = V(), inv = new THREE.Matrix4();
    let floorY = -1.3;
    function updateRoom() {
      group.updateWorldMatrix(true, false);
      inv.copy(group.matrixWorld).invert();
      floorY = -group.matrixWorld.elements[13];               // the wall is upright: world y = 0 is here
      if (headObj) { headObj.getWorldPosition(_w); head.copy(_w).applyMatrix4(inv); }
    }
    updateRoom();

    // ---- the rope: verlet points ----
    const pts = [];   // {p, o (last position), m (place along the rope, metres)}
    const node = (p, m) => ({ p: p.clone(), o: p.clone(), m });
    const N = () => pts.length;
    let mTop = 0;     // m of the newest point (the one in the portal)

    // The rope mesh: a tube with one ring of RS vertices per point, rebuilt in place each frame.
    const RS = 8, ringV = RS + 1;
    const pos = new Float32Array(MAXN * ringV * 3), nor = new Float32Array(MAXN * ringV * 3), uv = new Float32Array(MAXN * ringV * 2);
    const idx = [];
    for (let i = 0; i < MAXN - 1; i++) for (let j = 0; j < RS; j++) {
      const a = i * ringV + j, b = a + ringV;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2).setUsage(THREE.DynamicDrawUsage));
    geo.setIndex(idx);
    const braid = braidTexture();
    const ropeMat = new THREE.MeshStandardMaterial({ map: braid, roughness: .85, metalness: 0 });
    const ropeMesh = new THREE.Mesh(geo, ropeMat); ropeMesh.frustumCulled = false; group.add(ropeMesh);
    // The knot: a fat lumpy ball at the free end, so the end is easy to find.
    const knot = new THREE.Group();
    for (const [x, y, z, s] of [[0, 0, 0, 1], [.012, .01, -.008, .75], [-.012, -.006, .008, .75], [0, -.012, -.01, .7]]) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(.034 * s, 16, 12), ropeMat); b.position.set(x, y, z); knot.add(b);
    }
    group.add(knot);
    // Where the rope goes into the portal: a short piece leading back into the world behind the glass.
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(ROPE_R, ROPE_R * .7, .1, 10, 1, true), ropeMat);
    tail.rotation.x = Math.PI / 2; tail.position.set(A.x, A.y, A.z - .05); group.add(tail);
    // The portal flares in the game's colour as you pull.
    const flare = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), addMat(COLOR, 0));
    flare.scale.setScalar(portal.r * 2.8); flare.position.set(A.x, A.y, glassZ + .006); flare.renderOrder = 3; group.add(flare);
    let flareK = 0;

    // The coil on the floor: one long flat spiral tube, shown up to the length pulled in.
    const COIL_T = 900, coilPts = [];
    for (let k = 0; k <= 220; k++) {
      const a = k / 220 * Math.PI * 2 * 8, turn = a / (Math.PI * 2);
      const layer = Math.floor(turn / 3), rr = .075 + (turn % 3) * .034 + layer * .012;
      coilPts.push(V(Math.cos(a) * rr, ROPE_R + turn / 3 * .03, Math.sin(a) * rr));
    }
    const coilCurve = new THREE.CatmullRomCurve3(coilPts);
    const coilLen = coilCurve.getLength();
    const coilGeo = new THREE.TubeGeometry(coilCurve, COIL_T, ROPE_R, RS, false);
    { const u = coilGeo.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, u.getX(i) * coilLen / .06); }
    const coil = new THREE.Mesh(coilGeo, ropeMat); coil.visible = false; group.add(coil);
    const pile = { len: 0, set: false, x: 0, z: 0, shown: 0 };

    // ---- the round ----
    // phase: 'emerge' (rope wiggles out), 'ready' (knot floats, waiting), 'pull',
    // 'popped' (the far end popped out), 'gone' (rope fades, next comes)
    const S = { phase: 'emerge', t: 0, progress: 0, ticks: 0, rounds: 0, idle: 0 };
    const rest = V();                        // where the knot floats
    const floatAt = V();                     // where it floats this frame (bobbing)
    let hover = null;                        // {i, at}: a soft hold keeping a let-go rope where it was
    const grips = { left: newGrip(), right: newGrip() };
    let lead = null;                         // the side whose hand moves the rope

    function newGrip() { return { holding: false, i: 0, off: V(), at: V(), from: V(), lost: 0, closed: false, vAway: 0, lastAt: V(), dPrev: 0 }; }

    function knotRest() {
      // 50-70 cm in front of the glass, 0.8-1.4 m above the floor, a bit below the eyes
      const y = clamp(Math.min(portal.y - .15, head.y - .3), floorY + .8, floorY + 1.4);
      let x = clamp(portal.x + (head.x - portal.x) * .3, -PW / 2 + .1, PW / 2 - .3); // keep clear of the pull-ring on the right edge
      const z = clamp(Math.min(glassZ + .6, head.z - .3), glassZ + .35, glassZ + .7);
      return rest.set(x, y, z);
    }

    function newRope() {
      pts.length = 0; mTop = 0; hover = null; lead = null;
      for (const g of Object.values(grips)) g.holding = false;
      pts.push(node(A, 0)); pts.push(node(A, SEG)); mTop = SEG;
      S.phase = 'emerge'; S.t = 0; S.loose = false; S.progress = 0; S.ticks = 0; S.idle = 0;
      pile.len = 0; pile.set = false; pile.shown = 0; coil.visible = false;
      ropeMesh.visible = knot.visible = tail.visible = true;
      updateRoom(); knotRest();
      // boing!
      sfx.tone({ type: 'sine', f: 160, f2: 420, a: .01, d: .28, peak: .12 });
      sfx.tone({ type: 'triangle', f: 420, f2: 300, at: .2, d: .18, peak: .06 });
      fx.burst(V(A.x, A.y, glassZ + .02), { n: 10, colors: [COLOR, 0xffffff], speed: .25, life: .5, size: .01, grav: .1 });
    }

    // Add rope at the portal end until the part between the portal and point i
    // is at least len long. Returns how much was added.
    function feedTo(i, len) {
      let added = 0;
      while ((N() - 1 - i) * SEG < len) {
        if (N() >= MAXN) { if (!trimEnd(true)) break; i--; }
        mTop += SEG; pts.push(node(A, mTop)); added += SEG;
      }
      return added;
    }
    // Take rope back in at the portal end (slack only, when nobody holds it).
    function reelIn() { if (N() > 3) { pts.pop(); mTop = pts[N() - 1].m; } }
    // Coil the oldest rope (the knot end) into the pile on the floor.
    function trimEnd(force = false) {
      if (N() <= 3) return false;
      if (!force) {
        if (hover && hover.i < 14) return false;
        for (const g of Object.values(grips)) if (g.holding && g.i < 14) return false;
        for (let i = 0; i < 12; i++) if (pts[i].p.y > floorY + ROPE_R + .02) return false;
      }
      const p = pts.shift().p;
      if (!pile.set) { pile.set = true; pile.x = p.x; pile.z = p.z; }
      pile.len += SEG;
      if (hover) { hover.i--; if (hover.i < 0) hover = null; }
      for (const g of Object.values(grips)) if (g.holding) g.i = Math.max(0, g.i - 1);
      return true;
    }

    // The point of the rope nearest to p (within r), as {i, d}.
    const _s = V(), _t = V();
    function nearest(p, r) {
      let best = null;
      for (let i = 0; i < N() - 1; i++) {
        const a = pts[i].p, b = pts[i + 1].p;
        _s.subVectors(b, a); const L2 = _s.lengthSq();
        const k = L2 > 0 ? clamp(_t.subVectors(p, a).dot(_s) / L2, 0, 1) : 0;
        const d = _t.copy(a).addScaledVector(_s, k).distanceTo(p);
        if (d < r && (!best || d < best.d)) best = { i: k < .5 ? i : i + 1, d };
      }
      // the knot is fatter than the rope
      if (N() && pts[0].p.distanceTo(p) < r + .03 && (!best || pts[0].p.distanceTo(p) - .03 < best.d)) best = { i: 0, d: Math.max(0, pts[0].p.distanceTo(p) - .03) };
      return best;
    }

    // ---- hands ----
    const _h = V();
    function updateHands(dt, hands) {
      const seen = new Set();
      for (const h of hands) {
        const g = grips[h.id]; if (!g) continue; seen.add(h.id);
        _h.set(h.x, h.y, h.z);
        // closed: pinch or trigger (SDK select), or a fist (hand joints), with a little hysteresis
        const curl = h.shape?.curl ?? 0;
        const closed = h.active || curl > (g.holding ? .42 : .58);
        g.lost = 0;
        if (g.holding) {
          if (!closed) { letGo(g, h); continue; }
          g.vAway = dt > 0 ? (_t.subVectors(_h, g.lastAt).dot(away.subVectors(_h, A).normalize())) / dt : 0;
          g.lastAt.copy(_h); g.at.copy(_h);
          g.off.multiplyScalar(Math.exp(-dt / .12));   // the rope settles into the fist
          g.hand = h;
        } else if (closed && !g.closed && S.phase !== 'gone' && S.phase !== 'emerge') {
          // a fresh close near the rope grabs it (or a closed hand sweeping onto it)
          const n = nearest(_h, GRAB_R);
          if (n) grab(g, h, n);
        } else if (closed && S.phase !== 'gone' && S.phase !== 'emerge') {
          const n = nearest(_h, GRAB_R * .6);
          if (n) grab(g, h, n);
        }
        g.closed = closed;
      }
      // tracking grace: a holding hand that vanished keeps holding briefly where it was
      for (const [id, g] of Object.entries(grips)) {
        if (seen.has(id)) continue;
        g.closed = false;
        if (g.holding) { g.lost += dt; g.vAway = 0; if (g.lost > GRACE) letGo(g, null); }
      }
      // the lead hand: whichever holding hand is pulling away from the portal more
      const held = Object.entries(grips).filter(([, g]) => g.holding);
      if (!held.length) lead = null;
      else if (held.length === 1) lead = held[0][0];
      else {
        const [a, b] = held, cur = lead && grips[lead]?.holding ? lead : a[0];
        const other = cur === a[0] ? b : a;
        if (other[1].vAway > grips[cur].vAway + .15) { lead = other[0]; regrip(other[1]); } else lead = cur;
      }
    }
    function grab(g, h, n) {
      g.holding = true; g.i = n.i; g.at.set(h.x, h.y, h.z); g.lastAt.copy(g.at); g.from.copy(g.at);
      g.off.subVectors(pts[n.i].p, g.at); g.vAway = 0; g.hand = h;
      g.dPrev = A.distanceTo(g.at);
      hover = null;
      if (S.phase === 'ready') S.phase = 'pull';
      sfx.tone({ type: 'sine', f: 190, f2: 120, d: .06, peak: .08 });
      sfx.noise({ type: 'lowpass', f: 900, d: .04, peak: .03 });
      h.buzz?.(.35, 25);
    }
    // When the other hand takes the lead, it holds the rope where it is now.
    function regrip(g) {
      const n = nearest(g.at, .2); if (!n) return;
      g.i = n.i; g.off.subVectors(pts[n.i].p, g.at); g.from.copy(g.at); g.dPrev = A.distanceTo(g.at);
    }
    function letGo(g) {
      if (!g.holding) return;
      g.holding = false;
      // the rope stays where it was let go (unless the other hand still holds it)
      if (!Object.values(grips).some(o => o.holding)) hover = { i: g.i, at: pts[g.i].p.clone() };
      sfx.tone({ type: 'sine', f: 140, f2: 110, d: .05, peak: .03 });
    }

    // ---- simulation ----
    const _a = V(), _d = V();
    function simulate(dt, t) {
      const n = N(), damp = .985, g2 = GRAV * dt * dt, last = S.loose ? n : n - 1;
      for (let i = 0; i < last; i++) {
        const q = pts[i]; _a.subVectors(q.p, q.o).multiplyScalar(damp);
        q.o.copy(q.p); q.p.add(_a); q.p.y -= g2;
      }
      const L = grips[lead];
      const target = L ? _d.copy(L.at).add(L.off) : null;
      const guide = Object.values(grips).find(g => g.holding && g !== L);
      for (let it = 0; it < 14; it++) {
        // distance constraints
        for (let i = 0; i < n - 1; i++) {
          const a = pts[i].p, b = pts[i + 1].p;
          _a.subVectors(b, a); const d = _a.length() || 1e-6, k = (d - SEG) / d * .5;
          if (i + 1 === n - 1 && !S.loose) a.addScaledVector(_a, k * 2);
          else { a.addScaledVector(_a, k); b.addScaledVector(_a, -k); }
        }
        // pins: the portal end, the lead hand, a soft hold where it was let go or floats
        if (!S.loose) pts[n - 1].p.copy(A);
        if (target) pts[L.i].p.copy(target);
        if (guide) pts[guide.i].p.lerp(_t.copy(guide.at).add(guide.off), .35);
        if (hover && hover.i < n - 1) pts[hover.i].p.lerp(hover.at, S.phase === 'ready' || S.phase === 'emerge' ? .5 : .25);
        // the floor and the glass
        for (let i = 0; i < (S.loose ? n : n - 3); i++) {
          const p = pts[i].p;
          if (p.y < floorY + ROPE_R) { p.y = floorY + ROPE_R; const o = pts[i].o; o.x += (p.x - o.x) * .5; o.z += (p.z - o.z) * .5; }
          if (p.z < glassZ + ROPE_R + .005) p.z = glassZ + ROPE_R + .005;
        }
      }
    }

    // ---- per frame ----
    function update(dt, t, touches, hands) {
      dt = Math.min(dt, 1 / 30);
      updateRoom();
      S.t += dt;
      updateHands(dt, hands);

      if (S.phase === 'emerge') {
        // the knot wiggles out of the portal to where it will float
        const k = S.t / .9, e = easeOutBack(k);
        _a.lerpVectors(A, rest, e); _a.x += Math.sin(S.t * 14) * .04 * (1 - k); _a.y += Math.sin(S.t * 9) * .03 * (1 - k);
        _a.z = Math.max(_a.z, glassZ + .03);
        hover = { i: 0, at: _a.clone() };
        feedTo(0, A.distanceTo(_a) * 1.05);
        if (k >= 1) { feedTo(0, A.distanceTo(rest) * 1.18); S.phase = 'ready'; S.idle = 0; }
      } else if (S.phase === 'ready') {
        // floating, bobbing; after 4 s untouched it waves for attention
        S.idle += dt;
        const wave = smooth((S.idle - 4) / 1) * (.5 + .5 * Math.sin(S.idle * .9));
        hover = { i: 0, at: floatAt.set(rest.x + Math.sin(t * 5) * .05 * wave, rest.y + Math.sin(t * 1.6) * .015 + Math.abs(Math.sin(t * 5)) * .03 * wave, rest.z) };
        if (wave > .3 && Math.random() < dt * .6) sfx.tone({ type: 'sine', f: 330, f2: 500, d: .14, peak: .03 });
      }

      // pulling: the rope slides out of the portal as the lead hand moves away
      const L = lead ? grips[lead] : null;
      if (L && (S.phase === 'pull' || S.phase === 'ready')) {
        S.phase = 'pull';
        const tgt = _d.copy(L.at).add(L.off), dNow = A.distanceTo(tgt);
        const have = (N() - 1 - L.i) * SEG, need = dNow / TAUT;
        if (need > have - SEG * .5) {
          feedTo(L.i, need);
          L.i = Math.min(L.i, N() - 2);
          // what counts: distance pulled away from the portal, not speed, and not stepping back
          let gain = Math.max(0, dNow - L.dPrev);
          gain = Math.min(gain, SPEED_CAP * dt);
          const back = _a.subVectors(L.at, L.from).dot(away.subVectors(L.from, A).normalize());
          if (back > BACK_MAX) gain = 0;
          if (gain > 0) {
            S.progress += gain;
            flareK = Math.min(1, flareK + gain * 6);
            const ticks = Math.floor(S.progress / TICK);
            if (ticks > S.ticks) {
              S.ticks = ticks;
              sfx.tone({ type: 'triangle', f: PENTA[ticks % 5] * .5, d: .035, peak: .045 });
              // creak: a stretchy rope sound, rising with how fast it slides
              const sp = clamp(gain / dt / SPEED_CAP, 0, 1);
              sfx.noise({ type: 'bandpass', f: 380 + 700 * sp + 200 * Math.random(), q: 9, d: .07, peak: .025 + .02 * sp });
              L.hand?.buzz?.(.22, 14);
            }
          }
        }
        L.dPrev = dNow;
        if (S.progress >= NEED) pop();
      }
      // nobody holds it: take up loose slack slowly, so it never piles at the glass
      if (!L && S.phase === 'pull' && hover) {
        const slack = (N() - 1 - hover.i) * SEG / Math.max(.05, A.distanceTo(hover.at));
        if (slack > 1.35 && Math.random() < dt * 8) reelIn();
      }
      // coil what's on the floor into the pile
      if (S.phase === 'pull') trimEnd();

      if (S.phase === 'popped') {
        // the far end is out: the rope is loose; after a moment it goes and a new one comes
        if (S.t > 2.4) { S.phase = 'gone'; S.t = 0; poof(); }
      } else if (S.phase === 'gone') {
        if (S.t > 1.2) newRope();
      }

      if (S.phase !== 'gone') simulate(dt, t);
      draw(dt, t);
    }

    // The far end pops out of the portal (step 1's stand-in for the creature reveal).
    function pop() {
      S.phase = 'popped'; S.t = 0; S.rounds++;
      const c = V(A.x, A.y, glassZ + .03);
      fx.burst(c, { n: 26, colors: [COLOR, 0xffffff, 0xffe08a], speed: .6, life: .8, size: .016, grav: .3 });
      sfx.tone({ type: 'sine', f: 260, f2: 900, a: .005, d: .12, peak: .18 });
      sfx.noise({ type: 'highpass', f: 1800, d: .08, peak: .07 });
      [0, 2, 4].forEach((i, k) => sfx.tone({ type: 'triangle', f: PENTA[i + 2], at: .1 + k * .08, d: .25, peak: .07 }));
      for (const g of Object.values(grips)) g.hand?.buzz?.(.8, 60);
      flareK = 1;
      // unpin the far end: give it a little fling out of the portal
      const end = pts[N() - 1]; end.o.copy(end.p).add(V(0, -.01, -.03));
      S.loose = true;
    }
    function poof() {
      for (let i = 0; i < N(); i += 6) fx.burst(pts[i].p, { n: 3, colors: [COLOR, 0xffffff], speed: .15, life: .5, size: .01, grav: 0 });
      if (pile.set) fx.burst(V(pile.x, floorY + .05, pile.z), { n: 12, colors: [COLOR, 0xffffff], speed: .3, life: .6, size: .012, grav: 0, up: .5 });
      sfx.noise({ type: 'bandpass', f: 1200, f2: 3000, q: 1.2, d: .25, peak: .04 });
      ropeMesh.visible = knot.visible = tail.visible = coil.visible = false;
      for (const g of Object.values(grips)) g.holding = false; lead = null; hover = null;
    }

    // ---- drawing ----
    const T = V(), Nn = V(), B = V(), prevN = V(0, 1, 0), P = V();
    function draw(dt, t) {
      const n = N();
      flareK *= Math.exp(-dt * 3);
      flare.material.opacity = (S.phase === 'gone' ? 0 : .18) + .55 * flareK;
      tail.visible = ropeMesh.visible && S.phase !== 'popped';
      if (!ropeMesh.visible) return;
      // taut look: when the lead hand pulls the rope tight, a fine quiver
      const L = lead ? grips[lead] : null;
      const tight = L ? clamp((A.distanceTo(pts[L.i].p) / Math.max(SEG, (n - 1 - L.i) * SEG) - .93) / .06, 0, 1) : 0;
      prevN.set(0, 1, 0);
      for (let i = 0; i < n; i++) {
        const a = pts[Math.max(0, i - 1)].p, b = pts[Math.min(n - 1, i + 1)].p;
        T.subVectors(b, a); if (T.lengthSq() < 1e-10) T.set(0, 0, 1); T.normalize();
        // parallel transport keeps the rings from twisting
        Nn.copy(prevN).addScaledVector(T, -prevN.dot(T)); if (Nn.lengthSq() < 1e-6) Nn.set(1, 0, 0).addScaledVector(T, -T.x); Nn.normalize(); prevN.copy(Nn);
        B.crossVectors(T, Nn);
        P.copy(pts[i].p);
        if (tight > 0 && L && i > L.i && i < n - 1) { const w = Math.sin((i - L.i) / (n - 1 - L.i) * Math.PI); P.addScaledVector(Nn, Math.sin(t * 70 + i * .9) * .0035 * tight * w); }
        for (let j = 0; j <= RS; j++) {
          const ang = j / RS * Math.PI * 2, c = Math.cos(ang), s = Math.sin(ang), o = (i * ringV + j);
          const nx = Nn.x * c + B.x * s, ny = Nn.y * c + B.y * s, nz = Nn.z * c + B.z * s;
          pos[o * 3] = P.x + nx * ROPE_R; pos[o * 3 + 1] = P.y + ny * ROPE_R; pos[o * 3 + 2] = P.z + nz * ROPE_R;
          nor[o * 3] = nx; nor[o * 3 + 1] = ny; nor[o * 3 + 2] = nz;
          uv[o * 2] = pts[i].m / .06; uv[o * 2 + 1] = j / RS;
        }
      }
      geo.attributes.position.needsUpdate = geo.attributes.normal.needsUpdate = geo.attributes.uv.needsUpdate = true;
      geo.setDrawRange(0, Math.max(0, n - 1) * RS * 6);
      // the knot sits on the free end, turned along the rope
      knot.position.copy(pts[0].p);
      if (n > 1) knot.quaternion.setFromUnitVectors(V(0, 0, 1), T.subVectors(pts[0].p, pts[1].p).normalize());
      // the coil: shown up to the length pulled in, grows from the bottom
      if (pile.set && pile.len > 0) {
        coil.visible = true;
        pile.shown += (pile.len - pile.shown) * Math.min(1, dt * 6);
        coil.position.set(pile.x, floorY, pile.z);
        const segs = Math.min(COIL_T, Math.floor(pile.shown / coilLen * COIL_T));
        coilGeo.setDrawRange(0, segs * RS * 6);
      }
    }

    newRope();
    const api = {
      get state() { return { phase: S.phase, progress: +S.progress.toFixed(3), points: N(), lead, holding: Object.fromEntries(Object.entries(grips).map(([k, g]) => [k, g.holding])), pile: +pile.len.toFixed(2), knot: pts[0]?.p.toArray().map(v => +v.toFixed(3)), rest: rest.toArray().map(v => +v.toFixed(3)), floorY: +floorY.toFixed(3) }; },
    };
    // dev: the rope's points (group coordinates), for emulator checks
    api.rope = () => pts.map(q => q.p.toArray());
    if (import.meta.env?.DEV) window.__gameApi = api;
    return {
      update,
      get state() { return api.state; },
      dispose() { for (const g of Object.values(grips)) g.holding = false; },
    };
  },
};

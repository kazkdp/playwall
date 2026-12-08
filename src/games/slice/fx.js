// Fruit Slice effects, each one InstancedMesh (one draw call) with a fixed
// pool and typed arrays, so nothing is allocated while playing:
// juice droplets, glowing wall splats that drip, shimmering floor rings,
// confetti, sparkles (frost and stars), soft floor shadows. Plus the two
// katana ribbons on the hands and the combo pop-ups.
// Additive pools fade by darkening their instance colour (black adds nothing).
import {
  InstancedMesh, PlaneGeometry, IcosahedronGeometry, MeshBasicMaterial, MeshStandardMaterial, AdditiveBlending,
  DynamicDrawUsage, Color, BufferGeometry, BufferAttribute, Mesh, DoubleSide, Vector3,
} from '@iwsdk/core';
import { canvasTex, RAINBOW, textures } from '../kit.js';

function pool(parent, geo, mat, cap) {
  const m = new InstancedMesh(geo, mat, cap);
  m.instanceMatrix.setUsage(DynamicDrawUsage);
  m.setColorAt(0, new Color(1, 1, 1)); m.instanceColor.setUsage(DynamicDrawUsage);
  m.count = 0; m.frustumCulled = false; parent.add(m);
  return m;
}
// Write a matrix straight into an instance buffer: rotation basis rows given
// as columns (ax, ay, az are the local axes, already scaled) and a position.
function writeM(arr, i, ax, ay, az, bx, by, bz, cx, cy, cz, px, py, pz) {
  const o = i * 16;
  arr[o] = ax; arr[o + 1] = ay; arr[o + 2] = az; arr[o + 3] = 0;
  arr[o + 4] = bx; arr[o + 5] = by; arr[o + 6] = bz; arr[o + 7] = 0;
  arr[o + 8] = cx; arr[o + 9] = cy; arr[o + 10] = cz; arr[o + 11] = 0;
  arr[o + 12] = px; arr[o + 13] = py; arr[o + 14] = pz; arr[o + 15] = 1;
}
const setRGB = (arr, i, r, g, b) => { arr[i * 3] = r; arr[i * 3 + 1] = g; arr[i * 3 + 2] = b; };

// wall: {PW, PH} (splats only land inside the wall pane); floor(): floorY;
// wallParent: the wall group (splats live on the wall); free: the room group.
export function createFx({ free, wallParent, PW, PH, floor, mode = () => 'front' }) {
  const tex = textures();
  const splatTex = canvasTex(128, 192, (g, w, h) => {
    const cx = w / 2, cy = 64;
    const gr = g.createRadialGradient(cx, cy, 4, cx, cy, 52); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.55, 'rgba(255,255,255,.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.beginPath();
    for (let i = 0; i <= 24; i++) { const a = i / 24 * Math.PI * 2, r = 34 + Math.sin(a * 5) * 9 + Math.sin(a * 3 + 1) * 5; g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
    g.fill();
    g.fillStyle = 'rgba(255,255,255,.85)';
    for (const [dx, len, r] of [[-14, 70, 6], [8, 105, 7], [22, 55, 5]]) { g.fillRect(cx + dx - r / 2, cy + 20, r, len); g.beginPath(); g.arc(cx + dx, cy + 20 + len, r * 0.9, 0, 7); g.fill(); }
    for (const [dx, dy, r] of [[-46, -30, 6], [44, -22, 5], [50, 26, 4], [-40, 30, 5]]) { g.beginPath(); g.arc(cx + dx, cy + dy, r, 0, 7); g.fill(); }
  });
  const ringTex = canvasTex(128, 128, g => {
    for (const [r, w, a] of [[56, 7, 1], [44, 3, 0.55], [30, 2, 0.3]]) { g.strokeStyle = `rgba(255,255,255,${a})`; g.lineWidth = w; g.beginPath(); g.arc(64, 64, r, 0, 7); g.stroke(); }
  });
  const shadowTex = canvasTex(64, 64, g => { const gr = g.createRadialGradient(32, 32, 2, 32, 32, 31); gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(0.6, 'rgba(0,0,0,.25)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
  const slashTex = canvasTex(256, 32, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.beginPath(); g.moveTo(0, h / 2); g.quadraticCurveTo(w / 2, -h * 0.1, w, h / 2); g.quadraticCurveTo(w / 2, h * 1.1, 0, h / 2); g.fill();
  });
  const plane = new PlaneGeometry(1, 1);
  const flatPlane = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const dropGeo = new IcosahedronGeometry(1, 0);
  const addM = map => new MeshBasicMaterial({ map, transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false, side: DoubleSide });
  const mats = {
    drop: new MeshBasicMaterial({ toneMapped: false }),
    splat: addM(splatTex), ring: addM(ringTex), spark: addM(tex.star), glow: addM(tex.glow),
    confetti: new MeshBasicMaterial({ side: DoubleSide, toneMapped: false }),
    shadow: new MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }),
    slash: addM(slashTex),
    seed: new MeshStandardMaterial({ roughness: 0.3 }),
  };
  mats.splat.polygonOffset = true; mats.splat.polygonOffsetFactor = -2;

  // ---- juice droplets (room) ----
  const DN = 240, D = { n: 0, p: new Float32Array(DN * 3), v: new Float32Array(DN * 3), c: new Float32Array(DN * 3), life: new Float32Array(DN), s: new Float32Array(DN), b: new Uint8Array(DN) };
  const drops = pool(free, dropGeo, mats.drop, DN);
  // ---- wall splats (on the wall) ----
  const SN = 64, S = { n: 0, x: new Float32Array(SN), y: new Float32Array(SN), age: new Float32Array(SN), life: new Float32Array(SN), s: new Float32Array(SN), rot: new Float32Array(SN), drip: new Float32Array(SN), c: new Float32Array(SN * 3) };
  const splats = pool(wallParent, plane, mats.splat, SN); splats.renderOrder = 2;
  // ---- floor rings (room) ----
  const RN = 32, R = { n: 0, p: new Float32Array(RN * 3), age: new Float32Array(RN), life: new Float32Array(RN), s: new Float32Array(RN), c: new Float32Array(RN * 3) };
  const rings = pool(free, flatPlane, mats.ring, RN); rings.renderOrder = 3;
  // ---- confetti (room) ----
  const CN = 300, C = { n: 0, p: new Float32Array(CN * 3), v: new Float32Array(CN * 3), a: new Float32Array(CN * 3), w: new Float32Array(CN * 3), life: new Float32Array(CN), age: new Float32Array(CN), c: new Float32Array(CN * 3), rest: new Uint8Array(CN) };
  const confetti = pool(free, plane, mats.confetti, CN);
  // ---- sparkles (room, additive, face the eye) ----
  const KN = 160, K = { n: 0, p: new Float32Array(KN * 3), v: new Float32Array(KN * 3), age: new Float32Array(KN), life: new Float32Array(KN), s: new Float32Array(KN), spin: new Float32Array(KN), c: new Float32Array(KN * 3), g: new Float32Array(KN) };
  const sparks = pool(free, plane, mats.spark, KN); sparks.renderOrder = 6;
  // ---- glows: halos round specials and animals (room, additive, face the eye) ----
  const GN = 8; let gn = 0;
  const glows = pool(free, plane, mats.glow, GN); glows.renderOrder = 4;
  // ---- floor shadows ----
  const HN = 24; let hn = 0;
  const shadows = pool(free, flatPlane, mats.shadow, HN); shadows.renderOrder = 1;

  // ---- slash marks: a bright line along each cut (room, additive, face the eye) ----
  const LN = 12, Lq = { n: 0, p: new Float32Array(LN * 3), d: new Float32Array(LN * 3), len: new Float32Array(LN), w: new Float32Array(LN), age: new Float32Array(LN), c: new Float32Array(LN * 3) };
  const slashes = pool(free, plane, mats.slash, LN); slashes.renderOrder = 8;
  // ---- seeds and pips: little tumbling ellipsoids that bounce on the floor ----
  const PN = 140, P = { n: 0, p: new Float32Array(PN * 3), v: new Float32Array(PN * 3), a: new Float32Array(PN * 2), w: new Float32Array(PN * 2), s: new Float32Array(PN), age: new Float32Array(PN), b: new Uint8Array(PN), c: new Float32Array(PN * 3) };
  const seeds = pool(free, dropGeo, mats.seed, PN);
  const LF = [['p', 3], ['d', 3], ['len', 1], ['w', 1], ['age', 1], ['c', 3]];
  const PF = [['p', 3], ['v', 3], ['a', 2], ['w', 2], ['s', 1], ['age', 1], ['b', 1], ['c', 3]];
  const col = new Color();
  const remove = (st, i, fields) => {
    const last = --st.n; if (i === last) return;
    for (const [k, w] of fields) for (let j = 0; j < w; j++) st[k][i * w + j] = st[k][last * w + j];
  };
  const DF = [['p', 3], ['v', 3], ['c', 3], ['life', 1], ['s', 1], ['b', 1]];
  const SF = [['x', 1], ['y', 1], ['age', 1], ['life', 1], ['s', 1], ['rot', 1], ['drip', 1], ['c', 3]];
  const RF = [['p', 3], ['age', 1], ['life', 1], ['s', 1], ['c', 3]];
  const CF = [['p', 3], ['v', 3], ['a', 3], ['w', 3], ['life', 1], ['age', 1], ['c', 3], ['rest', 1]];
  const KF = [['p', 3], ['v', 3], ['age', 1], ['life', 1], ['s', 1], ['spin', 1], ['c', 3], ['g', 1]];

  // eye-facing basis, worked out once a frame from the eye position
  const eye = new Vector3(0, 0, 1.3), rgt = new Vector3(), upv = new Vector3(), fwd = new Vector3(), worldUp = new Vector3(0, 1, 0);
  function faceBasis(cx, cy, cz) {
    fwd.set(eye.x - cx, eye.y - cy, eye.z - cz).normalize();
    rgt.crossVectors(worldUp, fwd); if (rgt.lengthSq() < 1e-6) rgt.set(1, 0, 0); rgt.normalize();
    upv.crossVectors(fwd, rgt);
  }

  let ringGap = 0;
  const api = {
    setEye(v) { eye.copy(v); },
    // a burst of juice at (x,y,z): n drops of colour hex, a share flying at the wall
    juice(x, y, z, hex, n = 26, nx = 0, ny = 1, nz = 0, power = 1) {
      col.setHex(hex);
      for (let k = 0; k < n && D.n < DN; k++) {
        const i = D.n++;
        D.p[i * 3] = x; D.p[i * 3 + 1] = y; D.p[i * 3 + 2] = z;
        const side = k % 2 ? 1 : -1, toWall = k % 3 === 0;
        let vx = (Math.random() - 0.5) * 1.4 + side * nx * 1.1, vy = (Math.random() - 0.2) * 1.4 + side * ny * 1.1, vz = (Math.random() - 0.5) * 1.2 + side * nz * 1.1;
        if (toWall) vz = -(1.6 + Math.random() * 1.6);
        D.v[i * 3] = vx * power; D.v[i * 3 + 1] = vy * power; D.v[i * 3 + 2] = vz * power;
        const b = 0.8 + Math.random() * 0.4;
        D.c[i * 3] = col.r * b; D.c[i * 3 + 1] = col.g * b; D.c[i * 3 + 2] = col.b * b;
        D.life[i] = 1.6 + Math.random() * 0.8; D.s[i] = 0.006 + Math.random() * 0.009; D.b[i] = 0;
      }
    },
    // one drop falling from (x,y,z): juice dribbling off a half, or rain (no wall splat needed)
    drip(x, y, z, hex, vy = -0.2, size = 0.006, spread = 0.02) {
      if (D.n >= DN) return;
      const i = D.n++; col.setHex(hex);
      D.p[i * 3] = x + (Math.random() - 0.5) * spread; D.p[i * 3 + 1] = y; D.p[i * 3 + 2] = z + (Math.random() - 0.5) * spread;
      D.v[i * 3] = (Math.random() - 0.5) * 0.1; D.v[i * 3 + 1] = vy; D.v[i * 3 + 2] = (Math.random() - 0.5) * 0.1;
      D.c[i * 3] = col.r; D.c[i * 3 + 1] = col.g; D.c[i * 3 + 2] = col.b;
      D.life[i] = 1.6; D.s[i] = size * (0.8 + Math.random() * 0.4); D.b[i] = 0;
    },
    splat(x, y, hex, size = 0.07) {
      if (S.n >= SN) remove(S, 0, SF); // the oldest goes
      const i = S.n++; col.setHex(hex);
      S.x[i] = x; S.y[i] = y; S.age[i] = 0; S.life[i] = 4.5 + Math.random() * 2; S.s[i] = size * (0.7 + Math.random() * 0.6);
      S.rot[i] = (Math.random() - 0.5) * 0.5; S.drip[i] = 0.025 + Math.random() * 0.035;
      S.c[i * 3] = col.r; S.c[i * 3 + 1] = col.g; S.c[i * 3 + 2] = col.b;
    },
    ring(x, z, hex, size = 0.22) {
      if (R.n >= RN) return;
      const i = R.n++; col.setHex(hex);
      R.p[i * 3] = x; R.p[i * 3 + 1] = floor() + 0.004; R.p[i * 3 + 2] = z; R.age[i] = 0; R.life[i] = 0.9; R.s[i] = size;
      R.c[i * 3] = col.r; R.c[i * 3 + 1] = col.g; R.c[i * 3 + 2] = col.b;
    },
    // n pieces of confetti from (x,y,z); spread: how wide they start (m)
    confetti(x, y, z, n = 80, speed = 1.6, spread = 0) {
      for (let k = 0; k < n && C.n < CN; k++) {
        const i = C.n++;
        C.p[i * 3] = x + (Math.random() - 0.5) * spread; C.p[i * 3 + 1] = y + (Math.random() - 0.5) * spread * 0.3; C.p[i * 3 + 2] = z + (Math.random() - 0.5) * spread;
        const a = Math.random() * Math.PI * 2, r = speed * (0.3 + Math.random() * 0.7);
        C.v[i * 3] = Math.cos(a) * r; C.v[i * 3 + 1] = speed * (0.4 + Math.random() * 0.8) * (spread ? 0.1 : 1); C.v[i * 3 + 2] = Math.sin(a) * r;
        C.a[i * 3] = Math.random() * 6; C.a[i * 3 + 1] = Math.random() * 6; C.a[i * 3 + 2] = 0;
        C.w[i * 3] = (Math.random() - 0.5) * 14; C.w[i * 3 + 1] = (Math.random() - 0.5) * 14;
        C.life[i] = 3 + Math.random() * 1.5; C.age[i] = 0; C.rest[i] = 0;
        col.setHex(RAINBOW[k % RAINBOW.length]); C.c[i * 3] = col.r; C.c[i * 3 + 1] = col.g; C.c[i * 3 + 2] = col.b;
      }
    },
    // sparkles: grav < 0 floats up
    sparkle(x, y, z, hex, n = 10, speed = 0.4, size = 0.02, life = 0.8, grav = 0.3) {
      col.setHex(hex);
      for (let k = 0; k < n && K.n < KN; k++) {
        const i = K.n++;
        K.p[i * 3] = x; K.p[i * 3 + 1] = y; K.p[i * 3 + 2] = z;
        const a = Math.random() * Math.PI * 2, e = (Math.random() - 0.5) * Math.PI, r = speed * (0.3 + Math.random() * 0.7);
        K.v[i * 3] = Math.cos(a) * Math.cos(e) * r; K.v[i * 3 + 1] = Math.sin(e) * r; K.v[i * 3 + 2] = Math.sin(a) * Math.cos(e) * r;
        K.age[i] = 0; K.life[i] = life * (0.7 + Math.random() * 0.6); K.s[i] = size * (0.6 + Math.random() * 0.8); K.spin[i] = (Math.random() - 0.5) * 6; K.g[i] = grav;
        K.c[i * 3] = col.r; K.c[i * 3 + 1] = col.g; K.c[i * 3 + 2] = col.b;
      }
    },
    // a slash mark along the cut: centre, unit direction, length (m), width (m)
    slash(x, y, z, dx, dy, dz, len, hex, width = 0.03) {
      if (Lq.n >= LN) remove(Lq, 0, LF);
      const i = Lq.n++; col.setHex(hex);
      Lq.p[i * 3] = x; Lq.p[i * 3 + 1] = y; Lq.p[i * 3 + 2] = z; Lq.d[i * 3] = dx; Lq.d[i * 3 + 1] = dy; Lq.d[i * 3 + 2] = dz;
      Lq.len[i] = len; Lq.w[i] = width; Lq.age[i] = 0; Lq.c[i * 3] = col.r; Lq.c[i * 3 + 1] = col.g; Lq.c[i * 3 + 2] = col.b;
    },
    // n seeds of colour hex spill out at (x,y,z), size (m) each
    seeds(x, y, z, hex, n, size = 0.008, vx = 0, vy = 0, vz = 0) {
      col.setHex(hex);
      for (let k = 0; k < n && P.n < PN; k++) {
        const i = P.n++;
        P.p[i * 3] = x; P.p[i * 3 + 1] = y; P.p[i * 3 + 2] = z;
        const a = Math.random() * Math.PI * 2;
        P.v[i * 3] = vx + Math.cos(a) * (0.3 + Math.random() * 0.8); P.v[i * 3 + 1] = vy + 0.2 + Math.random() * 1.0; P.v[i * 3 + 2] = vz + Math.sin(a) * (0.3 + Math.random() * 0.8);
        P.a[i * 2] = Math.random() * 6; P.a[i * 2 + 1] = Math.random() * 6; P.w[i * 2] = (Math.random() - 0.5) * 20; P.w[i * 2 + 1] = (Math.random() - 0.5) * 20;
        P.s[i] = size * (0.8 + Math.random() * 0.4); P.age[i] = 0; P.b[i] = 0;
        P.c[i * 3] = col.r; P.c[i * 3 + 1] = col.g; P.c[i * 3 + 2] = col.b;
      }
    },
    // per frame: glows and shadows are re-listed by the game between beginFrame/endFrame
    glow(x, y, z, size, hex, k = 1) {
      if (gn >= GN) return;
      col.setHex(hex).multiplyScalar(k); faceBasis(x, y, z);
      writeM(glows.instanceMatrix.array, gn, rgt.x * size, rgt.y * size, rgt.z * size, upv.x * size, upv.y * size, upv.z * size, fwd.x, fwd.y, fwd.z, x, y, z);
      setRGB(glows.instanceColor.array, gn, col.r, col.g, col.b); gn++;
    },
    // a soft shadow on the floor under (x, y, z) for a thing of radius r
    shadow(x, y, z, r) {
      if (hn >= HN) return;
      // (the shadow picture is black, so it can't fade; it shrinks as the thing rises instead)
      const h = Math.max(0, y - floor()), s = r * 2.6 * Math.max(0.45, 1 - h * 0.3);
      writeM(shadows.instanceMatrix.array, hn, s, 0, 0, 0, 1, 0, 0, 0, s, x, floor() + 0.002, z);
      hn++;
    },
    beginFrame() { gn = 0; hn = 0; },
    update(dt, onWall = null) {
      const fy = floor(), front = mode() === 'front';
      ringGap = Math.max(0, ringGap - dt);
      // droplets
      const da = drops.instanceMatrix.array, dc = drops.instanceColor.array;
      for (let i = D.n - 1; i >= 0; i--) {
        D.life[i] -= dt;
        const o = i * 3;
        const pz0 = D.p[o + 2];
        D.v[o + 1] -= 4.2 * dt;
        D.p[o] += D.v[o] * dt; D.p[o + 1] += D.v[o + 1] * dt; D.p[o + 2] += D.v[o + 2] * dt;
        const x = D.p[o], y = D.p[o + 1], z = D.p[o + 2];
        if (pz0 > 0.012 && z <= 0.012) {
          if (Math.abs(x) < PW / 2 - 0.02 && Math.abs(y) < PH / 2 - 0.02) {
            api.splat(x, y, (Math.round(D.c[o] * 255 / 1.2) << 16) | (Math.round(D.c[o + 1] * 255 / 1.2) << 8) | Math.round(D.c[o + 2] * 255 / 1.2), 0.035 + D.s[i] * 3.5);
            onWall?.(x, y);
            remove(D, i, DF); continue;
          }
          if (front) { remove(D, i, DF); continue; }
        }
        if (y <= fy + D.s[i]) {
          if (D.b[i]) { remove(D, i, DF); continue; }
          D.b[i] = 1; D.p[o + 1] = fy + D.s[i]; D.v[o + 1] = Math.abs(D.v[o + 1]) * 0.28; D.v[o] *= 0.5; D.v[o + 2] *= 0.5;
          if (ringGap <= 0) { ringGap = 0.12; api.ring(x, z, (Math.round(D.c[o] * 200) << 16) | (Math.round(D.c[o + 1] * 200) << 8) | Math.round(D.c[o + 2] * 200), 0.12 + Math.random() * 0.1); }
        }
        if (D.life[i] <= 0) { remove(D, i, DF); continue; }
      }
      for (let i = 0; i < D.n; i++) {
        // each drop stretches along its flight: a juicy streak, round again when slow
        const o = i * 3, s = D.s[i] * Math.min(1, D.life[i] * 3);
        const vx = D.v[o], vy = D.v[o + 1], vz = D.v[o + 2], sp = Math.hypot(vx, vy, vz);
        if (sp < 0.05) { writeM(da, i, s, 0, 0, 0, s, 0, 0, 0, s, D.p[o], D.p[o + 1], D.p[o + 2]); }
        else {
          const ux = vx / sp, uy = vy / sp, uz = vz / sp, st = s * (1 + Math.min(2.2, sp * 0.7)), w = s * 0.8;
          // a side axis perpendicular to the flight
          let ax = uy, ay = -ux, az = 0; let al = Math.hypot(ax, ay);
          if (al < 1e-4) { ax = 1; ay = 0; az = 0; al = 1; }
          ax /= al; ay /= al;
          const bx = ay * uz - az * uy, by = az * ux - ax * uz, bz = ax * uy - ay * ux; // a x u keeps it right-handed
          writeM(da, i, ax * w, ay * w, az * w, ux * st, uy * st, uz * st, bx * w, by * w, bz * w, D.p[o], D.p[o + 1], D.p[o + 2]);
        }
        setRGB(dc, i, D.c[o], D.c[o + 1], D.c[o + 2]);
      }
      drops.count = D.n;
      // splats: glow, then drip a few centimetres and fade
      const sa = splats.instanceMatrix.array, sc = splats.instanceColor.array;
      for (let i = S.n - 1; i >= 0; i--) { S.age[i] += dt; if (S.age[i] >= S.life[i]) remove(S, i, SF); }
      for (let i = 0; i < S.n; i++) {
        const k = S.age[i] / S.life[i], d = S.drip[i] * Math.min(1, k * 1.4), s = S.s[i];
        const sx = s, sy = s * 1.5 * (1 + k * 0.35), c = Math.cos(S.rot[i] * (1 - k)), sn = Math.sin(S.rot[i] * (1 - k));
        // the splat's top stays put and its drips run down (pivot near the top of the picture)
        writeM(sa, i, c * sx, sn * sx, 0, -sn * sy, c * sy, 0, 0, 0, 1, S.x[i], S.y[i] - sy * 0.17 - d, 0.006);
        const f = (k < 0.08 ? 1.4 - k * 5 : 1) * (1 - k * k) * 0.9;
        setRGB(sc, i, S.c[i * 3] * f, S.c[i * 3 + 1] * f, S.c[i * 3 + 2] * f);
      }
      splats.count = S.n;
      // floor rings
      const ra = rings.instanceMatrix.array, rc = rings.instanceColor.array;
      for (let i = R.n - 1; i >= 0; i--) { R.age[i] += dt; if (R.age[i] >= R.life[i]) remove(R, i, RF); }
      for (let i = 0; i < R.n; i++) {
        const k = R.age[i] / R.life[i], s = R.s[i] * (0.25 + 0.95 * (1 - (1 - k) ** 2)), f = (1 - k) * (0.75 + 0.25 * Math.sin(R.age[i] * 40));
        writeM(ra, i, s, 0, 0, 0, 1, 0, 0, 0, s, R.p[i * 3], R.p[i * 3 + 1], R.p[i * 3 + 2]);
        setRGB(rc, i, R.c[i * 3] * f, R.c[i * 3 + 1] * f, R.c[i * 3 + 2] * f);
      }
      rings.count = R.n;
      // confetti: flutters down, rests on the floor, shrinks away at the end
      const ca = confetti.instanceMatrix.array, cc = confetti.instanceColor.array;
      for (let i = C.n - 1; i >= 0; i--) {
        C.age[i] += dt; if (C.age[i] >= C.life[i]) { remove(C, i, CF); continue; }
        const o = i * 3;
        if (!C.rest[i]) {
          const drag = Math.exp(-2.2 * dt);
          C.v[o] *= drag; C.v[o + 2] *= drag; C.v[o + 1] = C.v[o + 1] * drag - 1.4 * dt;
          if (C.v[o + 1] < -0.45) C.v[o + 1] = -0.45;
          C.p[o] += (C.v[o] + Math.sin(C.age[i] * 5 + i) * 0.12) * dt; C.p[o + 1] += C.v[o + 1] * dt; C.p[o + 2] += C.v[o + 2] * dt;
          C.a[o] += C.w[o] * dt; C.a[o + 1] += C.w[o + 1] * dt;
          if (C.p[o + 1] <= fy + 0.003) { C.p[o + 1] = fy + 0.003; C.rest[i] = 1; C.a[o] = Math.PI / 2; }
        }
      }
      for (let i = 0; i < C.n; i++) {
        const o = i * 3, s = 0.016 * Math.min(1, (C.life[i] - C.age[i]) * 2), a = C.a[o], b = C.a[o + 1];
        const ca1 = Math.cos(a), sa1 = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
        // R = Ry(b) * Rx(a), x scaled 1, y scaled 1.5
        writeM(ca, i, cb * s, 0, -sb * s, sb * sa1 * s * 1.5, ca1 * s * 1.5, cb * sa1 * s * 1.5, sb * ca1, -sa1, cb * ca1, C.p[o], C.p[o + 1], C.p[o + 2]);
        setRGB(cc, i, C.c[o], C.c[o + 1], C.c[o + 2]);
      }
      confetti.count = C.n;
      // sparkles
      const ka = sparks.instanceMatrix.array, kc = sparks.instanceColor.array;
      for (let i = K.n - 1; i >= 0; i--) {
        K.age[i] += dt; if (K.age[i] >= K.life[i]) { remove(K, i, KF); continue; }
        const o = i * 3, drag = Math.exp(-1.8 * dt);
        K.v[o] *= drag; K.v[o + 1] = K.v[o + 1] * drag - K.g[i] * dt; K.v[o + 2] *= drag;
        K.p[o] += K.v[o] * dt; K.p[o + 1] += K.v[o + 1] * dt; K.p[o + 2] += K.v[o + 2] * dt;
      }
      for (let i = 0; i < K.n; i++) {
        const o = i * 3, k = K.age[i] / K.life[i], s = K.s[i] * (k < 0.15 ? k / 0.15 : 1 - (k - 0.15) * 0.8);
        faceBasis(K.p[o], K.p[o + 1], K.p[o + 2]);
        const r = K.spin[i] * K.age[i], c = Math.cos(r) * s, sn = Math.sin(r) * s;
        writeM(ka, i, rgt.x * c + upv.x * sn, rgt.y * c + upv.y * sn, rgt.z * c + upv.z * sn, -rgt.x * sn + upv.x * c, -rgt.y * sn + upv.y * c, -rgt.z * sn + upv.z * c, fwd.x, fwd.y, fwd.z, K.p[o], K.p[o + 1], K.p[o + 2]);
        const f = 1 - k * k; setRGB(kc, i, K.c[o] * f, K.c[o + 1] * f, K.c[o + 2] * f);
      }
      sparks.count = K.n;
      // slash marks: flash wide, then thin out and fade
      const la = slashes.instanceMatrix.array, lc = slashes.instanceColor.array;
      for (let i = Lq.n - 1; i >= 0; i--) { Lq.age[i] += dt; if (Lq.age[i] >= 0.24) remove(Lq, i, LF); }
      for (let i = 0; i < Lq.n; i++) {
        const o = i * 3, k = Lq.age[i] / 0.24, w = Lq.w[i] * (k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85), L = Lq.len[i] * (0.8 + 0.3 * Math.min(1, k * 4));
        const cx = Lq.p[o], cy = Lq.p[o + 1], cz = Lq.p[o + 2], dx = Lq.d[o], dy = Lq.d[o + 1], dz = Lq.d[o + 2];
        fwd.set(eye.x - cx, eye.y - cy, eye.z - cz).normalize();
        upv.set(fwd.y * dz - fwd.z * dy, fwd.z * dx - fwd.x * dz, fwd.x * dy - fwd.y * dx); if (upv.lengthSq() < 1e-8) upv.set(0, 1, 0); upv.normalize();
        writeM(la, i, dx * L, dy * L, dz * L, upv.x * w, upv.y * w, upv.z * w, fwd.x, fwd.y, fwd.z, cx, cy, cz);
        const f = 1.6 * (1 - k * k); setRGB(lc, i, Lq.c[o] * f, Lq.c[o + 1] * f, Lq.c[o + 2] * f);
      }
      slashes.count = Lq.n;
      // seeds: tumble, bounce twice, lie still, shrink away
      const pa = seeds.instanceMatrix.array, pc = seeds.instanceColor.array;
      for (let i = P.n - 1; i >= 0; i--) {
        P.age[i] += dt; if (P.age[i] >= 2.6) { remove(P, i, PF); continue; }
        const o = i * 3;
        if (P.b[i] < 3) {
          P.v[o + 1] -= 5 * dt;
          P.p[o] += P.v[o] * dt; P.p[o + 1] += P.v[o + 1] * dt; P.p[o + 2] += P.v[o + 2] * dt;
          P.a[i * 2] += P.w[i * 2] * dt; P.a[i * 2 + 1] += P.w[i * 2 + 1] * dt;
          if (P.p[o + 1] < fy + P.s[i] * 0.4 && P.v[o + 1] < 0) {
            P.p[o + 1] = fy + P.s[i] * 0.4; P.b[i]++;
            P.v[o + 1] = P.b[i] < 3 ? -P.v[o + 1] * 0.35 : 0; P.v[o] *= 0.55; P.v[o + 2] *= 0.55; P.w[i * 2] *= 0.5; P.w[i * 2 + 1] *= 0.5;
            if (P.b[i] >= 3) { P.a[i * 2] = Math.PI / 2; }
          }
        }
      }
      for (let i = 0; i < P.n; i++) {
        const o = i * 3, s = P.s[i] * Math.min(1, (2.6 - P.age[i]) * 2), a = P.a[i * 2], b = P.a[i * 2 + 1];
        const ca1 = Math.cos(a), sa1 = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), sx = s, sy = s * 0.55, sz = s * 0.35;
        writeM(pa, i, cb * sx, 0, -sb * sx, sb * sa1 * sy, ca1 * sy, cb * sa1 * sy, sb * ca1 * sz, -sa1 * sz, cb * ca1 * sz, P.p[o], P.p[o + 1], P.p[o + 2]);
        setRGB(pc, i, P.c[o], P.c[o + 1], P.c[o + 2]);
      }
      seeds.count = P.n;
      for (const m of [drops, splats, rings, confetti, sparks, slashes, seeds]) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
    },
    endFrame() {
      glows.count = gn; shadows.count = hn;
      for (const m of [glows, shadows]) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
    },
    clear() { D.n = 0; R.n = 0; C.n = 0; K.n = 0; Lq.n = 0; P.n = 0; },
    counts: () => ({ drops: D.n, splats: S.n, rings: R.n, confetti: C.n, sparks: K.n, slashes: Lq.n, seeds: P.n }),
    dispose() {
      for (const m of [drops, splats, rings, confetti, sparks, glows, shadows, slashes, seeds]) { m.removeFromParent(); m.dispose?.(); }
      for (const g of [plane, flatPlane, dropGeo]) g.dispose();
      for (const m of Object.values(mats)) m.dispose();
      splatTex.dispose(); ringTex.dispose(); shadowTex.dispose(); slashTex.dispose();
    },
  };
  return api;
}

// ---------- katana ribbons ----------
// A tapered glowing strip trailing each hand. Width and brightness follow the
// hand's speed. Vertex colours on an additive material: the tail fades to black.
const RIB_N = 22;
export function createRibbon(parent, hex) {
  const pos = new Float32Array(RIB_N * 2 * 3), colr = new Float32Array(RIB_N * 2 * 3), idx = [];
  for (let i = 0; i < RIB_N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(pos, 3).setUsage(DynamicDrawUsage));
  geo.setAttribute('color', new BufferAttribute(colr, 3).setUsage(DynamicDrawUsage));
  geo.setIndex(idx);
  const mat = new MeshBasicMaterial({ vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, toneMapped: false });
  const mesh = new Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 7; parent.add(mesh);
  const hx = new Float32Array(RIB_N), hy = new Float32Array(RIB_N), hz = new Float32Array(RIB_N), hs = new Float32Array(RIB_N);
  const base = new Color(hex);
  let n = 0, power = 1;
  const t = new Vector3(), v = new Vector3(), w = new Vector3();
  return {
    mesh,
    // the streak (1..4) makes the ribbon wider and hotter
    setPower(p) { power = p; },
    // push the hand's newest point (wall coords) and speed; eye: Vector3
    push(x, y, z, speed, eye) {
      for (let i = RIB_N - 1; i > 0; i--) { hx[i] = hx[i - 1]; hy[i] = hy[i - 1]; hz[i] = hz[i - 1]; hs[i] = hs[i - 1]; }
      hx[0] = x; hy[0] = y; hz[0] = z; hs[0] = speed;
      if (n < RIB_N) { if (n === 0) for (let i = 1; i < RIB_N; i++) { hx[i] = x; hy[i] = y; hz[i] = z; hs[i] = 0; } n = RIB_N; }
      for (let i = 0; i < RIB_N; i++) {
        const a = Math.max(0, i - 1), b = Math.min(RIB_N - 1, i + 1);
        t.set(hx[a] - hx[b], hy[a] - hy[b], hz[a] - hz[b]);
        v.set(eye.x - hx[i], eye.y - hy[i], eye.z - hz[i]);
        w.crossVectors(t, v); const l = w.length();
        if (l < 1e-7) w.set(0, 0.001, 0); else w.multiplyScalar(1 / l);
        const taper = 1 - i / (RIB_N - 1), k = Math.min(1, Math.max(0, (hs[i] - 0.25) / 2.2));
        const width = (0.003 + 0.034 * k) * taper * (0.4 + 0.6 * taper) * (1 + (power - 1) * 0.22);
        const o = i * 6;
        pos[o] = hx[i] + w.x * width; pos[o + 1] = hy[i] + w.y * width; pos[o + 2] = hz[i] + w.z * width;
        pos[o + 3] = hx[i] - w.x * width; pos[o + 4] = hy[i] - w.y * width; pos[o + 5] = hz[i] - w.z * width;
        const br = (0.12 + 0.95 * k) * taper * (1 + (power - 1) * 0.15), hot = (0.55 + (power - 1) * 0.25) * k * taper ** 4; // white-hot near the hand
        colr[o] = colr[o + 3] = base.r * br + hot; colr[o + 1] = colr[o + 4] = base.g * br + hot; colr[o + 2] = colr[o + 5] = base.b * br + hot;
      }
      geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true;
      mesh.visible = true;
    },
    hide() { mesh.visible = false; n = 0; },
    dispose() { mesh.removeFromParent(); geo.dispose(); mat.dispose(); },
  };
}

// ---------- combo pop-ups ("2x COMBO!") ----------
export function createPopups(parent) {
  const texs = new Map();
  // key: a combo count (number) or a word: 'crit', 'x2'..'x4' (streak)
  const STYLE = { crit: ['CRITICAL!', '#ffffff', '#ff3b6b', '#8a0030'], x2: ['x2 STREAK!', '#d8fbff', '#00f0ff', '#003a5a'], x3: ['x3 STREAK!', '#f6dcff', '#c05cff', '#2a0050'], x4: ['x4 STREAK!', '#fff0c8', '#ff7a00', '#5a1a00'] };
  const texFor = n => {
    const key = typeof n === 'number' ? Math.min(n, 9) : n;
    if (!texs.has(key)) texs.set(key, canvasTex(512, 192, (g, w, h) => {
      g.font = '900 112px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      const st = STYLE[key], text = st ? st[0] : `${key}x COMBO!`;
      g.lineJoin = 'round'; g.lineWidth = 22; g.strokeStyle = st ? st[3] : '#3a0a5a'; g.strokeText(text, w / 2, h / 2, w - 20);
      const gr = g.createLinearGradient(0, 30, 0, h - 30); gr.addColorStop(0, st ? st[1] : '#fff6a0'); gr.addColorStop(0.5, st ? st[2] : '#ffd000'); gr.addColorStop(1, st ? st[2] : '#ff7a00');
      g.fillStyle = gr; g.fillText(text, w / 2, h / 2, w - 20);
    }));
    return texs.get(key);
  };
  const geo = new PlaneGeometry(0.3, 0.1125);
  const items = [0, 1, 2, 3].map(() => {
    const mat = new MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, side: DoubleSide });
    const m = new Mesh(geo, mat); m.visible = false; m.renderOrder = 9; parent.add(m);
    return { m, mat, t: 9, x: 0, y: 0, z: 0 };
  });
  let next = 0;
  return {
    show(n, x, y, z) {
      // a newer combo from the same sweep replaces the last pop-up if it is still young and near
      let it = typeof n === 'number' ? items.find(q => q.num && q.t < 0.5 && Math.hypot(q.x - x, q.y - y, q.z - z) < 0.6) : null;
      if (!it) { it = items[next]; next = (next + 1) % items.length; }
      it.num = typeof n === 'number'; it.mat.map = texFor(n); it.mat.needsUpdate = true; it.t = 0; it.x = x; it.y = y + 0.08; it.z = z; it.m.visible = true;
    },
    update(dt, eye) {
      for (const it of items) {
        if (!it.m.visible) continue;
        it.t += dt;
        if (it.t > 1.3) { it.m.visible = false; continue; }
        const u = Math.min(1, it.t / 0.3), c = 2.2, back = 1 + (c + 1) * (u - 1) ** 3 + c * (u - 1) ** 2;
        it.m.position.set(it.x, it.y + it.t * 0.1, it.z); it.m.scale.setScalar(Math.max(0.01, back) * (1 + 0.06 * Math.sin(it.t * 18) * (1 - u)));
        it.m.lookAt(eye);
        it.mat.opacity = it.t > 0.9 ? 1 - (it.t - 0.9) / 0.4 : 1;
      }
    },
    dispose() { for (const it of items) { it.m.removeFromParent(); it.mat.dispose(); } geo.dispose(); for (const t of texs.values()) t.dispose(); },
  };
}

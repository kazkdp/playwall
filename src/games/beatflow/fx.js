// Beat Flow's instanced pools: every repeated thing in the game is one
// InstancedMesh (one draw call) with a fixed capacity and typed arrays, so
// nothing is allocated while playing.
//   immediate pools (refilled every frame): orbs (taiko orbs, rail lead orbs,
//   hand cuffs), glows (soft halos), rings (pulsing orb rings), chevrons
//   (the drums' downward cue), floor pools (coloured light under rails and
//   hands), beams (duck beams and side curtains, glowing jelly bars), floor
//   tiles and their rising light shafts (Floor Drops)
//   live pools (spawned, then simulated): sparks (stretched along their
//   flight into light streaks, then drifting down to the floor), confetti,
//   floor shockwave rings.
// Every material is window-clipped (clip.js): behind the glass it only shows
// through the wall.
// Additive pools fade by darkening the instance colour (black adds nothing).
import { GLOW } from './clip.js';
import {
  InstancedMesh, PlaneGeometry, SphereGeometry, BoxGeometry, MeshBasicMaterial, MeshStandardMaterial,
  DynamicDrawUsage, Color, DoubleSide,
} from '@iwsdk/core';
import { canvasTex, textures, RAINBOW } from '../kit.js';

function pool(parent, geo, mat, cap, order = 0) {
  const m = new InstancedMesh(geo, mat, cap);
  m.instanceMatrix.setUsage(DynamicDrawUsage);
  m.setColorAt(0, new Color(1, 1, 1)); m.instanceColor.setUsage(DynamicDrawUsage);
  m.count = 0; m.frustumCulled = false; m.renderOrder = order; parent.add(m);
  return m;
}
// write a matrix (axes already scaled) straight into an instance buffer
function writeM(arr, i, ax, ay, az, bx, by, bz, cx, cy, cz, px, py, pz) {
  const o = i * 16;
  arr[o] = ax; arr[o + 1] = ay; arr[o + 2] = az; arr[o + 3] = 0;
  arr[o + 4] = bx; arr[o + 5] = by; arr[o + 6] = bz; arr[o + 7] = 0;
  arr[o + 8] = cx; arr[o + 9] = cy; arr[o + 10] = cz; arr[o + 11] = 0;
  arr[o + 12] = px; arr[o + 13] = py; arr[o + 14] = pz; arr[o + 15] = 1;
}
const C = new Color();
const HAZE = 0.6, POOL = 0.75;
function rgb(arr, i, hex, k) { C.setHex(hex); arr[i * 3] = C.r * k; arr[i * 3 + 1] = C.g * k; arr[i * 3 + 2] = C.b * k; }

export function createFx({ free, floor, clip = m => m }) {
  const tex = textures();
  const chevTex = canvasTex(128, 128, g => {
    g.strokeStyle = '#fff'; g.lineCap = 'round'; g.lineJoin = 'round';
    for (const [y, w, a] of [[40, 14, 0.5], [78, 16, 1]]) { g.globalAlpha = a; g.lineWidth = w; g.beginPath(); g.moveTo(26, y - 20); g.lineTo(64, y + 14); g.lineTo(102, y - 20); g.stroke(); }
  });
  const poolTex = canvasTex(128, 128, g => {
    const gr = g.createRadialGradient(64, 64, 4, 64, 64, 63);
    gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(0.45, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  });
  const shockTex = canvasTex(256, 256, g => {
    for (const [r, w, a] of [[118, 10, 1], [104, 5, 0.5], [90, 3, 0.25]]) { g.strokeStyle = `rgba(255,255,255,${a})`; g.lineWidth = w; g.beginPath(); g.arc(128, 128, r, 0, 7); g.stroke(); }
  });
  const beamTex = canvasTex(256, 64, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.12, 'rgba(255,255,255,.35)'); gr.addColorStop(0.5, 'rgba(255,255,255,.18)');
    gr.addColorStop(0.88, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,1)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,.9)'; g.fillRect(0, 0, 4, h); g.fillRect(w - 4, 0, 4, h);
  });
  const tileTex = canvasTex(128, 128, g => {
    g.fillStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.roundRect(10, 10, 108, 108, 18); g.fill();
    g.strokeStyle = '#fff'; g.lineWidth = 9; g.beginPath(); g.roundRect(10, 10, 108, 108, 18); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 3; g.beginPath(); g.roundRect(26, 26, 76, 76, 10); g.stroke();
  });
  const shaftTex = canvasTex(64, 128, (g, w, h) => {
    const gr = g.createLinearGradient(0, h, 0, 0); gr.addColorStop(0, 'rgba(255,255,255,.85)'); gr.addColorStop(0.3, 'rgba(255,255,255,.3)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const sx = g.createLinearGradient(0, 0, w, 0); sx.addColorStop(0, 'rgba(0,0,0,1)'); sx.addColorStop(0.5, 'rgba(0,0,0,0)'); sx.addColorStop(1, 'rgba(0,0,0,1)');
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = sx; g.fillRect(0, 0, w, h);
  });
  const addM = (map, side = DoubleSide) => clip(new MeshBasicMaterial({ map, transparent: true, ...GLOW, depthWrite: false, toneMapped: false, side }));
  // orbs: lit spheres that also glow in their own colour (emissive x instance colour)
  // glassy: a shiny surface and a bright fresnel rim in its own colour
  const orbMat = new MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.6, roughness: 0.08, metalness: 0.15 });
  orbMat.onBeforeCompile = sh => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n#ifdef USE_COLOR\ntotalEmissiveRadiance *= vColor.rgb;\n{ float fr = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 2.5); totalEmissiveRadiance += vColor.rgb * fr * 1.4 + vec3(fr * 0.25); }\n#endif');
  };
  clip(orbMat);
  const mats = {
    orb: orbMat, glow: addM(tex.glow), ring: addM(tex.ring), chev: addM(chevTex),
    pool: addM(poolTex), shock: addM(shockTex), spark: addM(tex.star),
    beam: addM(beamTex), confetti: clip(new MeshBasicMaterial({ side: DoubleSide, toneMapped: false })),
    tile: addM(tileTex), shaft: addM(shaftTex),
  };
  const plane = new PlaneGeometry(1, 1), flat = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const sphere = new SphereGeometry(1, 20, 14), box = new BoxGeometry(1, 1, 1);
  const geos = [plane, flat, sphere, box];

  // ---- immediate pools ----
  const imm = (geo, mat, cap, order) => ({ m: pool(free, geo, mat, cap, order), n: 0, cap });
  const P = {
    orbs: imm(sphere, mats.orb, 40, 5),
    glows: imm(plane, mats.glow, 64, 7),
    rings: imm(plane, mats.ring, 24, 7),
    chevs: imm(plane, mats.chev, 20, 7),
    pools: imm(flat, mats.pool, 24, 3),
    beams: imm(box, mats.beam, 6, 6),
    tiles: imm(flat, mats.tile, 12, 4),
    shafts: imm(plane, mats.shaft, 12, 7),
  };
  let eye = { x: 0, y: 0, z: 1 };
  // camera-facing basis for billboards at (x,y,z)
  const B = { rx: 1, ry: 0, rz: 0, ux: 0, uy: 1, uz: 0, fx: 0, fy: 0, fz: 1 };
  function face(x, y, z) {
    let fx = eye.x - x, fy = eye.y - y, fz = eye.z - z;
    const fl = Math.hypot(fx, fy, fz) || 1; fx /= fl; fy /= fl; fz /= fl;
    let rx = fz, rz = -fx; const rl = Math.hypot(rx, rz) || 1; rx /= rl; rz /= rl;   // right = up x forward
    B.rx = rx; B.ry = 0; B.rz = rz; B.fx = fx; B.fy = fy; B.fz = fz;
    B.ux = fy * rz; B.uy = fz * rx - fx * rz; B.uz = -fy * rx;                       // up = forward x right
  }
  const billboard = (p, x, y, z, s, hex, k) => {
    if (p.n >= p.cap) return; face(x, y, z);
    writeM(p.m.instanceMatrix.array, p.n, B.rx * s, B.ry * s, B.rz * s, B.ux * s, B.uy * s, B.uz * s, B.fx, B.fy, B.fz, x, y, z);
    rgb(p.m.instanceColor.array, p.n, hex, k); p.n++;
  };

  // ---- live pools ----
  const KN = 260, K = { p: new Float32Array(KN * 3), v: new Float32Array(KN * 3), age: new Float32Array(KN), life: new Float32Array(KN), s: new Float32Array(KN), c: new Float32Array(KN * 3), n: 0 };
  const sparks = pool(free, plane, mats.spark, KN, 8);
  const CN = 320, Q = { p: new Float32Array(CN * 3), v: new Float32Array(CN * 3), a: new Float32Array(CN * 3), w: new Float32Array(CN * 3), age: new Float32Array(CN), life: new Float32Array(CN), c: new Float32Array(CN * 3), n: 0 };
  const confetti = pool(free, plane, mats.confetti, CN, 4);
  const RN = 24, R = { p: new Float32Array(RN * 2), age: new Float32Array(RN), life: new Float32Array(RN), r0: new Float32Array(RN), r1: new Float32Array(RN), c: new Float32Array(RN * 3), n: 0 };
  const shocks = pool(free, flat, mats.shock, RN, 3);
  let ki = 0, ci = 0, ri = 0;

  return {
    setEye(e) { eye = e; },
    begin() { for (const k in P) P[k].n = 0; },
    // a lit glowing sphere
    orb(x, y, z, r, hex, k = 1) {
      const p = P.orbs; if (p.n >= p.cap) return;
      writeM(p.m.instanceMatrix.array, p.n, r, 0, 0, 0, r, 0, 0, 0, r, x, y, z);
      rgb(p.m.instanceColor.array, p.n, hex, k); p.n++;
    },
    // round 3 art pass: crisp cores, less haze (HAZE scales every soft glow and floor pool)
    glow(x, y, z, s, hex, k = 0.6) { billboard(P.glows, x, y, z, s * 0.8, hex, k * HAZE); },
    ring(x, y, z, s, hex, k = 0.8) { billboard(P.rings, x, y, z, s, hex, k); },
    chevron(x, y, z, s, hex, k = 0.8) { billboard(P.chevs, x, y, z, s, hex, k); },
    floorPool(x, z, s, hex, k = 0.5) {
      const p = P.pools; if (p.n >= p.cap) return;
      writeM(p.m.instanceMatrix.array, p.n, s, 0, 0, 0, 1, 0, 0, 0, s, x, floor() + 0.004, z);
      rgb(p.m.instanceColor.array, p.n, hex, k * POOL); p.n++;
    },
    // a glowing bar: centre, size, colour, jelly wobble (0..1) and its phase
    beam(x, y, z, sx, sy, sz, hex, k, wob = 0, ph = 0) {
      const p = P.beams; if (p.n >= p.cap) return;
      const a = wob * Math.sin(ph), b = wob * Math.cos(ph * 1.3);
      writeM(p.m.instanceMatrix.array, p.n, sx * (1 + 0.06 * a), 0.03 * b * sy, 0, 0, sy * (1 - 0.35 * a), 0, 0, 0, sz * (1 + 0.3 * a), x, y + 0.02 * b, z);
      rgb(p.m.instanceColor.array, p.n, hex, k); p.n++;
    },
    // a glowing floor tile (w across, d deep) on the floor at (x, z)
    tile(x, z, w, d, hex, k = 1) {
      const p = P.tiles; if (p.n >= p.cap) return;
      writeM(p.m.instanceMatrix.array, p.n, w, 0, 0, 0, 1, 0, 0, 0, d, x, floor() + 0.008, z);
      rgb(p.m.instanceColor.array, p.n, hex, k); p.n++;
    },
    // a soft shaft of light rising h metres from the floor at (x, z), turned to face the eye
    shaft(x, z, w, h, hex, k = 0.6) {
      const p = P.shafts; if (p.n >= p.cap) return;
      let fx = eye.x - x, fz = eye.z - z; const l = Math.hypot(fx, fz) || 1; fx /= l; fz /= l;
      writeM(p.m.instanceMatrix.array, p.n, fz * w, 0, -fx * w, 0, h, 0, fx, 0, fz, x, floor() + h / 2, z);
      rgb(p.m.instanceColor.array, p.n, hex, k); p.n++;
    },
    // sparks: n at (x,y,z) with spread speed sp, size s, life, drifting down to the floor
    // dir (optional, unit vector) + bias 0..1: a shatter thrown the way the hand went
    sparks(x, y, z, hex, n, sp = 0.5, s = 0.02, life = 1, up = 0.2, dir = null, bias = 0) {
      C.setHex(hex);
      for (let j = 0; j < n; j++) {
        const i = ki; ki = (ki + 1) % KN; if (K.n < KN) K.n++;
        K.p[i * 3] = x; K.p[i * 3 + 1] = y; K.p[i * 3 + 2] = z;
        const a = Math.random() * 6.283, e = Math.random() * 2 - 1, r = Math.sqrt(1 - e * e), v = sp * (0.4 + Math.random() * 0.6);
        K.v[i * 3] = Math.cos(a) * r * v; K.v[i * 3 + 1] = e * v + up; K.v[i * 3 + 2] = Math.sin(a) * r * v;
        if (dir) { const b = bias * (0.6 + Math.random() * 0.8) * sp * 1.6; K.v[i * 3] = K.v[i * 3] * (1 - bias * 0.5) + dir.x * b; K.v[i * 3 + 1] = K.v[i * 3 + 1] * (1 - bias * 0.5) + dir.y * b; K.v[i * 3 + 2] = K.v[i * 3 + 2] * (1 - bias * 0.5) + dir.z * b; }
        K.age[i] = 0; K.life[i] = life * (0.6 + Math.random() * 0.6); K.s[i] = s * (0.6 + Math.random() * 0.8);
        K.c[i * 3] = C.r; K.c[i * 3 + 1] = C.g; K.c[i * 3 + 2] = C.b;
      }
    },
    confetti(x, y, z, n, sp = 1.6, spread = 0) {
      for (let j = 0; j < n; j++) {
        const i = ci; ci = (ci + 1) % CN; if (Q.n < CN) Q.n++;
        Q.p[i * 3] = x + (Math.random() - 0.5) * spread; Q.p[i * 3 + 1] = y + Math.random() * spread * 0.3; Q.p[i * 3 + 2] = z + (Math.random() - 0.5) * spread;
        const a = Math.random() * 6.283, v = sp * (0.3 + Math.random() * 0.7);
        Q.v[i * 3] = Math.cos(a) * v; Q.v[i * 3 + 1] = (spread ? -0.1 : 0.6 + Math.random()) * sp; Q.v[i * 3 + 2] = Math.sin(a) * v;
        Q.a[i * 3] = Math.random() * 6; Q.a[i * 3 + 1] = Math.random() * 6; Q.a[i * 3 + 2] = Math.random() * 6;
        Q.w[i * 3] = (Math.random() - 0.5) * 12; Q.w[i * 3 + 1] = (Math.random() - 0.5) * 12; Q.w[i * 3 + 2] = (Math.random() - 0.5) * 12;
        Q.age[i] = 0; Q.life[i] = 3 + Math.random() * 2;
        C.setHex(RAINBOW[Math.floor(Math.random() * RAINBOW.length)]); if (Math.random() < 0.2) C.setHex(0xffd34d);
        Q.c[i * 3] = C.r; Q.c[i * 3 + 1] = C.g; Q.c[i * 3 + 2] = C.b;
      }
    },
    // an expanding neon ring on the real floor
    shock(x, z, hex, r1 = 1.2, life = 0.9, delay = 0) {
      const i = ri; ri = (ri + 1) % RN; if (R.n < RN) R.n++;
      R.p[i * 2] = x; R.p[i * 2 + 1] = z; R.age[i] = -delay; R.life[i] = life; R.r0[i] = 0.08; R.r1[i] = r1;
      C.setHex(hex); R.c[i * 3] = C.r; R.c[i * 3 + 1] = C.g; R.c[i * 3 + 2] = C.b;
    },
    update(dt) {
      const fy = floor();
      // sparks
      const km = sparks.instanceMatrix.array, kc = sparks.instanceColor.array;
      let n = 0;
      for (let i = 0; i < K.n; i++) {
        if (K.age[i] >= K.life[i]) continue;
        K.age[i] += dt;
        const o = i * 3;
        K.v[o + 1] -= 0.55 * dt; K.v[o] *= 1 - dt * 1.5; K.v[o + 2] *= 1 - dt * 1.5; K.v[o + 1] *= 1 - dt * 0.8;
        K.p[o] += K.v[o] * dt; K.p[o + 1] += K.v[o + 1] * dt; K.p[o + 2] += K.v[o + 2] * dt;
        if (K.p[o + 1] < fy + 0.005) { K.p[o + 1] = fy + 0.005; K.v[o + 1] = 0; }
        const u = K.age[i] / K.life[i], f = u < 0.1 ? u / 0.1 : 1 - (u - 0.1) / 0.9, s = K.s[i] * (0.5 + f * 0.5);
        face(K.p[o], K.p[o + 1], K.p[o + 2]);
        // fast sparks stretch into streaks along their flight (across the view)
        const vx = K.v[o], vy = K.v[o + 1], vz = K.v[o + 2], vd = vx * B.fx + vy * B.fy + vz * B.fz;
        let ax = vx - B.fx * vd, ay = vy - B.fy * vd, az = vz - B.fz * vd; const al = Math.hypot(ax, ay, az);
        if (al > 0.25) {
          ax /= al; ay /= al; az /= al;
          const len = s * Math.min(8, 1 + al * 2.2), bx = B.fy * az - B.fz * ay, by = B.fz * ax - B.fx * az, bz = B.fx * ay - B.fy * ax;
          writeM(km, n, bx * s * 0.6, by * s * 0.6, bz * s * 0.6, ax * len, ay * len, az * len, B.fx, B.fy, B.fz, K.p[o], K.p[o + 1], K.p[o + 2]);
        } else writeM(km, n, B.rx * s, B.ry * s, B.rz * s, B.ux * s, B.uy * s, B.uz * s, B.fx, B.fy, B.fz, K.p[o], K.p[o + 1], K.p[o + 2]);
        kc[n * 3] = K.c[o] * f; kc[n * 3 + 1] = K.c[o + 1] * f; kc[n * 3 + 2] = K.c[o + 2] * f; n++;
      }
      sparks.count = n; sparks.instanceMatrix.needsUpdate = true; sparks.instanceColor.needsUpdate = true;
      // confetti: tumbling paper, flutters down, rests on the floor, then shrinks away
      const qm = confetti.instanceMatrix.array, qc = confetti.instanceColor.array;
      n = 0;
      for (let i = 0; i < Q.n; i++) {
        if (Q.age[i] >= Q.life[i]) continue;
        Q.age[i] += dt;
        const o = i * 3;
        const onFloor = Q.p[o + 1] <= fy + 0.004;
        if (!onFloor) {
          Q.v[o + 1] -= 2.2 * dt; Q.v[o] *= 1 - dt * 1.6; Q.v[o + 2] *= 1 - dt * 1.6;
          if (Q.v[o + 1] < -0.45) Q.v[o + 1] = -0.45;
          Q.p[o] += (Q.v[o] + Math.sin(Q.age[i] * 5 + i) * 0.12) * dt; Q.p[o + 1] += Q.v[o + 1] * dt; Q.p[o + 2] += Q.v[o + 2] * dt;
          Q.a[o] += Q.w[o] * dt; Q.a[o + 1] += Q.w[o + 1] * dt; Q.a[o + 2] += Q.w[o + 2] * dt;
          if (Q.p[o + 1] < fy + 0.004) { Q.p[o + 1] = fy + 0.004; Q.a[o] = -Math.PI / 2; Q.a[o + 2] = 0; }
        }
        const u = Q.age[i] / Q.life[i], s = 0.022 * (u > 0.8 ? (1 - u) / 0.2 : 1);
        const ax = Q.a[o], ay = Q.a[o + 1], az = Q.a[o + 2];
        const ca = Math.cos(ax), sa = Math.sin(ax), cb = Math.cos(ay), sb = Math.sin(ay), cc = Math.cos(az), sc = Math.sin(az);
        // rotation from Euler XYZ, columns scaled (a 2:1 paper strip)
        writeM(qm, n,
          cb * cc * s * 1.6, (sa * sb * cc + ca * sc) * s * 1.6, (-ca * sb * cc + sa * sc) * s * 1.6,
          -cb * sc * s, (-sa * sb * sc + ca * cc) * s, (ca * sb * sc + sa * cc) * s,
          sb, -sa * cb, ca * cb,
          Q.p[o], Q.p[o + 1], Q.p[o + 2]);
        qc[n * 3] = Q.c[o]; qc[n * 3 + 1] = Q.c[o + 1]; qc[n * 3 + 2] = Q.c[o + 2]; n++;
      }
      confetti.count = n; confetti.instanceMatrix.needsUpdate = true; confetti.instanceColor.needsUpdate = true;
      // floor shockwaves
      const rm = shocks.instanceMatrix.array, rc = shocks.instanceColor.array;
      n = 0;
      for (let i = 0; i < R.n; i++) {
        if (R.age[i] >= R.life[i]) continue;
        R.age[i] += dt; if (R.age[i] < 0) continue;
        const u = Math.min(1, R.age[i] / R.life[i]), e = 1 - (1 - u) * (1 - u), s = (R.r0[i] + (R.r1[i] - R.r0[i]) * e) * 2, f = (1 - u) * 1.1;
        writeM(rm, n, s, 0, 0, 0, 1, 0, 0, 0, s, R.p[i * 2], fy + 0.006, R.p[i * 2 + 1]);
        rc[n * 3] = R.c[i * 3] * f; rc[n * 3 + 1] = R.c[i * 3 + 1] * f; rc[n * 3 + 2] = R.c[i * 3 + 2] * f; n++;
      }
      shocks.count = n; shocks.instanceMatrix.needsUpdate = true; shocks.instanceColor.needsUpdate = true;
    },
    end() {
      for (const k in P) { const p = P[k]; p.m.count = p.n; p.m.instanceMatrix.needsUpdate = true; p.m.instanceColor.needsUpdate = true; }
    },
    counts() { return { sparks: sparks.count, confetti: confetti.count, shocks: shocks.count, orbs: P.orbs.n, beams: P.beams.n, pools: P.pools.n }; },
    dispose() {
      for (const k in P) P[k].m.removeFromParent();
      sparks.removeFromParent(); confetti.removeFromParent(); shocks.removeFromParent();
      for (const k in P) P[k].m.dispose();
      sparks.dispose(); confetti.dispose(); shocks.dispose();
      for (const g of geos) g.dispose();
      for (const k in mats) mats[k].dispose();
      chevTex.dispose(); poolTex.dispose(); shockTex.dispose(); beamTex.dispose(); tileTex.dispose(); shaftTex.dispose();
    },
  };
}

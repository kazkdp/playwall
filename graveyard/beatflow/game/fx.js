// Beat Flow's instanced pools: every repeated visual element is one InstancedMesh
// (1 draw call) with fixed capacity and typed arrays — zero per-frame allocations.
//   immediate pools (refilled every frame):
//     orbs (glossy Fresnel spheres), pearls (faceted crystal Beat-Pearls along rails),
//     glows (soft halos), rings (billboard or 3D rail-aligned rings), tethers (magnetic
//     aim-lock filaments & two-hand Harmony beams), chevrons, floor pools,
//     floor tiles, light shafts.
//   live simulated pools:
//     sparks (velocity-stretched light streaks), shards (faceted 3D crystal shards that
//     blast outward and bounce twice on real room floorY), bursts (3D expanding shock
//     rings at your palm/impact normal), confetti, floor shockwaves.
// Every material is window-clipped (clip.js) and additive glows use GLOW blending
// so framebuffer alpha never occludes Quest passthrough.
import { GLOW } from './clip.js';
import {
  InstancedMesh, PlaneGeometry, SphereGeometry, OctahedronGeometry,
  MeshBasicMaterial, MeshPhysicalMaterial, DynamicDrawUsage, Color, DoubleSide,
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
const HAZE = 0.38, POOL = 0.68;
function rgb(arr, i, hex, k) { C.setHex(hex); arr[i * 3] = C.r * k; arr[i * 3 + 1] = C.g * k; arr[i * 3 + 2] = C.b * k; }

// Build an orthonormal tangent pair (tx,ty,tz) & (bx,by,bz) perpendicular to unit normal (nx,ny,nz)
const OB = { tx: 1, ty: 0, tz: 0, bx: 0, by: 1, bz: 0, nx: 0, ny: 0, nz: 1 };
function orthoBasis(nx, ny, nz) {
  const nl = Math.hypot(nx, ny, nz) || 1;
  nx /= nl; ny /= nl; nz /= nl;
  // Pick helper axis least parallel to N
  const ax = Math.abs(ny) < 0.9 ? 0 : 1, ay = Math.abs(ny) < 0.9 ? 1 : 0, az = 0;
  let tx = ay * nz - az * ny, ty = az * nx - ax * nz, tz = ax * ny - ay * nx;
  const tl = Math.hypot(tx, ty, tz) || 1;
  tx /= tl; ty /= tl; tz /= tl;
  OB.tx = tx; OB.ty = ty; OB.tz = tz;
  OB.bx = ny * tz - nz * ty; OB.by = nz * tx - nx * tz; OB.bz = nx * ty - ny * tx;
  OB.nx = nx; OB.ny = ny; OB.nz = nz;
}

export function createFx({ free, floor, clip = m => m }) {
  const tex = textures();
  const chevTex = canvasTex(128, 128, g => {
    g.fillStyle = '#fff';
    for (const [y, a] of [[44, 0.48], [84, 1.0]]) {
      g.globalAlpha = a;
      g.beginPath();
      g.moveTo(64, y + 20);
      g.lineTo(104, y - 16);
      g.lineTo(94, y - 24);
      g.lineTo(64, y + 3);
      g.lineTo(34, y - 24);
      g.lineTo(24, y - 16);
      g.closePath();
      g.fill();
    }
    g.globalAlpha = 1;
  });
  const poolTex = canvasTex(128, 128, g => {
    const gr = g.createRadialGradient(64, 64, 4, 64, 64, 63);
    gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(0.45, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  });
  const shockTex = canvasTex(256, 256, g => {
    for (const [r, w, a] of [[118, 10, 1], [104, 5, 0.55], [90, 3, 0.25]]) { g.strokeStyle = `rgba(255,255,255,${a})`; g.lineWidth = w; g.beginPath(); g.arc(128, 128, r, 0, 7); g.stroke(); }
  });
  const tetherTex = canvasTex(256, 64, (g, w, h) => {
    // Glowing core filament across Y, smoothly feathered at ends along X
    const gy = g.createLinearGradient(0, 0, 0, h);
    gy.addColorStop(0, 'rgba(255,255,255,0)');
    gy.addColorStop(0.26, 'rgba(255,255,255,0.32)');
    gy.addColorStop(0.5, 'rgba(255,255,255,1)');
    gy.addColorStop(0.74, 'rgba(255,255,255,0.32)');
    gy.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gy;
    g.fillRect(0, 0, w, h);
    // Subtle braided energy pulse nodes along the beam
    g.fillStyle = 'rgba(255,255,255,0.45)';
    for (let i = 1; i <= 5; i++) {
      const cx = (i / 6) * w;
      const rg = g.createRadialGradient(cx, h * 0.5, 1, cx, h * 0.5, 22);
      rg.addColorStop(0, 'rgba(255,255,255,0.85)');
      rg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = rg;
      g.fillRect(cx - 24, 0, 48, h);
    }
    // Soft alpha taper at both tips so the beam joins cleanly into palms & pearls
    const gx = g.createLinearGradient(0, 0, w, 0);
    gx.addColorStop(0, 'rgba(0,0,0,0.85)');
    gx.addColorStop(0.1, 'rgba(0,0,0,0)');
    gx.addColorStop(0.9, 'rgba(0,0,0,0)');
    gx.addColorStop(1, 'rgba(0,0,0,0.85)');
    g.globalCompositeOperation = 'destination-out';
    g.fillStyle = gx;
    g.fillRect(0, 0, w, h);
  });
  const tileTex = canvasTex(128, 128, g => {
    g.fillStyle = 'rgba(255,255,255,.36)'; g.beginPath(); g.roundRect(8, 8, 112, 112, 18); g.fill();
    g.strokeStyle = '#fff'; g.lineWidth = 11; g.beginPath(); g.roundRect(8, 8, 112, 112, 18); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 4; g.beginPath(); g.roundRect(24, 24, 80, 80, 10); g.stroke();
  });
  // High-contrast dark-backed directional step arrow tile (points RIGHT; mirror X for LEFT!)
  // Dark midnight core makes Cyan/Magenta neon borders & arrows pop brightly on real sunlit floors.
  const arrowTex = canvasTex(256, 256, g => {
    g.fillStyle = 'rgba(10, 6, 26, 0.88)';
    g.beginPath(); g.roundRect(12, 12, 232, 232, 34); g.fill();
    // Bright outer neon border + inner rim
    g.strokeStyle = '#ffffff'; g.lineWidth = 16;
    g.beginPath(); g.roundRect(14, 14, 228, 228, 32); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 5;
    g.beginPath(); g.roundRect(32, 32, 192, 192, 20); g.stroke();
    // Giant bold directional arrow pointing RIGHT (+X)
    g.fillStyle = '#ffffff';
    g.shadowColor = '#ffffff'; g.shadowBlur = 16;
    g.beginPath();
    g.moveTo(58, 96);
    g.lineTo(132, 96);
    g.lineTo(132, 58);
    g.lineTo(206, 128);
    g.lineTo(132, 198);
    g.lineTo(132, 160);
    g.lineTo(58, 160);
    g.closePath();
    g.fill();
    g.shadowBlur = 0;
  });
  // Full-width Knee-High Neon Jump Hurdle: dark energy core + hazard stripes + blazing laser rails + ▲▲▲
  const hurdleTex = canvasTex(512, 128, (g, w, h) => {
    g.fillStyle = 'rgba(14, 8, 28, 0.84)';
    g.beginPath(); g.roundRect(8, 12, w - 16, h - 24, 18); g.fill();
    // Crisp diagonal laser energy chevrons inside the barrier
    g.save();
    g.beginPath(); g.roundRect(12, 16, w - 24, h - 32, 14); g.clip();
    g.fillStyle = 'rgba(255, 255, 255, 0.24)';
    for (let x = -64; x < w + 64; x += 48) {
      g.beginPath();
      g.moveTo(x, h); g.lineTo(x + 22, h); g.lineTo(x + 48, 0); g.lineTo(x + 26, 0);
      g.closePath(); g.fill();
    }
    g.restore();
    // Blazing top & bottom laser rails + glowing side pylon caps
    g.fillStyle = '#ffffff';
    g.shadowColor = '#ffffff'; g.shadowBlur = 14;
    g.fillRect(10, 12, w - 20, 12);
    g.fillRect(10, h - 24, w - 20, 12);
    g.beginPath(); g.roundRect(8, 6, 24, h - 12, 10); g.fill();
    g.beginPath(); g.roundRect(w - 32, 6, 24, h - 12, 10); g.fill();
    // Three crisp upward JUMP ▲ triangles right across the bar
    for (const cx of [w * 0.28, w * 0.5, w * 0.72]) {
      g.beginPath();
      g.moveTo(cx, 32); g.lineTo(cx + 26, 92); g.lineTo(cx - 26, 92);
      g.closePath(); g.fill();
    }
    g.shadowBlur = 0;
  });
  const shaftTex = canvasTex(64, 128, (g, w, h) => {
    const gr = g.createLinearGradient(0, h, 0, 0); gr.addColorStop(0, 'rgba(255,255,255,.85)'); gr.addColorStop(0.3, 'rgba(255,255,255,.3)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const sx = g.createLinearGradient(0, 0, w, 0); sx.addColorStop(0, 'rgba(0,0,0,1)'); sx.addColorStop(0.5, 'rgba(0,0,0,0)'); sx.addColorStop(1, 'rgba(0,0,0,1)');
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = sx; g.fillRect(0, 0, w, h);
  });
  const addM = (map, side = DoubleSide) => clip(new MeshBasicMaterial({ map, transparent: true, ...GLOW, depthWrite: false, toneMapped: false, side }));
  const solidM = (map, side = DoubleSide) => clip(new MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false, side }));

  // Jeweler-grade optical spheres (rail ride core, comets) with clearcoat + live IWSDK IBL reflections
  const orbMat = new MeshPhysicalMaterial({
    color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.42,
    roughness: 0.06, metalness: 0.22, clearcoat: 1.0, clearcoatRoughness: 0.04,
    iridescence: 0.65, iridescenceIOR: 1.42, envMapIntensity: 1.85,
  });
  orbMat.onBeforeCompile = sh => {
    sh.fragmentShader = sh.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n#ifdef USE_COLOR\ntotalEmissiveRadiance *= vColor.rgb;\n{ float fr = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 2.6); totalEmissiveRadiance += vColor.rgb * fr * 1.25 + vec3(fr * 0.32); }\n#endif',
    );
  };
  clip(orbMat);

  // Faceted cut-gemstone material for Beat-Pearls & bouncing 3D impact shards (clearcoat + prismatic iridescence)
  const crystalMat = new MeshPhysicalMaterial({
    color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.48,
    roughness: 0.05, metalness: 0.28, flatShading: true,
    clearcoat: 1.0, clearcoatRoughness: 0.03,
    iridescence: 0.85, iridescenceIOR: 1.46, iridescenceThicknessRange: [140, 440],
    envMapIntensity: 1.95,
  });
  crystalMat.onBeforeCompile = sh => {
    sh.fragmentShader = sh.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n#ifdef USE_COLOR\ntotalEmissiveRadiance *= vColor.rgb;\n{ float fr = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 2.2); totalEmissiveRadiance += vColor.rgb * fr * 1.35 + vec3(fr * 0.45); }\n#endif',
    );
  };
  clip(crystalMat);

  const confettiMat = clip(new MeshPhysicalMaterial({
    color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.28,
    metalness: 0.72, roughness: 0.16, clearcoat: 1.0, clearcoatRoughness: 0.08,
    iridescence: 0.55, envMapIntensity: 1.8, side: DoubleSide,
  }));
  confettiMat.onBeforeCompile = sh => {
    sh.fragmentShader = sh.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n#ifdef USE_COLOR\ntotalEmissiveRadiance *= vColor.rgb;\n#endif',
    );
  };

  const mats = {
    orb: orbMat, crystal: crystalMat, glow: addM(tex.glow), ring: addM(tex.ring), chev: addM(chevTex),
    pool: addM(poolTex), shock: addM(shockTex), spark: addM(tex.star), tether: addM(tetherTex),
    confetti: confettiMat,
    tile: addM(tileTex), arrow: solidM(arrowTex), hurdle: solidM(hurdleTex), shaft: addM(shaftTex),
  };
  const plane = new PlaneGeometry(1, 1), flat = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const sphere = new SphereGeometry(1, 20, 14), octa = new OctahedronGeometry(1, 0);
  const geos = [plane, flat, sphere, octa];

  // ---- immediate pools ----
  const imm = (geo, mat, cap, order) => ({ m: pool(free, geo, mat, cap, order), n: 0, cap });
  const P = {
    orbs: imm(sphere, mats.orb, 44, 5),
    pearls: imm(octa, mats.crystal, 64, 6),
    glows: imm(plane, mats.glow, 80, 7),
    rings: imm(plane, mats.ring, 56, 7),
    tethers: imm(plane, mats.tether, 16, 7),
    chevs: imm(plane, mats.chev, 32, 7),
    pools: imm(flat, mats.pool, 32, 3),
    tiles: imm(flat, mats.tile, 24, 4),
    arrows: imm(flat, mats.arrow, 20, 5),
    hurdles: imm(plane, mats.hurdle, 10, 6),
    shafts: imm(plane, mats.shaft, 16, 7),
  };
  let eye = { x: 0, y: 0, z: 1 };
  // camera-facing basis for billboards at (x,y,z)
  const B = { rx: 1, ry: 0, rz: 0, ux: 0, uy: 1, uz: 0, fx: 0, fy: 0, fz: 1 };
  function face(x, y, z) {
    let fx = eye.x - x, fy = eye.y - y, fz = eye.z - z;
    const fl = Math.hypot(fx, fy, fz) || 1; fx /= fl; fy /= fl; fz /= fl;
    let rx = fz, rz = -fx; const rl = Math.hypot(rx, rz) || 1; rx /= rl; rz /= rl;
    B.rx = rx; B.ry = 0; B.rz = rz; B.fx = fx; B.fy = fy; B.fz = fz;
    B.ux = fy * rz; B.uy = fz * rx - fx * rz; B.uz = -fy * rx;
  }
  const billboard = (p, x, y, z, s, hex, k) => {
    if (p.n >= p.cap) return; face(x, y, z);
    writeM(p.m.instanceMatrix.array, p.n, B.rx * s, B.ry * s, B.rz * s, B.ux * s, B.uy * s, B.uz * s, B.fx, B.fy, B.fz, x, y, z);
    rgb(p.m.instanceColor.array, p.n, hex, k); p.n++;
  };

  // ---- live pools ----
  const KN = 280, K = { p: new Float32Array(KN * 3), v: new Float32Array(KN * 3), age: new Float32Array(KN), life: new Float32Array(KN), s: new Float32Array(KN), c: new Float32Array(KN * 3), n: 0 };
  const sparks = pool(free, plane, mats.spark, KN, 8);

  // Faceted 3D crystal shards that tumble & bounce twice on the real room floor!
  const SN = 160;
  const S = {
    p: new Float32Array(SN * 3), v: new Float32Array(SN * 3),
    a: new Float32Array(SN * 3), w: new Float32Array(SN * 3),
    age: new Float32Array(SN), life: new Float32Array(SN), s: new Float32Array(SN),
    bounces: new Uint8Array(SN), c: new Float32Array(SN * 3), n: 0,
  };
  const shardsMesh = pool(free, octa, mats.crystal, SN, 6);

  // Expanding 3D oriented burst rings (palm pop rings, rail catch bursts, drum shock rings)
  const BN = 36;
  const BR = {
    p: new Float32Array(BN * 3), nrm: new Float32Array(BN * 3),
    age: new Float32Array(BN), life: new Float32Array(BN),
    r0: new Float32Array(BN), r1: new Float32Array(BN),
    c: new Float32Array(BN * 3), n: 0,
  };
  const bursts = pool(free, plane, mats.shock, BN, 7);

  const CN = 320, Q = { p: new Float32Array(CN * 3), v: new Float32Array(CN * 3), a: new Float32Array(CN * 3), w: new Float32Array(CN * 3), age: new Float32Array(CN), life: new Float32Array(CN), c: new Float32Array(CN * 3), n: 0 };
  const confetti = pool(free, plane, mats.confetti, CN, 4);
  const RN = 24, R = { p: new Float32Array(RN * 2), age: new Float32Array(RN), life: new Float32Array(RN), r0: new Float32Array(RN), r1: new Float32Array(RN), c: new Float32Array(RN * 3), n: 0 };
  const shocks = pool(free, flat, mats.shock, RN, 3);
  let ki = 0, si = 0, bi = 0, ci = 0, ri = 0;

  return {
    setEye(e) { eye = e; },
    begin() { for (const k in P) P[k].n = 0; },
    // a lit glowing sphere
    orb(x, y, z, r, hex, k = 1) {
      const p = P.orbs; if (p.n >= p.cap) return;
      writeM(p.m.instanceMatrix.array, p.n, r, 0, 0, 0, r, 0, 0, 0, r, x, y, z);
      rgb(p.m.instanceColor.array, p.n, hex, k); p.n++;
    },
    // a spinning faceted crystal Beat-Pearl embedded on a rail (diamond proportions)
    pearl(x, y, z, r, hex, spinY = 0, spinX = 0, k = 1) {
      const p = P.pearls; if (p.n >= p.cap) return;
      const cy = Math.cos(spinY), sy = Math.sin(spinY);
      const cx = Math.cos(spinX), sx = Math.sin(spinX);
      const ry = r * 1.28;
      writeM(
        p.m.instanceMatrix.array, p.n,
        cy * r, 0, -sy * r,
        sy * sx * ry, cx * ry, cy * sx * ry,
        sy * cx * r, -sx * r, cy * cx * r,
        x, y, z,
      );
      rgb(p.m.instanceColor.array, p.n, hex, k); p.n++;
    },
    // soft additive halo (HAZE keeps glows crisp, never muddy)
    glow(x, y, z, s, hex, k = 0.6) { billboard(P.glows, x, y, z, s * 0.8, hex, k * HAZE); },
    ring(x, y, z, s, hex, k = 0.8) { billboard(P.rings, x, y, z, s, hex, k); },
    // 3D ring oriented perpendicular to normal/tangent (nx, ny, nz) — e.g. collar around a rail!
    ringAt(x, y, z, nx, ny, nz, s, hex, k = 0.9) {
      const p = P.rings; if (p.n >= p.cap) return;
      orthoBasis(nx, ny, nz);
      writeM(
        p.m.instanceMatrix.array, p.n,
        OB.tx * s, OB.ty * s, OB.tz * s,
        OB.bx * s, OB.by * s, OB.bz * s,
        OB.nx, OB.ny, OB.nz,
        x, y, z,
      );
      rgb(p.m.instanceColor.array, p.n, hex, k); p.n++;
    },
    // luminous camera-facing energy filament connecting point A to point B (aim-lock tether / harmony beam)
    tether(ax, ay, az, bx, by, bz, w, hex, k = 1) {
      const p = P.tethers; if (p.n >= p.cap) return;
      const ux = bx - ax, uy = by - ay, uz = bz - az;
      const len = Math.hypot(ux, uy, uz);
      if (len < 1e-4) return;
      const mx = (ax + bx) * 0.5, my = (ay + by) * 0.5, mz = (az + bz) * 0.5;
      const vx = eye.x - mx, vy = eye.y - my, vz = eye.z - mz;
      // Side perpendicular to beam axis & view direction
      let sx = uy * vz - uz * vy, sy = uz * vx - ux * vz, sz = ux * vy - uy * vx;
      const sl = Math.hypot(sx, sy, sz);
      if (sl < 1e-5) { sx = 0; sy = 1; sz = 0; } else { sx /= sl; sy /= sl; sz /= sl; }
      const fx = (uy * sz - uz * sy) / len, fy = (uz * sx - ux * sz) / len, fz = (ux * sy - uy * sx) / len;
      writeM(
        p.m.instanceMatrix.array, p.n,
        ux, uy, uz,
        sx * w, sy * w, sz * w,
        fx, fy, fz,
        mx, my, mz,
      );
      rgb(p.m.instanceColor.array, p.n, hex, k); p.n++;
    },
    chevron(x, y, z, s, hex, k = 0.8) { billboard(P.chevs, x, y, z, s, hex, k); },
    // upward-pointing chevron (▲) for Jump Hurdles!
    chevronUp(x, y, z, s, hex, k = 0.9) {
      const p = P.chevs; if (p.n >= p.cap) return; face(x, y, z);
      writeM(p.m.instanceMatrix.array, p.n, B.rx * s, B.ry * s, B.rz * s, -B.ux * s, -B.uy * s, -B.uz * s, B.fx, B.fy, B.fz, x, y, z);
      rgb(p.m.instanceColor.array, p.n, hex, k); p.n++;
    },
    floorPool(x, z, s, hex, k = 0.5) {
      const p = P.pools; if (p.n >= p.cap) return;
      writeM(p.m.instanceMatrix.array, p.n, s, 0, 0, 0, 1, 0, 0, 0, s, x, floor() + 0.004, z);
      rgb(p.m.instanceColor.array, p.n, hex, k * POOL); p.n++;
    },
    // a glowing floor tile (w across, d deep) on the floor at (x, z)
    tile(x, z, w, d, hex, k = 1, yOff = 0.008) {
      const p = P.tiles; if (p.n >= p.cap) return;
      writeM(p.m.instanceMatrix.array, p.n, w, 0, 0, 0, 1, 0, 0, 0, d, x, floor() + yOff, z);
      rgb(p.m.instanceColor.array, p.n, hex, k); p.n++;
    },
    // passthrough-bright dark-backed directional step arrow tile (dir -1 left <-, +1 right ->)
    arrowTile(x, z, w, d, dir, hex, k = 1, yOff = 0.014) {
      const p = P.arrows; if (p.n >= p.cap) return;
      const sx = dir < 0 ? -w : w;
      writeM(p.m.instanceMatrix.array, p.n, sx, 0, 0, 0, 1, 0, 0, 0, d, x, floor() + yOff, z);
      rgb(p.m.instanceColor.array, p.n, hex, k); p.n++;
    },
    // full-width knee-high neon Jump Hurdle barrier hovering at height `centerY` above floor
    hurdle(x, z, w, h, centerY, hex, k = 1, tilt = 0) {
      const p = P.hurdles; if (p.n >= p.cap) return;
      const c = Math.cos(tilt), s = Math.sin(tilt);
      writeM(p.m.instanceMatrix.array, p.n, c * w, s * w, 0, -s * h, c * h, 0, 0, 0, 1, x, floor() + centerY, z);
      rgb(p.m.instanceColor.array, p.n, hex, k); p.n++;
    },
    // a soft shaft of light rising h metres from the floor at (x, z), turned to face the eye
    shaft(x, z, w, h, hex, k = 0.6) {
      const p = P.shafts; if (p.n >= p.cap) return;
      let fx = eye.x - x, fz = eye.z - z; const l = Math.hypot(fx, fz) || 1; fx /= l; fz /= l;
      writeM(p.m.instanceMatrix.array, p.n, fz * w, 0, -fx * w, 0, h, 0, fx, 0, fz, x, floor() + h / 2, z);
      rgb(p.m.instanceColor.array, p.n, hex, k); p.n++;
    },
    // directional faceted 3D shards that blast outward, tumble, and bounce twice on real room floorY!
    shards(x, y, z, hex, n, sp = 1.4, s = 0.022, life = 1.1, dir = null, bias = 0.55) {
      C.setHex(hex);
      for (let j = 0; j < n; j++) {
        const i = si; si = (si + 1) % SN; if (S.n < SN) S.n++;
        const o = i * 3;
        S.p[o] = x + (Math.random() - 0.5) * 0.02;
        S.p[o + 1] = y + (Math.random() - 0.5) * 0.02;
        S.p[o + 2] = z + (Math.random() - 0.5) * 0.02;
        const a = Math.random() * 6.283, e = Math.random() * 2 - 1, r = Math.sqrt(1 - e * e);
        const v = sp * (0.45 + Math.random() * 0.75);
        S.v[o] = Math.cos(a) * r * v;
        S.v[o + 1] = e * v * 0.8 + 0.45;
        S.v[o + 2] = Math.sin(a) * r * v;
        if (dir) {
          const b = bias * (0.65 + Math.random() * 0.75) * sp * 1.25;
          S.v[o] = S.v[o] * (1 - bias * 0.45) + dir.x * b;
          S.v[o + 1] = S.v[o + 1] * (1 - bias * 0.45) + dir.y * b;
          S.v[o + 2] = S.v[o + 2] * (1 - bias * 0.45) + dir.z * b;
        }
        S.a[o] = Math.random() * 6.283; S.a[o + 1] = Math.random() * 6.283; S.a[o + 2] = Math.random() * 6.283;
        S.w[o] = (Math.random() - 0.5) * 18; S.w[o + 1] = (Math.random() - 0.5) * 18; S.w[o + 2] = (Math.random() - 0.5) * 18;
        S.age[i] = 0; S.life[i] = life * (0.7 + Math.random() * 0.55);
        S.s[i] = s * (0.65 + Math.random() * 0.75);
        S.bounces[i] = 0;
        // Occasional white-hot crystal sparkle mixed into the shatter
        const hot = Math.random() < 0.22 ? 0.55 : 0;
        S.c[o] = C.r + (1 - C.r) * hot; S.c[o + 1] = C.g + (1 - C.g) * hot; S.c[o + 2] = C.b + (1 - C.b) * hot;
      }
    },
    // expanding 3D oriented shock-ring at (x,y,z), perpendicular to (nx,ny,nz) — pass 0,0,0 to face camera
    burstRing(x, y, z, nx, ny, nz, r0 = 0.04, r1 = 0.24, hex = 0xffffff, life = 0.36) {
      const i = bi; bi = (bi + 1) % BN; if (BR.n < BN) BR.n++;
      const o = i * 3;
      BR.p[o] = x; BR.p[o + 1] = y; BR.p[o + 2] = z;
      BR.nrm[o] = nx; BR.nrm[o + 1] = ny; BR.nrm[o + 2] = nz;
      BR.age[i] = 0; BR.life[i] = life; BR.r0[i] = r0; BR.r1[i] = r1;
      C.setHex(hex); BR.c[o] = C.r; BR.c[o + 1] = C.g; BR.c[o + 2] = C.b;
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
      // 1. sparks
      if (K.n > 0) {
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
          const vx = K.v[o], vy = K.v[o + 1], vz = K.v[o + 2], vd = vx * B.fx + vy * B.fy + vz * B.fz;
          let ax = vx - B.fx * vd, ay = vy - B.fy * vd, az = vz - B.fz * vd; const al = Math.hypot(ax, ay, az);
          if (al > 0.25) {
            ax /= al; ay /= al; az /= al;
            const len = s * Math.min(8, 1 + al * 2.2), bx = B.fy * az - B.fz * ay, by = B.fz * ax - B.fx * az, bz = B.fx * ay - B.fy * ax;
            writeM(km, n, bx * s * 0.6, by * s * 0.6, bz * s * 0.6, ax * len, ay * len, az * len, B.fx, B.fy, B.fz, K.p[o], K.p[o + 1], K.p[o + 2]);
          } else writeM(km, n, B.rx * s, B.ry * s, B.rz * s, B.ux * s, B.uy * s, B.uz * s, B.fx, B.fy, B.fz, K.p[o], K.p[o + 1], K.p[o + 2]);
          kc[n * 3] = K.c[o] * f; kc[n * 3 + 1] = K.c[o + 1] * f; kc[n * 3 + 2] = K.c[o + 2] * f; n++;
        }
        sparks.count = n;
        if (n > 0) { sparks.instanceMatrix.needsUpdate = true; sparks.instanceColor.needsUpdate = true; }
        else { K.n = 0; ki = 0; }
      }

      // 2. 3D faceted crystal shards bouncing on real room floorY!
      if (S.n > 0) {
        const sm = shardsMesh.instanceMatrix.array, scArr = shardsMesh.instanceColor.array;
        let n = 0;
        for (let i = 0; i < S.n; i++) {
          if (S.age[i] >= S.life[i]) continue;
          S.age[i] += dt;
          const o = i * 3;
          const rest = S.bounces[i] >= 2 && S.p[o + 1] <= fy + S.s[i] * 0.65;
          if (!rest) {
            S.v[o + 1] -= 4.2 * dt;
            S.v[o] *= 1 - dt * 0.65; S.v[o + 2] *= 1 - dt * 0.65;
            S.p[o] += S.v[o] * dt; S.p[o + 1] += S.v[o + 1] * dt; S.p[o + 2] += S.v[o + 2] * dt;
            S.a[o] += S.w[o] * dt; S.a[o + 1] += S.w[o + 1] * dt; S.a[o + 2] += S.w[o + 2] * dt;
            const floorH = fy + S.s[i] * 0.55;
            if (S.p[o + 1] < floorH) {
              S.p[o + 1] = floorH;
              if (S.bounces[i] < 2 && Math.abs(S.v[o + 1]) > 0.25) {
                S.v[o + 1] = Math.abs(S.v[o + 1]) * 0.42;
                S.v[o] *= 0.65; S.v[o + 2] *= 0.65;
                S.w[o] *= 0.6; S.w[o + 1] *= 0.6; S.w[o + 2] *= 0.6;
                S.bounces[i]++;
              } else {
                S.v[o] = 0; S.v[o + 1] = 0; S.v[o + 2] = 0;
                S.w[o] = 0; S.w[o + 1] = 0; S.w[o + 2] = 0;
                S.bounces[i] = 2;
              }
            }
          }
          const u = S.age[i] / S.life[i];
          const shrink = u > 0.68 ? Math.max(0, 1 - (u - 0.68) / 0.32) : 1;
          const baseS = S.s[i] * shrink;
          const sx = baseS * (0.72 + (i % 3) * 0.22);
          const sy = baseS * (1.35 + ((i * 7) % 4) * 0.28);
          const sz = baseS * (0.58 + ((i * 5) % 3) * 0.18);
          const ax = S.a[o], ay = S.a[o + 1], az = S.a[o + 2];
          const ca = Math.cos(ax), sa = Math.sin(ax), cb = Math.cos(ay), sb = Math.sin(ay), cc = Math.cos(az), sc = Math.sin(az);
          writeM(
            sm, n,
            cb * cc * sx, (sa * sb * cc + ca * sc) * sx, (-ca * sb * cc + sa * sc) * sx,
            -cb * sc * sy, (-sa * sb * sc + ca * cc) * sy, (ca * sb * sc + sa * cc) * sy,
            sb * sz, -sa * cb * sz, ca * cb * sz,
            S.p[o], S.p[o + 1], S.p[o + 2],
          );
          const lum = 0.65 + 0.55 * (1 - u);
          scArr[n * 3] = S.c[o] * lum; scArr[n * 3 + 1] = S.c[o + 1] * lum; scArr[n * 3 + 2] = S.c[o + 2] * lum; n++;
        }
        shardsMesh.count = n;
        if (n > 0) { shardsMesh.instanceMatrix.needsUpdate = true; shardsMesh.instanceColor.needsUpdate = true; }
        else { S.n = 0; si = 0; }
      }

      // 3. 3D oriented expanding burst rings
      if (BR.n > 0) {
        const bm = bursts.instanceMatrix.array, bc = bursts.instanceColor.array;
        let n = 0;
        for (let i = 0; i < BR.n; i++) {
          if (BR.age[i] >= BR.life[i]) continue;
          BR.age[i] += dt;
          const u = Math.min(1, BR.age[i] / BR.life[i]);
          const ease = 1 - (1 - u) * (1 - u) * (1 - u);
          const s = (BR.r0[i] + (BR.r1[i] - BR.r0[i]) * ease) * 2;
          const f = (1 - u) * (1 - u * 0.35) * 1.25;
          const o = i * 3;
          const nx = BR.nrm[o], ny = BR.nrm[o + 1], nz = BR.nrm[o + 2];
          if (nx * nx + ny * ny + nz * nz > 1e-4) {
            orthoBasis(nx, ny, nz);
            writeM(bm, n, OB.tx * s, OB.ty * s, OB.tz * s, OB.bx * s, OB.by * s, OB.bz * s, OB.nx, OB.ny, OB.nz, BR.p[o], BR.p[o + 1], BR.p[o + 2]);
          } else {
            face(BR.p[o], BR.p[o + 1], BR.p[o + 2]);
            writeM(bm, n, B.rx * s, B.ry * s, B.rz * s, B.ux * s, B.uy * s, B.uz * s, B.fx, B.fy, B.fz, BR.p[o], BR.p[o + 1], BR.p[o + 2]);
          }
          bc[n * 3] = BR.c[o] * f; bc[n * 3 + 1] = BR.c[o + 1] * f; bc[n * 3 + 2] = BR.c[o + 2] * f; n++;
        }
        bursts.count = n;
        if (n > 0) { bursts.instanceMatrix.needsUpdate = true; bursts.instanceColor.needsUpdate = true; }
        else { BR.n = 0; bi = 0; }
      }

      // 4. confetti
      if (Q.n > 0) {
        const qm = confetti.instanceMatrix.array, qc = confetti.instanceColor.array;
        let n = 0;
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
          writeM(qm, n,
            cb * cc * s * 1.6, (sa * sb * cc + ca * sc) * s * 1.6, (-ca * sb * cc + sa * sc) * s * 1.6,
            -cb * sc * s, (-sa * sb * sc + ca * cc) * s, (ca * sb * sc + sa * cc) * s,
            sb, -sa * cb, ca * cb,
            Q.p[o], Q.p[o + 1], Q.p[o + 2]);
          qc[n * 3] = Q.c[o]; qc[n * 3 + 1] = Q.c[o + 1]; qc[n * 3 + 2] = Q.c[o + 2]; n++;
        }
        confetti.count = n;
        if (n > 0) { confetti.instanceMatrix.needsUpdate = true; confetti.instanceColor.needsUpdate = true; }
        else { Q.n = 0; ci = 0; }
      }

      // 5. floor shockwaves
      if (R.n > 0) {
        const rm = shocks.instanceMatrix.array, rc = shocks.instanceColor.array;
        let n = 0, alive = false;
        for (let i = 0; i < R.n; i++) {
          if (R.age[i] >= R.life[i]) continue;
          alive = true;
          R.age[i] += dt; if (R.age[i] < 0) continue;
          const u = Math.min(1, R.age[i] / R.life[i]), e = 1 - (1 - u) * (1 - u), s = (R.r0[i] + (R.r1[i] - R.r0[i]) * e) * 2, f = (1 - u) * 1.1;
          writeM(rm, n, s, 0, 0, 0, 1, 0, 0, 0, s, R.p[i * 2], fy + 0.006, R.p[i * 2 + 1]);
          rc[n * 3] = R.c[i * 3] * f; rc[n * 3 + 1] = R.c[i * 3 + 1] * f; rc[n * 3 + 2] = R.c[i * 3 + 2] * f; n++;
        }
        shocks.count = n;
        if (n > 0) { shocks.instanceMatrix.needsUpdate = true; shocks.instanceColor.needsUpdate = true; }
        else if (!alive) { R.n = 0; ri = 0; }
      }
    },
    end() {
      for (const k in P) {
        const p = P[k];
        p.m.count = p.n;
        if (p.n > 0) { p.m.instanceMatrix.needsUpdate = true; p.m.instanceColor.needsUpdate = true; }
      }
    },
    counts() {
      return {
        sparks: sparks.count, shards: shardsMesh.count, bursts: bursts.count,
        confetti: confetti.count, shocks: shocks.count,
        orbs: P.orbs.n, pearls: P.pearls.n, tethers: P.tethers.n, pools: P.pools.n,
      };
    },
    dispose() {
      for (const k in P) P[k].m.removeFromParent();
      sparks.removeFromParent(); shardsMesh.removeFromParent(); bursts.removeFromParent(); confetti.removeFromParent(); shocks.removeFromParent();
      for (const k in P) P[k].m.dispose();
      sparks.dispose(); shardsMesh.dispose(); bursts.dispose(); confetti.dispose(); shocks.dispose();
      for (const g of geos) g.dispose();
      for (const k in mats) mats[k].dispose();
      chevTex.dispose(); poolTex.dispose(); shockTex.dispose(); tetherTex.dispose(); tileTex.dispose(); arrowTex.dispose(); hurdleTex.dispose(); shaftTex.dispose();
    },
  };
}

// Beat Flow's melody rails: a pool of 8 reusable rail slots, each a glowing
// neon plasma tube (6 sides) wrapped in a soft camera-facing halo strip,
// sampled from the rail's curve every frame as it glides out of the cosmic stage.
// All 8 slots share ONE pre-allocated BufferGeometry (one draw call): each frame
// the game writes active slots straight into typed arrays and collapses unused
// ones. Zero per-frame allocations.
// Tactile polish:
//   - Dramatic Ghost vs. Ignited contrast: unridden rails are slender cool glass;
//     ridden rails swell ~1.85x wider with a blazing white-hot plasma core.
//   - Harmonic string vibration: riding sends a live laser-harp wave down the tube.
//   - Travelling Beat-Pearl pop surge: every pearl pop shoots a hot bright ring
//     backward from your palm along the entire rail.
import { GLOW } from './clip.js';
import { BufferGeometry, BufferAttribute, DynamicDrawUsage, MeshBasicMaterial, Mesh, DoubleSide, Color, Vector3 } from '@iwsdk/core';

export const SLOTS = 8, SAMPLES = 40;
const SIDES = 6, PER = SIDES + 3;         // tube ring + halo (edge, centre, edge)
const CORE_R = 0.0080, HALO_W = 0.022;

export function createRails(parent, clip = m => m) {
  const V = SLOTS * SAMPLES * PER;
  const pos = new Float32Array(V * 3), col = new Float32Array(V * 3), idx = [];
  for (let s = 0; s < SLOTS; s++) for (let i = 0; i < SAMPLES - 1; i++) {
    const a = (s * SAMPLES + i) * PER, b = a + PER;
    for (let k = 0; k < SIDES; k++) { const k2 = (k + 1) % SIDES; idx.push(a + k, b + k, a + k2, a + k2, b + k, b + k2); }
    const h = SIDES;
    idx.push(a + h, b + h, a + h + 1, a + h + 1, b + h, b + h + 1, a + h + 1, b + h + 1, a + h + 2, a + h + 2, b + h + 1, b + h + 2);
  }
  const geo = new BufferGeometry();
  const pa = new BufferAttribute(pos, 3).setUsage(DynamicDrawUsage), ca = new BufferAttribute(col, 3).setUsage(DynamicDrawUsage);
  geo.setAttribute('position', pa); geo.setAttribute('color', ca); geo.setIndex(idx);
  const mat = clip(new MeshBasicMaterial({ vertexColors: true, transparent: true, ...GLOW, depthWrite: false, side: DoubleSide, toneMapped: false }));
  const mesh = new Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 6; parent.add(mesh);
  const used = new Uint8Array(SLOTS), was = new Uint8Array(SLOTS);
  let kick = 0, railTime = 0;
  const c = new Color(), cool = new Color(0x6d7aa8);
  const T = new Vector3(), D = new Vector3(), N1 = new Vector3(), N2 = new Vector3();
  const cosK = new Float32Array(SIDES), sinK = new Float32Array(SIDES);
  for (let k = 0; k < SIDES; k++) { cosK[k] = Math.cos(k / SIDES * Math.PI * 2); sinK[k] = Math.sin(k / SIDES * Math.PI * 2); }

  return {
    mesh,
    begin(k = 0, t = 0) { was.set(used); used.fill(0); kick = k; railTime = t; },
    // pts: Float32Array of n points (x,y,z), front (nearest the player) first;
    // hex: colour; glow: 0..1 extra (ridden); fade: 0..1 overall; eye: Vector3;
    // beats: Float32Array, each point's song beat (for the beat bands);
    // far: launch depth; popPulse: 0..1 travelling shock surge from a Beat-Pearl pop
    write(slot, pts, n, hex, glow, fade, eye, beats = null, far = -7, popPulse = 0) {
      used[slot] = 1;
      c.setHex(hex);
      // Unridden rails read slightly cooler/glassier so ignition pops unmistakably!
      if (glow < 0.99) c.lerp(cool, (1 - glow) * 0.24);
      const base = (slot * SAMPLES) * PER;
      const surgeCenter = (1 - popPulse) * 1.15;
      const hasVib = glow > 0.02 || popPulse > 0.02;

      for (let i = 0; i < SAMPLES; i++) {
        const j = Math.min(i, n - 1), a = Math.max(0, j - 1), b = Math.min(n - 1, j + 1);
        let px = pts[j * 3], py = pts[j * 3 + 1], pz = pts[j * 3 + 2];
        T.set(pts[b * 3] - pts[a * 3], pts[b * 3 + 1] - pts[a * 3 + 1], pts[b * 3 + 2] - pts[a * 3 + 2]);
        if (T.lengthSq() < 1e-12) T.set(0, 0, 1);
        T.normalize();
        D.set(eye.x - px, eye.y - py, eye.z - pz);
        N1.crossVectors(T, D); if (N1.lengthSq() < 1e-12) N1.set(1, 0, 0); N1.normalize();
        N2.crossVectors(T, N1).normalize();

        const along = j / Math.max(1, n - 1);                     // 0 at the front/hand, 1 at the far stage end
        // Travelling white-hot energy wave shooting backward down the rail on every Beat-Pearl pop
        const sd = along - surgeCenter;
        const surge = popPulse > 0.01 ? Math.exp(-sd * sd * 56) * popPulse : 0;

        // Live harmonic string vibration (pinned smoothly at hand & far tail)
        if (hasVib && i < n) {
          const env = Math.sin(along * Math.PI);
          const amp1 = (0.0085 * glow + 0.013 * surge) * env;
          const amp2 = (0.004 * glow + 0.006 * surge) * env;
          const w1 = Math.sin(along * 24 - railTime * 28) * amp1;
          const w2 = Math.cos(along * 18 - railTime * 22) * amp2;
          px += N1.x * w1 + N2.x * w2;
          py += N1.y * w1 + N2.y * w2;
          pz += N1.z * w1 + N2.z * w2;
        }

        const r = CORE_R * (1 + glow * 0.85 + surge * 0.85) * (i >= n ? 0 : 1);
        const fb = beats ? beats[j] - Math.floor(beats[j]) : 0.5;
        const band = beats ? Math.max(0, Math.cos(fb * 6.2832)) ** 14 : 0;
        const depthK = Math.min(1, Math.max(0.14, (pz - far) / 3.2)) * Math.min(1, Math.max(0, (eye.z - pz - 0.08) / 0.2));
        const baseBr = (0.62 + glow * 0.72);
        const br = (1.0 - 0.34 * along) * (1 + band * (1.1 + glow * 0.6)) * fade * depthK * baseBr * (1 + 0.28 * kick + surge * 1.15);
        const hot = (0.44 * glow + 0.78 * surge + 0.14 * band * glow) * fade * depthK;

        let o = (base + i * PER) * 3;
        for (let k = 0; k < SIDES; k++, o += 3) {
          pos[o] = px + (N1.x * cosK[k] + N2.x * sinK[k]) * r;
          pos[o + 1] = py + (N1.y * cosK[k] + N2.y * sinK[k]) * r;
          pos[o + 2] = pz + (N1.z * cosK[k] + N2.z * sinK[k]) * r;
          col[o] = c.r * br * 0.92 + hot;
          col[o + 1] = c.g * br * 0.92 + hot;
          col[o + 2] = c.b * br * 0.92 + hot;
        }
        const hw = HALO_W * (1 + glow * 1.15 + surge * 1.15) * (i >= n ? 0 : 1);
        const hb = br * (0.14 + glow * 0.28 + surge * 0.35);
        const hHot = (0.12 * glow + 0.35 * surge) * fade * depthK;
        pos[o] = px + N1.x * hw; pos[o + 1] = py + N1.y * hw; pos[o + 2] = pz + N1.z * hw;
        col[o] = col[o + 1] = col[o + 2] = 0;
        pos[o + 3] = px; pos[o + 4] = py; pos[o + 5] = pz;
        col[o + 3] = c.r * hb + hHot; col[o + 4] = c.g * hb + hHot; col[o + 5] = c.b * hb + hHot;
        pos[o + 6] = px - N1.x * hw; pos[o + 7] = py - N1.y * hw; pos[o + 8] = pz - N1.z * hw;
        col[o + 6] = col[o + 7] = col[o + 8] = 0;
      }
    },
    end() {
      let dirty = false;
      for (let s = 0; s < SLOTS; s++) {
        if (used[s]) dirty = true;
        else if (was[s]) {
          dirty = true;
          const a = s * SAMPLES * PER * 3, b = a + SAMPLES * PER * 3;
          pos.fill(0, a, b); col.fill(0, a, b);
        }
      }
      if (dirty) { pa.needsUpdate = true; ca.needsUpdate = true; }
    },
    dispose() { mesh.removeFromParent(); geo.dispose(); mat.dispose(); },
  };
}

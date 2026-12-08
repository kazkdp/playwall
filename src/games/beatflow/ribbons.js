// Beat Flow's silk-light hand ribbons, grown from Fruit Slice's katana
// ribbons (src/games/slice/fx.js createRibbon: a camera-facing strip whose
// points shift down a fixed history each frame). Here each ribbon is longer
// (56 points), three vertices wide (a hot centre line with soft silk edges),
// never fully thin even when the hand is slow, flutters along its length,
// and sinks gently like silk when the hand stops. Flow escalation: the streak
// level (0-4) widens and brightens it, and from level 3 it turns iridescent
// rainbow. While its hand rides a rail the head of the ribbon fuses into the
// rail (it snaps to the rail and takes its colour).
// One mesh, one draw call per hand. All buffers are allocated once here and
// written in place every frame (attr.array + needsUpdate), nothing per frame.
import { BufferGeometry, BufferAttribute, DynamicDrawUsage, MeshBasicMaterial, Mesh, AdditiveBlending, DoubleSide, Color, Vector3 } from '@iwsdk/core';
import { hue } from './logic.js';

const N = 56;
const SINK = 0.045;   // m/s the trail sinks when the hand rests (silk falling)

export function createRibbon(parent, hex) {
  const pos = new Float32Array(N * 3 * 3), col = new Float32Array(N * 3 * 3), idx = [];
  for (let i = 0; i < N - 1; i++) {
    const a = i * 3, b = a + 3;
    idx.push(a, a + 1, b, a + 1, b + 1, b, a + 1, a + 2, b + 1, a + 2, b + 2, b + 1);
  }
  const geo = new BufferGeometry();
  const pa = new BufferAttribute(pos, 3).setUsage(DynamicDrawUsage), ca = new BufferAttribute(col, 3).setUsage(DynamicDrawUsage);
  geo.setAttribute('position', pa); geo.setAttribute('color', ca); geo.setIndex(idx);
  const mat = new MeshBasicMaterial({ vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, toneMapped: false });
  const mesh = new Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 8; mesh.visible = false; parent.add(mesh);
  const hx = new Float32Array(N), hy = new Float32Array(N), hz = new Float32Array(N), hs = new Float32Array(N), hf = new Float32Array(N);
  const base = new Color(hex), fuseC = new Color();
  const rgb = [0, 0, 0];
  let started = false, flow = 0, time = 0;
  const t = new Vector3(), v = new Vector3(), w = new Vector3();
  return {
    mesh,
    setFlow(level) { flow = level; },
    // hand point (wall coords), its speed (m/s), the eye (Vector3), dt, and
    // fuse: null, or the rail point {x,y,z} with its colour (hex) and how
    // fused it is (0..1)
    push(x, y, z, speed, eye, dt, fuse = null, fuseHex = 0, fuseK = 0) {
      time += dt;
      if (fuse && fuseK > 0) {
        x += (fuse.x - x) * fuseK * 0.85; y += (fuse.y - y) * fuseK * 0.85; z += (fuse.z - z) * fuseK * 0.85;
        fuseC.setHex(fuseHex);
      }
      for (let i = N - 1; i > 0; i--) { hx[i] = hx[i - 1]; hy[i] = hy[i - 1] - SINK * dt; hz[i] = hz[i - 1]; hs[i] = hs[i - 1]; hf[i] = hf[i - 1]; }
      hx[0] = x; hy[0] = y; hz[0] = z; hs[0] = speed; hf[0] = fuse ? fuseK : 0;
      if (!started) { for (let i = 1; i < N; i++) { hx[i] = x; hy[i] = y; hz[i] = z; hs[i] = 0; hf[i] = 0; } started = true; }
      const wide = 1 + flow * 0.32, bright = 1 + flow * 0.18, rainbow = flow >= 3;
      for (let i = 0; i < N; i++) {
        const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1);
        t.set(hx[a] - hx[b], hy[a] - hy[b], hz[a] - hz[b]);
        v.set(eye.x - hx[i], eye.y - hy[i], eye.z - hz[i]);
        w.crossVectors(t, v); const l = w.length();
        if (l < 1e-7) w.set(0, 1, 0); else w.multiplyScalar(1 / l);
        const taper = 1 - i / (N - 1), k = Math.min(1, Math.max(0, (hs[i] - 0.1) / 1.6));
        const flutter = 1 + 0.25 * Math.sin(time * 7 - i * 0.45) * taper;
        const width = (0.012 + 0.05 * k + 0.02 * hf[i]) * (0.25 + 0.75 * taper) * wide * flutter;
        const o = i * 9;
        pos[o] = hx[i] + w.x * width; pos[o + 1] = hy[i] + w.y * width; pos[o + 2] = hz[i] + w.z * width;
        pos[o + 3] = hx[i]; pos[o + 4] = hy[i]; pos[o + 5] = hz[i];
        pos[o + 6] = hx[i] - w.x * width; pos[o + 7] = hy[i] - w.y * width; pos[o + 8] = hz[i] - w.z * width;
        let r = base.r, g = base.g, bl = base.b;
        if (rainbow) { hue(time * 0.22 + i * 0.02 + (hex & 1) * 0.5, 1, 0.55, rgb); r = rgb[0]; g = rgb[1]; bl = rgb[2]; }
        if (hf[i] > 0) { const f = hf[i]; r += (fuseC.r - r) * f; g += (fuseC.g - g) * f; bl += (fuseC.b - bl) * f; }
        const br = (0.28 + 0.8 * k + 0.4 * hf[i]) * taper * bright, hot = (0.35 + flow * 0.12 + 0.3 * hf[i]) * (0.3 + k) * taper ** 5;
        const edge = br * 0.22;
        col[o] = col[o + 6] = r * edge; col[o + 1] = col[o + 7] = g * edge; col[o + 2] = col[o + 8] = bl * edge;
        col[o + 3] = r * br + hot; col[o + 4] = g * br + hot; col[o + 5] = bl * br + hot;
      }
      pa.needsUpdate = true; ca.needsUpdate = true;
      mesh.visible = true;
    },
    // newest point age i (0 = at the hand) for shedding sparks
    point(i, out) { return out.set(hx[i], hy[i], hz[i]); },
    hide() { mesh.visible = false; started = false; },
    dispose() { mesh.removeFromParent(); geo.dispose(); mat.dispose(); },
  };
}

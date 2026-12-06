// The orb stream (0.19, Kas's hub redesign): while an item-launch game (one
// with a `tool`) waits for its tool, a stream of glowing orbs flows from the
// tapped portal to the reactor along an arched curve that bows out into the
// room, in the game's accent colour, feeding the core.
// One Points object of N orbs; the curve and every buffer are made once and
// reused, so a frame allocates nothing. Coordinates are wall-local.
import { Points, BufferGeometry, BufferAttribute, PointsMaterial, AdditiveBlending, QuadraticBezierCurve3, Vector3, Color } from '@iwsdk/core';
import { textures } from '../games/kit.js';

const N = 7;            // orbs in the stream
const SPEED = .85;      // trips along the curve per second
const ARCH = .28;       // how far the curve bows sideways, as a share of its length
const OUT = .12;        // and out into the room at its middle (m)

export function createOrbStream(parent) {
  const pos = new Float32Array(N * 3), col = new Float32Array(N * 4);
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(pos, 3));
  geo.setAttribute('color', new BufferAttribute(col, 4));
  const mat = new PointsMaterial({ size: .034, map: textures().glow, vertexColors: true, transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false });
  const points = new Points(geo, mat);
  points.frustumCulled = false; points.visible = false; points.renderOrder = 9;
  parent.add(points);
  const curve = new QuadraticBezierCurve3(new Vector3(), new Vector3(), new Vector3());
  const p = new Vector3(), c = new Color(), white = new Color(0xffffff);
  let k = 0, run = 0;
  return {
    points,
    // from {x, y}: the portal; to {x, y}: the reactor; color: accent;
    // on: whether the stream should flow. It fades in and out by itself.
    update(dt, on, from, to, color) {
      k = Math.max(0, Math.min(1, k + (on ? dt / .25 : -dt / .2)));
      points.visible = k > .01;
      if (!points.visible) { run = 0; return; }
      run += dt * SPEED;
      const dx = to.x - from.x, dy = to.y - from.y, len = Math.hypot(dx, dy) || 1;
      // bow upwards (or to the side when the two are level)
      const nx = -dy / len, ny = dx / len, s = ny >= 0 ? 1 : -1;
      curve.v0.set(from.x, from.y, .012);
      curve.v1.set((from.x + to.x) / 2 + s * nx * ARCH * len, (from.y + to.y) / 2 + s * ny * ARCH * len, OUT);
      curve.v2.set(to.x, to.y, -.02);
      c.set(color);
      for (let i = 0; i < N; i++) {
        const u = (run + i / N) % 1;
        curve.getPoint(u, p);
        pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z;
        const w = .35 * (1 - u);   // hottest as it leaves the portal
        col[i * 4] = c.r + (white.r - c.r) * w; col[i * 4 + 1] = c.g + (white.g - c.g) * w; col[i * 4 + 2] = c.b + (white.b - c.b) * w;
        col[i * 4 + 3] = Math.sin(Math.PI * u) * .95 * k;
      }
      geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true;
    },
    dispose() { parent.remove(points); geo.dispose(); mat.dispose(); },
  };
}

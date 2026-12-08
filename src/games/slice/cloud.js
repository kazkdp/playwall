// The Grumpy Storm Cloud (Kas picked it 2026-12-08 to replace the pufferfish,
// which looked too much like a fruit): the one thing not to touch. Nothing
// about it is fruit-like: a flat, lumpy, dark slate-blue puff with a lighter
// top, angry brows and a frown; it drifts in sideways instead of arcing up
// from the floor, rumbles, and flickers with lightning inside. Touch it and it
// zaps your hand (a bolt from cloud to hand), puffs up darker and rains.
// Built from three.js spheres merged into one vertex-coloured mesh, plus one
// mesh for the pupils: 2 draw calls a cloud. The bolt is one shared strip.
import {
  Group, Mesh, SphereGeometry, BoxGeometry, TorusGeometry, CircleGeometry, BufferGeometry, BufferAttribute,
  MeshStandardMaterial, MeshBasicMaterial, AdditiveBlending, DoubleSide, DynamicDrawUsage,
  Color, Float32BufferAttribute, Matrix4, Quaternion, Vector3, Euler,
} from '@iwsdk/core';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const CLOUD_R = 0.16;     // half its width; it is flatter (0.6) than wide
export const CLOUD_FLAT = 0.6;

const _m = new Matrix4(), _q = new Quaternion(), _e = new Euler(), _v = new Vector3(), _s = new Vector3();
function part(geo, color, pos, rot = [0, 0, 0], scale = [1, 1, 1], shade = null) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.deleteAttribute('uv');
  _m.compose(_v.set(...pos), _q.setFromEuler(_e.set(...rot)), _s.set(...scale));
  g.applyMatrix4(_m);
  const n = g.attributes.position.count, arr = new Float32Array(n * 3), c = new Color(color), tmp = new Color();
  for (let i = 0; i < n; i++) {
    tmp.copy(c);
    if (shade) shade(tmp, g.attributes.position.getY(i));
    arr[i * 3] = tmp.r; arr[i * 3 + 1] = tmp.g; arr[i * 3 + 2] = tmp.b;
  }
  g.setAttribute('color', new Float32BufferAttribute(arr, 3));
  return g;
}

export function createCloudKit() {
  const R = CLOUD_R, parts = [];
  const top = new Color(0x8e9ab8), belly = new Color(0x2e3448);
  const shade = (c, y) => c.copy(belly).lerp(top, Math.min(1, Math.max(0, (y / R + 0.5) / 1.1)));
  // lumpy puff: a big middle and smaller lumps round it, flat underneath
  for (const [x, y, z, r] of [[0, 0.1, 0, 0.62], [-0.55, -0.02, 0.05, 0.45], [0.55, 0, 0, 0.48], [-0.28, 0.32, -0.05, 0.42], [0.3, 0.36, 0.02, 0.4], [0, -0.12, 0.2, 0.5], [-0.85, -0.12, 0, 0.3], [0.88, -0.1, 0.02, 0.32]]) {
    parts.push(part(new SphereGeometry(r * R, 18, 12), 0xffffff, [x * R, y * R * CLOUD_FLAT * 1.5, z * R], [0, 0, 0], [1, 0.85, 0.9], shade));
  }
  // face on the front (+z): eye whites, angry brows, a frown
  for (const sx of [-1, 1]) {
    parts.push(part(new SphereGeometry(R * 0.17, 14, 10), 0xffffff, [sx * R * 0.24, R * 0.12, R * 0.55], [0, 0, 0], [1, 1.1, 0.5]));
    parts.push(part(new BoxGeometry(R * 0.3, R * 0.06, R * 0.06), 0x161a26, [sx * R * 0.25, R * 0.33, R * 0.6], [0.15, 0, sx * 0.5]));
  }
  parts.push(part(new TorusGeometry(R * 0.11, R * 0.025, 8, 14, Math.PI), 0x161a26, [0, -R * 0.2, R * 0.62], [0, 0, 0]));
  const geo = mergeGeometries(parts); geo.computeVertexNormals();
  const pupilGeo = mergeGeometries([-1, 1].map(s => { const g = new CircleGeometry(R * 0.075, 12); g.deleteAttribute('uv'); g.translate(s * R * 0.24, 0, 0); return g; }));
  const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.95, emissive: 0x9ab8ff, emissiveIntensity: 0 });
  const pupilMat = new MeshBasicMaterial({ color: 0x0c0e14 });
  return {
    make() {
      const group = new Group(), m = mat.clone(), body = new Mesh(geo, m), pupils = new Mesh(pupilGeo, pupilMat);
      pupils.position.set(0, R * 0.12, R * 0.66);
      group.add(body, pupils);
      return { group, body, pupils, mat: m };
    },
    dispose() { geo.dispose(); pupilGeo.dispose(); mat.dispose(); pupilMat.dispose(); },
  };
}

// A lightning bolt: a jagged bright strip from a to b, facing the eye; one at a time.
const SEG = 9;
export function createBolt(parent) {
  const pos = new Float32Array((SEG + 1) * 2 * 3), idx = [];
  for (let i = 0; i < SEG; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const geo = new BufferGeometry(); geo.setAttribute('position', new BufferAttribute(pos, 3).setUsage(DynamicDrawUsage)); geo.setIndex(idx);
  const mat = new MeshBasicMaterial({ color: 0xfff6a0, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, toneMapped: false });
  const mesh = new Mesh(geo, mat); mesh.visible = false; mesh.frustumCulled = false; mesh.renderOrder = 9; parent.add(mesh);
  const pts = []; for (let i = 0; i <= SEG; i++) pts.push(new Vector3());
  const d = new Vector3(), side = new Vector3(), up = new Vector3(), toEye = new Vector3();
  let t = 9;
  const ax = new Vector3(), bx = new Vector3();
  function shape(eye) {
    d.subVectors(bx, ax); const L = d.length(); d.normalize();
    toEye.subVectors(eye, ax).normalize();
    side.crossVectors(d, toEye).normalize(); up.crossVectors(side, d);
    for (let i = 0; i <= SEG; i++) {
      const k = i / SEG, j = i === 0 || i === SEG ? 0 : (Math.random() - 0.5) * L * 0.25;
      pts[i].copy(ax).addScaledVector(d, L * k).addScaledVector(side, j).addScaledVector(up, (Math.random() - 0.5) * L * 0.08);
    }
    const w = 0.006 + 0.004 * Math.random();
    for (let i = 0; i <= SEG; i++) {
      const o = i * 6, ww = w * (1.4 - (i / SEG) * 0.8);
      pos[o] = pts[i].x + side.x * ww; pos[o + 1] = pts[i].y + side.y * ww; pos[o + 2] = pts[i].z + side.z * ww;
      pos[o + 3] = pts[i].x - side.x * ww; pos[o + 4] = pts[i].y - side.y * ww; pos[o + 5] = pts[i].z - side.z * ww;
    }
    geo.attributes.position.needsUpdate = true;
  }
  return {
    strike(a, b, eye) { ax.copy(a); bx.copy(b); t = 0; shape(eye); mesh.visible = true; },
    update(dt, eye) {
      if (!mesh.visible) return;
      t += dt;
      if (t > 0.32) { mesh.visible = false; return; }
      if (Math.floor(t * 30) !== Math.floor((t - dt) * 30)) shape(eye); // re-jag the bolt a few times
      mat.opacity = (Math.floor(t * 24) % 2 ? 0.5 : 1) * (1 - t / 0.32);
    },
    dispose() { mesh.removeFromParent(); geo.dispose(); mat.dispose(); },
  };
}

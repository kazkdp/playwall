// The Grumpy Pufferfish: the one thing not to slice. Built from three.js
// shapes merged into one vertex-coloured mesh (body, spikes, fins, tail, eye
// whites, grumpy brows, pout) plus one mesh for the googly pupils, so a fish
// is 2 draw calls. Its warning halo and dizzy stars come from the effect pools.
import {
  Group, Mesh, SphereGeometry, ConeGeometry, CircleGeometry, TorusGeometry, BoxGeometry,
  MeshStandardMaterial, MeshBasicMaterial, Color, Float32BufferAttribute, Matrix4, Quaternion, Vector3, Euler,
} from '@iwsdk/core';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const _m = new Matrix4(), _q = new Quaternion(), _e = new Euler(), _v = new Vector3(), _s = new Vector3();
function part(geo, hex, pos, rot = [0, 0, 0], scale = [1, 1, 1]) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.deleteAttribute('uv');
  _m.compose(_v.set(...pos), _q.setFromEuler(_e.set(...rot)), _s.set(...scale));
  g.applyMatrix4(_m);
  const c = new Color(hex), n = g.attributes.position.count, arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  g.setAttribute('color', new Float32BufferAttribute(arr, 3));
  return g;
}

export const CRITTER_R = 0.1;

// Shared geometry for every fish (built once per game).
export function createCritterKit() {
  const R = CRITTER_R, parts = [];
  // body: round, sunny yellow-orange with a paler belly
  const body = new SphereGeometry(R, 28, 20);
  const bc = new Float32Array(body.attributes.position.count * 3);
  const top = new Color(0xffb52e), belly = new Color(0xfff1b8), tmp = new Color();
  for (let i = 0; i < body.attributes.position.count; i++) {
    const y = body.attributes.position.getY(i) / R;
    tmp.copy(belly).lerp(top, Math.min(1, Math.max(0, (y + 0.35) / 0.9)));
    bc[i * 3] = tmp.r; bc[i * 3 + 1] = tmp.g; bc[i * 3 + 2] = tmp.b;
  }
  body.deleteAttribute('uv'); body.setAttribute('color', new Float32BufferAttribute(bc, 3));
  parts.push(body.toNonIndexed());
  // spikes all round (not on the face)
  const spike = new ConeGeometry(0.012, 0.035, 5);
  for (let i = 0; i < 46; i++) {
    const y = 1 - (i + 0.5) / 46 * 2, rr = Math.sqrt(1 - y * y), a = i * 2.39996;
    const d = new Vector3(Math.cos(a) * rr, y, Math.sin(a) * rr);
    if (d.z > 0.55 && Math.abs(d.y) < 0.6) continue; // keep the face clear
    _q.setFromUnitVectors(new Vector3(0, 1, 0), d);
    const g = spike.clone().toNonIndexed(); g.deleteAttribute('uv');
    g.applyMatrix4(_m.compose(d.clone().multiplyScalar(R * 1.02), _q, _s.set(1, 1, 1)));
    const c = new Float32Array(g.attributes.position.count * 3).fill(0); const sc = new Color(0xe07a10);
    for (let k = 0; k < c.length; k += 3) { c[k] = sc.r; c[k + 1] = sc.g; c[k + 2] = sc.b; }
    g.setAttribute('color', new Float32BufferAttribute(c, 3)); parts.push(g);
  }
  // tail fin and side fins (flattened cones), in coral
  parts.push(part(new ConeGeometry(0.06, 0.08, 4), 0xff6f61, [0, 0, -R * 1.15], [-Math.PI / 2, 0, 0], [1.2, 1, 0.25]));
  parts.push(part(new ConeGeometry(0.035, 0.06, 4), 0xff6f61, [R * 0.98, -R * 0.1, 0], [0, 0, -1.9], [1, 1, 0.3]));
  parts.push(part(new ConeGeometry(0.035, 0.06, 4), 0xff6f61, [-R * 0.98, -R * 0.1, 0], [0, 0, 1.9], [1, 1, 0.3]));
  parts.push(part(new ConeGeometry(0.03, 0.05, 4), 0xff6f61, [0, R * 1.02, -R * 0.2], [0.3, 0, 0], [0.3, 1, 1]));
  // big googly eye whites, grumpy brows, a little pout
  for (const sx of [-1, 1]) {
    parts.push(part(new SphereGeometry(R * 0.34, 18, 12), 0xffffff, [sx * R * 0.38, R * 0.28, R * 0.8]));
    parts.push(part(new BoxGeometry(R * 0.42, R * 0.08, R * 0.08), 0x3a2410, [sx * R * 0.38, R * 0.66, R * 0.86], [0.2, 0, sx * -0.42]));
  }
  parts.push(part(new TorusGeometry(R * 0.11, R * 0.04, 8, 16, Math.PI), 0xd2384a, [0, -R * 0.3, R * 0.98], [0, 0, 0]));
  parts.push(part(new SphereGeometry(R * 0.07, 10, 8), 0xff8fa0, [R * 0.62, -R * 0.08, R * 0.78], [0, 0, 0], [1, 0.6, 0.4]));
  parts.push(part(new SphereGeometry(R * 0.07, 10, 8), 0xff8fa0, [-R * 0.62, -R * 0.08, R * 0.78], [0, 0, 0], [1, 0.6, 0.4]));
  const geo = mergeGeometries(parts);
  geo.computeVertexNormals();
  const pupilGeo = mergeGeometries([-1, 1].map(s => {
    const g = new CircleGeometry(R * 0.15, 16); g.deleteAttribute('uv'); g.translate(s * R * 0.38, 0, 0); return g;
  }));
  const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.5, emissive: 0x3a2000, emissiveIntensity: 0.4 });
  const pupilMat = new MeshBasicMaterial({ color: 0x111111 });
  return {
    make() {
      const group = new Group(), bodyMesh = new Mesh(geo, mat), pupils = new Mesh(pupilGeo, pupilMat);
      pupils.position.set(0, R * 0.28, R * 1.15);
      group.add(bodyMesh, pupils);
      return { group, body: bodyMesh, pupils };
    },
    dispose() { geo.dispose(); pupilGeo.dispose(); mat.dispose(); pupilMat.dispose(); },
  };
}

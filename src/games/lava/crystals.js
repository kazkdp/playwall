// Floor is Lava: how the ice crystals look. One instanced cluster mesh for
// every crystal (the waiting ones over their stones, the held and thrown
// ones, and the giant Play Again crystal). No halos, beams or tethers (Kas,
// 2026-12-08: lose the floating clutter); a crystal shines by its own
// emissive colour. The game owns where they are and what they do (game.js).
import { InstancedMesh, OctahedronGeometry, BufferGeometry, Float32BufferAttribute, MeshStandardMaterial, Matrix4, Vector3, Quaternion, Color, Euler } from '@iwsdk/core';

export const CRYSTAL_R = 0.075;   // about 15 cm tall: big and easy to grab
export const ICE = new Color(0x8ff4ff), AGAIN = new Color(0x9dffb0);

// three shards in one geometry (non-indexed)
function clusterGeometry() {
  const parts = [
    { s: [0.55, 1.15, 0.55], p: [0, 0, 0], r: [0, 0.3, 0] },
    { s: [0.32, 0.7, 0.32], p: [0.32, -0.25, 0.05], r: [0, 0, -0.55] },
    { s: [0.28, 0.6, 0.28], p: [-0.28, -0.3, -0.08], r: [0.2, 0, 0.6] },
  ];
  const pos = [], nor = [], m = new Matrix4(), q = new Quaternion(), v = new Vector3(), n = new Vector3();
  for (const pt of parts) {
    const g = new OctahedronGeometry(1, 0);
    m.compose(new Vector3(...pt.p), q.setFromEuler(new Euler(...pt.r)), new Vector3(...pt.s));
    const nm = new Matrix4().copy(m).invert().transpose();
    const P = g.attributes.position, N = g.attributes.normal;
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(m); pos.push(v.x, v.y, v.z);
      n.fromBufferAttribute(N, i).applyMatrix4(nm).normalize(); nor.push(n.x, n.y, n.z);
    }
    g.dispose();
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  return g;
}

export function createCrystalMeshes(parent, max = 8) {
  const geo = clusterGeometry();
  const mat = new MeshStandardMaterial({ color: 0xffffff, emissive: 0x2a6a7a, emissiveIntensity: 1, roughness: 0.08, metalness: 0.15, flatShading: true });
  const mesh = new InstancedMesh(geo, mat, max); mesh.frustumCulled = false; mesh.count = 0; parent.add(mesh);
  const white = new Color(1, 1, 1);
  for (let i = 0; i < max; i++) mesh.setColorAt(i, white);
  const _m = new Matrix4(), _q = new Quaternion(), _s = new Vector3(), _c = new Color(), _e = new Euler();
  let n = 0;
  return {
    begin() { n = 0; },
    // p: centre; spin: radians about y; tilt; size: scale (1 = CRYSTAL_R); color; glow 0..1+
    draw(p, spin, tilt, size, color, glow) {
      if (n >= max) return;
      _q.setFromEuler(_e.set(tilt, spin, tilt * 0.5));
      _s.setScalar(CRYSTAL_R * size); mesh.setMatrixAt(n, _m.compose(p, _q, _s));
      mesh.setColorAt(n, _c.copy(color).multiplyScalar(0.7 + 0.5 * Math.min(1, glow)));
      n++;
    },
    end() {
      mesh.count = n; mesh.visible = n > 0;
      mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true;
    },
    dispose() { mesh.removeFromParent(); mesh.dispose(); geo.dispose(); mat.dispose(); },
  };
}

// Floor is Lava: how the crystals look. One instanced cluster mesh for every
// crystal (Ice Crystals, the Golden Heart Crystal, the giant Play Again
// crystal), one instanced glow halo round each, and one instanced light
// beacon from the stone up to a waiting crystal. The game owns where they
// are and what they do (game.js).
import {
  InstancedMesh, OctahedronGeometry, CylinderGeometry, SphereGeometry, BufferGeometry, Float32BufferAttribute, MeshStandardMaterial,
  MeshBasicMaterial, ShaderMaterial, AdditiveBlending, Matrix4, Vector3, Quaternion, Color, Euler,
} from '@iwsdk/core';

export const CRYSTAL_R = 0.075;   // about 15 cm tall: big and easy to grab
export const ICE = new Color(0x8ff4ff), GOLD = new Color(0xffd24a), AGAIN = new Color(0x9dffb0);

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

export function createCrystalMeshes(parent, max = 10) {
  const geo = clusterGeometry();
  const mat = new MeshStandardMaterial({ color: 0xffffff, emissive: 0x1d4a5a, emissiveIntensity: 1, roughness: 0.08, metalness: 0.15, flatShading: true });
  const mesh = new InstancedMesh(geo, mat, max);
  // a soft glow: a sphere bright at its rim and clear in the middle (fresnel)
  const haloGeo = new SphereGeometry(1, 16, 10);
  const haloMat = new ShaderMaterial({
    transparent: true, blending: AdditiveBlending, depthWrite: false,
    vertexShader: `varying vec3 vC; varying float vF;
      void main() {
        vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        vec3 n = normalize(normalMatrix * mat3(instanceMatrix) * normal);
        vF = pow(1.0 - abs(dot(n, normalize(-mv.xyz))), 2.2);
        vC = vec3(1.0);
        #ifdef USE_INSTANCING_COLOR
        vC = instanceColor;
        #endif
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `varying vec3 vC; varying float vF;
      void main() { gl_FragColor = vec4(vC * vF * 0.9, 1.0); }`,
  });
  const halos = new InstancedMesh(haloGeo, haloMat, max);
  const beamGeo = new CylinderGeometry(0.5, 1, 1, 10, 1, true); beamGeo.translate(0, 0.5, 0);
  const beamMat = new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.16, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
  const beams = new InstancedMesh(beamGeo, beamMat, max);
  const white = new Color(1, 1, 1);
  for (const m of [mesh, halos, beams]) { m.frustumCulled = false; m.count = 0; for (let i = 0; i < max; i++) m.setColorAt(i, white); parent.add(m); }
  halos.renderOrder = 6; beams.renderOrder = 5;
  const _m = new Matrix4(), _q = new Quaternion(), _p = new Vector3(), _s = new Vector3(), _c = new Color(), _e = new Euler();
  let n = 0, nb = 0;
  return {
    begin() { n = 0; nb = 0; },
    // p: centre; spin: radians about y; tilt; size: scale (1 = CRYSTAL_R); color; glow 0..1+
    draw(p, spin, tilt, size, color, glow) {
      if (n >= max) return;
      _q.setFromEuler(_e.set(tilt, spin, tilt * 0.5));
      _s.setScalar(CRYSTAL_R * size); mesh.setMatrixAt(n, _m.compose(p, _q, _s));
      mesh.setColorAt(n, _c.copy(color).multiplyScalar(0.7 + 0.5 * Math.min(1, glow)));
      _q.identity(); _s.setScalar(CRYSTAL_R * size * (1.45 + 0.25 * glow)); halos.setMatrixAt(n, _m.compose(p, _q, _s));
      halos.setColorAt(n, _c.copy(color).multiplyScalar(0.6 + 0.6 * glow));
      n++;
    },
    // a light beam from the floor point (x, y0, z) up to height y1
    beam(x, y0, z, y1, color, k) {
      if (nb >= max) return;
      _p.set(x, y0, z); _q.identity(); _s.set(0.05, Math.max(0.01, y1 - y0), 0.05);
      beams.setMatrixAt(nb, _m.compose(_p, _q, _s)); beams.setColorAt(nb, _c.copy(color).multiplyScalar(k)); nb++;
    },
    end() {
      mesh.count = halos.count = n; beams.count = nb;
      for (const m of [mesh, halos, beams]) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
    },
    dispose() {
      for (const m of [mesh, halos, beams]) { m.removeFromParent(); m.dispose(); }
      for (const d of [geo, mat, haloGeo, haloMat, beamGeo, beamMat]) d.dispose();
    },
  };
}

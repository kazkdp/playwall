// Floor is Lava: how the gems look. Each world has its own gem (Ice Crystals,
// Golden Pearls, Comet Shards, Fizz Bombs, Fire Orbs): one instanced mesh per
// gem shape, all built at the start, only the current world's one shown. One
// instanced fresnel halo round each gem (it swells into a magnetic lock halo
// when a hand comes near), one instanced light beacon from the stone up to a
// waiting gem, and one instanced tether from a reaching hand to the gem.
// The game owns where they are and what they do (game.js).
import {
  InstancedMesh, OctahedronGeometry, IcosahedronGeometry, CylinderGeometry, SphereGeometry, ConeGeometry, BufferGeometry, Float32BufferAttribute,
  MeshStandardMaterial, MeshBasicMaterial, ShaderMaterial, AdditiveBlending, Matrix4, Vector3, Quaternion, Color, Euler,
} from '@iwsdk/core';

export const CRYSTAL_R = 0.075;   // about 15 cm tall: big and easy to grab
export const AGAIN = new Color(0x9dffb0);

// several parts merged into one non-indexed geometry: [geometry, scale, position, rotation]
function merge(parts) {
  const pos = [], nor = [], m = new Matrix4(), q = new Quaternion(), v = new Vector3(), n = new Vector3();
  for (const [src, s, p, r] of parts) {
    const g = src.index ? src.toNonIndexed() : src;
    m.compose(new Vector3(...p), q.setFromEuler(new Euler(...r)), new Vector3(...s));
    const nm = new Matrix4().copy(m).invert().transpose();
    const P = g.attributes.position, N = g.attributes.normal;
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(m); pos.push(v.x, v.y, v.z);
      n.fromBufferAttribute(N, i).applyMatrix4(nm).normalize(); nor.push(n.x, n.y, n.z);
    }
    if (g !== src) g.dispose();
    src.dispose();
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  return g;
}
const SHAPES = {
  // three shards
  cluster: () => merge([
    [new OctahedronGeometry(1, 0), [0.55, 1.15, 0.55], [0, 0, 0], [0, 0.3, 0]],
    [new OctahedronGeometry(1, 0), [0.32, 0.7, 0.32], [0.32, -0.25, 0.05], [0, 0, -0.55]],
    [new OctahedronGeometry(1, 0), [0.28, 0.6, 0.28], [-0.28, -0.3, -0.08], [0.2, 0, 0.6]],
  ]),
  // a fat shiny pearl
  pearl: () => merge([[new SphereGeometry(1, 20, 14), [0.78, 0.78, 0.78], [0, 0, 0], [0, 0, 0]]]),
  // a long twisted comet shard with a little one beside it
  shard: () => merge([
    [new OctahedronGeometry(1, 0), [0.4, 1.25, 0.3], [0, 0, 0], [0.15, 0.4, 0.2]],
    [new OctahedronGeometry(1, 0), [0.2, 0.55, 0.18], [0.3, -0.35, 0], [0, 0, -0.7]],
  ]),
  // a round fizz bomb with a stubby fuse
  bomb: () => merge([
    [new SphereGeometry(1, 16, 12), [0.7, 0.7, 0.7], [0, -0.1, 0], [0, 0, 0]],
    [new CylinderGeometry(0.2, 0.25, 0.3, 8), [1, 1, 1], [0, 0.65, 0], [0, 0, 0]],
    [new ConeGeometry(0.12, 0.3, 6), [1, 1, 1], [0.08, 0.92, 0], [0, 0, -0.5]],
  ]),
  // a faceted fire orb
  orb: () => merge([[new IcosahedronGeometry(1, 1), [0.75, 0.75, 0.75], [0, 0, 0], [0, 0, 0]]]),
};

export function createCrystalMeshes(parent, max, worlds) {
  const disp = [];
  // one gem mesh per world
  const gems = worlds.map(w => {
    const geo = (SHAPES[w.gemShape] ?? SHAPES.cluster)();
    const smooth = w.gemShape === 'pearl' || w.gemShape === 'bomb';
    const mat = new MeshStandardMaterial({
      color: 0xffffff, emissive: new Color(w.palette.crystalColor).multiplyScalar(0.3), emissiveIntensity: 1,
      roughness: smooth ? 0.25 : 0.08, metalness: w.gemShape === 'pearl' ? 0.35 : 0.15, flatShading: !smooth,
    });
    disp.push(geo, mat);
    const m = new InstancedMesh(geo, mat, max); m.frustumCulled = false; m.count = 0; m.visible = false; parent.add(m);
    return m;
  });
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
  const halos = new InstancedMesh(haloGeo, haloMat, max + 2);
  const beamGeo = new CylinderGeometry(0.5, 1, 1, 10, 1, true); beamGeo.translate(0, 0.5, 0);
  const beamMat = new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.16, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
  const beams = new InstancedMesh(beamGeo, beamMat, max);
  const tGeo = new CylinderGeometry(1, 1, 1, 6, 1, true); tGeo.translate(0, 0.5, 0);
  const tMat = new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
  const tethers = new InstancedMesh(tGeo, tMat, 4);
  disp.push(haloGeo, haloMat, beamGeo, beamMat, tGeo, tMat);
  const white = new Color(1, 1, 1);
  for (const m of [...gems, halos, beams, tethers]) { m.frustumCulled = false; m.count = 0; for (let i = 0; i < m.instanceMatrix.count; i++) m.setColorAt(i, white); parent.add(m); }
  halos.renderOrder = 6; beams.renderOrder = 5; tethers.renderOrder = 6;
  const _m = new Matrix4(), _q = new Quaternion(), _p = new Vector3(), _s = new Vector3(), _c = new Color(), _e = new Euler(), _d = new Vector3(), _y = new Vector3(0, 1, 0);
  let cur = 0, n = 0, nh = 0, nb = 0, nt = 0, warm = 3;
  return {
    setWorld(i) { cur = i; gems.forEach((g, k) => { g.visible = k === i; }); },
    begin() { n = 0; nh = 0; nb = 0; nt = 0; },
    // p: centre; spin: radians about y; tilt; size: scale (1 = CRYSTAL_R); color; glow 0..1+; lock 0..1 (magnetic halo)
    draw(p, spin, tilt, size, color, glow, lock = 0) {
      const g = gems[cur];
      if (n >= max) return;
      _q.setFromEuler(_e.set(tilt, spin, tilt * 0.5));
      _s.setScalar(CRYSTAL_R * size); g.setMatrixAt(n, _m.compose(p, _q, _s));
      g.setColorAt(n, _c.copy(color).multiplyScalar(0.7 + 0.5 * Math.min(1, glow)));
      n++;
      if (nh >= max + 2) return;
      _q.identity(); _s.setScalar(CRYSTAL_R * size * (1.45 + 0.25 * glow + 0.8 * lock)); halos.setMatrixAt(nh, _m.compose(p, _q, _s));
      halos.setColorAt(nh, _c.copy(color).multiplyScalar(0.6 + 0.6 * glow + 0.5 * lock)); nh++;
    },
    // a light beam from the floor point (x, y0, z) up to height y1
    beam(x, y0, z, y1, color, k) {
      if (nb >= max) return;
      _p.set(x, y0, z); _q.identity(); _s.set(0.05, Math.max(0.01, y1 - y0), 0.05);
      beams.setMatrixAt(nb, _m.compose(_p, _q, _s)); beams.setColorAt(nb, _c.copy(color).multiplyScalar(k)); nb++;
    },
    // a thin glowing line from a to b
    tether(a, b, color, k) {
      if (nt >= 4) return;
      _d.subVectors(b, a); const L = _d.length(); if (L < 1e-3) return;
      _q.setFromUnitVectors(_y, _d.multiplyScalar(1 / L)); _s.set(0.004, L, 0.004);
      tethers.setMatrixAt(nt, _m.compose(a, _q, _s)); tethers.setColorAt(nt, _c.copy(color).multiplyScalar(k)); nt++;
    },
    end() {
      const g = gems[cur];
      // warm-up: every world's gem draws once (tiny) so its shader compiles now
      if (warm > 0) {
        warm--;
        gems.forEach((o, k) => {
          if (k === cur) return;
          o.visible = warm > 0; o.count = 1; o.setMatrixAt(0, _m.makeScale(1e-5, 1e-5, 1e-5)); o.instanceMatrix.needsUpdate = true;
        });
      }
      g.count = n; halos.count = nh; beams.count = nb; tethers.count = nt;
      for (const m of [g, halos, beams, tethers]) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; m.visible = m.count > 0; }
    },
    dispose() {
      for (const m of [...gems, halos, beams, tethers]) { m.removeFromParent(); m.dispose(); }
      for (const d of disp) d.dispose();
    },
  };
}

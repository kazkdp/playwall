// Slingshot Smash floating sky-plinth (Kas 2026-12-10, replaces the platform GLBs): a crisp, procedural
// "castle in the sky" platform the fort stands on. Wall-local; the deck top is exactly at deckY.
//   1 draw call  deck slab        chamfered stone, Kas's dark mossy flagstones (platform_top_albedo), metric UVs
//   1 draw call  rock underside   stepped, tapering crag (platform_rock_albedo), cylindrical metric UVs,
//                                 darker towards the tip, warm glow baked round the amber core
//   1 draw call  timber corbels   dark walnut beams and struts (fort-kit wood_albedo, tinted)
//   1 draw call  amber core       small glowing crystal under the front of the deck (pulses)
//   1 draw call  pebbles          4 tiny rocks bobbing under the tip (visual only)
// ~420 triangles. Nothing here moves the physics deck (game.js keeps one static box collider): the
// floating is sold by the pebbles and the core alone.
import {
  Group, IcosahedronGeometry, InstancedMesh,
  Matrix4, Mesh, MeshStandardMaterial, OctahedronGeometry, Quaternion, RepeatWrapping, SRGBColorSpace,
  ShaderMaterial, TextureLoader, Vector3, AdditiveBlending,
} from '@iwsdk/core';
import { createChamferBoxGeometry } from './materials.js';
import { PLINTH, createRockGeometry, createTimberGeometry, hash } from './plinth-geometry.js';

const TEX_URLS = import.meta.glob('./assets/plinth/*.webp', { eager: true, query: '?url', import: 'default' });
const WOOD_URLS = import.meta.glob('./assets/fort-kit/wood_albedo.webp', { eager: true, query: '?url', import: 'default' });

export function createPlinth({ parent, deckY, fortressZ, clipMat, renderOrder = 0 }) {
  const root = new Group();
  root.position.set(0, deckY, fortressZ);
  parent.add(root);
  const geos = []; const mats = []; const texs = [];
  const regG = (g) => { geos.push(g); return g; };
  const regM = (m) => { mats.push(clipMat(m)); return m; };

  // ---- textures ----
  const loader = new TextureLoader();
  let pending = 0;
  function tex(url, tint = false) {
    if (!url || typeof document === 'undefined') return null;
    pending++;
    const done = () => { pending--; };
    const t = loader.load(url, done, undefined, done);
    t.colorSpace = SRGBColorSpace;
    t.wrapS = RepeatWrapping; t.wrapT = RepeatWrapping;
    t.anisotropy = 8;
    texs.push(t);
    return t;
  }
  const topMap = tex(TEX_URLS['./assets/plinth/platform_top_albedo.webp']);
  const rockMap = tex(TEX_URLS['./assets/plinth/platform_rock_albedo.webp']);
  const woodMap = tex(WOOD_URLS['./assets/fort-kit/wood_albedo.webp']);
  if (woodMap) { woodMap.center.set(0.5, 0.5); woodMap.rotation = Math.PI / 2; }

  // soft Fresnel rim so the plinth reads against the night sky
  const rim = (k) => (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <dithering_fragment>', `
      float _rim = pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 3.0);
      gl_FragColor.rgb += vec3(0.62, 0.72, 1.0) * (_rim * ${k.toFixed(2)});
      #include <dithering_fragment>`);
  };
  const stdMat = (opts, k, key) => {
    const m = regM(new MeshStandardMaterial({ metalness: 0, roughness: 0.94, envMapIntensity: 0.5, ...opts }));
    m.onBeforeCompile = rim(k);
    m.customProgramCacheKey = () => `slingshot_plinth_${key}`;
    return m;
  };

  // ---- deck slab ----
  const { slab } = PLINTH;
  const slabGeo = regG(createChamferBoxGeometry(slab.w, slab.h, slab.d, 0.022, 1, 1 / PLINTH.topTile, false));
  const slabMat = stdMat({ map: topMap, vertexColors: true, color: 0xd8d4cc }, 0.14, 'slab');
  const slabMesh = new Mesh(slabGeo, slabMat);
  slabMesh.position.y = -slab.h / 2;

  // ---- rock underside ----
  const rockGeo = regG(createRockGeometry());
  const rockMat = stdMat({ map: rockMap, vertexColors: true, color: 0xc4c8d4 }, 0.22, 'rock');
  const rockMesh = new Mesh(rockGeo, rockMat);

  // ---- timber corbels ----
  const woodGeo = regG(createTimberGeometry());
  const woodMat = stdMat({ map: woodMap, color: 0x6a4a34, roughness: 0.85 }, 0.1, 'wood');
  const woodMesh = new Mesh(woodGeo, woodMat);

  // ---- amber core crystal (glows, pulses; no lights) ----
  const { core } = PLINTH;
  const coreGeo = regG(new OctahedronGeometry(core.r, 0).scale(0.8, 1.5, 0.8));
  const coreMat = regM(new ShaderMaterial({
    uniforms: { uT: { value: 0 } },
    transparent: true, depthWrite: true, blending: AdditiveBlending,
    vertexShader: `varying vec3 vN; varying vec3 vV;
      void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uT; varying vec3 vN; varying vec3 vV;
      void main() {
        float f = 1.0 - abs(dot(normalize(vN), normalize(vV)));
        float pulse = 0.82 + 0.18 * sin(uT * 2.1);
        vec3 c = mix(vec3(1.0, 0.62, 0.2), vec3(1.0, 0.92, 0.6), 1.0 - f) * pulse * 1.3;
        gl_FragColor = vec4(c, 1.0);
      }`,
  }));
  const coreMesh = new Mesh(coreGeo, coreMat);
  coreMesh.position.set(core.x, core.y, core.z);

  // ---- pebbles bobbing under the tip ----
  const PEBBLES = 4;
  const pebbleGeo = regG(new IcosahedronGeometry(1, 0));
  const pebbleMat = stdMat({ map: rockMap, color: 0x8a90a0 }, 0.25, 'pebble');
  const pebbles = new InstancedMesh(pebbleGeo, pebbleMat, PEBBLES);
  pebbles.frustumCulled = false;
  const pebbleSeeds = Array.from({ length: PEBBLES }, (_, i) => ({
    x: (hash(i * 3.1) - 0.5) * 0.5, y: -1.16 - hash(i * 5.7) * 0.32, z: (hash(i * 9.3) - 0.5) * 0.22,
    s: 0.025 + hash(i * 2.2) * 0.03, ph: hash(i * 4.4) * 6.28, sp: 0.6 + hash(i * 7.7) * 0.5,
  }));

  for (const m of [slabMesh, rockMesh, woodMesh, coreMesh, pebbles]) {
    m.renderOrder = renderOrder;
    root.add(m);
  }

  const _m = new Matrix4(); const _p = new Vector3(); const _q = new Quaternion(); const _s = new Vector3();
  function update(dt, time) {
    coreMat.uniforms.uT.value = time;
    for (let i = 0; i < PEBBLES; i++) {
      const p = pebbleSeeds[i];
      _p.set(p.x + Math.sin(time * 0.3 * p.sp + p.ph) * 0.02, p.y + Math.sin(time * p.sp + p.ph) * 0.035, p.z);
      _q.setFromAxisAngle(_s.set(0.3, 1, 0.2).normalize(), time * 0.25 * p.sp + p.ph);
      _s.setScalar(p.s);
      _m.compose(_p, _q, _s);
      pebbles.setMatrixAt(i, _m);
    }
    pebbles.instanceMatrix.needsUpdate = true;
  }
  update(0, 0);

  function setEnvironment(t) {
    for (const m of [slabMat, rockMat, woodMat, pebbleMat]) {
      const had = Boolean(m.envMap);
      m.envMap = t;
      if (!had) m.needsUpdate = true;
    }
  }

  function dispose() {
    root.removeFromParent();
    pebbles.dispose();
    for (const g of geos) g.dispose();
    for (const m of mats) m.dispose();
    for (const t of texs) t.dispose();
  }

  // triangles drawn: each geometry once, the pebble shape once per instance
  const trisOf = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
  const triCount = Math.round(geos.reduce((n, g) => n + trisOf(g) * (g === pebbleGeo ? PEBBLES : 1), 0));

  return {
    root, update, setEnvironment, dispose, triCount,
    materials: mats,
    get ready() { return pending <= 0; },
  };
}

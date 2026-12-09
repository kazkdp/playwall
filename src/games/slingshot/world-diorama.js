// Slingshot Smash sky world: everything behind the fortress is real 3D, drawn only inside the
// game's own portal stencil (see diorama.js), so true stereo depth with nothing painted.
//   1 draw call  sky dome     (branch-free gradient shader + off-centre sun disc + blast tint)
//   1 draw call  clouds       (InstancedMesh, chunky faceted puffs, upper sky band + abyss band)
//   1 draw call  islets       (InstancedMesh, small floating rocks in the far outer thirds)
//   1 draw call  motes        (InstancedMesh, pollen / dust / embers / snow / stardust)
//   1 draw call  birds        (InstancedMesh, only while a blast startles them)
// A small PMREM environment is rendered from the sky once per world so the island and crystals
// pick up sky highlights. World swaps only change uniforms / vertex colours: no shader compiles.
import {
  AdditiveBlending,
  BackSide,
  BufferGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  Euler,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  PMREMGenerator,
  PlaneGeometry,
  Quaternion,
  SRGBColorSpace,
  Scene,
  ShaderMaterial,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  Vector3,
} from '@iwsdk/core';

import {
  FORTRESS_Z,
  SKY_LAYOUT,
  WORLD_DEFS,
  computeCloudLayout,
  buildRockMass,
  computeIsletLayout,
  viewHalfWidth,
  worldTheme,
} from './world-config.js';

export const WORLD_CATALOG = Object.freeze(WORLD_DEFS.map(def => Object.freeze({ ...def, theme: worldTheme(def) })));

const _mat4 = new Matrix4();
const _pos = new Vector3();
const _quat = new Quaternion();
const _euler = new Euler();
const _scale = new Vector3();
const _tmpCol = new Color();

// ---------------------------------------------------------------- geometry builders

/** Non-indexed geometry from flat arrays; flat (face) normals. */
function toGeometry(pos, extra = {}) {
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  for (const [name, [arr, size]] of Object.entries(extra)) g.setAttribute(name, new Float32BufferAttribute(arr, size));
  g.computeVertexNormals(); // non-indexed => face normals => faceted look
  g.computeBoundingSphere();
  return g;
}

/**
 * Chunky low-poly cloud: 6 squashed icosahedron puffs with a flattened base.
 * aTone = 0 underside .. 1 sunlit top (per vertex, so the shading is a soft gradient).
 */
export function createCloudGeometry() {
  const puffs = [
    [0, 0.05, 0, 0.62], [0.62, -0.02, 0.08, 0.48], [-0.6, -0.04, -0.05, 0.46],
    [0.24, 0.34, -0.06, 0.44], [-0.28, 0.28, 0.1, 0.40], [1.05, -0.1, -0.04, 0.30],
  ];
  const pos = [];
  for (let p = 0; p < puffs.length; p++) {
    const [px, py, pz, r] = puffs[p];
    const ico = new IcosahedronGeometry(r, 0);
    const src = ico.attributes.position; // polyhedra are already non-indexed
    for (let i = 0; i < src.count; i++) {
      const j = 0.92 + 0.12 * Math.abs(Math.sin(i * 7.31 + p * 3.7));
      pos.push(px + src.getX(i) * j * 1.08, Math.max(-0.2, py + src.getY(i) * j * 0.78), pz + src.getZ(i) * j * 0.86);
    }
    ico.dispose();
  }
  let minY = Infinity; let maxY = -Infinity;
  for (let i = 1; i < pos.length; i += 3) { minY = Math.min(minY, pos[i]); maxY = Math.max(maxY, pos[i]); }
  const tone = new Float32Array(pos.length / 3);
  for (let i = 0; i < tone.length; i++) tone[i] = (pos[i * 3 + 1] - minY) / (maxY - minY);
  const ao = new Float32Array(tone.length).fill(1);
  return toGeometry(pos, { aTone: [tone, 1], aAo: [ao, 1] });
}

function createIsletGeometry() {
  const rings = [
    { y: 0.0, inset: -0.06, tone: 1.0 },
    { y: -0.12, inset: -0.04, tone: 1.0 },
    { y: -0.18, inset: 0.05, tone: 0.42 },
    { y: -0.55, inset: 0.30, tone: 0.30 },
    { y: -0.95, inset: 0.58, tone: 0.16 },
  ];
  const m = buildRockMass({ hx: 1.0, hz: 0.78, rings, tipY: -1.35, sides: 12, top: { y: 0.05, tone: 1.0 }, seed: 3 });
  return toGeometry(m.pos, { aTone: [m.tone, 1], aAo: [m.ao, 1] });
}

function createBirdSilhouetteGeometry() {
  const shape = new Shape();
  shape.moveTo(0, 0.018);
  shape.quadraticCurveTo(0.052, 0.058, 0.115, 0.028);
  shape.quadraticCurveTo(0.058, 0.022, 0, -0.012);
  shape.quadraticCurveTo(-0.058, 0.022, -0.115, 0.028);
  shape.quadraticCurveTo(-0.052, 0.058, 0, 0.018);
  return new ShapeGeometry(shape, 5);
}

function createPollenSpriteTexture() {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  g.addColorStop(0.32, 'rgba(255, 250, 230, 0.78)');
  g.addColorStop(0.7, 'rgba(255, 240, 210, 0.18)');
  g.addColorStop(1.0, 'rgba(255, 235, 195, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// ---------------------------------------------------------------- shaders

const SKY_VERT = `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const SKY_FRAG = `
  uniform vec3 uZenith;
  uniform vec3 uMid;
  uniform vec3 uFog;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform float uSunSize;
  uniform vec3 uFlash;
  varying vec3 vDir;
  void main() {
    vec3 d = normalize(vDir);
    float h = d.y;
    // 3 stops: chasm mist -> clean pastel band behind the fortress -> rich zenith
    vec3 col = mix(uFog, uMid, smoothstep(-0.30, 0.04, h));
    col = mix(col, uZenith, smoothstep(0.10, 0.70, h));
    // thin bright haze line right at the horizon
    col = mix(col, uFog, (1.0 - smoothstep(0.0, 0.07, abs(h - 0.02))) * 0.35);
    float s = max(dot(d, normalize(uSunDir)), 0.0);
    float disc = smoothstep(1.0 - 0.0016 * uSunSize, 1.0 - 0.0010 * uSunSize, s);
    float halo = pow(s, 90.0 / uSunSize) * 0.45 + pow(s, 9.0) * 0.16;
    col += uSunColor * (disc * 1.25 + halo);
    // brief warm wash when something explodes
    col += uFlash * (0.10 + 0.25 * smoothstep(-0.2, 0.5, h));
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// Clouds & islets: cheap unlit-plus-sun shading, palette by aTone, fog by distance & depth below deck.
const PROP_VERT = `
  attribute float aTone;
  attribute float aAo;
  varying float vTone;
  varying float vAo;
  varying vec3 vN;
  varying float vDist;
  varying float vLocalY;
  void main() {
    vec4 lp = instanceMatrix * vec4(position, 1.0);
    vN = normalize(mat3(instanceMatrix) * normal);
    vTone = aTone;
    vAo = aAo;
    vLocalY = lp.y;
    vec4 mv = modelViewMatrix * lp;
    vDist = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;
const PROP_FRAG = `
  uniform vec3 uC0;
  uniform vec3 uC1;
  uniform vec3 uC2;
  uniform vec3 uFog;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform vec3 uFlash;
  uniform float uDeckY;
  uniform float uFogFar;
  uniform float uFogMax;
  varying float vTone;
  varying float vAo;
  varying vec3 vN;
  varying float vDist;
  varying float vLocalY;
  void main() {
    vec3 base = mix(uC0, uC1, clamp(vTone * 2.0, 0.0, 1.0));
    base = mix(base, uC2, clamp(vTone * 2.0 - 1.0, 0.0, 1.0));
    vec3 n = normalize(vN);
    float sun = max(dot(n, normalize(uSunDir)), 0.0);
    vec3 col = base * (0.70 + 0.18 * n.y) * vAo + base * uSunColor * sun * 0.32;
    col += uFlash * 0.12;
    float fog = smoothstep(4.0, uFogFar, vDist) * uFogMax;
    fog += clamp((uDeckY - vLocalY) / 6.0, 0.0, 1.0) * 0.45; // abyss mist
    col = mix(col, uFog, clamp(fog, 0.0, 0.92));
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// ---------------------------------------------------------------- world

export function createWorldDiorama({
  PW,
  PH,
  parent,
  deckY,
  clipMat,
  renderer = null,
  useDepthWindow = false,
}) {
  const root = new Group();
  parent.add(root);

  const ownedGeos = [];
  const ownedMats = [];
  const ownedTexs = [];
  const regG = g => { ownedGeos.push(g); return g; };
  const regM = m => { ownedMats.push(m); return m; };
  const regT = t => { if (t) ownedTexs.push(t); return t; };

  const orderSky = useDepthWindow ? 2 : -15;
  const orderFar = useDepthWindow ? 3 : -12;
  const orderMotes = useDepthWindow ? 7 : 3;
  const orderBirds = useDepthWindow ? 4 : -7;

  // Shared uniforms (one object per value so a world swap is a few .copy() calls)
  const U = {
    zenith: { value: new Color() },
    mid: { value: new Color() },
    fog: { value: new Color() },
    sunDir: { value: new Vector3(0.34, 0.3, -0.89) },
    sunColor: { value: new Color() },
    sunSize: { value: 1 },
    flash: { value: new Color(0, 0, 0) },
    deckY: { value: deckY },
  };

  // ---- Sky dome ----
  const skyGeo = regG(new SphereGeometry(SKY_LAYOUT.domeRadius, 32, 16));
  const skyUniforms = {
    uZenith: U.zenith, uMid: U.mid, uFog: U.fog, uSunDir: U.sunDir,
    uSunColor: U.sunColor, uSunSize: U.sunSize, uFlash: U.flash,
  };
  const skyMat = clipMat(regM(new ShaderMaterial({
    uniforms: skyUniforms, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG,
    side: BackSide, depthWrite: false, depthTest: true,
  })));
  const skyMesh = new Mesh(skyGeo, skyMat);
  skyMesh.position.set(0, deckY, FORTRESS_Z);
  skyMesh.renderOrder = orderSky;
  skyMesh.frustumCulled = false;
  root.add(skyMesh);

  // ---- Clouds (1 InstancedMesh, two depth bands) ----
  const cloudUniforms = {
    uC0: { value: new Color() }, uC1: { value: new Color() }, uC2: { value: new Color() },
    uFog: U.fog, uSunDir: U.sunDir, uSunColor: U.sunColor, uFlash: U.flash, uDeckY: U.deckY,
    uFogFar: { value: 34 }, uFogMax: { value: 0.42 },
  };
  const cloudMat = clipMat(regM(new ShaderMaterial({
    uniforms: cloudUniforms, vertexShader: PROP_VERT, fragmentShader: PROP_FRAG,
  })));
  const cloudGeo = regG(createCloudGeometry());
  const cloudSpecs = computeCloudLayout(PW, PH, deckY);
  const clouds = new InstancedMesh(cloudGeo, cloudMat, cloudSpecs.length);
  clouds.frustumCulled = false;
  clouds.renderOrder = orderFar;
  root.add(clouds);
  const cloudYaw = cloudSpecs.map((c, i) => (i * 0.9) % 0.6 - 0.3);
  const cloudWrap = cloudSpecs.map(c => viewHalfWidth(c.z, PW) * 1.1 + c.scale);

  // ---- Distant islets (1 InstancedMesh) ----
  const isletUniforms = {
    uC0: { value: new Color() }, uC1: { value: new Color() }, uC2: { value: new Color() },
    uFog: U.fog, uSunDir: U.sunDir, uSunColor: U.sunColor, uFlash: U.flash, uDeckY: U.deckY,
    uFogFar: { value: 30 }, uFogMax: { value: 0.55 },
  };
  const isletMat = clipMat(regM(new ShaderMaterial({
    uniforms: isletUniforms, vertexShader: PROP_VERT, fragmentShader: PROP_FRAG,
  })));
  const isletGeo = regG(createIsletGeometry());
  const isletSpecs = computeIsletLayout(PW, PH, deckY);
  const islets = new InstancedMesh(isletGeo, isletMat, isletSpecs.length);
  islets.frustumCulled = false;
  islets.renderOrder = orderFar;
  root.add(islets);

  // ---- Motes ----
  const MOTE_COUNT = 34;
  const pollenTex = regT(createPollenSpriteTexture());
  const moteGeo = regG(new PlaneGeometry(0.028, 0.028));
  const moteUniforms = { uMap: { value: pollenTex }, uColor: { value: new Color(0xfff4cf) } };
  const moteMat = clipMat(regM(new ShaderMaterial({
    uniforms: moteUniforms,
    side: DoubleSide,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: AdditiveBlending,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        vec4 t = texture2D(uMap, vUv);
        gl_FragColor = vec4(uColor * t.rgb, t.a * 0.78);
      }
    `,
  })));
  const motesMesh = new InstancedMesh(moteGeo, moteMat, MOTE_COUNT);
  motesMesh.frustumCulled = false;
  motesMesh.renderOrder = orderMotes;
  root.add(motesMesh);
  const moteSeeds = [];
  for (let i = 0; i < MOTE_COUNT; i++) {
    const nearFortress = i < 10;
    const z = nearFortress ? -0.85 - ((i * 0.21) % 0.95) : -2.10 - ((i * 0.47) % 2.40);
    moteSeeds.push({
      bx: (((i * 0.6180339) % 1) - 0.5) * Math.max(2.6, PW * 1.85),
      by: deckY + 0.14 + (((i * 0.4142135) % 1) * (PH * 1.25)),
      bz: z,
      driftX: 0.048 + (i % 5) * 0.012,
      bobAmp: 0.04 + (i % 4) * 0.018,
      phase: i * 1.73,
      size: 0.65 + (i % 5) * 0.24,
    });
  }

  // ---- Birds startled by big blasts ----
  const BIRD_COUNT = 5;
  const birdGeo = regG(createBirdSilhouetteGeometry());
  const birdMat = clipMat(regM(new ShaderMaterial({
    uniforms: { uColor: { value: new Color(0x3a4050) }, uOpacity: { value: 0.85 } },
    side: DoubleSide,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    vertexShader: `
      void main() {
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      void main() { gl_FragColor = vec4(uColor, uOpacity); }
    `,
  })));
  const birdsMesh = new InstancedMesh(birdGeo, birdMat, BIRD_COUNT);
  birdsMesh.frustumCulled = false;
  birdsMesh.visible = false;
  birdsMesh.renderOrder = orderBirds;
  root.add(birdsMesh);
  const birds = [];
  for (let i = 0; i < BIRD_COUNT; i++) {
    birds.push({
      active: false, age: 0, life: 2.8, x: -2.2, y: deckY + 0.55, z: -5.80,
      vx: 0.85, vy: 0.45, flapPhase: i * 1.35, flapFreq: 13.5 + i * 1.4, scale: 0.85 + (i % 3) * 0.22,
    });
  }

  // ---- PMREM environment from the sky (once per world) ----
  const envScene = new Scene();
  const envSkyMat = regM(new ShaderMaterial({
    uniforms: skyUniforms, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: BackSide, depthWrite: false,
  }));
  envScene.add(new Mesh(skyGeo, envSkyMat));
  let pmrem = null;
  let envTarget = null;
  const envListeners = [];
  function rebuildEnvironment() {
    if (!renderer) return;
    try {
      if (!pmrem) pmrem = new PMREMGenerator(renderer);
      const next = pmrem.fromScene(envScene, 0, 0.1, 100, { size: 64 });
      const old = envTarget;
      envTarget = next;
      for (let i = 0; i < envListeners.length; i++) envListeners[i](next.texture);
      if (old) old.dispose();
    } catch (err) {
      console.warn('Slingshot Smash: sky environment map skipped', err);
    }
  }
  function onEnvironment(fn) {
    envListeners.push(fn);
    if (envTarget) fn(envTarget.texture);
  }

  // ---- Blast flashes (sky + clouds pick up a warm wash) ----
  const flashState = [
    { r: 0, g: 0, b: 0, intensity: 0 },
    { r: 0, g: 0, b: 0, intensity: 0 },
  ];
  let flashCursor = 0;
  let gustStrength = 0;

  function setProjectileLight() { /* the painted layers used this; the 3D sky needs nothing per shot */ }
  function clearProjectileLight() {}

  function triggerBounceFlash(x, y, z, colorHex = 0xff9a36, intensity = 2.4) {
    const f = flashState[flashCursor];
    flashCursor = (flashCursor + 1) % 2;
    _tmpCol.setHex(colorHex);
    f.r = _tmpCol.r; f.g = _tmpCol.g; f.b = _tmpCol.b;
    f.intensity = Math.max(f.intensity, intensity);
  }

  function triggerImpactGust(strength = 0.85) {
    const s = Math.max(0.25, Math.min(1.0, Number(strength) || 0.8));
    gustStrength = Math.max(gustStrength, s);
    let anyActive = false;
    for (let i = 0; i < BIRD_COUNT; i++) {
      const b = birds[i];
      if (b.active && b.age < 0.7) { anyActive = true; continue; }
      b.active = true;
      b.age = -i * 0.08;
      b.life = 2.6 + (i % 3) * 0.35;
      b.x = -2.10 - (i * 0.22) + (Math.random() - 0.5) * 0.16;
      b.y = deckY + 0.52 + (i % 3) * 0.14;
      b.z = -5.60 - (i % 3) * 0.24;
      b.vx = 0.88 + (i % 3) * 0.18 + Math.random() * 0.14;
      b.vy = 0.52 + (i % 2) * 0.14 + Math.random() * 0.10;
      b.flapPhase = i * 1.4;
      anyActive = true;
    }
    birdsMesh.visible = anyActive;
  }

  // ---- World switching: uniforms only ----
  let activeWorld = WORLD_CATALOG[0];
  const worldListeners = [];
  function applyWorldDef(def) {
    U.zenith.value.setHex(def.sky.zenith);
    U.mid.value.setHex(def.sky.mid);
    U.fog.value.setHex(def.sky.fog);
    U.sunDir.value.set(def.sun.dir[0], def.sun.dir[1], def.sun.dir[2]).normalize();
    U.sunColor.value.setHex(def.sun.color);
    U.sunSize.value = def.sun.size;
    cloudUniforms.uC0.value.setHex(def.cloud.under);
    cloudUniforms.uC1.value.setHex(def.cloud.mid);
    cloudUniforms.uC2.value.setHex(def.cloud.top);
    isletUniforms.uC0.value.setHex(def.rock.dark);
    isletUniforms.uC1.value.setHex(def.rock.light);
    isletUniforms.uC2.value.setHex(def.rock.cap);
    moteUniforms.uColor.value.setHex(def.particleColor ?? 0xfff4cf);
    birdMat.uniforms.uColor.value.setHex(def.particleMode === 'embers' ? 0x2a2030 : 0x3a4050);
    for (let i = 0; i < worldListeners.length; i++) worldListeners[i](def);
    rebuildEnvironment();
  }
  applyWorldDef(activeWorld);

  function setWorld(worldId) {
    const target = WORLD_CATALOG.find(w => w.id === worldId);
    if (!target) return false;
    if (target !== activeWorld) {
      activeWorld = target;
      applyWorldDef(target);
    }
    return true;
  }
  function onWorldChange(fn) {
    worldListeners.push(fn);
    fn(activeWorld);
  }

  function applyMood() { /* palette now comes entirely from the world preset */ }

  // ---- Per-frame (no allocations) ----
  function update(dt, time) {
    if (gustStrength > 0) gustStrength = Math.max(0, gustStrength - dt / 0.8);
    const gustPulse = gustStrength * gustStrength;

    const decay = Math.exp(-dt * 4.6);
    let fr = 0; let fg = 0; let fb = 0;
    for (let i = 0; i < 2; i++) {
      const f = flashState[i];
      if (f.intensity > 0.003) f.intensity *= decay; else f.intensity = 0;
      fr += f.r * f.intensity; fg += f.g * f.intensity; fb += f.b * f.intensity;
    }
    U.flash.value.setRGB(fr * 0.18, fg * 0.18, fb * 0.18);

    // clouds
    for (let i = 0; i < cloudSpecs.length; i++) {
      const c = cloudSpecs[i];
      let x;
      if (c.band === 'upper') {
        x = c.x + Math.sin(time * c.speed * 0.25 + c.phase) * 0.9 + gustPulse * 0.2;
      } else {
        const w = cloudWrap[i];
        x = ((((c.x + time * c.speed + w) % (2 * w)) + 2 * w) % (2 * w)) - w;
      }
      _pos.set(x, c.y + Math.sin(time * 0.21 + c.phase) * 0.08, c.z);
      _euler.set(0, cloudYaw[i], 0);
      _quat.setFromEuler(_euler);
      _scale.set(c.scale, c.scale, c.scale);
      _mat4.compose(_pos, _quat, _scale);
      clouds.setMatrixAt(i, _mat4);
    }
    clouds.instanceMatrix.needsUpdate = true;

    // islets bob on slow out-of-phase waves
    for (let i = 0; i < isletSpecs.length; i++) {
      const s = isletSpecs[i];
      _pos.set(s.x, s.y + Math.sin(time * 0.35 + s.phase) * s.bob, s.z);
      _euler.set(0, s.spin + Math.sin(time * 0.05 + s.phase) * 0.1, 0);
      _quat.setFromEuler(_euler);
      _scale.set(s.scale, s.scale, s.scale);
      _mat4.compose(_pos, _quat, _scale);
      islets.setMatrixAt(i, _mat4);
    }
    islets.instanceMatrix.needsUpdate = true;

    // motes
    const mode = activeWorld.theme.particleStyle;
    const spanX = Math.max(2.6, PW * 1.85);
    const halfSpanX = spanX * 0.5;
    const spanY = PH * 1.35;
    for (let i = 0; i < MOTE_COUNT; i++) {
      const m = moteSeeds[i];
      let rawX = m.bx + time * m.driftX + gustPulse * 0.24;
      let y = m.by + Math.sin(time * 0.65 + m.phase) * m.bobAmp;
      let pulse = m.size * (0.82 + 0.26 * Math.sin(time * 1.9 + m.phase));
      if (mode === 'snow') {
        rawX = m.bx + Math.sin(time * 0.9 + m.phase) * 0.16;
        const fall = ((m.by - deckY - time * (0.09 + (i % 4) * 0.02)) % spanY + spanY) % spanY;
        y = deckY + 0.06 + fall;
      } else if (mode === 'embers') {
        rawX = m.bx + Math.sin(time * 0.45 + m.phase) * 0.24;
        const rise = ((m.by - deckY + time * (0.07 + (i % 3) * 0.02)) % spanY + spanY) % spanY;
        y = deckY + 0.08 + rise;
        pulse = m.size * (0.5 + 0.7 * Math.pow(0.5 + 0.5 * Math.sin(time * 3.6 + m.phase * 2), 2));
      } else if (mode === 'dust') {
        rawX = m.bx + time * (m.driftX * 1.5) + gustPulse * 0.34;
        y = m.by + Math.sin(time * 0.4 + m.phase) * m.bobAmp * 1.6;
        pulse = m.size * 0.8;
      }
      const wrappedX = ((((rawX + halfSpanX) % spanX) + spanX) % spanX) - halfSpanX;
      const z = m.bz + Math.sin(time * 0.40 + m.phase * 0.7) * 0.04;
      _pos.set(wrappedX, y, z);
      _quat.identity();
      _scale.set(pulse, pulse, 1);
      _mat4.compose(_pos, _quat, _scale);
      motesMesh.setMatrixAt(i, _mat4);
    }
    motesMesh.instanceMatrix.needsUpdate = true;

    // birds
    if (birdsMesh.visible) {
      let aliveCount = 0;
      for (let i = 0; i < BIRD_COUNT; i++) {
        const b = birds[i];
        if (b.active) b.age += dt;
        if (b.active && b.age >= b.life) b.active = false;
        if (!b.active || b.age < 0) {
          if (b.active) aliveCount++;
          _pos.set(b.x, b.active ? b.y : -10, b.z); _quat.identity(); _scale.set(0.0001, 0.0001, 0.0001);
          _mat4.compose(_pos, _quat, _scale);
          birdsMesh.setMatrixAt(i, _mat4);
          continue;
        }
        aliveCount++;
        const progress = b.age / b.life;
        b.x += b.vx * dt;
        b.y += (b.vy + Math.sin(b.age * 3.2 + b.flapPhase) * 0.10) * dt;
        const flapY = 0.45 + Math.abs(Math.sin(b.age * b.flapFreq + b.flapPhase)) * 0.95;
        const fade = progress > 0.72 ? Math.max(0.001, (1 - progress) / 0.28) : 1.0;
        const sc = b.scale * fade;
        _pos.set(b.x, b.y, b.z);
        _euler.set(0, 0, -0.14 + Math.sin(b.age * 4.5 + b.flapPhase) * 0.12);
        _quat.setFromEuler(_euler);
        _scale.set(sc, sc * flapY, 1);
        _mat4.compose(_pos, _quat, _scale);
        birdsMesh.setMatrixAt(i, _mat4);
      }
      birdsMesh.instanceMatrix.needsUpdate = true;
      if (aliveCount === 0) birdsMesh.visible = false;
    }
  }

  function dispose() {
    root.removeFromParent();
    clouds.dispose();
    islets.dispose();
    motesMesh.dispose();
    birdsMesh.dispose();
    for (const g of ownedGeos) g.dispose();
    for (const m of ownedMats) m.dispose();
    for (const t of ownedTexs) t.dispose();
    if (envTarget) envTarget.dispose();
    envTarget = null;
    if (pmrem) pmrem.dispose();
    pmrem = null;
    envListeners.length = 0;
    worldListeners.length = 0;
  }

  const triCount = Math.round(
    skyGeo.index.count / 3
    + cloudSpecs.length * cloudGeo.attributes.position.count / 3
    + isletSpecs.length * isletGeo.attributes.position.count / 3,
  );

  return {
    root,
    worldIds: WORLD_CATALOG.map(w => w.id),
    triCount,
    get activeWorldId() { return activeWorld.id; },
    get activeWorldDef() { return activeWorld; },
    get activeTheme() { return activeWorld.theme; },
    get envMap() { return envTarget?.texture ?? null; },
    get gustStrength() { return gustStrength; },
    get birdsActive() { return birdsMesh.visible; },
    setWorld,
    onWorldChange,
    onEnvironment,
    applyMood,
    setProjectileLight,
    clearProjectileLight,
    triggerBounceFlash,
    triggerImpactGust,
    update,
    dispose,
  };
}

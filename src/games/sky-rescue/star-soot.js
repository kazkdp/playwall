// star-soot.js (Kas's StarSoot.js, written with Gemini, 2026-12-05; only the import, the
// returned state/bodyPivot/squashRig, the per-pool cache and flatter, set-in eyes
// were changed for PlayWall) — Procedural Studio Ghibli–inspired Soot Sprite for Meta Quest 3 WebXR (Three.js)
// Real-world scale: ~0.18 m diameter, origin at bottom-center (0, 0, 0).
// Zero external .glb assets, zero EffectComposer/bloom, zero dynamic PointLights.

import * as THREE from '@iwsdk/core';

const CORE_RADIUS = 0.068;     // Inner jet-black core radius (m); + ~0.024 m fur => ~0.184 m outer diameter
const MAX_SHELLS = 16;         // Maximum instanced fur shells supported by the shared buffer
const BODY_CENTER_Y = 0.094;   // Core center height above ground origin (0, 0, 0)

export const CANDY_COLORS = {
  pink:     { base: 0xff77b7, glow: 0xffd6ec, label: 'Pastel Pink' },
  cyan:     { base: 0x26e6ff, glow: 0xc9fbff, label: 'Electric Cyan' },
  yellow:   { base: 0xffd84a, glow: 0xfff7c2, label: 'Buttercup Yellow' },
  mint:     { base: 0x56f0b0, glow: 0xcfffea, label: 'Mint Green' },
  lavender: { base: 0xb788ff, glow: 0xebdfff, label: 'Soft Lavender' },
};

/**
 * Live-tunable global fur parameters shared across all StarSoot instances.
 * Adjust directly or via setGlobalFurTuning() for real-time visual calibration.
 */
export const STAR_SOOT_TUNING = {
  furLength: 0.024,     // meters (default ~2.4 cm fluff)
  furThickness: 0.68,   // 0.30..0.95 strand fullness
  furDensity: 32.0,     // 3D object-space cellular frequency
};

export function setGlobalFurTuning({ furLength, furThickness, furDensity } = {}) {
  if (typeof furLength === 'number') STAR_SOOT_TUNING.furLength = THREE.MathUtils.clamp(furLength, 0.005, 0.055);
  if (typeof furThickness === 'number') STAR_SOOT_TUNING.furThickness = THREE.MathUtils.clamp(furThickness, 0.25, 1.0);
  if (typeof furDensity === 'number') STAR_SOOT_TUNING.furDensity = THREE.MathUtils.clamp(furDensity, 12.0, 64.0);
}

// ============================================================================
// Reusable scratch math objects (zero GC in hot update loop)
// ============================================================================
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _q1 = new THREE.Quaternion();
const _identityMat = new THREE.Matrix4();
const _worldDown = new THREE.Vector3(0, -1, 0);
const _defaultLightDir = new THREE.Vector3(0.45, 0.82, 0.36).normalize();

// ============================================================================
// Shared Resource Cache (geometries, shaders, materials, procedural textures)
// ============================================================================
// PlayWall: one cache per pool, so the wall's portal preview (whose materials the
// wall stencils to its portal) never shares materials with the game in the room.
const _pools = new Map();

function resolveCandyPreset(colorInput) {
  if (typeof colorInput === 'string' && CANDY_COLORS[colorInput]) {
    return CANDY_COLORS[colorInput];
  }
  const base = new THREE.Color(colorInput ?? CANDY_COLORS.pink.base);
  const glow = base.clone().lerp(new THREE.Color(0xffffff), 0.72);
  return { base: base.getHex(), glow: glow.getHex() };
}

function inflateBoundingSphere(geometry, radius, centerY = 0) {
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, centerY, 0), radius);
}

/**
 * Builds the shared shell-textured fur SphereGeometry with a static
 * InstancedBufferAttribute `aShellIdx` (0..15) so LOD changes never reallocate buffers.
 */
function buildFurGeometry() {
  const geo = new THREE.SphereGeometry(CORE_RADIUS, 28, 20);
  const indices = new Float32Array(MAX_SHELLS);
  for (let i = 0; i < MAX_SHELLS; i++) indices[i] = i;
  geo.setAttribute('aShellIdx', new THREE.InstancedBufferAttribute(indices, 1));
  inflateBoundingSphere(geo, CORE_RADIUS + 0.08);
  return geo;
}

/**
 * Builds ONE merged BufferGeometry containing both slightly asymmetrical cartoon eye domes
 * (left eye slightly larger/higher for hand-drawn Studio Ghibli charm).
 */
function buildDualEyesGeometry() {
  const eyeConfigs = [
    // Left eye: slightly larger & higher
    { side: -1.0, radius: 0.0205, pos: new THREE.Vector3(-0.0245, 0.0175, 0.0655), yaw: -0.24, pitch: -0.13 },
    // Right eye: slightly smaller & lower
    { side:  1.0, radius: 0.0188, pos: new THREE.Vector3( 0.0238, 0.0148, 0.0665), yaw:  0.23, pitch: -0.11 },
  ];

  const positions = [];
  const normals = [];
  const eyeUVs = [];
  const eyeCenters = [];
  const eyeSides = [];
  const indices = [];

  let vertexOffset = 0;
  const segW = 18;
  const segH = 12;

  for (const cfg of eyeConfigs) {
    const baseSphere = new THREE.SphereGeometry(cfg.radius, segW, segH, 0, Math.PI * 2, 0, Math.PI * 0.62);
    // Rotate sphere cap so +Y pole points along +Z (front of eye)
    baseSphere.rotateX(Math.PI * 0.5);
    // Flatten slightly into a proud glossy cartoon dome
    // PlayWall (Kas 20:42): flat discs set into the fur like a susuwatari's, not bulging domes
    baseSphere.scale(1.0, 1.04, 0.2);

    const rot = new THREE.Euler(cfg.pitch, cfg.yaw, 0, 'YXZ');
    const rotMat = new THREE.Matrix4().makeRotationFromEuler(rot);
    const normMat = new THREE.Matrix3().getNormalMatrix(rotMat);

    const posAttr = baseSphere.attributes.position;
    const normAttr = baseSphere.attributes.normal;
    const idxAttr = baseSphere.index;

    for (let i = 0; i < posAttr.count; i++) {
      const lx = posAttr.getX(i);
      const ly = posAttr.getY(i);
      const lz = posAttr.getZ(i);

      // Normalized [-1, 1] front-facing eye disk coordinates for crisp procedural pupil/squint shader
      const eu = lx / cfg.radius;
      const ev = ly / (cfg.radius * 1.04);

      _v1.set(lx, ly, lz).applyMatrix4(rotMat).add(cfg.pos);
      _v2.set(normAttr.getX(i), normAttr.getY(i), normAttr.getZ(i)).applyMatrix3(normMat).normalize();

      positions.push(_v1.x, _v1.y, _v1.z);
      normals.push(_v2.x, _v2.y, _v2.z);
      eyeUVs.push(eu, ev);
      eyeCenters.push(cfg.pos.x, cfg.pos.y, cfg.pos.z);
      eyeSides.push(cfg.side);
    }

    for (let i = 0; i < idxAttr.count; i++) {
      indices.push(idxAttr.getX(i) + vertexOffset);
    }

    vertexOffset += posAttr.count;
    baseSphere.dispose();
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('aEyeUV', new THREE.Float32BufferAttribute(eyeUVs, 2));
  geo.setAttribute('aEyeCenter', new THREE.Float32BufferAttribute(eyeCenters, 3));
  geo.setAttribute('aEyeSide', new THREE.Float32BufferAttribute(eyeSides, 1));
  geo.setIndex(indices);
  inflateBoundingSphere(geo, 0.14);
  return geo;
}

/**
 * Builds ONE merged BufferGeometry containing both soft rosy oval cheek blushes.
 */
function buildDualCheeksGeometry() {
  const cheekConfigs = [
    { pos: new THREE.Vector3(-0.043, -0.004, 0.072), yaw: -0.48, pitch: 0.08, roll:  0.14 },
    { pos: new THREE.Vector3( 0.043, -0.006, 0.072), yaw:  0.48, pitch: 0.08, roll: -0.14 },
  ];

  const positions = [];
  const uvs = [];
  const indices = [];
  let offset = 0;

  for (const cfg of cheekConfigs) {
    const plane = new THREE.PlaneGeometry(0.025, 0.0155, 1, 1);
    const mat = new THREE.Matrix4().compose(
      cfg.pos,
      new THREE.Quaternion().setFromEuler(new THREE.Euler(cfg.pitch, cfg.yaw, cfg.roll, 'YXZ')),
      new THREE.Vector3(1, 1, 1)
    );
    plane.applyMatrix4(mat);

    const p = plane.attributes.position;
    const u = plane.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      positions.push(p.getX(i), p.getY(i), p.getZ(i));
      uvs.push(u.getX(i), u.getY(i));
    }
    for (let i = 0; i < plane.index.count; i++) {
      indices.push(plane.index.getX(i) + offset);
    }
    offset += p.count;
    plane.dispose();
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  inflateBoundingSphere(geo, 0.14);
  return geo;
}

/**
 * Builds ONE merged BufferGeometry for BOTH long bendy cartoon noodle arms + rounded mitten paws.
 * Deformed cleanly in the vertex shader along two smooth cubic Bezier curves.
 */
function buildDualArmsGeometry() {
  const lengthSegs = 16;
  const radialSegs = 8;
  const capRings = 4;

  const positions = []; // (crossX, crossY, capForwardZ)
  const armInfos = [];  // (t in [0,1], side -1/+1)
  const indices = [];

  let vertexOffset = 0;

  for (const side of [-1.0, 1.0]) {
    // Tubular noodle shaft rings
    for (let i = 0; i <= lengthSegs; i++) {
      const t = i / lengthSegs;
      const r = THREE.MathUtils.lerp(0.0056, 0.0044, t);
      for (let j = 0; j <= radialSegs; j++) {
        const theta = (j / radialSegs) * Math.PI * 2;
        positions.push(Math.cos(theta) * r, Math.sin(theta) * r, 0.0);
        armInfos.push(t, side);
      }
    }

    // Rounded mitten paw cap extending from t = 1.0
    const pawR = 0.0076;
    for (let c = 1; c <= capRings; c++) {
      const phi = (c / capRings) * (Math.PI * 0.5);
      const ringR = Math.cos(phi) * pawR;
      const forwardZ = Math.sin(phi) * pawR * 1.15;
      for (let j = 0; j <= radialSegs; j++) {
        const theta = (j / radialSegs) * Math.PI * 2;
        positions.push(Math.cos(theta) * ringR, Math.sin(theta) * ringR, forwardZ);
        armInfos.push(1.0, side);
      }
    }

    const totalRings = lengthSegs + capRings;
    const stride = radialSegs + 1;
    for (let i = 0; i < totalRings; i++) {
      for (let j = 0; j < radialSegs; j++) {
        const a = vertexOffset + i * stride + j;
        const b = a + stride;
        const c = b + 1;
        const d = a + 1;
        indices.push(a, b, d, b, c, d);
      }
    }

    vertexOffset += (totalRings + 1) * stride;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('aArmInfo', new THREE.Float32BufferAttribute(armInfos, 2));
  geo.setIndex(indices);
  inflateBoundingSphere(geo, 0.22);
  return geo;
}

/**
 * Builds ONE merged BufferGeometry for both tiny stubby black feet at the bottom.
 */
function buildDualFeetGeometry() {
  const positions = [];
  const normals = [];
  const footSides = [];
  const indices = [];
  let offset = 0;

  for (const side of [-1.0, 1.0]) {
    const foot = new THREE.SphereGeometry(0.0135, 12, 10);
    // Cute stubby rounded oval foot, slightly longer forward (+Z)
    foot.scale(0.88, 0.72, 1.32);
    // Rest bottom cleanly at local y = 0
    foot.translate(0, 0.0097, 0.003);

    const p = foot.attributes.position;
    const n = foot.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      positions.push(p.getX(i), p.getY(i), p.getZ(i));
      normals.push(n.getX(i), n.getY(i), n.getZ(i));
      footSides.push(side);
    }
    for (let i = 0; i < foot.index.count; i++) {
      indices.push(foot.index.getX(i) + offset);
    }
    offset += p.count;
    foot.dispose();
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('aFootSide', new THREE.Float32BufferAttribute(footSides, 1));
  geo.setIndex(indices);
  inflateBoundingSphere(geo, 0.12, 0.02);
  return geo;
}

/**
 * Builds a chunky, bumpy Japanese Konpeito star candy BufferGeometry
 * using 12 golden-ratio icosahedral bump directions.
 */
function buildKonpeitoGeometry() {
  const phi = (1 + Math.sqrt(5)) / 2;
  const rawDirs = [
    [0, 1, phi], [0, -1, phi], [0, 1, -phi], [0, -1, -phi],
    [1, phi, 0], [-1, phi, 0], [1, -phi, 0], [-1, -phi, 0],
    [phi, 0, 1], [-phi, 0, 1], [phi, 0, -1], [-phi, 0, -1],
  ];
  const nubDirs = rawDirs.map(([x, y, z]) => new THREE.Vector3(x, y, z).normalize());

  const geo = new THREE.IcosahedronGeometry(0.025, 4);
  const pos = geo.attributes.position;
  const bumpHeights = new Float32Array(pos.count);

  const baseR = 0.0245;
  const nubAmp = 0.0135;

  for (let i = 0; i < pos.count; i++) {
    _v1.fromBufferAttribute(pos, i).normalize();

    let bump = 0;
    for (let k = 0; k < nubDirs.length; k++) {
      const d = Math.max(0, _v1.dot(nubDirs[k]));
      // Smooth chunky rounded sugar star spikes
      bump += Math.pow(d, 7.5);
    }

    const r = baseR + bump * nubAmp;
    pos.setXYZ(i, _v1.x * r, _v1.y * r, _v1.z * r);
    bumpHeights[i] = Math.min(1.0, bump);
  }

  geo.setAttribute('aBump', new THREE.BufferAttribute(bumpHeights, 1));
  geo.computeVertexNormals();
  inflateBoundingSphere(geo, 0.055);
  return geo;
}

/**
 * Builds ONE instanced billboard quad geometry for the candy soft glow halo (idx 0)
 * + 3 orbiting additive sparkle quads (idx 1..3).
 */
function buildCandySparklesGeometry() {
  const geo = new THREE.PlaneGeometry(1, 1);
  const ids = new Float32Array([0, 1, 2, 3]);
  geo.setAttribute('aSparkleId', new THREE.InstancedBufferAttribute(ids, 1));
  inflateBoundingSphere(geo, 0.14);
  return geo;
}

/**
 * Builds deterministic radial burst geometry for pop soot puffs & colorful sparkles.
 */
function buildPopBurstGeometry(count, seedOffset) {
  const geo = new THREE.PlaneGeometry(1, 1);
  const dirs = new Float32Array(count * 3);
  const params = new Float32Array(count * 4); // speed, baseSize, phase, spin

  let s = seedOffset;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  for (let i = 0; i < count; i++) {
    // Fibonacci-jittered sphere directions for even, lush burst distribution
    const y = 1 - ((i + 0.5) / count) * 1.85;
    const radius = Math.sqrt(Math.max(0.01, 1 - y * y));
    const theta = i * 2.3999632 + (rand() - 0.5) * 0.65;
    const dx = Math.cos(theta) * radius;
    const dz = Math.sin(theta) * radius;
    const dy = y * 0.85 + 0.25; // Slight upward buoyant bias
    _v1.set(dx, dy, dz).normalize();

    dirs[i * 3 + 0] = _v1.x;
    dirs[i * 3 + 1] = _v1.y;
    dirs[i * 3 + 2] = _v1.z;

    params[i * 4 + 0] = 0.10 + rand() * 0.14; // travel distance (m)
    params[i * 4 + 1] = 0.65 + rand() * 0.70; // relative size
    params[i * 4 + 2] = rand() * Math.PI * 2; // random phase
    params[i * 4 + 3] = (rand() - 0.5) * 5.0; // spin speed
  }

  geo.setAttribute('aBurstDir', new THREE.InstancedBufferAttribute(dirs, 3));
  geo.setAttribute('aBurstParams', new THREE.InstancedBufferAttribute(params, 4));
  inflateBoundingSphere(geo, 0.45);
  return geo;
}

// ============================================================================
// Shared Shaders & Materials (Quest 3 highp, zero seams, zero bloom required)
// ============================================================================

function createFurMaterial() {
  return new THREE.ShaderMaterial({
    precision: 'highp',
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: THREE.FrontSide,
    uniforms: {
      uTime:         { value: 0 },
      uShellCount:   { value: 12 },
      uFurLength:    { value: STAR_SOOT_TUNING.furLength },
      uFurDensity:   { value: STAR_SOOT_TUNING.furDensity },
      uFurThickness: { value: STAR_SOOT_TUNING.furThickness },
      uSwell:        { value: 1.0 },
      uGiggle:       { value: 0.0 },
      uLocalDown:    { value: new THREE.Vector3(0, -1, 0) },
      uLocalLag:     { value: new THREE.Vector3(0, 0, 0) },
      uCandyColor:   { value: new THREE.Color(CANDY_COLORS.pink.base) },
      uCandyBounce:  { value: 1.0 },
      uInnerGlow:    { value: new THREE.Color(0, 0, 0) },
      uLightDir:     { value: _defaultLightDir.clone() },
    },
    vertexShader: /* glsl */ `
      precision highp float;

      attribute float aShellIdx;

      uniform float uTime;
      uniform float uShellCount;
      uniform float uFurLength;
      uniform float uSwell;
      uniform float uGiggle;
      uniform vec3 uLocalDown;
      uniform vec3 uLocalLag;

      varying vec3 vLocalDir;
      varying vec3 vLocalPos;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      varying float vShellT;

      void main() {
        float shellT = (aShellIdx + 1.0) / max(uShellCount, 1.0);
        vShellT = shellT;

        vec3 dir = normalize(position);
        vLocalDir = dir;

        // Quadratic stiffness: roots stay locked to core, wispy tips sway freely
        float bend = shellT * shellT;
        float effLen = uFurLength * uSwell;

        vec3 displaced = position + normal * (shellT * effLen);

        // Soft downward gravity drape
        displaced += uLocalDown * (effLen * 0.26 * bend);

        // Velocity-driven inertial wobble/trail
        displaced += uLocalLag * (effLen * 1.15 * bend);

        // Excited tickle / pre-pop micro-shiver at outer tips
        if (uGiggle > 0.001) {
          float wave = sin(uTime * 38.0 + dir.x * 19.0 + dir.y * 23.0 + dir.z * 17.0);
          displaced += normal * (wave * 0.0032 * bend * uGiggle);
        }

        vLocalPos = displaced;

        vec4 worldPos = modelMatrix * vec4(displaced, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);

        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;

      uniform float uFurDensity;
      uniform float uFurThickness;
      uniform vec3 uCandyColor;
      uniform float uCandyBounce;
      uniform vec3 uInnerGlow;
      uniform vec3 uLightDir;

      varying vec3 vLocalDir;
      varying vec3 vLocalPos;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      varying float vShellT;

      // Mobile/Quest-safe pure-arithmetic 3D hash (zero sin() precision artifacts)
      vec3 hash33(vec3 p3) {
        p3 = fract((p3 + vec3(19.19, 47.37, 73.13)) * vec3(0.1031, 0.1030, 0.0973));
        p3 += dot(p3, p3.yxz + 33.33);
        return fract((p3.xxy + p3.yxx) * p3.zyx);
      }

      void main() {
        vec3 dir = normalize(vLocalDir);

        // Gentle 3D wispy tuft curl increasing toward tips
        vec3 curl = vec3(
          sin(dir.y * 10.5 + dir.z * 6.5),
          cos(dir.z * 10.5 + dir.x * 6.5),
          sin(dir.x * 10.5 + dir.y * 6.5)
        ) * (0.14 * vShellT * vShellT);

        // 3D object-space coordinates: zero UV seams, zero polar pinching
        vec3 sampleP = normalize(dir + curl) * uFurDensity;

        // Fast 2x2x2 shifted 3D cellular lookup (8 taps instead of 27 for 90Hz Quest 3)
        vec3 q = sampleP - 0.5;
        vec3 baseCell = floor(q);
        vec3 f = fract(q);

        float minDist2 = 10.0;
        vec3 bestRand = vec3(0.5);

        for (int x = 0; x <= 1; x++) {
          for (int y = 0; y <= 1; y++) {
            for (int z = 0; z <= 1; z++) {
              vec3 off = vec3(float(x), float(y), float(z));
              vec3 cell = baseCell + off;
              vec3 rnd = hash33(cell);
              vec3 featurePos = off + (rnd - 0.5) * 0.68;
              vec3 diff = featurePos - f;
              // Tangent-weighted 3D distance prevents bald gaps while keeping organic depth variation
              float rad = dot(diff, dir);
              vec3 tang = diff - dir * rad;
              float d2 = dot(tang, tang) + 0.25 * rad * rad;
              if (d2 < minDist2) {
                minDist2 = d2;
                bestRand = rnd;
              }
            }
          }
        }

        float dist = sqrt(minDist2);

        // Trim strands cleanly behind the proud cartoon eyes so fur frames them without clipping
        float dEyeL = length(dir - normalize(vec3(-0.31, 0.22, 0.925)));
        float dEyeR = length(dir - normalize(vec3( 0.30, 0.19, 0.935)));
        float eyeFrame = smoothstep(0.18, 0.30, min(dEyeL, dEyeR));

        float strandHeight = mix(0.46, 1.0, bestRand.x) * mix(0.5, 1.0, eyeFrame); // PlayWall: fur comes up to the eye rims
        if (vShellT > strandHeight) discard;

        // Clean taper from plush base to delicate wispy tips
        float t = clamp(vShellT / max(strandHeight, 0.001), 0.0, 1.0);
        float radius = (uFurThickness * 0.56) * pow(1.0 - t, 0.72);
        float alpha = 1.0 - smoothstep(radius * 0.42, radius, dist);

        // Soft wispy outer tip fade
        alpha *= mix(1.0, 0.72, t * t);
        if (alpha < 0.025) discard;

        // Velvety Studio Ghibli soot shading (readable in bright MR passthrough)
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndl = max(dot(N, uLightDir), 0.0);
        float rim = pow(1.0 - max(dot(N, V), 0.0), 2.35);
        float topFill = 0.5 + 0.5 * N.y;

        float ao = mix(0.16, 1.0, pow(vShellT, 0.68));
        vec3 rootCol = vec3(0.016, 0.016, 0.024);
        vec3 tipCol  = vec3(0.105, 0.102, 0.135);
        vec3 baseCol = mix(rootCol, tipCol, ao) * mix(0.84, 1.16, bestRand.y);

        vec3 litCol = baseCol * (0.68 + 0.48 * topFill + 0.42 * ndl);

        // Soft sunlit fuzzy silhouette sheen
        vec3 rimCol = vec3(0.30, 0.29, 0.36) * rim * (0.30 + 0.70 * vShellT);

        // Analytical belly bounce glow from held Konpeito star candy (zero PointLights)
        vec3 candyLocalPos = vec3(0.0, -0.012, 0.104);
        float dCandy = length(vLocalPos - candyLocalPos);
        float bounce = exp(-dCandy * 17.0) * (0.24 + 0.48 * vShellT) * uCandyBounce;
        vec3 candyCol = uCandyColor * bounce;

        // PlayWall: a hint of this one's own colour, glowing deep in the fur and catching the fuzzy rim
        vec3 innerCol = uInnerGlow * (0.11 * (1.0 - vShellT) + 0.03 + 0.5 * rim * vShellT);

        gl_FragColor = vec4(litCol + rimCol + candyCol + innerCol, alpha);
      }
    `,
  });
}

function createCoreMaterial() {
  return new THREE.MeshStandardMaterial({
    color: 0x09090e,
    roughness: 0.96,
    metalness: 0.0,
  });
}

function createEyesMaterial() {
  return new THREE.ShaderMaterial({
    precision: 'highp',
    transparent: false,
    depthWrite: true,
    uniforms: {
      uGaze:       { value: new THREE.Vector2(0, 0) },
      uBlink:      { value: 0.0 },
      uSquint:     { value: 0.0 },
      uPupilScale: { value: 1.0 },
      uEyeScale:   { value: new THREE.Vector2(1.0, 1.0) },
      uEyeZOffset: { value: 0.0 },
      uLightDir:   { value: _defaultLightDir.clone() },
    },
    vertexShader: /* glsl */ `
      precision highp float;

      attribute vec2 aEyeUV;
      attribute vec3 aEyeCenter;
      attribute float aEyeSide;

      uniform vec2 uEyeScale;
      uniform float uEyeZOffset;

      varying vec2 vEyeUV;
      varying vec3 vWorldNormal;

      void main() {
        vEyeUV = aEyeUV;

        // Scale each eye cleanly around its own center (for surprised O O or joyful squish)
        vec3 local = position - aEyeCenter;
        local.x *= uEyeScale.x;
        local.y *= uEyeScale.y;
        vec3 finalPos = aEyeCenter + local;
        finalPos.z += uEyeZOffset;

        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(finalPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;

      uniform vec2 uGaze;
      uniform float uBlink;
      uniform float uSquint;
      uniform float uPupilScale;
      uniform vec3 uLightDir;

      varying vec2 vEyeUV;
      varying vec3 vWorldNormal;

      void main() {
        vec2 uv = vEyeUV;
        vec3 N = normalize(vWorldNormal);
        float ndl = 0.5 + 0.5 * dot(N, uLightDir);

        // Warm bright white sclera that stays crisp in bright passthrough
        float edgeShade = smoothstep(0.72, 1.06, length(uv));
        vec3 scleraCol = vec3(0.995, 0.988, 0.972) * (0.88 + 0.12 * ndl);
        scleraCol = mix(scleraCol, vec3(0.76, 0.75, 0.80), edgeShade * 0.45);

        // Glossy deep dark pupil + crisp white dual catchlights
        vec2 pCenter = uGaze;
        float pRad = 0.43 * uPupilScale;
        float dPupil = length(uv - pCenter);
        float pupilMask = 1.0 - smoothstep(pRad - 0.032, pRad + 0.014, dPupil);

        // Subtle warm glossy sheen inside lower pupil
        float lowerGloss = smoothstep(0.32, 0.0, length((uv - pCenter) - vec2(0.0, -0.18 * uPupilScale)));
        vec3 pupilCol = vec3(0.035, 0.035, 0.055) + vec3(0.06, 0.07, 0.11) * lowerGloss;

        // Primary upper-right & tiny secondary lower-left white catchlights
        vec2 hl1 = pCenter + vec2(0.16, 0.18) * max(0.75, uPupilScale);
        vec2 hl2 = pCenter + vec2(-0.15, -0.13) * max(0.75, uPupilScale);
        float c1 = 1.0 - smoothstep(0.095, 0.128, length(uv - hl1));
        float c2 = 1.0 - smoothstep(0.048, 0.072, length(uv - hl2));
        float catchlight = clamp(c1 + c2, 0.0, 1.0) * pupilMask;

        vec3 openEye = mix(scleraCol, pupilCol, pupilMask);
        openEye = mix(openEye, vec3(1.0), catchlight);

        // Tickled happy squinted ^ ^ arch expression (drawn boldly on bright white eye)
        if (uSquint > 0.01) {
          float cx = clamp(uv.x, -0.56, 0.56);
          vec2 archPt = vec2(cx, 0.20 - 0.92 * cx * cx);
          float dArch = length(uv - archPt);
          float archMask = 1.0 - smoothstep(0.105, 0.145, dArch);
          // Tiny rosy sparkle tint on bottom edge of happy eye
          vec3 happyBg = mix(scleraCol, vec3(1.0, 0.92, 0.94), smoothstep(0.2, -0.8, uv.y) * 0.35);
          vec3 squintEye = mix(happyBg, vec3(0.06, 0.05, 0.09), archMask);
          openEye = mix(openEye, squintEye, uSquint);
        }

        // Smooth eyelid blink closing toward lower center
        vec3 lidCol = vec3(0.065, 0.062, 0.085) * (0.75 + 0.35 * ndl);
        float openHalf = mix(1.25, 0.0, uBlink);
        float lidMask = smoothstep(openHalf - 0.05, openHalf + 0.03, abs(uv.y + 0.08));
        vec3 finalCol = mix(openEye, lidCol, lidMask * step(0.005, uBlink));

        gl_FragColor = vec4(finalCol, 1.0);
      }
    `,
  });
}

function createCheeksMaterial() {
  return new THREE.ShaderMaterial({
    precision: 'highp',
    transparent: true,
    depthWrite: false,
    uniforms: {
      uBlushIntensity: { value: 0.72 },
      uEyeZOffset:     { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      precision highp float;
      uniform float uEyeZOffset;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 pos = position;
        pos.z += uEyeZOffset;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uBlushIntensity;
      varying vec2 vUv;
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float d = dot(p, p);
        float alpha = smoothstep(1.0, 0.12, d) * uBlushIntensity;
        if (alpha < 0.01) discard;
        vec3 coralPink = mix(vec3(1.0, 0.52, 0.62), vec3(1.0, 0.72, 0.78), smoothstep(0.9, 0.0, d));
        gl_FragColor = vec4(coralPink, alpha);
      }
    `,
  });
}

function createArmsMaterial() {
  return new THREE.ShaderMaterial({
    precision: 'highp',
    transparent: false,
    depthWrite: true,
    uniforms: {
      uL0: { value: new THREE.Vector3() },
      uL1: { value: new THREE.Vector3() },
      uL2: { value: new THREE.Vector3() },
      uL3: { value: new THREE.Vector3() },
      uR0: { value: new THREE.Vector3() },
      uR1: { value: new THREE.Vector3() },
      uR2: { value: new THREE.Vector3() },
      uR3: { value: new THREE.Vector3() },
      uLightDir: { value: _defaultLightDir.clone() },
    },
    vertexShader: /* glsl */ `
      precision highp float;

      attribute vec2 aArmInfo; // x = t (0..1), y = side (-1 left, +1 right)

      uniform vec3 uL0, uL1, uL2, uL3;
      uniform vec3 uR0, uR1, uR2, uR3;

      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;

      vec3 bezierPos(vec3 p0, vec3 p1, vec3 p2, vec3 p3, float t) {
        float u = 1.0 - t;
        return u*u*u*p0 + 3.0*u*u*t*p1 + 3.0*u*t*t*p2 + t*t*t*p3;
      }

      vec3 bezierTan(vec3 p0, vec3 p1, vec3 p2, vec3 p3, float t) {
        float u = 1.0 - t;
        return 3.0*u*u*(p1 - p0) + 6.0*u*t*(p2 - p1) + 3.0*t*t*(p3 - p2);
      }

      void main() {
        float t = aArmInfo.x;
        float isRight = step(0.0, aArmInfo.y);

        vec3 p0 = mix(uL0, uR0, isRight);
        vec3 p1 = mix(uL1, uR1, isRight);
        vec3 p2 = mix(uL2, uR2, isRight);
        vec3 p3 = mix(uL3, uR3, isRight);

        vec3 center = bezierPos(p0, p1, p2, p3, t);
        vec3 tang = normalize(bezierTan(p0, p1, p2, p3, t) + vec3(0.0001, 0.0, 0.0));

        vec3 refUp = abs(tang.y) > 0.92 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
        vec3 binorm = normalize(cross(refUp, tang));
        vec3 norm = cross(tang, binorm);

        vec3 offset = binorm * position.x + norm * position.y + tang * position.z;
        vec3 finalPos = center + offset;
        vec3 localNorm = normalize(offset + vec3(0.00001));

        vec4 worldPos = modelMatrix * vec4(finalPos, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * localNorm);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;

      uniform vec3 uLightDir;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndl = max(dot(N, uLightDir), 0.0);
        float rim = pow(1.0 - max(dot(N, V), 0.0), 2.5);
        // Matte velvet black noodle arm with soft edge lift for readability
        vec3 col = vec3(0.045, 0.043, 0.058) * (0.7 + 0.65 * ndl) + vec3(0.11, 0.105, 0.13) * rim;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

function createFeetMaterial() {
  return new THREE.ShaderMaterial({
    precision: 'highp',
    transparent: false,
    depthWrite: true,
    uniforms: {
      uLeftPos:   { value: new THREE.Vector3(-0.028, 0, 0.006) },
      uRightPos:  { value: new THREE.Vector3( 0.028, 0, 0.006) },
      uLeftPitch: { value: 0.0 },
      uRightPitch:{ value: 0.0 },
      uLightDir:  { value: _defaultLightDir.clone() },
    },
    vertexShader: /* glsl */ `
      precision highp float;

      attribute float aFootSide;
      uniform vec3 uLeftPos;
      uniform vec3 uRightPos;
      uniform float uLeftPitch;
      uniform float uRightPitch;

      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;

      void main() {
        float isRight = step(0.0, aFootSide);
        vec3 footOffset = mix(uLeftPos, uRightPos, isRight);
        float pitch = mix(uLeftPitch, uRightPitch, isRight);

        float c = cos(pitch);
        float s = sin(pitch);
        vec3 p = position;
        vec3 rotated = vec3(p.x, p.y * c - p.z * s, p.y * s + p.z * c);
        vec3 n = normal;
        vec3 rotNorm = vec3(n.x, n.y * c - n.z * s, n.y * s + n.z * c);

        vec4 worldPos = modelMatrix * vec4(rotated + footOffset, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * rotNorm);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform vec3 uLightDir;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndl = max(dot(N, uLightDir), 0.0);
        float rim = pow(1.0 - max(dot(N, V), 0.0), 2.6);
        vec3 col = vec3(0.042, 0.040, 0.055) * (0.72 + 0.60 * ndl) + vec3(0.10, 0.10, 0.12) * rim;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

function createCandyMaterial() {
  return new THREE.ShaderMaterial({
    precision: 'highp',
    transparent: false,
    depthWrite: true,
    uniforms: {
      uColor:     { value: new THREE.Color(CANDY_COLORS.pink.base) },
      uGlowColor: { value: new THREE.Color(CANDY_COLORS.pink.glow) },
      uTime:      { value: 0.0 },
      uPulse:     { value: 0.0 },
      uLightDir:  { value: _defaultLightDir.clone() },
    },
    vertexShader: /* glsl */ `
      precision highp float;
      attribute float aBump;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      varying float vBump;
      void main() {
        vBump = aBump;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;

      uniform vec3 uColor;
      uniform vec3 uGlowColor;
      uniform float uTime;
      uniform float uPulse;
      uniform vec3 uLightDir;

      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      varying float vBump;

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 H = normalize(uLightDir + V);

        float ndl = 0.5 + 0.5 * dot(N, uLightDir);
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.1);
        float spec = pow(max(dot(N, H), 0.0), 28.0);

        float beat = 1.0 + 0.12 * sin(uTime * 4.5) + uPulse * 0.25;

        // Luminous sugary translucent core + brighter raised konpeito tips + crisp Fresnel rim
        vec3 core = mix(uColor * 0.92, uGlowColor, 0.28 + 0.34 * vBump);
        vec3 col = core * (0.88 + 0.26 * ndl) * beat;
        col = mix(col, mix(uGlowColor, vec3(1.0), 0.55), fresnel * 0.78);
        col += vec3(1.0) * spec * 0.48;

        // Subtle sugar crystal sparkle glints
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

function createCandySparklesMaterial() {
  return new THREE.ShaderMaterial({
    precision: 'highp',
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor:     { value: new THREE.Color(CANDY_COLORS.pink.base) },
      uGlowColor: { value: new THREE.Color(CANDY_COLORS.pink.glow) },
      uTime:      { value: 0.0 },
      uPulse:     { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      precision highp float;

      attribute float aSparkleId;

      uniform float uTime;
      uniform float uPulse;

      varying vec2 vUv;
      varying float vIsHalo;
      varying float vTwinkle;

      void main() {
        vUv = uv;
        float id = aSparkleId;
        vIsHalo = 1.0 - step(0.5, id);

        float worldScale = length(modelMatrix[0].xyz);
        vec3 orbitPos = vec3(0.0);
        float quadSize = 0.105 * (1.0 + 0.08 * sin(uTime * 4.5) + uPulse * 0.22);
        float rot = 0.0;
        vTwinkle = 1.0;

        if (id > 0.5) {
          // 3 tilted 3D elliptical orbits around the konpeito star candy
          float speed = 1.35 + id * 0.38;
          float angle = uTime * speed + id * 2.15;
          float tilt = (id - 2.0) * 0.72;
          float rad = 0.044 + mod(id, 2.0) * 0.011;

          vec3 p = vec3(cos(angle) * rad, sin(angle * 1.15) * 0.018, sin(angle) * rad);
          float ct = cos(tilt);
          float st = sin(tilt);
          orbitPos = vec3(p.x, p.y * ct - p.z * st, p.y * st + p.z * ct);

          float tw = 0.5 + 0.5 * sin(uTime * (5.2 + id * 1.7) + id * 3.1);
          vTwinkle = 0.35 + 0.65 * tw * tw;
          quadSize = (0.016 + 0.012 * tw) * (1.0 + uPulse * 0.35);
          rot = uTime * 1.2 + id;
        }

        vec4 mvCenter = modelViewMatrix * vec4(orbitPos, 1.0);
        // Push halo slightly behind center so candy sits crisply inside its glow
        mvCenter.z -= vIsHalo * 0.012 * worldScale;

        float c = cos(rot);
        float s = sin(rot);
        vec2 bill = vec2(position.x * c - position.y * s, position.x * s + position.y * c);
        mvCenter.xy += bill * quadSize * worldScale;

        gl_Position = projectionMatrix * mvCenter;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;

      uniform vec3 uColor;
      uniform vec3 uGlowColor;

      varying vec2 vUv;
      varying float vIsHalo;
      varying float vTwinkle;

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);

        if (vIsHalo > 0.5) {
          // Soft bloom-free radial energy halo
          float glow = pow(clamp(1.0 - r, 0.0, 1.0), 2.4);
          if (glow < 0.008) discard;
          vec3 col = mix(uColor, uGlowColor, glow * 0.65);
          gl_FragColor = vec4(col * glow * 0.58, glow * 0.58);
        } else {
          // Crisp 4-point star diamond sparkle
          vec2 ap = abs(p);
          float star = max(0.0, 1.0 - (ap.x * 2.6 + ap.y * 0.55))
                     + max(0.0, 1.0 - (ap.y * 2.6 + ap.x * 0.55));
          float core = exp(-r * 4.5);
          float intensity = clamp(star * 0.7 + core, 0.0, 1.0) * smoothstep(1.0, 0.2, r) * vTwinkle;
          if (intensity < 0.02) discard;
          vec3 col = mix(uGlowColor, vec3(1.0), 0.72);
          gl_FragColor = vec4(col * intensity, intensity);
        }
      }
    `,
  });
}

function createPopPuffsMaterial() {
  return new THREE.ShaderMaterial({
    precision: 'highp',
    transparent: true,
    depthWrite: false,
    uniforms: {
      uAge: { value: 0.0 }, // 0..1
    },
    vertexShader: /* glsl */ `
      precision highp float;

      attribute vec3 aBurstDir;
      attribute vec4 aBurstParams; // speed, baseSize, phase, spin

      uniform float uAge;

      varying vec2 vUv;
      varying float vFade;
      varying float vPhase;

      void main() {
        vUv = uv;
        vPhase = aBurstParams.z;
        float worldScale = length(modelMatrix[0].xyz);

        // Exponential air drag + gentle upward smoke float
        float ease = 1.0 - pow(1.0 - uAge, 3.0);
        vec3 offset = aBurstDir * (aBurstParams.x * ease) + vec3(0.0, 0.045 * uAge * uAge, 0.0);

        float size = (0.032 + 0.048 * ease) * aBurstParams.y * (1.0 - 0.25 * uAge);
        vFade = smoothstep(0.0, 0.12, uAge) * pow(max(0.0, 1.0 - uAge), 1.65);

        float rot = aBurstParams.z + aBurstParams.w * uAge;
        float c = cos(rot);
        float s = sin(rot);
        vec2 bill = vec2(position.x * c - position.y * s, position.x * s + position.y * c);

        vec4 mv = modelViewMatrix * vec4(offset, 1.0);
        mv.xy += bill * size * worldScale;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;

      varying vec2 vUv;
      varying float vFade;
      varying float vPhase;

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float ang = atan(p.y, p.x);
        // Fluffy irregular cartoon soot cloud edge
        float edgeMod = 0.86 + 0.12 * sin(ang * 5.0 + vPhase) + 0.06 * cos(ang * 3.0 - vPhase);
        float r = length(p) / edgeMod;
        float alpha = smoothstep(1.0, 0.25, r) * vFade * 0.82;
        if (alpha < 0.015) discard;
        vec3 sootCol = mix(vec3(0.05, 0.05, 0.08), vec3(0.16, 0.15, 0.21), smoothstep(0.1, 0.9, r));
        gl_FragColor = vec4(sootCol, alpha);
      }
    `,
  });
}

function createPopSparklesMaterial() {
  return new THREE.ShaderMaterial({
    precision: 'highp',
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uAge:       { value: 0.0 },
      uColor:     { value: new THREE.Color(CANDY_COLORS.pink.base) },
      uGlowColor: { value: new THREE.Color(CANDY_COLORS.pink.glow) },
    },
    vertexShader: /* glsl */ `
      precision highp float;

      attribute vec3 aBurstDir;
      attribute vec4 aBurstParams;

      uniform float uAge;

      varying vec2 vUv;
      varying float vFade;
      varying float vTintMix;

      void main() {
        vUv = uv;
        vTintMix = fract(aBurstParams.z * 1.37);
        float worldScale = length(modelMatrix[0].xyz);

        float ease = 1.0 - pow(1.0 - uAge, 2.6);
        vec3 offset = aBurstDir * (aBurstParams.x * 1.45 * ease) + vec3(0.0, -0.04 * uAge * uAge + 0.03 * uAge, 0.0);

        float twinkle = 0.55 + 0.45 * sin(uAge * 26.0 + aBurstParams.z * 4.0);
        float size = 0.026 * aBurstParams.y * (1.0 - 0.55 * uAge) * twinkle;
        vFade = smoothstep(0.0, 0.08, uAge) * pow(max(0.0, 1.0 - uAge), 1.4) * twinkle;

        float rot = aBurstParams.z + aBurstParams.w * uAge * 1.8;
        float c = cos(rot);
        float s = sin(rot);
        vec2 bill = vec2(position.x * c - position.y * s, position.x * s + position.y * c);

        vec4 mv = modelViewMatrix * vec4(offset, 1.0);
        mv.xy += bill * size * worldScale;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;

      uniform vec3 uColor;
      uniform vec3 uGlowColor;

      varying vec2 vUv;
      varying float vFade;
      varying float vTintMix;

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        vec2 ap = abs(p);
        float r = length(p);
        float star = max(0.0, 1.0 - (ap.x * 2.8 + ap.y * 0.55))
                   + max(0.0, 1.0 - (ap.y * 2.8 + ap.x * 0.55));
        float intensity = clamp(star * 0.75 + exp(-r * 4.5), 0.0, 1.0) * smoothstep(1.0, 0.2, r) * vFade;
        if (intensity < 0.02) discard;

        vec3 gold = vec3(1.0, 0.94, 0.65);
        vec3 col = mix(mix(uColor, uGlowColor, 0.5), gold, step(0.65, vTintMix) * 0.7);
        col = mix(col, vec3(1.0), 0.45 * exp(-r * 3.0));
        gl_FragColor = vec4(col * intensity, intensity);
      }
    `,
  });
}

function acquireSharedResources(pool = 'game') {
  let P = _pools.get(pool);
  if (!P) { P = { shared: null, refs: 0 }; _pools.set(pool, P); }
  if (!P.shared) {
    P.shared = {
      coreGeo:          new THREE.SphereGeometry(CORE_RADIUS, 20, 16),
      furGeo:           buildFurGeometry(),
      eyesGeo:          buildDualEyesGeometry(),
      cheeksGeo:        buildDualCheeksGeometry(),
      armsGeo:          buildDualArmsGeometry(),
      feetGeo:          buildDualFeetGeometry(),
      candyGeo:         buildKonpeitoGeometry(),
      candySparklesGeo: buildCandySparklesGeometry(),
      popPuffsGeo:      buildPopBurstGeometry(16, 1337),
      popSparklesGeo:   buildPopBurstGeometry(22, 7331),

      coreMat:          createCoreMaterial(),
      furMat:           createFurMaterial(),
      eyesMat:          createEyesMaterial(),
      cheeksMat:        createCheeksMaterial(),
      armsMat:          createArmsMaterial(),
      feetMat:          createFeetMaterial(),
      candyMat:         createCandyMaterial(),
      candySparklesMat: createCandySparklesMaterial(),
      popPuffsMat:      createPopPuffsMaterial(),
      popSparklesMat:   createPopSparklesMaterial(),
    };
  }
  P.refs++;
  return P.shared;
}

function releaseSharedResources(pool = 'game') {
  const P = _pools.get(pool);
  if (!P) return;
  P.refs = Math.max(0, P.refs - 1);
  if (P.refs === 0 && P.shared) {
    for (const resource of Object.values(P.shared)) {
      if (resource && typeof resource.dispose === 'function') {
        resource.dispose();
      }
    }
    P.shared = null;
  }
}

// ============================================================================
// Factory: createStarSoot({ color, scale })
// ============================================================================

export function createStarSoot({ color = 'pink', scale = 1.0, pool = 'game' } = {}) {
  const shared = acquireSharedResources(pool);
  const preset = resolveCandyPreset(color);

  // Per-instance simulation & rendering state (zero allocations in update())
  const state = {
    mode: 'idle',            // 'idle' | 'hop' | 'tickled' | 'pop'
    time: Math.random() * 20,
    phaseOffset: Math.random() * Math.PI * 2,
    detailLevel: 12,
    disposed: false,

    // Candy colors
    candyColor: new THREE.Color(preset.base),
    innerGlow: new THREE.Color(0, 0, 0),   // PlayWall: the colour hint in the fur (black = none)
    candyGlow: new THREE.Color(preset.glow),
    candyPulse: 0,
    starDetached: false,
    starFloatVel: new THREE.Vector3(),

    // Soft-body spring squash & stretch
    squash: 0,
    squashVel: 0,
    prevVelY: 0,
    hopClock: Math.random() * Math.PI * 2,
    hopY: 0,
    hopPrevY: 0,
    walkCycle: 0,

    // Fur inertia & orientation
    localDown: new THREE.Vector3(0, -1, 0),
    localLag: new THREE.Vector3(0, 0, 0),
    worldLag: new THREE.Vector3(0, 0, 0),
    furSwell: 1.0,
    giggleAmount: 0.0,

    // Expressive eyes & blinking
    lookTarget: null,         // THREE.Vector3 or null
    gaze: new THREE.Vector2(0, 0),
    gazeDesired: new THREE.Vector2(0, 0),
    wanderTimer: 0.8 + Math.random() * 2.0,
    blinkTimer: 1.5 + Math.random() * 3.0,
    blinkProgress: -1,        // >= 0 while actively blinking
    doubleBlinkPending: false,
    blinkValue: 0,
    squintValue: 0,
    pupilScale: 1.0,
    eyeScale: new THREE.Vector2(1.0, 1.0),
    blushIntensity: 0.72,
    headYaw: 0,
    headPitch: 0,

    // Bezier arm control points (left & right)
    L0: new THREE.Vector3(-0.056, -0.004, 0.010),
    L1: new THREE.Vector3(-0.092, -0.014, 0.038),
    L2: new THREE.Vector3(-0.072, -0.022, 0.096),
    L3: new THREE.Vector3(-0.034, -0.014, 0.104),
    R0: new THREE.Vector3( 0.056, -0.004, 0.010),
    R1: new THREE.Vector3( 0.092, -0.014, 0.038),
    R2: new THREE.Vector3( 0.072, -0.022, 0.096),
    R3: new THREE.Vector3( 0.034, -0.014, 0.104),

    // Feet animation state
    leftFootPos: new THREE.Vector3(-0.028, 0, 0.006),
    rightFootPos: new THREE.Vector3(0.028, 0, 0.006),
    leftFootPitch: 0,
    rightFootPitch: 0,

    // Pop sequence state
    popTimer: 0,
    popBurstFired: false,
    popAge: 0,
    onPopRelease: null,
  };

  // --- Scene Graph Hierarchy (origin at bottom-center 0, 0, 0) ---
  const group = new THREE.Group();
  group.name = 'StarSoot';
  group.scale.setScalar(scale);

  // Squash-and-stretch rig anchored at ground (y = 0) so feet stay planted when squashing
  const squashRig = new THREE.Group();
  squashRig.name = 'StarSoot_SquashRig';
  group.add(squashRig);

  // Body pivot centered at sphere center (0, BODY_CENTER_Y, 0)
  const bodyPivot = new THREE.Group();
  bodyPivot.name = 'StarSoot_BodyPivot';
  bodyPivot.position.set(0, BODY_CENTER_Y, 0);
  squashRig.add(bodyPivot);

  // 1. Opaque jet-black core sphere
  const coreMesh = new THREE.Mesh(shared.coreGeo, shared.coreMat);
  coreMesh.name = 'StarSoot_Core';
  coreMesh.castShadow = false;
  coreMesh.receiveShadow = false;
  bodyPivot.add(coreMesh);

  // 2. Instanced shell-texturing fur (12 shells default, tunable 1..16)
  const furMesh = new THREE.InstancedMesh(shared.furGeo, shared.furMat, MAX_SHELLS);
  furMesh.name = 'StarSoot_Fur';
  furMesh.count = state.detailLevel;
  furMesh.castShadow = false;
  furMesh.receiveShadow = false;
  furMesh.renderOrder = 2;
  for (let i = 0; i < MAX_SHELLS; i++) {
    furMesh.setMatrixAt(i, _identityMat);
  }
  furMesh.instanceMatrix.needsUpdate = true;
  furMesh.onBeforeRender = () => {
    const u = shared.furMat.uniforms;
    u.uTime.value = state.time;
    u.uShellCount.value = state.detailLevel;
    u.uFurLength.value = STAR_SOOT_TUNING.furLength;
    u.uFurDensity.value = STAR_SOOT_TUNING.furDensity;
    u.uFurThickness.value = STAR_SOOT_TUNING.furThickness;
    u.uSwell.value = state.furSwell;
    u.uGiggle.value = state.giggleAmount;
    u.uLocalDown.value.copy(state.localDown);
    u.uLocalLag.value.copy(state.localLag);
    u.uCandyColor.value.copy(state.candyColor);
    u.uCandyBounce.value = state.starDetached ? 0.0 : 1.0;
    u.uInnerGlow.value.copy(state.innerGlow);
    shared.furMat.uniformsNeedUpdate = true;
  };
  bodyPivot.add(furMesh);

  // 3. Big expressive slightly-asymmetrical cartoon eyes
  const eyesMesh = new THREE.Mesh(shared.eyesGeo, shared.eyesMat);
  eyesMesh.name = 'StarSoot_Eyes';
  eyesMesh.castShadow = false;
  eyesMesh.receiveShadow = false;
  eyesMesh.onBeforeRender = () => {
    const u = shared.eyesMat.uniforms;
    u.uGaze.value.copy(state.gaze);
    u.uBlink.value = state.blinkValue;
    u.uSquint.value = state.squintValue;
    u.uPupilScale.value = state.pupilScale;
    u.uEyeScale.value.copy(state.eyeScale);
    // Keep eyes proudly clear of fur even when tuning furLength higher
    u.uEyeZOffset.value = Math.max(0, (STAR_SOOT_TUNING.furLength - 0.022) * 0.65);
    shared.eyesMat.uniformsNeedUpdate = true;
  };
  bodyPivot.add(eyesMesh);

  // 4. Soft rosy pastel-pink/coral blush cheeks
  const cheeksMesh = new THREE.Mesh(shared.cheeksGeo, shared.cheeksMat);
  cheeksMesh.name = 'StarSoot_Cheeks';
  cheeksMesh.castShadow = false;
  cheeksMesh.receiveShadow = false;
  cheeksMesh.renderOrder = 3;
  cheeksMesh.onBeforeRender = () => {
    const u = shared.cheeksMat.uniforms;
    u.uBlushIntensity.value = state.blushIntensity;
    u.uEyeZOffset.value = Math.max(0, (STAR_SOOT_TUNING.furLength - 0.022) * 0.65);
    shared.cheeksMat.uniformsNeedUpdate = true;
  };
  bodyPivot.add(cheeksMesh);

  // 5. Long bendy matte-black noodle arms
  const armsMesh = new THREE.Mesh(shared.armsGeo, shared.armsMat);
  armsMesh.name = 'StarSoot_Arms';
  armsMesh.castShadow = false;
  armsMesh.receiveShadow = false;
  armsMesh.onBeforeRender = () => {
    const u = shared.armsMat.uniforms;
    u.uL0.value.copy(state.L0);
    u.uL1.value.copy(state.L1);
    u.uL2.value.copy(state.L2);
    u.uL3.value.copy(state.L3);
    u.uR0.value.copy(state.R0);
    u.uR1.value.copy(state.R1);
    u.uR2.value.copy(state.R2);
    u.uR3.value.copy(state.R3);
    shared.armsMat.uniformsNeedUpdate = true;
  };
  bodyPivot.add(armsMesh);

  // 6. Tiny stubby matte-black feet at bottom
  const feetMesh = new THREE.Mesh(shared.feetGeo, shared.feetMat);
  feetMesh.name = 'StarSoot_Feet';
  feetMesh.castShadow = false;
  feetMesh.receiveShadow = false;
  feetMesh.onBeforeRender = () => {
    const u = shared.feetMat.uniforms;
    u.uLeftPos.value.copy(state.leftFootPos);
    u.uRightPos.value.copy(state.rightFootPos);
    u.uLeftPitch.value = state.leftFootPitch;
    u.uRightPitch.value = state.rightFootPitch;
    shared.feetMat.uniformsNeedUpdate = true;
  };
  squashRig.add(feetMesh);

  // 7. Glowing Konpeito Star Candy + Bloom-Free Halo & 3 Orbiting Sparkles
  const starMesh = new THREE.Group();
  starMesh.name = 'StarSoot_KonpeitoCandy';
  const candyRestLocal = new THREE.Vector3(0, -0.014, 0.108);
  starMesh.position.copy(candyRestLocal);

  const candyBody = new THREE.Mesh(shared.candyGeo, shared.candyMat);
  candyBody.name = 'StarSoot_CandyCore';
  candyBody.castShadow = false;
  candyBody.receiveShadow = false;
  candyBody.onBeforeRender = () => {
    const u = shared.candyMat.uniforms;
    u.uColor.value.copy(state.candyColor);
    u.uGlowColor.value.copy(state.candyGlow);
    u.uTime.value = state.time;
    u.uPulse.value = state.candyPulse;
    shared.candyMat.uniformsNeedUpdate = true;
  };
  starMesh.add(candyBody);

  const candySparkles = new THREE.InstancedMesh(shared.candySparklesGeo, shared.candySparklesMat, 4);
  candySparkles.name = 'StarSoot_CandySparkles';
  candySparkles.castShadow = false;
  candySparkles.receiveShadow = false;
  candySparkles.renderOrder = 4;
  for (let i = 0; i < 4; i++) candySparkles.setMatrixAt(i, _identityMat);
  candySparkles.instanceMatrix.needsUpdate = true;
  candySparkles.onBeforeRender = () => {
    const u = shared.candySparklesMat.uniforms;
    u.uColor.value.copy(state.candyColor);
    u.uGlowColor.value.copy(state.candyGlow);
    u.uTime.value = state.time;
    u.uPulse.value = state.candyPulse;
    shared.candySparklesMat.uniformsNeedUpdate = true;
  };
  starMesh.add(candySparkles);

  bodyPivot.add(starMesh);

  // 8. Pop Sequence Particle Bursts (hidden unless actively popping = 0 draw calls)
  const popBurstGroup = new THREE.Group();
  popBurstGroup.name = 'StarSoot_PopBurst';
  popBurstGroup.position.set(0, BODY_CENTER_Y, 0);
  popBurstGroup.visible = false;
  group.add(popBurstGroup);

  const popPuffsMesh = new THREE.InstancedMesh(shared.popPuffsGeo, shared.popPuffsMat, 16);
  popPuffsMesh.castShadow = false;
  popPuffsMesh.receiveShadow = false;
  popPuffsMesh.frustumCulled = false;
  popPuffsMesh.renderOrder = 5;
  for (let i = 0; i < 16; i++) popPuffsMesh.setMatrixAt(i, _identityMat);
  popPuffsMesh.instanceMatrix.needsUpdate = true;
  popPuffsMesh.onBeforeRender = () => {
    shared.popPuffsMat.uniforms.uAge.value = state.popAge;
    shared.popPuffsMat.uniformsNeedUpdate = true;
  };
  popBurstGroup.add(popPuffsMesh);

  const popSparklesMesh = new THREE.InstancedMesh(shared.popSparklesGeo, shared.popSparklesMat, 22);
  popSparklesMesh.castShadow = false;
  popSparklesMesh.receiveShadow = false;
  popSparklesMesh.frustumCulled = false;
  popSparklesMesh.renderOrder = 6;
  for (let i = 0; i < 22; i++) popSparklesMesh.setMatrixAt(i, _identityMat);
  popSparklesMesh.instanceMatrix.needsUpdate = true;
  popSparklesMesh.onBeforeRender = () => {
    const u = shared.popSparklesMat.uniforms;
    u.uAge.value = state.popAge;
    u.uColor.value.copy(state.candyColor);
    u.uGlowColor.value.copy(state.candyGlow);
    shared.popSparklesMat.uniformsNeedUpdate = true;
  };
  popBurstGroup.add(popSparklesMesh);

  // ============================================================================
  // Helpers & Public API Methods
  // ============================================================================

  function reattachStarIfNeeded() {
    if (state.starDetached || starMesh.parent !== bodyPivot) {
      bodyPivot.add(starMesh);
      starMesh.position.copy(candyRestLocal);
      starMesh.rotation.set(0, 0, 0);
      starMesh.scale.setScalar(1.0);
      state.starDetached = false;
      state.starFloatVel.set(0, 0, 0);
    }
  }

  function restoreFromPop() {
    squashRig.visible = true;
    squashRig.scale.set(1, 1, 1);
    squashRig.position.set(0, 0, 0);
    popBurstGroup.visible = false;
    state.popTimer = 0;
    state.popBurstFired = false;
    state.popAge = 0;
    state.furSwell = 1.0;
    state.giggleAmount = 0;
    reattachStarIfNeeded();
  }

  function setState(nextState) {
    if (state.disposed) return;
    if (nextState === 'pop') {
      triggerPop();
      return;
    }
    if (state.mode === 'pop') {
      restoreFromPop();
    }
    state.mode = nextState;

    if (nextState === 'hop') {
      state.squashVel = -3.8; // Anticipation crouch impulse
    } else if (nextState === 'tickled') {
      state.squashVel = 3.2;  // Joyful spring bounce
    }
  }

  function setColor(nextColor) {
    const p = resolveCandyPreset(nextColor);
    state.candyColor.setHex(p.base);
    state.candyGlow.setHex(p.glow);
  }

  function lookAt(vec3) {
    if (!vec3) {
      state.lookTarget = null;
      return;
    }
    if (!state.lookTarget) state.lookTarget = new THREE.Vector3();
    state.lookTarget.copy(vec3);
  }

  function setDetailLevel(shells) {
    const clamped = Math.max(1, Math.min(MAX_SHELLS, Math.round(shells)));
    state.detailLevel = clamped;
    furMesh.count = clamped;
  }

  function triggerPop(onRelease = null) {
    if (state.disposed) return;
    if (state.mode === 'pop' && state.popBurstFired) {
      // Allow re-triggering pop cleanly for rapid testing
      restoreFromPop();
    }
    state.mode = 'pop';
    state.popTimer = 0;
    state.popBurstFired = false;
    state.popAge = 0;
    state.onPopRelease = typeof onRelease === 'function' ? onRelease : null;
    state.squashVel = 4.2;
  }

  // ============================================================================
  // Frame Update Loop (Quest 3 zero-allocation hot path)
  // ============================================================================

  function update(dt, velocityVec3 = null) {
    if (state.disposed) return;
    const step = Math.min(Math.max(dt, 0.0), 0.05);
    state.time += step;
    const t = state.time + state.phaseOffset;

    // 1. Update world-to-local gravity & velocity fur sway
    group.getWorldQuaternion(_q1);
    _q1.invert();
    state.localDown.copy(_worldDown).applyQuaternion(_q1).normalize();

    const vx = velocityVec3 ? velocityVec3.x : 0;
    const vy = velocityVec3 ? velocityVec3.y : 0;
    const vz = velocityVec3 ? velocityVec3.z : 0;
    const horizSpeed = Math.hypot(vx, vz);

    // Detect external landing impact for automatic squash-and-stretch
    if (velocityVec3 && state.prevVelY < -0.18 && vy >= -0.05) {
      state.squashVel -= Math.min(8.5, Math.abs(state.prevVelY) * 6.5);
    }
    state.prevVelY = vy;

    // 2. Built-in Hop motion (on internal squashRig so external game physics stay clean)
    let internalVy = 0;
    if (state.mode === 'hop') {
      state.hopClock += step * 5.6;
      const cycle = (state.hopClock % (Math.PI * 2)) / (Math.PI * 2); // 0..1
      if (cycle < 0.72) {
        const airT = cycle / 0.72;
        state.hopY = Math.sin(airT * Math.PI) * 0.095;
      } else {
        state.hopY = 0;
      }
      internalVy = step > 0.0001 ? (state.hopY - state.hopPrevY) / step : 0;
      // Trigger juicy landing squash when touching down
      if (state.hopPrevY > 0.002 && state.hopY <= 0.002) {
        state.squashVel = -6.8;
      } else if (state.hopPrevY <= 0.002 && state.hopY > 0.002) {
        state.squashVel = 5.4;
      }
      state.hopPrevY = state.hopY;
    } else {
      state.hopY = THREE.MathUtils.lerp(state.hopY, 0, Math.min(1, step * 14));
      state.hopPrevY = state.hopY;
    }
    squashRig.position.y = state.hopY;

    // Combine external + internal velocity into damped world lag vector for fur wobble
    _v1.set(-vx, -(vy + internalVy), -vz);
    if (state.mode === 'tickled') {
      _v1.x += Math.sin(t * 28.0) * 0.42;
      _v1.y += Math.cos(t * 22.0) * 0.25;
    }
    const maxLag = 0.85;
    if (_v1.lengthSq() > maxLag * maxLag) _v1.setLength(maxLag);
    const lagAlpha = 1.0 - Math.exp(-11.0 * step);
    state.worldLag.lerp(_v1, lagAlpha);
    state.localLag.copy(state.worldLag).applyQuaternion(_q1);

    // 3. Pop Sequence Choreography
    if (state.mode === 'pop') {
      state.popTimer += step;
      const SWELL_DURATION = 0.54;
      const BURST_DURATION = 1.05;

      if (!state.popBurstFired) {
        const p = Math.min(1.0, state.popTimer / SWELL_DURATION);
        // Accelerating elastic swell + giggle shiver right before burst
        const swellEase = p * p * (3 - 2 * p);
        const s = 1.0 + 0.36 * swellEase + Math.sin(p * 34.0) * 0.045 * p;
        squashRig.scale.set(s, s * (1.0 - 0.05 * Math.sin(p * 28.0)), s);

        const shiver = (0.002 + 0.006 * p) * Math.sin(state.time * 68.0);
        bodyPivot.position.set(shiver, BODY_CENTER_Y + Math.cos(state.time * 54.0) * 0.003 * p, 0);

        state.furSwell = 1.0 + 0.55 * swellEase;
        state.giggleAmount = 0.6 + 1.4 * p;
        state.candyPulse = 0.4 + 1.6 * p;

        // Surprised O O eyes!
        state.squintValue = 0.0;
        state.blinkValue = 0.0;
        state.pupilScale = THREE.MathUtils.lerp(1.0, 0.54, Math.min(1, p * 2.5));
        state.eyeScale.set(1.0 + 0.22 * swellEase, 1.0 + 0.24 * swellEase);
        state.gaze.set(Math.sin(state.time * 55.0) * 0.06, Math.cos(state.time * 48.0) * 0.06);
        state.blushIntensity = 0.95;

        // Fling arms wide in joyful surprise
        const fling = swellEase;
        state.L0.set(-0.056, -0.002, 0.010);
        state.L1.set(-0.095 - 0.025 * fling, 0.015 + 0.02 * fling, 0.022);
        state.L2.set(-0.115 - 0.03 * fling, 0.035 + 0.03 * fling, 0.045);
        state.L3.set(-0.125 - 0.025 * fling, 0.055 + 0.03 * fling + Math.sin(state.time * 40) * 0.01, 0.062);

        state.R0.set( 0.056, -0.002, 0.010);
        state.R1.set( 0.095 + 0.025 * fling, 0.015 + 0.02 * fling, 0.022);
        state.R2.set( 0.115 + 0.03 * fling, 0.035 + 0.03 * fling, 0.045);
        state.R3.set( 0.125 + 0.025 * fling, 0.055 + 0.03 * fling - Math.sin(state.time * 40) * 0.01, 0.062);

        // Candy spins excitedly
        starMesh.rotation.y += step * (5.0 + 12.0 * p);
        starMesh.rotation.x += step * 3.0;
        starMesh.position.copy(candyRestLocal);
        starMesh.position.z += 0.018 * swellEase;

        if (state.popTimer >= SWELL_DURATION) {
          // BURST! Hide soot body, launch puffs + sparkles, detach glowing star candy
          state.popBurstFired = true;
          state.popAge = 0.001;
          squashRig.visible = false;
          popBurstGroup.visible = true;
          popBurstGroup.position.set(0, BODY_CENTER_Y + state.hopY, 0);

          if (!state.starDetached) {
            state.starDetached = true;
            if (group.parent) {
              group.parent.attach(starMesh);
            } else {
              group.attach(starMesh);
            }
            state.starFloatVel.set(0, 0.24 * scale, 0);
          }

          if (state.onPopRelease) {
            state.onPopRelease(starMesh);
          }
        }
      } else {
        // Post-burst: animate fading soot puffs + sparkles + gentle candy float
        state.popAge = Math.min(1.0, (state.popTimer - SWELL_DURATION) / BURST_DURATION);
        if (state.popAge >= 1.0) {
          popBurstGroup.visible = false;
        }
        state.candyPulse = Math.max(0.25, 1.4 * (1.0 - state.popAge));

        // Gentle buoyant upward pop-bob on detached starMesh (until game takes control)
        if (starMesh.parent) {
          starMesh.position.addScaledVector(state.starFloatVel, step);
          state.starFloatVel.multiplyScalar(Math.exp(-4.2 * step));
          starMesh.position.y += Math.sin(state.time * 3.2) * 0.00035 * scale;
          starMesh.rotation.y += step * 1.8;
          starMesh.rotation.z = Math.sin(state.time * 2.1) * 0.16;
        }
      }
      return;
    }

    // 4. Soft-body spring squash & stretch (volume-preserving)
    const stiffness = 145.0;
    const damping = 13.5;
    const springAcc = -stiffness * state.squash - damping * state.squashVel;
    state.squashVel += springAcc * step;
    state.squash += state.squashVel * step;

    const breathe = Math.sin(t * 2.7) * 0.032;
    const tickleSquish = state.mode === 'tickled' ? Math.sin(t * 22.0) * 0.065 : 0;
    const stretchY = THREE.MathUtils.clamp(1.0 + state.squash + breathe + tickleSquish, 0.68, 1.38);
    const stretchXZ = 1.0 / Math.sqrt(stretchY);
    squashRig.scale.set(stretchXZ, stretchY, stretchXZ);

    // Subtle body sway & tickle giggle wiggle
    const tickleWiggle = state.mode === 'tickled' ? 1.0 : 0.0;
    state.giggleAmount = THREE.MathUtils.lerp(state.giggleAmount, tickleWiggle, Math.min(1, step * 12));
    state.furSwell = THREE.MathUtils.lerp(state.furSwell, state.mode === 'tickled' ? 1.12 : 1.0, Math.min(1, step * 10));

    const bodyTiltZ = state.mode === 'tickled'
      ? Math.sin(t * 24.0) * 0.15
      : Math.sin(t * 1.7) * 0.035;

    // 5. Eye Tracking (lookAt), Autonomous Curious Gaze & Random Blinking
    if (state.lookTarget) {
      _v2.copy(state.lookTarget);
      bodyPivot.worldToLocal(_v2);
      const zSafe = Math.max(_v2.z, 0.05);
      const yaw = Math.atan2(_v2.x, zSafe);
      const pitch = Math.atan2(_v2.y, Math.hypot(_v2.x, zSafe));
      state.gazeDesired.set(
        THREE.MathUtils.clamp(yaw * 0.58, -0.36, 0.36),
        THREE.MathUtils.clamp(pitch * 0.58, -0.30, 0.32)
      );
      state.headYaw = THREE.MathUtils.lerp(state.headYaw, THREE.MathUtils.clamp(yaw * 0.22, -0.22, 0.22), Math.min(1, step * 7));
      state.headPitch = THREE.MathUtils.lerp(state.headPitch, THREE.MathUtils.clamp(-pitch * 0.16, -0.14, 0.14), Math.min(1, step * 7));
    } else {
      state.wanderTimer -= step;
      if (state.wanderTimer <= 0) {
        state.wanderTimer = 1.2 + Math.random() * 2.6;
        state.gazeDesired.set((Math.random() - 0.5) * 0.42, (Math.random() - 0.42) * 0.26);
      }
      state.headYaw = THREE.MathUtils.lerp(state.headYaw, state.gazeDesired.x * 0.28, Math.min(1, step * 4));
      state.headPitch = THREE.MathUtils.lerp(state.headPitch, -state.gazeDesired.y * 0.18, Math.min(1, step * 4));
    }

    state.gaze.lerp(state.gazeDesired, 1.0 - Math.exp(-13.0 * step));

    // Random natural blinking (paused during happy squint)
    if (state.mode !== 'tickled') {
      if (state.blinkProgress >= 0) {
        state.blinkProgress += step / 0.145; // 145ms crisp cartoon blink
        if (state.blinkProgress >= 1.0) {
          state.blinkProgress = -1;
          state.blinkValue = 0;
          if (state.doubleBlinkPending) {
            state.doubleBlinkPending = false;
            state.blinkTimer = 0.09;
          }
        } else {
          state.blinkValue = Math.sin(state.blinkProgress * Math.PI);
        }
      } else {
        state.blinkTimer -= step;
        if (state.blinkTimer <= 0) {
          state.blinkProgress = 0;
          state.doubleBlinkPending = Math.random() < 0.24;
          state.blinkTimer = 2.1 + Math.random() * 3.4;
        }
      }
    } else {
      state.blinkValue = THREE.MathUtils.lerp(state.blinkValue, 0, Math.min(1, step * 16));
    }

    // Expression transitions
    const targetSquint = state.mode === 'tickled' ? 1.0 : 0.0;
    state.squintValue = THREE.MathUtils.lerp(state.squintValue, targetSquint, Math.min(1, step * 14));

    const targetPupil = state.mode === 'hop' ? 1.08 : 1.0;
    state.pupilScale = THREE.MathUtils.lerp(state.pupilScale, targetPupil, Math.min(1, step * 10));

    const targetEyeX = state.mode === 'tickled' ? 1.06 : state.mode === 'hop' ? 1.04 : 1.0;
    const targetEyeY = state.mode === 'tickled' ? 0.90 : state.mode === 'hop' ? 1.07 : 1.0;
    state.eyeScale.x = THREE.MathUtils.lerp(state.eyeScale.x, targetEyeX, Math.min(1, step * 12));
    state.eyeScale.y = THREE.MathUtils.lerp(state.eyeScale.y, targetEyeY, Math.min(1, step * 12));

    const targetBlush = state.mode === 'tickled' ? 0.96 : 0.68;
    state.blushIntensity = THREE.MathUtils.lerp(state.blushIntensity, targetBlush, Math.min(1, step * 10));

    bodyPivot.position.set(0, BODY_CENTER_Y, 0);
    bodyPivot.rotation.set(state.headPitch, state.headYaw, bodyTiltZ);

    // 6. Procedural Noodle Arms & Candy Hugging / Excited Wiggling
    const armBreath = Math.sin(t * 2.7) * 0.004;
    if (state.mode === 'tickled') {
      // Excited noodle-arm flail & wiggle!
      const wL = Math.sin(t * 26.0);
      const wR = Math.sin(t * 26.0 + 1.9);
      const w2 = Math.cos(t * 19.0);

      state.L0.set(-0.056, -0.004, 0.010);
      state.L1.set(-0.098, 0.006 + wL * 0.018, 0.032 + w2 * 0.012);
      state.L2.set(-0.112 + w2 * 0.014, 0.022 + wL * 0.028, 0.068);
      state.L3.set(-0.088 + w2 * 0.016, 0.034 - wL * 0.032, 0.095);

      state.R0.set( 0.056, -0.004, 0.010);
      state.R1.set( 0.098, 0.006 + wR * 0.018, 0.032 - w2 * 0.012);
      state.R2.set( 0.112 - w2 * 0.014, 0.022 + wR * 0.028, 0.068);
      state.R3.set( 0.088 - w2 * 0.016, 0.034 - wR * 0.032, 0.095);

      state.candyPulse = THREE.MathUtils.lerp(state.candyPulse, 0.85, Math.min(1, step * 10));
    } else if (state.mode === 'hop') {
      // Playful bouncy hug with floppy elbows reacting to jump height
      const airLift = state.hopY * 0.35;
      const sway = Math.sin(t * 11.0) * 0.008;

      state.L0.set(-0.056, -0.004, 0.010);
      state.L1.set(-0.096, -0.008 - airLift * 0.6, 0.036);
      state.L2.set(-0.074, -0.014 + airLift * 0.4 + sway, 0.094);
      state.L3.set(-0.034, -0.008 + airLift * 0.5, 0.106);

      state.R0.set( 0.056, -0.004, 0.010);
      state.R1.set( 0.096, -0.008 - airLift * 0.6, 0.036);
      state.R2.set( 0.074, -0.014 + airLift * 0.4 - sway, 0.094);
      state.R3.set( 0.034, -0.008 + airLift * 0.5, 0.106);

      state.candyPulse = THREE.MathUtils.lerp(state.candyPulse, 0.35, Math.min(1, step * 8));
    } else {
      // Cozy idle hugging the glowing Konpeito star candy
      const microWiggleL = Math.sin(t * 3.1) * 0.003;
      const microWiggleR = Math.cos(t * 2.9) * 0.003;

      state.L0.set(-0.056, -0.004, 0.010);
      state.L1.set(-0.092, -0.014 + armBreath, 0.038);
      state.L2.set(-0.072, -0.022 + microWiggleL, 0.096);
      state.L3.set(-0.034, -0.014 + armBreath * 0.6, 0.105);

      state.R0.set( 0.056, -0.004, 0.010);
      state.R1.set( 0.092, -0.014 + armBreath, 0.038);
      state.R2.set( 0.072, -0.022 + microWiggleR, 0.096);
      state.R3.set( 0.034, -0.014 + armBreath * 0.6, 0.105);

      state.candyPulse = THREE.MathUtils.lerp(state.candyPulse, 0.0, Math.min(1, step * 8));
    }

    // Animate held Konpeito candy
    if (!state.starDetached) {
      const bobY = state.mode === 'tickled'
        ? Math.sin(t * 18.0) * 0.006
        : Math.sin(t * 2.7) * 0.0035;
      starMesh.position.set(
        state.mode === 'tickled' ? Math.sin(t * 21.0) * 0.005 : 0,
        candyRestLocal.y + bobY,
        candyRestLocal.z + Math.max(0, (STAR_SOOT_TUNING.furLength - 0.022) * 0.5)
      );
      starMesh.rotation.y += step * (state.mode === 'tickled' ? 4.8 : 0.95);
      starMesh.rotation.x = Math.sin(t * 1.9) * 0.22;
      starMesh.rotation.z = Math.cos(t * 1.6) * 0.16;
    }

    // 7. Tiny Stubby Feet Patter & Bounce
    const patterRate = state.mode === 'tickled' ? 24.0 : horizSpeed > 0.04 ? Math.min(22.0, 9.0 + horizSpeed * 18.0) : 0;
    if (patterRate > 0) {
      state.walkCycle += step * patterRate;
      const sL = Math.max(0, Math.sin(state.walkCycle));
      const sR = Math.max(0, Math.sin(state.walkCycle + Math.PI));
      const lift = state.mode === 'tickled' ? 0.012 : 0.009;
      state.leftFootPos.set(-0.028, sL * lift, 0.006 + Math.cos(state.walkCycle) * 0.007);
      state.rightFootPos.set(0.028, sR * lift, 0.006 + Math.cos(state.walkCycle + Math.PI) * 0.007);
      state.leftFootPitch = -sL * 0.45;
      state.rightFootPitch = -sR * 0.45;
    } else if (state.mode === 'hop' && state.hopY > 0.004) {
      // Cute mid-air foot dangle & kick
      const kick = Math.sin(t * 16.0) * 0.25;
      state.leftFootPos.set(-0.028, 0.003, 0.004);
      state.rightFootPos.set(0.028, 0.003, 0.004);
      state.leftFootPitch = 0.35 + kick;
      state.rightFootPitch = 0.35 - kick;
    } else {
      state.leftFootPos.lerp(_v3.set(-0.028, 0, 0.006), Math.min(1, step * 14));
      state.rightFootPos.lerp(_v3.set(0.028, 0, 0.006), Math.min(1, step * 14));
      state.leftFootPitch = THREE.MathUtils.lerp(state.leftFootPitch, 0, Math.min(1, step * 14));
      state.rightFootPitch = THREE.MathUtils.lerp(state.rightFootPitch, 0, Math.min(1, step * 14));
    }
  }

  function dispose({ disposeDetachedStar = false } = {}) {
    if (state.disposed) return;
    state.disposed = true;

    furMesh.dispose();
    popPuffsMesh.dispose();
    popSparklesMesh.dispose();

    // Preserve starMesh if it was detached for the game's reactor flight, unless explicitly requested
    if (!state.starDetached || disposeDetachedStar) {
      candySparkles.dispose();
      if (starMesh.parent) starMesh.parent.remove(starMesh);
    }

    if (group.parent) {
      group.parent.remove(group);
    }

    releaseSharedResources(pool);
  }

  return {
    group,
    starMesh,
    // PlayWall: the game's adapter (fluffkin-model.js) poses arms, eyes and squash on top of the built-in moods
    state,
    bodyPivot,
    squashRig,
    setState,
    setColor,
    lookAt,
    setDetailLevel,
    triggerPop,
    update,
    dispose,
  };
}

// Deep 5.4-Meter "Void Vault" Stencil Depth World (`group`, MUNCH_PORTAL_REF = 128 / 0x80).
// Built directly on PlayWall's DEPTH-WINDOW recipe (no protruding wooden box frame, no plastic hills):
//   - Flush wall-sized stencil mask (ref 128, renderOrder -90) yields during PlaySystem's unfold.
//   - Displaced heightfield valley (`groundH(x, z)`) with procedural FBM grain, skylight rims,
//     8 live ground light pools, and smooth atmospheric depth fog out to z = -5.4 m.
//   - Central "Void Vault": sculpted dark-obsidian portal basin + swirling energy core + orbiting
//     crystal rune ring deep inside the valley, plus flanking crystal pylons & drifting embers.
//   - Cross-glass handoff: toys fired from the floor pit cross the glass plane and arc straight into
//     the Void Vault inside the depth world, lighting up the whole valley.
import {
  AdditiveBlending,
  AlwaysStencilFunc,
  BoxGeometry,
  BufferGeometry,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  EqualStencilFunc,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  KeepStencilOp,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  OctahedronGeometry,
  PlaneGeometry,
  Points,
  PointsMaterial,
  Quaternion,
  ReplaceStencilOp,
  RingGeometry,
  ShaderMaterial,
  TorusGeometry,
  Vector3,
  Vector4,
} from '@iwsdk/core';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { THEMES } from './themes.js';

export const MUNCH_PORTAL_REF = 128;

const DEEP = 5.4;
const POOL_COUNT = 8;
const MOTES_COUNT = 65;
const SPARK_CAP = 96;
const SPARK_COLORS = [0x00f0ff, 0xff4da6, 0xffd633, 0x62ff9a, 0xb85cff, 0xffffff];

const _mat = new Matrix4();
const _pos = new Vector3();
const _scl = new Vector3();
const _quat = new Quaternion();
const _col = new Color();

const NOISE_GLSL = `
float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.45);
  return fract(p.x * p.y);
}
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * vnoise(p);
    p *= 2.03;
    a *= 0.5;
  }
  return v;
}
`;

function enforcePortalMaskMaterial(mat) {
  mat.colorWrite = false;
  mat.depthWrite = false;
  mat.depthTest = false;
  mat.stencilWrite = true;
  mat.stencilRef = MUNCH_PORTAL_REF;
  mat.stencilWriteMask = 0xff;
  mat.stencilFuncMask = 0xff;
  mat.stencilFunc = AlwaysStencilFunc;
  mat.stencilFail = ReplaceStencilOp;
  mat.stencilZFail = ReplaceStencilOp;
  mat.stencilZPass = ReplaceStencilOp;
}

function applySelfOwnedPortalStencil(root) {
  root.traverse((o) => {
    if (!o.material) return;
    if (o.userData?.isMunchPortalMask) {
      for (const m of [].concat(o.material)) enforcePortalMaskMaterial(m);
      return;
    }
    if (o.userData?.isMunchFrameTrim) return;
    for (const m of [].concat(o.material)) {
      m.stencilWrite = true;
      m.stencilRef = MUNCH_PORTAL_REF;
      m.stencilFuncMask = 0xff;
      m.stencilFunc = EqualStencilFunc;
      m.stencilWriteMask = 0;
      m.stencilFail = KeepStencilOp;
      m.stencilZFail = KeepStencilOp;
      m.stencilZPass = KeepStencilOp;
    }
  });
}

function prepStonePart(geo, colorHex, glow = 0.0) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  if (g.attributes.uv) g.deleteAttribute('uv');
  if (!g.attributes.normal) g.computeVertexNormals();
  const count = g.attributes.position.count;
  const cols = new Float32Array(count * 3);
  const glows = new Float32Array(count);
  _col.setHex(colorHex);
  for (let i = 0; i < count; i++) {
    cols[i * 3] = _col.r;
    cols[i * 3 + 1] = _col.g;
    cols[i * 3 + 2] = _col.b;
    glows[i] = glow;
  }
  g.setAttribute('color', new Float32BufferAttribute(cols, 3));
  g.setAttribute('aGlow', new Float32BufferAttribute(glows, 1));
  geo.dispose();
  return g;
}

function mergeParts(parts) {
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) throw new Error('Monster Munch: failed to merge depth world geometry');
  merged.computeBoundingSphere();
  return merged;
}

export function createDioramaWindow({ PW, PH, wallGroup }) {
  const root = new Group();
  wallGroup.add(root);

  const groundBaseY = -PH * 0.5 - 0.025;
  const vaultZ = -1.65;
  function groundH(x, z) {
    const d = Math.max(0, -z);
    // Keep a level sanctuary basin around the Void Vault at (0, vaultZ), rising gently into valley walls
    const distVault = Math.hypot(x, z - vaultZ);
    const basin = Math.min(1, Math.max(0, (distVault - 0.48) / 0.95));
    const sideWalls = Math.pow(Math.abs(x) / 3.8, 1.8) * 0.65;
    const farRise = Math.max(0, d - 1.2) * 0.16;
    const ridge = Math.sin(x * 1.15 + 0.5) * Math.cos(d * 0.85) * 0.10 + Math.sin(x * 2.4 - d * 1.4) * 0.04;
    return groundBaseY + farRise + (sideWalls + ridge) * basin;
  }

  const vaultY = groundH(0, vaultZ);

  // 1. Flush wall-sized stencil mask (ref 128, renderOrder -90)
  const maskGeo = new PlaneGeometry(PW - 0.006, PH - 0.006);
  const maskMat = new MeshBasicMaterial({ color: 0x000000 });
  enforcePortalMaskMaterial(maskMat);
  const portalMask = new Mesh(maskGeo, maskMat);
  portalMask.position.set(0, 0, 0.002);
  portalMask.renderOrder = -90;
  portalMask.frustumCulled = false;
  portalMask.userData.isMunchPortalMask = true;
  root.add(portalMask);

  // Shared world uniforms (drives sky, ground fog, stone props, and vault energy together)
  const uTime = { value: 0 };
  const uFill = { value: 0 };
  const uGold = { value: 0 };
  const uPulse = { value: 0 };
  const uMode = { value: 0 };
  const uTop = { value: new Color(0x09132e) };
  const uHor = { value: new Color(0x28588f) };
  const uAccentA = { value: new Color(THEMES[0].vortexA) };
  const uAccentB = { value: new Color(THEMES[0].vortexB) };
  const uMoon = { value: new Vector3(0.45, 0.52, -1.0).normalize() };

  // 2. Slim recessed glass-edge progress bar (zero protruding wooden frame)
  const barW = Math.max(0.28, PW - 0.08);
  const barGeo = new PlaneGeometry(barW, 0.016);
  const barMat = new ShaderMaterial({
    uniforms: { uTime, uFill, uGold, uPulse, uAccentA, uAccentB },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uFill;
      uniform float uGold;
      uniform float uPulse;
      uniform vec3 uAccentA;
      uniform vec3 uAccentB;
      varying vec2 vUv;
      void main() {
        float seg = fract(vUv.x * 12.0);
        float segMask = smoothstep(0.06, 0.16, seg) * smoothstep(0.94, 0.84, seg);
        float lit = smoothstep(vUv.x - 0.02, vUv.x + 0.02, max(0.02, uFill));
        vec3 base = mix(uAccentA, uAccentB, vUv.x);
        vec3 gold = vec3(1.0, 0.84, 0.25);
        vec3 col = mix(base, gold, clamp(uGold, 0.0, 1.0));
        float wave = 0.85 + 0.15 * sin(vUv.x * 12.0 - uTime * 4.0);
        float edge = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.75, vUv.y);
        float alpha = segMask * edge * (0.14 + lit * (0.78 + uPulse * 0.22));
        gl_FragColor = vec4(col * (0.4 + lit * 0.9) * wave, alpha);
      }
    `,
  });
  const barMesh = new Mesh(barGeo, barMat);
  barMesh.position.set(0, -PH * 0.5 + 0.022, 0.005);
  barMesh.renderOrder = 1;
  barMesh.userData.isMunchFrameTrim = true;
  root.add(barMesh);

  // 3. Far Twilight / Cosmic Backdrop at z = -DEEP (18 m x 10 m)
  const skyGeo = new PlaneGeometry(18, 10);
  const skyMat = new ShaderMaterial({
    uniforms: { uTime, uFill, uGold, uMode, uTop, uHor, uAccentA, uAccentB, uMoon },
    depthWrite: false,
    vertexShader: `
      varying vec3 vP;
      void main() {
        vP = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uFill;
      uniform float uGold;
      uniform float uMode;
      uniform vec3 uTop;
      uniform vec3 uHor;
      uniform vec3 uAccentA;
      uniform vec3 uAccentB;
      uniform vec3 uMoon;
      varying vec3 vP;
      ${NOISE_GLSL}
      void main() {
        float y = vP.y;
        float light = clamp(0.25 + uFill * 0.65 + uGold * 0.25, 0.0, 1.0);
        vec3 horCol = mix(uHor * 0.72, mix(uHor, uAccentA, 0.22), light);
        vec3 topCol = mix(uTop * 0.70, uTop * 1.25, light);
        vec3 col = mix(horCol, topCol, smoothstep(-0.6, 3.2, y));

        // Drifting clouds / nebula bands
        float n = fbm(vec2(vP.x * 0.28 + uTime * 0.014, y * 0.75 - uTime * 0.005));
        vec3 cloudCol = mix(uAccentB, uAccentA, 0.5) * (0.22 + light * 0.35);
        col = mix(col, col * 1.25 + cloudCol * 0.35, smoothstep(0.46, 0.84, n) * 0.65);

        // Crisp twinkling stars
        vec2 g = floor(vP.xy * 6.5);
        vec2 f = fract(vP.xy * 6.5) - 0.5;
        float h = hash21(g);
        if (h > 0.91 && y > -0.2) {
          vec2 jitter = (vec2(hash21(g + 3.1), hash21(g + 7.7)) - 0.5) * 0.55;
          float star = smoothstep(0.11, 0.0, length(f - jitter));
          float tw = 0.55 + 0.45 * sin(uTime * (1.2 + h * 2.5) + h * 45.0);
          col += vec3(0.95, 0.96, 1.0) * star * tw * (0.45 + 0.55 * light);
        }

        // Celestial moon / planet with soft halo
        vec2 moonCenter = vec2(uMoon.x * 4.2, uMoon.y * 2.8 + 0.65);
        float md = length(vP.xy - moonCenter);
        vec3 moonCol = mix(vec3(0.75, 0.80, 0.98), mix(vec3(1.0, 0.95, 0.85), uAccentA, 0.25), light);
        col += moonCol * (smoothstep(0.42, 0.39, md) * (0.55 + 0.45 * light) * (0.86 + 0.14 * vnoise(vP.xy * 5.0))
          + exp(-md * md * 1.6) * (0.22 + 0.24 * light));

        // Distant misted mountain ridge silhouette
        float ridge = -0.35 + 0.32 * sin(vP.x * 0.42 + 0.6) + 0.14 * sin(vP.x * 1.3 + 1.9) + 0.05 * sin(vP.x * 3.1);
        float mist = fbm(vec2(vP.x * 0.45 - uTime * 0.018, y * 3.5)) * smoothstep(ridge + 0.8, ridge + 0.1, y) * smoothstep(ridge - 0.1, ridge + 0.2, y);
        col += mix(horCol, vec3(0.9, 0.92, 1.0), 0.3) * mist * (0.18 + 0.25 * light);
        vec3 ridgeCol = mix(horCol * 0.55, topCol * 0.85, 0.45);
        col = mix(col, ridgeCol, smoothstep(ridge + 0.02, ridge - 0.02, y) * 0.90);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyMesh = new Mesh(skyGeo, skyMat);
  skyMesh.position.set(0, 1.0, -DEEP);
  skyMesh.renderOrder = -85;
  skyMesh.frustumCulled = false;
  root.add(skyMesh);

  // 4. Displaced Heightfield Terrain with live ground light pools + depth fog
  const GW = PW + 13;
  const GD = DEEP + 0.25;
  const gGeo = new PlaneGeometry(GW, GD, 110, 56);
  gGeo.rotateX(-Math.PI / 2);
  {
    const P = gGeo.attributes.position;
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i);
      const z = P.getZ(i) - GD * 0.5 + 0.06;
      P.setZ(i, z);
      P.setY(i, groundH(x, z));
    }
    gGeo.computeVertexNormals();
  }

  const pools = Array.from({ length: POOL_COUNT }, () => new Vector4(0, 1.65, 0, 0.25));
  const poolCols = Array.from({ length: POOL_COUNT }, () => new Color(0x00e5ff));
  const groundMat = new ShaderMaterial({
    uniforms: {
      uTime, uFill, uGold, uPulse, uTop, uHor, uAccentA, uAccentB,
      uPool: { value: pools },
      uPoolCol: { value: poolCols },
    },
    vertexShader: `
      varying vec3 vP;
      varying vec3 vN;
      void main() {
        vP = position;
        vN = normal;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uFill;
      uniform float uGold;
      uniform float uPulse;
      uniform vec3 uTop;
      uniform vec3 uHor;
      uniform vec3 uAccentA;
      uniform vec3 uAccentB;
      uniform vec4 uPool[${POOL_COUNT}];
      uniform vec3 uPoolCol[${POOL_COUNT}];
      varying vec3 vP;
      varying vec3 vN;
      ${NOISE_GLSL}
      void main() {
        float depth = max(0.0, -vP.z);
        vec2 q = vec2(vP.x, depth);
        float light = clamp(0.25 + uFill * 0.65 + uGold * 0.25, 0.0, 1.0);

        // Rich textured dark slate/twilight valley soil with micro-grain
        float n = fbm(q * 2.2);
        vec3 groundDark = mix(uTop * 0.42, vec3(0.05, 0.05, 0.09), 0.45);
        vec3 groundMid = mix(uHor * 0.34, vec3(0.11, 0.12, 0.19), 0.35);
        vec3 col = mix(groundDark, groundMid, n);
        col *= 0.84 + 0.34 * step(0.68, hash21(floor(q * 95.0)));

        // Slope rims catch the sky & moon
        float slope = clamp(1.0 - max(0.0, vN.y), 0.0, 1.0);
        col += uHor * 0.36 * slope * (0.4 + 0.6 * light) + uTop * 0.45 * pow(slope, 2.0);

        // Live glowing light pools from the Void Vault and valley crystal pylons
        vec3 glow = vec3(0.0);
        for (int i = 0; i < ${POOL_COUNT}; i++) {
          vec2 d = q - uPool[i].xy;
          glow += uPoolCol[i] * uPool[i].z * exp(-dot(d, d) / max(0.04, uPool[i].w));
        }
        col = col * (0.60 + 0.65 * light) + glow * 0.72;

        // Atmospheric distance fog melting smoothly into the sky horizon
        vec3 fogCol = mix(uHor * 0.74, mix(uHor, uAccentA, 0.18), light);
        col = mix(col, fogCol, smoothstep(0.6, ${DEEP.toFixed(1)}, depth) * 0.90);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const groundMesh = new Mesh(gGeo, groundMat);
  groundMesh.renderOrder = -80;
  groundMesh.frustumCulled = false;
  root.add(groundMesh);

  // 5. Central "Void Vault" + Valley Crystal Pylons (2 draw calls, fogged & rim-lit!)
  const stoneMat = new ShaderMaterial({
    uniforms: { uTime, uFill, uGold, uPulse, uTop, uHor, uAccentA, uAccentB },
    vertexColors: true,
    vertexShader: `
      attribute float aGlow;
      varying vec3 vColor;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      varying vec3 vWorldPos;
      varying float vGlow;
      void main() {
        vColor = color;
        vGlow = aGlow;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mv.xyz;
        vNormal = normalize(normalMatrix * normal);
        vWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uFill;
      uniform float uGold;
      uniform float uPulse;
      uniform vec3 uTop;
      uniform vec3 uHor;
      uniform vec3 uAccentA;
      uniform vec3 uAccentB;
      varying vec3 vColor;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      varying vec3 vWorldPos;
      varying float vGlow;
      void main() {
        float light = clamp(0.25 + uFill * 0.65 + uGold * 0.25, 0.0, 1.0);
        vec3 N = normalize(vNormal);
        vec3 V = normalize(vViewPos);
        float rim = pow(1.0 - clamp(abs(dot(N, V)), 0.0, 1.0), 2.2);
        float up = clamp(N.y * 0.5 + 0.5, 0.0, 1.0);

        vec3 base = vColor * (0.35 + 0.55 * up) * (0.65 + 0.55 * light);
        base += mix(uHor, uAccentA, 0.35) * rim * (0.28 + 0.45 * light);

        vec3 glowCol = mix(vColor, mix(uAccentA, vec3(1.0, 0.88, 0.35), uGold), 0.45);
        float pulseGlow = 0.45 + 0.75 * light + uPulse * 0.65;
        vec3 col = base + glowCol * vGlow * pulseGlow;

        float depth = max(0.0, -vWorldPos.z);
        vec3 fogCol = mix(uHor * 0.74, mix(uHor, uAccentA, 0.18), light);
        col = mix(col, fogCol, smoothstep(0.6, ${DEEP.toFixed(1)}, depth) * 0.88);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  // Build the Void Vault obsidian crater + flanking valley crystal/lantern pylons in 1 merged mesh
  const vaultParts = [];
  const basePlinth = new CylinderGeometry(0.46, 0.58, 0.14, 16);
  basePlinth.translate(0, vaultY + 0.05, vaultZ);
  vaultParts.push(prepStonePart(basePlinth, 0x1a1c2b, 0.0));

  const innerLip = new TorusGeometry(0.36, 0.068, 12, 24);
  innerLip.rotateX(Math.PI / 2);
  innerLip.translate(0, vaultY + 0.13, vaultZ);
  vaultParts.push(prepStonePart(innerLip, 0x25283d, 0.12));

  // 4 sculpted obsidian monolith ribs leaning into the Void Vault
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
    const rib = new BoxGeometry(0.09, 0.36, 0.13);
    rib.rotateX(0.28);
    rib.rotateY(a);
    rib.translate(Math.sin(a) * 0.40, vaultY + 0.21, vaultZ + Math.cos(a) * 0.40);
    vaultParts.push(prepStonePart(rib, 0x1e2235, 0.05));

    const rune = new OctahedronGeometry(0.042, 0);
    rune.translate(Math.sin(a) * 0.38, vaultY + 0.40, vaultZ + Math.cos(a) * 0.38);
    vaultParts.push(prepStonePart(rune, 0x00f0ff, 1.0));
  }

  // Valley lantern/crystal pylons at 3 depths for strong stereo parallax
  const pylonPos = [
    [-0.78, -0.92, 0.22],
    [0.80, -0.98, 0.22],
    [-1.25, -2.05, 0.34],
    [1.22, -2.12, 0.34],
    [-1.78, -3.25, 0.46],
    [1.75, -3.32, 0.46],
  ];
  for (let i = 0; i < pylonPos.length; i++) {
    const [px, pz, s] = pylonPos[i];
    const py = groundH(px, pz);
    const colGeo = new CylinderGeometry(s * 0.26, s * 0.38, s * 1.15, 7);
    colGeo.translate(px, py + s * 0.55, pz);
    vaultParts.push(prepStonePart(colGeo, 0x1b2033, 0.02));

    const crystal = new ConeGeometry(s * 0.24, s * 0.65, 6);
    crystal.translate(px, py + s * 1.38, pz);
    vaultParts.push(prepStonePart(crystal, i % 2 === 0 ? 0x00e5ff : 0xff4da6, 0.95));

    if (i < POOL_COUNT - 1) {
      pools[i + 1].set(px, -pz, 0.35, 0.32 + s * 0.6);
    }
  }

  const vaultStaticMesh = new Mesh(mergeParts(vaultParts), stoneMat);
  vaultStaticMesh.renderOrder = -70;
  vaultStaticMesh.frustumCulled = false;
  root.add(vaultStaticMesh);

  // 6. Glowing Swirling Portal Core inside the Void Vault basin
  const coreGeo = new CircleGeometry(0.34, 28);
  coreGeo.rotateX(-Math.PI / 2);
  const coreMat = new ShaderMaterial({
    uniforms: { uTime, uFill, uGold, uPulse, uAccentA, uAccentB },
    side: DoubleSide,
    vertexShader: `
      varying vec2 vLocal;
      void main() {
        vLocal = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uFill;
      uniform float uGold;
      uniform float uPulse;
      uniform vec3 uAccentA;
      uniform vec3 uAccentB;
      varying vec2 vLocal;
      void main() {
        float r = length(vLocal) / 0.34;
        float a = atan(vLocal.y, vLocal.x);
        float spin = a - uTime * (1.8 + uFill * 2.4 + uGold * 2.0) + r * 5.0;
        float spiral = 0.5 + 0.5 * sin(spin * 4.0);
        vec3 baseA = mix(uAccentA, vec3(1.0, 0.86, 0.22), uGold);
        vec3 baseB = mix(uAccentB, vec3(1.0, 0.55, 0.14), uGold);
        vec3 inner = mix(vec3(0.02, 0.015, 0.05), mix(baseA, baseB, spiral), smoothstep(0.08, 0.92, r));
        float ring = exp(-pow((r - 0.78) / 0.14, 2.0));
        vec3 col = inner * (0.55 + uFill * 0.75 + uPulse * 0.85) + baseA * ring * (0.45 + uPulse * 0.65);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const coreMesh = new Mesh(coreGeo, coreMat);
  coreMesh.position.set(0, vaultY + 0.135, vaultZ);
  coreMesh.renderOrder = -68;
  coreMesh.frustumCulled = false;
  root.add(coreMesh);

  // 7. Floating Rotating Energy Halo above the Void Vault
  const haloGeo = new TorusGeometry(0.42, 0.018, 8, 32);
  const haloMat = new ShaderMaterial({
    uniforms: { uTime, uFill, uGold, uPulse, uAccentA, uAccentB },
    vertexShader: `
      varying vec3 vP;
      void main() {
        vP = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uFill;
      uniform float uGold;
      uniform float uPulse;
      uniform vec3 uAccentA;
      uniform vec3 uAccentB;
      varying vec3 vP;
      void main() {
        float a = atan(vP.y, vP.x);
        float wave = 0.5 + 0.5 * sin(a * 4.0 - uTime * 3.5);
        vec3 c = mix(uAccentA, uAccentB, wave);
        c = mix(c, vec3(1.0, 0.88, 0.28), uGold);
        gl_FragColor = vec4(c * (0.75 + uFill * 0.6 + uPulse * 0.75), 1.0);
      }
    `,
  });
  const haloMesh = new Mesh(haloGeo, haloMat);
  haloMesh.position.set(0, vaultY + 0.44, vaultZ);
  haloMesh.renderOrder = -66;
  haloMesh.frustumCulled = false;
  root.add(haloMesh);

  // 8. Drifting Atmospheric Motes / Fireflies at all depths
  const motePos = new Float32Array(MOTES_COUNT * 3);
  const moteBase = [];
  for (let i = 0; i < MOTES_COUNT; i++) {
    const d = 0.35 + Math.random() * (DEEP - 0.7);
    const x = (Math.random() - 0.5) * (PW + d * 1.4);
    const y = groundH(x, -d) + 0.12 + Math.random() * 1.35;
    moteBase.push({ x, y, z: -d, ph: Math.random() * Math.PI * 2, spd: 0.4 + Math.random() * 0.8 });
    motePos[i * 3] = x;
    motePos[i * 3 + 1] = y;
    motePos[i * 3 + 2] = -d;
  }
  const moteGeo = new BufferGeometry();
  moteGeo.setAttribute('position', new Float32BufferAttribute(motePos, 3));
  const moteMat = new PointsMaterial({
    color: 0xffffff,
    size: 0.032,
    transparent: true,
    opacity: 0.75,
    blending: AdditiveBlending,
    depthWrite: false,
  });
  const motePoints = new Points(moteGeo, moteMat);
  motePoints.renderOrder = -64;
  motePoints.frustumCulled = false;
  root.add(motePoints);

  // 9. Stencilled Vault Comets & Celebratory Sky Sparks (1 InstancedMesh draw call)
  const sparkGeo = new OctahedronGeometry(0.028, 0);
  const sparkMat = new MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const sparkMesh = new InstancedMesh(sparkGeo, sparkMat, SPARK_CAP);
  sparkMesh.frustumCulled = false;
  sparkMesh.renderOrder = -62;
  sparkMesh.visible = false;
  root.add(sparkMesh);

  const sparks = [];
  let sparkCursor = 0;
  for (let i = 0; i < SPARK_CAP; i++) {
    sparks.push({ active: false, x: 0, y: 0, z: vaultZ, vx: 0, vy: 0, vz: 0, age: 0, life: 1, gravity: 2.2, scale: 1 });
    _mat.makeScale(0, 0, 0);
    sparkMesh.setMatrixAt(i, _mat);
    sparkMesh.setColorAt(i, _col.setHex(SPARK_COLORS[i % SPARK_COLORS.length]));
  }
  sparkMesh.instanceMatrix.needsUpdate = true;
  if (sparkMesh.instanceColor) sparkMesh.instanceColor.needsUpdate = true;

  let goldBlend = 0;
  let pulseVal = 0;
  let stencilDirty = true;

  function allocSpark() {
    const idx = sparkCursor;
    sparkCursor = (sparkCursor + 1) % SPARK_CAP;
    return { s: sparks[idx], idx };
  }

  function triggerVaultPulse(strength = 1.0) {
    pulseVal = Math.min(1.6, Math.max(pulseVal, strength));
  }

  function spawnVaultSplash(x, y, colorHex = 0x00f0ff) {
    triggerVaultPulse(0.85);
    const clampedX = Math.max(-PW * 0.42, Math.min(PW * 0.42, x));
    const clampedY = Math.max(-PH * 0.42, Math.min(PH * 0.42, y));
    for (let i = 0; i < 4; i++) {
      const { s, idx } = allocSpark();
      s.active = true;
      s.x = clampedX + (Math.random() - 0.5) * 0.06;
      s.y = clampedY + (Math.random() - 0.5) * 0.06;
      s.z = -0.04;
      const dur = 0.42 + Math.random() * 0.14;
      s.vx = (-s.x + (Math.random() - 0.5) * 0.25) / dur;
      s.vy = ((vaultY + 0.16) - s.y + 0.35) / dur;
      s.vz = (vaultZ - s.z) / dur;
      s.gravity = 2.4;
      s.age = 0;
      s.life = dur;
      s.scale = i === 0 ? 1.55 : 0.85;
      _col.setHex(i === 0 ? colorHex : SPARK_COLORS[(Math.random() * SPARK_COLORS.length) | 0]);
      sparkMesh.setColorAt(idx, _col);
    }
    if (sparkMesh.instanceColor) sparkMesh.instanceColor.needsUpdate = true;
  }

  function burstFireworks() {
    triggerVaultPulse(1.5);
    for (let i = 0; i < 48; i++) {
      const { s, idx } = allocSpark();
      const ang = Math.random() * Math.PI * 2;
      const spd = 0.65 + Math.random() * 1.45;
      s.active = true;
      s.x = (Math.random() - 0.5) * 0.35;
      s.y = vaultY + 0.22;
      s.z = vaultZ + (Math.random() - 0.5) * 0.25;
      s.vx = Math.cos(ang) * spd;
      s.vy = 1.6 + Math.random() * 1.8;
      s.vz = Math.sin(ang) * spd * 0.65;
      s.gravity = 2.1;
      s.age = 0;
      s.life = 0.95 + Math.random() * 0.65;
      s.scale = 1.15;
      _col.setHex(SPARK_COLORS[(Math.random() * SPARK_COLORS.length) | 0]);
      sparkMesh.setColorAt(idx, _col);
    }
    if (sparkMesh.instanceColor) sparkMesh.instanceColor.needsUpdate = true;
  }

  function syncPortalStencil() {
    const hubUnfolding = Boolean(skyMesh.material.userData?.pwClip);
    if (hubUnfolding) {
      portalMask.visible = false;
      stencilDirty = true;
      return;
    }
    portalMask.visible = true;
    const needsReassert =
      stencilDirty ||
      !skyMat.stencilWrite ||
      skyMat.stencilRef !== MUNCH_PORTAL_REF ||
      !maskMat.stencilWrite ||
      maskMat.stencilRef !== MUNCH_PORTAL_REF ||
      maskMat.stencilFunc !== AlwaysStencilFunc;
    if (needsReassert) {
      applySelfOwnedPortalStencil(root);
      stencilDirty = false;
    }
  }

  function applyTheme(theme) {
    uMode.value = theme.id === 'candyland' ? 1 : (theme.id === 'neonspace' ? 2 : (theme.id === 'icekingdom' ? 3 : 0));
    uTop.value.setHex(theme.skyTop).multiplyScalar(0.32);
    uHor.value.setHex(theme.skyHorizon).multiplyScalar(0.42);
    uAccentA.value.setHex(theme.vortexA);
    uAccentB.value.setHex(theme.vortexB);
    moteMat.color.setHex(theme.vortexA).lerp(new Color(0xffffff), 0.45);
    pools[0].set(0, -vaultZ, 1.0, 0.85);
    poolCols[0].setHex(theme.vortexA);
    for (let i = 1; i < POOL_COUNT; i++) {
      poolCols[i].setHex(i % 2 === 1 ? theme.vortexA : theme.vortexB);
    }
    stencilDirty = true;
  }

  function getVaultGlassTarget(out) {
    return out.set(0, -PH * 0.04, -0.02);
  }

  function getVaultWorldPos(out) {
    return out.set(0, vaultY + 0.18, vaultZ);
  }

  function update(dt, time, { fillRatio = 0, phase = 'collecting' } = {}) {
    syncPortalStencil();

    const isGold = phase === 'feed_ready' || phase === 'feeding' || phase === 'burping' || phase === 'celebrating';
    uTime.value = time;
    uFill.value += (fillRatio - uFill.value) * (1 - Math.exp(-5.0 * dt));
    goldBlend += ((isGold ? 1 : 0) - goldBlend) * (1 - Math.exp(-6.0 * dt));
    uGold.value = goldBlend;
    pulseVal *= Math.exp(-5.5 * dt);
    uPulse.value = pulseVal;

    // Central Void Vault ground pool brightens with progress + pulses
    pools[0].z = 0.55 + uFill.value * 0.85 + goldBlend * 0.55 + pulseVal * 0.80;
    pools[0].w = 0.65 + uFill.value * 0.65 + pulseVal * 0.35;
    for (let i = 1; i < POOL_COUNT; i++) {
      pools[i].z = 0.25 + uFill.value * 0.65 + goldBlend * 0.35;
    }

    // Orbit and tilt the floating energy halo above the Void Vault
    const spinSpd = 0.8 + uFill.value * 1.4 + goldBlend * 1.8 + pulseVal * 2.0;
    haloMesh.rotation.set(
      Math.PI * 0.36 + Math.sin(time * 1.3) * 0.14,
      time * spinSpd,
      Math.cos(time * 1.1) * 0.10,
    );
    const haloScale = 1.0 + Math.sin(time * 3.0) * 0.03 + pulseVal * 0.14;
    haloMesh.scale.setScalar(haloScale);

    // Drift atmospheric embers/motes gently
    const mp = moteGeo.attributes.position.array;
    for (let i = 0; i < MOTES_COUNT; i++) {
      const m = moteBase[i];
      mp[i * 3] = m.x + Math.sin(time * m.spd + m.ph) * 0.14;
      mp[i * 3 + 1] = m.y + Math.sin(time * m.spd * 0.7 + m.ph * 1.7) * 0.08;
    }
    moteGeo.attributes.position.needsUpdate = true;

    let anySpark = false;
    for (let i = 0; i < SPARK_CAP; i++) {
      const s = sparks[i];
      if (!s.active) continue;
      s.age += dt;
      if (s.age >= s.life) {
        s.active = false;
        _mat.makeScale(0, 0, 0);
        sparkMesh.setMatrixAt(i, _mat);
        continue;
      }
      anySpark = true;
      s.vy -= s.gravity * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      const sc = Math.max(0.01, (1 - s.age / s.life) * s.scale);
      _pos.set(s.x, s.y, s.z);
      _quat.setFromEuler(haloMesh.rotation);
      _scl.setScalar(sc);
      _mat.compose(_pos, _quat, _scl);
      sparkMesh.setMatrixAt(i, _mat);
    }
    sparkMesh.visible = anySpark;
    if (anySpark) sparkMesh.instanceMatrix.needsUpdate = true;
  }

  function dispose() {
    root.removeFromParent();
    maskGeo.dispose();
    maskMat.dispose();
    barGeo.dispose();
    barMat.dispose();
    skyGeo.dispose();
    skyMat.dispose();
    gGeo.dispose();
    groundMat.dispose();
    vaultStaticMesh.geometry.dispose();
    stoneMat.dispose();
    coreGeo.dispose();
    coreMat.dispose();
    haloGeo.dispose();
    haloMat.dispose();
    moteGeo.dispose();
    moteMat.dispose();
    sparkGeo.dispose();
    sparkMat.dispose();
  }

  return {
    root,
    applyTheme,
    update,
    triggerVaultPulse,
    spawnVaultSplash,
    burstFireworks,
    getVaultGlassTarget,
    getVaultWorldPos,
    dispose,
  };
}

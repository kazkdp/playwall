// Beat Flow's Clean, Ring-Free Sculptural 3D Dance Toys & 3D Floor Hardware:
//   Zero stacked gyro cages and zero flat 2D floor decals! Every target shares ONE
//   unified studio language: Deep Obsidian Glass + Luminous Liquid Neon + Jewel Bevels:
//
//   1. Drum Orbs (chest-height beat strikes — ZERO rings):
//      - Compact, glossy deep-obsidian-to-neon Liquid-Glass Beat Orb with crisp studio
//        specular reflections and an internal glowing heart that charges incandescent on beat.
//   2. Sky Chimes (Rainbow Bells — ZERO rings, ZERO soap bubble):
//      - Sculpted 12-facet Crystalline Bell-Drop Spire (LatheGeometry) gleaming with rich
//        jewel refraction and a warm golden crest glow — immediately distinct from round Drums.
//   3. Directional Slice Orbs (Swipes & Disco Sky-Punches — ZERO collar hoops):
//      - Sleek Liquid-Glass Orb bisected by a blazing white-hot cleavage seam + ONE smoothly
//        tapered aerodynamic plasma blade-comet tail pointing cleanly along the slash direction.
//      - Cleaves on hit into two glossy sculpted hemispheres with glowing cut faces.
//   4. Arm-Spread Stretch (ZERO gimbal cages, ZERO ripple rings):
//      - Twin pure Liquid-Glass Cyan/Magenta Hand Orbs linked by a live 3-strand braided
//        harmonic plasma wave that ignites to blazing Liquid Gold as you pull wide apart.
//   5. 3D Beveled Crystal Floor Step Pads (Floor Drops — replaces flat 2D sticker tiles):
//      - Grounded obsidian-glass beveled plinth + luminous perimeter rim + raised 3D beveled
//        directional chevron arrow pointing cleanly Left (Cyan) or Right (Magenta).
//   6. 3D Laser-Gate Jump Hurdles (Floor Drops — replaces flat 2D hazard rectangles):
//      - Twin grounded dark-anodized emitter pylons projecting dual blazing plasma laser beams
//        with a light energy veil and three floating sculpted 3D upward chevrons.
import {
  Group, Mesh, SphereGeometry, CircleGeometry, TorusGeometry, TubeGeometry, LatheGeometry,
  PlaneGeometry, CylinderGeometry, BoxGeometry, ExtrudeGeometry, Shape, Path,
  BufferGeometry, BufferAttribute, CatmullRomCurve3, MeshBasicMaterial, ShaderMaterial,
  Color, DoubleSide, Vector2, Vector3,
} from '@iwsdk/core';
import { GLOW } from './clip.js';
import {
  createStudioMaterials, CYAN_HEX, CYAN_SEC, MAGENTA_HEX, MAGENTA_SEC, GOLD_HEX, GOLD_SEC,
} from './studio-mats.js';

const PAD_POOL = 12;
const SWIPE_POOL = 8;
const SPLIT_POOL = 8;
const STRETCH_POOL = 2;
const STEP_PAD_POOL = 10;
const HURDLE_POOL = 4;

const _v = new Vector3();
const _v2 = new Vector3();
const _look = new Vector3();
const _col = new Color();
const _colSec = new Color();
const _goldCol = new Color(GOLD_HEX);

// Convenience export for shared liquid-jewel / crystal materials
export function createCrystalShellMaterial(win, primaryHex = CYAN_HEX, secondaryHex = CYAN_SEC, studio = null) {
  if (studio) return studio.createLiquidJewel(primaryHex, secondaryHex);
  const tmp = createStudioMaterials(win, m => win.windowClip(m));
  const mat = tmp.createLiquidJewel(primaryHex, secondaryHex);
  tmp.dispose();
  return mat;
}

// ---- Sculpted Crystalline Bell-Drop / Chime Prism Geometry (sleek 12-facet jewel teardrop!) ----
function makeChimeCrystalGeo() {
  const pts = [
    new Vector2(0.001, -0.095),
    new Vector2(0.030, -0.058),
    new Vector2(0.056, -0.015),
    new Vector2(0.068,  0.022),
    new Vector2(0.058,  0.056),
    new Vector2(0.032,  0.082),
    new Vector2(0.001,  0.098),
  ];
  const geo = new LatheGeometry(pts, 12);
  geo.computeVertexNormals();
  return geo;
}

// ---- Smoothly Tapered Aerodynamic Plasma Blade-Comet Tail (points cleanly along +X!) ----
function makeSlashTailGeo(radius = 0.088) {
  const segs = 26;
  const radial = 10;
  const vCount = (segs + 1) * (radial + 1);
  const pos = new Float32Array(vCount * 3);
  const uvs = new Float32Array(vCount * 2);
  const idx = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const cx = -radius * 0.18 + u * (radius + 0.175);
    const cy = Math.sin(u * Math.PI) * 0.015 * (1 - u);
    const cz = 0.014 * (1 - u);

    // Sculpted aerodynamic blade profile: swells cleanly off the orb, tapers sharply to a pointed tip
    const profile = u < 0.18
      ? (0.72 + 0.28 * (u / 0.18))
      : Math.pow(Math.max(0.001, 1 - (u - 0.18) / 0.82), 1.38);
    const rY = 0.0165 * profile;
    const rZ = 0.0105 * profile;

    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      const vi = i * (radial + 1) + j;
      pos[vi * 3] = cx;
      pos[vi * 3 + 1] = cy + Math.sin(a) * rY;
      pos[vi * 3 + 2] = cz + Math.cos(a) * rZ;
      uvs[vi * 2] = u;
      uvs[vi * 2 + 1] = j / radial;
    }
  }

  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * (radial + 1) + j;
      const b = a + (radial + 1);
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }

  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(pos, 3));
  geo.setAttribute('uv', new BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

// Crisp flowing plasma blade-tail shader (tapers into a sleek luminous directional streak)
function makeSlashTailMat(win, hex = CYAN_HEX) {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    toneMapped: false,
    ...GLOW,
    uniforms: {
      ...win.U,
      uCol: { value: new Color(hex) },
      uGold: { value: new Color(GOLD_HEX) },
      uTime: { value: 0 },
      uCharge: { value: 0 },
      uLock: { value: 0 },
      uAlpha: { value: 1 },
    },
    vertexShader: `
      uniform mat4 uToWall;
      varying vec2 vUv;
      varying vec3 vN;
      varying vec3 vV;
      varying vec3 vW;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        vW = (uToWall * modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      ${win.GLSL_FRAG_HEAD}
      uniform vec3 uCol;
      uniform vec3 uGold;
      uniform float uTime;
      uniform float uCharge;
      uniform float uLock;
      uniform float uAlpha;
      varying vec2 vUv;
      varying vec3 vN;
      varying vec3 vV;
      varying vec3 vW;
      void main() {
        windowDiscard(vW);
        float core = pow(clamp(abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0), 1.25);
        float taper = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.08, vUv.x);
        float surge = 0.58 + 0.42 * sin(vUv.x * 16.0 - uTime * (12.0 + uCharge * 6.0));
        vec3 base = mix(uCol, uGold, smoothstep(0.22, 0.95, uLock) * 0.65);
        vec3 col = base * (0.78 + 0.72 * surge + 0.45 * uLock) * (0.55 + 0.65 * core);
        col += vec3(1.0, 0.98, 0.94) * pow(core, 2.4) * (0.55 + 0.45 * surge);
        float a = taper * (0.68 + 0.32 * surge) * uAlpha;
        gl_FragColor = vec4(col * a, a);
      }`,
  });
}

// ---- Helical Braided Plasma Filament Geometry (matches Beat Flow's Melody Waves!) ----
function makeHelixStrandGeo(phase = 0, radius = 0.026, turns = 2.5) {
  const pts = [];
  const segs = 36;
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const env = Math.sin(u * Math.PI);
    const a = u * Math.PI * 2 * turns + phase;
    pts.push(new Vector3(u - 0.5, Math.sin(a) * radius * env, Math.cos(a) * radius * env));
  }
  const curve = new CatmullRomCurve3(pts, false);
  return new TubeGeometry(curve, 36, 0.0062, 7, false);
}

// ---- Live Standing-Wave Plasma-Ribbon Bridge Shader for Arm-Spread Stretch ----
function makeStretchBridgeMat(win) {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    toneMapped: false,
    ...GLOW,
    uniforms: {
      ...win.U,
      uColL: { value: new Color(CYAN_HEX) },
      uColR: { value: new Color(MAGENTA_HEX) },
      uGold: { value: new Color(GOLD_HEX) },
      uProg: { value: 0 },
      uTime: { value: 0 },
      uAlpha: { value: 1 },
    },
    vertexShader: `
      uniform mat4 uToWall;
      uniform float uProg;
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vW;
      void main() {
        vUv = uv;
        vec3 p = position;
        float env = sin(uv.x * 3.14159265);
        float freq = 10.5 + uProg * 15.0;
        float amp = (0.010 + uProg * 0.026) * env;
        p.y += sin(uv.x * freq - uTime * (9.5 + uProg * 13.0)) * amp;
        p.z += cos(uv.x * (freq * 0.75) + uTime * (7.5 + uProg * 10.0)) * amp * 0.55;
        vW = (uToWall * modelMatrix * vec4(p, 1.0)).xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `
      ${win.GLSL_FRAG_HEAD}
      uniform vec3 uColL;
      uniform vec3 uColR;
      uniform vec3 uGold;
      uniform float uProg;
      uniform float uTime;
      uniform float uAlpha;
      varying vec2 vUv;
      varying vec3 vW;
      void main() {
        windowDiscard(vW);
        float center = 1.0 - abs(vUv.y - 0.5) * 2.0;
        float core = pow(clamp(center, 0.0, 1.0), 2.4);
        float edgeGlow = pow(clamp(center, 0.0, 1.0), 0.72) * 0.24;
        float pulse = 0.72 + 0.28 * sin(vUv.x * 24.0 - uTime * (10.0 + uProg * 12.0));
        float endFade = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
        vec3 grad = mix(uColL, uColR, vUv.x);
        grad = mix(grad, uGold, smoothstep(0.32, 0.92, uProg));
        vec3 col = grad * (edgeGlow + core * (1.2 + uProg * 1.15)) * pulse
                 + vec3(1.0, 0.98, 0.92) * pow(clamp(center, 0.0, 1.0), 5.2) * (0.55 + uProg * 0.95);
        float a = (edgeGlow + core) * endFade * uAlpha;
        gl_FragColor = vec4(col * a, a);
      }`,
  });
}

function makeHelixStrandMat(win) {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    toneMapped: false,
    ...GLOW,
    uniforms: {
      ...win.U,
      uColL: { value: new Color(CYAN_HEX) },
      uColR: { value: new Color(MAGENTA_HEX) },
      uGold: { value: new Color(GOLD_HEX) },
      uProg: { value: 0 },
      uTime: { value: 0 },
      uAlpha: { value: 1 },
    },
    vertexShader: `
      uniform mat4 uToWall;
      varying vec2 vUv;
      varying vec3 vW;
      void main() {
        vUv = uv;
        vW = (uToWall * modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      ${win.GLSL_FRAG_HEAD}
      uniform vec3 uColL;
      uniform vec3 uColR;
      uniform vec3 uGold;
      uniform float uProg;
      uniform float uTime;
      uniform float uAlpha;
      varying vec2 vUv;
      varying vec3 vW;
      void main() {
        windowDiscard(vW);
        float endFade = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
        float spark = 0.60 + 0.40 * sin(vUv.x * 22.0 - uTime * (12.0 + uProg * 11.0));
        vec3 grad = mix(uColL, uColR, vUv.x);
        grad = mix(grad, uGold, smoothstep(0.35, 0.92, uProg));
        vec3 col = grad * (0.85 + 0.85 * uProg) * spark + vec3(1.0) * 0.42 * spark;
        float a = endFade * (0.45 + 0.45 * uProg) * uAlpha;
        gl_FragColor = vec4(col * a, a);
      }`,
  });
}

// ---- 3D Floor Drop Geometries (Rounded Beveled Step Pad + Sculpted Arrow + Upward Chevron) ----
function roundedRectShape(hw, hh, r) {
  const s = new Shape();
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r);
  s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return s;
}

function makeStepPlinthGeo() {
  // Normalized 1x1 m rounded chamfered obsidian pad lying flat on XZ (y from 0 to ~0.022 m)
  const s = roundedRectShape(0.47, 0.47, 0.12);
  const g = new ExtrudeGeometry(s, {
    depth: 0.016, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.012, bevelSegments: 2, curveSegments: 8,
  });
  g.rotateX(-Math.PI * 0.5);
  g.translate(0, 0.005, 0);
  g.computeVertexNormals();
  return g;
}

function makeStepRimGeo() {
  const outer = roundedRectShape(0.48, 0.48, 0.125);
  const inner = new Path();
  const hw = 0.425, hh = 0.425, r = 0.095;
  inner.moveTo(-hw + r, -hh);
  inner.lineTo(hw - r, -hh);
  inner.quadraticCurveTo(hw, -hh, hw, -hh + r);
  inner.lineTo(hw, hh - r);
  inner.quadraticCurveTo(hw, hh, hw - r, hh);
  inner.lineTo(-hw + r, hh);
  inner.quadraticCurveTo(-hw, hh, -hw, hh - r);
  inner.lineTo(-hw, -hh + r);
  inner.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  outer.holes.push(inner);
  const g = new ExtrudeGeometry(outer, {
    depth: 0.009, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.004, bevelSegments: 1, curveSegments: 8,
  });
  g.rotateX(-Math.PI * 0.5);
  g.translate(0, 0.017, 0);
  g.computeVertexNormals();
  return g;
}

function makeStepArrowGeo() {
  // Bold sculpted 3D directional chevron pointing RIGHT (+X); flip scale.x for LEFT!
  const s = new Shape();
  s.moveTo(-0.27, -0.105);
  s.lineTo(0.02, -0.105);
  s.lineTo(0.02, -0.255);
  s.lineTo(0.31, 0.0);
  s.lineTo(0.02, 0.255);
  s.lineTo(0.02, 0.105);
  s.lineTo(-0.27, 0.105);
  s.closePath();
  const g = new ExtrudeGeometry(s, {
    depth: 0.014, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.006, bevelSegments: 2,
  });
  g.rotateX(-Math.PI * 0.5);
  g.translate(0, 0.021, 0);
  g.computeVertexNormals();
  return g;
}

function makeUpChevronGeo() {
  // Sculpted 3D upward energy chevron (▲) hovering cleanly above Laser Jump Hurdles!
  const s = new Shape();
  s.moveTo(0, 0.068);
  s.lineTo(0.072, -0.026);
  s.lineTo(0.044, -0.050);
  s.lineTo(0, 0.008);
  s.lineTo(-0.044, -0.050);
  s.lineTo(-0.072, -0.026);
  s.closePath();
  const g = new ExtrudeGeometry(s, {
    depth: 0.012, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2,
  });
  g.center();
  g.computeVertexNormals();
  return g;
}

function makeLaserVeilMat(win) {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    toneMapped: false,
    ...GLOW,
    uniforms: {
      ...win.U,
      uCol: { value: new Color(GOLD_HEX) },
      uTime: { value: 0 },
      uNear: { value: 0 },
      uAlpha: { value: 1 },
    },
    vertexShader: `
      uniform mat4 uToWall;
      varying vec2 vUv;
      varying vec3 vW;
      void main() {
        vUv = uv;
        vW = (uToWall * modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      ${win.GLSL_FRAG_HEAD}
      uniform vec3 uCol;
      uniform float uTime;
      uniform float uNear;
      uniform float uAlpha;
      varying vec2 vUv;
      varying vec3 vW;
      void main() {
        windowDiscard(vW);
        // Clean luminous plasma scan-sheen between upper & lower laser beams (zero ugly hazard blocks!)
        float edgeX = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
        float edgeY = pow(abs(vUv.y - 0.5) * 2.0, 2.2);
        float wave = 0.65 + 0.35 * sin(vUv.x * 18.0 - uTime * 9.5);
        float shimmer = 0.5 + 0.5 * sin(vUv.y * 20.0 - uTime * 7.0);
        vec3 col = uCol * (0.20 + 0.55 * edgeY + 0.16 * shimmer) * wave * (0.85 + 0.45 * uNear);
        col += vec3(1.0, 0.97, 0.88) * pow(edgeY, 3.5) * 0.42;
        float a = clamp((0.18 + 0.48 * edgeY) * edgeX * uAlpha, 0.0, 1.0);
        gl_FragColor = vec4(col * a, a);
      }`,
  });
}

export function createDanceToys(free, win, sharedStudio = null) {
  const clip = m => win.windowClip(m);
  const ownsStudio = !sharedStudio;
  const studio = sharedStudio ?? createStudioMaterials(win, clip);

  // ---- Clean, Compact, Sculpted Geometries (ZERO gyro hoops!) ----
  const drumOrbGeo = new SphereGeometry(0.088, 34, 24);
  const chimeDropGeo = makeChimeCrystalGeo();

  const sliceOrbGeo = new SphereGeometry(0.086, 34, 24);
  const seamRingGeo = new TorusGeometry(0.089, 0.0042, 10, 42);
  seamRingGeo.rotateX(Math.PI * 0.5);
  const seamBladeGeo = new PlaneGeometry(0.195, 0.011);
  const slashTailGeo = makeSlashTailGeo(0.088);

  // Clean 3D Split Hemispheres + Glowing Cleavage Caps
  const hemiTopDomeGeo = new SphereGeometry(0.085, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.5);
  const hemiBotDomeGeo = new SphereGeometry(0.085, 24, 14, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5);
  const hemiCapGeo = new CircleGeometry(0.084, 24);
  hemiCapGeo.rotateX(Math.PI * 0.5);

  // Pure Twin Stretch Hand Orbs + 3-Strand Plasma Wave Bridge
  const gripOrbGeo = new SphereGeometry(0.076, 30, 22);
  const bridgeRibbonGeo = new PlaneGeometry(1.0, 0.054, 36, 1);
  const helixAGeo = makeHelixStrandGeo(0, 0.026, 2.5);
  const helixBGeo = makeHelixStrandGeo(Math.PI, 0.026, 2.5);

  // 3D Floor Drop Step Pad & Laser-Gate Jump Hurdle Geometries
  const stepPlinthGeo = makeStepPlinthGeo();
  const stepRimGeo = makeStepRimGeo();
  const stepArrowGeo = makeStepArrowGeo();

  const pylonPostGeo = new BoxGeometry(0.055, 1.0, 0.068);
  pylonPostGeo.translate(0, 0.5, 0);
  const pylonFootGeo = new BoxGeometry(0.115, 0.026, 0.13);
  pylonFootGeo.translate(0, 0.013, 0);
  const pylonCapGeo = new SphereGeometry(0.026, 14, 10);
  const laserBeamGeo = new CylinderGeometry(0.013, 0.013, 1.0, 10);
  laserBeamGeo.rotateZ(Math.PI * 0.5);
  const laserCoreGeo = new CylinderGeometry(0.0055, 0.0055, 1.0, 8);
  laserCoreGeo.rotateZ(Math.PI * 0.5);
  const laserVeilGeo = new PlaneGeometry(1.0, 1.0);
  const upChevronGeo = makeUpChevronGeo();

  // ---- 1. Clean Drum Orbs & Faceted Sky Chime Drops (ZERO rings!) ----
  const pads = [];
  for (let i = 0; i < PAD_POOL; i++) {
    const g = new Group();
    g.visible = false;
    g.frustumCulled = false;

    const orbMat = studio.createLiquidJewel(CYAN_HEX, CYAN_SEC, { isChime: false });
    const chimeMat = studio.createLiquidJewel(CYAN_HEX, GOLD_SEC, { isChime: true });

    const drumMesh = new Mesh(drumOrbGeo, orbMat);
    drumMesh.renderOrder = 6;
    const chimeMesh = new Mesh(chimeDropGeo, chimeMat);
    chimeMesh.renderOrder = 6;
    chimeMesh.visible = false;

    g.add(drumMesh, chimeMesh);
    free.add(g);
    pads.push({ g, drumMesh, chimeMesh, orbMat, chimeMat });
  }
  let padUsed = 0;

  // ---- 2. Clean Crystal Slice Orbs (Orb + Seam + Tapered Plasma Blade Tail, ZERO collar hoops!) ----
  const swipes = [];
  for (let i = 0; i < SWIPE_POOL; i++) {
    const g = new Group();
    g.visible = false;
    g.frustumCulled = false;

    const orbMat = studio.createLiquidJewel(CYAN_HEX, CYAN_SEC);
    const seamMat = clip(new MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0.96, depthWrite: false, side: DoubleSide, toneMapped: false, ...GLOW,
    }));
    const tailMat = makeSlashTailMat(win, CYAN_HEX);

    const orb = new Mesh(sliceOrbGeo, orbMat);
    orb.renderOrder = 6;
    const seamRing = new Mesh(seamRingGeo, seamMat);
    seamRing.renderOrder = 7;
    const seamBlade = new Mesh(seamBladeGeo, seamMat);
    seamBlade.renderOrder = 7;
    const tail = new Mesh(slashTailGeo, tailMat);
    tail.renderOrder = 7;

    g.add(orb, seamRing, seamBlade, tail);
    free.add(g);
    swipes.push({ g, orbMat, seamMat, tailMat, seamBlade });
  }
  let swipeUsed = 0;

  // ---- 2b. Clean 3D Split Hemispheres Shatter Pool ----
  const splits = [];
  for (let i = 0; i < SPLIT_POOL; i++) {
    const makeHalf = (domeGeo) => {
      const grp = new Group();
      grp.visible = false;
      grp.frustumCulled = false;
      const domeMat = studio.createLiquidJewel(CYAN_HEX, CYAN_SEC);
      const capMat = clip(new MeshBasicMaterial({
        color: 0xffffff, transparent: true, opacity: 0.96, depthWrite: false, side: DoubleSide, toneMapped: false, ...GLOW,
      }));
      const dome = new Mesh(domeGeo, domeMat);
      dome.renderOrder = 6;
      const cap = new Mesh(hemiCapGeo, capMat);
      cap.renderOrder = 7;
      grp.add(dome, cap);
      free.add(grp);
      return { grp, domeMat, capMat };
    };

    const top = makeHalf(hemiTopDomeGeo);
    const bot = makeHalf(hemiBotDomeGeo);
    splits.push({
      on: false, age: 0, life: 0.56,
      top, bot,
      ax: 0, ay: 0, az: 0, bx: 0, by: 0, bz: 0,
      vax: 0, vay: 0, vaz: 0, vbx: 0, vby: 0, vbz: 0,
      baseRotZ: 0,
    });
  }
  let splitCursor = 0;

  // ---- 3. Pure Twin Hand Orbs + 3-Strand Plasma Melody Bridge (ZERO gimbal rings!) ----
  const stretches = [];
  for (let i = 0; i < STRETCH_POOL; i++) {
    const root = new Group();
    root.visible = false;
    root.frustumCulled = false;

    const leftMat = studio.createLiquidJewel(CYAN_HEX, CYAN_SEC);
    const rightMat = studio.createLiquidJewel(MAGENTA_HEX, MAGENTA_SEC);
    const leftOrb = new Mesh(gripOrbGeo, leftMat);
    const rightOrb = new Mesh(gripOrbGeo, rightMat);
    leftOrb.renderOrder = 6;
    rightOrb.renderOrder = 6;

    const bridgeMat = makeStretchBridgeMat(win);
    const helixMat = makeHelixStrandMat(win);
    const beam1 = new Mesh(bridgeRibbonGeo, bridgeMat);
    const beam2 = new Mesh(bridgeRibbonGeo, bridgeMat);
    beam2.rotation.x = Math.PI * 0.5;
    const helixA = new Mesh(helixAGeo, helixMat);
    const helixB = new Mesh(helixBGeo, helixMat);
    for (const m of [beam1, beam2, helixA, helixB]) m.renderOrder = 7;

    const beamGrp = new Group();
    beamGrp.add(beam1, beam2, helixA, helixB);
    root.add(leftOrb, rightOrb, beamGrp);
    free.add(root);
    stretches.push({ root, leftOrb, rightOrb, leftMat, rightMat, beamGrp, bridgeMat, helixMat, helixA, helixB });
  }
  let stretchUsed = 0;

  // ---- 4. Sculpted 3D Beveled Crystal Floor Step Pads (replaces flat 2D sticker tiles!) ----
  const stepPads = [];
  for (let i = 0; i < STEP_PAD_POOL; i++) {
    const root = new Group();
    root.visible = false;
    root.frustumCulled = false;

    const plinthMat = studio.createDarkAnodized({
      color: 0x111524, emissive: CYAN_HEX, emissiveIntensity: 0.24, roughness: 0.20,
    });
    plinthMat.transparent = true; plinthMat.opacity = 1;
    const rimMat = clip(new MeshBasicMaterial({
      color: CYAN_HEX, transparent: true, opacity: 0.92, depthWrite: false, toneMapped: false, ...GLOW,
    }));
    const arrowMat = studio.createJewelPBR(CYAN_HEX, { emissiveIntensity: 0.82, roughness: 0.10 });
    arrowMat.transparent = true; arrowMat.opacity = 1;

    const plinth = new Mesh(stepPlinthGeo, plinthMat);
    const rim = new Mesh(stepRimGeo, rimMat);
    rim.renderOrder = 6;
    const arrow = new Mesh(stepArrowGeo, arrowMat);
    arrow.renderOrder = 6;

    root.add(plinth, rim, arrow);
    free.add(root);
    stepPads.push({ root, plinthMat, rimMat, arrowMat, arrow });
  }
  let stepPadUsed = 0;

  // ---- 5. Sculpted 3D Laser-Gate Jump Hurdles (twin dark emitters + dual plasma beams + 3D chevrons!) ----
  const hurdles = [];
  for (let i = 0; i < HURDLE_POOL; i++) {
    const root = new Group();
    root.visible = false;
    root.frustumCulled = false;

    const bodyMat = studio.createDarkAnodized({
      color: 0x141928, emissive: GOLD_HEX, emissiveIntensity: 0.28,
    });
    bodyMat.transparent = true; bodyMat.opacity = 1;

    const beamMat = clip(new MeshBasicMaterial({
      color: GOLD_HEX, transparent: true, opacity: 0.95, depthWrite: false, toneMapped: false, ...GLOW,
    }));
    const coreMat = clip(new MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0.92, depthWrite: false, toneMapped: false, ...GLOW,
    }));
    const veilMat = makeLaserVeilMat(win);
    const chevMat = studio.createJewelPBR(GOLD_HEX, { emissiveIntensity: 0.85 });
    chevMat.transparent = true; chevMat.opacity = 1;

    const postL = new Mesh(pylonPostGeo, bodyMat);
    const postR = new Mesh(pylonPostGeo, bodyMat);
    const footL = new Mesh(pylonFootGeo, bodyMat);
    const footR = new Mesh(pylonFootGeo, bodyMat);
    const capL = new Mesh(pylonCapGeo, beamMat);
    const capR = new Mesh(pylonCapGeo, beamMat);
    capL.renderOrder = 7; capR.renderOrder = 7;

    const beamTop = new Mesh(laserBeamGeo, beamMat);
    const beamBot = new Mesh(laserBeamGeo, beamMat);
    const coreTop = new Mesh(laserCoreGeo, coreMat);
    const coreBot = new Mesh(laserCoreGeo, coreMat);
    const veil = new Mesh(laserVeilGeo, veilMat);
    for (const m of [beamTop, beamBot, coreTop, coreBot, veil]) m.renderOrder = 7;

    const chevrons = [];
    for (let k = 0; k < 3; k++) {
      const cm = new Mesh(upChevronGeo, chevMat);
      cm.renderOrder = 7;
      root.add(cm);
      chevrons.push(cm);
    }

    root.add(postL, postR, footL, footR, capL, capR, beamTop, beamBot, coreTop, coreBot, veil);
    free.add(root);
    hurdles.push({
      root, bodyMat, beamMat, coreMat, veilMat, chevMat,
      postL, postR, footL, footR, capL, capR,
      beamTop, beamBot, coreTop, coreBot, veil, chevrons,
    });
  }
  let hurdleUsed = 0;

  return {
    begin() {
      padUsed = 0;
      swipeUsed = 0;
      stretchUsed = 0;
      stepPadUsed = 0;
      hurdleUsed = 0;
    },

    // Draw a pure, ring-free Drum Beat Orb (round) or Sky Chime Crystal Drop (tall faceted prism)!
    pad(x, y, z, scale, hex, eyePos, isChime = false, hitFlash = 0, time = 0, fade = 1, charge = hitFlash) {
      if (padUsed >= PAD_POOL) return;
      const p = pads[padUsed++];
      p.g.visible = true;
      p.g.position.set(x, y, z);
      const lock = Math.max(0, Math.min(1, hitFlash));
      const chg = Math.max(lock, Math.min(1, charge));
      const s = scale * (1 + lock * 0.12);
      p.g.scale.setScalar(s);

      p.drumMesh.visible = !isChime;
      p.chimeMesh.visible = isChime;

      if (isChime) {
        p.g.rotation.set(0, time * 1.4, Math.sin(time * 3.0 + x * 4.0) * 0.08);
      } else {
        _look.set(eyePos.x, eyePos.y - 0.10, eyePos.z);
        p.g.lookAt(_look);
      }

      const isCyan = hex === CYAN_HEX;
      _col.setHex(hex);
      _colSec.setHex(isChime ? GOLD_SEC : (isCyan ? CYAN_SEC : MAGENTA_SEC));

      const mat = isChime ? p.chimeMat : p.orbMat;
      const u = mat.uniforms;
      u.uColA.value.copy(_col);
      if (isChime) u.uColA.value.lerp(_goldCol, 0.18);
      u.uColB.value.copy(_colSec);
      u.uTime.value = time;
      u.uBeat.value = lock * 0.55;
      u.uCharge.value = chg;
      u.uLock.value = lock;
      u.uHit.value = lock;
      u.uAlpha.value = fade;
    },

    // Draw a clean, ring-free Crystal Slice Orb (glossy orb + white-hot cut seam + tapered plasma blade tail)!
    swipe(x, y, z, scale, hex, dirX, dirY, hitFlash = 0, time = 0, fade = 1, charge = hitFlash) {
      if (swipeUsed >= SWIPE_POOL) return;
      const s = swipes[swipeUsed++];
      s.g.visible = true;
      s.g.position.set(x, y, z);
      const lock = Math.max(0, Math.min(1, hitFlash));
      const chg = Math.max(lock, Math.min(1, charge));
      const sc = scale * (1 + lock * 0.12);
      s.g.scale.setScalar(sc);
      const ang = Math.atan2(dirY, dirX);
      s.g.rotation.set(0, 0, ang);

      const isCyan = hex === CYAN_HEX;
      _col.setHex(hex);
      _colSec.setHex(isCyan ? CYAN_SEC : MAGENTA_SEC);

      const u = s.orbMat.uniforms;
      u.uColA.value.copy(_col);
      u.uColB.value.copy(_colSec);
      u.uTime.value = time;
      u.uBeat.value = lock * 0.6;
      u.uCharge.value = chg;
      u.uLock.value = lock;
      u.uHit.value = lock;
      u.uAlpha.value = fade;

      s.seamMat.color.setHex(lock > 0.30 ? 0xfff7cc : 0xffffff);
      s.seamMat.opacity = (0.78 + chg * 0.20 + lock * 0.22) * fade;
      s.seamBlade.scale.set(0.95 + chg * 0.18 + lock * 0.28, 0.80 + chg * 0.25 + lock * 0.45, 1);

      const tu = s.tailMat.uniforms;
      tu.uCol.value.copy(_col);
      tu.uTime.value = time;
      tu.uCharge.value = chg;
      tu.uLock.value = lock;
      tu.uAlpha.value = fade;
    },

    // Spawn two clean sculpted Liquid-Jewel Hemispheres with glowing cut faces spinning apart!
    spawnSwipeSplit(x, y, z, hex, dirX, dirY, speed = 1.2) {
      const sp = splits.find(q => !q.on) ?? splits[splitCursor++ % SPLIT_POOL];
      sp.on = true; sp.age = 0; sp.life = 0.56;
      sp.baseRotZ = Math.atan2(dirY, dirX);
      const nx = -dirY, ny = dirX;
      const boost = Math.max(0.85, Math.min(2.0, speed));
      sp.ax = x + nx * 0.020; sp.ay = y + ny * 0.020; sp.az = z;
      sp.bx = x - nx * 0.020; sp.by = y - ny * 0.020; sp.bz = z;
      sp.vax = dirX * 0.85 * boost + nx * 1.02;
      sp.vay = dirY * 0.85 * boost + ny * 1.02;
      sp.vaz = 0.24;
      sp.vbx = dirX * 0.85 * boost - nx * 1.02;
      sp.vby = dirY * 0.85 * boost - ny * 1.02;
      sp.vbz = 0.24;

      const sec = hex === CYAN_HEX ? CYAN_SEC : MAGENTA_SEC;
      for (const half of [sp.top, sp.bot]) {
        half.domeMat.uniforms.uColA.value.setHex(hex);
        half.domeMat.uniforms.uColB.value.setHex(sec);
        half.domeMat.uniforms.uLock.value = 0.85;
        half.domeMat.uniforms.uHit.value = 0.85;
        half.domeMat.uniforms.uAlpha.value = 1;
        half.capMat.color.setHex(0xfff7cc);
        half.capMat.opacity = 1;
        half.grp.visible = true;
      }
    },

    // Draw Twin Pure Liquid-Glass Hand Orbs + Live 3-Strand Plasma Melody Wave (ZERO rings!)
    stretch(lx, ly, lz, rx, ry, rz, prog, scale, caught, time, fade = 1) {
      if (stretchUsed >= STRETCH_POOL) return;
      const st = stretches[stretchUsed++];
      st.root.visible = true;
      const sc = scale * (1 + prog * 0.22);

      st.leftOrb.position.set(lx, ly, lz);
      st.rightOrb.position.set(rx, ry, rz);
      st.leftOrb.scale.setScalar(sc);
      st.rightOrb.scale.setScalar(sc);

      for (const mat of [st.leftMat, st.rightMat]) {
        const u = mat.uniforms;
        u.uTime.value = time;
        u.uBeat.value = prog * 0.65;
        u.uCharge.value = caught ? Math.max(0.4, prog) : 0.25;
        u.uLock.value = prog;
        u.uHit.value = prog;
        u.uAlpha.value = fade;
      }

      _v.set(rx - lx, ry - ly, rz - lz);
      const len = Math.max(0.05, _v.length());
      st.beamGrp.position.set((lx + rx) * 0.5, (ly + ry) * 0.5, (lz + rz) * 0.5);
      _v2.copy(_v).divideScalar(len);
      const yaw = -Math.atan2(_v2.z, Math.hypot(_v2.x, _v2.y));
      st.beamGrp.rotation.set(0, yaw, Math.atan2(_v2.y, _v2.x));
      const thickness = (0.72 + prog * 0.92) * scale;
      st.beamGrp.scale.set(len, thickness, thickness);
      st.helixA.rotation.x = time * (4.2 + prog * 6.5);
      st.helixB.rotation.x = -time * (3.6 + prog * 5.8);

      st.bridgeMat.uniforms.uProg.value = prog;
      st.bridgeMat.uniforms.uTime.value = time;
      st.bridgeMat.uniforms.uAlpha.value = fade * (caught ? 1.18 : 0.86);
      st.helixMat.uniforms.uProg.value = prog;
      st.helixMat.uniforms.uTime.value = time;
      st.helixMat.uniforms.uAlpha.value = fade * (caught ? 1.02 : 0.72);
    },

    // Draw one grounded 3D Beveled Crystal Floor Step Pad (replaces flat 2D sticker tile!)
    stepPad(x, floorY, z, w, d, dir, hex, near = 0, fade = 1, time = 0) {
      if (stepPadUsed >= STEP_PAD_POOL || fade <= 0.01) return;
      const sp = stepPads[stepPadUsed++];
      sp.root.visible = true;
      sp.root.position.set(x, floorY + 0.002, z);
      sp.root.scale.set(w, 1, d);
      sp.arrow.scale.set(dir < 0 ? -1 : 1, 1 + 0.18 * near, 1);
      sp.arrow.position.y = Math.sin(time * 7.0) * 0.003 * (0.4 + near);

      sp.plinthMat.emissive.setHex(hex);
      sp.plinthMat.emissiveIntensity = (0.22 + 0.35 * near) * fade;
      sp.plinthMat.opacity = 0.92 * fade;

      sp.rimMat.color.setHex(hex);
      sp.rimMat.opacity = (0.68 + 0.32 * near) * fade;

      _col.setHex(hex);
      sp.arrowMat.color.copy(_col).multiplyScalar(0.65);
      sp.arrowMat.emissive.copy(_col);
      sp.arrowMat.emissiveIntensity = (0.75 + 0.85 * near) * fade;
      sp.arrowMat.opacity = fade;
    },

    // Draw one grounded 3D Laser-Gate Jump Hurdle (twin dark emitters + dual plasma beams + 3D upward chevrons!)
    jumpHurdle(x, floorY, z, w, hCenter, barH, hex, isLaunch = false, near = 0, fade = 1, time = 0, tilt = 0) {
      if (hurdleUsed >= HURDLE_POOL || fade <= 0.01) return;
      const h = hurdles[hurdleUsed++];
      h.root.visible = true;
      h.root.position.set(x, floorY, z);
      h.root.rotation.set(0, 0, tilt);

      const halfW = Math.max(0.24, w * 0.5);
      const topY = hCenter + barH * 0.5;
      const botY = Math.max(0.055, hCenter - barH * 0.5);
      const postH = topY + 0.04;
      const span = Math.max(0.1, w - 0.05);

      h.postL.position.set(-halfW, 0, 0);
      h.postR.position.set(halfW, 0, 0);
      h.postL.scale.set(1, postH, 1);
      h.postR.scale.set(1, postH, 1);
      h.footL.position.set(-halfW, 0, 0);
      h.footR.position.set(halfW, 0, 0);
      h.capL.position.set(-halfW, postH, 0);
      h.capR.position.set(halfW, postH, 0);

      const beamScale = 1 + near * 0.25 + (isLaunch ? 0.18 : 0);
      h.beamTop.position.set(0, topY, 0);
      h.beamBot.position.set(0, botY, 0);
      h.beamTop.scale.set(span, beamScale, beamScale);
      h.beamBot.scale.set(span, beamScale * 0.85, beamScale * 0.85);

      h.coreTop.position.set(0, topY, 0);
      h.coreBot.position.set(0, botY, 0);
      h.coreTop.scale.set(span, beamScale, beamScale);
      h.coreBot.scale.set(span, beamScale * 0.85, beamScale * 0.85);

      h.veil.position.set(0, (topY + botY) * 0.5, 0);
      h.veil.scale.set(span, Math.max(0.04, topY - botY), 1);

      const liftBob = ((time * 2.2) % 1) * 0.15;
      const bobFade = Math.sin(((time * 2.2) % 1) * Math.PI);
      for (let k = 0; k < 3; k++) {
        const cx = (k - 1) * w * 0.31;
        h.chevrons[k].position.set(cx, topY + 0.075 + liftBob, 0);
        h.chevrons[k].scale.setScalar((0.72 + 0.28 * near) * (0.75 + 0.25 * bobFade));
      }

      h.bodyMat.emissive.setHex(hex);
      h.bodyMat.emissiveIntensity = (0.30 + 0.45 * near) * fade;
      h.bodyMat.opacity = fade;

      h.beamMat.color.setHex(hex);
      h.beamMat.opacity = (0.78 + 0.22 * near) * fade;
      h.coreMat.opacity = (0.75 + 0.25 * near) * fade;

      h.veilMat.uniforms.uCol.value.setHex(hex);
      h.veilMat.uniforms.uTime.value = time;
      h.veilMat.uniforms.uNear.value = near;
      h.veilMat.uniforms.uAlpha.value = fade * (isLaunch ? 1.05 : 0.85);

      _col.setHex(hex).lerp(_goldCol, isLaunch ? 0.5 : 0.25);
      h.chevMat.color.copy(_col).multiplyScalar(0.65);
      h.chevMat.emissive.copy(_col);
      h.chevMat.emissiveIntensity = (0.80 + 0.75 * near) * fade;
      h.chevMat.opacity = (0.55 + 0.45 * bobFade) * fade;
    },

    update(dt) {
      for (const sp of splits) {
        if (!sp.on) continue;
        sp.age += dt;
        const u = sp.age / sp.life;
        if (u >= 1) {
          sp.on = false;
          sp.top.grp.visible = false;
          sp.bot.grp.visible = false;
          continue;
        }
        sp.vay -= 2.3 * dt; sp.vby -= 2.3 * dt;
        sp.ax += sp.vax * dt; sp.ay += sp.vay * dt; sp.az += sp.vaz * dt;
        sp.bx += sp.vbx * dt; sp.by += sp.vby * dt; sp.bz += sp.vbz * dt;
        const sc = 1 - u * 0.45;
        const fade = (1 - u) * (1 - u * 0.25);

        sp.top.grp.position.set(sp.ax, sp.ay, sp.az);
        sp.bot.grp.position.set(sp.bx, sp.by, sp.bz);
        sp.top.grp.rotation.set(sp.age * 4.8, sp.age * 4.0, sp.baseRotZ + sp.age * 3.4);
        sp.bot.grp.rotation.set(-sp.age * 4.8, -sp.age * 4.0, sp.baseRotZ - sp.age * 3.4);
        sp.top.grp.scale.setScalar(sc);
        sp.bot.grp.scale.setScalar(sc);

        sp.top.domeMat.uniforms.uAlpha.value = fade;
        sp.bot.domeMat.uniforms.uAlpha.value = fade;
        sp.top.domeMat.uniforms.uTime.value += dt;
        sp.bot.domeMat.uniforms.uTime.value += dt;
        sp.top.capMat.opacity = fade * 0.95;
        sp.bot.capMat.opacity = fade * 0.95;
      }
    },

    end() {
      for (let i = padUsed; i < PAD_POOL; i++) pads[i].g.visible = false;
      for (let i = swipeUsed; i < SWIPE_POOL; i++) swipes[i].g.visible = false;
      for (let i = stretchUsed; i < STRETCH_POOL; i++) stretches[i].root.visible = false;
      for (let i = stepPadUsed; i < STEP_PAD_POOL; i++) stepPads[i].root.visible = false;
      for (let i = hurdleUsed; i < HURDLE_POOL; i++) hurdles[i].root.visible = false;
    },

    counts() {
      let sp = 0;
      for (const s of splits) if (s.on) sp++;
      return { pads: padUsed, swipes: swipeUsed, stretches: stretchUsed, splits: sp, stepPads: stepPadUsed, hurdles: hurdleUsed };
    },

    dispose() {
      for (const p of pads) {
        p.g.removeFromParent();
        p.orbMat.dispose(); p.chimeMat.dispose();
      }
      for (const s of swipes) {
        s.g.removeFromParent();
        s.orbMat.dispose(); s.seamMat.dispose(); s.tailMat.dispose();
      }
      for (const sp of splits) {
        sp.top.grp.removeFromParent(); sp.bot.grp.removeFromParent();
        sp.top.domeMat.dispose(); sp.top.capMat.dispose();
        sp.bot.domeMat.dispose(); sp.bot.capMat.dispose();
      }
      for (const st of stretches) {
        st.root.removeFromParent();
        st.leftMat.dispose(); st.rightMat.dispose();
        st.bridgeMat.dispose(); st.helixMat.dispose();
      }
      for (const sp of stepPads) {
        sp.root.removeFromParent();
        sp.plinthMat.dispose(); sp.rimMat.dispose(); sp.arrowMat.dispose();
      }
      for (const h of hurdles) {
        h.root.removeFromParent();
        h.bodyMat.dispose(); h.beamMat.dispose(); h.coreMat.dispose(); h.veilMat.dispose(); h.chevMat.dispose();
      }
      drumOrbGeo.dispose(); chimeDropGeo.dispose();
      sliceOrbGeo.dispose(); seamRingGeo.dispose(); seamBladeGeo.dispose(); slashTailGeo.dispose();
      hemiTopDomeGeo.dispose(); hemiBotDomeGeo.dispose(); hemiCapGeo.dispose();
      gripOrbGeo.dispose(); bridgeRibbonGeo.dispose(); helixAGeo.dispose(); helixBGeo.dispose();
      stepPlinthGeo.dispose(); stepRimGeo.dispose(); stepArrowGeo.dispose();
      pylonPostGeo.dispose(); pylonFootGeo.dispose(); pylonCapGeo.dispose();
      laserBeamGeo.dispose(); laserCoreGeo.dispose(); laserVeilGeo.dispose(); upChevronGeo.dispose();
      if (ownsStudio) studio.dispose();
    },
  };
}

// Instanced Flumpkin Character Pool & Mini-Parachutes for Sky Rescue.
// Ported aesthetic from src/games/fluffkin/fluffkin-model.js (FLUFF_COLOURS, bouncy squash/stretch,
// kicking feet, waving noodle arms) combined with crisp procedural SDF visor-style eyes inspired by
// src/games/beach-catch/visorShader.js (neutral ovals, happy ^ ^ crescents, panic O O rings)
// so every Flumpkin's face reads super clearly at z = -6 m — all in just 4 draw calls total!
import {
  Group, InstancedMesh, InstancedBufferAttribute,
  SphereGeometry, CapsuleGeometry, PlaneGeometry,
  ShaderMaterial, MeshStandardMaterial,
  Vector3, Quaternion, Euler, Matrix4, Color, DoubleSide,
} from '@iwsdk/core';

export const FLUFF_COLOURS = [
  0xff77b7, // pink
  0x26e6ff, // cyan
  0xffd84a, // yellow
  0x56f0b0, // mint
  0xb788ff, // lavender
  0xff9a4a, // orange
];

const MAX_FLUMPKINS = 16;
const LIMBS_PER_FLUMPKIN = 4; // 2 arms + 2 feet
const MAX_CHUTES = 5;

const _pos = new Vector3();
const _quat = new Quaternion();
const _euler = new Euler();
const _scale = new Vector3();
const _mat4 = new Matrix4();
const _col = new Color();
const _zero = new Vector3(0, 0, 0);

// Fuzzy velvety rim-glow body shader (instanced, supports per-instance color)
const BODY_VERT = /* glsl */`
  varying vec3 vN;
  varying vec3 vV;
  varying vec3 vCol;
  void main() {
    #ifdef USE_INSTANCING_COLOR
      vCol = instanceColor;
    #else
      vCol = vec3(1.0);
    #endif
    vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
    vec4 mv = viewMatrix * wp;
    vN = normalize(normalMatrix * mat3(instanceMatrix) * normal);
    vV = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`;

const BODY_FRAG = /* glsl */`
  uniform float uNight;
  varying vec3 vN;
  varying vec3 vV;
  varying vec3 vCol;
  void main() {
    vec3 N = normalize(vN);
    vec3 V = normalize(vV);
    float rim = pow(1.0 - max(dot(N, V), 0.0), 1.8);
    float ndl = max(dot(N, normalize(vec3(0.35, 0.85, 0.45))), 0.0);
    // Dark velvety soot-sprite core with vibrant candy-colored fuzzy rim halo!
    vec3 core = mix(vec3(0.08, 0.06, 0.12), vCol * 0.45, 0.42 + ndl * 0.28);
    vec3 fur = vCol * (0.78 + uNight * 0.45);
    vec3 col = core + fur * rim * 1.18 + vec3(1.0) * pow(rim, 4.0) * 0.25;
    gl_FragColor = vec4(col, 1.0);
  }
`;

// Crisp SDF Eyes Shader (per-instance attribute aExpr: x = exprId [0=neutral, 1=happy ^ ^, 2=panic O O], y = blink [0..1], z = lookX, w = lookY)
const FACE_VERT = /* glsl */`
  attribute vec4 aExpr;
  varying vec2 vUv;
  varying vec4 vExpr;
  void main() {
    vUv = uv;
    vExpr = aExpr;
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  }
`;

const FACE_FRAG = /* glsl */`
  varying vec2 vUv;
  varying vec4 vExpr;

  float sdEllipse(vec2 p, vec2 r) {
    return (length(p / r) - 1.0) * min(r.x, r.y);
  }

  void main() {
    vec2 p = (vUv - 0.5) * vec2(1.8, 1.0);
    float expr = vExpr.x;
    float blink = vExpr.y;
    vec2 gaze = vExpr.zw * 0.08;

    float sep = 0.36;
    vec2 pl = p - vec2(-sep, 0.0);
    vec2 pr = p - vec2(sep, 0.0);

    float alpha = 0.0;
    vec3 col = vec3(1.0);

    if (expr > 1.5) {
      // PANIC O O: wide bright white rings with tiny dark pupils!
      float dl = length(pl) - 0.24;
      float dr = length(pr) - 0.24;
      float outer = 1.0 - smoothstep(-0.02, 0.02, min(dl, dr));
      float plP = length(pl - gaze * 0.6) - 0.085;
      float prP = length(pr - gaze * 0.6) - 0.085;
      float pupil = 1.0 - smoothstep(-0.015, 0.015, min(plP, prP));
      alpha = outer;
      col = mix(vec3(1.0), vec3(0.08, 0.04, 0.14), pupil);
    } else if (expr > 0.5) {
      // HAPPY ^ ^: bright joyful crescent arcs!
      vec2 hl = pl + vec2(0.0, 0.10);
      vec2 hr = pr + vec2(0.0, 0.10);
      float arcL = max(abs(length(hl) - 0.19) - 0.055, -hl.y + 0.01);
      float arcR = max(abs(length(hr) - 0.19) - 0.055, -hr.y + 0.01);
      alpha = 1.0 - smoothstep(-0.02, 0.02, min(arcL, arcR));
      col = vec3(1.0, 0.98, 0.88);
    } else {
      // NEUTRAL: cute big rounded eyes with dark pupil & specular glint
      vec2 bScale = vec2(1.0, max(0.12, 1.0 - blink * 0.9));
      float dl = sdEllipse(pl / bScale, vec2(0.19, 0.22));
      float dr = sdEllipse(pr / bScale, vec2(0.19, 0.22));
      float outer = 1.0 - smoothstep(-0.02, 0.02, min(dl, dr));
      float plP = length((pl - gaze) / bScale) - 0.105;
      float prP = length((pr - gaze) / bScale) - 0.105;
      float pupil = 1.0 - smoothstep(-0.015, 0.015, min(plP, prP));
      float glintL = length(pl - gaze - vec2(-0.045, 0.055)) - 0.038;
      float glintR = length(pr - gaze - vec2(-0.045, 0.055)) - 0.038;
      float glint = 1.0 - smoothstep(-0.01, 0.01, min(glintL, glintR));
      alpha = outer;
      col = mix(vec3(1.0), vec3(0.08, 0.05, 0.14), pupil * (1.0 - glint));
    }

    if (alpha < 0.05) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

export function createFlumpkinSystem({ parent, stencilIn }) {
  const root = new Group();
  parent.add(root);

  const ownedGeos = [];
  const ownedMats = [];
  const regG = g => { ownedGeos.push(g); return g; };
  const regM = m => { ownedMats.push(m); return m; };

  // 1. Fuzzy bodies (1 draw call)
  const bodyGeo = regG(new SphereGeometry(1, 14, 10));
  const bodyMat = stencilIn(regM(new ShaderMaterial({
    uniforms: { uNight: { value: 0 } },
    vertexShader: BODY_VERT,
    fragmentShader: BODY_FRAG,
  })));
  const bodyInst = new InstancedMesh(bodyGeo, bodyMat, MAX_FLUMPKINS);
  bodyInst.frustumCulled = false;
  root.add(bodyInst);

  // 2. Animated limbs: 2 arms + 2 feet per Flumpkin (1 draw call)
  const limbGeo = regG(new CapsuleGeometry(0.18, 0.65, 4, 6));
  const limbMat = stencilIn(regM(new MeshStandardMaterial({
    color: 0x1b1526, roughness: 0.78, metalness: 0.05,
  })));
  const limbInst = new InstancedMesh(limbGeo, limbMat, MAX_FLUMPKINS * LIMBS_PER_FLUMPKIN);
  limbInst.frustumCulled = false;
  root.add(limbInst);

  // 3. Crisp SDF Eyes (1 draw call)
  const faceGeo = regG(new PlaneGeometry(1.32, 0.72));
  const exprData = new Float32Array(MAX_FLUMPKINS * 4);
  const exprAttr = new InstancedBufferAttribute(exprData, 4);
  faceGeo.setAttribute('aExpr', exprAttr);

  const faceMat = stencilIn(regM(new ShaderMaterial({
    vertexShader: FACE_VERT,
    fragmentShader: FACE_FRAG,
    transparent: true,
    depthWrite: false,
  })));
  const faceInst = new InstancedMesh(faceGeo, faceMat, MAX_FLUMPKINS);
  faceInst.frustumCulled = false;
  faceInst.renderOrder = 4;
  root.add(faceInst);

  // 4. Cute Mini-Parachutes (1 draw call)
  const chuteGeo = regG(new SphereGeometry(0.55, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.52));
  const chuteMat = stencilIn(regM(new MeshStandardMaterial({
    color: 0xffffff, roughness: 0.45, metalness: 0.05, side: DoubleSide,
  })));
  const chuteInst = new InstancedMesh(chuteGeo, chuteMat, MAX_CHUTES);
  chuteInst.frustumCulled = false;
  root.add(chuteInst);

  // Pool of Flumpkin state records
  const flumpkins = [];
  for (let i = 0; i < MAX_FLUMPKINS; i++) {
    flumpkins.push({
      active: false,
      x: 0, y: 0, z: -6.2,
      radius: 0.24,
      colorHex: FLUFF_COLOURS[i % FLUFF_COLOURS.length],
      mood: 'neutral', // 'neutral' | 'happy' | 'panic'
      action: 'idle',  // 'idle' | 'cheer' | 'flail' | 'parachute' | 'boing' | 'lookUp'
      squash: 0,
      squashV: 0,
      yaw: 0,
      tilt: 0,
      phase: Math.random() * Math.PI * 2,
      blinkT: 1.5 + Math.random() * 3.0,
      blinkVal: 0,
      lookX: 0,
      lookY: 0,
      chuteScale: 0,
      homePodIdx: -1,
      hopY: 0,
      hopV: 0,
    });
  }

  function allocate(opts = {}) {
    for (let i = 0; i < MAX_FLUMPKINS; i++) {
      const f = flumpkins[i];
      if (!f.active) {
        f.active = true;
        f.x = opts.x ?? 0;
        f.y = opts.y ?? 0;
        f.z = opts.z ?? -6.2;
        f.radius = opts.radius ?? 0.24;
        f.colorHex = opts.colorHex ?? FLUFF_COLOURS[i % FLUFF_COLOURS.length];
        f.mood = opts.mood ?? 'neutral';
        f.action = opts.action ?? 'idle';
        f.squash = 0;
        f.squashV = 0;
        f.yaw = 0;
        f.tilt = 0;
        f.chuteScale = 0;
        f.homePodIdx = opts.homePodIdx ?? -1;
        f.hopY = 0;
        f.hopV = 0;
        _col.setHex(f.colorHex);
        bodyInst.setColorAt(i, _col);
        if (bodyInst.instanceColor) bodyInst.instanceColor.needsUpdate = true;
        return f;
      }
    }
    return null;
  }

  function release(f) {
    if (f) f.active = false;
  }

  function bounce(f, strength = 4.5) {
    if (!f) return;
    f.squashV += strength;
    f.hopV = Math.max(f.hopV, 2.2);
  }

  function update(dt, time, nightFactor = 0, playerPulling = false) {
    bodyMat.uniforms.uNight.value = nightFactor;
    let chuteIdx = 0;

    for (let i = 0; i < MAX_FLUMPKINS; i++) {
      const f = flumpkins[i];
      if (!f.active) {
        _mat4.compose(_pos.set(0, -50, 0), _quat.identity(), _zero);
        bodyInst.setMatrixAt(i, _mat4);
        faceInst.setMatrixAt(i, _mat4);
        for (let k = 0; k < LIMBS_PER_FLUMPKIN; k++) {
          limbInst.setMatrixAt(i * LIMBS_PER_FLUMPKIN + k, _mat4);
        }
        continue;
      }

      // Squash-and-stretch spring
      f.squashV += (-f.squash * 120 - f.squashV * 9.5) * dt;
      f.squash += f.squashV * dt;
      f.squash = Math.max(-0.32, Math.min(0.38, f.squash));

      // Little meadow hop physics
      if (f.hopY > 0 || f.hopV > 0) {
        f.hopV -= 11.5 * dt;
        f.hopY += f.hopV * dt;
        if (f.hopY <= 0) {
          f.hopY = 0;
          f.hopV = 0;
          f.squashV -= 4.2;
        }
      }

      // Blink timer
      f.blinkT -= dt;
      if (f.blinkT <= 0) {
        f.blinkVal = 1.0;
        f.blinkT = 2.2 + Math.random() * 3.4;
      } else if (f.blinkVal > 0) {
        f.blinkVal = Math.max(0, f.blinkVal - dt * 6.5);
      }

      const r = f.radius;
      const sx = r * (1 - f.squash * 0.55);
      const sy = r * (1 + f.squash);
      const sz = r * (1 - f.squash * 0.55);
      const breathe = 1 + Math.sin(time * 2.8 + f.phase) * 0.03;

      const bodyY = f.y + f.hopY + sy * 0.92;
      const swayZ = f.action === 'flail'
        ? Math.sin(time * 16 + f.phase) * 0.24
        : (f.action === 'cheer' ? Math.sin(time * 10 + f.phase) * 0.14 : Math.sin(time * 2.2 + f.phase) * 0.05);

      _pos.set(f.x, bodyY, f.z);
      _euler.set(playerPulling && f.action === 'idle' ? -0.18 : 0, f.yaw, f.tilt + swayZ);
      _quat.setFromEuler(_euler);
      _scale.set(sx * breathe, sy * breathe, sz * breathe);
      _mat4.compose(_pos, _quat, _scale);
      bodyInst.setMatrixAt(i, _mat4);

      // Face eyes slightly in front of body (+z)
      _pos.set(
        f.x + Math.sin(f.yaw) * r * 0.92,
        bodyY + sy * 0.12,
        f.z + Math.cos(f.yaw) * r * 0.96,
      );
      _scale.set(r * 0.85, r * 0.85, r * 0.85);
      _mat4.compose(_pos, _quat, _scale);
      faceInst.setMatrixAt(i, _mat4);

      const exprId = f.mood === 'panic' ? 2.0 : (f.mood === 'happy' ? 1.0 : 0.0);
      const lookY = (playerPulling && f.action === 'idle') ? 0.85 : f.lookY;
      exprData[i * 4 + 0] = exprId;
      exprData[i * 4 + 1] = f.mood === 'neutral' ? f.blinkVal : 0.0;
      exprData[i * 4 + 2] = f.lookX;
      exprData[i * 4 + 3] = lookY;

      // 4 Limbs: Left Arm, Right Arm, Left Foot, Right Foot
      const baseLimb = i * LIMBS_PER_FLUMPKIN;
      for (let sIdx = 0; sIdx < 2; sIdx++) {
        const s = sIdx === 0 ? -1 : 1;
        // Arm
        let armAngZ = s * 0.75 + Math.sin(time * 3 + f.phase + s) * 0.12;
        let armYOff = 0.0;
        if (f.action === 'flail') {
          armAngZ = s * (2.3 + Math.sin(time * 22 + f.phase + s * 1.7) * 0.55);
          armYOff = r * 0.35;
        } else if (f.action === 'cheer' || f.action === 'parachute') {
          armAngZ = s * (2.65 + Math.sin(time * 14 + f.phase + s) * 0.25);
          armYOff = r * 0.45;
        } else if (playerPulling && f.action === 'idle') {
          armAngZ = s * (2.15 + Math.sin(time * 8 + f.phase + s) * 0.3);
          armYOff = r * 0.28;
        }
        _pos.set(f.x + s * r * 0.92, bodyY + armYOff, f.z + r * 0.1);
        _euler.set(0, 0, armAngZ);
        _quat.setFromEuler(_euler);
        _scale.setScalar(r * 0.52);
        _mat4.compose(_pos, _quat, _scale);
        limbInst.setMatrixAt(baseLimb + sIdx, _mat4);

        // Foot
        const kick = (f.action === 'flail' || f.action === 'boing')
          ? Math.sin(time * 20 + f.phase + s * Math.PI) * 0.75
          : 0;
        _pos.set(f.x + s * r * 0.38, bodyY - sy * 0.85 + Math.abs(kick) * r * 0.12, f.z + r * 0.12);
        _euler.set(kick, 0, s * 0.12);
        _quat.setFromEuler(_euler);
        _scale.setScalar(r * 0.44);
        _mat4.compose(_pos, _quat, _scale);
        limbInst.setMatrixAt(baseLimb + 2 + sIdx, _mat4);
      }

      // Mini-parachute canopy above Flumpkin when floating safely down
      if (f.chuteScale > 0.02 && chuteIdx < MAX_CHUTES) {
        _pos.set(f.x, bodyY + r * 2.15, f.z);
        _euler.set(0, 0, Math.sin(time * 3.2 + f.phase) * 0.16);
        _quat.setFromEuler(_euler);
        _scale.setScalar(r * 2.2 * f.chuteScale);
        _mat4.compose(_pos, _quat, _scale);
        chuteInst.setMatrixAt(chuteIdx, _mat4);
        _col.setHex(f.colorHex);
        chuteInst.setColorAt(chuteIdx, _col);
        chuteIdx++;
      }
    }

    // Hide unused parachute slots
    _quat.identity();
    for (let c = chuteIdx; c < MAX_CHUTES; c++) {
      _mat4.compose(_pos.set(0, -50, 0), _quat, _zero);
      chuteInst.setMatrixAt(c, _mat4);
    }

    bodyInst.instanceMatrix.needsUpdate = true;
    faceInst.instanceMatrix.needsUpdate = true;
    limbInst.instanceMatrix.needsUpdate = true;
    chuteInst.instanceMatrix.needsUpdate = true;
    if (chuteInst.instanceColor) chuteInst.instanceColor.needsUpdate = true;
    exprAttr.needsUpdate = true;
  }

  function reapplyStencils() {
    stencilIn(bodyMat);
    stencilIn(limbMat);
    stencilIn(faceMat);
    stencilIn(chuteMat);
  }

  function dispose() {
    root.removeFromParent();
    for (const g of ownedGeos) g.dispose();
    for (const m of ownedMats) m.dispose();
  }

  return {
    root,
    flumpkins,
    allocate,
    release,
    bounce,
    update,
    reapplyStencils,
    dispose,
  };
}

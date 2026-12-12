// Balloon Mania — Pre-allocated velocity-reactive silk ribbons (2 draw calls),
// curved ballistic latex shreds & slipstream confetti (1 InstancedMesh),
// oriented pop shock-rings & directional slash-line flashes (1 InstancedMesh),
// and soft floor contact shadows (1 InstancedMesh). Zero per-frame GC.
import {
  Group, Mesh, InstancedMesh, BufferGeometry, PlaneGeometry,
  Float32BufferAttribute, BufferAttribute, InstancedBufferAttribute,
  MeshBasicMaterial, ShaderMaterial, CanvasTexture, SRGBColorSpace,
  Color, Matrix4, Vector3, Quaternion, Euler, DynamicDrawUsage, DoubleSide,
  CustomBlending, AddEquation, SrcAlphaFactor, OneFactor, ZeroFactor,
} from '@iwsdk/core';
import { clamp, clamp01 } from './logic.js';

// Passthrough-safe additive glow blending (never adds to framebuffer alpha)
const GLOW_BLEND = {
  blending: CustomBlending,
  blendEquation: AddEquation,
  blendEquationAlpha: AddEquation,
  blendSrc: SrcAlphaFactor,
  blendDst: OneFactor,
  blendSrcAlpha: ZeroFactor,
  blendDstAlpha: OneFactor,
};

const RIBBON_SAMPLES = 38;
const RIBBON_COLS = 5; // 5-vertex wide silk strip for rich luminous core + feathered edges
const MAX_SHREDS = 420;
const MAX_FX_QUADS = 96;
const MAX_SHADOWS = 90;
const MAX_NUM_SPARKS = 24;

// ---- 1. Curved Latex Shred / Carnival Confetti Petal Geometry (4 triangles) ----
function createShredGeometry() {
  // Gently curled diamond-petal that catches specular motion as it tumbles
  const pos = new Float32Array([
    -0.022,  0.000,  0.005, // left wing (curled up)
     0.000, -0.028, -0.004, // bottom tip
     0.000,  0.000,  0.002, // center spine
     0.000,  0.028, -0.004, // top tip
     0.022,  0.000,  0.005, // right wing (curled up)
  ]);
  const idx = [
    0, 1, 2,
    0, 2, 3,
    2, 1, 4,
    2, 4, 3,
  ];
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

// ---- 2. Procedural 2-Row Additive VFX Atlas (Row 0: Pop Shock-Ring, Row 1: Slash-Line Flash) ----
function createFxAtlasTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);

  // Top half (y: 0..128 -> UV v: 0.5..1.0): Crisp white expanding pop shock-ring
  {
    const cx = 128, cy = 64;
    const g = ctx.createRadialGradient(cx, cy, 34, cx, cy, 60);
    g.addColorStop(0.00, 'rgba(255,255,255,0)');
    g.addColorStop(0.45, 'rgba(255,255,255,0.22)');
    g.addColorStop(0.72, 'rgba(255,255,255,1.0)');
    g.addColorStop(0.84, 'rgba(255,255,255,0.85)');
    g.addColorStop(1.00, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, 60, 0, Math.PI * 2);
    ctx.fill();
  }

  // Bottom half (y: 128..256 -> UV v: 0.0..0.5): Tapered directional silk slash-line flash
  {
    const cy = 192;
    // Soft outer luminous aura streak
    const aura = ctx.createRadialGradient(128, cy, 4, 128, cy, 118);
    aura.addColorStop(0, 'rgba(255,255,255,0.85)');
    aura.addColorStop(0.45, 'rgba(255,255,255,0.30)');
    aura.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.save();
    ctx.translate(128, cy);
    ctx.scale(1.0, 0.22);
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, 122, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Razor-sharp incandescent core diamond lance
    const core = ctx.createLinearGradient(8, cy, 248, cy);
    core.addColorStop(0.0, 'rgba(255,255,255,0)');
    core.addColorStop(0.22, 'rgba(255,255,255,0.95)');
    core.addColorStop(0.50, 'rgba(255,255,255,1.0)');
    core.addColorStop(0.78, 'rgba(255,255,255,0.95)');
    core.addColorStop(1.0, 'rgba(255,255,255,0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.moveTo(6, cy);
    ctx.quadraticCurveTo(128, cy - 16, 250, cy);
    ctx.quadraticCurveTo(128, cy + 16, 6, cy);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// ---- 3. Soft Floor Contact Shadow Radial Texture ----
function createShadowTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0.0, 'rgba(18, 12, 24, 0.42)');
  g.addColorStop(0.55, 'rgba(18, 12, 24, 0.16)');
  g.addColorStop(1.0, 'rgba(18, 12, 24, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

// ---- 3b. Procedural 4x4 Numeric Combo Spark Atlas (Zero Words: ×2..×20, +5, ★) ----
function createNumSparkAtlas() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 512, 512);

  const labels = [
    '×2', '×3', '×4', '×5',
    '×6', '×7', '×8', '×9',
    '×10', '+5', '★', '×12',
    '×15', '×20', '+2', '+3',
  ];

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let idx = 0; idx < 16; idx++) {
    const col = idx & 3;
    const row = idx >> 2;
    const cx = col * 128 + 64;
    const cy = row * 128 + 64;
    const txt = labels[idx];

    // Soft additive halo behind the numeral so it pops cleanly over Quest passthrough
    const halo = ctx.createRadialGradient(cx, cy, 8, cx, cy, 56);
    halo.addColorStop(0.0, 'rgba(255, 255, 255, 0.42)');
    halo.addColorStop(0.55, 'rgba(255, 255, 255, 0.14)');
    halo.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, 56, 0, Math.PI * 2);
    ctx.fill();

    // Crisp bold toy-arcade numeral
    const fontSize = txt.length >= 3 ? 52 : (txt === '★' ? 76 : 64);
    ctx.font = `900 ${fontSize}px system-ui, -apple-system, sans-serif`;
    ctx.lineJoin = 'round';
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(255, 240, 185, 0.65)';
    ctx.strokeText(txt, cx, cy + 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(txt, cx, cy + 2);
  }

  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// ---- 4. Pre-Allocated 5-Vertex-Wide Silk Ribbon Strip ----
function createSilkRibbon(parent, baseHex, edgeHex) {
  const vertCount = RIBBON_SAMPLES * RIBBON_COLS;
  const posArr = new Float32Array(vertCount * 3);
  const colArr = new Float32Array(vertCount * 3);
  const alphaArr = new Float32Array(vertCount);
  const indices = [];

  for (let i = 0; i < RIBBON_SAMPLES - 1; i++) {
    for (let j = 0; j < RIBBON_COLS - 1; j++) {
      const a = i * RIBBON_COLS + j;
      const b = a + 1;
      const c = a + RIBBON_COLS;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new BufferGeometry();
  const posAttr = new BufferAttribute(posArr, 3).setUsage(DynamicDrawUsage);
  const colAttr = new BufferAttribute(colArr, 3).setUsage(DynamicDrawUsage);
  const alphaAttr = new BufferAttribute(alphaArr, 1).setUsage(DynamicDrawUsage);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('color', colAttr);
  geo.setAttribute('aAlpha', alphaAttr);
  geo.setIndex(indices);

  const mat = new ShaderMaterial({
    vertexShader: /* glsl */ `
      attribute vec3 color;
      attribute float aAlpha;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vColor = color;
        vAlpha = aAlpha;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        if (vAlpha <= 0.004) discard;
        gl_FragColor = vec4(vColor, vAlpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: DoubleSide,
    ...GLOW_BLEND,
  });

  const mesh = new Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = 4;
  parent.add(mesh);

  const baseCol = new Color(baseHex);
  const edgeCol = new Color(edgeHex);
  const goldCore = new Color(0xfff5c0);
  const goldEdge = new Color(0xff9b1a);
  const frostCore = new Color(0xe8fdff);
  const frostEdge = new Color(0x3ce8ff);
  const coreWhite = new Color(0xffffff);
  const tmpCol = new Color();

  // Ring buffer of trail points
  const pts = [];
  for (let i = 0; i < RIBBON_SAMPLES; i++) {
    pts.push({ x: 0, y: 0, z: 0, sx: 0, sy: 1, sz: 0, w: 0, age: 99, streak: 0, frost: 0 });
  }
  let headIdx = 0;
  let count = 0;
  let activeFade = 0;

  // Cross-section profile across the 5 vertices: [-1, -0.45, 0, +0.45, +1]
  const uOffsets = [-1.0, -0.42, 0.0, 0.42, 1.0];
  const uAlphas = [0.0, 0.68, 1.0, 0.68, 0.0];

  const _dir = new Vector3();
  const _toEye = new Vector3();
  const _side = new Vector3();
  const _last = new Vector3();

  return {
    mat,
    reset() {
      count = 0;
      activeFade = 0;
      mesh.visible = false;
    },
    push(x, y, z, vx, vy, vz, speed, streak01, eye, frost01 = 0) {
      activeFade = 1.0;
      if (count > 0) {
        const prev = pts[headIdx];
        const dist = Math.hypot(x - prev.x, y - prev.y, z - prev.z);
        if (dist < 0.012) {
          prev.x = x; prev.y = y; prev.z = z;
          prev.age = 0;
          prev.streak = Math.max(prev.streak, streak01);
          prev.frost = frost01;
          return;
        }
        _dir.set(x - prev.x, y - prev.y, z - prev.z);
      } else {
        _dir.set(vx, vy, vz);
      }
      if (_dir.lengthSq() < 1e-6) _dir.set(1, 0, 0);
      else _dir.normalize();

      _toEye.set(eye.x - x, eye.y - y, eye.z - z).normalize();
      _side.crossVectors(_dir, _toEye);
      if (_side.lengthSq() < 1e-5) _side.set(0, 1, 0);
      else _side.normalize();

      headIdx = (headIdx + 1) % RIBBON_SAMPLES;
      const p = pts[headIdx];
      p.x = x; p.y = y; p.z = z;
      p.sx = _side.x; p.sy = _side.y; p.sz = _side.z;
      p.w = clamp(0.028 + (speed - 1.3) * 0.018 + streak01 * 0.048 + frost01 * 0.02, 0.026, 0.12);
      p.age = 0;
      p.streak = streak01;
      p.frost = frost01;
      if (count < RIBBON_SAMPLES) count++;
      _last.set(x, y, z);
    },
    step(dt, alive) {
      if (!alive) {
        activeFade = Math.max(0, activeFade - dt * 5.2);
      }
      const maxAge = 0.24;
      let anyVisible = false;
      for (let i = 0; i < count; i++) {
        const idx = (headIdx - i + RIBBON_SAMPLES) % RIBBON_SAMPLES;
        const p = pts[idx];
        p.age += dt;
        const lifeF = clamp01(1 - p.age / maxAge) * activeFade;
        const tailTaper = Math.sin(clamp01(1 - i / Math.max(1, count - 1)) * Math.PI * 0.5);
        const w = p.w * lifeF * tailTaper;
        const alphaBase = lifeF * lifeF * 0.92;
        if (alphaBase > 0.01) anyVisible = true;

        const st = clamp01(p.streak);
        const fr = clamp01(p.frost);
        for (let j = 0; j < RIBBON_COLS; j++) {
          const vIdx = i * RIBBON_COLS + j;
          const off = uOffsets[j] * w;
          posArr[vIdx * 3]     = p.x + p.sx * off;
          posArr[vIdx * 3 + 1] = p.y + p.sy * off;
          posArr[vIdx * 3 + 2] = p.z + p.sz * off;

          const centerness = 1 - Math.abs(uOffsets[j]);
          if (j === 2) {
            tmpCol.copy(coreWhite).lerp(goldCore, st * 0.65).lerp(frostCore, fr * 0.55);
          } else {
            tmpCol.copy(edgeCol).lerp(baseCol, centerness);
            tmpCol.lerp(goldEdge, st * 0.88);
            tmpCol.lerp(frostEdge, fr * 0.72);
          }
          colArr[vIdx * 3]     = tmpCol.r;
          colArr[vIdx * 3 + 1] = tmpCol.g;
          colArr[vIdx * 3 + 2] = tmpCol.b;
          alphaArr[vIdx]       = alphaBase * uAlphas[j];
        }
      }

      // Collapse unused tail samples cleanly
      const lastValid = Math.max(0, count - 1);
      const tailP = pts[(headIdx - lastValid + RIBBON_SAMPLES) % RIBBON_SAMPLES];
      for (let i = count; i < RIBBON_SAMPLES; i++) {
        for (let j = 0; j < RIBBON_COLS; j++) {
          const vIdx = i * RIBBON_COLS + j;
          posArr[vIdx * 3] = tailP.x;
          posArr[vIdx * 3 + 1] = tailP.y;
          posArr[vIdx * 3 + 2] = tailP.z;
          alphaArr[vIdx] = 0;
        }
      }

      if (!anyVisible || count < 2) {
        mesh.visible = false;
        if (activeFade <= 0.001) count = 0;
        return;
      }
      mesh.visible = true;
      posAttr.needsUpdate = true;
      colAttr.needsUpdate = true;
      alphaAttr.needsUpdate = true;
    },
    dispose() {
      mesh.removeFromParent();
      geo.dispose();
      mat.dispose();
    },
  };
}

export function createVfxRibbons({ parent }) {
  const root = new Group();
  parent.add(root);

  const disposables = [];
  const warmMaterials = [];

  // 1. Left & Right Silk Ribbons (2 draw calls)
  const ribbons = {
    left: createSilkRibbon(root, 0x38f2ff, 0x008cff),
    right: createSilkRibbon(root, 0xff54b8, 0xb829ff),
  };
  warmMaterials.push(ribbons.left.mat, ribbons.right.mat);
  const ribbonAlive = { left: false, right: false };

  // 2. Curved Latex Shreds & Slipstream Confetti (1 InstancedMesh, cap 420)
  const shredGeo = createShredGeometry();
  const shredMat = new MeshBasicMaterial({ color: 0xffffff, side: DoubleSide });
  const shredMesh = new InstancedMesh(shredGeo, shredMat, MAX_SHREDS);
  shredMesh.instanceMatrix.setUsage(DynamicDrawUsage);
  shredMesh.setColorAt(0, new Color(1, 1, 1));
  shredMesh.instanceColor.setUsage(DynamicDrawUsage);
  shredMesh.count = 0;
  shredMesh.frustumCulled = false;
  shredMesh.renderOrder = 2;
  root.add(shredMesh);
  disposables.push(shredGeo, shredMat);
  warmMaterials.push(shredMat);

  const shreds = [];
  for (let i = 0; i < MAX_SHREDS; i++) {
    shreds.push({
      active: false,
      age: 0, life: 0.7,
      x: 0, y: 0, z: 0,
      vx: 0, vy: 0, vz: 0,
      rx: 0, ry: 0, rz: 0,
      vrx: 0, vry: 0, vrz: 0,
      sx: 1, sy: 1,
      r: 1, g: 1, b: 1,
      grav: 2.2, drag: 2.4,
      swirl: 0,
      ax: 0, ay: 1, az: 0,
    });
  }
  let shredCursor = 0;

  function allocShred() {
    for (let k = 0; k < MAX_SHREDS; k++) {
      const idx = (shredCursor + k) % MAX_SHREDS;
      if (!shreds[idx].active) {
        shredCursor = (idx + 1) % MAX_SHREDS;
        return shreds[idx];
      }
    }
    const s = shreds[shredCursor];
    shredCursor = (shredCursor + 1) % MAX_SHREDS;
    return s;
  }

  // 3. Oriented Pop Shock-Rings & Directional Slash-Line Flashes (1 InstancedMesh, cap 96, GLOW)
  const fxAtlas = createFxAtlasTexture();
  const fxGeo = new PlaneGeometry(1, 1);
  const fxAttrArr = new Float32Array(MAX_FX_QUADS * 4); // x: row (0=ring, 1=slash), y: alpha, z: unused, w: unused
  const fxAttr = new InstancedBufferAttribute(fxAttrArr, 4).setUsage(DynamicDrawUsage);
  fxGeo.setAttribute('aFx', fxAttr);

  const fxMat = new ShaderMaterial({
    uniforms: { uTex: { value: fxAtlas } },
    vertexShader: /* glsl */ `
      attribute vec4 aFx;
      varying vec2 vUv;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vColor = instanceColor;
        vAlpha = aFx.y;
        // Map UV vertically to top half (row 0 = ring) or bottom half (row 1 = slash)
        vUv = vec2(uv.x, uv.y * 0.5 + (1.0 - aFx.x) * 0.5);
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uTex;
      varying vec2 vUv;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vec4 s = texture2D(uTex, vUv);
        float a = s.a * vAlpha;
        if (a <= 0.005) discard;
        gl_FragColor = vec4(s.rgb * vColor, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: DoubleSide,
    ...GLOW_BLEND,
  });

  const fxMesh = new InstancedMesh(fxGeo, fxMat, MAX_FX_QUADS);
  fxMesh.instanceMatrix.setUsage(DynamicDrawUsage);
  fxMesh.setColorAt(0, new Color(1, 1, 1));
  fxMesh.instanceColor.setUsage(DynamicDrawUsage);
  fxMesh.count = 0;
  fxMesh.frustumCulled = false;
  fxMesh.renderOrder = 5;
  root.add(fxMesh);
  disposables.push(fxAtlas, fxGeo, fxMat);
  warmMaterials.push(fxMat);

  const fxPool = [];
  for (let i = 0; i < MAX_FX_QUADS; i++) {
    fxPool.push({
      active: false,
      row: 0, // 0 = shock-ring, 1 = directional slash-line flash
      age: 0, dur: 0.085,
      x: 0, y: 0, z: 0,
      nx: 0, ny: 0, nz: 1, // ring normal OR slash velocity dir
      qx: 0, qy: 0, qz: 0, qw: 1,
      s0: 0.08, s1: 0.34,
      aspect: 1.0,
      r: 1, g: 1, b: 1,
      alphaMax: 1.0,
      billboardAxis: false,
    });
  }
  let fxCursor = 0;

  function allocFx() {
    for (let k = 0; k < MAX_FX_QUADS; k++) {
      const idx = (fxCursor + k) % MAX_FX_QUADS;
      if (!fxPool[idx].active) {
        fxCursor = (idx + 1) % MAX_FX_QUADS;
        return fxPool[idx];
      }
    }
    const f = fxPool[fxCursor];
    fxCursor = (fxCursor + 1) % MAX_FX_QUADS;
    return f;
  }

  // 4. Soft Floor Contact Shadows (1 InstancedMesh, cap 90)
  const shadowTex = createShadowTexture();
  const shadowGeo = new PlaneGeometry(1, 1);
  shadowGeo.rotateX(-Math.PI * 0.5);
  const shadowMat = new MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    depthTest: true,
  });
  const shadowMesh = new InstancedMesh(shadowGeo, shadowMat, MAX_SHADOWS);
  shadowMesh.instanceMatrix.setUsage(DynamicDrawUsage);
  shadowMesh.count = 0;
  shadowMesh.frustumCulled = false;
  shadowMesh.renderOrder = -2;
  root.add(shadowMesh);
  disposables.push(shadowTex, shadowGeo, shadowMat);
  warmMaterials.push(shadowMat);

  // 5. Floating 3D Numeric Combo Sparks (1 InstancedMesh, cap 24, GLOW_BLEND, zero words!)
  const numTex = createNumSparkAtlas();
  const numGeo = new PlaneGeometry(1, 1);
  const numAttrArr = new Float32Array(MAX_NUM_SPARKS * 4); // x: col, y: row, z: alpha, w: unused
  const numAttr = new InstancedBufferAttribute(numAttrArr, 4).setUsage(DynamicDrawUsage);
  numGeo.setAttribute('aCell', numAttr);

  const numMat = new ShaderMaterial({
    uniforms: { uTex: { value: numTex } },
    vertexShader: /* glsl */ `
      attribute vec4 aCell;
      varying vec2 vUv;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vColor = instanceColor;
        vAlpha = aCell.z;
        vUv = vec2(
          uv.x * 0.25 + aCell.x * 0.25,
          uv.y * 0.25 + (3.0 - aCell.y) * 0.25
        );
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uTex;
      varying vec2 vUv;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vec4 s = texture2D(uTex, vUv);
        float a = s.a * vAlpha;
        if (a <= 0.008) discard;
        // Keep bright white hot center while tinting outer glow with instanceColor
        vec3 col = mix(vColor, vec3(1.0), smoothstep(0.62, 0.96, s.a) * 0.55);
        gl_FragColor = vec4(col, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: DoubleSide,
    ...GLOW_BLEND,
  });

  const numMesh = new InstancedMesh(numGeo, numMat, MAX_NUM_SPARKS);
  numMesh.instanceMatrix.setUsage(DynamicDrawUsage);
  numMesh.setColorAt(0, new Color(1, 1, 1));
  numMesh.instanceColor.setUsage(DynamicDrawUsage);
  numMesh.count = 0;
  numMesh.frustumCulled = false;
  numMesh.renderOrder = 6;
  root.add(numMesh);
  disposables.push(numTex, numGeo, numMat);
  warmMaterials.push(numMat);

  const numPool = [];
  for (let i = 0; i < MAX_NUM_SPARKS; i++) {
    numPool.push({
      active: false,
      age: 0,
      dur: 0.78,
      x: 0, y: 0, z: 0,
      vy: 0.42,
      col: 0, row: 0,
      baseScale: 0.22,
      r: 1, g: 0.9, b: 0.4,
    });
  }
  let numCursor = 0;

  function allocNumSpark() {
    for (let k = 0; k < MAX_NUM_SPARKS; k++) {
      const idx = (numCursor + k) % MAX_NUM_SPARKS;
      if (!numPool[idx].active) {
        numCursor = (idx + 1) % MAX_NUM_SPARKS;
        return numPool[idx];
      }
    }
    const n = numPool[numCursor];
    numCursor = (numCursor + 1) % MAX_NUM_SPARKS;
    return n;
  }

  // Reusable math scratch (zero per-frame allocations)
  const _col = new Color();
  const _m = new Matrix4();
  const _p = new Vector3();
  const _q = new Quaternion();
  const _s = new Vector3();
  const _e = new Euler();
  const _zAxis = new Vector3(0, 0, 1);
  const _v1 = new Vector3();
  const _v2 = new Vector3();
  const _v3 = new Vector3();
  const _basisM = new Matrix4();

  let shadowCount = 0;
  let activeShredCount = 0;
  let activeFxCount = 0;

  // Build orthonormal tangent basis around unit normal n
  function tangentBasis(nx, ny, nz) {
    _v1.set(nx, ny, nz).normalize();
    if (Math.abs(_v1.y) < 0.9) _v2.set(0, 1, 0);
    else _v2.set(1, 0, 0);
    _v2.crossVectors(_v2, _v1).normalize();
    _v3.crossVectors(_v1, _v2).normalize();
  }

  return {
    warmMaterials,
    beginFrame() {
      shadowCount = 0;
      ribbonAlive.left = false;
      ribbonAlive.right = false;
    },
    shadow(x, y, z, radius, floorY) {
      if (shadowCount >= MAX_SHADOWS) return;
      const h = Math.max(0, y - floorY);
      if (h > 2.35) return;
      const fade = clamp01(1 - h / 2.35);
      const diam = radius * (1.75 + h * 0.48) * (0.45 + 0.55 * fade);
      _p.set(x, floorY + 0.003, z);
      _q.identity();
      _s.set(diam, 1, diam);
      _m.compose(_p, _q, _s);
      shadowMesh.setMatrixAt(shadowCount, _m);
      shadowCount++;
    },
    pushRibbon(side, x, y, z, vx, vy, vz, speed, streak01, eye, frost01 = 0) {
      const r = ribbons[side];
      if (!r) return;
      ribbonAlive[side] = true;
      r.push(x, y, z, vx, vy, vz, speed, streak01, eye, frost01);
    },
    hideRibbon(side) {
      ribbonAlive[side] = false;
    },
    // Percussive pop directional burst: 8-10 curved ballistic latex shreds
    burstShreds(x, y, z, hex, nx, ny, nz, count = 9) {
      _col.setHex(hex);
      tangentBasis(nx, ny, nz);
      for (let i = 0; i < count; i++) {
        const s = allocShred();
        const ang = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.5;
        const spread = 0.65 + Math.random() * 0.85;
        const fwd = 0.55 + Math.random() * 1.15;
        const spd = 1.1 + Math.random() * 1.35;
        const dx = _v1.x * fwd + (_v2.x * Math.cos(ang) + _v3.x * Math.sin(ang)) * spread;
        const dy = _v1.y * fwd + (_v2.y * Math.cos(ang) + _v3.y * Math.sin(ang)) * spread;
        const dz = _v1.z * fwd + (_v2.z * Math.cos(ang) + _v3.z * Math.sin(ang)) * spread;
        const l = Math.hypot(dx, dy, dz) || 1;
        s.active = true;
        s.age = 0;
        s.life = 0.55 + Math.random() * 0.38;
        s.x = x + (dx / l) * 0.04;
        s.y = y + (dy / l) * 0.04;
        s.z = z + (dz / l) * 0.04;
        s.vx = (dx / l) * spd;
        s.vy = (dy / l) * spd + 0.35;
        s.vz = (dz / l) * spd;
        s.rx = Math.random() * 6.28; s.ry = Math.random() * 6.28; s.rz = Math.random() * 6.28;
        s.vrx = (Math.random() - 0.5) * 18; s.vry = (Math.random() - 0.5) * 18; s.vrz = (Math.random() - 0.5) * 18;
        s.sx = 0.85 + Math.random() * 0.65;
        s.sy = 0.90 + Math.random() * 0.75;
        s.r = _col.r; s.g = _col.g; s.b = _col.b;
        s.grav = 3.2;
        s.drag = 2.8;
        s.swirl = 0;
      }
    },
    // Ribbon Slash slipstream vortex: pulls shreds & golden confetti into a swirling wake!
    ribbonSlipstream(x, y, z, hex, vx, vy, vz, count = 10, golden = false) {
      const vl = Math.hypot(vx, vy, vz) || 1;
      const ax = vx / vl, ay = vy / vl, az = vz / vl;
      tangentBasis(ax, ay, az);
      for (let i = 0; i < count; i++) {
        const s = allocShred();
        const isSpark = i % 3 === 0 || (golden && i % 2 === 0);
        _col.setHex(isSpark ? (golden ? 0xffe45e : 0xffffff) : hex);
        const ang = (i / count) * Math.PI * 2 + Math.random() * 0.6;
        const rad = 0.05 + Math.random() * 0.07;
        const tx = _v2.x * Math.cos(ang) + _v3.x * Math.sin(ang);
        const ty = _v2.y * Math.cos(ang) + _v3.y * Math.sin(ang);
        const tz = _v2.z * Math.cos(ang) + _v3.z * Math.sin(ang);
        // Tangential swirl velocity perpendicular to ribbon stroke axis
        const cx = _v2.x * -Math.sin(ang) + _v3.x * Math.cos(ang);
        const cy = _v2.y * -Math.sin(ang) + _v3.y * Math.cos(ang);
        const cz = _v2.z * -Math.sin(ang) + _v3.z * Math.cos(ang);
        const wakeSpd = 0.85 + Math.random() * 1.1;
        s.active = true;
        s.age = 0;
        s.life = 0.68 + Math.random() * 0.45;
        s.x = x + tx * rad;
        s.y = y + ty * rad;
        s.z = z + tz * rad;
        s.vx = ax * wakeSpd + cx * 1.15;
        s.vy = ay * wakeSpd + cy * 1.15 + 0.18;
        s.vz = az * wakeSpd + cz * 1.15;
        s.rx = Math.random() * 6.28; s.ry = Math.random() * 6.28; s.rz = Math.random() * 6.28;
        s.vrx = (Math.random() - 0.5) * 24; s.vry = (Math.random() - 0.5) * 24; s.vrz = (Math.random() - 0.5) * 24;
        s.sx = isSpark ? 0.72 : 1.05;
        s.sy = isSpark ? 1.45 : 0.95;
        s.r = _col.r; s.g = _col.g; s.b = _col.b;
        s.grav = 0.85; // light floaty slipstream confetti!
        s.drag = 1.65;
        s.swirl = 6.5; // helical curl around the ribbon velocity axis
        s.ax = ax; s.ay = ay; s.az = az;
      }
    },
    // Celebratory rainbow carnival confetti fountain (valve slam & Boom detonations)
    confettiShower(x, y, z, paletteColors, count = 95, spreadSpd = 2.6) {
      const cols = paletteColors?.length ? paletteColors : [0xff4769, 0xffd13b, 0x2bb8ff, 0x3ce07a, 0xa66cff];
      for (let i = 0; i < count; i++) {
        const s = allocShred();
        _col.setHex(i % 5 === 0 ? 0xffe46b : cols[i % cols.length]);
        const theta = Math.random() * Math.PI * 2;
        const elev = (Math.random() - 0.15) * Math.PI * 0.6;
        const spd = spreadSpd * (0.45 + Math.random() * 0.85);
        s.active = true;
        s.age = 0;
        s.life = 1.35 + Math.random() * 0.95;
        s.x = x + (Math.random() - 0.5) * 0.25;
        s.y = y + (Math.random() - 0.5) * 0.22;
        s.z = z + (Math.random() - 0.5) * 0.18;
        s.vx = Math.cos(theta) * Math.cos(elev) * spd;
        s.vy = Math.sin(elev) * spd + 1.15;
        s.vz = Math.sin(theta) * Math.cos(elev) * spd + 0.55;
        s.rx = Math.random() * 6.28; s.ry = Math.random() * 6.28; s.rz = Math.random() * 6.28;
        s.vrx = (Math.random() - 0.5) * 14; s.vry = (Math.random() - 0.5) * 14; s.vrz = (Math.random() - 0.5) * 14;
        s.sx = 0.85 + Math.random() * 0.55;
        s.sy = 1.35 + Math.random() * 0.75;
        s.r = _col.r; s.g = _col.g; s.b = _col.b;
        s.grav = 1.15;
        s.drag = 2.1;
        s.swirl = 0;
      }
    },
    // Crisp 80 ms expanding pop shock-ring oriented strictly to palm contact normal
    shockRing(x, y, z, nx, ny, nz, hex = 0xffffff, maxDiam = 0.34, dur = 0.082) {
      const f = allocFx();
      _col.setHex(hex);
      f.active = true;
      f.row = 0;
      f.age = 0;
      f.dur = dur;
      f.x = x; f.y = y; f.z = z;
      _v1.set(nx, ny, nz);
      if (_v1.lengthSq() < 1e-6) _v1.set(0, 0, 1);
      else _v1.normalize();
      _q.setFromUnitVectors(_zAxis, _v1);
      f.qx = _q.x; f.qy = _q.y; f.qz = _q.z; f.qw = _q.w;
      f.s0 = 0.09;
      f.s1 = maxDiam;
      f.aspect = 1.0;
      f.r = _col.r; f.g = _col.g; f.b = _col.b;
      f.alphaMax = 0.98;
      f.billboardAxis = false;
    },
    // Dramatic wide living-room Boom Balloon shockwave (2 crossed rings)
    boomRing(x, y, z, hex = 0xffd24d) {
      this.shockRing(x, y, z, 0, 0, 1, hex, 1.55, 0.28);
      this.shockRing(x, y, z, 0, 1, 0, 0xfff5c0, 1.40, 0.25);
    },
    // Crystalline Frost Slow-Mo burst (glacier rings + floating ice crystals)
    frostBurst(x, y, z) {
      this.shockRing(x, y, z, 0, 0, 1, 0x62f2ff, 1.35, 0.34);
      this.shockRing(x, y, z, 0, 1, 0, 0xe8fdff, 1.15, 0.30);
      this.confettiShower(x, y, z, [0x4de8ff, 0xa8f5ff, 0xffffff, 0x38b6ff], 38, 1.75);
    },
    // Escalating Golden Pinata Boss hit burst (hits 1..4)
    pinataHitBurst(x, y, z, hitFrac) {
      this.shockRing(x, y, z, 0, 0, 1, 0xffe066, 0.48 + hitFrac * 0.32, 0.16);
      this.confettiShower(x, y, z, [0xffd13b, 0xfff2a8, 0xff4769, 0xffffff], 18 + Math.round(hitFrac * 16), 2.2);
    },
    // Subtle Calm Palm air-ripple ring (0 extra draw calls — reuses fxPool)
    palmRipple(x, y, z, nx, ny, nz, hex = 0xa8f4ff) {
      const f = allocFx();
      _col.setHex(hex);
      f.active = true;
      f.row = 0;
      f.age = 0;
      f.dur = 0.20;
      f.x = x; f.y = y; f.z = z;
      _v1.set(nx, ny, nz);
      if (_v1.lengthSq() < 1e-6) _v1.set(0, 0, 1);
      else _v1.normalize();
      _q.setFromUnitVectors(_zAxis, _v1);
      f.qx = _q.x; f.qy = _q.y; f.qz = _q.z; f.qw = _q.w;
      f.s0 = 0.06;
      f.s1 = 0.24;
      f.aspect = 1.0;
      f.r = _col.r; f.g = _col.g; f.b = _col.b;
      f.alphaMax = 0.42;
      f.billboardAxis = false;
    },
    // Crisp fingertip/palm contact micro-spark during 22 ms pre-rupture squash (0 extra draw calls)
    pokeSpark(x, y, z, nx, ny, nz, hex = 0xfff6c4) {
      const f = allocFx();
      _col.setHex(hex);
      f.active = true;
      f.row = 0;
      f.age = 0;
      f.dur = 0.068;
      f.x = x; f.y = y; f.z = z;
      _v1.set(nx, ny, nz);
      if (_v1.lengthSq() < 1e-6) _v1.set(0, 0, 1);
      else _v1.normalize();
      _q.setFromUnitVectors(_zAxis, _v1);
      f.qx = _q.x; f.qy = _q.y; f.qz = _q.z; f.qw = _q.w;
      f.s0 = 0.04;
      f.s1 = 0.16;
      f.aspect = 1.0;
      f.r = _col.r; f.g = _col.g; f.b = _col.b;
      f.alphaMax = 0.96;
      f.billboardAxis = false;
    },
    // Two-Hand Clap Smash shockwave: dual crossed golden-white rings + bright spark spray
    clapBurst(x, y, z) {
      this.shockRing(x, y, z, 0, 0, 1, 0xffe45e, 1.02, 0.24);
      this.shockRing(x, y, z, 0, 1, 0, 0xffffff, 0.92, 0.22);
      this.confettiShower(x, y, z, [0xffe45e, 0xffffff, 0x7df7ff, 0xff80c8], 28, 2.45);
    },
    // Floating 3D Numeric Combo Spark right at point of impact (zero words!)
    comboSpark(x, y, z, valueOrBadge, hex = 0xffe45e, scale = 0.23) {
      let idx = 10; // '★'
      if (valueOrBadge === '+5') idx = 9;
      else if (valueOrBadge === 'star') idx = 10;
      else if (valueOrBadge === '+2') idx = 14;
      else if (valueOrBadge === '+3') idx = 15;
      else if (typeof valueOrBadge === 'number') {
        if (valueOrBadge >= 20) idx = 13;
        else if (valueOrBadge >= 15) idx = 12;
        else if (valueOrBadge >= 11) idx = 11;
        else idx = clamp(Math.round(valueOrBadge) - 2, 0, 8);
      }
      const n = allocNumSpark();
      _col.setHex(hex);
      n.active = true;
      n.age = 0;
      n.dur = 0.78;
      n.x = x;
      n.y = y;
      n.z = z;
      n.vy = 0.44;
      n.col = idx & 3;
      n.row = idx >> 2;
      n.baseScale = scale;
      n.r = _col.r; n.g = _col.g; n.b = _col.b;
    },
    // Pneumatic steam puff venting from brass wall pipes & button press
    steamPuff(x, y, z, vx = 0, vy = 0.8, vz = 0.35) {
      this.shockRing(x, y, z, 0, 0, 1, 0xf7f2e8, 0.28, 0.24);
      for (let i = 0; i < 6; i++) {
        const s = allocShred();
        s.active = true;
        s.age = 0;
        s.life = 0.35 + Math.random() * 0.22;
        s.x = x + (Math.random() - 0.5) * 0.04;
        s.y = y + (Math.random() - 0.5) * 0.04;
        s.z = z + (Math.random() - 0.5) * 0.04;
        s.vx = vx + (Math.random() - 0.5) * 0.5;
        s.vy = vy + Math.random() * 0.65;
        s.vz = vz + (Math.random() - 0.5) * 0.4;
        s.rx = Math.random() * 6.28; s.ry = Math.random() * 6.28; s.rz = Math.random() * 6.28;
        s.vrx = 6; s.vry = 6; s.vrz = 6;
        s.sx = 1.1; s.sy = 1.1;
        s.r = 0.98; s.g = 0.96; s.b = 0.90;
        s.grav = -0.35; // rises lightly like steam!
        s.drag = 3.2;
        s.swirl = 0;
      }
    },
    // Luminous rising air-stream guide trails telegraphing upcoming X-cross & figure-8 pit arcs!
    airGuideStream(pitPos, targets, tintHex = 0xffe066) {
      _col.setHex(tintHex);
      const count = Math.min(targets.length, 8);
      for (let i = 0; i < count; i++) {
        const tgt = targets[i];
        const dx = tgt.x - pitPos.x;
        const dy = Math.max(0.75, tgt.y - pitPos.y);
        const dz = tgt.z - pitPos.z;
        for (let k = 0; k < 3; k++) {
          const s = allocShred();
          const f = 0.12 + k * 0.24;
          s.active = true;
          s.age = 0;
          s.life = 0.42 + k * 0.06;
          s.x = pitPos.x + dx * f * 0.35;
          s.y = pitPos.y + 0.06 + k * 0.12;
          s.z = pitPos.z + dz * f * 0.35;
          s.vx = dx * 1.45;
          s.vy = dy * 1.65;
          s.vz = dz * 1.45;
          s.rx = 0; s.ry = 0; s.rz = 0;
          s.vrx = 12; s.vry = 14; s.vrz = 12;
          s.sx = 0.55; s.sy = 2.1;
          s.r = _col.r; s.g = _col.g; s.b = _col.b;
          s.grav = 1.4;
          s.drag = 1.2;
          s.swirl = 0;
        }
      }
    },
    // Bright directional slash-line flash aligned to ribbon velocity vector
    slashFlash(x, y, z, vx, vy, vz, hex = 0xfff3b0, length = 0.62, dur = 0.13) {
      const f = allocFx();
      _col.setHex(hex);
      f.active = true;
      f.row = 1;
      f.age = 0;
      f.dur = dur;
      f.x = x; f.y = y; f.z = z;
      const l = Math.hypot(vx, vy, vz) || 1;
      f.nx = vx / l; f.ny = vy / l; f.nz = vz / l;
      f.s0 = length * 0.55;
      f.s1 = length * 1.18;
      f.aspect = 0.24; // sleek razor-thin energy slash proportion
      f.r = _col.r; f.g = _col.g; f.b = _col.b;
      f.alphaMax = 1.0;
      f.billboardAxis = true;
    },
    update(dt, floorY, eye) {
      // 1. Update silk ribbons
      ribbons.left.step(dt, ribbonAlive.left);
      ribbons.right.step(dt, ribbonAlive.right);

      // 2. Step ballistic shreds & slipstream confetti
      let sCount = 0;
      const sMatArr = shredMesh.instanceMatrix.array;
      const sColArr = shredMesh.instanceColor.array;
      for (let i = 0; i < MAX_SHREDS; i++) {
        const s = shreds[i];
        if (!s.active) continue;
        s.age += dt;
        if (s.age >= s.life) {
          s.active = false;
          continue;
        }
        // Helical slipstream swirl force around ribbon velocity axis
        if (s.swirl > 0) {
          const cx = s.ay * s.vz - s.az * s.vy;
          const cy = s.az * s.vx - s.ax * s.vz;
          const cz = s.ax * s.vy - s.ay * s.vx;
          s.vx += cx * s.swirl * dt;
          s.vy += cy * s.swirl * dt;
          s.vz += cz * s.swirl * dt;
        }
        s.vy -= s.grav * dt;
        const d = Math.exp(-s.drag * dt);
        s.vx *= d; s.vy *= d; s.vz *= d;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.z += s.vz * dt;
        if (s.y < floorY + 0.012) {
          s.y = floorY + 0.012;
          s.vy = Math.abs(s.vy) * 0.28;
          s.vx *= 0.72;
          s.vz *= 0.72;
        }
        s.rx += s.vrx * dt;
        s.ry += s.vry * dt;
        s.rz += s.vrz * dt;

        const lifeLeft = 1 - s.age / s.life;
        const sc = lifeLeft < 0.25 ? lifeLeft / 0.25 : 1.0;
        _p.set(s.x, s.y, s.z);
        _e.set(s.rx, s.ry, s.rz);
        _q.setFromEuler(_e);
        _s.set(s.sx * sc, s.sy * sc, sc);
        _m.compose(_p, _q, _s);
        _m.toArray(sMatArr, sCount * 16);

        const c3 = sCount * 3;
        sColArr[c3] = s.r; sColArr[c3 + 1] = s.g; sColArr[c3 + 2] = s.b;
        sCount++;
      }
      activeShredCount = sCount;
      shredMesh.count = sCount;
      shredMesh.instanceMatrix.needsUpdate = true;
      shredMesh.instanceColor.needsUpdate = true;

      // 3. Step shock-rings & directional slash-line flashes
      let fCount = 0;
      const fMatArr = fxMesh.instanceMatrix.array;
      const fColArr = fxMesh.instanceColor.array;
      for (let i = 0; i < MAX_FX_QUADS; i++) {
        const f = fxPool[i];
        if (!f.active) continue;
        f.age += dt;
        if (f.age >= f.dur) {
          f.active = false;
          continue;
        }
        const t = clamp01(f.age / f.dur);
        const easeOut = 1 - (1 - t) * (1 - t);
        const sc = f.s0 + (f.s1 - f.s0) * easeOut;
        const alpha = f.alphaMax * (1 - t * t);

        _p.set(f.x, f.y, f.z);
        if (f.billboardAxis) {
          // Align local X with ribbon velocity vector, local Z facing player eye
          _v1.set(f.nx, f.ny, f.nz).normalize();
          _v3.set(eye.x - f.x, eye.y - f.y, eye.z - f.z).normalize();
          _v2.crossVectors(_v3, _v1);
          if (_v2.lengthSq() < 1e-5) _v2.set(0, 1, 0);
          else _v2.normalize();
          _v3.crossVectors(_v1, _v2).normalize();
          _basisM.makeBasis(_v1, _v2, _v3);
          _q.setFromRotationMatrix(_basisM);
          _s.set(sc, sc * f.aspect * (1 - t * 0.45), 1);
        } else {
          _q.set(f.qx, f.qy, f.qz, f.qw);
          _s.set(sc, sc, 1);
        }
        _m.compose(_p, _q, _s);
        _m.toArray(fMatArr, fCount * 16);

        const c3 = fCount * 3;
        fColArr[c3] = f.r; fColArr[c3 + 1] = f.g; fColArr[c3 + 2] = f.b;

        const c4 = fCount * 4;
        fxAttrArr[c4] = f.row;
        fxAttrArr[c4 + 1] = alpha;
        fxAttrArr[c4 + 2] = t;
        fxAttrArr[c4 + 3] = 0;
        fCount++;
      }
      activeFxCount = fCount;
      fxMesh.count = fCount;
      fxMesh.instanceMatrix.needsUpdate = true;
      fxMesh.instanceColor.needsUpdate = true;
      fxAttr.needsUpdate = true;

      // 4. Commit floor contact shadows
      shadowMesh.count = shadowCount;
      shadowMesh.instanceMatrix.needsUpdate = true;

      // 5. Step & billboard Floating 3D Numeric Combo Sparks strictly toward player eye
      let nCount = 0;
      const nMatArr = numMesh.instanceMatrix.array;
      const nColArr = numMesh.instanceColor.array;
      for (let i = 0; i < MAX_NUM_SPARKS; i++) {
        const n = numPool[i];
        if (!n.active) continue;
        n.age += dt;
        if (n.age >= n.dur) {
          n.active = false;
          continue;
        }
        const t = clamp01(n.age / n.dur);
        n.y += n.vy * dt;
        n.vy *= Math.exp(-2.6 * dt);

        // Elastic pop-in overshoot (0 -> 1.24 -> 1.0), smooth tail fade
        let popSc = 1.0;
        if (t < 0.18) {
          const u = t / 0.18;
          popSc = u * (1.26 - 0.26 * u);
        } else if (t < 0.34) {
          const u = (t - 0.18) / 0.16;
          popSc = 1.18 - 0.18 * u;
        }
        const sc = n.baseScale * popSc;
        const alpha = t < 0.12 ? (t / 0.12) : clamp01(1 - Math.pow((t - 0.32) / 0.68, 1.8));

        _p.set(n.x, n.y, n.z);
        // Upright spherical billboard toward player eye
        _v3.set(eye.x - n.x, eye.y - n.y, eye.z - n.z);
        if (_v3.lengthSq() < 1e-5) _v3.set(0, 0, 1);
        else _v3.normalize();
        _v1.set(0, 1, 0).cross(_v3);
        if (_v1.lengthSq() < 1e-5) _v1.set(1, 0, 0);
        else _v1.normalize();
        _v2.crossVectors(_v3, _v1).normalize();
        _basisM.makeBasis(_v1, _v2, _v3);
        _q.setFromRotationMatrix(_basisM);
        _s.set(sc, sc, 1);
        _m.compose(_p, _q, _s);
        _m.toArray(nMatArr, nCount * 16);

        const c3 = nCount * 3;
        nColArr[c3] = n.r; nColArr[c3 + 1] = n.g; nColArr[c3 + 2] = n.b;
        const c4 = nCount * 4;
        numAttrArr[c4] = n.col;
        numAttrArr[c4 + 1] = n.row;
        numAttrArr[c4 + 2] = alpha;
        numAttrArr[c4 + 3] = 0;
        nCount++;
      }
      numMesh.count = nCount;
      numMesh.instanceMatrix.needsUpdate = true;
      numMesh.instanceColor.needsUpdate = true;
      numAttr.needsUpdate = true;
    },
    clearAll() {
      ribbons.left.reset();
      ribbons.right.reset();
      for (let i = 0; i < MAX_SHREDS; i++) shreds[i].active = false;
      for (let i = 0; i < MAX_FX_QUADS; i++) fxPool[i].active = false;
      for (let i = 0; i < MAX_NUM_SPARKS; i++) numPool[i].active = false;
      shredMesh.count = 0;
      fxMesh.count = 0;
      shadowMesh.count = 0;
      numMesh.count = 0;
    },
    counts() {
      return { shreds: activeShredCount, fx: activeFxCount, shadows: shadowCount, numSparks: numMesh.count };
    },
    dispose() {
      ribbons.left.dispose();
      ribbons.right.dispose();
      root.removeFromParent();
      for (const d of disposables) d.dispose();
    },
  };
}

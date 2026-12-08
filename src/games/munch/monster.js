// Recessed 1.15m 3D Stencil Floor Pit (`free`, MUNCH_PIT_REF = 192 / 0xc0),
// Continuous Portal Tractor Beam (`BufferGeometry` + `ShaderMaterial`, 1 draw call),
// XRMesh Furniture Depth Occluders, Pulsing Golden Floor Arrow, and Craving Beacon.
import {
  AlwaysStencilFunc,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  DynamicDrawUsage,
  EqualStencilFunc,
  Group,
  KeepStencilOp,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  ReplaceStencilOp,
  RingGeometry,
  ShaderMaterial,
  Vector3,
} from '@iwsdk/core';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { THEMES } from './themes.js';

// Bitmask-safe stencil reference in upper 3 bits: (192 & 0x1f) === 0 (distinct from PlayWall 0x1f, WINDOW_REF 64, and MUNCH_PORTAL_REF 128).
export const MUNCH_PIT_REF = 192;
export const WELL_DEPTH = 1.15;

// ---------------------------------------------------------------------------
// 0. Invisible Furniture Depth Occluders (drawn at renderOrder 0 before pit mask)
// ---------------------------------------------------------------------------
function createFurnitureOccluders(freeGroup) {
  const MAX_BOXES = 16;
  const geo = new BoxGeometry(1, 1, 1);
  const mat = new MeshBasicMaterial({
    color: 0x000000,
    colorWrite: false,
    depthWrite: true,
    depthTest: true,
    side: DoubleSide,
  });
  const pool = [];
  for (let i = 0; i < MAX_BOXES; i++) {
    const m = new Mesh(geo, mat);
    m.visible = false;
    m.renderOrder = 0;
    m.frustumCulled = false;
    freeGroup.add(m);
    pool.push(m);
  }
  return {
    setBoxes(boxes = []) {
      const n = Math.min(MAX_BOXES, boxes.length);
      for (let i = 0; i < MAX_BOXES; i++) {
        const m = pool[i];
        if (i >= n) {
          m.visible = false;
          continue;
        }
        const b = boxes[i];
        const sx = Math.max(0.05, b.maxX - b.minX);
        const sy = Math.max(0.05, b.maxY - b.minY);
        const sz = Math.max(0.05, b.maxZ - b.minZ);
        m.position.set((b.minX + b.maxX) * 0.5, (b.minY + b.maxY) * 0.5, (b.minZ + b.maxZ) * 0.5);
        m.scale.set(sx, sy, sz);
        m.visible = true;
      }
    },
    dispose() {
      for (const m of pool) m.removeFromParent();
      geo.dispose();
      mat.dispose();
    },
  };
}

// ---------------------------------------------------------------------------
// 1. True Recessed 1.15m 3D Stencil Floor Pit (`free`, MUNCH_PIT_REF = 192 / 0xc0)
//   - Disc mask writes 192 where no closer toy/furniture occludes it (`depthTest: true`, `renderOrder: 3`)
//   - Real 3D recessed cylinder shaft extends 1.15m below floor strictly inside stencil 192 (`renderOrder: 4`)
//   - Cut-in dark shadow collar + inner beveled glow rim (`renderOrder: 5`)
// ---------------------------------------------------------------------------
function createFloorPit(freeGroup) {
  const pitRoot = new Group();
  freeGroup.add(pitRoot);

  const discGeo = new CircleGeometry(0.95, 32);
  discGeo.rotateX(-Math.PI / 2);
  const discMat = new MeshBasicMaterial({
    color: 0x000000,
    colorWrite: false,
    depthWrite: false,
    depthTest: true,
    stencilWrite: true,
    stencilRef: MUNCH_PIT_REF,
    stencilWriteMask: 0xff,
    stencilFuncMask: 0xff,
    stencilFunc: AlwaysStencilFunc,
    stencilFail: KeepStencilOp,
    stencilZFail: KeepStencilOp,
    stencilZPass: ReplaceStencilOp,
  });
  const discMesh = new Mesh(discGeo, discMat);
  discMesh.position.y = 0.003;
  discMesh.frustumCulled = false;
  discMesh.renderOrder = 3;
  pitRoot.add(discMesh);

  const wallGeo = new CylinderGeometry(0.95, 0.58, WELL_DEPTH, 32, 1, true);
  wallGeo.translate(0, -WELL_DEPTH * 0.5, 0);
  const wallNI = wallGeo.index ? wallGeo.toNonIndexed() : wallGeo;
  const wPos = wallNI.attributes.position;
  for (let i = 0; i < wPos.count; i += 3) {
    const x1 = wPos.getX(i + 1), y1 = wPos.getY(i + 1), z1 = wPos.getZ(i + 1);
    const x2 = wPos.getX(i + 2), y2 = wPos.getY(i + 2), z2 = wPos.getZ(i + 2);
    wPos.setXYZ(i + 1, x2, y2, z2);
    wPos.setXYZ(i + 2, x1, y1, z1);
  }
  wallNI.computeVertexNormals();
  if (wallNI.attributes.uv) wallNI.deleteAttribute('uv');
  if (wallNI !== wallGeo) wallGeo.dispose();

  const floorCap = new CircleGeometry(0.59, 32);
  floorCap.rotateX(-Math.PI / 2);
  floorCap.translate(0, -WELL_DEPTH, 0);
  const floorNI = floorCap.index ? floorCap.toNonIndexed() : floorCap;
  if (floorNI.attributes.uv) floorNI.deleteAttribute('uv');
  if (floorNI !== floorCap) floorCap.dispose();

  const wellGeo = mergeGeometries([wallNI, floorNI], false);
  wallNI.dispose();
  floorNI.dispose();

  const uniforms = {
    uTime: { value: 0 },
    uGold: { value: 0 },
    uPulse: { value: 0 },
    uMagnet: { value: 0 },
    uColorA: { value: new Color(THEMES[0].vortexA) },
    uColorB: { value: new Color(THEMES[0].vortexB) },
  };

  const wellMat = new ShaderMaterial({
    uniforms,
    depthTest: true,
    depthWrite: true,
    stencilWrite: true,
    stencilRef: MUNCH_PIT_REF,
    stencilFuncMask: 0xff,
    stencilFunc: EqualStencilFunc,
    stencilFail: KeepStencilOp,
    stencilZFail: KeepStencilOp,
    stencilZPass: KeepStencilOp,
    vertexShader: `
      varying vec3 vLocal;
      void main() {
        vLocal = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uGold;
      uniform float uPulse;
      uniform float uMagnet;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      varying vec3 vLocal;

      void main() {
        float depthFrac = clamp(-vLocal.y / ${WELL_DEPTH.toFixed(2)}, 0.0, 1.0);
        float angle = atan(vLocal.z, vLocal.x);
        float r = length(vLocal.xz);

        vec3 baseA = mix(uColorA, vec3(1.0, 0.86, 0.18), uGold);
        vec3 baseB = mix(uColorB, vec3(1.0, 0.56, 0.10), uGold);
        baseA = mix(baseA, vec3(1.0, 0.72, 0.94), uMagnet * 0.45);

        // Stepped obsidian/slate shaft walls darkening into the abyss
        vec3 wallBase = mix(vec3(0.055, 0.052, 0.095), vec3(0.008, 0.006, 0.016), pow(depthFrac, 0.82));
        float stepBand = smoothstep(0.0, 0.35, fract(depthFrac * 7.0));
        vec3 col = wallBase * (0.78 + 0.28 * stepBand);

        // Subtle helical Void Vault energy veins running down the shaft
        float ribWave = pow(0.5 + 0.5 * sin(depthFrac * 28.0 - uTime * (3.6 + uGold * 1.8 + uMagnet * 2.0)), 5.0);
        float spiral = 0.5 + 0.5 * sin(angle * 5.0 - uTime * (2.2 + uMagnet * 1.5) + depthFrac * 10.0);
        float wallGlow = (1.0 - depthFrac * 0.78) * smoothstep(0.02, 0.12, depthFrac) * (1.0 - smoothstep(0.92, 0.99, depthFrac));
        col += mix(baseA, baseB, spiral) * ribWave * spiral * wallGlow * (0.48 + uPulse * 0.42 + uGold * 0.25);

        // Crisp inner bevel highlight right under the floor lip
        float lipShade = exp(-pow(depthFrac / 0.045, 2.0));
        col += mix(baseA, baseB, 0.5 + 0.5 * sin(angle * 4.0 - uTime * 2.4)) * lipShade * (0.38 + uPulse * 0.30);

        // Deep abyssal core glow at the bottom of the 1.15m shaft
        if (depthFrac > 0.96) {
          float centerGlow = exp(-r * r * 6.0);
          col += mix(baseA, baseB, 0.5) * centerGlow * (0.22 + uGold * 0.24 + uPulse * 0.18);
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const wellMesh = new Mesh(wellGeo, wellMat);
  wellMesh.position.y = 0.002;
  wellMesh.frustumCulled = false;
  wellMesh.renderOrder = 4;
  pitRoot.add(wellMesh);

  // Cut-in floor shadow collar + tucked inner bevel glow (looks recessed into passthrough, not a flat sticker)
  const rimGeo = new RingGeometry(0.87, 1.18, 36);
  rimGeo.rotateX(-Math.PI / 2);
  const rimMat = new ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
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
      uniform float uGold;
      uniform float uPulse;
      uniform float uMagnet;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      varying vec2 vLocal;

      void main() {
        float r = length(vLocal);
        if (r > 1.18 || r < 0.87) discard;
        float angle = atan(vLocal.y, vLocal.x);
        float swirl = 0.5 + 0.5 * sin(angle * 4.0 - uTime * (2.4 + uGold * 1.4 + uMagnet * 1.6));

        vec3 baseA = mix(uColorA, vec3(1.0, 0.86, 0.18), uGold);
        vec3 baseB = mix(uColorB, vec3(1.0, 0.56, 0.10), uGold);
        baseA = mix(baseA, vec3(1.0, 0.72, 0.94), uMagnet * 0.45);

        // Soft dark ambient occlusion shadow on the carpet outside the cut edge (0.95..1.18)
        float shadowBand = smoothstep(1.18, 0.96, r) * smoothstep(0.92, 0.97, r);
        // Crisp thin glowing bevel tucked right along the cut lip (0.91..0.97)
        float lipGlow = exp(-pow((r - 0.945) / 0.022, 2.0));
        vec3 glowCol = mix(baseA, baseB, swirl) * (0.95 + uPulse * 0.55 + uMagnet * 0.35);

        vec3 col = mix(vec3(0.02, 0.02, 0.04), glowCol, clamp(lipGlow * 1.15, 0.0, 1.0));
        float alpha = clamp(shadowBand * 0.58 + lipGlow * 0.88, 0.0, 0.96);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const rimMesh = new Mesh(rimGeo, rimMat);
  rimMesh.position.y = 0.005;
  rimMesh.frustumCulled = false;
  rimMesh.renderOrder = 5;
  pitRoot.add(rimMesh);

  return {
    root: pitRoot,
    discMesh,
    wellMesh,
    rimMesh,
    uniforms,
    dispose() {
      pitRoot.removeFromParent();
      discGeo.dispose();
      discMat.dispose();
      wellGeo.dispose();
      wellMat.dispose();
      rimGeo.dispose();
      rimMat.dispose();
    },
  };
}

// ---------------------------------------------------------------------------
// 2. Pulsing Golden Floor Arrow (`free`, 1 draw call — only visible in feed_ready)
// ---------------------------------------------------------------------------
function createFloorArrow(freeGroup) {
  const geo = new PlaneGeometry(0.42, 0.72);
  geo.rotateX(-Math.PI / 2);

  const uniforms = {
    uTime: { value: 0 },
    uAlpha: { value: 0 },
  };

  const mat = new ShaderMaterial({
    uniforms,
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
      uniform float uAlpha;
      varying vec2 vUv;

      void main() {
        if (uAlpha < 0.01) discard;
        vec2 p = vUv;
        float x = abs(p.x - 0.5) * 2.0;
        float chevron = fract(p.y * 3.0 - uTime * 2.3 + x * 0.82);
        float band = smoothstep(0.08, 0.28, chevron) * smoothstep(0.68, 0.42, chevron);
        float edge = smoothstep(1.0, 0.65, x) * smoothstep(0.0, 0.14, p.y) * smoothstep(1.0, 0.84, p.y);
        float glow = band * edge;
        if (glow < 0.02) discard;
        vec3 col = mix(vec3(1.0, 0.68, 0.08), vec3(1.0, 0.97, 0.58), glow);
        gl_FragColor = vec4(col, glow * uAlpha);
      }
    `,
  });

  const mesh = new Mesh(geo, mat);
  mesh.visible = false;
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  freeGroup.add(mesh);

  return {
    mesh,
    uniforms,
    dispose() {
      mesh.removeFromParent();
      geo.dispose();
      mat.dispose();
    },
  };
}

// ---------------------------------------------------------------------------
// 3. Diegetic Golden Craving Beacon (`free`, 1 draw call — only visible in collecting)
// ---------------------------------------------------------------------------
function createCravingBeacon(freeGroup) {
  const geo = new CylinderGeometry(0.085, 0.145, 0.56, 12, 1, true);
  geo.translate(0, 0.28, 0);

  const uniforms = {
    uTime: { value: 0 },
    uAlpha: { value: 0 },
  };

  const mat = new ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uAlpha;
      varying vec2 vUv;

      void main() {
        if (uAlpha < 0.01) discard;
        float baseRing = smoothstep(0.22, 0.0, vUv.y) * 0.85;
        float topFade = smoothstep(1.0, 0.15, vUv.y);
        float ribbon = 0.5 + 0.5 * sin(vUv.x * 18.85 - uTime * 4.5 + vUv.y * 8.0);
        float rise = 0.55 + 0.45 * sin(vUv.y * 14.0 - uTime * 6.0);
        float glow = (baseRing + topFade * ribbon * rise * 0.55);
        vec3 col = mix(vec3(1.0, 0.72, 0.10), vec3(1.0, 0.98, 0.65), baseRing + ribbon * 0.4);
        gl_FragColor = vec4(col, clamp(glow * uAlpha, 0.0, 0.88));
      }
    `,
  });

  const mesh = new Mesh(geo, mat);
  mesh.visible = false;
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  freeGroup.add(mesh);

  return {
    mesh,
    uniforms,
    dispose() {
      mesh.removeFromParent();
      geo.dispose();
      mat.dispose();
    },
  };
}

// ---------------------------------------------------------------------------
// 4. Continuous Portal Tractor Beam (`BufferGeometry` + `ShaderMaterial`, 1 draw call)
//    Smooth camera-facing curved ribbon from the active hand down into the pit rim.
// ---------------------------------------------------------------------------
function createTractorBeam(freeGroup) {
  const SEGS = 22;
  const VERTS = (SEGS + 1) * 2;
  const posArr = new Float32Array(VERTS * 3);
  const uvArr = new Float32Array(VERTS * 2);
  const idx = [];

  for (let i = 0; i <= SEGS; i++) {
    const u = i / SEGS;
    uvArr[i * 4] = u;
    uvArr[i * 4 + 1] = 0;
    uvArr[i * 4 + 2] = u;
    uvArr[i * 4 + 3] = 1;
    if (i < SEGS) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }

  const geo = new BufferGeometry();
  const posAttr = new BufferAttribute(posArr, 3).setUsage(DynamicDrawUsage);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('uv', new BufferAttribute(uvArr, 2));
  geo.setIndex(idx);

  const uniforms = {
    uTime: { value: 0 },
    uTaut: { value: 0 },
    uJump: { value: 0 },
    uColorA: { value: new Color(THEMES[0].vortexA) },
    uColorB: { value: new Color(THEMES[0].vortexB) },
  };

  const mat = new ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uTaut;
      uniform float uJump;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      varying vec2 vUv;

      void main() {
        float across = abs(vUv.y - 0.5) * 2.0;
        float core = exp(-across * across * 9.0);
        float aura = smoothstep(1.0, 0.15, across) * 0.45;

        // Flowing energy pulses travelling from hand (0) into the pit (1)
        float flow = 0.55 + 0.45 * sin(vUv.x * 22.0 - uTime * (9.5 + uTaut * 5.0));
        float endFade = smoothstep(0.0, 0.07, vUv.x) * smoothstep(1.0, 0.88, vUv.x);

        vec3 beamCol = mix(uColorA, uColorB, 0.35 + 0.45 * sin(vUv.x * 6.0 - uTime * 3.0));
        beamCol = mix(beamCol, vec3(1.0, 0.72, 0.18), uTaut);
        beamCol = mix(beamCol, vec3(1.0), core * 0.55 + uJump * 0.45);

        float alpha = (core * 0.88 + aura * flow) * endFade;
        gl_FragColor = vec4(beamCol * (1.1 + flow * 0.35), clamp(alpha, 0.0, 0.95));
      }
    `,
  });

  const mesh = new Mesh(geo, mat);
  mesh.visible = false;
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  freeGroup.add(mesh);

  const _eye = new Vector3();
  const _p = new Vector3();
  const _tan = new Vector3();
  const _side = new Vector3();
  const _viewDir = new Vector3();
  const _pts = Array.from({ length: SEGS + 1 }, () => new Vector3());

  return {
    mesh,
    update(time, handPos, pitX, floorY, pitZ, pitR, taut = 0, jumpFrom = null, jumpU = 1, eyePos = null) {
      if (!handPos) {
        mesh.visible = false;
        return;
      }
      mesh.visible = true;

      let hx = handPos.x;
      let hy = handPos.y;
      let hz = handPos.z;
      const jumping = Boolean(jumpFrom && jumpU < 1);
      let jumpFlash = 0;
      if (jumping) {
        const ju = Math.min(1, Math.max(0, jumpU));
        const ease = ju * ju * (3 - 2 * ju);
        hx = jumpFrom.x + (handPos.x - jumpFrom.x) * ease;
        hy = jumpFrom.y + (handPos.y - jumpFrom.y) * ease + Math.sin(ju * Math.PI) * 0.24;
        hz = jumpFrom.z + (handPos.z - jumpFrom.z) * ease;
        jumpFlash = Math.sin(ju * Math.PI);
      }

      const dx = pitX - hx;
      const dz = pitZ - hz;
      const d = Math.hypot(dx, dz) || 0.001;
      const rimPull = Math.min(d * 0.45, pitR * 0.86);
      const ex = pitX - (dx / d) * rimPull;
      const ez = pitZ - (dz / d) * rimPull;
      const ey = floorY + 0.012;

      if (eyePos) _eye.copy(eyePos);
      else _eye.set(0, floorY + 1.5, 1.0);

      for (let i = 0; i <= SEGS; i++) {
        const u = i / SEGS;
        const sag = Math.sin(u * Math.PI) * 0.075 * (1 - taut * 0.78);
        _pts[i].set(
          hx + (ex - hx) * u,
          hy + (ey - hy) * u - sag,
          hz + (ez - hz) * u,
        );
      }

      for (let i = 0; i <= SEGS; i++) {
        const u = i / SEGS;
        const prev = _pts[Math.max(0, i - 1)];
        const next = _pts[Math.min(SEGS, i + 1)];
        _tan.subVectors(next, prev);
        _p.copy(_pts[i]);
        _viewDir.subVectors(_eye, _p);
        _side.crossVectors(_tan, _viewDir);
        if (_side.lengthSq() < 1e-6) _side.set(1, 0, 0);
        else _side.normalize();

        // Taper smoothly from hand palm (1.4 cm) into pit rim (2.8 cm)
        const halfW = (0.013 + u * 0.015) * (1 + jumpFlash * 0.35);
        const vi = i * 6;
        posArr[vi] = _p.x - _side.x * halfW;
        posArr[vi + 1] = _p.y - _side.y * halfW;
        posArr[vi + 2] = _p.z - _side.z * halfW;
        posArr[vi + 3] = _p.x + _side.x * halfW;
        posArr[vi + 4] = _p.y + _side.y * halfW;
        posArr[vi + 5] = _p.z + _side.z * halfW;
      }

      posAttr.needsUpdate = true;
      uniforms.uTime.value = time;
      uniforms.uTaut.value = taut;
      uniforms.uJump.value = jumpFlash;
    },
    setColors(hexA, hexB) {
      uniforms.uColorA.value.setHex(hexA);
      uniforms.uColorB.value.setHex(hexB);
    },
    dispose() {
      mesh.removeFromParent();
      geo.dispose();
      mat.dispose();
    },
  };
}

// ---------------------------------------------------------------------------
// Combined Pit + Tractor Beam Controller exported to game.js
// ---------------------------------------------------------------------------
export function createMonsterAndVortex({ PW, PH, freeGroup }) {
  const occluders = createFurnitureOccluders(freeGroup);
  const pit = createFloorPit(freeGroup);
  const arrow = createFloorArrow(freeGroup);
  const cravingBeacon = createCravingBeacon(freeGroup);
  const beam = createTractorBeam(freeGroup);

  let goldBlend = 0;
  let magnetBlend = 0;
  let vortexPulse = 0;

  function applyTheme(theme) {
    pit.uniforms.uColorA.value.setHex(theme.vortexA);
    pit.uniforms.uColorB.value.setHex(theme.vortexB);
    beam.setColors(theme.vortexA, theme.vortexB);
  }

  function triggerGulpPulse(strength = 1.0) {
    vortexPulse = Math.min(1.4, Math.max(vortexPulse, strength));
  }

  function getMouthTarget(out) {
    return out.set(0, -PH * 0.04, -0.02);
  }

  function getNoseTarget(out) {
    return out.set(0, -PH * 0.04, 0.04);
  }

  function update(dt, time, state) {
    const {
      vortexX,
      vortexZ,
      vortexR,
      wallFloorY,
      phase,
      magnetActive = false,
      cravingPos = null,
      tetherHand = null,
      tetherJumpFrom = null,
      tetherJumpU = 1,
      eyeWallPos = null,
    } = state;

    const isGold = phase === 'feed_ready' || phase === 'feeding' || phase === 'burping' || phase === 'celebrating';
    const damp = 1 - Math.exp(-7.5 * dt);
    goldBlend += ((isGold ? 1 : 0) - goldBlend) * (1 - Math.exp(-6.5 * dt));
    magnetBlend += ((magnetActive ? 1 : 0) - magnetBlend) * damp;
    vortexPulse *= Math.exp(-6.0 * dt);

    pit.root.position.set(vortexX, wallFloorY, vortexZ);
    const pulseScale = vortexR * (1 + vortexPulse * 0.085);
    pit.root.scale.set(pulseScale, 1, pulseScale);
    pit.uniforms.uTime.value = time;
    pit.uniforms.uGold.value = goldBlend;
    pit.uniforms.uPulse.value = vortexPulse;
    pit.uniforms.uMagnet.value = magnetBlend;

    const dMat = pit.discMesh.material;
    if (!dMat.stencilWrite || dMat.stencilRef !== MUNCH_PIT_REF) {
      dMat.stencilWrite = true;
      dMat.stencilRef = MUNCH_PIT_REF;
      dMat.stencilWriteMask = 0xff;
      dMat.stencilFuncMask = 0xff;
      dMat.stencilFunc = AlwaysStencilFunc;
      dMat.stencilFail = KeepStencilOp;
      dMat.stencilZFail = KeepStencilOp;
      dMat.stencilZPass = ReplaceStencilOp;
    }
    const wMat = pit.wellMesh.material;
    if (!wMat.stencilWrite || wMat.stencilRef !== MUNCH_PIT_REF) {
      wMat.stencilWrite = true;
      wMat.stencilRef = MUNCH_PIT_REF;
      wMat.stencilFuncMask = 0xff;
      wMat.stencilFunc = EqualStencilFunc;
      wMat.stencilFail = KeepStencilOp;
      wMat.stencilZFail = KeepStencilOp;
      wMat.stencilZPass = KeepStencilOp;
    }

    const showArrow = phase === 'feed_ready';
    arrow.mesh.visible = showArrow;
    if (showArrow) {
      const distToWall = Math.max(0.28, vortexZ - 0.16);
      arrow.mesh.position.set(vortexX * 0.55, wallFloorY + 0.008, Math.max(0.32, vortexZ - Math.min(0.62, distToWall * 0.5)));
      arrow.mesh.rotation.y = Math.atan2(-vortexX, Math.max(0.35, vortexZ));
      arrow.uniforms.uTime.value = time;
      arrow.uniforms.uAlpha.value = 0.72 + Math.sin(time * 6.0) * 0.25;
    } else {
      arrow.uniforms.uAlpha.value = 0;
    }

    const showCraving = !!cravingPos && phase === 'collecting';
    cravingBeacon.mesh.visible = showCraving;
    if (showCraving) {
      cravingBeacon.mesh.position.set(cravingPos.x, cravingPos.y + 0.004, cravingPos.z);
      cravingBeacon.uniforms.uTime.value = time;
      cravingBeacon.uniforms.uAlpha.value = 0.72 + Math.sin(time * 5.2) * 0.20;
    } else {
      cravingBeacon.uniforms.uAlpha.value = 0;
    }

    beam.update(time, tetherHand, vortexX, wallFloorY, vortexZ, vortexR, tetherHand?.taut ?? 0, tetherJumpFrom, tetherJumpU, eyeWallPos);
  }

  function dispose() {
    occluders.dispose();
    pit.dispose();
    arrow.dispose();
    cravingBeacon.dispose();
    beam.dispose();
  }

  return {
    applyTheme,
    triggerGulpPulse,
    setFurnitureOccluders: occluders.setBoxes,
    triggerAwe() {},
    triggerSillToss() {},
    triggerNoseBoop() {},
    triggerChomp() {},
    setBurping() {},
    resetPuff() {},
    getMouthTarget,
    getNoseTarget,
    update,
    dispose,
    pitRoot: pit.root,
    pitDiscMesh: pit.discMesh,
    pitWellMesh: pit.wellMesh,
    pitRimMesh: pit.rimMesh,
    vortexMesh: pit.rimMesh,
    arrowMesh: arrow.mesh,
    cravingBeaconMesh: cravingBeacon.mesh,
  };
}

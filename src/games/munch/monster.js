// Recessed 3D Stencil Floor Pit (`free`, MUNCH_PIT_REF = 192 / 0xc0),
// Single-Hand Glowing Energy Tether (with visual hand-to-hand jump arc),
// Pulsing Golden Floor Arrow, and Diegetic Craving Beacon.
import {
  AlwaysStencilFunc,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  EqualStencilFunc,
  Group,
  InstancedMesh,
  KeepStencilOp,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Quaternion,
  ReplaceStencilOp,
  RingGeometry,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
} from '@iwsdk/core';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { THEMES } from './themes.js';

// Bitmask-safe stencil reference in upper 3 bits: (192 & 0x1f) === 0 (distinct from PlayWall 0x1f, WINDOW_REF 64, and MUNCH_PORTAL_REF 128).
export const MUNCH_PIT_REF = 192;

const _mat = new Matrix4();
const _pos = new Vector3();
const _quat = new Quaternion();
const _scl = new Vector3(1, 1, 1);

// ---------------------------------------------------------------------------
// 1. True Recessed 3D Stencil Floor Pit (`free`, MUNCH_PIT_REF = 192 / 0xc0, 3 draw calls)
//   - Disc mask writes 192 where no closer toy occludes it (`depthTest: true`, `renderOrder: 3`)
//   - Real 3D recessed cylinder cavern extends 0.78m below the floor strictly inside stencil 192 (`renderOrder: 4`)
//   - Glowing outer portal rim hugs the floor edge (`renderOrder: 5`)
// ---------------------------------------------------------------------------
function createFloorPit(freeGroup) {
  const pitRoot = new Group();
  freeGroup.add(pitRoot);

  const discGeo = new CircleGeometry(0.95, 28);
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

  const wellDepth = 0.78;
  const wallGeo = new CylinderGeometry(0.95, 0.70, wellDepth, 24, 1, true);
  wallGeo.translate(0, -wellDepth * 0.5, 0);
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

  const floorCap = new CircleGeometry(0.71, 24);
  floorCap.rotateX(-Math.PI / 2);
  floorCap.translate(0, -wellDepth, 0);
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
        float depthFrac = clamp(-vLocal.y / 0.78, 0.0, 1.0);
        float angle = atan(vLocal.z, vLocal.x);
        float r = length(vLocal.xz);

        vec3 baseA = mix(uColorA, vec3(1.0, 0.86, 0.18), uGold);
        vec3 baseB = mix(uColorB, vec3(1.0, 0.56, 0.10), uGold);
        baseA = mix(baseA, vec3(1.0, 0.72, 0.94), uMagnet * 0.45);

        vec3 col = mix(vec3(0.032, 0.028, 0.072), vec3(0.008, 0.006, 0.018), depthFrac);
        float ribWave = pow(0.5 + 0.5 * sin(depthFrac * 26.0 - uTime * (4.2 + uGold * 1.8 + uMagnet * 2.0)), 4.0);
        float spiral = 0.55 + 0.45 * sin(angle * 6.0 - uTime * (2.6 + uMagnet * 1.6) + depthFrac * 9.0);
        float wallGlow = (1.0 - depthFrac * 0.72) * smoothstep(0.02, 0.12, depthFrac) * (1.0 - smoothstep(0.92, 0.99, depthFrac));
        col += mix(baseA, baseB, spiral) * ribWave * spiral * wallGlow * (0.62 + uPulse * 0.35 + uGold * 0.25);

        float lipShade = smoothstep(0.14, 0.0, depthFrac) * 0.55;
        col += mix(baseA, baseB, 0.5 + 0.5 * sin(angle * 4.0 - uTime * 3.0)) * lipShade * (0.45 + uPulse * 0.30);

        if (depthFrac > 0.96) {
          float centerGlow = exp(-r * r * 5.0);
          col += mix(baseA, baseB, 0.5) * centerGlow * (0.14 + uGold * 0.18 + uPulse * 0.14);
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

  const rimGeo = new RingGeometry(0.84, 1.24, 32);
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
        if (r > 1.24 || r < 0.84) discard;
        float angle = atan(vLocal.y, vLocal.x);
        float spin = angle - uTime * (2.6 + uGold * 1.4 + uMagnet * 1.8) + r * 4.2;
        float swirl = 0.5 + 0.5 * sin(spin * 4.0);
        float wave = 0.5 + 0.5 * sin(angle * 7.0 + uTime * 3.8 - r * 5.0);

        vec3 baseA = mix(uColorA, vec3(1.0, 0.86, 0.18), uGold);
        vec3 baseB = mix(uColorB, vec3(1.0, 0.56, 0.10), uGold);
        baseA = mix(baseA, vec3(1.0, 0.72, 0.94), uMagnet * 0.45);

        vec3 rimCol = mix(baseA, baseB, swirl) + vec3(0.24, 0.20, 0.28) * wave * 0.42;
        float rimCenter = 0.96 + uPulse * 0.032;
        float rimBand = exp(-pow((r - rimCenter) / 0.095, 2.0));
        float outerGlow = smoothstep(1.24, 0.95, r) * smoothstep(0.84, 0.94, r) * 0.56;
        float alpha = clamp(rimBand * 0.96 + outerGlow * 0.65, 0.0, 1.0);
        gl_FragColor = vec4(rimCol * (1.22 + uPulse * 0.50 + uMagnet * 0.35), alpha);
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
// 4. Single-Hand Energy Tether with Visual Hand-to-Hand Jump Arc (1 draw call)
// ---------------------------------------------------------------------------
function createTether(freeGroup) {
  const NODES = 12;
  const geo = new SphereGeometry(0.011, 10, 8);
  const mat = new MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const mesh = new InstancedMesh(geo, mat, NODES);
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  mesh.visible = false;
  freeGroup.add(mesh);

  const cSlack = new Color(0x00f0ff);
  const cTaut = new Color(0xffb830);
  const cJump = new Color(0xffffff);
  const cNode = new Color();

  return {
    mesh,
    update(time, handPos, pitX, floorY, pitZ, pitR, taut = 0, jumpFrom = null, jumpU = 1) {
      if (!handPos) {
        mesh.visible = false;
        return;
      }
      mesh.visible = true;

      // Smooth parabolic leap of the tether origin from old hand -> new hand during handoff
      let hx = handPos.x;
      let hy = handPos.y;
      let hz = handPos.z;
      const jumping = Boolean(jumpFrom && jumpU < 1);
      if (jumping) {
        const ju = Math.min(1, Math.max(0, jumpU));
        const ease = ju * ju * (3 - 2 * ju);
        hx = jumpFrom.x + (handPos.x - jumpFrom.x) * ease;
        hy = jumpFrom.y + (handPos.y - jumpFrom.y) * ease + Math.sin(ju * Math.PI) * 0.22;
        hz = jumpFrom.z + (handPos.z - jumpFrom.z) * ease;
      }

      const dx = pitX - hx;
      const dz = pitZ - hz;
      const d = Math.hypot(dx, dz) || 0.001;
      const rimPull = Math.min(d * 0.45, pitR * 0.85);
      const ex = pitX - (dx / d) * rimPull;
      const ez = pitZ - (dz / d) * rimPull;
      const ey = floorY + 0.014;

      cNode.copy(cSlack).lerp(cTaut, taut);
      if (jumping) cNode.lerp(cJump, Math.sin(jumpU * Math.PI) * 0.72);

      for (let i = 0; i < NODES; i++) {
        const u = i / (NODES - 1);
        const px = hx + (ex - hx) * u;
        const pz = hz + (ez - hz) * u;
        const sag = Math.sin(u * Math.PI) * 0.07 * (1 - taut * 0.75);
        const jumpWave = jumping ? Math.sin(u * Math.PI * 2) * Math.sin(jumpU * Math.PI) * 0.05 : 0;
        const py = hy + (ey - hy) * u - sag + jumpWave;
        const pulse = 0.78 + 0.34 * Math.sin(u * 10 - time * 9.0);
        const s = (i === 0 ? 1.35 : (i === NODES - 1 ? 1.15 : 0.72)) * pulse * (jumping ? 1.25 : 1.0);
        _pos.set(px, py, pz);
        _quat.identity();
        _scl.setScalar(s);
        _mat.compose(_pos, _quat, _scl);
        mesh.setMatrixAt(i, _mat);
        mesh.setColorAt(i, cNode);
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    },
    setColor(hex) {
      cSlack.setHex(hex);
    },
    dispose() {
      mesh.removeFromParent();
      geo.dispose();
      mat.dispose();
    },
  };
}

// ---------------------------------------------------------------------------
// Combined Pit + Tether Controller exported to game.js
// ---------------------------------------------------------------------------
export function createMonsterAndVortex({ PW, PH, freeGroup }) {
  const pit = createFloorPit(freeGroup);
  const arrow = createFloorArrow(freeGroup);
  const cravingBeacon = createCravingBeacon(freeGroup);
  const tether = createTether(freeGroup);

  let goldBlend = 0;
  let magnetBlend = 0;
  let vortexPulse = 0;

  function applyTheme(theme) {
    pit.uniforms.uColorA.value.setHex(theme.vortexA);
    pit.uniforms.uColorB.value.setHex(theme.vortexB);
    tether.setColor(theme.vortexA);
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

    tether.update(time, tetherHand, vortexX, wallFloorY, vortexZ, vortexR, tetherHand?.taut ?? 0, tetherJumpFrom, tetherJumpU);
  }

  function dispose() {
    pit.dispose();
    arrow.dispose();
    cravingBeacon.dispose();
    tether.dispose();
  }

  return {
    applyTheme,
    triggerGulpPulse,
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

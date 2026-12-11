// Stage geometry, floating zero-text touch orbs, recessed stencil backing (0x80),
// analytical Mode 3 ripple ring, and invisible depth-only real-furniture occluders.
// Keeps total stage draw calls minimal (~11 draws + up to 6 furniture occluders; total < 20).

import {
  Group, Mesh, InstancedMesh, BufferGeometry, BufferAttribute,
  BoxGeometry, PlaneGeometry, SphereGeometry, TorusGeometry, LatheGeometry, RingGeometry,
  MeshStandardMaterial, MeshBasicMaterial, ShaderMaterial,
  Matrix4, Vector2, Vector3, Quaternion, Color,
  DoubleSide, AlwaysStencilFunc, EqualStencilFunc, ReplaceStencilOp, KeepStencilOp,
} from '@iwsdk/core';
import { PALETTES, MODE_ACCENTS } from './palettes.js';

const BEADS_STENCIL_REF = 0x80; // Self-owned stencil bit (never PlayWall's 0x04)
const FRAME_DEPTH = 0.18;       // +18 cm protruding perimeter frame
const FRAME_THICK = 0.020;

export const MODE_ORB_RADIUS = 0.055;
export const DROPLET_RADIUS = 0.045;

// Lightweight geometry merger for non-indexed/indexed BufferGeometries (positions + normals)
function mergeSimpleGeos(geos) {
  let totalVerts = 0;
  const expanded = geos.map(g => {
    const ng = g.index ? g.toNonIndexed() : g;
    totalVerts += ng.attributes.position.count;
    return ng;
  });

  const posArr = new Float32Array(totalVerts * 3);
  const normArr = new Float32Array(totalVerts * 3);
  let offset = 0;

  for (const ng of expanded) {
    const p = ng.attributes.position.array;
    const n = ng.attributes.normal.array;
    posArr.set(p, offset * 3);
    normArr.set(n, offset * 3);
    offset += ng.attributes.position.count;
    if (!geos.includes(ng)) ng.dispose();
  }
  for (const g of geos) g.dispose();

  const merged = new BufferGeometry();
  merged.setAttribute('position', new BufferAttribute(posArr, 3));
  merged.setAttribute('normal', new BufferAttribute(normArr, 3));
  return merged;
}

function buildWallFrameGeometry(PW, PH) {
  const hw = PW * 0.5;
  const hh = PH * 0.5;
  const t = FRAME_THICK;
  const d = FRAME_DEPTH;
  const parts = [];

  const top = new BoxGeometry(PW + t * 2, t, d);
  top.translate(0, hh + t * 0.5, d * 0.5);
  parts.push(top);

  const bot = new BoxGeometry(PW + t * 2, t, d);
  bot.translate(0, -hh - t * 0.5, d * 0.5);
  parts.push(bot);

  const left = new BoxGeometry(t, PH, d);
  left.translate(-hw - t * 0.5, 0, d * 0.5);
  parts.push(left);

  const right = new BoxGeometry(t, PH, d);
  right.translate(hw + t * 0.5, 0, d * 0.5);
  parts.push(right);

  return mergeSimpleGeos(parts);
}

// Distinct zero-text 3D geometric icons mounted inside each of the 4 bottom-left mode orbs
function buildModeIconGeometry(modeIdx) {
  const parts = [];
  if (modeIdx === 0) {
    // Mode 1 (Dip & Scoop): hemisphere scoop bowl + 3 nestled pearl beads
    const bowl = new SphereGeometry(0.028, 14, 10, 0, Math.PI * 2, Math.PI * 0.48, Math.PI * 0.52);
    bowl.translate(0, 0.002, 0);
    parts.push(bowl);
    const beadOffsets = [[-0.010, 0.004, 0.005], [0.011, 0.003, 0.004], [0.0, 0.012, -0.006]];
    for (const [bx, by, bz] of beadOffsets) {
      const b = new SphereGeometry(0.0085, 10, 8);
      b.translate(bx, by, bz);
      parts.push(b);
    }
  } else if (modeIdx === 1) {
    // Mode 2 (Magic Dip): minimalist splayed 5-finger constellation arc above palm disc
    const palm = new SphereGeometry(0.014, 12, 10);
    palm.scale(1.15, 0.95, 0.55);
    palm.translate(0, -0.011, 0);
    parts.push(palm);
    const tips = [
      [-0.025, 0.003, 0.002],
      [-0.014, 0.020, 0.0],
      [0.000, 0.025, 0.0],
      [0.014, 0.021, 0.0],
      [0.024, 0.010, 0.002],
    ];
    for (const [fx, fy, fz] of tips) {
      const dot = new SphereGeometry(0.0062, 10, 8);
      dot.translate(fx, fy, fz);
      parts.push(dot);
    }
  } else if (modeIdx === 2) {
    // Mode 3 (Floating Cloud): tilted Saturn orbital ring + glowing core + 2 satellites
    const ring = new TorusGeometry(0.027, 0.0042, 8, 22);
    ring.rotateX(Math.PI * 0.34);
    ring.rotateY(0.28);
    parts.push(ring);
    const core = new SphereGeometry(0.012, 12, 10);
    parts.push(core);
    const sat1 = new SphereGeometry(0.0055, 8, 6);
    sat1.translate(0.024, 0.011, 0.006);
    parts.push(sat1);
    const sat2 = new SphereGeometry(0.0048, 8, 6);
    sat2.translate(-0.022, -0.012, -0.006);
    parts.push(sat2);
  } else {
    // Mode 4 (Bead Waterfall): cascading triple vertical bead stream + curved deflector arc
    const drops = [
      [-0.010, 0.020, 0.0],
      [0.010, 0.016, 0.003],
      [-0.002, 0.002, -0.002],
      [-0.012, -0.012, 0.004],
      [0.012, -0.014, 0.002],
    ];
    for (const [dx, dy, dz] of drops) {
      const d = new SphereGeometry(0.0068, 10, 8);
      d.scale(0.88, 1.25, 0.88);
      d.translate(dx, dy, dz);
      parts.push(d);
    }
    const bar = new TorusGeometry(0.022, 0.0035, 8, 16, Math.PI * 0.72);
    bar.rotateZ(Math.PI * 1.14);
    bar.translate(0, -0.008, 0);
    parts.push(bar);
  }
  return mergeSimpleGeos(parts);
}

// Sculpted glossy droplet silhouette for the 4 right-sill color mood controls
function buildDropletGeometry(r) {
  const pts = [];
  const segs = 14;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs; // 0 bottom -> 1 pointed top
    const angle = t * Math.PI;
    const pinch = Math.pow(1 - t, 0.42);
    const x = Math.sin(angle) * r * (0.35 + 0.65 * pinch);
    const y = (t - 0.46) * r * 2.15;
    pts.push(new Vector2(Math.max(0.0005, x), y));
  }
  return new LatheGeometry(pts, 18);
}

const RIPPLE_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const RIPPLE_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform vec3 uColor;
  uniform float uProgress;
  uniform float uOpacity;
  varying vec2 vUv;

  void main() {
    float r = length(vUv);
    if (r > 1.0) discard;
    // Soft translucent ring band (never blinding white)
    float ringPos = 0.82;
    float band = exp(-pow((r - ringPos) * 7.5, 2.0));
    float innerHalo = exp(-pow((r - ringPos * 0.68) * 5.0, 2.0)) * 0.28;
    float alpha = (band + innerHalo) * uOpacity * (1.0 - uProgress);
    if (alpha < 0.01) discard;
    vec3 col = mix(uColor, uColor * 1.15 + vec3(0.08), band * 0.45);
    gl_FragColor = vec4(min(col, vec3(0.92)), clamp(alpha, 0.0, 0.55));
  }
`;

export function createStageProps({ PW, PH, parent }) {
  const root = new Group();
  parent.add(root);

  // ---- 1. Minimal Protruding +18 cm Perimeter Frame (1 Draw Call) ----
  const frameGeo = buildWallFrameGeometry(PW, PH);
  const frameMat = new MeshStandardMaterial({
    color: 0x263140,
    roughness: 0.42,
    metalness: 0.36,
    emissive: 0x101822,
    emissiveIntensity: 0.22,
  });
  const frameMesh = new Mesh(frameGeo, frameMat);
  frameMesh.renderOrder = 0;
  root.add(frameMesh);

  // ---- 2. Subtle Dark Recessed Matte Backing (Self-Owned Stencil 0x80, 2 Draw Calls) ----
  const maskGeo = new PlaneGeometry(PW, PH);
  const maskMat = new MeshBasicMaterial({
    colorWrite: false,
    depthWrite: false,
    stencilWrite: true,
    stencilRef: BEADS_STENCIL_REF,
    stencilFunc: AlwaysStencilFunc,
    stencilFail: KeepStencilOp,
    stencilZFail: KeepStencilOp,
    stencilZPass: ReplaceStencilOp,
  });
  const maskMesh = new Mesh(maskGeo, maskMat);
  maskMesh.position.z = 0.002;
  maskMesh.renderOrder = -5;
  root.add(maskMesh);

  const backGeo = new PlaneGeometry(PW * 1.06, PH * 1.06);
  const backMat = new MeshBasicMaterial({
    color: 0x10151e,
    transparent: true,
    opacity: 0.84,
    depthWrite: false,
    stencilWrite: true,
    stencilRef: BEADS_STENCIL_REF,
    stencilFunc: EqualStencilFunc,
    stencilFail: KeepStencilOp,
    stencilZFail: KeepStencilOp,
    stencilZPass: KeepStencilOp,
    toneMapped: false,
  });
  const backMesh = new Mesh(backGeo, backMat);
  backMesh.position.z = -0.028;
  backMesh.renderOrder = -4;
  root.add(backMesh);

  // ---- 3. 4 Floating Mode Orbs on Bottom-Left Sill (z = +0.18 m, r = 0.055 m) ----
  const modePositions = [];
  const modeSpacing = Math.min(0.132, Math.max(0.115, (PW * 0.62) / 3));
  const modeStartX = -PW * 0.5 + 0.075;
  const modeY = -PH * 0.5 + 0.068;
  const modeZ = 0.18;

  for (let i = 0; i < 4; i++) {
    modePositions.push(new Vector3(modeStartX + i * modeSpacing, modeY, modeZ));
  }

  // 1 InstancedMesh for all 4 translucent glossy orb shells (NO transmission > 0!)
  const orbShellGeo = new SphereGeometry(MODE_ORB_RADIUS, 18, 14);
  const orbShellMat = new MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.14,
    metalness: 0.12,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  const orbShells = new InstancedMesh(orbShellGeo, orbShellMat, 4);
  orbShells.renderOrder = 3;
  root.add(orbShells);

  // 4 distinct zero-text 3D geometric icon meshes inside the orbs
  const modeIcons = [];
  const modeIconMats = [];
  for (let i = 0; i < 4; i++) {
    const iconGeo = buildModeIconGeometry(i);
    const iconMat = new MeshStandardMaterial({
      color: MODE_ACCENTS[i],
      emissive: MODE_ACCENTS[i],
      emissiveIntensity: i === 0 ? 0.52 : 0.22,
      roughness: 0.24,
      metalness: 0.16,
    });
    const iconMesh = new Mesh(iconGeo, iconMat);
    iconMesh.position.copy(modePositions[i]);
    iconMesh.renderOrder = 2;
    root.add(iconMesh);
    modeIcons.push(iconMesh);
    modeIconMats.push(iconMat);
  }

  // ---- 4. 4 Floating Color Mood Droplets on Right Sill (z = +0.18 m, r = 0.045 m) ----
  // Positioned cleanly inside the right frame edge so they stay well clear of PlayWall's pull-ring
  const dropletPositions = [];
  const dropSpacing = Math.min(0.118, Math.max(0.098, (PH * 0.52) / 3));
  const dropX = PW * 0.5 - 0.062;
  const dropStartY = -dropSpacing * 1.5 - PH * 0.04;
  const dropZ = 0.18;

  for (let i = 0; i < 4; i++) {
    dropletPositions.push(new Vector3(dropX, dropStartY + (3 - i) * dropSpacing, dropZ));
  }

  const dropletGeo = buildDropletGeometry(DROPLET_RADIUS);
  const dropletMat = new MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.16,
    metalness: 0.10,
    emissive: 0x1a1e26,
    emissiveIntensity: 0.18,
  });
  const dropletMesh = new InstancedMesh(dropletGeo, dropletMat, 4);
  dropletMesh.renderOrder = 2;
  root.add(dropletMesh);

  // Subtle selection ring hugging the active color droplet (1 draw call)
  const dropRingGeo = new RingGeometry(DROPLET_RADIUS * 1.06, DROPLET_RADIUS * 1.24, 24);
  const dropRingMat = new MeshBasicMaterial({
    color: PALETTES[0].swatchHex,
    transparent: true,
    opacity: 0.72,
    side: DoubleSide,
    depthWrite: false,
    toneMapped: false,
  });
  const dropRing = new Mesh(dropRingGeo, dropRingMat);
  dropRing.position.copy(dropletPositions[0]);
  dropRing.renderOrder = 3;
  root.add(dropRing);

  // ---- 5. Analytical Mode 3 Ripple Ring (1 draw call, translucent, never blinding white) ----
  const rippleGeo = new PlaneGeometry(2, 2);
  const rippleMat = new ShaderMaterial({
    uniforms: {
      uColor: { value: new Color(PALETTES[0].rippleHex) },
      uProgress: { value: 1.0 },
      uOpacity: { value: 0.0 },
    },
    vertexShader: RIPPLE_VERTEX,
    fragmentShader: RIPPLE_FRAGMENT,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    toneMapped: false,
  });
  const rippleMesh = new Mesh(rippleGeo, rippleMat);
  rippleMesh.visible = false;
  rippleMesh.renderOrder = 4;
  root.add(rippleMesh);

  // ---- 6. Invisible Depth-Only Furniture Occluders (max 8, exact scanned XRMesh silhouettes!) ----
  const MAX_OCCLUDERS = 8;
  const occluderBoxGeo = new BoxGeometry(1, 1, 1);
  const occluderMat = new MeshBasicMaterial({
    colorWrite: false,
    depthWrite: true,
    side: DoubleSide,
  });
  const occluderMeshes = [];
  for (let i = 0; i < MAX_OCCLUDERS; i++) {
    const m = new Mesh(occluderBoxGeo, occluderMat);
    m.visible = false;
    m.renderOrder = -2; // Writes depth BEFORE beads (renderOrder 1) so scanned furniture cleanly occludes beads
    root.add(m);
    occluderMeshes.push(m);
  }

  // Pre-allocated animation state & scratch math objects
  const modePulse = new Float32Array(4);
  const dropPulse = new Float32Array(4);
  let activeMode = 0;
  let activePalette = 0;
  let targetBackOpacity = 0.84;
  let currentBackOpacity = 0.84;

  const _m = new Matrix4();
  const _p = new Vector3();
  const _q = new Quaternion();
  const _s = new Vector3();
  const _c = new Color();
  const _look = new Vector3();

  // Initialize droplet instance colors once
  for (let i = 0; i < 4; i++) {
    _c.setHex(PALETTES[i].swatchHex);
    dropletMesh.setColorAt(i, _c);
  }
  if (dropletMesh.instanceColor) dropletMesh.instanceColor.needsUpdate = true;

  function setActiveMode(idx) {
    activeMode = idx;
    modePulse[idx] = 1.0;
    // Fade recessed matte backing out smoothly in Floating Cloud mode (Mode 3), keep in Wall & Waterfall
    targetBackOpacity = idx === 2 ? 0.0 : 0.84;
  }

  function setActivePalette(idx) {
    activePalette = idx;
    dropPulse[idx] = 1.0;
    dropRingMat.color.setHex(PALETTES[idx].swatchHex);
    rippleMat.uniforms.uColor.value.setHex(PALETTES[idx].rippleHex);
  }

  function syncFurnitureOccluders(entries) {
    const n = Math.min(MAX_OCCLUDERS, entries.length);
    for (let i = 0; i < MAX_OCCLUDERS; i++) {
      const m = occluderMeshes[i];
      if (i < n) {
        const b = entries[i];
        if (b.geometry) {
          // Exact scanned XRMesh triangle silhouette (SDK owns geometry; never disposed here!)
          if (m.geometry !== b.geometry) m.geometry = b.geometry;
          m.position.copy(b.pos);
          m.quaternion.copy(b.quat);
          m.scale.copy(b.scale);
        } else {
          if (m.geometry !== occluderBoxGeo) m.geometry = occluderBoxGeo;
          const w = Math.max(0.05, b.maxX - b.minX);
          const h = Math.max(0.05, b.maxY - b.minY);
          const d = Math.max(0.05, b.maxZ - b.minZ);
          m.position.set((b.minX + b.maxX) * 0.5, (b.minY + b.maxY) * 0.5, (b.minZ + b.maxZ) * 0.5);
          m.quaternion.identity();
          m.scale.set(w, h, d);
        }
        m.visible = true;
      } else {
        m.visible = false;
        if (m.geometry !== occluderBoxGeo) m.geometry = occluderBoxGeo;
      }
    }
  }

  function update(dt, time, simRipples, headX, headY, headZ) {
    // 1. Smoothly fade recessed matte backing (0 in Cloud mode, 0.84 in Wall & Waterfall)
    currentBackOpacity += (targetBackOpacity - currentBackOpacity) * Math.min(1, dt * 4.5);
    backMat.opacity = currentBackOpacity;
    const showBack = currentBackOpacity > 0.01;
    backMesh.visible = showBack;
    maskMesh.visible = showBack;

    // 2. Animate 4 floating bottom-left mode orbs + icons
    for (let i = 0; i < 4; i++) {
      modePulse[i] = Math.max(0, modePulse[i] - dt * 3.0);
      const isAct = i === activeMode;
      const bob = Math.sin(time * 2.0 + i * 1.4) * 0.0045;
      const sc = (isAct ? 1.12 : 0.94) + modePulse[i] * 0.22;

      _p.copy(modePositions[i]);
      _p.y += bob;
      _q.identity();
      _s.setScalar(sc);
      _m.compose(_p, _q, _s);
      orbShells.setMatrixAt(i, _m);

      _c.setHex(MODE_ACCENTS[i]);
      if (!isAct) _c.multiplyScalar(0.55);
      orbShells.setColorAt(i, _c);

      const icon = modeIcons[i];
      icon.position.copy(_p);
      icon.scale.setScalar(sc);
      icon.rotation.y = time * (isAct ? 1.15 : 0.45) + i * 0.8;
      icon.rotation.x = Math.sin(time * 1.2 + i) * 0.14;
      modeIconMats[i].emissiveIntensity = (isAct ? 0.52 : 0.18) + modePulse[i] * 0.35;
    }
    orbShells.instanceMatrix.needsUpdate = true;
    if (orbShells.instanceColor) orbShells.instanceColor.needsUpdate = true;

    // 3. Animate 4 floating right-sill color mood droplets + active halo ring
    for (let i = 0; i < 4; i++) {
      dropPulse[i] = Math.max(0, dropPulse[i] - dt * 3.2);
      const isAct = i === activePalette;
      const bob = Math.sin(time * 2.2 + i * 1.2) * 0.004;
      const sc = (isAct ? 1.16 : 0.92) + dropPulse[i] * 0.24;

      _p.copy(dropletPositions[i]);
      _p.y += bob;
      _q.identity();
      _s.setScalar(sc);
      _m.compose(_p, _q, _s);
      dropletMesh.setMatrixAt(i, _m);

      if (isAct) {
        dropRing.position.copy(_p);
        dropRing.scale.setScalar(sc * (1.0 + Math.sin(time * 3.0) * 0.05));
      }
    }
    dropletMesh.instanceMatrix.needsUpdate = true;

    // 4. Update Mode 3 analytical ripple ring (faces player head cleanly)
    let newestRipple = null;
    if (simRipples) {
      for (let r = 0; r < simRipples.length; r++) {
        if (simRipples[r].active && (!newestRipple || simRipples[r].t < newestRipple.t)) {
          newestRipple = simRipples[r];
        }
      }
    }
    if (newestRipple) {
      rippleMesh.visible = true;
      rippleMesh.position.set(newestRipple.x, newestRipple.y, newestRipple.z);
      rippleMesh.scale.setScalar(newestRipple.r * 1.15);
      _look.set(headX, headY, headZ);
      rippleMesh.lookAt(_look);
      rippleMat.uniforms.uProgress.value = newestRipple.t / newestRipple.dur;
      rippleMat.uniforms.uOpacity.value = 0.52;
    } else {
      rippleMesh.visible = false;
    }
  }

  function dispose() {
    root.removeFromParent();
    frameGeo.dispose(); frameMat.dispose();
    maskGeo.dispose(); maskMat.dispose();
    backGeo.dispose(); backMat.dispose();
    orbShellGeo.dispose(); orbShellMat.dispose();
    for (let i = 0; i < modeIcons.length; i++) {
      modeIcons[i].geometry.dispose();
      modeIconMats[i].dispose();
    }
    dropletGeo.dispose(); dropletMat.dispose();
    dropRingGeo.dispose(); dropRingMat.dispose();
    rippleGeo.dispose(); rippleMat.dispose();
    for (let i = 0; i < occluderMeshes.length; i++) {
      occluderMeshes[i].geometry = occluderBoxGeo;
    }
    occluderBoxGeo.dispose(); occluderMat.dispose();
  }

  return {
    root,
    modePositions,
    dropletPositions,
    orbShells,
    dropletMesh,
    setActiveMode,
    setActivePalette,
    syncFurnitureOccluders,
    update,
    dispose,
  };
}

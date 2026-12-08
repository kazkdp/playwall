// Sand Carve: the props on and around the sand, and the single-draw-call instanced pools.
// - The sand plane: one plane at the frame's face with the GPU sand shader (sand-shader.js).
// - A faint smoky glass "channel floor" just behind the marbles, so they read as rolling in the sand.
// - Curved 3D glass exit chute (~25 cm into the room) with glowing side rails (2 draws).
// - Marble counter on the frame's bottom beam.
// - Instanced pools, packed so only live instances are drawn: marbles (16x12 spheres with a
//   swirl texture, Fresnel rim, matte dormant state, rolling spin, squash-and-stretch), their floor
//   shadows, falling strata-coloured sand clumps, dust puffs; plus the level 1 swipe hint.
// - Per-level props (rock bars merged into one mesh, wheels, gates, pads, paint bars, holes).
// Buried gems are no longer meshes: they glow through the sand in the shader until dug free.
// Zero allocations per frame.

import {
  Group, Mesh, PlaneGeometry, BoxGeometry, SphereGeometry, CylinderGeometry,
  RingGeometry, TubeGeometry, DodecahedronGeometry, TorusGeometry,
  BufferGeometry, Float32BufferAttribute, InstancedMesh, InstancedBufferAttribute,
  MeshStandardMaterial, MeshPhysicalMaterial, MeshBasicMaterial, CanvasTexture,
  SRGBColorSpace, DoubleSide, AdditiveBlending, CatmullRomCurve3,
  Object3D, Vector3, Color, Matrix4,
} from '@iwsdk/core';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvasTex, textures } from '../kit.js';
import { barTilt } from './levels.js';
import { MAX_MARBLES, evalChutePoint } from './physics.js';
import { EXIT_U_MIN, EXIT_U_MAX } from './sand-field.js';
import { createSandMaterial } from './sand-shader.js';

const MAX_CRUMBS = 280;
const MAX_DUST = 96;
const MAX_RIM_EMITTERS = 14;

// Build a smooth curved U-trough BufferGeometry along the 25 cm AR glass exit chute.
function buildChuteTroughGeometry(boardBottomY, halfW = 0.052, wallH = 0.032, steps = 18, z0 = 0.016) {
  const profile = [
    [-halfW, wallH],
    [-halfW * 0.94, wallH * 0.25],
    [-halfW * 0.62, 0.0],
    [0, -0.005],
    [halfW * 0.62, 0.0],
    [halfW * 0.94, wallH * 0.25],
    [halfW, wallH],
  ];
  const pCount = profile.length;
  const positions = [];
  const uvs = [];
  const indices = [];

  const pt = { x: 0, y: 0, z: 0 };
  const next = { x: 0, y: 0, z: 0 };

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    evalChutePoint(t, boardBottomY, pt, z0);
    evalChutePoint(Math.min(1, t + 0.02), boardBottomY, next, z0);
    let ty = next.y - pt.y, tz = next.z - pt.z;
    const tLen = Math.hypot(ty, tz) || 1;
    ty /= tLen; tz /= tLen;
    const ny = tz, nz = -ty;
    const flare = 1.15 - 0.22 * t;
    for (let j = 0; j < pCount; j++) {
      const px = profile[j][0] * flare;
      const ph = profile[j][1];
      positions.push(px, pt.y + ny * ph, pt.z + nz * ph);
      uvs.push(j / (pCount - 1), t);
    }
  }

  for (let i = 0; i < steps; i++) {
    for (let j = 0; j < pCount - 1; j++) {
      const a = i * pCount + j;
      const b = a + 1;
      const c = a + pCount;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildChuteRailCurves(boardBottomY, halfW = 0.052, wallH = 0.032, z0 = 0.016) {
  const leftPts = [], rightPts = [];
  const pt = { x: 0, y: 0, z: 0 };
  const next = { x: 0, y: 0, z: 0 };
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    evalChutePoint(t, boardBottomY, pt, z0);
    evalChutePoint(Math.min(1, t + 0.02), boardBottomY, next, z0);
    let ty = next.y - pt.y, tz = next.z - pt.z;
    const tLen = Math.hypot(ty, tz) || 1;
    ty /= tLen; tz /= tLen;
    const ny = tz, nz = -ty;
    const flare = 1.15 - 0.22 * t;
    leftPts.push(new Vector3(-halfW * flare, pt.y + ny * wallH, pt.z + nz * wallH));
    rightPts.push(new Vector3(halfW * flare, pt.y + ny * wallH, pt.z + nz * wallH));
  }
  return [new CatmullRomCurve3(leftPts), new CatmullRomCurve3(rightPts)];
}

// Soft radial dark contact shadow texture (zero shadow maps needed)
function makeShadowTexture() {
  return canvasTex(128, 128, g => {
    const gr = g.createRadialGradient(64, 64, 4, 64, 64, 62);
    gr.addColorStop(0.0, 'rgba(6, 10, 18, 0.72)');
    gr.addColorStop(0.45, 'rgba(6, 10, 18, 0.34)');
    gr.addColorStop(1.0, 'rgba(6, 10, 18, 0.0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
  });
}

// Soft translucent drifting sand-dust puff texture
function makeDustTexture() {
  return canvasTex(64, 64, g => {
    const gr = g.createRadialGradient(32, 32, 2, 32, 32, 30);
    gr.addColorStop(0.0, 'rgba(255, 255, 255, 0.65)');
    gr.addColorStop(0.45, 'rgba(255, 255, 255, 0.28)');
    gr.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
  });
}

// Procedural toy-marble swirl texture (multiplies cleanly with per-instance color!)
// Makes rolling spin unmistakable and keeps every marble visually distinct in dense clusters.
function makeMarbleSwirlTexture() {
  return canvasTex(256, 128, (g, w, h) => {
    // Rich slightly shaded base so white ribbons & highlights pop vividly
    g.fillStyle = '#dadfe8';
    g.fillRect(0, 0, w, h);

    // Subtle deeper band around one hemisphere for clear rolling read
    const hemi = g.createLinearGradient(0, 0, 0, h);
    hemi.addColorStop(0, 'rgba(255,255,255,0.18)');
    hemi.addColorStop(0.5, 'rgba(255,255,255,0.0)');
    hemi.addColorStop(1, 'rgba(20,28,45,0.22)');
    g.fillStyle = hemi;
    g.fillRect(0, 0, w, h);

    // Sweeping cat's-eye glass ribbon wave across the equator
    g.lineCap = 'round';
    for (let pass = 0; pass < 3; pass++) {
      g.strokeStyle = pass === 0 ? 'rgba(255,255,255,0.82)' : (pass === 1 ? 'rgba(255,255,255,0.48)' : 'rgba(25,35,55,0.22)');
      g.lineWidth = pass === 0 ? 15 : (pass === 1 ? 8 : 6);
      g.beginPath();
      for (let x = 0; x <= w; x += 6) {
        const u = x / w;
        const y = h * 0.5 + Math.sin(u * Math.PI * 2 + pass * 1.1) * (h * 0.24) + Math.cos(u * Math.PI * 4 - pass) * (h * 0.06);
        x === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
      }
      g.stroke();
    }

    // Crisp playful specular pin-dot accent & subtle glass bubble fleck
    g.fillStyle = 'rgba(255, 255, 255, 0.92)';
    g.beginPath(); g.ellipse(w * 0.28, h * 0.30, 12, 8, -0.3, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255, 255, 255, 0.52)';
    g.beginPath(); g.arc(w * 0.72, h * 0.66, 6, 0, Math.PI * 2); g.fill();
  });
}

// Swirling dark void pit texture
function makeVoidTexture() {
  return canvasTex(128, 128, g => {
    const gr = g.createRadialGradient(64, 64, 6, 64, 64, 62);
    gr.addColorStop(0, 'rgba(4, 2, 10, 1)');
    gr.addColorStop(0.55, 'rgba(20, 8, 42, 0.96)');
    gr.addColorStop(0.78, 'rgba(130, 56, 255, 0.75)');
    gr.addColorStop(1, 'rgba(130, 56, 255, 0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
    g.strokeStyle = 'rgba(205, 160, 255, 0.65)';
    g.lineWidth = 3;
    for (let arm = 0; arm < 3; arm++) {
      g.beginPath();
      const base = (arm / 3) * Math.PI * 2;
      for (let s = 0; s <= 24; s++) {
        const k = s / 24;
        const a = base + k * Math.PI * 1.9;
        const r = 10 + k * 44;
        const x = 64 + Math.cos(a) * r, y = 64 + Math.sin(a) * r;
        s ? g.lineTo(x, y) : g.moveTo(x, y);
      }
      g.stroke();
    }
  });
}

export function createSandProps({ wallGroup, arGroup, sandField, layout, sim, onTrickle = null }) {
  const { boardW, boardH, boardCenterY } = layout;
  const zf = layout.sandZ ?? 0.019;                 // the sand's face
  const boardBottomY = boardCenterY - boardH * 0.5;
  const toWallX = u => (u - 0.5) * boardW;
  const toWallY = v => boardCenterY + (0.5 - v) * boardH;

  // ---- 1. The sand (GPU shader) and the channel floor behind the marbles ----
  const enclosure = new Group();
  wallGroup.add(enclosure);
  const sand = createSandMaterial(sandField);
  const sandGeo = new PlaneGeometry(boardW, boardH);
  const sandPlane = new Mesh(sandGeo, sand.material);
  sandPlane.position.set(0, boardCenterY, zf);
  sandPlane.renderOrder = 2;
  enclosure.add(sandPlane);

  const floorGeo = new PlaneGeometry(boardW, boardH);
  const floorMat = new MeshBasicMaterial({ color: 0x2a2018, transparent: true, opacity: 0.28, depthWrite: false });
  const channelFloor = new Mesh(floorGeo, floorMat);
  channelFloor.position.set(0, boardCenterY, sim.wallZ - sim.marbleRadiusM * 1.15);
  channelFloor.renderOrder = 1;
  enclosure.add(channelFloor);

  // ---- 2. Level 1 swipe hint (fades away on the first carve): beads along a path + a leader ring ----
  const hintCurvePts = [
    [0.30, 0.21], [0.43, 0.30], [0.55, 0.41], [0.51, 0.54],
    [0.42, 0.65], [0.45, 0.77], [0.50, 0.89],
  ];
  const HINT_BEADS = 12;
  const hintGeo = new PlaneGeometry(1, 1);
  const hintMat = new MeshBasicMaterial({ map: textures().glow, color: 0xfff2c8, transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
  const hintBeads = new InstancedMesh(hintGeo, hintMat, HINT_BEADS);
  hintBeads.frustumCulled = false;
  hintBeads.renderOrder = 10;
  hintBeads.visible = false;
  enclosure.add(hintBeads);
  const beadPos = [];
  for (let i = 0; i < HINT_BEADS; i++) {
    const t = i / (HINT_BEADS - 1);
    const seg = t * (hintCurvePts.length - 1);
    const si = Math.min(hintCurvePts.length - 2, Math.floor(seg));
    const fr = seg - si;
    const u = hintCurvePts[si][0] + (hintCurvePts[si + 1][0] - hintCurvePts[si][0]) * fr;
    const v = hintCurvePts[si][1] + (hintCurvePts[si + 1][1] - hintCurvePts[si][1]) * fr;
    beadPos.push({ x: toWallX(u), y: toWallY(v), t });
  }
  const hintLeaderMat = new MeshBasicMaterial({ color: 0xffd54f, transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
  const hintLeader = new Mesh(new RingGeometry(0.017, 0.026, 28), hintLeaderMat);
  hintLeader.renderOrder = 11;
  hintLeader.visible = false;
  enclosure.add(hintLeader);
  let hintWanted = false;
  let hintAlpha = 0;

  // ---- 3. Curved 3D translucent glass exit chute (~25 cm forward into the room) ----
  const chuteGroup = new Group();
  arGroup.add(chuteGroup);
  const chuteHalfW = Math.max(0.048, Math.min(0.068, boardW * (EXIT_U_MAX - EXIT_U_MIN) * 0.38));
  const chuteGlassMat = new MeshPhysicalMaterial({
    color: 0xbef2ff, roughness: 0.10, metalness: 0.05, clearcoat: 1.0, clearcoatRoughness: 0.06,
    transparent: true, opacity: 0.34, depthWrite: false, side: DoubleSide,
  });
  const chuteGeo = buildChuteTroughGeometry(boardBottomY, chuteHalfW, 0.030, 18, sim.chuteZ0);
  const chuteMesh = new Mesh(chuteGeo, chuteGlassMat);
  chuteMesh.renderOrder = 7;
  chuteGroup.add(chuteMesh);
  const railMat = new MeshBasicMaterial({ color: 0x80ecff, transparent: true, opacity: 0.85, toneMapped: false });
  const [leftCurve, rightCurve] = buildChuteRailCurves(boardBottomY, chuteHalfW, 0.030, sim.chuteZ0);
  const railA = new TubeGeometry(leftCurve, 18, 0.0032, 8, false), railB = new TubeGeometry(rightCurve, 18, 0.0032, 8, false);
  const railGeo = mergeGeometries([railA, railB]);
  railA.dispose(); railB.dispose();
  chuteGroup.add(new Mesh(railGeo, railMat));

  // ---- 4. Marble counter on the bottom beam ----
  const hudRoot = new Group();
  hudRoot.position.set(sim.hud.x, sim.hud.y, sim.hud.z);
  arGroup.add(hudRoot);
  const hudCanvas = document.createElement('canvas');
  hudCanvas.width = 256;
  hudCanvas.height = 96;
  const hudCtx = hudCanvas.getContext('2d');
  const hudTex = new CanvasTexture(hudCanvas);
  hudTex.colorSpace = SRGBColorSpace;
  const hudH = Math.min(0.062, (layout.frame?.beamH ?? 0.062) * 1.05);
  const hudGeo = new PlaneGeometry(hudH * 2.66, hudH);
  const hudMat = new MeshBasicMaterial({ map: hudTex, transparent: true, depthWrite: false, toneMapped: false });
  const hudPlane = new Mesh(hudGeo, hudMat);
  hudPlane.position.set(0, 0, 0.004);
  hudPlane.renderOrder = 9;
  hudRoot.add(hudPlane);

  let lastHudKey = '';
  function updateHud(collected, quota, levelIdx, totalLevels, accentHex) {
    const key = `${collected}/${quota}:${levelIdx}:${accentHex}`;
    if (key === lastHudKey) return;
    lastHudKey = key;
    const g = hudCtx;
    g.clearRect(0, 0, 256, 96);
    g.fillStyle = 'rgba(14, 22, 34, 0.84)';
    g.beginPath();
    g.roundRect(14, 8, 228, 80, 24);
    g.fill();
    g.strokeStyle = `#${accentHex.toString(16).padStart(6, '0')}`;
    g.lineWidth = 4;
    g.stroke();
    g.fillStyle = collected >= quota ? '#69db7c' : '#ffffff';
    g.font = '800 38px system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(`${collected} / ${quota}`, 128, 39);
    if (levelIdx < totalLevels) {
      const dotGap = Math.min(16, 204 / Math.max(1, totalLevels - 1));
      const startX = 128 - ((totalLevels - 1) * dotGap) * 0.5;
      for (let i = 0; i < totalLevels; i++) {
        g.fillStyle = i < levelIdx ? '#69db7c' : (i === levelIdx ? '#ffd43b' : 'rgba(255,255,255,0.28)');
        g.beginPath();
        g.arc(startX + i * dotGap, 72, i === levelIdx ? 4.5 : 3.0, 0, Math.PI * 2);
        g.fill();
      }
    } else {
      g.fillStyle = '#ffd43b';
      g.font = '800 18px system-ui, sans-serif';
      g.fillText(`★ ${levelIdx + 1}`, 128, 72);
    }
    hudTex.needsUpdate = true;
  }

  // ---- 5. Per-level props (rock bars merged, wheels, gates, pads, paint bars, holes) ----
  const levelProps = new Group();
  wallGroup.add(levelProps);
  const voidTex = makeVoidTexture();
  const rockMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.55 });
  const hubMat = new MeshStandardMaterial({ color: 0xffffff, emissive: 0x00e5ff, emissiveIntensity: 0.6, roughness: 0.2 });
  const bladeMat = new MeshStandardMaterial({ color: 0x00e5ff, emissive: 0x00b8d4, emissiveIntensity: 0.55, roughness: 0.22, metalness: 0.25 });
  let pinwheelMeshes = [];
  let gateMeshes = [];
  let voidMeshes = [];
  let bumperMeshes = [];
  let paintMeshes = [];
  let levelGems = [];
  let gemHint = false;
  const gemStrength = [0, 0, 0, 0];

  function clearLevelProps() {
    while (levelProps.children.length) {
      const child = levelProps.children[0];
      levelProps.remove(child);
      child.traverse(o => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          for (const m of [].concat(o.material)) {
            if (m === rockMat || m === hubMat || m === bladeMat) continue;
            if (m.map && m.map !== voidTex) m.map.dispose();
            m.dispose();
          }
        }
      });
    }
    pinwheelMeshes = [];
    gateMeshes = [];
    voidMeshes = [];
    bumperMeshes = [];
    paintMeshes = [];
  }

  const paint = (geo, hex) => {
    const c = new Color(hex), n = geo.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    geo.setAttribute('color', new Float32BufferAttribute(a, 3));
    geo.deleteAttribute('uv');
    return geo;
  };

  function buildLevelProps(level, palette) {
    clearLevelProps();
    sand.setPalette(palette, sandField.phase);

    // Rock bars: every bar of the level in one merged mesh
    const parts = [];
    const m4 = new Matrix4(), q = new Object3D();
    for (const rock of level.rocks || []) {
      const x0 = toWallX(rock.u0), y0 = toWallY(rock.v0), x1 = toWallX(rock.u1), y1 = toWallY(rock.v1);
      const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy), rM = rock.r * boardW;
      q.position.set((x0 + x1) * 0.5, (y0 + y1) * 0.5, zf - 0.002);
      q.rotation.set(0, 0, Math.atan2(dy, dx));
      q.scale.set(1, 1, 0.55);
      q.updateMatrix();
      const bar = new CylinderGeometry(rM, rM, len, 14).rotateZ(Math.PI * 0.5);
      parts.push(paint(bar, 0x4b586e).applyMatrix4(q.matrix));
      for (const side of [-1, 1]) {
        const cap = new SphereGeometry(rM, 14, 10).translate(side * len * 0.5, 0, 0);
        parts.push(paint(cap, 0x8da0bc).applyMatrix4(q.matrix));
      }
    }
    if (parts.length) {
      const merged = mergeGeometries(parts.map(g => (g.index ? g.toNonIndexed() : g)));
      for (const g of parts) g.dispose();
      levelProps.add(new Mesh(merged, rockMat));
    }
    void m4;

    // Spinning glowing wheels
    for (const pw of level.pinwheels || []) {
      const pg = new Group();
      pg.position.set(toWallX(pw.u), toWallY(pw.v), sim.wallZ + 0.004);
      const rad = pw.radius * boardW;
      const bits = [new CylinderGeometry(0.014, 0.014, 0.020, 16).rotateX(Math.PI * 0.5)];
      for (let b = 0; b < pw.blades; b++) {
        const a = (b / pw.blades) * Math.PI * 2;
        bits.push(new BoxGeometry(rad, 0.014, 0.015).rotateZ(a).translate(Math.cos(a) * rad * 0.5, Math.sin(a) * rad * 0.5, 0));
      }
      const hubGeo = bits.shift();
      const blades = mergeGeometries(bits.map(g => g.toNonIndexed()));
      for (const g of bits) g.dispose();
      pg.add(new Mesh(hubGeo, hubMat), new Mesh(blades, bladeMat));
      levelProps.add(pg);
      pinwheelMeshes.push(pg);
    }

    // Glowing bonus gates (+5 / x2)
    for (const gate of level.gates || []) {
      const gg = new Group();
      gg.position.set(toWallX(gate.u), toWallY(gate.v), zf + 0.007);
      gg.rotation.z = Math.atan(-barTilt(gate) * boardH / boardW);
      const col = gate.color ?? 0x00e5ff;
      const gw = gate.width * boardW;
      const barMat = new MeshBasicMaterial({ color: col, transparent: true, opacity: 0.9, toneMapped: false });
      const frameGeo = mergeGeometries([
        new BoxGeometry(gw, 0.008, 0.008).toNonIndexed(),
        new CylinderGeometry(0.006, 0.006, 0.036, 10).translate(-gw * 0.5, 0, 0).toNonIndexed(),
        new CylinderGeometry(0.006, 0.006, 0.036, 10).translate(gw * 0.5, 0, 0).toNonIndexed(),
      ]);
      gg.add(new Mesh(frameGeo, barMat));
      const labelTex = canvasTex(128, 64, g => {
        g.fillStyle = 'rgba(10, 18, 30, 0.88)';
        g.beginPath(); g.roundRect(8, 6, 112, 52, 18); g.fill();
        g.strokeStyle = `#${col.toString(16).padStart(6, '0')}`;
        g.lineWidth = 4; g.stroke();
        g.fillStyle = '#ffffff';
        g.font = '900 32px system-ui, sans-serif';
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(gate.label, 64, 34);
      });
      const badge = new Mesh(new PlaneGeometry(0.095, 0.048), new MeshBasicMaterial({ map: labelTex, transparent: true, depthWrite: false, toneMapped: false }));
      badge.position.set(0, 0.022, 0.008);
      badge.renderOrder = 8;
      gg.add(badge);
      levelProps.add(gg);
      gateMeshes.push({ group: gg, barMat });
    }

    // Bouncy pads
    for (const bp of level.bumpers || []) {
      const br = bp.r * boardW;
      const bg = new Group();
      bg.position.set(toWallX(bp.u), toWallY(bp.v), zf + 0.003);
      const col = bp.color ?? 0xff7eb6;
      const padMat = new MeshStandardMaterial({ vertexColors: true, emissive: col, emissiveIntensity: 0.25, roughness: 0.35 });
      const padGeo = mergeGeometries([
        paint(new SphereGeometry(br, 20, 14).scale(1, 1, 0.45), col).toNonIndexed(),
        paint(new TorusGeometry(br * 0.98, br * 0.16, 10, 28), 0xffffff).toNonIndexed(),
        paint(new SphereGeometry(br * 0.32, 14, 10).scale(1, 1, 0.5).translate(0, 0, br * 0.38), 0xffffff).toNonIndexed(),
      ]);
      bg.add(new Mesh(padGeo, padMat));
      levelProps.add(bg);
      bumperMeshes.push({ group: bg, padMat });
    }

    // Paint bars
    for (const pt of level.paints || []) {
      const pg = new Group();
      pg.position.set(toWallX(pt.u), toWallY(pt.v), zf + 0.006);
      pg.rotation.z = Math.atan(-barTilt(pt) * boardH / boardW);
      const pw = pt.width * boardW;
      const stripeMat = new MeshBasicMaterial({ color: pt.color, transparent: true, opacity: 0.75, toneMapped: false });
      const bits = [new BoxGeometry(pw, 0.012, 0.006).toNonIndexed()];
      for (let d = 0; d < 4; d++) {
        bits.push(new SphereGeometry(0.006, 10, 8).scale(1, 1.5, 0.6).translate((d / 3 - 0.5) * pw * 0.8, -0.011 - (d % 2) * 0.005, 0).toNonIndexed());
      }
      pg.add(new Mesh(mergeGeometries(bits), stripeMat));
      levelProps.add(pg);
      paintMeshes.push({ group: pg, stripeMat });
    }

    // Swirling holes
    for (const vd of level.voids || []) {
      const vr = vd.r * boardW;
      const vm = new Mesh(new PlaneGeometry(vr * 2.25, vr * 2.25), new MeshBasicMaterial({ map: voidTex, transparent: true, depthWrite: false, toneMapped: false }));
      vm.position.set(toWallX(vd.u), toWallY(vd.v), zf + 0.002);
      vm.renderOrder = 4;
      levelProps.add(vm);
      voidMeshes.push(vm);
    }

    // Buried gems glow through the sand (shader), until dug free
    levelGems = (level.gems || []).map(g => ({ u: g.u, v: g.v, color: g.color ?? 0x7cf7ff, found: false }));
    sand.setGems(levelGems);
    for (let i = 0; i < gemStrength.length; i++) gemStrength[i] = levelGems[i] ? 1 : 0;
  }

  // ---- 6. Finger cursor rings ----
  const cursors = [];
  const cursorOuterGeo = new RingGeometry(0.026, 0.033, 28), cursorInnerGeo = new RingGeometry(0.004, 0.015, 20);
  for (let i = 0; i < 3; i++) {
    const cg = new Group();
    cg.visible = false;
    const outerMat = new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
    const innerMat = new MeshBasicMaterial({ color: 0xffe082, transparent: true, opacity: 0.45, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
    cg.add(new Mesh(cursorOuterGeo, outerMat), new Mesh(cursorInnerGeo, innerMat));
    cg.renderOrder = 10;
    wallGroup.add(cg);
    cursors.push({ group: cg, outerMat, innerMat });
  }

  // ---- 7. Instanced pools (packed: only live instances are drawn) ----
  // 7a. Toy-glass marbles (swirl map + Fresnel rim sheen + matte dormant state)
  const marbleGeo = new SphereGeometry(1, 16, 12);
  const dormantAttrData = new Float32Array(MAX_MARBLES);
  const dormantAttr = new InstancedBufferAttribute(dormantAttrData, 1);
  marbleGeo.setAttribute('aInstDormant', dormantAttr);
  const marbleSwirlTex = makeMarbleSwirlTexture();
  const marbleMat = new MeshPhysicalMaterial({
    color: 0xffffff, map: marbleSwirlTex, roughness: 0.12, metalness: 0.05,
    clearcoat: 1.0, clearcoatRoughness: 0.06, envMapIntensity: 1.25,
  });
  marbleMat.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aInstDormant;\nvarying float vInstDormant;\nvarying vec3 vLocalNorm;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvInstDormant = aInstDormant;\nvLocalNorm = normal;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vInstDormant;\nvarying vec3 vLocalNorm;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.82, vInstDormant);')
      .replace('#include <dithering_fragment>', `vec3 viewDirF = normalize(vViewPosition);
         float fres = pow(1.0 - clamp(abs(dot(normalize(vNormal), viewDirF)), 0.0, 1.0), 2.8);
         float rimBoost = mix(0.28, 0.04, vInstDormant);
         float clusterAO = mix(0.84, 1.04, smoothstep(-0.7, 0.6, vLocalNorm.y));
         gl_FragColor.rgb = gl_FragColor.rgb * clusterAO + vec3(1.0, 0.99, 0.96) * fres * rimBoost;
         #include <dithering_fragment>`);
  };
  const marbleMesh = new InstancedMesh(marbleGeo, marbleMat, MAX_MARBLES);
  marbleMesh.frustumCulled = false;
  marbleMesh.renderOrder = 5;
  marbleMesh.count = 0;
  arGroup.add(marbleMesh);

  // 7b. Strata-coloured falling sand clumps
  const crumbGeo = new DodecahedronGeometry(0.0052, 0);
  const crumbMat = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.94, metalness: 0.0 });
  const crumbMesh = new InstancedMesh(crumbGeo, crumbMat, MAX_CRUMBS);
  crumbMesh.frustumCulled = false;
  crumbMesh.renderOrder = 4;
  crumbMesh.count = 0;
  arGroup.add(crumbMesh);
  const crumbs = Array.from({ length: MAX_CRUMBS }, () => ({
    active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, age: 0, life: 0.7, scale: 1, color: new Color(),
  }));
  let crumbHead = 0;

  // 7c. Soft sand dust puffs
  const dustGeo = new PlaneGeometry(1, 1);
  const dustOpacities = new Float32Array(MAX_DUST);
  const dustOpacityAttr = new InstancedBufferAttribute(dustOpacities, 1);
  dustGeo.setAttribute('aInstOpacity', dustOpacityAttr);
  const dustTex = makeDustTexture();
  const dustMat = new MeshBasicMaterial({ map: dustTex, color: 0xffffff, transparent: true, depthWrite: false });
  dustMat.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aInstOpacity;\nvarying float vInstOpacity;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvInstOpacity = aInstOpacity;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vInstOpacity;')
      .replace('#include <opacity_fragment>', '#include <opacity_fragment>\ndiffuseColor.a *= vInstOpacity;');
  };
  const dustMesh = new InstancedMesh(dustGeo, dustMat, MAX_DUST);
  dustMesh.frustumCulled = false;
  dustMesh.renderOrder = 6;
  dustMesh.count = 0;
  arGroup.add(dustMesh);
  const dustPool = Array.from({ length: MAX_DUST }, () => ({
    active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 0, life: 0.55, size: 0.04, color: new Color(),
  }));
  let dustHead = 0;

  // 7d. Delayed rim-crumble emitters (sand keeps trickling off freshly dug upper edges)
  const rimEmitters = Array.from({ length: MAX_RIM_EMITTERS }, () => ({
    active: false, x: 0, y: 0, color: 0xd58a4c, age: 0, life: 0.38, tickCd: 0,
  }));
  let rimHead = 0;

  // 7e. Soft floor/furniture shadows under marbles in the room
  const shadowGeo = new PlaneGeometry(1, 1);
  shadowGeo.rotateX(-Math.PI * 0.5);
  const shadowOpacities = new Float32Array(MAX_MARBLES);
  const shadowOpacityAttr = new InstancedBufferAttribute(shadowOpacities, 1);
  shadowGeo.setAttribute('aInstOpacity', shadowOpacityAttr);
  const shadowTex = makeShadowTexture();
  const shadowMat = new MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, toneMapped: false });
  shadowMat.onBeforeCompile = dustMat.onBeforeCompile;
  const shadowMesh = new InstancedMesh(shadowGeo, shadowMat, MAX_MARBLES);
  shadowMesh.frustumCulled = false;
  shadowMesh.renderOrder = 3;
  shadowMesh.count = 0;
  arGroup.add(shadowMesh);

  // Pre-allocated helpers (zero allocations per frame)
  const dummy = new Object3D();
  const tmpColor = new Color();
  const dustTint = new Color(0xfff4e0);

  function spawnCrumbs(x, y, count, colorHex, dustColorHex = null, withDust = true) {
    for (let k = 0; k < count; k++) {
      const c = crumbs[crumbHead];
      crumbHead = (crumbHead + 1) % MAX_CRUMBS;
      c.active = true;
      c.x = x + (Math.random() - 0.5) * 0.044;
      c.y = y + (Math.random() - 0.5) * 0.040;
      c.z = zf + 0.005 + Math.random() * 0.012;
      c.vx = (Math.random() - 0.5) * 0.42;
      c.vy = 0.08 + Math.random() * 0.28;
      c.vz = 0.20 + Math.random() * 0.36;      // pop out towards the player, then tumble down
      c.rx = Math.random() * 6;
      c.ry = Math.random() * 6;
      c.age = 0;
      c.life = 0.48 + Math.random() * 0.46;
      c.scale = Math.random() < 0.30 ? (1.15 + Math.random() * 0.75) : (0.50 + Math.random() * 0.65);
      c.color.setHex(colorHex).multiplyScalar(0.88 + Math.random() * 0.24);
    }
    if (withDust) {
      const puffCount = count >= 5 ? 2 : 1;
      for (let p = 0; p < puffCount; p++) {
        const d = dustPool[dustHead];
        dustHead = (dustHead + 1) % MAX_DUST;
        d.active = true;
        d.x = x + (Math.random() - 0.5) * 0.036;
        d.y = y + (Math.random() - 0.5) * 0.032;
        d.z = zf + 0.015 + Math.random() * 0.014;
        d.vx = (Math.random() - 0.5) * 0.14;
        d.vy = -0.04 + Math.random() * 0.06;
        d.vz = 0.08 + Math.random() * 0.12;
        d.age = 0;
        d.life = 0.42 + Math.random() * 0.32;
        d.size = 0.042 + Math.random() * 0.034;
        d.color.setHex(dustColorHex ?? colorHex).lerp(dustTint, 0.25);
      }
    }
  }

  function addRimCrumble(x, y, colorHex) {
    const r = rimEmitters[rimHead];
    rimHead = (rimHead + 1) % MAX_RIM_EMITTERS;
    r.active = true;
    r.x = x;
    r.y = y + 0.018;
    r.color = colorHex;
    r.age = 0;
    r.life = 0.26 + Math.random() * 0.20;
    r.tickCd = 0.05 + Math.random() * 0.06;
  }

  function update(dt, time) {
    const rM = sim.marbleRadiusM;
    sand.update(time);

    // buried gems: ease their glow out once dug free; stronger while the level waits for them
    for (let i = 0; i < levelGems.length && i < gemStrength.length; i++) {
      const target = levelGems[i].found ? 0 : (gemHint ? 1.6 : 1);
      gemStrength[i] += (target - gemStrength[i]) * Math.min(1, dt * 4);
      sand.setGemStrength(i, gemStrength[i], gemHint ? 0.06 : 0.045);
    }

    // 1. marbles and their shadows, packed
    let mk = 0, sk = 0;
    for (let i = 0; i < MAX_MARBLES; i++) {
      const m = sim.marbles[i];
      if (!m.active) continue;
      const sq = m.squash > 0.001 ? Math.sin(m.squash * Math.PI) * 0.14 : 0;
      const baseR = rM * m.scale;
      dummy.position.set(m.x, m.y, m.z);
      dummy.rotation.set(m.rotX, m.rotY, m.rotZ);
      dummy.scale.set(baseR * (1 + sq), baseR * (1 - sq * 1.05), baseR * (1 + sq));
      dummy.updateMatrix();
      marbleMesh.setMatrixAt(mk, dummy.matrix);
      marbleMesh.setColorAt(mk, tmpColor.setHex(m.color));
      dormantAttrData[mk] = m.mode === 'dormant' ? 1.0 : 0.0;
      mk++;
      if (m.mode === 'floor' || m.mode === 'air' || m.mode === 'shimmer') {
        const h = Math.max(0, m.y - rM - m.shadowY);
        const fade = Math.max(0, 1 - h / 1.35) * (m.mode === 'shimmer' ? Math.max(0, 1 - m.shimmerT) : 1);
        if (fade > 0.02) {
          const sr = rM * (2.5 + h * 2.1);
          dummy.position.set(m.x, m.shadowY + 0.002, m.z);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(sr, 1, sr);
          dummy.updateMatrix();
          shadowMesh.setMatrixAt(sk, dummy.matrix);
          shadowOpacities[sk] = fade * 0.85;
          sk++;
        }
      }
    }
    marbleMesh.count = mk;
    shadowMesh.count = sk;
    if (mk) {
      marbleMesh.instanceMatrix.needsUpdate = true;
      if (marbleMesh.instanceColor) marbleMesh.instanceColor.needsUpdate = true;
      dormantAttr.needsUpdate = true;
    }
    if (sk) {
      shadowMesh.instanceMatrix.needsUpdate = true;
      shadowOpacityAttr.needsUpdate = true;
    }

    // 2. rim-crumble emitters
    for (let i = 0; i < MAX_RIM_EMITTERS; i++) {
      const re = rimEmitters[i];
      if (!re.active) continue;
      re.age += dt;
      if (re.age >= re.life) { re.active = false; continue; }
      re.tickCd -= dt;
      if (re.tickCd <= 0) {
        re.tickCd = 0.065 + Math.random() * 0.07;
        spawnCrumbs(re.x + (Math.random() - 0.5) * 0.024, re.y, 2, re.color, null, false);
        onTrickle?.();
      }
    }

    // 3. falling sand clumps, packed
    let ck = 0;
    for (let i = 0; i < MAX_CRUMBS; i++) {
      const c = crumbs[i];
      if (!c.active) continue;
      c.age += dt;
      if (c.age >= c.life) { c.active = false; continue; }
      c.vy -= 4.1 * dt;
      c.vx *= Math.exp(-1.4 * dt);
      c.vz *= Math.exp(-1.3 * dt);
      c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt;
      c.rx += dt * 7.5; c.ry += dt * 5.5;
      const k = 1 - c.age / c.life;
      dummy.position.set(c.x, c.y, c.z);
      dummy.rotation.set(c.rx, c.ry, 0);
      dummy.scale.setScalar(c.scale * (0.35 + 0.65 * k));
      dummy.updateMatrix();
      crumbMesh.setMatrixAt(ck, dummy.matrix);
      crumbMesh.setColorAt(ck, c.color);
      ck++;
    }
    crumbMesh.count = ck;
    if (ck) {
      crumbMesh.instanceMatrix.needsUpdate = true;
      if (crumbMesh.instanceColor) crumbMesh.instanceColor.needsUpdate = true;
    }

    // 4. dust puffs, packed
    let dk = 0;
    for (let i = 0; i < MAX_DUST; i++) {
      const d = dustPool[i];
      if (!d.active) continue;
      d.age += dt;
      if (d.age >= d.life) { d.active = false; continue; }
      d.vy -= 0.42 * dt;
      d.vx *= Math.exp(-2.8 * dt);
      d.vz *= Math.exp(-2.5 * dt);
      d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
      const p = d.age / d.life;
      const sc = d.size * (0.65 + p * 1.15);
      dummy.position.set(d.x, d.y, d.z);
      dummy.rotation.set(0, 0, p * 0.6);
      dummy.scale.set(sc, sc, 1);
      dummy.updateMatrix();
      dustMesh.setMatrixAt(dk, dummy.matrix);
      dustMesh.setColorAt(dk, d.color);
      dustOpacities[dk] = Math.sin(p * Math.PI) * 0.42;
      dk++;
    }
    dustMesh.count = dk;
    if (dk) {
      dustMesh.instanceMatrix.needsUpdate = true;
      if (dustMesh.instanceColor) dustMesh.instanceColor.needsUpdate = true;
      dustOpacityAttr.needsUpdate = true;
    }

    // 5. level elements
    for (let i = 0; i < sim.pinwheels.length; i++) {
      if (pinwheelMeshes[i]) pinwheelMeshes[i].rotation.z = -sim.pinwheels[i].angle;
    }
    for (let i = 0; i < sim.gates.length; i++) {
      const gm = gateMeshes[i], gd = sim.gates[i];
      if (!gm) continue;
      const sc = 1 + gd.flash * 0.28;
      gm.group.scale.set(sc, sc, 1);
      gm.barMat.opacity = gd.used ? 0.32 : (0.85 + 0.15 * Math.sin(time * 5 + i));
    }
    for (let i = 0; i < voidMeshes.length; i++) {
      voidMeshes[i].rotation.z = -time * 2.2;
      const pulse = 1 + 0.05 * Math.sin(time * 4 + i);
      voidMeshes[i].scale.set(pulse, pulse, 1);
    }
    for (let i = 0; i < bumperMeshes.length; i++) {
      const bm = bumperMeshes[i], bd = sim.bumpers[i];
      if (!bm || !bd) continue;
      const k = bd.hit;
      bm.group.scale.set(1 + k * 0.22, 1 + k * 0.22, 1 - k * 0.35);
      bm.padMat.emissiveIntensity = 0.25 + k * 0.6;
    }
    for (let i = 0; i < paintMeshes.length; i++) {
      const pm = paintMeshes[i], pd = sim.paints[i];
      if (!pm || !pd) continue;
      pm.stripeMat.opacity = 0.7 + 0.25 * pd.flash + 0.05 * Math.sin(time * 3 + i);
      pm.group.scale.y = 1 + pd.flash * 0.6;
    }

    // 6. level 1 swipe hint
    const targetHint = hintWanted ? 1 : 0;
    if (hintAlpha !== targetHint) {
      hintAlpha += (targetHint - hintAlpha) * Math.min(1, dt * (hintWanted ? 4.5 : 5.0));
      if (Math.abs(hintAlpha - targetHint) < 0.01) hintAlpha = targetHint;
    }
    const showHint = hintAlpha > 0.01;
    hintBeads.visible = showHint;
    hintLeader.visible = showHint;
    if (showHint) {
      const phase = (time * 0.48) % 1.25;
      const headT = Math.min(1, phase);
      const cycleFade = phase > 1.0 ? Math.max(0, 1 - (phase - 1.0) * 4) : Math.min(1, phase * 5);
      for (let i = 0; i < HINT_BEADS; i++) {
        const b = beadPos[i];
        const glow = Math.max(0, 1 - Math.abs(b.t - headT) * 3.8);
        dummy.position.set(b.x, b.y, zf + 0.009);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(0.03 * (0.72 + glow * 0.55));
        dummy.updateMatrix();
        hintBeads.setMatrixAt(i, dummy.matrix);
        hintBeads.setColorAt(i, tmpColor.setRGB(1, 1, 1).multiplyScalar(hintAlpha * (0.28 + glow * 0.62) * (0.55 + 0.45 * cycleFade)));
      }
      hintBeads.instanceMatrix.needsUpdate = true;
      if (hintBeads.instanceColor) hintBeads.instanceColor.needsUpdate = true;
      const seg = headT * (hintCurvePts.length - 1);
      const si = Math.min(hintCurvePts.length - 2, Math.floor(seg));
      const fr = seg - si;
      const lu = hintCurvePts[si][0] + (hintCurvePts[si + 1][0] - hintCurvePts[si][0]) * fr;
      const lv = hintCurvePts[si][1] + (hintCurvePts[si + 1][1] - hintCurvePts[si][1]) * fr;
      hintLeader.position.set(toWallX(lu), toWallY(lv), zf + 0.012);
      hintLeader.scale.setScalar(0.92 + 0.14 * Math.sin(time * 7));
      hintLeaderMat.opacity = hintAlpha * cycleFade * 0.92;
    }
  }

  function setCursor(idx, { visible, x, y, active, proximity, digging = false }) {
    const c = cursors[idx];
    if (!c) return;
    c.group.visible = !!visible;
    if (!visible) return;
    c.group.position.set(x, y, zf + 0.009);
    const digPulse = digging ? (0.06 * Math.sin(performance.now() * 0.045)) : 0;
    const sc = active ? (0.76 + digPulse) : (1.35 - 0.50 * proximity);
    c.group.scale.setScalar(sc);
    c.outerMat.color.setHex(digging ? 0xffd54f : (active ? 0xffe082 : 0xb3ecff));
    c.outerMat.opacity = active ? 0.95 : (0.25 + 0.45 * proximity);
    c.innerMat.opacity = digging ? 0.88 : (active ? 0.65 : 0.12 * proximity);
  }

  // A gem was dug free: its glow leaves the sand; gem-slots.js takes over (it tumbles to the shelf).
  const popPos = new Vector3();
  function popGem(index) {
    const g = levelGems[index];
    if (!g || g.found) return null;
    g.found = true;
    popPos.set(toWallX(g.u), toWallY(g.v), zf - 0.01);
    return { position: popPos, color: g.color };
  }

  function setHintVisible(show) {
    hintWanted = !!show;
    if (hintWanted && hintAlpha < 0.6) hintAlpha = 0.85;
  }

  return {
    enclosure,
    sandPlane,
    sand,
    chuteGroup,
    hudRoot,
    marbleMesh,
    crumbMesh,
    dustMesh,
    shadowMesh,
    buildLevelProps,
    updateHud,
    spawnCrumbs,
    addRimCrumble,
    setCursor,
    setHintVisible,
    popGem,
    setGemHint(on) { gemHint = !!on; },
    syncHudPos() { hudRoot.position.set(sim.hud.x, sim.hud.y, sim.hud.z); },
    update,
    dispose() {
      clearLevelProps();
      for (const o of [enclosure, chuteGroup, hudRoot, levelProps, marbleMesh, crumbMesh, dustMesh, shadowMesh]) o.removeFromParent();
      for (const c of cursors) { c.group.removeFromParent(); c.outerMat.dispose(); c.innerMat.dispose(); }
      sand.dispose(); sandGeo.dispose(); floorGeo.dispose(); floorMat.dispose();
      hintGeo.dispose(); hintMat.dispose(); hintBeads.dispose(); hintLeader.geometry.dispose(); hintLeaderMat.dispose();
      chuteGeo.dispose(); chuteGlassMat.dispose(); railGeo.dispose(); railMat.dispose();
      hudGeo.dispose(); hudMat.dispose(); hudTex.dispose();
      rockMat.dispose(); hubMat.dispose(); bladeMat.dispose(); voidTex.dispose();
      cursorOuterGeo.dispose(); cursorInnerGeo.dispose();
      marbleGeo.dispose(); marbleMat.dispose(); marbleSwirlTex.dispose(); marbleMesh.dispose();
      crumbGeo.dispose(); crumbMat.dispose(); crumbMesh.dispose();
      dustGeo.dispose(); dustMat.dispose(); dustTex.dispose(); dustMesh.dispose();
      shadowGeo.dispose(); shadowMat.dispose(); shadowTex.dispose(); shadowMesh.dispose();
    },
  };
}

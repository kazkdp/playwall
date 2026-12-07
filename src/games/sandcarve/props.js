// Sand Carve: composite procedural 3D props & single-draw-call InstancedMesh pools.
// - Seamless wall-integrated PBR kinetic sand (normal + roughness micro-grain maps + feathered
//   organic dissolve skirt) over textured dark-slate cavern backing (zero boxy inner frame).
// - Curved 3D translucent glass exit chute (~25 cm into the room) with glowing side rails.
// - Marble counter pill + Prev/Next level buttons beside the chute (marbles spill onto the floor).
// - Rich pseudo-haptic digging feedback: 280 strata-colored 3D falling sand clumps, 96 drifting
//   sand dust puffs, and delayed rim-crumble emitters that trickle after the finger passes.
// - Expressive 24x18 single-draw InstancedMesh marbles with procedural swirl-band texture,
//   view-angle Fresnel rim contrast, matte-vs-glossy dormant state, true 3D rolling spin,
//   and elastic impact squash-and-stretch.

import {
  Group, Mesh, PlaneGeometry, BoxGeometry, SphereGeometry, CylinderGeometry,
  RingGeometry, TubeGeometry, DodecahedronGeometry, OctahedronGeometry, TorusGeometry,
  BufferGeometry, Float32BufferAttribute, InstancedMesh, InstancedBufferAttribute,
  MeshStandardMaterial, MeshPhysicalMaterial, MeshBasicMaterial, CanvasTexture,
  SRGBColorSpace, DoubleSide, AdditiveBlending, RepeatWrapping, CatmullRomCurve3,
  Object3D, Vector2, Vector3, Color,
} from '@iwsdk/core';
import { canvasTex } from '../kit.js';
import { MAX_MARBLES, evalChutePoint } from './physics.js';
import { EXIT_U_MIN, EXIT_U_MAX, createSandMicroMaps } from './sand-field.js';

const MAX_CRUMBS = 280;
const MAX_DUST = 96;
const MAX_RIM_EMITTERS = 14;

// Build a smooth curved U-trough BufferGeometry along the 25 cm AR glass exit chute.
function buildChuteTroughGeometry(boardBottomY, halfW = 0.052, wallH = 0.032, steps = 18) {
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
    evalChutePoint(t, boardBottomY, pt);
    evalChutePoint(Math.min(1, t + 0.02), boardBottomY, next);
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

function buildChuteRailCurves(boardBottomY, halfW = 0.052, wallH = 0.032) {
  const leftPts = [], rightPts = [];
  const pt = { x: 0, y: 0, z: 0 };
  const next = { x: 0, y: 0, z: 0 };
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    evalChutePoint(t, boardBottomY, pt);
    evalChutePoint(Math.min(1, t + 0.02), boardBottomY, next);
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

// Textured dark matte sandstone/slate cavern backing strictly behind carved tunnels
function makeSlateTexture() {
  return canvasTex(256, 320, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#171c26');
    gr.addColorStop(0.5, '#11161f');
    gr.addColorStop(1, '#0c1018');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);

    // Subtle stone grain speckles so revealed cavern walls look deeply matte & geological
    for (let i = 0; i < 1600; i++) {
      const px = (i * 73) % w;
      const py = (i * 137 + ((i * 29) % 19)) % h;
      const bright = (i % 3 === 0);
      g.fillStyle = bright ? 'rgba(180, 196, 218, 0.045)' : 'rgba(4, 6, 10, 0.16)';
      g.fillRect(px, py, 2, 2);
    }

    // Subtle recessed architectural vignette
    const vig = g.createRadialGradient(w * 0.5, h * 0.45, w * 0.14, w * 0.5, h * 0.5, h * 0.65);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(3,5,10,0.52)');
    g.fillStyle = vig;
    g.fillRect(0, 0, w, h);

    // Soft alpha inset along outer border so backing never peaks past faded sand edges
    g.globalCompositeOperation = 'destination-in';
    const mx = 10, my = 10;
    const mask = g.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.42, w * 0.5, h * 0.5, Math.max(w, h) * 0.68);
    mask.addColorStop(0, 'rgba(255,255,255,1)');
    mask.addColorStop(1, 'rgba(255,255,255,0.92)');
    g.fillStyle = mask;
    g.fillRect(mx, my, w - mx * 2, h - my);
  });
}

export function createSandProps({ wallGroup, arGroup, sandField, layout, sim, onTrickle = null }) {
  const {
    boardW, boardH, boardCenterY,
    visW = boardW, visH = boardH, visCenterX = 0, visCenterY = boardCenterY,
  } = layout;
  const boardBottomY = boardCenterY - boardH * 0.5;

  // ---- 1. Seamless Wall-Integrated PBR Kinetic Sand Surface ----
  const enclosure = new Group();
  wallGroup.add(enclosure);

  // Recessed dark matte sandstone/slate cavern strictly behind active diggable interior
  const slateTex = makeSlateTexture();
  const slateMat = new MeshStandardMaterial({
    map: slateTex,
    transparent: true,
    roughness: 0.92,
    metalness: 0.06,
    depthWrite: false,
  });
  const backing = new Mesh(new PlaneGeometry(boardW * 0.96, boardH * 0.985), slateMat);
  backing.position.set(0, boardCenterY - boardH * 0.005, 0.004);
  backing.renderOrder = 1;
  enclosure.add(backing);

  // Procedural seamless silica micro-grain normal & roughness maps (tiled in physical meters)
  const { normalMap: sandNormalMap, roughnessMap: sandRoughnessMap } = createSandMicroMaps(CanvasTexture, RepeatWrapping);
  if (sandNormalMap) sandNormalMap.repeat.set(visW * 4.4, visH * 4.4);
  if (sandRoughnessMap) sandRoughnessMap.repeat.set(visW * 4.4, visH * 4.4);

  const sandMat = new MeshStandardMaterial({
    map: sandField.texture,
    normalMap: sandNormalMap,
    normalScale: new Vector2(0.55, 0.55),
    roughnessMap: sandRoughnessMap,
    roughness: 0.92,
    metalness: 0.04,
    transparent: true,
    alphaTest: 0.004,
    depthWrite: false,
  });
  const sandPlane = new Mesh(new PlaneGeometry(visW, visH), sandMat);
  sandPlane.position.set(visCenterX, visCenterY, 0.019);
  sandPlane.renderOrder = 2;
  enclosure.add(sandPlane);

  // ---- 2b. Zero-Text Level 1 Animated Fingertip Swipe Hint (fades away on first carve) ----
  const hintGroup = new Group();
  hintGroup.visible = false;
  enclosure.add(hintGroup);

  const hintCurvePts = [
    [0.30, 0.21], [0.43, 0.30], [0.55, 0.41], [0.51, 0.54],
    [0.42, 0.65], [0.45, 0.77], [0.50, 0.89],
  ];
  const hintBeads = [];
  const hintBeadGeo = new SphereGeometry(0.010, 12, 10);
  const hintRimGeo = new RingGeometry(0.009, 0.014, 18);
  for (let i = 0; i < 12; i++) {
    const t = i / 11;
    const seg = t * (hintCurvePts.length - 1);
    const si = Math.min(hintCurvePts.length - 2, Math.floor(seg));
    const f = seg - si;
    const u = hintCurvePts[si][0] + (hintCurvePts[si + 1][0] - hintCurvePts[si][0]) * f;
    const v = hintCurvePts[si][1] + (hintCurvePts[si + 1][1] - hintCurvePts[si][1]) * f;
    const bg = new Group();
    bg.position.set((u - 0.5) * boardW, boardCenterY + (0.5 - v) * boardH, 0.028);
    const rimMat = new MeshBasicMaterial({
      color: 0x1a1410,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      toneMapped: false,
    });
    const rim = new Mesh(hintRimGeo, rimMat);
    rim.renderOrder = 9;
    bg.add(rim);
    const mat = new MeshBasicMaterial({
      color: 0xfff6dc,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      toneMapped: false,
    });
    const bead = new Mesh(hintBeadGeo, mat);
    bead.position.z = 0.001;
    bead.renderOrder = 10;
    bg.add(bead);
    hintGroup.add(bg);
    hintBeads.push({ mesh: bg, mat, rimMat, t });
  }
  const hintLeaderGroup = new Group();
  hintLeaderGroup.position.z = 0.031;
  const hintLeaderBgMat = new MeshBasicMaterial({
    color: 0x1a1410,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    toneMapped: false,
  });
  const hintLeaderBg = new Mesh(new RingGeometry(0.015, 0.029, 28), hintLeaderBgMat);
  hintLeaderBg.renderOrder = 10;
  hintLeaderGroup.add(hintLeaderBg);
  const hintLeaderMat = new MeshBasicMaterial({
    color: 0xffd54f,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    toneMapped: false,
  });
  const hintLeader = new Mesh(new RingGeometry(0.017, 0.025, 28), hintLeaderMat);
  hintLeader.position.z = 0.001;
  hintLeader.renderOrder = 11;
  hintLeaderGroup.add(hintLeader);
  hintGroup.add(hintLeaderGroup);

  let hintWanted = false;
  let hintAlpha = 0;

  // ---- 3. Curved 3D Translucent Glass Exit Chute (~25 cm forward into AR room) ----
  const chuteGroup = new Group();
  arGroup.add(chuteGroup);

  const chuteHalfW = Math.max(0.048, Math.min(0.068, boardW * (EXIT_U_MAX - EXIT_U_MIN) * 0.38));
  const chuteGlassMat = new MeshPhysicalMaterial({
    color: 0xbef2ff,
    roughness: 0.10,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    side: DoubleSide,
  });
  const chuteMesh = new Mesh(buildChuteTroughGeometry(boardBottomY, chuteHalfW, 0.030), chuteGlassMat);
  chuteMesh.renderOrder = 7;
  chuteGroup.add(chuteMesh);

  const railMat = new MeshBasicMaterial({ color: 0x80ecff, transparent: true, opacity: 0.85, toneMapped: false });
  const [leftCurve, rightCurve] = buildChuteRailCurves(boardBottomY, chuteHalfW, 0.030);
  chuteGroup.add(new Mesh(new TubeGeometry(leftCurve, 18, 0.0032, 8, false), railMat));
  chuteGroup.add(new Mesh(new TubeGeometry(rightCurve, 18, 0.0032, 8, false), railMat));

  // ---- 4. Marble Counter (right of the chute, just under the sand) ----
  const hudRoot = new Group();
  hudRoot.position.set(sim.hud.x, sim.hud.y, sim.hud.z);
  arGroup.add(hudRoot);

  // Counter canvas
  const hudCanvas = document.createElement('canvas');
  hudCanvas.width = 256;
  hudCanvas.height = 96;
  const hudCtx = hudCanvas.getContext('2d');
  const hudTex = new CanvasTexture(hudCanvas);
  hudTex.colorSpace = SRGBColorSpace;
  const hudPlane = new Mesh(
    new PlaneGeometry(0.165, 0.062),
    new MeshBasicMaterial({ map: hudTex, transparent: true, depthWrite: false, toneMapped: false }),
  );
  const hudY = 0;
  hudPlane.position.set(0, hudY, 0.006);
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
      // Endless procedural stage golden star badge (★ 9, ★ 10, ...)
      g.fillStyle = '#ffd43b';
      g.font = '800 18px system-ui, sans-serif';
      g.fillText(`★ ENDLESS ${levelIdx + 1}`, 128, 72);
    }
    hudTex.needsUpdate = true;
  }

  // ---- 5. Dynamic Per-Level Props (Rocks, Pinwheels, Multiplier Gates, Void Pits) ----
  const levelProps = new Group();
  wallGroup.add(levelProps);
  const voidTex = makeVoidTexture();
  let pinwheelMeshes = [];
  let gateMeshes = [];
  let voidMeshes = [];
  let bumperMeshes = [];
  let paintMeshes = [];
  let gemMeshes = [];
  const poppingGems = []; // gems dug free, flying out into the room

  function clearLevelProps() {
    while (levelProps.children.length) {
      const child = levelProps.children[0];
      levelProps.remove(child);
      child.traverse(o => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          for (const m of mats) {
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
    gemMeshes = [];
    for (const pg of poppingGems) { arGroup.remove(pg.mesh); pg.mesh.geometry.dispose(); pg.mesh.material.dispose(); }
    poppingGems.length = 0;
  }

  function buildLevelProps(level, palette) {
    clearLevelProps();

    const rockMat = new MeshStandardMaterial({ color: 0x4b586e, roughness: 0.34, metalness: 0.62 });
    const rockRimMat = new MeshStandardMaterial({ color: 0x8da0bc, roughness: 0.25, metalness: 0.78 });

    // Indestructible metallic/rock capsule barriers
    for (const rock of level.rocks || []) {
      const x0 = (rock.u0 - 0.5) * boardW, y0 = boardCenterY + (0.5 - rock.v0) * boardH;
      const x1 = (rock.u1 - 0.5) * boardW, y1 = boardCenterY + (0.5 - rock.v1) * boardH;
      const dx = x1 - x0, dy = y1 - y0;
      const len = Math.hypot(dx, dy);
      const rM = rock.r * boardW;

      const rg = new Group();
      rg.position.set((x0 + x1) * 0.5, (y0 + y1) * 0.5, 0.022);
      rg.rotation.z = Math.atan2(dy, dx);

      const bar = new Mesh(new CylinderGeometry(rM, rM, len, 14), rockMat);
      bar.rotation.z = Math.PI * 0.5;
      bar.scale.set(1, 1, 0.55);
      rg.add(bar);

      const capA = new Mesh(new SphereGeometry(rM, 14, 10), rockRimMat);
      capA.position.x = -len * 0.5;
      capA.scale.set(1, 1, 0.55);
      const capB = new Mesh(new SphereGeometry(rM, 14, 10), rockRimMat);
      capB.position.x = len * 0.5;
      capB.scale.set(1, 1, 0.55);
      rg.add(capA, capB);
      levelProps.add(rg);
    }

    // Spinning glowing pinwheel bumpers (Level 4+)
    const hubMat = new MeshStandardMaterial({ color: 0xffffff, emissive: 0x00e5ff, emissiveIntensity: 0.6, roughness: 0.2 });
    const bladeMat = new MeshStandardMaterial({ color: 0x00e5ff, emissive: 0x00b8d4, emissiveIntensity: 0.55, roughness: 0.22, metalness: 0.25 });
    for (const pw of level.pinwheels || []) {
      const px = (pw.u - 0.5) * boardW, py = boardCenterY + (0.5 - pw.v) * boardH;
      const rad = pw.radius * boardW;
      const pg = new Group();
      pg.position.set(px, py, 0.022);
      const hub = new Mesh(new CylinderGeometry(0.014, 0.014, 0.020, 16), hubMat);
      hub.rotation.x = Math.PI * 0.5;
      pg.add(hub);
      for (let b = 0; b < pw.blades; b++) {
        const a = (b / pw.blades) * Math.PI * 2;
        const blade = new Mesh(new BoxGeometry(rad, 0.014, 0.015), bladeMat);
        blade.position.set(Math.cos(a) * rad * 0.5, Math.sin(a) * rad * 0.5, 0);
        blade.rotation.z = a;
        pg.add(blade);
      }
      levelProps.add(pg);
      pinwheelMeshes.push(pg);
    }

    // Glowing neon multiplier gates (+5 / x2)
    for (const gate of level.gates || []) {
      const gx = (gate.u - 0.5) * boardW, gy = boardCenterY + (0.5 - gate.v) * boardH;
      const gw = gate.width * boardW;
      const gg = new Group();
      gg.position.set(gx, gy, 0.026);
      const col = gate.color ?? 0x00e5ff;

      const barMat = new MeshBasicMaterial({ color: col, transparent: true, opacity: 0.9, toneMapped: false });
      const bar = new Mesh(new BoxGeometry(gw, 0.008, 0.008), barMat);
      gg.add(bar);
      const postL = new Mesh(new CylinderGeometry(0.006, 0.006, 0.036, 10), barMat);
      postL.position.set(-gw * 0.5, 0, 0);
      const postR = new Mesh(new CylinderGeometry(0.006, 0.006, 0.036, 10), barMat);
      postR.position.set(gw * 0.5, 0, 0);
      gg.add(postL, postR);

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
      const badge = new Mesh(
        new PlaneGeometry(0.095, 0.048),
        new MeshBasicMaterial({ map: labelTex, transparent: true, depthWrite: false, toneMapped: false }),
      );
      badge.position.set(0, 0.022, 0.008);
      badge.renderOrder = 8;
      gg.add(badge);

      levelProps.add(gg);
      gateMeshes.push({ group: gg, barMat, badge });
    }

    // Bouncy pads: chunky round cushions that squash when a marble boings off
    for (const bp of level.bumpers || []) {
      const bx = (bp.u - 0.5) * boardW, by = boardCenterY + (0.5 - bp.v) * boardH;
      const br = bp.r * boardW;
      const bg = new Group();
      bg.position.set(bx, by, 0.024);
      const col = bp.color ?? 0xff7eb6;
      const padMat = new MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.25, roughness: 0.35 });
      const pad = new Mesh(new SphereGeometry(br, 20, 14), padMat);
      pad.scale.set(1, 1, 0.45);
      const rim = new Mesh(new TorusGeometry(br * 0.98, br * 0.16, 10, 28), new MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 }));
      const dot = new Mesh(new SphereGeometry(br * 0.32, 14, 10), new MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.35, roughness: 0.3 }));
      dot.position.z = br * 0.38;
      dot.scale.set(1, 1, 0.5);
      bg.add(pad, rim, dot);
      levelProps.add(bg);
      bumperMeshes.push({ group: bg, padMat });
    }

    // Paint bars: a soft glowing stripe of colour that tints marbles rolling through
    for (const pt of level.paints || []) {
      const px = (pt.u - 0.5) * boardW, py = boardCenterY + (0.5 - pt.v) * boardH;
      const pw = pt.width * boardW;
      const pg = new Group();
      pg.position.set(px, py, 0.025);
      const stripeMat = new MeshBasicMaterial({ color: pt.color, transparent: true, opacity: 0.75, toneMapped: false });
      const stripe = new Mesh(new BoxGeometry(pw, 0.012, 0.006), stripeMat);
      pg.add(stripe);
      // little paint drips under the stripe
      for (let d = 0; d < 4; d++) {
        const drip = new Mesh(new SphereGeometry(0.006, 10, 8), stripeMat);
        drip.position.set((d / 3 - 0.5) * pw * 0.8, -0.011 - (d % 2) * 0.005, 0);
        drip.scale.set(1, 1.5, 0.6);
        pg.add(drip);
      }
      levelProps.add(pg);
      paintMeshes.push({ group: pg, stripeMat });
    }

    // Gems buried in the sand: sit just behind the sand surface, so digging uncovers them.
    // A faint twinkle on the sand above hints where one is hiding.
    for (const gem of level.gems || []) {
      const gx = (gem.u - 0.5) * boardW, gy = boardCenterY + (0.5 - gem.v) * boardH;
      const col = gem.color ?? 0x7cf7ff;
      const crystal = new Mesh(
        new OctahedronGeometry(0.018, 0),
        new MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.45, roughness: 0.12, metalness: 0.2 }),
      );
      crystal.position.set(gx, gy, 0.011);
      crystal.scale.set(1, 1.35, 0.3);
      levelProps.add(crystal);
      const twinkleMat = new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
      const twinkle = new Mesh(new RingGeometry(0.002, 0.009, 4), twinkleMat);
      twinkle.position.set(gx + 0.008, gy + 0.01, 0.022);
      twinkle.renderOrder = 9;
      levelProps.add(twinkle);
      gemMeshes.push({ crystal, twinkle, twinkleMat, col, phase: gem.u * 13 + gem.v * 7 });
    }

    // Swirling dark void hazard pits (Levels 6–8)
    for (const vd of level.voids || []) {
      const vx = (vd.u - 0.5) * boardW, vy = boardCenterY + (0.5 - vd.v) * boardH;
      const vr = vd.r * boardW;
      const vm = new Mesh(
        new PlaneGeometry(vr * 2.25, vr * 2.25),
        new MeshBasicMaterial({ map: voidTex, transparent: true, depthWrite: false, toneMapped: false }),
      );
      vm.position.set(vx, vy, 0.021);
      vm.renderOrder = 4;
      levelProps.add(vm);
      voidMeshes.push(vm);
    }
  }

  // ---- 6. Tactile Finger-Pressure Surface Cursor Rings ----
  const cursors = [];
  for (let i = 0; i < 3; i++) {
    const cg = new Group();
    cg.visible = false;
    const outerMat = new MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.75,
      blending: AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const outer = new Mesh(new RingGeometry(0.026, 0.033, 28), outerMat);
    const innerMat = new MeshBasicMaterial({
      color: 0xffe082,
      transparent: true,
      opacity: 0.45,
      blending: AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const inner = new Mesh(new RingGeometry(0.004, 0.015, 20), innerMat);
    cg.add(outer, inner);
    cg.position.z = 0.027;
    cg.renderOrder = 10;
    wallGroup.add(cg);
    cursors.push({ group: cg, outerMat, innerMat, pulse: 0 });
  }

  // ---- 7. Shared Single-Draw InstancedMesh Pools ----

  // 7a. Expressive 24x18 Toy-Glass Marbles (swirl map + Fresnel rim sheen + matte dormant state!)
  const marbleGeo = new SphereGeometry(1, 24, 18);
  const dormantAttrData = new Float32Array(MAX_MARBLES);
  const dormantAttr = new InstancedBufferAttribute(dormantAttrData, 1);
  marbleGeo.setAttribute('aInstDormant', dormantAttr);

  const marbleSwirlTex = makeMarbleSwirlTexture();
  const marbleMat = new MeshPhysicalMaterial({
    color: 0xffffff,
    map: marbleSwirlTex,
    roughness: 0.12,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.25,
  });
  // Cheap Fresnel rim-sheen + cluster-separating underside AO + matte-stone dormant mode
  marbleMat.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aInstDormant;\nvarying float vInstDormant;\nvarying vec3 vLocalNorm;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvInstDormant = aInstDormant;\nvLocalNorm = normal;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vInstDormant;\nvarying vec3 vLocalNorm;')
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.82, vInstDormant);',
      )
      .replace(
        '#include <dithering_fragment>',
        `vec3 viewDirF = normalize(vViewPosition);
         float fres = pow(1.0 - clamp(abs(dot(normalize(vNormal), viewDirF)), 0.0, 1.0), 2.8);
         float rimBoost = mix(0.28, 0.04, vInstDormant);
         float clusterAO = mix(0.84, 1.04, smoothstep(-0.7, 0.6, vLocalNorm.y));
         gl_FragColor.rgb = gl_FragColor.rgb * clusterAO + vec3(1.0, 0.99, 0.96) * fres * rimBoost;
         #include <dithering_fragment>`,
      );
  };

  const marbleMesh = new InstancedMesh(marbleGeo, marbleMat, MAX_MARBLES);
  marbleMesh.frustumCulled = false;
  marbleMesh.renderOrder = 5;
  arGroup.add(marbleMesh);

  // 7b. Strata-Colored 3D Falling Sand Clumps (280 irregular tumbling chunks!)
  const crumbGeo = new DodecahedronGeometry(0.0052, 0);
  const crumbMat = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.94, metalness: 0.0 });
  const crumbMesh = new InstancedMesh(crumbGeo, crumbMat, MAX_CRUMBS);
  crumbMesh.frustumCulled = false;
  crumbMesh.renderOrder = 4;
  arGroup.add(crumbMesh);
  const crumbs = Array.from({ length: MAX_CRUMBS }, () => ({
    active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, age: 0, life: 0.7, scale: 1,
  }));
  let crumbHead = 0;

  // 7c. Fine Translucent Sand Dust Puffs (96 soft drifting dust clouds for tactile crumble feel!)
  const dustGeo = new PlaneGeometry(1, 1);
  const dustOpacities = new Float32Array(MAX_DUST);
  const dustOpacityAttr = new InstancedBufferAttribute(dustOpacities, 1);
  dustGeo.setAttribute('aInstOpacity', dustOpacityAttr);
  const dustTex = makeDustTexture();
  const dustMat = new MeshBasicMaterial({
    map: dustTex,
    color: 0xffffff,
    transparent: true,
    depthWrite: false,
  });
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
  arGroup.add(dustMesh);
  const dustPool = Array.from({ length: MAX_DUST }, () => ({
    active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 0, life: 0.55, size: 0.04,
  }));
  let dustHead = 0;

  // 7d. Delayed Rim-Crumble Emitters (sand keeps trickling off freshly dug upper edges!)
  const rimEmitters = Array.from({ length: MAX_RIM_EMITTERS }, () => ({
    active: false, x: 0, y: 0, color: 0xd58a4c, age: 0, life: 0.38, tickCd: 0,
  }));
  let rimHead = 0;

  // 7e. Grounded AR Radial Contact Shadows on Furniture & Floor
  const shadowGeo = new PlaneGeometry(1, 1);
  shadowGeo.rotateX(-Math.PI * 0.5);
  const shadowOpacities = new Float32Array(MAX_MARBLES);
  const shadowOpacityAttr = new InstancedBufferAttribute(shadowOpacities, 1);
  shadowGeo.setAttribute('aInstOpacity', shadowOpacityAttr);

  const shadowTex = makeShadowTexture();
  const shadowMat = new MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  shadowMat.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aInstOpacity;\nvarying float vInstOpacity;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvInstOpacity = aInstOpacity;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vInstOpacity;')
      .replace('#include <opacity_fragment>', '#include <opacity_fragment>\ndiffuseColor.a *= vInstOpacity;');
  };
  const shadowMesh = new InstancedMesh(shadowGeo, shadowMat, MAX_MARBLES);
  shadowMesh.frustumCulled = false;
  shadowMesh.renderOrder = 3;
  arGroup.add(shadowMesh);

  // Pre-allocated matrix/color helpers (zero allocations per frame!)
  const dummy = new Object3D();
  const tmpColor = new Color();
  const hiddenMat = new Object3D();
  hiddenMat.scale.set(0, 0, 0);
  hiddenMat.updateMatrix();

  for (let i = 0; i < MAX_MARBLES; i++) {
    marbleMesh.setMatrixAt(i, hiddenMat.matrix);
    marbleMesh.setColorAt(i, tmpColor.setHex(0xffffff));
    shadowMesh.setMatrixAt(i, hiddenMat.matrix);
  }
  for (let i = 0; i < MAX_CRUMBS; i++) {
    crumbMesh.setMatrixAt(i, hiddenMat.matrix);
    crumbMesh.setColorAt(i, tmpColor.setHex(0xd58a4c));
  }
  for (let i = 0; i < MAX_DUST; i++) {
    dustMesh.setMatrixAt(i, hiddenMat.matrix);
    dustMesh.setColorAt(i, tmpColor.setHex(0xe8d5b5));
    dustOpacities[i] = 0;
  }
  marbleMesh.instanceMatrix.needsUpdate = true;
  if (marbleMesh.instanceColor) marbleMesh.instanceColor.needsUpdate = true;
  crumbMesh.instanceMatrix.needsUpdate = true;
  if (crumbMesh.instanceColor) crumbMesh.instanceColor.needsUpdate = true;
  dustMesh.instanceMatrix.needsUpdate = true;
  if (dustMesh.instanceColor) dustMesh.instanceColor.needsUpdate = true;
  dustOpacityAttr.needsUpdate = true;
  shadowMesh.instanceMatrix.needsUpdate = true;
  shadowOpacityAttr.needsUpdate = true;

  // Spawn strata-matched tumbling 3D sand clumps + optional fine dust puff!
  function spawnCrumbs(x, y, count, colorHex, dustColorHex = null, withDust = true) {
    let spawnedAny = false;
    for (let k = 0; k < count; k++) {
      const c = crumbs[crumbHead];
      const idx = crumbHead;
      crumbHead = (crumbHead + 1) % MAX_CRUMBS;
      c.active = true;
      c.x = x + (Math.random() - 0.5) * 0.044;
      c.y = y + (Math.random() - 0.5) * 0.040;
      c.z = 0.024 + Math.random() * 0.012;
      c.vx = (Math.random() - 0.5) * 0.42;
      c.vy = 0.08 + Math.random() * 0.28;
      // Pop outward into AR room toward the player before tumbling down
      c.vz = 0.20 + Math.random() * 0.36;
      c.rx = Math.random() * 6;
      c.ry = Math.random() * 6;
      c.age = 0;
      c.life = 0.48 + Math.random() * 0.46;
      // Mix fine grains and chunkier clumps for tactile variety
      c.scale = Math.random() < 0.30 ? (1.15 + Math.random() * 0.75) : (0.50 + Math.random() * 0.65);

      // Slight organic lightness variation around the exact dug stripe color
      tmpColor.setHex(colorHex);
      const jitter = 0.88 + Math.random() * 0.24;
      tmpColor.multiplyScalar(jitter);
      crumbMesh.setColorAt(idx, tmpColor);
      spawnedAny = true;
    }
    if (spawnedAny && crumbMesh.instanceColor) crumbMesh.instanceColor.needsUpdate = true;

    // Soft drifting sand-dust plume right where sand breaks apart
    if (withDust) {
      const puffCount = count >= 5 ? 2 : 1;
      for (let p = 0; p < puffCount; p++) {
        const d = dustPool[dustHead];
        const di = dustHead;
        dustHead = (dustHead + 1) % MAX_DUST;
        d.active = true;
        d.x = x + (Math.random() - 0.5) * 0.036;
        d.y = y + (Math.random() - 0.5) * 0.032;
        d.z = 0.034 + Math.random() * 0.014;
        d.vx = (Math.random() - 0.5) * 0.14;
        d.vy = -0.04 + Math.random() * 0.06;
        d.vz = 0.08 + Math.random() * 0.12;
        d.age = 0;
        d.life = 0.42 + Math.random() * 0.32;
        d.size = 0.042 + Math.random() * 0.034;
        tmpColor.setHex(dustColorHex ?? colorHex).lerp(new Color(0xfff4e0), 0.25);
        dustMesh.setColorAt(di, tmpColor);
      }
      if (dustMesh.instanceColor) dustMesh.instanceColor.needsUpdate = true;
    }
  }

  // Register a freshly dug spot so loose grains keep trickling off the upper lip for ~0.35s
  function addRimCrumble(x, y, colorHex) {
    const r = rimEmitters[rimHead];
    rimHead = (rimHead + 1) % MAX_RIM_EMITTERS;
    r.active = true;
    r.x = x;
    r.y = y + 0.018; // slightly above stroke centerline (upper crumbling overhang!)
    r.color = colorHex;
    r.age = 0;
    r.life = 0.26 + Math.random() * 0.20;
    r.tickCd = 0.05 + Math.random() * 0.06;
  }

  // Per-frame sync from MarbleSim -> GPU InstancedMeshes (zero heap allocations!)
  function update(dt, time) {
    const rM = sim.marbleRadiusM;

    // 1. Update rolling, squashing marbles & grounded AR floor/furniture contact shadows
    for (let i = 0; i < MAX_MARBLES; i++) {
      const m = sim.marbles[i];
      if (!m.active) {
        marbleMesh.setMatrixAt(i, hiddenMat.matrix);
        shadowMesh.setMatrixAt(i, hiddenMat.matrix);
        shadowOpacities[i] = 0;
        dormantAttrData[i] = 0;
        continue;
      }

      // Elastic squash-and-stretch impulse on wakes, bounces, floor bounces, and hand bats
      const sq = m.squash > 0.001 ? Math.sin(m.squash * Math.PI) * 0.14 : 0;
      const baseR = rM * m.scale;
      dummy.position.set(m.x, m.y, m.z);
      dummy.rotation.set(m.rotX, m.rotY, m.rotZ);
      dummy.scale.set(baseR * (1 + sq), baseR * (1 - sq * 1.05), baseR * (1 + sq));
      dummy.updateMatrix();
      marbleMesh.setMatrixAt(i, dummy.matrix);

      tmpColor.setHex(m.color);
      marbleMesh.setColorAt(i, tmpColor);
      dormantAttrData[i] = m.mode === 'dormant' ? 1.0 : 0.0;

      // Grounded contact shadow on floor / Quest furniture underneath AR marbles
      if (m.mode === 'floor' || m.mode === 'air' || m.mode === 'shimmer') {
        const h = Math.max(0, m.y - rM - m.shadowY);
        const fade = Math.max(0, 1 - h / 1.35) * (m.mode === 'shimmer' ? Math.max(0, 1 - m.shimmerT) : 1);
        if (fade > 0.02) {
          const sr = rM * (2.5 + h * 2.1);
          dummy.position.set(m.x, m.shadowY + 0.002, m.z);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(sr, 1, sr);
          dummy.updateMatrix();
          shadowMesh.setMatrixAt(i, dummy.matrix);
          shadowOpacities[i] = fade * 0.85;
        } else {
          shadowMesh.setMatrixAt(i, hiddenMat.matrix);
          shadowOpacities[i] = 0;
        }
      } else {
        shadowMesh.setMatrixAt(i, hiddenMat.matrix);
        shadowOpacities[i] = 0;
      }
    }
    marbleMesh.instanceMatrix.needsUpdate = true;
    if (marbleMesh.instanceColor) marbleMesh.instanceColor.needsUpdate = true;
    dormantAttr.needsUpdate = true;
    shadowMesh.instanceMatrix.needsUpdate = true;
    shadowOpacityAttr.needsUpdate = true;

    // 2. Tick delayed rim-crumble emitters (trickling loose sand off freshly carved upper lips)
    for (let i = 0; i < MAX_RIM_EMITTERS; i++) {
      const re = rimEmitters[i];
      if (!re.active) continue;
      re.age += dt;
      if (re.age >= re.life) {
        re.active = false;
        continue;
      }
      re.tickCd -= dt;
      if (re.tickCd <= 0) {
        re.tickCd = 0.065 + Math.random() * 0.07;
        spawnCrumbs(re.x + (Math.random() - 0.5) * 0.024, re.y, 2, re.color, null, false);
        onTrickle?.();
      }
    }

    // 3. Update 3D outward tumbling sand clumps
    let anyCrumb = false;
    for (let i = 0; i < MAX_CRUMBS; i++) {
      const c = crumbs[i];
      if (!c.active) {
        crumbMesh.setMatrixAt(i, hiddenMat.matrix);
        continue;
      }
      anyCrumb = true;
      c.age += dt;
      if (c.age >= c.life) {
        c.active = false;
        crumbMesh.setMatrixAt(i, hiddenMat.matrix);
        continue;
      }
      c.vy -= 4.1 * dt;
      c.vx *= Math.exp(-1.4 * dt);
      c.vz *= Math.exp(-1.3 * dt);
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.z += c.vz * dt;
      c.rx += dt * 7.5;
      c.ry += dt * 5.5;
      const k = 1 - c.age / c.life;
      dummy.position.set(c.x, c.y, c.z);
      dummy.rotation.set(c.rx, c.ry, 0);
      dummy.scale.setScalar(c.scale * (0.35 + 0.65 * k));
      dummy.updateMatrix();
      crumbMesh.setMatrixAt(i, dummy.matrix);
    }
    if (anyCrumb) crumbMesh.instanceMatrix.needsUpdate = true;

    // 4. Update drifting translucent sand dust puffs
    let anyDust = false;
    for (let i = 0; i < MAX_DUST; i++) {
      const d = dustPool[i];
      if (!d.active) {
        dustMesh.setMatrixAt(i, hiddenMat.matrix);
        dustOpacities[i] = 0;
        continue;
      }
      anyDust = true;
      d.age += dt;
      if (d.age >= d.life) {
        d.active = false;
        dustMesh.setMatrixAt(i, hiddenMat.matrix);
        dustOpacities[i] = 0;
        continue;
      }
      d.vy -= 0.42 * dt; // soft air-cushioned fall
      d.vx *= Math.exp(-2.8 * dt);
      d.vz *= Math.exp(-2.5 * dt);
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.z += d.vz * dt;
      const p = d.age / d.life;
      const sc = d.size * (0.65 + p * 1.15);
      const fade = Math.sin(p * Math.PI) * 0.42;
      dummy.position.set(d.x, d.y, d.z);
      dummy.rotation.set(0, 0, p * 0.6);
      dummy.scale.set(sc, sc, 1);
      dummy.updateMatrix();
      dustMesh.setMatrixAt(i, dummy.matrix);
      dustOpacities[i] = fade;
    }
    if (anyDust) {
      dustMesh.instanceMatrix.needsUpdate = true;
      dustOpacityAttr.needsUpdate = true;
    }

    // 6. Animate in-board level elements (pinwheels, multiplier gates, void pits)
    for (let i = 0; i < sim.pinwheels.length; i++) {
      if (pinwheelMeshes[i]) pinwheelMeshes[i].rotation.z = -sim.pinwheels[i].angle;
    }
    for (let i = 0; i < sim.gates.length; i++) {
      const gm = gateMeshes[i];
      const gd = sim.gates[i];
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
    for (let i = 0; i < gemMeshes.length; i++) {
      const gm = gemMeshes[i];
      if (!gm.crystal.visible) continue;
      gm.crystal.rotation.y = time * 1.4 + gm.phase;
      // short twinkle every ~3 s, at a different moment for each gem
      const w = (time * 0.33 + gm.phase) % 1;
      const tw = w < 0.12 ? Math.sin((w / 0.12) * Math.PI) : 0;
      gm.twinkleMat.opacity = tw * 0.9;
      gm.twinkle.rotation.z = time * 2;
      gm.twinkle.scale.setScalar(0.6 + tw * 0.8);
    }
    for (let i = poppingGems.length - 1; i >= 0; i--) {
      const pg = poppingGems[i];
      pg.t += dt;
      pg.vy -= 2.2 * dt;
      pg.mesh.position.x += pg.vx * dt;
      pg.mesh.position.y += pg.vy * dt;
      pg.mesh.position.z += pg.vz * dt;
      pg.mesh.rotation.y += dt * 7;
      pg.mesh.rotation.x += dt * 3;
      const life = 1.6;
      const k = pg.t / life;
      pg.mesh.scale.setScalar(k < 0.15 ? 1 + k * 4 : Math.max(0.001, 1.6 * (1 - (k - 0.15) / 0.85)));
      if (pg.t >= life) {
        arGroup.remove(pg.mesh);
        pg.mesh.geometry.dispose();
        pg.mesh.material.dispose();
        poppingGems.splice(i, 1);
      }
    }

    // 9. Zero-text Level 1 animated swipe hint (glides smoothly from pocket to chute until first carve)
    const targetHint = hintWanted ? 1 : 0;
    if (hintAlpha !== targetHint) {
      const rate = hintWanted ? 4.5 : 5.0;
      hintAlpha += (targetHint - hintAlpha) * Math.min(1, dt * rate);
      if (Math.abs(hintAlpha - targetHint) < 0.01) hintAlpha = targetHint;
    }
    hintGroup.visible = hintAlpha > 0.01;
    if (hintGroup.visible) {
      const phase = (time * 0.48) % 1.25;
      const headT = Math.min(1, phase);
      const cycleFade = phase > 1.0 ? Math.max(0, 1 - (phase - 1.0) * 4) : Math.min(1, phase * 5);
      for (const b of hintBeads) {
        const dist = Math.abs(b.t - headT);
        const glow = Math.max(0, 1 - dist * 3.8);
        const op = hintAlpha * (0.28 + glow * 0.62) * (0.55 + 0.45 * cycleFade);
        b.mat.opacity = op;
        b.rimMat.opacity = op * 0.55;
        b.mesh.scale.setScalar(0.72 + glow * 0.55);
      }
      const seg = headT * (hintCurvePts.length - 1);
      const si = Math.min(hintCurvePts.length - 2, Math.floor(seg));
      const f = seg - si;
      const lu = hintCurvePts[si][0] + (hintCurvePts[si + 1][0] - hintCurvePts[si][0]) * f;
      const lv = hintCurvePts[si][1] + (hintCurvePts[si + 1][1] - hintCurvePts[si][1]) * f;
      hintLeaderGroup.position.set((lu - 0.5) * boardW, boardCenterY + (0.5 - lv) * boardH, 0.031);
      hintLeaderGroup.scale.setScalar(0.92 + 0.14 * Math.sin(time * 7));
      hintLeaderMat.opacity = hintAlpha * cycleFade * 0.92;
      hintLeaderBgMat.opacity = hintAlpha * cycleFade * 0.52;
    }
  }

  function setCursor(idx, { visible, x, y, active, proximity, digging = false }) {
    const c = cursors[idx];
    if (!c) return;
    c.group.visible = !!visible;
    if (!visible) return;
    c.group.position.set(x, y, 0.028);
    // Subtle tactile compression & pulse while actively carving sand!
    const digPulse = digging ? (0.06 * Math.sin(performance.now() * 0.045)) : 0;
    const sc = active ? (0.76 + digPulse) : (1.35 - 0.50 * proximity);
    c.group.scale.setScalar(sc);
    c.outerMat.color.setHex(digging ? 0xffd54f : (active ? 0xffe082 : 0xb3ecff));
    c.outerMat.opacity = active ? 0.95 : (0.25 + 0.45 * proximity);
    c.innerMat.opacity = digging ? 0.88 : (active ? 0.65 : 0.12 * proximity);
  }

  // A gem was dug free: hide the buried one and send a bigger copy spinning out towards the player.
  function popGem(index) {
    const gm = gemMeshes[index];
    if (!gm || !gm.crystal.visible) return null;
    gm.crystal.visible = false;
    gm.twinkle.visible = false;
    const mesh = new Mesh(gm.crystal.geometry.clone(), gm.crystal.material.clone());
    mesh.position.copy(gm.crystal.position).setZ(0.03);
    mesh.scale.set(1, 1.35, 1);
    arGroup.add(mesh);
    poppingGems.push({ mesh, t: 0, vx: (Math.random() - 0.5) * 0.12, vy: 0.55, vz: 0.42 });
    return mesh.position;
  }

  function setHintVisible(show) {
    hintWanted = !!show;
    if (hintWanted && hintAlpha < 0.6) hintAlpha = 0.85;
  }

  return {
    enclosure,
    sandPlane,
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
    syncHudPos() {
      hudRoot.position.set(sim.hud.x, sim.hud.y, sim.hud.z);
    },
    update,
    dispose() {
      clearLevelProps();
      voidTex.dispose();
      slateTex.dispose();
      hudTex.dispose();
      shadowTex.dispose();
      dustTex.dispose();
      marbleSwirlTex.dispose();
      sandNormalMap?.dispose();
      sandRoughnessMap?.dispose();
    },
  };
}

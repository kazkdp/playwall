// Studio-grade 3D carnival stall, handcrafted oak counter & velvet ball trough,
// sculpted rolled-rim tin cans, 3D-star gold cans, riveted heavy cans, stitched
// cream-and-color striped carnival balls, 3D bunting, diegetic flip counter with
// 3D streak bulbs, brass bell, baked contact shadows, and pooled VFX.
// Uses stencil bit 0x80 behind the glass; zero shadow maps, zero transmission,
// zero post-processing bloom.
import {
  Group, Mesh, InstancedMesh, ShapeGeometry, PlaneGeometry, BoxGeometry,
  CylinderGeometry, SphereGeometry, TorusGeometry, LatheGeometry, ConeGeometry,
  MeshStandardMaterial, MeshBasicMaterial, CanvasTexture, SRGBColorSpace,
  DoubleSide, AdditiveBlending, DynamicDrawUsage,
  Color, Matrix4, Quaternion, Euler, Vector2, Vector3,
  AlwaysStencilFunc, EqualStencilFunc, ReplaceStencilOp, KeepStencilOp,
} from 'three';
import { clamp } from './layout.js';
import { BALL_COLORS } from './hands.js';
import { RAINBOW } from '../kit.js';
import {
  roundedRectShape, createCanRimGeometry, createCanLabelGeometry,
  createHeavyCanGeometry, createStarBadgeGeometry,
  tentBackTex, tentSideTex, plankWoodTex, tuftedVelvetTex, counterApronTex,
  barberPoleTex, scallopedValanceTex, brushedTinTex, vintageCanLabelTex,
  goldStarCanTex, heavyStripedCanTex, carnivalBallTex, contactShadowTex, softGlowTex,
} from './craft.js';

const STENCIL_BIT = 0x80;

function inBooth(mat) {
  mat.stencilWrite = true;
  mat.stencilRef = STENCIL_BIT;
  mat.stencilWriteMask = 0;
  mat.stencilFuncMask = STENCIL_BIT;
  mat.stencilFunc = EqualStencilFunc;
  mat.stencilFail = KeepStencilOp;
  mat.stencilZFail = KeepStencilOp;
  mat.stencilZPass = KeepStencilOp;
  return mat;
}

// ---- Diegetic Score Plaque with 3D glowing streak bulbs ----

function createScoreBoard(fit, glowTex) {
  const k = fit.k;
  const root = new Group();
  root.position.set(fit.board.x, fit.board.y, fit.board.z);

  const w = 0.255 * k, h = w * 0.64;
  const frameWood = inBooth(new MeshStandardMaterial({ color: 0x5c2718, roughness: 0.62 }));
  const brassMat = inBooth(new MeshStandardMaterial({ color: 0xf0be3a, roughness: 0.28, metalness: 0.55 }));

  // Beveled wooden cabinet backing + perimeter molding.
  const backBox = new Mesh(new BoxGeometry(w + 0.024 * k, h + 0.024 * k, 0.018 * k), frameWood);
  backBox.position.z = -0.008 * k;
  const topTrim = new Mesh(new BoxGeometry(w + 0.032 * k, 0.012 * k, 0.024 * k), brassMat);
  topTrim.position.set(0, h / 2 + 0.008 * k, -0.002 * k);
  const botTrim = new Mesh(new BoxGeometry(w + 0.032 * k, 0.012 * k, 0.024 * k), brassMat);
  botTrim.position.set(0, -h / 2 - 0.008 * k, -0.002 * k);
  root.add(backBox, topTrim, botTrim);

  // Vintage ivory flip-counter digits canvas (zero text, pure crisp numerals).
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;

  const face = new Mesh(
    new PlaneGeometry(w * 0.92, h * 0.66),
    inBooth(new MeshBasicMaterial({ map: tex, toneMapped: false })),
  );
  face.position.set(0, h * 0.14, 0.003 * k);
  root.add(face);

  // Five real 3D glass streak bulbs + soft additive glow halos along the bottom rail.
  const bulbGeo = new SphereGeometry(0.0115 * k, 10, 8);
  const haloGeo = new PlaneGeometry(0.044 * k, 0.044 * k);
  const bulbs = [];
  const halos = [];
  for (let i = 0; i < 5; i++) {
    const bx = ((i - 2) / 2.25) * (w * 0.42);
    const by = -h * 0.30;
    const sock = new Mesh(new CylinderGeometry(0.012 * k, 0.014 * k, 0.008 * k, 10), brassMat);
    sock.rotation.x = Math.PI / 2;
    sock.position.set(bx, by, 0.002 * k);
    const bMat = inBooth(new MeshBasicMaterial({ color: 0x3a1c14, toneMapped: false }));
    const bulb = new Mesh(bulbGeo, bMat);
    bulb.position.set(bx, by, 0.009 * k);
    const hMat = inBooth(new MeshBasicMaterial({
      map: glowTex, color: 0xffe670, transparent: true, opacity: 0,
      blending: AdditiveBlending, depthWrite: false, toneMapped: false,
    }));
    const halo = new Mesh(haloGeo, hMat);
    halo.position.set(bx, by, 0.016 * k);
    root.add(sock, bulb, halo);
    bulbs.push(bulb);
    halos.push(halo);
  }

  let lastCleared = -1;
  function drawDigits(cleared) {
    if (cleared === lastCleared) return;
    lastCleared = cleared;
    ctx.fillStyle = '#381510';
    ctx.fillRect(0, 0, 256, 128);
    const digits = String(Math.min(99, cleared)).padStart(2, '0');
    for (let i = 0; i < 2; i++) {
      const bx = 24 + i * 112;
      const gr = ctx.createLinearGradient(0, 12, 0, 116);
      gr.addColorStop(0, '#fffdf5');
      gr.addColorStop(0.49, '#f7ebd4');
      gr.addColorStop(0.51, '#fffaf0');
      gr.addColorStop(1, '#e8d7b8');
      ctx.fillStyle = gr;
      ctx.fillRect(bx, 12, 96, 104);
      ctx.strokeStyle = '#996426';
      ctx.lineWidth = 4;
      ctx.strokeRect(bx, 12, 96, 104);
      ctx.fillStyle = 'rgba(40,14,8,0.22)';
      ctx.fillRect(bx, 62, 96, 4);
      ctx.fillStyle = '#cf1e32';
      ctx.font = 'bold 78px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(digits[i], bx + 48, 68);
    }
    tex.needsUpdate = true;
  }

  drawDigits(0);

  return {
    group: root,
    update(cleared, combo, t) {
      drawDigits(cleared);
      const lit = Math.min(5, combo);
      for (let i = 0; i < 5; i++) {
        const on = i < lit;
        const pulse = on ? 0.85 + 0.15 * Math.sin(t * 10 + i) : 0;
        bulbs[i].material.color.setHex(on ? 0xfff08a : 0x3b1a14);
        halos[i].material.opacity = on ? 0.72 * pulse : 0;
        halos[i].scale.setScalar(on ? 0.9 + 0.25 * pulse : 0.001);
      }
    },
  };
}

// ---- Ornate Brass Carnival Bell ----

function createBell(fit, glowTex) {
  const k = fit.k;
  const pivot = new Group();
  pivot.position.set(fit.bell.x, fit.bell.y, fit.bell.z);

  const brassMat = inBooth(new MeshStandardMaterial({ color: 0xffcc3d, roughness: 0.22, metalness: 0.68 }));
  const darkIron = inBooth(new MeshStandardMaterial({ color: 0x382820, roughness: 0.55, metalness: 0.35 }));
  const woodMat = inBooth(new MeshStandardMaterial({ color: 0x6b3218, roughness: 0.65 }));

  // Wall-mounted wood plaque + iron scroll arm holding the bell.
  const mount = new Mesh(new BoxGeometry(0.048 * k, 0.075 * k, 0.016 * k), woodMat);
  mount.position.set(0, 0.042 * k, -0.048 * k);
  const arm = new Mesh(new CylinderGeometry(0.007 * k, 0.007 * k, 0.056 * k, 8), darkIron);
  arm.rotation.x = Math.PI / 2;
  arm.position.set(0, 0.054 * k, -0.022 * k);
  const cap = new Mesh(new SphereGeometry(0.012 * k, 10, 8), brassMat);
  cap.position.set(0, 0.054 * k, 0.004 * k);
  pivot.add(mount, arm, cap);

  const pts = [
    new Vector2(0.002, 0.056),
    new Vector2(0.018, 0.054),
    new Vector2(0.032, 0.034),
    new Vector2(0.040, 0.008),
    new Vector2(0.055, -0.028),
    new Vector2(0.070, -0.046),
    new Vector2(0.064, -0.052),
    new Vector2(0.054, -0.042),
  ].map(v => v.multiplyScalar(k));

  const body = new Mesh(new LatheGeometry(pts, 22), brassMat);
  const clapper = new Mesh(new SphereGeometry(0.016 * k, 10, 8), darkIron);
  clapper.position.y = -0.048 * k;

  const hanger = new Group();
  hanger.position.y = 0.052 * k;
  body.position.y = -0.052 * k;
  clapper.position.y = -0.100 * k;
  hanger.add(body, clapper);

  const ringMat = inBooth(new MeshBasicMaterial({
    color: 0xfff282, transparent: true, opacity: 0,
    blending: AdditiveBlending, depthWrite: false, toneMapped: false,
  }));
  const ring1 = new Mesh(new TorusGeometry(0.072 * k, 0.008 * k, 6, 22), ringMat);
  ring1.position.y = -0.015 * k;
  const glow = new Mesh(
    new PlaneGeometry(0.24 * k, 0.24 * k),
    inBooth(new MeshBasicMaterial({
      map: glowTex, color: 0xffe670, transparent: true, opacity: 0,
      blending: AdditiveBlending, depthWrite: false, toneMapped: false,
    })),
  );
  glow.position.set(0, -0.01 * k, 0.02 * k);

  pivot.add(hanger, ring1, glow);

  let ringT = 0;
  return {
    group: pivot,
    ring() { ringT = 1.2; },
    update(dt) {
      if (ringT > 0) {
        ringT = Math.max(0, ringT - dt);
        hanger.rotation.z = Math.sin(ringT * 28) * 0.48 * Math.min(1, ringT);
        const u = Math.min(1, ringT / 0.85);
        ring1.material.opacity = u * 0.9;
        ring1.scale.setScalar(0.95 + (1 - u) * 1.15);
        glow.material.opacity = u * 0.7;
      } else {
        hanger.rotation.z *= Math.exp(-8 * dt);
        ring1.material.opacity = 0;
        glow.material.opacity = 0;
      }
    },
  };
}

// ---- Main Booth Builder ----

export function createBooth(root, fit) {
  const { PW, PH, k, can, R, counter, trough, shelf, booth } = fit;
  const boothGroup = new Group();
  const roomGroup = new Group();
  root.add(boothGroup, roomGroup);

  const glowTex = softGlowTex();
  const shadowTex = contactShadowTex();
  const _m = new Matrix4(), _c = new Color(), _q = new Quaternion(), _e = new Euler(), _p = new Vector3(), _s = new Vector3();

  // 1. Stencil mask (bit 0x80) at z = 0 matching the wall's rounded window.
  const maskGeo = new ShapeGeometry(roundedRectShape(PW - 0.008, PH - 0.008, 0.044), 6);
  const maskMat = new MeshBasicMaterial({
    colorWrite: false, depthWrite: false, depthTest: false,
    stencilWrite: true, stencilRef: STENCIL_BIT, stencilWriteMask: STENCIL_BIT,
    stencilFunc: AlwaysStencilFunc,
    stencilFail: ReplaceStencilOp, stencilZFail: ReplaceStencilOp, stencilZPass: ReplaceStencilOp,
  });
  const mask = new Mesh(maskGeo, maskMat);
  mask.renderOrder = -90;
  root.add(mask);

  // 2. Handcrafted Carnival Stall Interior (behind glass, stenciled).
  const bw = booth.halfW * 2, bh = booth.ceil - booth.floor, bd = -booth.back;
  const midY = (booth.ceil + booth.floor) / 2;

  const backMat = inBooth(new MeshStandardMaterial({ map: tentBackTex(), roughness: 0.76 }));
  const sideMat = inBooth(new MeshStandardMaterial({ map: tentSideTex(), roughness: 0.82 }));
  const floorMat = inBooth(new MeshStandardMaterial({ map: plankWoodTex('#5c3318', '#381d0c', '#744422', 6), roughness: 0.86 }));
  const ceilMat = inBooth(new MeshStandardMaterial({ color: 0x6e101c, roughness: 0.9 }));

  const backWall = new Mesh(new PlaneGeometry(bw, bh), backMat);
  backWall.position.set(0, midY, booth.back);
  const leftWall = new Mesh(new PlaneGeometry(bd, bh), sideMat);
  leftWall.position.set(-booth.halfW, midY, booth.back / 2);
  leftWall.rotation.y = Math.PI / 2;
  const rightWall = new Mesh(new PlaneGeometry(bd, bh), sideMat);
  rightWall.position.set(booth.halfW, midY, booth.back / 2);
  rightWall.rotation.y = -Math.PI / 2;
  const floorMesh = new Mesh(new PlaneGeometry(bw, bd), floorMat);
  floorMesh.position.set(0, booth.floor, booth.back / 2);
  floorMesh.rotation.x = -Math.PI / 2;
  const ceilMesh = new Mesh(new PlaneGeometry(bw, bd), ceilMat);
  ceilMesh.position.set(0, booth.ceil, booth.back / 2);
  ceilMesh.rotation.x = Math.PI / 2;
  boothGroup.add(backWall, leftWall, rightWall, floorMesh, ceilMesh);

  // Framed barber-pole wooden proscenium posts on left & right inside edges.
  const poleMat = inBooth(new MeshStandardMaterial({ map: barberPoleTex(), roughness: 0.45 }));
  const brassMat = inBooth(new MeshStandardMaterial({ color: 0xf2bf3d, roughness: 0.28, metalness: 0.58 }));
  const poleR = 0.022 * k;
  const poleGeo = new CylinderGeometry(poleR, poleR * 1.08, PH * 1.04, 14);
  const capGeo = new CylinderGeometry(poleR * 1.35, poleR * 1.35, 0.022 * k, 14);
  for (const sx of [-1, 1]) {
    const px = sx * (PW / 2 - poleR * 0.65);
    const pole = new Mesh(poleGeo, poleMat);
    pole.position.set(px, 0, -0.032);
    const topCap = new Mesh(capGeo, brassMat);
    topCap.position.set(px, PH / 2 - 0.025 * k, -0.032);
    boothGroup.add(pole, topCap);
  }

  // Layered scalloped carnival awning valance + sloped red/cream canopy roof lip.
  const valH = 0.105 * k;
  const valance = new Mesh(
    new PlaneGeometry(PW * 1.04, valH),
    inBooth(new MeshBasicMaterial({ map: scallopedValanceTex(), transparent: true, side: DoubleSide, toneMapped: false })),
  );
  valance.position.set(0, PH / 2 - valH * 0.45, -0.028);
  const canopy = new Mesh(
    new PlaneGeometry(PW * 1.08, 0.14 * k),
    inBooth(new MeshStandardMaterial({ map: tentSideTex(), roughness: 0.72, side: DoubleSide })),
  );
  canopy.position.set(0, PH / 2 + 0.01 * k, -0.09 * k);
  canopy.rotation.x = 0.55;
  boothGroup.add(valance, canopy);

  // Warm glowing carnival marquee bulbs + soft additive golden halos (2 InstancedMeshes).
  const BULB_N = 12;
  const bulbs = new InstancedMesh(
    new SphereGeometry(0.011 * k, 10, 8),
    inBooth(new MeshBasicMaterial({ color: 0xffffff, toneMapped: false })),
    BULB_N,
  );
  const bulbHalos = new InstancedMesh(
    new PlaneGeometry(0.056 * k, 0.056 * k),
    inBooth(new MeshBasicMaterial({
      map: glowTex, color: 0xffdf7a, transparent: true, opacity: 0.55,
      blending: AdditiveBlending, depthWrite: false, toneMapped: false,
    })),
    BULB_N,
  );
  for (let i = 0; i < BULB_N; i++) {
    const bx = ((i + 0.5) / BULB_N - 0.5) * (PW * 0.90);
    const by = PH / 2 - 0.022 * k;
    _m.makeTranslation(bx, by, -0.022);
    bulbs.setMatrixAt(i, _m);
    bulbs.setColorAt(i, _c.setHex(0xfff0a8));
    _m.makeTranslation(bx, by, -0.018);
    bulbHalos.setMatrixAt(i, _m);
    bulbHalos.setColorAt(i, _c.setHex(0xffd966));
  }
  bulbs.instanceMatrix.needsUpdate = true; bulbs.instanceColor.needsUpdate = true;
  bulbHalos.instanceMatrix.needsUpdate = true; bulbHalos.instanceColor.needsUpdate = true;
  boothGroup.add(bulbs, bulbHalos);

  // Real 3D draped pennant bunting inside the booth for crisp stereo parallax!
  const BUNT_N = 11;
  const buntZ = shelf.z * 0.62;
  const buntSpan = PW * 1.18;
  const buntY0 = PH / 2 - 0.05 * k;
  const buntSag = 0.085 * k;
  const buntGeo = new ConeGeometry(0.032 * k, 0.072 * k, 3);
  const buntMesh = new InstancedMesh(
    buntGeo,
    inBooth(new MeshStandardMaterial({ color: 0xffffff, roughness: 0.62 })),
    BUNT_N,
  );
  const buntCols = [0xff3b4e, 0xffd23f, 0x2ec4ff, 0x38d97c, 0xff8a24, 0xb66bff];
  for (let i = 0; i < BUNT_N; i++) {
    const u = (i + 0.5) / BUNT_N;
    const x = (u - 0.5) * buntSpan;
    const y = buntY0 - 4 * u * (1 - u) * buntSag;
    const slope = -4 * (1 - 2 * u) * buntSag / buntSpan;
    _q.setFromEuler(_e.set(Math.PI, 0, Math.atan(slope)));
    _m.compose(_p.set(x, y - 0.03 * k, buntZ), _q, _s.set(1, 1, 0.14));
    buntMesh.setMatrixAt(i, _m);
    buntMesh.setColorAt(i, _c.setHex(buntCols[i % buntCols.length]));
  }
  buntMesh.instanceMatrix.needsUpdate = true; buntMesh.instanceColor.needsUpdate = true;
  boothGroup.add(buntMesh);

  // 3. Sculpted Raised Wooden Shelf (slides with S.shelfX and recoils on hits).
  const shelfGroup = new Group();
  shelfGroup.position.set(0, shelf.y, shelf.z);
  const shelfWoodMat = inBooth(new MeshStandardMaterial({ map: plankWoodTex('#cf843d', '#944f1a', '#e8aa62', 3), roughness: 0.48 }));
  const shelfTrimMat = inBooth(new MeshStandardMaterial({ color: 0xcf1f32, roughness: 0.42 }));
  const darkSlotMat = inBooth(new MeshStandardMaterial({ color: 0x24100a, roughness: 0.92 }));

  const plank = new Mesh(new BoxGeometry(shelf.w, shelf.thick, shelf.depth), shelfWoodMat);
  plank.position.y = -shelf.thick / 2;
  const frontLip = new Mesh(new BoxGeometry(shelf.w + 0.016, shelf.thick * 0.48, 0.016), shelfTrimMat);
  frontLip.position.set(0, -shelf.thick * 0.48, shelf.depth / 2 + 0.006);
  const goldStrip = new Mesh(new BoxGeometry(shelf.w + 0.02, 0.009 * k, 0.018), brassMat);
  goldStrip.position.set(0, -shelf.thick * 0.18, shelf.depth / 2 + 0.007);
  const underCabinet = new Mesh(new BoxGeometry(shelf.w * 0.94, 0.19 * k, shelf.depth * 0.84), darkSlotMat);
  underCabinet.position.set(0, -shelf.thick - 0.095 * k, 0);

  // Twin brass slide roller brackets under the shelf.
  const bracketGeo = new CylinderGeometry(0.018 * k, 0.018 * k, 0.036 * k, 12);
  for (const bx of [-shelf.w * 0.34, shelf.w * 0.34]) {
    const br = new Mesh(bracketGeo, brassMat);
    br.rotation.z = Math.PI / 2;
    br.position.set(bx, -shelf.thick - 0.026 * k, 0);
    shelfGroup.add(br);
  }
  shelfGroup.add(plank, frontLip, goldStrip, underCabinet);
  boothGroup.add(shelfGroup);

  // Gleaming brass slide rail spanning the booth beneath the shelf.
  const rail = new Mesh(new CylinderGeometry(0.011 * k, 0.011 * k, bw * 0.8, 12), brassMat);
  rail.rotation.z = Math.PI / 2;
  rail.position.set(0, shelf.y - shelf.thick - 0.026 * k, shelf.z);
  boothGroup.add(rail);

  // Diegetic Score Plaque + Ornate Brass Bell.
  const board = createScoreBoard(fit, glowTex);
  const bell = createBell(fit, glowTex);
  boothGroup.add(board.group, bell.group);

  // 4. Handcrafted Chest-Height Counter & Tufted Velvet Ball Trough (room-side, NO stencil!).
  const counterWoodMat = new MeshStandardMaterial({ map: plankWoodTex('#cf853e', '#94521c', '#e6a860', 4), roughness: 0.46 });
  const counterEdgeMat = new MeshStandardMaterial({ color: 0x7c3e18, roughness: 0.52 });
  const roomBrassMat = new MeshStandardMaterial({ color: 0xf2bf3d, roughness: 0.28, metalness: 0.58 });
  const apronMat = new MeshStandardMaterial({ map: counterApronTex(), roughness: 0.68 });
  const velvetMat = new MeshStandardMaterial({ map: tuftedVelvetTex(), roughness: 0.92 });

  const cTop = new Mesh(new BoxGeometry(counter.w, counter.thick, counter.front + 0.02), counterWoodMat);
  cTop.position.set(counter.x, counter.top - counter.thick / 2, counter.front / 2);
  const cFrontTrim = new Mesh(new BoxGeometry(counter.w + 0.012, 0.014, 0.014), roomBrassMat);
  cFrontTrim.position.set(counter.x, counter.top - counter.thick * 0.22, counter.front + 0.008);
  const cBackTrim = new Mesh(new BoxGeometry(counter.w + 0.01, 0.018, 0.018), counterEdgeMat);
  cBackTrim.position.set(counter.x, counter.top + 0.006, 0.006);

  const skirtH = Math.min(0.30 * k, Math.max(0.14, counter.top - fit.floor));
  const cSkirt = new Mesh(new BoxGeometry(counter.w - 0.024, skirtH, counter.front - 0.03), apronMat);
  cSkirt.position.set(counter.x, counter.top - counter.thick - skirtH / 2, (counter.front - 0.03) / 2);
  roomGroup.add(cTop, cFrontTrim, cBackTrim, cSkirt);

  // Sculpted wooden ball trough with tufted crimson velvet bed & brass corner plates.
  const troughDepth = R * 2.45;
  const lipH = R * 0.84;
  const tGroup = new Group();
  tGroup.position.set(trough.x, counter.top, trough.z);

  const tBed = new Mesh(new BoxGeometry(trough.len, 0.009, troughDepth), velvetMat);
  tBed.position.y = 0.0045;
  const tFront = new Mesh(new BoxGeometry(trough.len + 0.028, lipH, 0.017), counterEdgeMat);
  tFront.position.set(0, lipH / 2, troughDepth / 2);
  const tBack = new Mesh(new BoxGeometry(trough.len + 0.028, lipH * 0.9, 0.015), counterEdgeMat);
  tBack.position.set(0, lipH * 0.45, -troughDepth / 2);
  const tLeft = new Mesh(new BoxGeometry(0.018, lipH, troughDepth + 0.018), counterEdgeMat);
  tLeft.position.set(-trough.len / 2 - 0.005, lipH / 2, 0);
  const tRight = new Mesh(new BoxGeometry(0.018, lipH, troughDepth + 0.018), counterEdgeMat);
  tRight.position.set(trough.len / 2 + 0.005, lipH / 2, 0);
  // Brass rail accents along the front edge of the trough.
  const tBrass = new Mesh(new BoxGeometry(trough.len + 0.032, 0.007, 0.007), roomBrassMat);
  tBrass.position.set(0, lipH - 0.003, troughDepth / 2 + 0.008);
  tGroup.add(tBed, tFront, tBack, tLeft, tRight, tBrass);
  roomGroup.add(tGroup);

  // Baked soft contact shadows & warm hand-proximity invitation rings under the 3 trough balls.
  const slotShadowGeo = new PlaneGeometry(R * 2.1, R * 2.1);
  const slotShadowMat = new MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.72, depthWrite: false });
  const slotRingGeo = new TorusGeometry(R * 1.15, 0.0045, 6, 22);
  const slotShadows = [];
  const slotRings = [];
  for (let i = 0; i < trough.slots.length; i++) {
    const sx = trough.slots[i];
    const sh = new Mesh(slotShadowGeo, slotShadowMat);
    sh.rotation.x = -Math.PI / 2;
    sh.position.set(sx, counter.top + 0.010, trough.z);
    const rg = new Mesh(slotRingGeo, new MeshBasicMaterial({
      color: 0xffe478, transparent: true, opacity: 0,
      blending: AdditiveBlending, depthWrite: false, toneMapped: false,
    }));
    rg.rotation.x = Math.PI / 2;
    rg.position.set(sx, counter.top + 0.013, trough.z);
    roomGroup.add(sh, rg);
    slotShadows.push(sh);
    slotRings.push(rg);
  }

  // 5. Sculpted Studio-Quality Cans (inside booth, stenciled).
  const MAX_CANS = 48;
  const canRimGeo = createCanRimGeometry(can.r, can.h);
  const canLabelGeo = createCanLabelGeometry(can.r, can.h);
  const heavyCanGeo = createHeavyCanGeometry(can.r, can.h);
  const starGeo = createStarBadgeGeometry(can.r * 0.62, can.r * 0.27, 0.0045);

  const makePool = (geo, mat, max, parent = boothGroup, colored = true) => {
    const im = new InstancedMesh(geo, mat, max);
    im.frustumCulled = false;
    im.count = 0;
    im.instanceMatrix.setUsage(DynamicDrawUsage);
    if (colored) {
      im.setColorAt(0, _c.setHex(0xffffff));
      im.instanceColor.setUsage(DynamicDrawUsage);
    }
    parent.add(im);
    return im;
  };

  // Normal tin cans = metallic silver rolled-rim body (untinted) + bright vintage circus label sleeve!
  const normalRims = makePool(
    canRimGeo,
    inBooth(new MeshStandardMaterial({ map: brushedTinTex(), roughness: 0.24, metalness: 0.72 })),
    MAX_CANS, boothGroup, false,
  );
  const normalLabels = makePool(
    canLabelGeo,
    inBooth(new MeshStandardMaterial({ map: vintageCanLabelTex(), roughness: 0.38, metalness: 0.08 })),
    MAX_CANS, boothGroup, true,
  );
  // Gold Star cans = 24k gleaming lathe can + 3D front/back star crest + soft warm shimmer halo!
  const goldCans = makePool(
    canRimGeo,
    inBooth(new MeshStandardMaterial({ map: goldStarCanTex(), roughness: 0.2, metalness: 0.65 })),
    MAX_CANS, boothGroup, false,
  );
  const goldStars = makePool(
    starGeo,
    inBooth(new MeshStandardMaterial({ color: 0xfff8c8, emissive: 0x5c3a00, roughness: 0.22, metalness: 0.45 })),
    MAX_CANS * 2, boothGroup, false,
  );
  const goldHalos = makePool(
    new PlaneGeometry(can.h * 1.85, can.h * 1.85),
    inBooth(new MeshBasicMaterial({
      map: glowTex, color: 0xffe46b, transparent: true, opacity: 0.45,
      blending: AdditiveBlending, depthWrite: false, toneMapped: false,
    })),
    12, boothGroup, false,
  );
  // Heavy Striped cans = reinforced flanged gunmetal + hazard enamel!
  const heavyCans = makePool(
    heavyCanGeo,
    inBooth(new MeshStandardMaterial({ map: heavyStripedCanTex(), roughness: 0.42, metalness: 0.42 })),
    MAX_CANS, boothGroup, false,
  );

  // Grounded contact shadows right under stacked cans resting on the wooden shelf!
  const canShadows = makePool(
    new PlaneGeometry(can.r * 2.55, can.r * 2.55),
    inBooth(new MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.68, depthWrite: false })),
    MAX_CANS, boothGroup, false,
  );

  // 6. Vivid Stitched Cream-and-Color Carnival Balls (4 stock materials -> zero dark tint muddiness!).
  const MAX_BALLS = 12;
  const ballGeo = new SphereGeometry(R, 20, 16);
  const roomBallPools = new Map();
  const boothBallPools = new Map();
  for (const hex of BALL_COLORS) {
    const tex = carnivalBallTex(hex);
    roomBallPools.set(hex, makePool(ballGeo, new MeshStandardMaterial({ map: tex, roughness: 0.42, metalness: 0.04 }), MAX_BALLS, roomGroup, false));
    boothBallPools.set(hex, makePool(ballGeo, inBooth(new MeshStandardMaterial({ map: tex, roughness: 0.42, metalness: 0.04 })), MAX_BALLS, boothGroup, false));
  }

  // 7. Pooled VFX: dust puffs, tumbling confetti, 3D gold sparkle stars, and impact flash rings.
  const DUST_N = 64, CONF_N = 120, SPARK_N = 48, RING_N = 14;
  const dust = Array.from({ length: DUST_N }, () => ({ life: 0, max: 1 }));
  const conf = Array.from({ length: CONF_N }, () => ({ life: 0, max: 1 }));
  const sparks = Array.from({ length: SPARK_N }, () => ({ life: 0, max: 1 }));
  const rings = Array.from({ length: RING_N }, () => ({ life: 0, max: 0.25 }));
  let dustI = 0, confI = 0, sparkI = 0, ringI = 0;

  const dustMesh = makePool(
    new SphereGeometry(0.02 * k, 8, 6),
    inBooth(new MeshBasicMaterial({ color: 0xfff2dc, transparent: true, opacity: 0.52, depthWrite: false })),
    DUST_N, boothGroup, false,
  );
  const confMesh = makePool(
    new PlaneGeometry(0.023 * k, 0.015 * k),
    inBooth(new MeshBasicMaterial({ color: 0xffffff, side: DoubleSide, toneMapped: false })),
    CONF_N, boothGroup, true,
  );
  const sparkMesh = makePool(
    starGeo,
    inBooth(new MeshBasicMaterial({ color: 0xfff080, toneMapped: false })),
    SPARK_N, boothGroup, false,
  );
  const ringMesh = makePool(
    new TorusGeometry(0.06 * k, 0.0085 * k, 6, 20),
    inBooth(new MeshBasicMaterial({
      color: 0xfff4a8, transparent: true, opacity: 0.88,
      blending: AdditiveBlending, depthWrite: false, toneMapped: false,
    })),
    RING_N, boothGroup, false,
  );

  function spawnDust(x, y, z, n = 6, spread = 0.55) {
    for (let i = 0; i < n; i++) {
      const p = dust[dustI++ % DUST_N];
      const a = Math.random() * Math.PI * 2;
      const sp = (0.2 + Math.random() * 0.8) * spread;
      p.x = x; p.y = y; p.z = z;
      p.vx = Math.cos(a) * sp; p.vy = 0.25 + Math.random() * 0.55; p.vz = Math.sin(a) * sp * 0.6;
      p.max = 0.36 + Math.random() * 0.36; p.life = p.max;
      p.size = 0.6 + Math.random() * 0.95;
    }
  }

  function spawnConfetti(x, y, z, n = 30, spread = 1.35) {
    for (let i = 0; i < n; i++) {
      const p = conf[confI++ % CONF_N];
      const a = Math.random() * Math.PI * 2;
      const sp = (0.35 + Math.random() * 0.9) * spread;
      p.x = x; p.y = y; p.z = z;
      p.vx = Math.cos(a) * sp; p.vy = 0.7 + Math.random() * 1.2; p.vz = (Math.random() - 0.5) * spread * 0.7;
      p.rx = Math.random() * 6; p.ry = Math.random() * 6; p.rz = Math.random() * 6;
      p.wx = (Math.random() - 0.5) * 14; p.wy = (Math.random() - 0.5) * 14;
      p.max = 0.8 + Math.random() * 0.75; p.life = p.max;
      p.color = RAINBOW[(i + confI) % RAINBOW.length];
    }
    const sn = Math.min(14, Math.ceil(n * 0.35));
    for (let i = 0; i < sn; i++) {
      const s = sparks[sparkI++ % SPARK_N];
      const a = Math.random() * Math.PI * 2;
      const sp = (0.4 + Math.random() * 0.8) * spread;
      s.x = x; s.y = y; s.z = z;
      s.vx = Math.cos(a) * sp; s.vy = 0.5 + Math.random() * 1.0; s.vz = (Math.random() - 0.5) * 0.6;
      s.rx = Math.random() * 6; s.ry = Math.random() * 6;
      s.max = 0.65 + Math.random() * 0.5; s.life = s.max;
    }
  }

  function spawnRing(x, y, z) {
    const r = rings[ringI++ % RING_N];
    r.x = x; r.y = y; r.z = z; r.max = 0.24; r.life = r.max;
  }

  const _off = new Vector3();
  const _m2 = new Matrix4();
  const _qStar = new Quaternion();

  function pushCanPose(c, t) {
    const wob = c.wobble > 0 ? Math.sin(t * 42 + c.id) * 0.095 * c.wobble : 0;
    const pulse = c.kind === 'gold' && c.mode === 'stacked' ? 1 + 0.04 * Math.sin(t * 6.5 + c.id) : 1;
    _q.setFromEuler(_e.set(c.rx + wob * 0.5, c.ry, c.rz + wob, 'YXZ'));
    _m.compose(_p.set(c.x, c.y, c.z), _q, _s.setScalar(c.scale * pulse));

    if (c.kind === 'gold') {
      if (goldCans.count < MAX_CANS) goldCans.setMatrixAt(goldCans.count++, _m);
      // Embossed gleaming 3D star badge on front of the gold can!
      if (goldStars.count < MAX_CANS * 2) {
        _off.set(0, 0, can.r * 1.04).applyQuaternion(_q).add(_p);
        _qStar.copy(_q);
        _m2.compose(_off, _qStar, _s.setScalar(c.scale * pulse));
        goldStars.setMatrixAt(goldStars.count++, _m2);
      }
      if (c.mode === 'stacked' && goldHalos.count < 12) {
        const hs = 0.92 + 0.14 * Math.sin(t * 5.2 + c.id);
        _m2.compose(_p.set(c.x, c.y, c.z - can.r * 0.2), _q.identity(), _s.setScalar(hs));
        goldHalos.setMatrixAt(goldHalos.count++, _m2);
      }
    } else if (c.kind === 'heavy') {
      if (heavyCans.count < MAX_CANS) heavyCans.setMatrixAt(heavyCans.count++, _m);
    } else {
      if (normalRims.count < MAX_CANS) normalRims.setMatrixAt(normalRims.count++, _m);
      if (normalLabels.count < MAX_CANS) {
        normalLabels.setMatrixAt(normalLabels.count, _m);
        normalLabels.setColorAt(normalLabels.count, _c.setHex(c.color));
        normalLabels.count++;
      }
    }

    // Contact shadow right on the shelf under bottom-row stacked cans.
    if (c.mode === 'stacked' && c.row === 0 && canShadows.count < MAX_CANS) {
      _q.setFromEuler(_e.set(-Math.PI / 2, 0, 0));
      _m2.compose(_p.set(c.x, shelf.y + 0.002 + simRecoilY, c.z), _q, _s.setScalar(1));
      canShadows.setMatrixAt(canShadows.count++, _m2);
    }
  }

  let simRecoilY = 0;

  function pushBall(pools, x, y, z, rx, ry, rz, sc, colorHex) {
    if (sc <= 0.001) return;
    const pool = pools.get(colorHex) ?? pools.get(BALL_COLORS[0]);
    if (!pool || pool.count >= MAX_BALLS) return;
    _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ'));
    _m.compose(_p.set(x, y, z), _q, _s.setScalar(sc));
    pool.setMatrixAt(pool.count++, _m);
  }

  function update(dt, t, simState, handState, nearHandPos = []) {
    simRecoilY = simState.recoil * 0.16;
    shelfGroup.position.set(simState.shelfX, shelf.y + simRecoilY, shelf.z + simState.recoil * 0.24);
    shelfGroup.rotation.x = simState.recoil * 0.6;

    // Warm chasing carnival marquee bulbs & halos.
    const cheering = simState.phase === 'cheer';
    for (let i = 0; i < BULB_N; i++) {
      const wave = cheering
        ? (Math.sin(t * 24 + i * 1.1) > 0 ? 1 : 0.35)
        : 0.74 + 0.26 * Math.sin(t * 3.4 + i * 0.85);
      _c.setRGB(1.0 * wave, (cheering ? 0.94 : 0.88) * wave, 0.52 * wave);
      bulbs.setColorAt(i, _c);
      _c.setRGB(1.0 * wave, 0.84 * wave, 0.36 * wave);
      bulbHalos.setColorAt(i, _c);
    }
    bulbs.instanceColor.needsUpdate = true;
    bulbHalos.instanceColor.needsUpdate = true;

    // Score plaque (with 3D glowing streak bulbs) + carnival bell.
    const activeCombo = simState.time - simState.comboT < 1.8 ? simState.combo : 0;
    board.update(simState.cleared, activeCombo, t);
    bell.update(dt);

    // Cans + grounded shelf contact shadows.
    normalRims.count = 0; normalLabels.count = 0;
    goldCans.count = 0; goldStars.count = 0; goldHalos.count = 0;
    heavyCans.count = 0; canShadows.count = 0;

    for (const list of [simState.cans, simState.debris]) {
      for (const c of list) {
        if (c.mode === 'gone' || c.scale <= 0.001) continue;
        pushCanPose(c, t);
      }
    }
    for (const p of [normalRims, normalLabels, goldCans, goldStars, goldHalos, heavyCans, canShadows]) {
      if (p.count) p.instanceMatrix.needsUpdate = true;
    }
    if (normalLabels.count) normalLabels.instanceColor.needsUpdate = true;

    // Vivid stitched striped carnival balls + trough shadows + proximity invite rings!
    for (const p of roomBallPools.values()) p.count = 0;
    for (const p of boothBallPools.values()) p.count = 0;

    for (let i = 0; i < handState.slots.length; i++) {
      const s = handState.slots[i];
      const pop = clamp(s.age, 0, 1);
      const bob = Math.sin(t * 2.8 + i * 1.7) * 0.0022;
      pushBall(roomBallPools, s.x, s.y + bob, s.z, 0.25, s.spin + t * 0.42, 0.18, pop, s.color);
      slotShadows[i].scale.setScalar(Math.max(0.001, pop));

      // Gentle golden invitation ring when a hand reaches near this ball!
      let minD = Infinity;
      for (const hp of nearHandPos) {
        const d = Math.hypot(hp.x - s.x, hp.y - s.y, hp.z - s.z);
        if (d < minD) minD = d;
      }
      const near = pop >= 0.5 && minD < 0.24 ? clamp((0.24 - minD) / 0.14, 0, 1) : 0;
      slotRings[i].material.opacity = near * (0.55 + 0.25 * Math.sin(t * 9 + i));
      slotRings[i].scale.setScalar(0.95 + near * 0.14);
    }
    for (const hold of handState.held.values()) {
      pushBall(roomBallPools, hold.x, hold.y, hold.z, 0.35, t * 1.4, 0.2, 1.0, hold.color);
    }
    for (const b of simState.balls) {
      const pools = b.z < -0.02 ? boothBallPools : roomBallPools;
      pushBall(pools, b.x, b.y, b.z, b.rx, 0.3, b.rz, b.scale, b.color);
    }
    for (const p of [...roomBallPools.values(), ...boothBallPools.values()]) {
      if (p.count) p.instanceMatrix.needsUpdate = true;
    }

    // Dust puffs.
    dustMesh.count = 0;
    for (const p of dust) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) continue;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      p.vx *= Math.exp(-3 * dt); p.vy *= Math.exp(-2 * dt);
      const u = 1 - p.life / p.max;
      const sc = p.size * (0.45 + u * 1.15) * (1 - u * 0.85);
      _m.compose(_p.set(p.x, p.y, p.z), _q.identity(), _s.setScalar(Math.max(0.001, sc)));
      dustMesh.setMatrixAt(dustMesh.count++, _m);
    }
    if (dustMesh.count) dustMesh.instanceMatrix.needsUpdate = true;

    // Rainbow confetti tiles.
    confMesh.count = 0;
    for (const p of conf) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) continue;
      p.vy -= 2.6 * dt;
      p.vx *= Math.exp(-1.5 * dt); p.vz *= Math.exp(-1.5 * dt);
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      p.rx += p.wx * dt; p.ry += p.wy * dt;
      const sc = Math.min(1, (p.life / p.max) * 2.5);
      _q.setFromEuler(_e.set(p.rx, p.ry, p.rz));
      _m.compose(_p.set(p.x, p.y, p.z), _q, _s.setScalar(Math.max(0.001, sc)));
      confMesh.setMatrixAt(confMesh.count, _m);
      confMesh.setColorAt(confMesh.count, _c.setHex(p.color));
      confMesh.count++;
    }
    if (confMesh.count) { confMesh.instanceMatrix.needsUpdate = true; confMesh.instanceColor.needsUpdate = true; }

    // 3D golden sparkle stars.
    sparkMesh.count = 0;
    for (const s of sparks) {
      if (s.life <= 0) continue;
      s.life -= dt;
      if (s.life <= 0) continue;
      s.vy -= 2.0 * dt;
      s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
      s.rx += 6 * dt; s.ry += 8 * dt;
      const sc = 0.65 * Math.min(1, (s.life / s.max) * 2.2);
      _q.setFromEuler(_e.set(s.rx, s.ry, 0));
      _m.compose(_p.set(s.x, s.y, s.z), _q, _s.setScalar(Math.max(0.001, sc)));
      sparkMesh.setMatrixAt(sparkMesh.count++, _m);
    }
    if (sparkMesh.count) sparkMesh.instanceMatrix.needsUpdate = true;

    // Impact shock rings.
    ringMesh.count = 0;
    for (const r of rings) {
      if (r.life <= 0) continue;
      r.life -= dt;
      if (r.life <= 0) continue;
      const u = 1 - r.life / r.max;
      const sc = (0.35 + u * 1.55) * (1 - u * 0.2);
      _m.compose(_p.set(r.x, r.y, r.z), _q.identity(), _s.setScalar(Math.max(0.001, sc)));
      ringMesh.setMatrixAt(ringMesh.count++, _m);
    }
    if (ringMesh.count) ringMesh.instanceMatrix.needsUpdate = true;
  }

  return {
    update,
    dust: spawnDust,
    confetti: spawnConfetti,
    ring: spawnRing,
    ringBell: () => bell.ring(),
  };
}

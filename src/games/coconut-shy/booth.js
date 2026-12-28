// 3D Carnival Coconut Shy booth, rippling striped canvas curtain, oak counter
// with 5 chunky tan wooden balls, 5 turned-wood posts with shallow cups,
// fuzzy brown coconuts with expressive blinking/glancing cartoon eyes,
// striped tin helmets, golden crown coconuts, diegetic top booth sign with
// numeric score/streak & 5 remaining-coconut indicator lights, brass bell,
// and zero-allocation pooled VFX.
// Uses stencil bit 0x80 behind the glass; zero shadow maps, zero transmission,
// zero post-processing bloom.
import {
  Group, Mesh, InstancedMesh, ShapeGeometry, PlaneGeometry, BoxGeometry,
  CylinderGeometry, SphereGeometry, TorusGeometry, LatheGeometry, ConeGeometry,
  CircleGeometry,
  MeshStandardMaterial, MeshBasicMaterial, CanvasTexture, SRGBColorSpace,
  DoubleSide, AdditiveBlending, DynamicDrawUsage,
  Color, Matrix4, Quaternion, Euler, Vector2, Vector3,
  AlwaysStencilFunc, EqualStencilFunc, ReplaceStencilOp, KeepStencilOp,
} from 'three';
import { clamp, POST_COUNT } from './layout.js';
import { MAX_BALLS, MAX_CURTAIN_IMPACTS } from './sim.js';
import { RAINBOW } from '../kit.js';
import {
  roundedRectShape, drawStar,
  createPostGeometry, createCoconutGeometry, createHelmetGeometry,
  createCrownGeometry, createStarGeometry,
  curtainTex, sideWallTex, scallopedValanceTex, barberPoleTex,
  plankWoodTex, counterApronTex, turnedWoodTex, woodenBallTex,
  coconutHuskTex, goldCoconutTex, helmetTex, contactShadowTex, softGlowTex,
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

// ---- Diegetic Top Booth Sign (numeric score + streak + 5 remaining-coconut lights) ----

function createTopSign(fit, glowTex) {
  const { sign, k } = fit;
  const root = new Group();
  root.position.set(sign.x, sign.y, sign.z);

  const w = sign.w, h = sign.h;
  const frameMat = inBooth(new MeshStandardMaterial({ color: 0x611420, roughness: 0.55 }));
  const brassMat = inBooth(new MeshStandardMaterial({ color: 0xf4c23e, roughness: 0.26, metalness: 0.58 }));

  // Beveled carnival signboard backing & brass cornice bars.
  const backing = new Mesh(new BoxGeometry(w + 0.024 * k, h + 0.022 * k, 0.018 * k), frameMat);
  backing.position.z = -0.01 * k;
  const topBar = new Mesh(new BoxGeometry(w + 0.036 * k, 0.011 * k, 0.024 * k), brassMat);
  topBar.position.set(0, h / 2 + 0.008 * k, -0.004 * k);
  const botBar = new Mesh(new BoxGeometry(w + 0.036 * k, 0.011 * k, 0.024 * k), brassMat);
  botBar.position.set(0, -h / 2 - 0.008 * k, -0.004 * k);
  root.add(backing, topBar, botBar);

  // Pure numeric score + streak face (zero text instructions).
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;

  const face = new Mesh(
    new PlaneGeometry(w * 0.94, h * 0.64),
    inBooth(new MeshBasicMaterial({ map: tex, toneMapped: false })),
  );
  face.position.set(0, h * 0.16, 0.003 * k);
  root.add(face);

  // 5 real 3D indicator lights along the bottom rail showing remaining coconuts in the current wave!
  const sockGeo = new CylinderGeometry(0.011 * k, 0.013 * k, 0.007 * k, 10);
  const bulbGeo = new SphereGeometry(0.0105 * k, 10, 8);
  const haloGeo = new PlaneGeometry(0.044 * k, 0.044 * k);
  const bulbs = [];
  const halos = [];
  for (let i = 0; i < POST_COUNT; i++) {
    const bx = ((i - 2) / 2.2) * (w * 0.42);
    const by = -h * 0.30;
    const sock = new Mesh(sockGeo, brassMat);
    sock.rotation.x = Math.PI / 2;
    sock.position.set(bx, by, 0.002 * k);
    const bMat = inBooth(new MeshBasicMaterial({ color: 0xffe97a, toneMapped: false }));
    const bulb = new Mesh(bulbGeo, bMat);
    bulb.position.set(bx, by, 0.009 * k);
    const hMat = inBooth(new MeshBasicMaterial({
      map: glowTex, color: 0xffdf68, transparent: true, opacity: 0.6,
      blending: AdditiveBlending, depthWrite: false, toneMapped: false,
    }));
    const halo = new Mesh(haloGeo, hMat);
    halo.position.set(bx, by, 0.016 * k);
    root.add(sock, bulb, halo);
    bulbs.push(bulb);
    halos.push(halo);
  }

  let lastScore = -1;
  let lastStreak = -1;

  function drawPanel(score, streak) {
    if (score === lastScore && streak === lastStreak) return;
    lastScore = score;
    lastStreak = streak;

    // Warm deep carnival crimson panel background.
    const bg = ctx.createLinearGradient(0, 0, 0, 128);
    bg.addColorStop(0, '#5a0e22');
    bg.addColorStop(1, '#310712');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 128);

    // Subtle brass divider between Score (left) and Streak (right).
    ctx.fillStyle = '#e5b038';
    ctx.fillRect(284, 14, 4, 100);

    // Left: Golden Star badge + crisp numeric Score (000..999).
    ctx.fillStyle = '#ffd54a';
    ctx.strokeStyle = '#995b00';
    ctx.lineWidth = 3;
    drawStar(ctx, 52, 64, 30, 13, 5);
    ctx.fill();
    ctx.stroke();

    const scoreStr = String(Math.min(999, score)).padStart(3, '0');
    for (let i = 0; i < 3; i++) {
      const bx = 98 + i * 58;
      const cg = ctx.createLinearGradient(0, 14, 0, 114);
      cg.addColorStop(0, '#fffdf5');
      cg.addColorStop(0.5, '#f6e8ce');
      cg.addColorStop(1, '#e6d3b2');
      ctx.fillStyle = cg;
      ctx.fillRect(bx, 14, 50, 100);
      ctx.strokeStyle = '#9e6820';
      ctx.lineWidth = 3;
      ctx.strokeRect(bx, 14, 50, 100);
      ctx.fillStyle = 'rgba(40,12,8,0.18)';
      ctx.fillRect(bx, 62, 50, 3);
      ctx.fillStyle = '#cc1b30';
      ctx.font = '900 72px "Arial Rounded MT Bold", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(scoreStr[i], bx + 25, 67);
    }

    // Right: Warm carnival flame/bolt badge + crisp numeric Streak (×0..×99).
    const hot = streak >= 3;
    ctx.fillStyle = hot ? '#ff7a1a' : '#e6a532';
    ctx.beginPath();
    ctx.moveTo(334, 24);
    ctx.quadraticCurveTo(364, 52, 354, 86);
    ctx.quadraticCurveTo(346, 106, 334, 106);
    ctx.quadraticCurveTo(320, 106, 314, 86);
    ctx.quadraticCurveTo(304, 54, 334, 24);
    ctx.fill();
    ctx.fillStyle = '#fff199';
    ctx.beginPath();
    ctx.moveTo(334, 48);
    ctx.quadraticCurveTo(348, 66, 342, 88);
    ctx.quadraticCurveTo(334, 98, 326, 88);
    ctx.quadraticCurveTo(320, 66, 334, 48);
    ctx.fill();

    ctx.fillStyle = hot ? '#ffe66d' : '#fff2d2';
    ctx.font = '900 70px "Arial Rounded MT Bold", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`×${Math.min(99, streak)}`, 368, 68);

    tex.needsUpdate = true;
  }

  drawPanel(0, 0);

  return {
    group: root,
    update(score, streak, posts, clearing, t) {
      drawPanel(score, streak);
      for (let i = 0; i < POST_COUNT; i++) {
        const p = posts[i];
        const up = p.mode === 'standing' || p.mode === 'rising' || p.mode === 'wobble';
        if (clearing) {
          const flash = Math.sin(t * 26 + i * 1.2) > 0 ? 1 : 0.35;
          bulbs[i].material.color.setRGB(1.0 * flash, 0.94 * flash, 0.45 * flash);
          halos[i].material.opacity = 0.85 * flash;
          halos[i].scale.setScalar(1.05 + 0.25 * flash);
        } else if (up) {
          const pulse = 0.86 + 0.14 * Math.sin(t * 5.2 + i * 0.9);
          const colHex = p.kind === 'gold' ? 0xffe44d : p.helmet ? 0x6ec6ff : 0xfff099;
          bulbs[i].material.color.setHex(colHex);
          halos[i].material.color.setHex(colHex);
          halos[i].material.opacity = 0.65 * pulse;
          halos[i].scale.setScalar(0.95 + 0.16 * pulse);
        } else {
          bulbs[i].material.color.setHex(0x3a1814);
          halos[i].material.opacity = 0;
          halos[i].scale.setScalar(0.001);
        }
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

  const mount = new Mesh(new BoxGeometry(0.046 * k, 0.072 * k, 0.015 * k), woodMat);
  mount.position.set(0, 0.042 * k, -0.048 * k);
  const arm = new Mesh(new CylinderGeometry(0.007 * k, 0.007 * k, 0.054 * k, 8), darkIron);
  arm.rotation.x = Math.PI / 2;
  arm.position.set(0, 0.052 * k, -0.022 * k);
  const cap = new Mesh(new SphereGeometry(0.011 * k, 10, 8), brassMat);
  cap.position.set(0, 0.052 * k, 0.004 * k);
  pivot.add(mount, arm, cap);

  const pts = [
    new Vector2(0.002, 0.054),
    new Vector2(0.017, 0.052),
    new Vector2(0.030, 0.032),
    new Vector2(0.038, 0.008),
    new Vector2(0.052, -0.026),
    new Vector2(0.066, -0.044),
    new Vector2(0.060, -0.050),
    new Vector2(0.050, -0.040),
  ].map(v => v.multiplyScalar(k));

  const body = new Mesh(new LatheGeometry(pts, 20), brassMat);
  const clapper = new Mesh(new SphereGeometry(0.015 * k, 10, 8), darkIron);
  const hanger = new Group();
  hanger.position.y = 0.050 * k;
  body.position.y = -0.050 * k;
  clapper.position.y = -0.096 * k;
  hanger.add(body, clapper);

  const ringMat = inBooth(new MeshBasicMaterial({
    color: 0xfff282, transparent: true, opacity: 0,
    blending: AdditiveBlending, depthWrite: false, toneMapped: false,
  }));
  const ring1 = new Mesh(new TorusGeometry(0.068 * k, 0.008 * k, 6, 22), ringMat);
  ring1.position.y = -0.014 * k;
  const glow = new Mesh(
    new PlaneGeometry(0.22 * k, 0.22 * k),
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
    ring() { ringT = 1.15; },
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

// ---- Expressive Cartoon Eyes for a Coconut ----

function createCoconutEyes(cocoR, sharedGeos, sharedMats) {
  const face = new Group();
  const eyeZ = cocoR * 0.92;
  const eyeY = cocoR * 0.14;
  const eyeSep = cocoR * 0.36;
  const pupilMax = cocoR * 0.095;

  const eyes = [];
  for (const side of [-1, 1]) {
    const sock = new Group();
    sock.position.set(side * eyeSep, eyeY, eyeZ);
    sock.rotation.y = side * 0.26;

    const rim = new Mesh(sharedGeos.eyeRim, sharedMats.eyeDark);
    rim.position.z = -0.0008;
    const sclera = new Mesh(sharedGeos.sclera, sharedMats.eyeWhite);

    const pupilGroup = new Group();
    pupilGroup.position.z = 0.0022;
    const pupil = new Mesh(sharedGeos.pupil, sharedMats.eyeDark);
    const glint = new Mesh(sharedGeos.glint, sharedMats.eyeWhite);
    glint.position.set(cocoR * 0.032, cocoR * 0.035, 0.0012);
    pupilGroup.add(pupil, glint);

    // Upper eyelid flap (scales down vertically when blinking or relaxed).
    const lid = new Mesh(sharedGeos.lid, sharedMats.eyelid);
    lid.position.set(0, cocoR * 0.21, 0.0038);
    lid.scale.set(1, 0.001, 1);

    sock.add(rim, sclera, pupilGroup, lid);
    face.add(sock);
    eyes.push({ side, sock, pupilGroup, lid });
  }

  return {
    group: face,
    eyes,
    pupilMax,
    update(p, lookX, lookY, t) {
      const blinking = p.blinkDur > 0 && p.expr === 'idle';
      const wide = p.expr === 'surprised' || p.expr === 'alert' || p.expr === 'startled';
      const dizzy = p.expr === 'dizzy';

      for (let i = 0; i < 2; i++) {
        const e = eyes[i];
        // Eye scale pops wider on surprise/alert!
        const sScale = wide ? 1.24 : 1.0;
        e.sock.scale.set(sScale, sScale, 1);

        if (dizzy) {
          // Comedic opposing spinning dizzy pupils!
          const a = t * 14 * e.side + p.id;
          e.pupilGroup.position.x = Math.cos(a) * pupilMax * 1.15;
          e.pupilGroup.position.y = Math.sin(a) * pupilMax * 1.15;
          e.pupilGroup.scale.setScalar(i === 0 ? 0.85 : 1.15);
        } else if (p.expr === 'surprised') {
          // Tiny shocked pupils when helmet pops off!
          e.pupilGroup.position.x = lookX * pupilMax * 0.5;
          e.pupilGroup.position.y = lookY * pupilMax * 0.5;
          e.pupilGroup.scale.setScalar(0.68);
        } else {
          e.pupilGroup.position.x = clamp(lookX, -1, 1) * pupilMax;
          e.pupilGroup.position.y = clamp(lookY, -1, 1) * pupilMax;
          e.pupilGroup.scale.setScalar(1.0);
        }

        // Eyelid blink animation.
        if (blinking) {
          const bU = Math.sin((p.blinkDur / 0.13) * Math.PI);
          e.lid.scale.y = Math.max(0.001, bU * 1.15);
        } else {
          e.lid.scale.y = 0.001;
        }
      }
    },
  };
}

// ---- Main Booth Builder ----

export function createBooth(root, fit) {
  const { PW, PH, k, cs, R, cocoR, cupR, postR, counter, trough, lane, booth } = fit;
  const boothGroup = new Group();
  const roomGroup = new Group();
  root.add(boothGroup, roomGroup);

  const glowTex = softGlowTex();
  const shadowTex = contactShadowTex();

  // Pre-allocated scratch math objects (ZERO allocations in update()!).
  const _m = new Matrix4();
  const _c = new Color();
  const _q = new Quaternion();
  const _e = new Euler();
  const _p = new Vector3();
  const _s = new Vector3();

  // 1. Stencil mask (bit 0x80) at z = 0 matching the wall window.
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

  // 2. Traditional Bright Red-and-White Striped Carnival Stall Interior (stenciled).
  const bw = booth.halfW * 2;
  const bh = booth.ceil - booth.floor;
  const bd = -booth.back;
  const midY = (booth.ceil + booth.floor) / 2;

  // Taut striped canvas back curtain (subdivided plane for live impact ripples!).
  const curtainGeo = new PlaneGeometry(bw, bh, 22, 14);
  const curtainPos = curtainGeo.attributes.position;
  const curtainBaseX = new Float32Array(curtainPos.count);
  const curtainBaseY = new Float32Array(curtainPos.count);
  for (let i = 0; i < curtainPos.count; i++) {
    curtainBaseX[i] = curtainPos.getX(i);
    curtainBaseY[i] = curtainPos.getY(i);
  }
  const curtainMat = inBooth(new MeshStandardMaterial({ map: curtainTex(), roughness: 0.78 }));
  const backCurtain = new Mesh(curtainGeo, curtainMat);
  backCurtain.position.set(0, midY, booth.back);

  const sideMat = inBooth(new MeshStandardMaterial({ map: sideWallTex(), roughness: 0.82 }));
  const floorMat = inBooth(new MeshStandardMaterial({ map: plankWoodTex('#5c3318', '#381d0c', '#744422', 6), roughness: 0.86 }));
  const ceilMat = inBooth(new MeshStandardMaterial({ color: 0x741220, roughness: 0.9 }));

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
  boothGroup.add(backCurtain, leftWall, rightWall, floorMesh, ceilMesh);

  // Barber-pole proscenium columns & brass caps framing left and right edges.
  const poleMat = inBooth(new MeshStandardMaterial({ map: barberPoleTex(), roughness: 0.45 }));
  const brassMat = inBooth(new MeshStandardMaterial({ color: 0xf4c03e, roughness: 0.28, metalness: 0.58 }));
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

  // Scalloped carnival awning valance + sloped striped canopy lip.
  const valH = 0.074 * k;
  const valance = new Mesh(
    new PlaneGeometry(PW * 1.04, valH),
    inBooth(new MeshBasicMaterial({ map: scallopedValanceTex(), transparent: true, side: DoubleSide, toneMapped: false })),
  );
  valance.position.set(0, PH / 2 - valH * 0.44, -0.028);
  const canopy = new Mesh(
    new PlaneGeometry(PW * 1.08, 0.14 * k),
    inBooth(new MeshStandardMaterial({ map: sideWallTex(), roughness: 0.72, side: DoubleSide })),
  );
  canopy.position.set(0, PH / 2 + 0.01 * k, -0.09 * k);
  canopy.rotation.x = 0.55;
  boothGroup.add(valance, canopy);

  // Warm marquee bulbs along the booth arch (InstancedMesh + soft additive halos).
  const BULB_N = 14;
  const bulbs = new InstancedMesh(
    new SphereGeometry(0.0105 * k, 10, 8),
    inBooth(new MeshBasicMaterial({ color: 0xffffff, toneMapped: false })),
    BULB_N,
  );
  const bulbHalos = new InstancedMesh(
    new PlaneGeometry(0.054 * k, 0.054 * k),
    inBooth(new MeshBasicMaterial({
      map: glowTex, color: 0xffdf7a, transparent: true, opacity: 0.56,
      blending: AdditiveBlending, depthWrite: false, toneMapped: false,
    })),
    BULB_N,
  );
  for (let i = 0; i < BULB_N; i++) {
    const bx = ((i + 0.5) / BULB_N - 0.5) * (PW * 0.90);
    const by = PH / 2 - 0.020 * k;
    _m.makeTranslation(bx, by, -0.022);
    bulbs.setMatrixAt(i, _m);
    bulbs.setColorAt(i, _c.setHex(0xfff0a8));
    _m.makeTranslation(bx, by, -0.018);
    bulbHalos.setMatrixAt(i, _m);
    bulbHalos.setColorAt(i, _c.setHex(0xffd966));
  }
  bulbs.instanceMatrix.needsUpdate = true;
  bulbs.instanceColor.needsUpdate = true;
  bulbHalos.instanceMatrix.needsUpdate = true;
  bulbHalos.instanceColor.needsUpdate = true;
  boothGroup.add(bulbs, bulbHalos);

  // Real 3D draped pennant bunting flags hung along the stall arch!
  const BUNT_N = 11;
  const buntZ = lane.z * 0.58;
  const buntSpan = PW * 1.18;
  const buntY0 = PH / 2 - 0.045 * k;
  const buntSag = 0.08 * k;
  const buntMesh = new InstancedMesh(
    new ConeGeometry(0.030 * k, 0.068 * k, 3),
    inBooth(new MeshStandardMaterial({ color: 0xffffff, roughness: 0.62 })),
    BUNT_N,
  );
  const buntCols = [0xff3b4e, 0xffd23f, 0x2ec4ff, 0x38d97c, 0xff8a24, 0xfff5e0];
  for (let i = 0; i < BUNT_N; i++) {
    const u = (i + 0.5) / BUNT_N;
    const x = (u - 0.5) * buntSpan;
    const y = buntY0 - 4 * u * (1 - u) * buntSag;
    const slope = -4 * (1 - 2 * u) * buntSag / buntSpan;
    _q.setFromEuler(_e.set(Math.PI, 0, Math.atan(slope)));
    _m.compose(_p.set(x, y - 0.028 * k, buntZ), _q, _s.set(1, 1, 0.14));
    buntMesh.setMatrixAt(i, _m);
    buntMesh.setColorAt(i, _c.setHex(buntCols[i % buntCols.length]));
  }
  buntMesh.instanceMatrix.needsUpdate = true;
  buntMesh.instanceColor.needsUpdate = true;
  boothGroup.add(buntMesh);

  // Diegetic Top Booth Sign + Ornate Brass Carnival Bell.
  const topSign = createTopSign(fit, glowTex);
  const bell = createBell(fit, glowTex);
  boothGroup.add(topSign.group, bell.group);

  // 3. Wooden Post Rack Base & Brass Slide Rail inside the Firing Lane.
  const rackW = lane.halfSpan * 2 + 0.24 * cs;
  const rackWoodMat = inBooth(new MeshStandardMaterial({ map: plankWoodTex('#b86d2c', '#7c3e12', '#d8924c', 3), roughness: 0.54 }));
  const rackTrimMat = inBooth(new MeshStandardMaterial({ color: 0xd42034, roughness: 0.44 }));
  const rackGroup = new Group();
  rackGroup.position.set(0, lane.stageY, lane.z);

  const rackBeam = new Mesh(new BoxGeometry(rackW, 0.055 * cs, 0.13 * cs), rackWoodMat);
  rackBeam.position.y = -0.027 * cs;
  const rackLip = new Mesh(new BoxGeometry(rackW + 0.014, 0.022 * cs, 0.016), rackTrimMat);
  rackLip.position.set(0, -0.022 * cs, 0.068 * cs);
  const rackGold = new Mesh(new BoxGeometry(rackW + 0.018, 0.008 * cs, 0.018), brassMat);
  rackGold.position.set(0, -0.008 * cs, 0.069 * cs);
  rackGroup.add(rackBeam, rackLip, rackGold);
  boothGroup.add(rackGroup);

  const slideRail = new Mesh(new CylinderGeometry(0.011 * k, 0.011 * k, bw * 0.78, 12), brassMat);
  slideRail.rotation.z = Math.PI / 2;
  slideRail.position.set(0, lane.stageY - 0.068 * cs, lane.z);
  boothGroup.add(slideRail);

  // 4. 5 Turned-Wood Posts + Shallow Cups + 5 Fuzzy Coconuts with Cartoon Eyes,
  //    Striped Tin Helmets, and Tiny Golden Crowns!
  const postStemH = Math.max(0.28, (lane.maxY - lane.stageY) + 0.12);
  const postGeo = createPostGeometry(postR, cupR, postStemH);
  const postMat = inBooth(new MeshStandardMaterial({ map: turnedWoodTex(), roughness: 0.50 }));

  const cocoGeo = createCoconutGeometry(cocoR);
  const normalHuskTex = coconutHuskTex();
  const goldHuskTex = goldCoconutTex();
  const helmGeo = createHelmetGeometry(cocoR);
  const helmMat = inBooth(new MeshStandardMaterial({ map: helmetTex(), roughness: 0.28, metalness: 0.52 }));
  const crownGeo = createCrownGeometry(cocoR);
  const crownMat = inBooth(new MeshStandardMaterial({ color: 0xffd84a, emissive: 0x5c3600, roughness: 0.22, metalness: 0.68 }));
  const crownHaloGeo = new PlaneGeometry(cocoR * 4.2, cocoR * 4.2);

  // Shared eye geometries & materials across the 5 coconuts.
  const eyeGeos = {
    eyeRim: new CircleGeometry(cocoR * 0.255, 16),
    sclera: new CircleGeometry(cocoR * 0.225, 16),
    pupil: new CircleGeometry(cocoR * 0.112, 14),
    glint: new CircleGeometry(cocoR * 0.042, 10),
    lid: new PlaneGeometry(cocoR * 0.50, cocoR * 0.44),
  };
  eyeGeos.lid.translate(0, -cocoR * 0.22, 0); // pivot from top of eye
  const eyeMats = {
    eyeWhite: inBooth(new MeshBasicMaterial({ color: 0xfffef8, toneMapped: false })),
    eyeDark: inBooth(new MeshBasicMaterial({ color: 0x1c1008, toneMapped: false })),
    eyelid: inBooth(new MeshStandardMaterial({ color: 0x6b3b1b, roughness: 0.85 })),
  };

  const postMeshes = [];
  const cocoVisuals = [];
  const flyingHelmets = [];

  for (let i = 0; i < POST_COUNT; i++) {
    const pm = new Mesh(postGeo, postMat);
    pm.position.set(lane.postXs[i], lane.y - cocoR * 0.82, lane.z);
    boothGroup.add(pm);
    postMeshes.push(pm);

    // Individual coconut group (allows per-coconut hit-flash, expressive eyes, helmet, crown).
    const cGroup = new Group();
    const normMat = inBooth(new MeshStandardMaterial({ map: normalHuskTex, roughness: 0.86, metalness: 0.02 }));
    const goldMat = inBooth(new MeshStandardMaterial({ map: goldHuskTex, roughness: 0.22, metalness: 0.62, emissive: 0x3b2200 }));
    const body = new Mesh(cocoGeo, normMat);
    // Align the warmer face patch of the sphere UV toward +z.
    body.rotation.y = -Math.PI / 2;

    const eyeRig = createCoconutEyes(cocoR, eyeGeos, eyeMats);

    // Mounted striped tin helmet (shown while p.helmet === true).
    const wornHelmet = new Mesh(helmGeo, helmMat);
    wornHelmet.position.set(0, cocoR * 0.44, 0);
    wornHelmet.visible = false;

    // Mounted tiny royal golden crown + soft shimmer halo (shown when p.kind === 'gold').
    const crown = new Mesh(crownGeo, crownMat);
    crown.position.set(0, cocoR * 0.94, 0);
    crown.visible = false;

    const haloMat = inBooth(new MeshBasicMaterial({
      map: glowTex, color: 0xffe46b, transparent: true, opacity: 0.48,
      blending: AdditiveBlending, depthWrite: false, toneMapped: false,
    }));
    const goldHalo = new Mesh(crownHaloGeo, haloMat);
    goldHalo.position.set(0, 0, -cocoR * 0.25);
    goldHalo.visible = false;

    cGroup.add(body, eyeRig.group, wornHelmet, crown, goldHalo);
    boothGroup.add(cGroup);
    cocoVisuals.push({ group: cGroup, body, normMat, goldMat, eyeRig, wornHelmet, crown, goldHalo });

    // Pooled detached flying helmet mesh.
    const fh = new Mesh(helmGeo, helmMat);
    fh.visible = false;
    boothGroup.add(fh);
    flyingHelmets.push(fh);
  }

  // 5. Front Counter & Wooden Trough with 5 Chunky Tan Wooden Balls (room-side, NO stencil!).
  const counterWoodMat = new MeshStandardMaterial({ map: plankWoodTex('#cf853e', '#94521c', '#e6a860', 4), roughness: 0.48 });
  const counterEdgeMat = new MeshStandardMaterial({ color: 0x7c3e18, roughness: 0.54 });
  const roomBrassMat = new MeshStandardMaterial({ color: 0xf4c03e, roughness: 0.28, metalness: 0.58 });
  const apronMat = new MeshStandardMaterial({ map: counterApronTex(), roughness: 0.68 });
  const troughBedMat = new MeshStandardMaterial({ map: plankWoodTex('#7a411a', '#4e260c', '#995829', 3), roughness: 0.72 });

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

  // Wooden front trough for the 5 chunky tan wooden balls.
  const troughDepth = R * 2.45;
  const lipH = R * 0.82;
  const tGroup = new Group();
  tGroup.position.set(trough.x, counter.top, trough.z);

  const tBed = new Mesh(new BoxGeometry(trough.len, 0.009, troughDepth), troughBedMat);
  tBed.position.y = 0.0045;
  const tFront = new Mesh(new BoxGeometry(trough.len + 0.028, lipH, 0.016), counterEdgeMat);
  tFront.position.set(0, lipH / 2, troughDepth / 2);
  const tBack = new Mesh(new BoxGeometry(trough.len + 0.028, lipH * 0.9, 0.015), counterEdgeMat);
  tBack.position.set(0, lipH * 0.45, -troughDepth / 2);
  const tLeft = new Mesh(new BoxGeometry(0.018, lipH, troughDepth + 0.018), counterEdgeMat);
  tLeft.position.set(-trough.len / 2 - 0.005, lipH / 2, 0);
  const tRight = new Mesh(new BoxGeometry(0.018, lipH, troughDepth + 0.018), counterEdgeMat);
  tRight.position.set(trough.len / 2 + 0.005, lipH / 2, 0);
  const tBrass = new Mesh(new BoxGeometry(trough.len + 0.032, 0.007, 0.007), roomBrassMat);
  tBrass.position.set(0, lipH - 0.003, troughDepth / 2 + 0.008);
  tGroup.add(tBed, tFront, tBack, tLeft, tRight, tBrass);
  roomGroup.add(tGroup);

  // Contact shadows & golden hand-proximity rings under each of the 5 wooden trough balls.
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

  // 6. Pooled Chunky Tan Wooden Balls (room-side pool + stenciled booth-side pool).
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

  const ballTex = woodenBallTex();
  const ballGeo = new SphereGeometry(R, 20, 16);
  const BALL_POOL_MAX = MAX_BALLS + trough.slots.length + 2;
  const roomBallPool = makePool(
    ballGeo,
    new MeshStandardMaterial({ map: ballTex, roughness: 0.44, metalness: 0.04 }),
    BALL_POOL_MAX, roomGroup, false,
  );
  const boothBallPool = makePool(
    ballGeo,
    inBooth(new MeshStandardMaterial({ map: ballTex, roughness: 0.44, metalness: 0.04 })),
    BALL_POOL_MAX, boothGroup, false,
  );

  // 7. Pooled Zero-Allocation VFX: husk splinters, spark stars, confetti/fireworks, dust, flash rings.
  const HUSK_N = 80, CONF_N = 130, SPARK_N = 64, DUST_N = 36, RING_N = 14;
  const husks = Array.from({ length: HUSK_N }, () => ({ life: 0, max: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: 0, wx: 0, wy: 0, color: 0x7c441c }));
  const conf = Array.from({ length: CONF_N }, () => ({ life: 0, max: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: 0, wx: 0, wy: 0, color: 0xffffff }));
  const sparks = Array.from({ length: SPARK_N }, () => ({ life: 0, max: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, color: 0xfff080 }));
  const dust = Array.from({ length: DUST_N }, () => ({ life: 0, max: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, size: 1 }));
  const rings = Array.from({ length: RING_N }, () => ({ life: 0, max: 0.24, x: 0, y: 0, z: 0, color: 0xfff4a8 }));
  let huskI = 0, confI = 0, sparkI = 0, dustI = 0, ringI = 0;

  const starGeo = createStarGeometry(0.020 * k, 0.0085 * k, 0.004 * k);
  const huskMesh = makePool(
    new BoxGeometry(0.018 * k, 0.0055 * k, 0.0055 * k),
    inBooth(new MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 })),
    HUSK_N, boothGroup, true,
  );
  const confMesh = makePool(
    new PlaneGeometry(0.022 * k, 0.014 * k),
    inBooth(new MeshBasicMaterial({ color: 0xffffff, side: DoubleSide, toneMapped: false })),
    CONF_N, boothGroup, true,
  );
  const sparkMesh = makePool(
    starGeo,
    inBooth(new MeshBasicMaterial({ color: 0xffffff, toneMapped: false })),
    SPARK_N, boothGroup, true,
  );
  const dustMesh = makePool(
    new SphereGeometry(0.018 * k, 8, 6),
    inBooth(new MeshBasicMaterial({ color: 0xfff3de, transparent: true, opacity: 0.48, depthWrite: false })),
    DUST_N, boothGroup, false,
  );
  const ringMesh = makePool(
    new TorusGeometry(0.056 * k, 0.008 * k, 6, 20),
    inBooth(new MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0.88,
      blending: AdditiveBlending, depthWrite: false, toneMapped: false,
    })),
    RING_N, boothGroup, true,
  );

  const HUSK_COLS = [0x6e3a18, 0x8f5228, 0x4d250d, 0xb8763e, 0xfff3d6];

  function spawnHusks(x, y, z, n = 16, spread = 1.25, gold = false) {
    for (let i = 0; i < n; i++) {
      const p = husks[huskI++ % HUSK_N];
      const a = Math.random() * Math.PI * 2;
      const sp = (0.35 + Math.random() * 0.85) * spread;
      p.x = x; p.y = y; p.z = z;
      p.vx = Math.cos(a) * sp;
      p.vy = 0.55 + Math.random() * 1.1;
      p.vz = (Math.random() - 0.65) * spread * 0.7;
      p.rx = Math.random() * 6; p.ry = Math.random() * 6; p.rz = Math.random() * 6;
      p.wx = (Math.random() - 0.5) * 16; p.wy = (Math.random() - 0.5) * 16;
      p.max = 0.50 + Math.random() * 0.42;
      p.life = p.max;
      p.color = gold ? (i % 2 === 0 ? 0xffd63b : 0xfff6b8) : HUSK_COLS[i % HUSK_COLS.length];
    }
  }

  function spawnSparks(x, y, z, n = 10, spread = 1.15, color = 0xfff080) {
    for (let i = 0; i < n; i++) {
      const s = sparks[sparkI++ % SPARK_N];
      const a = Math.random() * Math.PI * 2;
      const sp = (0.35 + Math.random() * 0.85) * spread;
      s.x = x; s.y = y; s.z = z;
      s.vx = Math.cos(a) * sp;
      s.vy = 0.45 + Math.random() * 1.05;
      s.vz = (Math.random() - 0.5) * 0.65;
      s.rx = Math.random() * 6; s.ry = Math.random() * 6;
      s.max = 0.48 + Math.random() * 0.42;
      s.life = s.max;
      s.color = color;
    }
  }

  function spawnFireworks(x, y, z, n = 36, spread = 1.55, goldHeavy = false) {
    for (let i = 0; i < n; i++) {
      const p = conf[confI++ % CONF_N];
      const a = Math.random() * Math.PI * 2;
      const sp = (0.4 + Math.random() * 0.9) * spread;
      p.x = x; p.y = y; p.z = z;
      p.vx = Math.cos(a) * sp;
      p.vy = 0.75 + Math.random() * 1.3;
      p.vz = (Math.random() - 0.5) * spread * 0.7;
      p.rx = Math.random() * 6; p.ry = Math.random() * 6; p.rz = Math.random() * 6;
      p.wx = (Math.random() - 0.5) * 14; p.wy = (Math.random() - 0.5) * 14;
      p.max = 0.78 + Math.random() * 0.7;
      p.life = p.max;
      p.color = goldHeavy && i % 2 === 0 ? 0xffd84a : RAINBOW[(i + confI) % RAINBOW.length];
    }
    spawnSparks(x, y, z, Math.min(18, Math.ceil(n * 0.42)), spread * 1.05, goldHeavy ? 0xffe45c : 0xfff4a8);
  }

  function spawnDust(x, y, z, n = 5, spread = 0.48) {
    for (let i = 0; i < n; i++) {
      const p = dust[dustI++ % DUST_N];
      const a = Math.random() * Math.PI * 2;
      const sp = (0.2 + Math.random() * 0.8) * spread;
      p.x = x; p.y = y; p.z = z;
      p.vx = Math.cos(a) * sp; p.vy = 0.2 + Math.random() * 0.45; p.vz = Math.abs(Math.sin(a)) * 0.35;
      p.max = 0.32 + Math.random() * 0.3;
      p.life = p.max;
      p.size = 0.6 + Math.random() * 0.8;
    }
  }

  function spawnRing(x, y, z, color = 0xfff4a8) {
    const r = rings[ringI++ % RING_N];
    r.x = x; r.y = y; r.z = z;
    r.max = 0.22;
    r.life = r.max;
    r.color = color;
  }

  // Deform the taut back canvas curtain with damped radial ripple waves (zero allocations!).
  let curtainWasDirty = false;
  function updateCurtain(impacts) {
    let anyActive = false;
    for (let kIdx = 0; kIdx < MAX_CURTAIN_IMPACTS; kIdx++) {
      if (impacts[kIdx].active) { anyActive = true; break; }
    }
    if (!anyActive && !curtainWasDirty) return;

    for (let i = 0; i < curtainPos.count; i++) {
      const vx = curtainBaseX[i];
      const vy = curtainBaseY[i];
      let zOff = 0;
      if (anyActive) {
        const wy = vy + midY;
        for (let kIdx = 0; kIdx < MAX_CURTAIN_IMPACTS; kIdx++) {
          const imp = impacts[kIdx];
          if (!imp.active) continue;
          const dx = vx - imp.x;
          const dy = wy - imp.y;
          const dist = Math.hypot(dx, dy);
          const env = Math.exp(-dist * 3.8) * Math.exp(-imp.t * 4.4);
          if (env < 0.002) continue;
          // Outward radial ripple + initial cloth pushback into the canvas!
          const wave = Math.sin(dist * 17.0 - imp.t * 24.0) * 0.030 - Math.exp(-imp.t * 10.0) * 0.045;
          zOff += wave * env * imp.strength;
        }
      }
      curtainPos.setZ(i, zOff);
    }
    curtainPos.needsUpdate = true;
    curtainWasDirty = anyActive;
  }

  function pushBall(pool, x, y, z, rx, ry, rz, sc) {
    if (sc <= 0.001 || pool.count >= BALL_POOL_MAX) return;
    _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ'));
    _m.compose(_p.set(x, y, z), _q, _s.setScalar(sc));
    pool.setMatrixAt(pool.count++, _m);
  }

  function update(dt, t, simState, handState, nearHandPos = [], nearCount = 0) {
    // 1. Update wooden rack horizontal sway.
    rackGroup.position.set(simState.rackX, lane.stageY, lane.z);

    // 2. Update rippling taut striped canvas back curtain.
    updateCurtain(simState.curtainImpacts);

    // 3. Chasing carnival marquee bulbs along the arch (flash on wave clear!).
    const clearing = simState.phase === 'clear';
    for (let i = 0; i < BULB_N; i++) {
      const wave = clearing
        ? (Math.sin(t * 26 + i * 1.1) > 0 ? 1 : 0.30)
        : 0.74 + 0.26 * Math.sin(t * 3.5 + i * 0.85);
      _c.setRGB(1.0 * wave, (clearing ? 0.94 : 0.88) * wave, 0.50 * wave);
      bulbs.setColorAt(i, _c);
      _c.setRGB(1.0 * wave, 0.84 * wave, 0.36 * wave);
      bulbHalos.setColorAt(i, _c);
    }
    bulbs.instanceColor.needsUpdate = true;
    bulbHalos.instanceColor.needsUpdate = true;

    // 4. Diegetic top booth sign (score + streak + 5 remaining-coconut lights) & brass bell.
    topSign.update(simState.score, simState.streak, simState.posts, clearing, t);
    bell.update(dt);

    // 5. Find a focal target (nearest incoming thrown ball, else active held hand, else player eyes)
    //    so all standing coconuts' cartoon eyes glance naturally!
    let focusX = fit.eye.x, focusY = fit.eye.y, focusZ = fit.eye.z;
    let incomingBall = false;
    let bestBallZ = Infinity;
    for (let i = 0; i < MAX_BALLS; i++) {
      const b = simState.balls[i];
      if (b.active && b.vz < -0.5 && b.z > lane.z - 0.05 && b.z < bestBallZ) {
        bestBallZ = b.z;
        focusX = b.x; focusY = b.y; focusZ = b.z;
        incomingBall = true;
      }
    }
    if (!incomingBall && handState.held.size > 0) {
      for (const hold of handState.held.values()) {
        focusX = hold.x; focusY = hold.y; focusZ = hold.z;
        break;
      }
    }

    // 6. Update the 5 turned-wood posts, 5 fuzzy coconuts (+ eyes/helmets/crowns), & flying helmets.
    for (let i = 0; i < POST_COUNT; i++) {
      const p = simState.posts[i];
      const pm = postMeshes[i];
      pm.position.set(p.x, p.cupY, p.z);
      pm.rotation.set(p.recoil * p.recoilDirZ * 0.14, 0, -p.recoil * p.recoilDirX * 0.14);

      const cv = cocoVisuals[i];
      const vis = p.mode !== 'gone' && p.scale > 0.01;
      cv.group.visible = vis;
      if (vis) {
        const isGold = p.kind === 'gold';
        const mat = isGold ? cv.goldMat : cv.normMat;
        if (cv.body.material !== mat) cv.body.material = mat;

        // Crisp hit-flash glow on impact without allocating materials!
        if (p.flashT > 0) {
          const f = clamp(p.flashT / 0.14, 0, 1);
          mat.emissive.setRGB(0.9 * f, 0.85 * f, 0.65 * f);
        } else if (isGold) {
          const shimmer = 0.18 + 0.12 * Math.sin(t * 6.5 + i);
          mat.emissive.setRGB(shimmer * 1.4, shimmer * 0.9, 0.02);
        } else {
          mat.emissive.setRGB(0, 0, 0);
        }

        const pulse = isGold && p.mode === 'standing' ? 1 + 0.032 * Math.sin(t * 6.2 + i) : 1;
        cv.group.position.set(p.cx, p.cy, p.cz);
        cv.group.rotation.set(p.rx, p.ry, p.rz, 'YXZ');
        cv.group.scale.setScalar(p.scale * pulse);

        cv.wornHelmet.visible = p.helmet;
        cv.crown.visible = isGold && !p.helmet;
        cv.goldHalo.visible = isGold && (p.mode === 'standing' || p.mode === 'rising' || p.mode === 'wobble');
        if (cv.goldHalo.visible) {
          cv.goldHalo.scale.setScalar(0.92 + 0.14 * Math.sin(t * 5.4 + i));
        }

        // Glance cartoon eyes toward incoming ball or player!
        const dx = focusX - p.cx;
        const dy = focusY - p.cy;
        const dz = Math.max(0.15, focusZ - p.cz);
        const lookX = clamp(dx / (dz * 0.65), -1, 1);
        const lookY = clamp(dy / (dz * 0.65), -1, 1);
        // Temporarily widen eyes into alert if a ball is flying straight at this coconut!
        const savedExpr = p.expr;
        if (incomingBall && p.expr === 'idle' && Math.hypot(focusX - p.cx, focusY - p.cy) < 0.36 && focusZ - p.cz < 0.65) {
          p.expr = 'alert';
        }
        cv.eyeRig.update(p, lookX, lookY, t);
        p.expr = savedExpr;
      }

      // Detached spinning tin helmet.
      const h = simState.helmets[i];
      const fh = flyingHelmets[i];
      fh.visible = h.active && h.scale > 0.01;
      if (fh.visible) {
        fh.position.set(h.x, h.y, h.z);
        fh.rotation.set(h.rx, h.ry, h.rz, 'YXZ');
        fh.scale.setScalar(h.scale);
      }
    }

    // 7. Chunky tan wooden balls (5 trough slots + held + flying) + proximity rings.
    roomBallPool.count = 0;
    boothBallPool.count = 0;

    for (let i = 0; i < handState.slots.length; i++) {
      const s = handState.slots[i];
      const pop = clamp(s.age, 0, 1);
      const bob = Math.sin(t * 2.6 + i * 1.4) * 0.002;
      pushBall(roomBallPool, s.x, s.y + bob, s.z, 0.22, s.spin + t * 0.35, 0.15, pop);
      slotShadows[i].scale.setScalar(Math.max(0.001, pop));

      let minD = Infinity;
      for (let hi = 0; hi < nearCount; hi++) {
        const hp = nearHandPos[hi];
        const d = Math.hypot(hp.x - s.x, hp.y - s.y, hp.z - s.z);
        if (d < minD) minD = d;
      }
      const near = pop >= 0.5 && minD < 0.23 ? clamp((0.23 - minD) / 0.13, 0, 1) : 0;
      slotRings[i].material.opacity = near * (0.55 + 0.25 * Math.sin(t * 9 + i));
      slotRings[i].scale.setScalar(0.95 + near * 0.14);
    }

    for (const hold of handState.held.values()) {
      pushBall(roomBallPool, hold.x, hold.y, hold.z, 0.35, t * 1.4, 0.2, 1.0);
    }

    for (let i = 0; i < MAX_BALLS; i++) {
      const b = simState.balls[i];
      if (!b.active || b.scale <= 0.001) continue;
      const pool = b.z < -0.02 ? boothBallPool : roomBallPool;
      pushBall(pool, b.x, b.y, b.z, b.rx, b.ry, b.rz, b.scale);
    }

    if (roomBallPool.count) roomBallPool.instanceMatrix.needsUpdate = true;
    if (boothBallPool.count) boothBallPool.instanceMatrix.needsUpdate = true;

    // 8. Pooled VFX updates (zero allocations!).
    huskMesh.count = 0;
    for (let i = 0; i < HUSK_N; i++) {
      const p = husks[i];
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) continue;
      p.vy -= 4.8 * dt;
      p.vx *= Math.exp(-1.2 * dt); p.vz *= Math.exp(-1.2 * dt);
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      p.rx += p.wx * dt; p.ry += p.wy * dt;
      const sc = Math.min(1, (p.life / p.max) * 2.4);
      _q.setFromEuler(_e.set(p.rx, p.ry, p.rz));
      _m.compose(_p.set(p.x, p.y, p.z), _q, _s.setScalar(Math.max(0.001, sc)));
      huskMesh.setMatrixAt(huskMesh.count, _m);
      huskMesh.setColorAt(huskMesh.count, _c.setHex(p.color));
      huskMesh.count++;
    }
    if (huskMesh.count) { huskMesh.instanceMatrix.needsUpdate = true; huskMesh.instanceColor.needsUpdate = true; }

    confMesh.count = 0;
    for (let i = 0; i < CONF_N; i++) {
      const p = conf[i];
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

    sparkMesh.count = 0;
    for (let i = 0; i < SPARK_N; i++) {
      const s = sparks[i];
      if (s.life <= 0) continue;
      s.life -= dt;
      if (s.life <= 0) continue;
      s.vy -= 2.2 * dt;
      s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
      s.rx += 7 * dt; s.ry += 9 * dt;
      const sc = 0.72 * Math.min(1, (s.life / s.max) * 2.2);
      _q.setFromEuler(_e.set(s.rx, s.ry, 0));
      _m.compose(_p.set(s.x, s.y, s.z), _q, _s.setScalar(Math.max(0.001, sc)));
      sparkMesh.setMatrixAt(sparkMesh.count, _m);
      sparkMesh.setColorAt(sparkMesh.count, _c.setHex(s.color));
      sparkMesh.count++;
    }
    if (sparkMesh.count) { sparkMesh.instanceMatrix.needsUpdate = true; sparkMesh.instanceColor.needsUpdate = true; }

    dustMesh.count = 0;
    for (let i = 0; i < DUST_N; i++) {
      const p = dust[i];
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

    ringMesh.count = 0;
    for (let i = 0; i < RING_N; i++) {
      const r = rings[i];
      if (r.life <= 0) continue;
      r.life -= dt;
      if (r.life <= 0) continue;
      const u = 1 - r.life / r.max;
      const sc = (0.35 + u * 1.55) * (1 - u * 0.2);
      _m.compose(_p.set(r.x, r.y, r.z), _q.identity(), _s.setScalar(Math.max(0.001, sc)));
      ringMesh.setMatrixAt(ringMesh.count, _m);
      ringMesh.setColorAt(ringMesh.count, _c.setHex(r.color));
      ringMesh.count++;
    }
    if (ringMesh.count) { ringMesh.instanceMatrix.needsUpdate = true; ringMesh.instanceColor.needsUpdate = true; }
  }

  function dispose() {
    const geos = new Set();
    const mats = new Set();
    const texs = new Set();

    root.traverse(o => {
      if (o.isInstancedMesh) o.dispose();
      if (o.geometry && !o.geometry.userData?.shared) geos.add(o.geometry);
      const list = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
      for (const m of list) {
        if (!m || m.userData?.shared) continue;
        mats.add(m);
        for (const v of Object.values(m)) {
          if (v?.isTexture && !v.isRenderTargetTexture && !v.userData?.shared) texs.add(v);
        }
      }
    });

    // Also include per-coconut alternate materials that may not be currently attached.
    for (const cv of cocoVisuals) {
      for (const m of [cv.normMat, cv.goldMat]) {
        mats.add(m);
        if (m.map && !m.map.userData?.shared) texs.add(m.map);
      }
    }

    for (const t of texs) t.dispose();
    for (const m of mats) m.dispose();
    for (const g of geos) g.dispose();
    boothGroup.removeFromParent();
    roomGroup.removeFromParent();
    mask.removeFromParent();
  }

  return {
    update,
    husks: spawnHusks,
    sparks: spawnSparks,
    fireworks: spawnFireworks,
    dust: spawnDust,
    ring: spawnRing,
    ringBell: bell.ring,
    dispose,
  };
}

// 3D Carnival Booth, 45° Tilted Wooden Critter Stage, Expressive Stylized Critters,
// Diegetic Arch Score + Combo Bulbs, and Zero-Allocation Pooled VFX for Boop-a-Critter.
// Uses stencil bit 0x80 behind the glass; zero shadow maps, zero transmission,
// zero post-processing bloom, zero per-frame allocations in update().
import {
  Group, Mesh, InstancedMesh, ShapeGeometry, PlaneGeometry, BoxGeometry,
  CylinderGeometry, SphereGeometry, ConeGeometry, TorusGeometry,
  MeshStandardMaterial, MeshBasicMaterial, CanvasTexture, SRGBColorSpace,
  DoubleSide, AdditiveBlending, DynamicDrawUsage,
  Color, Matrix4, Quaternion, Euler, Vector3,
  AlwaysStencilFunc, EqualStencilFunc, ReplaceStencilOp, KeepStencilOp,
} from 'three';
import { clamp, boothToStage, stageToBooth } from './layout.js';
import { CRITTER_STYLES } from './sim.js';
import {
  roundedRectShape, createStageDeckGeometry, createBeveledRimGeometry,
  createHardHatBrimGeometry, createStarGeometry,
  tentBackTex, oakDeckTex, barberPoleTex, apronTex, valanceTex,
  softGlowTex, comicRingTex,
} from './craft.js';

const STENCIL_BIT = 0x80;
const STAR_POOL = 96;
const RING_POOL = 12;
const HAT_POOL = 4;

const BURST_COLORS = [0xffe04a, 0xff5e7e, 0x45e5ff, 0x7eff7a, 0xff9f40, 0xffffff];
const BUNTING_COLORS = [0xff4258, 0xffd23f, 0x35c9e8, 0x69e07a, 0xff85c0];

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

// ---- Diegetic Top Arch: Bold Numeric Flip Score + 7 Glowing Combo Bulbs ----

function createTopArch(fit, glowTex) {
  const { arch, k } = fit;
  const group = new Group();
  group.position.set(0, arch.y, arch.z);

  const w = arch.w;
  const h = arch.h;
  const d = 0.042 * k;

  const redMat = new MeshStandardMaterial({ color: 0xd92234, roughness: 0.42 });
  const creamMat = new MeshStandardMaterial({ color: 0xfff5e0, roughness: 0.5 });
  const goldMat = new MeshStandardMaterial({ color: 0xf4c23e, roughness: 0.25, metalness: 0.55 });
  const darkWood = new MeshStandardMaterial({ color: 0x4d1d14, roughness: 0.58 });

  // Main carnival arch header beam + decorative top crown + gold rails.
  const mainBeam = new Mesh(new BoxGeometry(w, h * 0.76, d), redMat);
  const topRail = new Mesh(new BoxGeometry(w + 0.02 * k, 0.016 * k, d + 0.01 * k), goldMat);
  topRail.position.y = h * 0.39;
  const botRail = new Mesh(new BoxGeometry(w + 0.02 * k, 0.014 * k, d + 0.01 * k), goldMat);
  botRail.position.y = -h * 0.39;
  group.add(mainBeam, topRail, botRail);

  // Cream carnival stripes accenting the left & right wings of the arch.
  const stripeGeo = new BoxGeometry(0.038 * k, h * 0.68, d + 0.004 * k);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const st = new Mesh(stripeGeo, creamMat);
      st.position.set(side * (w * 0.27 + i * 0.072 * k), 0, 0);
      group.add(st);
    }
  }

  // Center raised wooden & brass flip-score plaque (pure bold digits, zero text!).
  const plaqueW = 0.25 * k;
  const plaqueH = h * 0.94;
  const plaqueBack = new Mesh(new BoxGeometry(plaqueW + 0.024 * k, plaqueH + 0.018 * k, d + 0.018 * k), darkWood);
  plaqueBack.position.set(0, 0.012 * k, 0.006 * k);
  const plaqueGold = new Mesh(new BoxGeometry(plaqueW + 0.032 * k, 0.014 * k, d + 0.024 * k), goldMat);
  plaqueGold.position.set(0, 0.012 * k + plaqueH * 0.5 + 0.006 * k, 0.008 * k);
  group.add(plaqueBack, plaqueGold);

  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const scoreTex = new CanvasTexture(canvas);
  scoreTex.colorSpace = SRGBColorSpace;

  const scoreFace = new Mesh(
    new PlaneGeometry(plaqueW * 0.94, plaqueH * 0.84),
    new MeshBasicMaterial({ map: scoreTex, toneMapped: false }),
  );
  scoreFace.position.set(0, 0.012 * k, d * 0.5 + 0.017 * k);
  group.add(scoreFace);

  let lastScore = -1;
  function drawScore(score) {
    if (score === lastScore) return;
    lastScore = score;
    ctx.fillStyle = '#36130e';
    ctx.fillRect(0, 0, 320, 128);
    const digits = String(Math.min(999, Math.max(0, score))).padStart(3, '0');
    for (let i = 0; i < 3; i++) {
      const bx = 14 + i * 98;
      const gr = ctx.createLinearGradient(0, 12, 0, 116);
      gr.addColorStop(0, '#fffdf5');
      gr.addColorStop(0.49, '#f6e9d2');
      gr.addColorStop(0.51, '#fffaf0');
      gr.addColorStop(1, '#e6d3b2');
      ctx.fillStyle = gr;
      ctx.fillRect(bx, 12, 88, 104);
      ctx.strokeStyle = '#996426';
      ctx.lineWidth = 4;
      ctx.strokeRect(bx, 12, 88, 104);
      // Mechanical flip-card hinge line.
      ctx.fillStyle = 'rgba(42,14,8,0.22)';
      ctx.fillRect(bx, 62, 88, 4);
      ctx.fillStyle = '#cf1b30';
      ctx.font = 'bold 74px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(digits[i], bx + 44, 67);
    }
    scoreTex.needsUpdate = true;
  }
  drawScore(0);

  // 8 glowing 3D combo bulbs (4 left, 4 right of the numeric score plaque).
  const bulbGeo = new SphereGeometry(0.0145 * k, 12, 10);
  const sockGeo = new CylinderGeometry(0.015 * k, 0.017 * k, 0.01 * k, 10);
  const haloGeo = new PlaneGeometry(0.056 * k, 0.056 * k);
  const comboBulbs = [];
  const comboHalos = [];
  const comboMats = [];
  const haloMats = [];

  for (let i = 0; i < 8; i++) {
    const side = i < 4 ? -1 : 1;
    const rank = i < 4 ? 3 - i : i - 4; // symmetrical outward from center
    const bx = side * (plaqueW * 0.5 + 0.048 * k + rank * 0.052 * k);
    const by = 0.002 * k;
    const bz = d * 0.5 + 0.004 * k;

    const sock = new Mesh(sockGeo, goldMat);
    sock.rotation.x = Math.PI / 2;
    sock.position.set(bx, by, bz);

    const bMat = new MeshBasicMaterial({ color: 0x451a18, toneMapped: false });
    const bulb = new Mesh(bulbGeo, bMat);
    bulb.position.set(bx, by, bz + 0.011 * k);

    const hMat = new MeshBasicMaterial({
      map: glowTex,
      color: 0xffe870,
      transparent: true,
      opacity: 0,
      blending: AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const halo = new Mesh(haloGeo, hMat);
    halo.position.set(bx, by, bz + 0.022 * k);

    group.add(sock, bulb, halo);
    comboBulbs.push(bulb);
    comboHalos.push(halo);
    comboMats.push(bMat);
    haloMats.push(hMat);
  }

  // Marquee chasing lamp coordinates around arch perimeter (combined into single InstancedMesh later).
  const marqueePositions = [];
  const nx = 14;
  for (let i = 0; i <= nx; i++) {
    const lx = ((i / nx) - 0.5) * (w - 0.04 * k);
    marqueePositions.push({ x: lx, y: arch.y + h * 0.39, z: arch.z + d * 0.5 + 0.01 * k });
    marqueePositions.push({ x: lx, y: arch.y - h * 0.39, z: arch.z + d * 0.5 + 0.01 * k });
  }

  const tmpCol = new Color();

  return {
    group,
    marqueePositions,
    update(score, streak, twinCelebration, t) {
      drawScore(score);
      const litPairs = Math.min(4, Math.ceil(streak / 2));
      const litSingle = Math.min(8, streak);
      for (let i = 0; i < 8; i++) {
        const rank = i < 4 ? 3 - i : i - 4;
        const on = twinCelebration > 0.05 || rank < litPairs || i < litSingle;
        if (twinCelebration > 0.05) {
          const hue = (t * 2.2 + i * 0.14) % 1;
          tmpCol.setHSL(hue, 0.95, 0.65);
          comboMats[i].color.copy(tmpCol);
          haloMats[i].color.copy(tmpCol);
          const pulse = 0.85 + 0.3 * Math.sin(t * 22 + i);
          haloMats[i].opacity = 0.85 * pulse;
          comboHalos[i].scale.setScalar(1.0 + 0.3 * pulse);
        } else if (on) {
          const pulse = 0.86 + 0.14 * Math.sin(t * 9 + i * 0.8);
          comboMats[i].color.setHex(0xfff18a);
          haloMats[i].color.setHex(0xffdf5c);
          haloMats[i].opacity = 0.72 * pulse;
          comboHalos[i].scale.setScalar(0.92 + 0.24 * pulse);
        } else {
          comboMats[i].color.setHex(0x4a1d19);
          haloMats[i].opacity = 0;
          comboHalos[i].scale.setScalar(0.001);
        }
      }
    },
  };
}

// ---- Expressive Stylized Unrigged Cartoon Critter Rig ----

function createCritterRig(hole, style, shared) {
  const r = hole.r;
  // Root sits at hole center on the 45° stage; local +Z is the pop-out axis.
  const root = new Group();
  root.position.set(hole.u, hole.v, 0);

  // Body frame rotates +90° around X so standard +Y is pop-up height and +Z faces player!
  const body = new Group();
  body.rotation.x = Math.PI / 2;
  root.add(body);

  const furMat = new MeshStandardMaterial({ color: style.fur, roughness: 0.62 });
  const bellyMat = new MeshStandardMaterial({ color: style.belly, roughness: 0.72 });
  const noseMat = new MeshStandardMaterial({ color: style.nose, roughness: 0.24 });
  const cheekMat = new MeshStandardMaterial({ color: style.cheek, roughness: 0.55 });
  const hatMat = new MeshStandardMaterial({ color: style.hat, roughness: 0.22, metalness: 0.12 });

  // Chunky rounded cartoon torso + head (capsule-like silhouette that fits inside holeR).
  const bodyR = r * 0.84;
  const torso = new Mesh(shared.torsoGeo, furMat);
  torso.scale.set(bodyR, bodyR * 1.32, bodyR);
  torso.position.set(0, -bodyR * 0.25, 0);
  body.add(torso);

  const head = new Mesh(shared.sphereGeo, furMat);
  head.scale.set(bodyR * 1.02, bodyR * 0.96, bodyR * 0.98);
  head.position.set(0, bodyR * 0.62, 0);
  body.add(head);

  // Cream belly oval on front.
  const belly = new Mesh(shared.sphereGeo, bellyMat);
  belly.scale.set(bodyR * 0.66, bodyR * 0.82, bodyR * 0.42);
  belly.position.set(0, -bodyR * 0.14, bodyR * 0.68);
  body.add(belly);

  // Cute round ears with pink inner cups.
  for (const side of [-1, 1]) {
    const ear = new Mesh(shared.sphereGeo, furMat);
    ear.scale.set(bodyR * 0.34, bodyR * 0.34, bodyR * 0.20);
    ear.position.set(side * bodyR * 0.78, bodyR * 1.24, -bodyR * 0.06);
    const inner = new Mesh(shared.sphereGeo, cheekMat);
    inner.scale.set(bodyR * 0.20, bodyR * 0.20, bodyR * 0.12);
    inner.position.set(side * bodyR * 0.78, bodyR * 1.24, bodyR * 0.08);
    body.add(ear, inner);
  }

  // Chunky little front paws perched eagerly when popped up.
  for (const side of [-1, 1]) {
    const paw = new Mesh(shared.sphereGeo, furMat);
    paw.scale.set(bodyR * 0.30, bodyR * 0.22, bodyR * 0.34);
    paw.position.set(side * bodyR * 0.56, -bodyR * 0.06, bodyR * 0.74);
    body.add(paw);
  }

  // Face cluster tilted slightly upward (~24°) so standing players see full cartoon face clearly!
  const face = new Group();
  face.position.set(0, bodyR * 0.68, bodyR * 0.72);
  face.rotation.x = -0.36;
  body.add(face);

  // Big readable procedural eyes (sclera + moving pupil + bright catchlight + twin star glint).
  const eyes = [];
  const eyeBaseR = bodyR * 0.31;
  for (const side of [-1, 1]) {
    const eyePivot = new Group();
    eyePivot.position.set(side * bodyR * 0.38, bodyR * 0.16, bodyR * 0.10);

    const sclera = new Mesh(shared.sphereGeo, shared.whiteMat);
    sclera.scale.set(eyeBaseR, eyeBaseR * 1.08, eyeBaseR * 0.74);
    eyePivot.add(sclera);

    const pupilPivot = new Group();
    const pupil = new Mesh(shared.sphereGeo, shared.pupilMat);
    pupil.scale.set(eyeBaseR * 0.54, eyeBaseR * 0.58, eyeBaseR * 0.42);
    pupil.position.set(0, 0, eyeBaseR * 0.58);

    const glint = new Mesh(shared.sphereGeo, shared.glintMat);
    glint.scale.set(eyeBaseR * 0.20, eyeBaseR * 0.20, eyeBaseR * 0.16);
    glint.position.set(eyeBaseR * 0.18, eyeBaseR * 0.18, eyeBaseR * 0.86);

    const twinGlint = new Mesh(shared.starGeo, shared.sparkleMat);
    twinGlint.scale.setScalar(eyeBaseR * 0.42);
    twinGlint.position.set(-eyeBaseR * 0.08, -eyeBaseR * 0.04, eyeBaseR * 0.90);
    twinGlint.visible = false;

    pupilPivot.add(pupil, glint, twinGlint);
    eyePivot.add(pupilPivot);
    face.add(eyePivot);

    eyes.push({ eyePivot, pupilPivot, sclera, pupil, twinGlint, side });
  }

  // Glossy button nose, rosy cheeks, and adorable buck teeth.
  const snout = new Mesh(shared.sphereGeo, bellyMat);
  snout.scale.set(bodyR * 0.44, bodyR * 0.28, bodyR * 0.32);
  snout.position.set(0, -bodyR * 0.16, bodyR * 0.18);
  const nose = new Mesh(shared.sphereGeo, noseMat);
  nose.scale.set(bodyR * 0.22, bodyR * 0.16, bodyR * 0.18);
  nose.position.set(0, -bodyR * 0.08, bodyR * 0.42);
  face.add(snout, nose);

  for (const side of [-1, 1]) {
    const cheek = new Mesh(shared.sphereGeo, cheekMat);
    cheek.scale.set(bodyR * 0.24, bodyR * 0.16, bodyR * 0.12);
    cheek.position.set(side * bodyR * 0.60, -bodyR * 0.14, bodyR * 0.08);
    const tooth = new Mesh(shared.toothGeo, shared.whiteMat);
    tooth.scale.set(bodyR * 0.14, bodyR * 0.20, bodyR * 0.08);
    tooth.position.set(side * bodyR * 0.10, -bodyR * 0.34, bodyR * 0.34);
    face.add(cheek, tooth);
  }

  // Shiny Hard Hat (visible when kind === 'helmet' && helmetOn).
  const helmet = new Group();
  helmet.position.set(0, bodyR * 1.32, 0);
  const hatDome = new Mesh(shared.hatDomeGeo, hatMat);
  hatDome.scale.setScalar(bodyR * 1.04);
  const hatBrim = new Mesh(shared.hatBrimGeo, hatMat);
  hatBrim.scale.setScalar(bodyR * 0.94);
  hatBrim.position.set(0, 0.002, bodyR * 0.06);
  const hatRidge = new Mesh(shared.hatRidgeGeo, shared.whiteMat);
  hatRidge.scale.set(bodyR * 0.20, bodyR * 0.18, bodyR * 1.35);
  hatRidge.position.set(0, bodyR * 0.62, 0);
  helmet.add(hatDome, hatBrim, hatRidge);
  helmet.visible = false;
  body.add(helmet);

  // Orbiting dizzy stars (shown briefly while 'dazed' after helmet BONK!).
  const dizzyGroup = new Group();
  dizzyGroup.position.set(0, bodyR * 1.68, 0);
  for (let s = 0; s < 3; s++) {
    const a = (s * Math.PI * 2) / 3;
    const st = new Mesh(shared.starGeo, shared.sparkleMat);
    st.scale.setScalar(bodyR * 0.30);
    st.position.set(Math.cos(a) * bodyR * 0.72, 0, Math.sin(a) * bodyR * 0.72);
    dizzyGroup.add(st);
  }
  dizzyGroup.visible = false;
  body.add(dizzyGroup);

  // Cheeky party horn (pops out of mouth during comedic miss 'tooting'!).
  const horn = new Group();
  horn.position.set(0, -bodyR * 0.28, bodyR * 0.42);
  const hornCone = new Mesh(shared.hornGeo, shared.hornMat);
  hornCone.rotation.x = Math.PI / 2;
  hornCone.scale.set(bodyR * 0.32, bodyR * 1.35, bodyR * 0.32);
  hornCone.position.set(0, 0, bodyR * 0.68);
  const hornTip = new Mesh(shared.sphereGeo, shared.sparkleMat);
  hornTip.scale.setScalar(bodyR * 0.22);
  hornTip.position.set(0, 0, bodyR * 1.36);
  horn.add(hornCone, hornTip);
  horn.visible = false;
  face.add(horn);

  return {
    root,
    body,
    face,
    eyes,
    helmet,
    hatMat,
    dizzyGroup,
    horn,
    bodyR,
  };
}

// ---- Main Booth Constructor ----

export function createBooth(root, fit) {
  const { PW, PH, k, stage, holes, booth } = fit;
  const glowTex = softGlowTex();
  const ringTex = comicRingTex();
  const backTex = tentBackTex();
  const deckTex = oakDeckTex();
  const poleTex = barberPoleTex();
  const sideApronTex = apronTex();
  const valTex = valanceTex();

  // 1. Stencil mask on the glass plane (z = 0) so the carnival tent behind the glass
  //    renders strictly inside the wall window (stencil bit 0x80).
  const maskGeo = new ShapeGeometry(roundedRectShape(PW - 0.008, PH - 0.008, Math.min(0.05, 0.08 * Math.min(PW, PH))), 6);
  const maskMat = new MeshBasicMaterial({
    colorWrite: false,
    depthWrite: false,
    depthTest: false,
    stencilWrite: true,
    stencilRef: STENCIL_BIT,
    stencilWriteMask: STENCIL_BIT,
    stencilFunc: AlwaysStencilFunc,
    stencilFail: ReplaceStencilOp,
    stencilZFail: ReplaceStencilOp,
    stencilZPass: ReplaceStencilOp,
  });
  const mask = new Mesh(maskGeo, maskMat);
  mask.renderOrder = -90;
  root.add(mask);

  // 2. Recessed Red-and-White Carnival Tent Interior behind glass (stencil 0x80).
  const interior = new Group();
  const backW = booth.halfW * 2;
  const backH = booth.ceil - booth.floor;
  const backY = (booth.ceil + booth.floor) * 0.5;
  const depth = -booth.back;

  const backMat = inBooth(new MeshBasicMaterial({ map: backTex, toneMapped: false }));
  const backWall = new Mesh(new PlaneGeometry(backW, backH), backMat);
  backWall.position.set(0, backY, booth.back);

  const sideMat = inBooth(new MeshStandardMaterial({ map: backTex, roughness: 0.72 }));
  const leftWall = new Mesh(new PlaneGeometry(depth + 0.1, backH), sideMat);
  leftWall.rotation.y = Math.PI / 2;
  leftWall.position.set(-booth.halfW, backY, booth.back * 0.5);
  const rightWall = new Mesh(new PlaneGeometry(depth + 0.1, backH), sideMat);
  rightWall.rotation.y = -Math.PI / 2;
  rightWall.position.set(booth.halfW, backY, booth.back * 0.5);

  const floorMat = inBooth(new MeshStandardMaterial({ color: 0x6b3218, roughness: 0.75 }));
  const floorPlane = new Mesh(new PlaneGeometry(backW, depth + 0.1), floorMat);
  floorPlane.rotation.x = -Math.PI / 2;
  floorPlane.position.set(0, booth.floor, booth.back * 0.5);

  const ceilMat = inBooth(new MeshStandardMaterial({ color: 0x45121d, roughness: 0.85 }));
  const ceilPlane = new Mesh(new PlaneGeometry(backW, depth + 0.1), ceilMat);
  ceilPlane.rotation.x = Math.PI / 2;
  ceilPlane.position.set(0, booth.ceil, booth.back * 0.5);

  interior.add(backWall, leftWall, rightWall, floorPlane, ceilPlane);

  // Cheerful carnival pennant bunting draped inside the tent!
  const flagGeo = new ConeGeometry(0.036 * k, 0.068 * k, 3);
  flagGeo.rotateZ(Math.PI);
  const buntingCount = 13;
  const buntingY = PH * 0.30;
  for (let i = 0; i < buntingCount; i++) {
    const u = i / (buntingCount - 1);
    const fx = (u - 0.5) * (PW * 1.15);
    const sag = 0.08 * k * 4 * u * (1 - u);
    const flag = new Mesh(flagGeo, inBooth(new MeshStandardMaterial({ color: BUNTING_COLORS[i % BUNTING_COLORS.length], roughness: 0.45 })));
    flag.position.set(fx, buntingY - sag, booth.back * 0.45);
    interior.add(flag);
  }
  root.add(interior);

  // 3. In-Room Red-and-White Carnival Stall Frame, Pillars, Awning Valance & Arch.
  const frameGroup = new Group();
  const poleMat = new MeshStandardMaterial({ map: poleTex, roughness: 0.4 });
  const goldMat = new MeshStandardMaterial({ color: 0xf4c23e, roughness: 0.25, metalness: 0.55 });
  const redMat = new MeshStandardMaterial({ color: 0xd92234, roughness: 0.42 });

  const pillarH = PH + 0.06 * k;
  const pillarGeo = new CylinderGeometry(0.026 * k, 0.028 * k, pillarH, 16);
  const finialGeo = new SphereGeometry(0.036 * k, 14, 10);
  const marqueePositions = [];

  for (const side of [-1, 1]) {
    const px = side * (PW * 0.5 + 0.014 * k);
    const pillar = new Mesh(pillarGeo, poleMat);
    pillar.position.set(px, 0, 0.055 * k);
    const topCap = new Mesh(finialGeo, goldMat);
    topCap.position.set(px, PH * 0.5 + 0.05 * k, 0.055 * k);
    const botCap = new Mesh(finialGeo, goldMat);
    botCap.position.set(px, -PH * 0.5 - 0.02 * k, 0.055 * k);
    frameGroup.add(pillar, topCap, botCap);

    // Side marquee bulbs down both pillars.
    for (let j = 0; j < 6; j++) {
      const ly = -PH * 0.42 + (j / 5) * (PH * 0.80);
      marqueePositions.push({ x: px, y: ly, z: 0.085 * k });
    }
  }

  // Scalloped red-and-cream carnival awning valance right under the top arch.
  const valanceMat = new MeshBasicMaterial({ map: valTex, transparent: true, side: DoubleSide, toneMapped: false });
  const valance = new Mesh(new PlaneGeometry(PW + 0.05 * k, 0.11 * k), valanceMat);
  valance.position.set(0, PH * 0.5 - 0.11 * k, 0.082 * k);
  frameGroup.add(valance);

  // Lower booth sill molding.
  const sill = new Mesh(new BoxGeometry(PW + 0.06 * k, 0.032 * k, 0.05 * k), redMat);
  sill.position.set(0, -PH * 0.5 - 0.006 * k, 0.03 * k);
  frameGroup.add(sill);

  // Top marquee arch with diegetic bold numeric score & 8 combo bulbs.
  const archUI = createTopArch(fit, glowTex);
  frameGroup.add(archUI.group);
  for (let i = 0; i < archUI.marqueePositions.length; i++) {
    marqueePositions.push(archUI.marqueePositions[i]);
  }

  // Single InstancedMesh draw call for all warm chasing marquee bulbs.
  const bulbMesh = new InstancedMesh(
    new SphereGeometry(0.0105 * k, 10, 8),
    new MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
    marqueePositions.length,
  );
  bulbMesh.frustumCulled = false;
  const _m = new Matrix4();
  for (let i = 0; i < marqueePositions.length; i++) {
    const p = marqueePositions[i];
    _m.makeTranslation(p.x, p.y, p.z);
    bulbMesh.setMatrixAt(i, _m);
  }
  bulbMesh.instanceMatrix.needsUpdate = true;
  frameGroup.add(bulbMesh);
  root.add(frameGroup);

  // 4. Chunky 45° Tilted Wooden Critter Stage protruding toward the player!
  const stageGroup = new Group();
  stageGroup.position.set(stage.x, stage.y, stage.z);
  stageGroup.rotation.x = -stage.tilt; // +Z points perpendicular out at 45° toward player!
  root.add(stageGroup);

  const deckMat = new MeshStandardMaterial({ map: deckTex, roughness: 0.56 });
  const rimBaseMat = new MeshStandardMaterial({ color: 0x995220, roughness: 0.45 });
  const wellMat = new MeshBasicMaterial({ color: 0x160a08, side: DoubleSide, toneMapped: false });
  const cabinetApronMat = new MeshStandardMaterial({ map: sideApronTex, roughness: 0.48 });

  // Solid wooden top deck with 7 real circular holes punched out.
  const deckGeo = createStageDeckGeometry(stage.w, stage.h, 0.034 * fit.s, holes);
  const deckMesh = new Mesh(deckGeo, deckMat);
  stageGroup.add(deckMesh);

  // Chunky wooden stage cabinet housing underneath (closes off retracted critters cleanly).
  const boxDepth = stage.thick;
  const wallT = 0.022 * fit.s;
  const backPlate = new Mesh(new BoxGeometry(stage.w, stage.h, wallT), new MeshStandardMaterial({ color: 0x451c10, roughness: 0.72 }));
  backPlate.position.set(0, 0, -boxDepth);
  const leftSide = new Mesh(new BoxGeometry(wallT, stage.h, boxDepth), cabinetApronMat);
  leftSide.position.set(-stage.w * 0.5 + wallT * 0.5, 0, -boxDepth * 0.5);
  const rightSide = new Mesh(new BoxGeometry(wallT, stage.h, boxDepth), cabinetApronMat);
  rightSide.position.set(stage.w * 0.5 - wallT * 0.5, 0, -boxDepth * 0.5);
  const topLip = new Mesh(new BoxGeometry(stage.w + 0.024 * fit.s, wallT * 1.2, boxDepth + 0.01 * fit.s), redMat);
  topLip.position.set(0, stage.h * 0.5 + wallT * 0.25, -boxDepth * 0.5);
  const frontBumper = new Mesh(new BoxGeometry(stage.w + 0.028 * fit.s, wallT * 1.5, boxDepth + 0.018 * fit.s), redMat);
  frontBumper.position.set(0, -stage.h * 0.5 - wallT * 0.35, -boxDepth * 0.5);
  const frontGoldRail = new Mesh(new BoxGeometry(stage.w + 0.034 * fit.s, 0.014 * fit.s, 0.018 * fit.s), goldMat);
  frontGoldRail.position.set(0, -stage.h * 0.5 - wallT * 0.2, 0.014 * fit.s);
  const topGoldRail = new Mesh(new BoxGeometry(stage.w + 0.034 * fit.s, 0.014 * fit.s, 0.018 * fit.s), goldMat);
  topGoldRail.position.set(0, stage.h * 0.5 + wallT * 0.2, 0.014 * fit.s);
  stageGroup.add(backPlate, leftSide, rightSide, topLip, frontBumper, frontGoldRail, topGoldRail);

  // Angled support brackets visually anchoring the protruding 45° stage back to the stall frame
  // (placed outside the outer hole wells and beneath the cabinet floor so wells stay pitch-dark).
  const bracketDepth = Math.max(0.12, stage.z - stage.thick * 0.55);
  const bracketGeo = new BoxGeometry(0.026 * fit.s, 0.065 * fit.s, bracketDepth);
  for (const side of [-1, 1]) {
    const br = new Mesh(bracketGeo, redMat);
    br.position.set(stage.x + side * (stage.w * 0.495), stage.y - 0.17 * fit.s, bracketDepth * 0.5);
    root.add(br);
  }

  // Thick beveled wooden rims + recessed dark hole wells for all 7 holes.
  const rimGeo = createBeveledRimGeometry(stage.holeR);
  const wellCylGeo = new CylinderGeometry(stage.holeR * 0.98, stage.holeR * 0.98, boxDepth - 0.015, 22, 1, true);
  wellCylGeo.rotateX(Math.PI / 2);
  const wellCapGeo = new PlaneGeometry(stage.holeR * 2.1, stage.holeR * 2.1);

  const rimMats = [];
  for (let i = 0; i < holes.length; i++) {
    const h = holes[i];
    const rMat = rimBaseMat.clone();
    rimMats.push(rMat);
    const rim = new Mesh(rimGeo, rMat);
    rim.position.set(h.u, h.v, 0);

    const well = new Mesh(wellCylGeo, wellMat);
    well.position.set(h.u, h.v, -(boxDepth - 0.015) * 0.5 - 0.004);

    const wellCap = new Mesh(wellCapGeo, wellMat);
    wellCap.position.set(h.u, h.v, -boxDepth + 0.014);

    stageGroup.add(rim, well, wellCap);
  }
  rimBaseMat.dispose();

  // 5. Shared geometries/materials for the 7 pre-allocated Cartoon Critter rigs.
  const shared = {
    torsoGeo: new CylinderGeometry(0.84, 0.94, 1.35, 18),
    sphereGeo: new SphereGeometry(1, 16, 12),
    toothGeo: new BoxGeometry(1, 1, 1),
    hatDomeGeo: new SphereGeometry(1, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hatBrimGeo: createHardHatBrimGeometry(1),
    hatRidgeGeo: new BoxGeometry(1, 1, 1),
    hornGeo: new ConeGeometry(1, 1, 12),
    starGeo: createStarGeometry(1, 0.44, 0.28),
    whiteMat: new MeshStandardMaterial({ color: 0xffffff, roughness: 0.25 }),
    pupilMat: new MeshBasicMaterial({ color: 0x160f1d, toneMapped: false }),
    glintMat: new MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
    sparkleMat: new MeshBasicMaterial({ color: 0xffe94a, toneMapped: false }),
    hornMat: new MeshStandardMaterial({ color: 0xff4081, roughness: 0.35 }),
  };

  const critterRigs = holes.map((h, i) => {
    const rig = createCritterRig(h, CRITTER_STYLES[i % CRITTER_STYLES.length], shared);
    stageGroup.add(rig.root);
    return rig;
  });

  // 6. Pooled Flying Hard Hats (pre-allocated in booth root space for BONK pops).
  const flyingHats = [];
  for (let i = 0; i < HAT_POOL; i++) {
    const g = new Group();
    const m = new MeshStandardMaterial({ color: 0xffd233, roughness: 0.2, metalness: 0.12 });
    const br = stage.holeR * 0.84;
    const dMesh = new Mesh(shared.hatDomeGeo, m);
    dMesh.scale.setScalar(br * 1.04);
    const bMesh = new Mesh(shared.hatBrimGeo, m);
    bMesh.scale.setScalar(br * 0.94);
    bMesh.position.set(0, 0.002, br * 0.06);
    const rMesh = new Mesh(shared.hatRidgeGeo, shared.whiteMat);
    rMesh.scale.set(br * 0.20, br * 0.18, br * 1.35);
    rMesh.position.set(0, br * 0.62, 0);
    g.add(dMesh, bMesh, rMesh);
    g.visible = false;
    root.add(g);
    flyingHats.push({
      group: g,
      mat: m,
      active: false,
      t: 0,
      life: 0.9,
      x: 0, y: 0, z: 0,
      vx: 0, vy: 0, vz: 0,
      rx: 0, ry: 0, rz: 0,
      vrx: 0, vry: 0, vrz: 0,
    });
  }

  // 7. Pooled Comic Rim Ring Ripples (flush with 45° stage deck).
  const ringGeo = new PlaneGeometry(1, 1);
  const rings = [];
  for (let i = 0; i < RING_POOL; i++) {
    const mat = new MeshBasicMaterial({
      map: ringTex,
      color: 0xffe44d,
      transparent: true,
      opacity: 0,
      blending: AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const mesh = new Mesh(ringGeo, mat);
    mesh.visible = false;
    mesh.renderOrder = 6;
    stageGroup.add(mesh);
    rings.push({ mesh, mat, active: false, t: 0, life: 0.36, baseR: stage.holeR * 2.1, maxR: stage.holeR * 4.4 });
  }

  // 8. Pooled Comic Star & Confetti Particles (single InstancedMesh, zero allocations).
  const starInst = new InstancedMesh(
    shared.starGeo,
    new MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
    STAR_POOL,
  );
  starInst.instanceMatrix.setUsage(DynamicDrawUsage);
  starInst.frustumCulled = false;
  root.add(starInst);

  const stars = [];
  const _hideMat = new Matrix4().makeScale(0.0001, 0.0001, 0.0001);
  const _initCol = new Color(0xffffff);
  for (let i = 0; i < STAR_POOL; i++) {
    starInst.setMatrixAt(i, _hideMat);
    starInst.setColorAt(i, _initCol);
    stars.push({
      active: false,
      t: 0,
      life: 0.6,
      x: 0, y: 0, z: 0,
      vx: 0, vy: 0, vz: 0,
      rx: 0, ry: 0, rz: 0,
      vrx: 0, vry: 0, vrz: 0,
      size: 0.02,
    });
  }
  starInst.instanceMatrix.needsUpdate = true;
  if (starInst.instanceColor) starInst.instanceColor.needsUpdate = true;

  // Scratch math objects pre-allocated once (zero GC inside update()).
  const _mat = new Matrix4();
  const _pos = new Vector3();
  const _quat = new Quaternion();
  const _scale = new Vector3();
  const _euler = new Euler();
  const _col = new Color();
  const _lampOn = new Color(0xfff2ba);
  const _lampOff = new Color(0xd67c32);
  const _lampHot = new Color(0xffffff);
  const _rimBaseCol = new Color(0x995220);
  const _rimHoverCol = new Color(0xffc947);
  const _eyeStage = { u: 0, v: 0, w: 0 };
  const _boothPt = { x: 0, y: 0, z: 0 };
  let lastLampStep = -1;
  let starCursor = 0;
  let ringCursor = 0;
  let hatCursor = 0;

  // ---- Pooled VFX Spawners (zero allocations) ----

  function flashRing(holeId, colorHex = 0xffe44d, big = false) {
    const h = holes[holeId];
    if (!h) return;
    const r = rings[ringCursor];
    ringCursor = (ringCursor + 1) % RING_POOL;
    r.active = true;
    r.t = 0;
    r.life = big ? 0.44 : 0.34;
    r.baseR = h.r * 2.1;
    r.maxR = h.r * (big ? 5.2 : 4.2);
    r.mat.color.setHex(colorHex);
    r.mat.opacity = 1;
    r.mesh.position.set(h.u, h.v, 0.022);
    r.mesh.scale.setScalar(r.baseR);
    r.mesh.visible = true;
  }

  function burstStars(holeId, count = 14, colorHex = null, speedMult = 1) {
    const h = holes[holeId];
    if (!h) return;
    stageToBooth(stage, h.u, h.v, stage.popHeight * 0.72, _boothPt);
    const nx = stage.normal.x;
    const ny = stage.normal.y;
    const nz = stage.normal.z;

    for (let i = 0; i < count; i++) {
      const p = stars[starCursor];
      starCursor = (starCursor + 1) % STAR_POOL;
      const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
      const spread = (0.32 + Math.random() * 0.65) * speedMult;
      const popBoost = (0.45 + Math.random() * 0.55) * speedMult;

      p.active = true;
      p.t = 0;
      p.life = 0.48 + Math.random() * 0.36;
      p.x = _boothPt.x;
      p.y = _boothPt.y;
      p.z = _boothPt.z;
      p.vx = Math.cos(angle) * spread;
      p.vy = ny * popBoost + Math.sin(angle) * spread * 0.5 + 0.38;
      p.vz = nz * popBoost + Math.sin(angle) * spread * 0.35;
      p.rx = Math.random() * 6.28;
      p.ry = Math.random() * 6.28;
      p.rz = Math.random() * 6.28;
      p.vrx = (Math.random() - 0.5) * 14;
      p.vry = (Math.random() - 0.5) * 14;
      p.vrz = (Math.random() - 0.5) * 14;
      p.size = (0.015 + Math.random() * 0.012) * fit.s;

      const hex = colorHex != null ? colorHex : BURST_COLORS[i % BURST_COLORS.length];
      _col.setHex(hex);
      starInst.setColorAt(starCursor === 0 ? STAR_POOL - 1 : starCursor - 1, _col);
    }
    if (starInst.instanceColor) starInst.instanceColor.needsUpdate = true;
  }

  function launchHelmet(holeId, helmetColor) {
    const h = holes[holeId];
    if (!h) return;
    const hat = flyingHats[hatCursor];
    hatCursor = (hatCursor + 1) % HAT_POOL;
    stageToBooth(stage, h.u, h.v, stage.popHeight * 1.05, _boothPt);

    hat.active = true;
    hat.t = 0;
    hat.life = 0.85;
    hat.mat.color.setHex(helmetColor);
    hat.x = _boothPt.x;
    hat.y = _boothPt.y;
    hat.z = _boothPt.z;
    // Spin up and playfully off to the side so it never flies into the player's eyes.
    const sideDir = h.u >= 0 ? 1 : -1;
    hat.vx = sideDir * (0.45 + Math.random() * 0.35);
    hat.vy = 1.65 + Math.random() * 0.35;
    hat.vz = 0.25 + Math.random() * 0.2;
    hat.rx = -stage.tilt + Math.PI / 2;
    hat.ry = 0;
    hat.rz = 0;
    hat.vrx = 12;
    hat.vry = sideDir * 9;
    hat.vrz = sideDir * 14;
    hat.group.position.set(hat.x, hat.y, hat.z);
    hat.group.visible = true;
  }

  // ---- Per-Frame Visual Sync (zero allocations) ----

  function update(dt, t, simState, hoverArray, eyeBooth) {
    // 1. Update diegetic score & combo bulbs on top arch.
    archUI.update(simState.score, simState.streak, simState.twinCelebration, t);

    // 2. Update marquee chasing bulbs at 6 Hz (or celebratory flash on twin combo).
    const step = Math.floor(t * (simState.twinCelebration > 0.05 ? 16 : 6));
    if (step !== lastLampStep) {
      lastLampStep = step;
      for (let i = 0; i < marqueePositions.length; i++) {
        const col = simState.twinCelebration > 0.05
          ? ((i + step) % 2 === 0 ? _lampHot : _lampOn)
          : ((i + step) % 3 === 0 ? _lampOff : _lampOn);
        bulbMesh.setColorAt(i, col);
      }
      if (bulbMesh.instanceColor) bulbMesh.instanceColor.needsUpdate = true;
    }

    // 3. Transform player head eye position into stage coordinates once for procedural eye tracking.
    boothToStage(stage, eyeBooth.x, eyeBooth.y, eyeBooth.z, _eyeStage);

    // 4. Pose all 7 critters + beveled hole rim highlights.
    const critters = simState.critters;
    for (let i = 0; i < critters.length; i++) {
      const c = critters[i];
      const rig = critterRigs[i];
      const h = holes[i];

      // Subtle rim warmth when a hand hovers over an active hole.
      const hv = hoverArray ? hoverArray[i] : 0;
      const activeGlow = c.state === 'hidden' ? hv * 0.18 : hv * 0.85 + (c.kind === 'twin' ? 0.25 + 0.15 * Math.sin(t * 10) : 0);
      rimMats[i].color.copy(_rimBaseCol).lerp(_rimHoverCol, clamp(activeGlow, 0, 1));

      if (c.state === 'hidden' || c.pop <= 0.005) {
        rig.root.visible = false;
        continue;
      }

      rig.root.visible = true;

      // Slide smoothly perpendicular to the 45° stage (local +Z).
      // Base offset hides body cleanly inside hole well when pop == 0.
      const popZ = (c.pop - 1) * stage.popHeight + stage.popHeight * 0.42;
      rig.root.position.set(h.u, h.v, popZ);

      // Instant comic squash along pop axis (local Z) with symmetric elastic radial bulge (X, Y).
      const sq = c.squash;
      const sx = 1 + 0.48 * sq;
      const sz = Math.max(0.16, 1 - 0.82 * sq);
      rig.root.scale.set(sx, sx, sz);

      // Playful idle bob / cheeky giggle wiggle / dazed wobble.
      let swayZ = 0;
      let yawY = 0;
      if (c.state === 'tooting') {
        swayZ = Math.sin(c.wiggle) * 0.24;
        yawY = Math.cos(c.wiggle * 0.7) * 0.22;
      } else if (c.state === 'dazed') {
        swayZ = Math.sin(c.dazedSpin) * 0.18;
        yawY = Math.sin(c.dazedSpin * 0.6) * 0.28;
      } else {
        swayZ = Math.sin(c.wiggle + i) * 0.05;
        // Gently turn head toward player's horizontal position.
        yawY = clamp((_eyeStage.u - h.u) * 0.65, -0.35, 0.35);
      }
      rig.body.rotation.set(Math.PI / 2, yawY, swayZ);

      // Hard hat visibility & color.
      rig.helmet.visible = c.kind === 'helmet' && c.helmetOn;
      if (rig.helmet.visible) {
        rig.hatMat.color.setHex(c.helmetColor);
      }

      // Dizzy orbiting stars while dazed after helmet BONK.
      rig.dizzyGroup.visible = c.state === 'dazed';
      if (rig.dizzyGroup.visible) {
        rig.dizzyGroup.rotation.y = c.dazedSpin;
      }

      // Party horn during comedic miss TOOT!
      rig.horn.visible = c.state === 'tooting' && c.horn > 0.04;
      if (rig.horn.visible) {
        rig.horn.scale.set(1, 1, 0.25 + c.horn * 0.95);
      }

      // Expressive procedural eyes looking directly at the player's head!
      const popW = c.pop * stage.popHeight;
      const lookX = _eyeStage.u - h.u;
      const lookY = _eyeStage.w - popW;
      const lookZ = Math.max(0.18, -(_eyeStage.v - h.v) + 0.32);
      const invLen = 1 / Math.hypot(lookX, lookY, lookZ);
      const aimYaw = clamp(Math.atan2(lookX * invLen, lookZ * invLen), -0.45, 0.45);
      const aimPitch = clamp(-Math.asin(clamp(lookY * invLen, -0.8, 0.8)) * 0.55, -0.32, 0.28);

      for (let ei = 0; ei < 2; ei++) {
        const e = rig.eyes[ei];
        if (c.state === 'dazed') {
          // Wide startled spinning eyes after helmet pops off!
          e.sclera.scale.set(rig.bodyR * 0.37, rig.bodyR * 0.40, rig.bodyR * 0.28);
          e.pupilPivot.rotation.set(
            Math.sin(c.dazedSpin + ei * Math.PI) * 0.34,
            Math.cos(c.dazedSpin + ei * Math.PI) * 0.34,
            0,
          );
          e.twinGlint.visible = false;
        } else if (c.state === 'tooting') {
          // Cheeky squinting happy eyes while blowing party horn!
          e.sclera.scale.set(rig.bodyR * 0.33, rig.bodyR * 0.16, rig.bodyR * 0.24);
          e.pupilPivot.rotation.set(0, aimYaw * 0.5, 0);
          e.twinGlint.visible = false;
        } else {
          // Big lively eyes tracking the player's head!
          const twinBoost = c.kind === 'twin' ? 1.12 : 1;
          e.sclera.scale.set(rig.bodyR * 0.31 * twinBoost, rig.bodyR * 0.335 * twinBoost, rig.bodyR * 0.23);
          e.pupilPivot.rotation.set(aimPitch, aimYaw, 0);
          e.twinGlint.visible = c.kind === 'twin';
          if (e.twinGlint.visible) {
            e.twinGlint.rotation.z = t * 5 + ei;
          }
        }
      }
    }

    // 5. Step pooled rim ring ripples.
    for (let i = 0; i < RING_POOL; i++) {
      const r = rings[i];
      if (!r.active) continue;
      r.t += dt;
      const u = r.t / r.life;
      if (u >= 1) {
        r.active = false;
        r.mesh.visible = false;
        continue;
      }
      const easeOut = 1 - (1 - u) * (1 - u);
      r.mesh.scale.setScalar(r.baseR + (r.maxR - r.baseR) * easeOut);
      r.mat.opacity = (1 - u) * (1 - u);
    }

    // 6. Step pooled flying hard hats.
    for (let i = 0; i < HAT_POOL; i++) {
      const hat = flyingHats[i];
      if (!hat.active) continue;
      hat.t += dt;
      if (hat.t >= hat.life) {
        hat.active = false;
        hat.group.visible = false;
        continue;
      }
      hat.vy -= 5.8 * dt;
      hat.x += hat.vx * dt;
      hat.y += hat.vy * dt;
      hat.z += hat.vz * dt;
      hat.rx += hat.vrx * dt;
      hat.ry += hat.vry * dt;
      hat.rz += hat.vrz * dt;
      const fade = clamp(1 - Math.max(0, (hat.t - hat.life * 0.6) / (hat.life * 0.4)), 0.01, 1);
      hat.group.position.set(hat.x, hat.y, hat.z);
      hat.group.rotation.set(hat.rx, hat.ry, hat.rz);
      hat.group.scale.setScalar(fade);
    }

    // 7. Step pooled comic star particles (single InstancedMesh update).
    let starsDirty = false;
    for (let i = 0; i < STAR_POOL; i++) {
      const p = stars[i];
      if (!p.active) continue;
      starsDirty = true;
      p.t += dt;
      if (p.t >= p.life) {
        p.active = false;
        starInst.setMatrixAt(i, _hideMat);
        continue;
      }
      const drag = Math.exp(-1.6 * dt);
      p.vx *= drag;
      p.vz *= drag;
      p.vy = p.vy * drag - 2.6 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.rx += p.vrx * dt;
      p.ry += p.vry * dt;
      p.rz += p.vrz * dt;

      const u = p.t / p.life;
      const sc = p.size * (1 - u * u) * (u < 0.14 ? 0.5 + (u / 0.14) * 0.7 : 1);
      _pos.set(p.x, p.y, p.z);
      _euler.set(p.rx, p.ry, p.rz);
      _quat.setFromEuler(_euler);
      _scale.setScalar(Math.max(0.0001, sc));
      _mat.compose(_pos, _quat, _scale);
      starInst.setMatrixAt(i, _mat);
    }
    if (starsDirty) starInst.instanceMatrix.needsUpdate = true;
  }

  return {
    stageGroup,
    flashRing,
    burstStars,
    launchHelmet,
    update,
  };
}

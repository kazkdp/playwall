// Beat Flow's studio-quality 3D Song Select Showcase & 3D Finish Stars:
//   1. createSongSelect(free, win, tracks):
//      - 4 custom GLSL Fresnel Crystal Orbs with swirling internal caustics,
//        view-angle iridescence, and passthrough-safe GLOW blending (zero
//        transmission passes -> smooth 90 Hz on Quest 3).
//      - 4 bespoke composite sculpted 3D instrument emblems rotating inside each
//        crystal shell (Synth Equalizer + Lightning, Electric Violin + Bow,
//        Twin Chime Bells + Music Note, Funky Brass Horn + Disco Crystal + Step Chevrons).
//      - Counter-rotating metallic & luminous gyroscopic rings, floating 3D
//        beveled Golden Star Gems for earned records, and borderless frameless
//        track typography (zero dark rounded boxes, zero instruction sentences).
//      - Diegetic animated 3D Ghost Hand that gently glides forward and taps an
//        orb with a contact ripple so kids understand immediately with zero text;
//        fades out cleanly the moment either real hand reaches within 0.45 m.
//   2. createFinishStars(free, clip):
//      - Sequential spring-animated 3D beveled Golden Star Gems (1-3 stars)
//        for the frameless end-of-song celebration.
import { GLOW } from './clip.js';
import {
  Group, Mesh, SphereGeometry, TorusGeometry, PlaneGeometry, BoxGeometry,
  CylinderGeometry, CapsuleGeometry, OctahedronGeometry, LatheGeometry,
  ExtrudeGeometry, Shape, Vector2, Vector3, Color, DoubleSide, FrontSide,
  MeshStandardMaterial, MeshBasicMaterial, ShaderMaterial,
} from '@iwsdk/core';
import { canvasTex } from '../kit.js';

const ORB_HEX = [0x00f0ff, 0xff3ed6, 0xffc830, 0x4dff6b];
const ORB_SEC = [0x6f7bff, 0xff9ae8, 0xfff0a0, 0x00f0b5];
const ORB_CSS = ['#72f7ff', '#ff8ce6', '#ffe066', '#72ff8e'];
const SIDES = ['left', 'right'];

// ---- Shared Beveled 5-Point Star Geometry (real 3D metallic gem) ----
function createStarGeometry(outerR = 1, innerR = 0.44, depth = 0.22) {
  const sh = new Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + i * (Math.PI / 5);
    const r = i % 2 === 0 ? outerR : innerR;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i === 0) sh.moveTo(x, y); else sh.lineTo(x, y);
  }
  sh.closePath();
  const geo = new ExtrudeGeometry(sh, {
    depth,
    bevelEnabled: true,
    bevelThickness: depth * 0.42,
    bevelSize: outerR * 0.09,
    bevelSegments: 2,
    curveSegments: 1,
  });
  geo.center();
  return geo;
}

// ---- Custom GLSL Fresnel Crystal Shell Shader (passthrough-safe GLOW) ----
function createCrystalMaterial(win, primaryHex, secondaryHex) {
  const VERT = `
    uniform mat4 uToWall;
    varying vec3 vN;
    varying vec3 vV;
    varying vec3 vLocal;
    varying vec3 vWallP;
    void main() {
      vLocal = normalize(position);
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vN = normalize(normalMatrix * normal);
      vV = normalize(-mv.xyz);
      vWallP = (uToWall * modelMatrix * vec4(position, 1.0)).xyz;
      gl_Position = projectionMatrix * mv;
    }
  `;
  const FRAG = `
    ${win.GLSL_FRAG_HEAD}
    uniform vec3 uColA;
    uniform vec3 uColB;
    uniform float uTime;
    uniform float uHover;
    uniform float uBeat;
    uniform float uEmerge;
    uniform float uTap;
    varying vec3 vN;
    varying vec3 vV;
    varying vec3 vLocal;
    varying vec3 vWallP;
    void main() {
      windowDiscard(vWallP);
      vec3 N = normalize(vN);
      vec3 V = normalize(vV);
      float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
      float fres = pow(1.0 - ndv, 2.35);
      float rimSharp = pow(1.0 - ndv, 5.2);

      // Swirling internal harmonic caustic ribbons
      float t = uTime * (1.35 + uHover * 1.1);
      float waveA = sin(vLocal.y * 8.5 + t * 1.6 + sin(vLocal.x * 5.5 - t * 0.9) * 1.4);
      float waveB = cos(vLocal.x * 7.0 - t * 1.2 + vLocal.z * 6.0);
      float caustic = smoothstep(0.35, 0.96, 0.5 + 0.5 * waveA * waveB);

      // Studio specular glint from upper-front key light
      vec3 L = normalize(vec3(0.35, 0.82, 0.52));
      vec3 H = normalize(L + V);
      float spec = pow(max(dot(N, H), 0.0), 42.0);

      // Subtle iridescent hue blend across Fresnel rim
      float iri = 0.5 + 0.5 * sin(vLocal.y * 4.5 + vLocal.x * 3.5 + uTime * 0.9);
      vec3 crystalCol = mix(uColA, uColB, 0.25 + 0.45 * iri * fres);

      float glowK = 0.72 + 0.52 * uHover + 0.22 * uBeat + 0.65 * uTap;
      vec3 c = crystalCol * (0.06 + 0.14 * caustic + 0.95 * fres) * glowK;
      c += vec3(1.0) * (rimSharp * (0.48 + 0.45 * uHover + 0.6 * uTap) + spec * 0.78);

      float alpha = clamp((0.18 + 0.82 * fres + 0.22 * caustic + spec * 0.65) * uEmerge, 0.0, 1.0);
      gl_FragColor = vec4(c * uEmerge, alpha);
    }
  `;
  return new ShaderMaterial({
    uniforms: {
      uEyeW: win.U.uEyeW,
      uHalf: win.U.uHalf,
      uToWall: win.U.uToWall,
      uColA: { value: new Color(primaryHex) },
      uColB: { value: new Color(secondaryHex) },
      uTime: { value: 0 },
      uHover: { value: 0 },
      uBeat: { value: 0 },
      uEmerge: { value: 0 },
      uTap: { value: 0 },
    },
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: true,
    ...GLOW,
    depthWrite: false,
    side: FrontSide,
    toneMapped: false,
  });
}

// ---- Bespoke Composite 3D Instrument Emblems (3-9 PBR parts per song) ----
function buildEmblem(idx, accentHex, secHex, clip, trackDisposable) {
  const root = new Group();
  const keepG = g => { trackDisposable.geos.push(g); return g; };
  const keepM = m => { clip(m); trackDisposable.mats.push(m); return m; };

  const metalAccent = keepM(new MeshStandardMaterial({
    color: accentHex, emissive: accentHex, emissiveIntensity: 0.48,
    metalness: 0.84, roughness: 0.18,
  }));
  const brightCore = keepM(new MeshStandardMaterial({
    color: 0xffffff, emissive: secHex, emissiveIntensity: 0.65,
    metalness: 0.65, roughness: 0.14,
  }));
  const darkChrome = keepM(new MeshStandardMaterial({
    color: 0x2a2444, emissive: accentHex, emissiveIntensity: 0.16,
    metalness: 0.92, roughness: 0.22,
  }));

  let anim = null;

  if (idx === 0) {
    // Track 0 — NEON BOUNCE (Electric Synth): 5 dynamic EQ columns + beveled lightning wave + base halo
    const plinthG = keepG(new TorusGeometry(0.46, 0.036, 10, 28));
    const plinth = new Mesh(plinthG, darkChrome);
    plinth.rotation.x = Math.PI * 0.5;
    plinth.position.y = -0.34;
    root.add(plinth);

    const barG = keepG(new BoxGeometry(0.105, 1, 0.095));
    const bars = [];
    const heights = [0.36, 0.62, 0.82, 0.54, 0.34];
    for (let i = 0; i < 5; i++) {
      const m = new Mesh(barG, i === 2 ? brightCore : metalAccent);
      m.position.set((i - 2) * 0.16, -0.30 + heights[i] * 0.5, -0.04);
      m.scale.y = heights[i];
      root.add(m);
      bars.push({ mesh: m, base: heights[i], phase: i * 1.15 });
    }
    // Beveled lightning bolt crest across the front
    const bolt = new Shape();
    bolt.moveTo(0.08, 0.46); bolt.lineTo(-0.22, 0.04); bolt.lineTo(-0.02, 0.04);
    bolt.lineTo(-0.14, -0.44); bolt.lineTo(0.24, -0.02); bolt.lineTo(0.03, -0.02);
    bolt.closePath();
    const boltG = keepG(new ExtrudeGeometry(bolt, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.014, bevelSegments: 2 }));
    boltG.center();
    const boltMesh = new Mesh(boltG, brightCore);
    boltMesh.position.set(0, 0.04, 0.12);
    root.add(boltMesh);

    anim = (t, beat) => {
      for (const b of bars) {
        const s = b.base * (0.76 + 0.32 * Math.sin(t * 5.2 + b.phase) + 0.24 * beat);
        b.mesh.scale.y = Math.max(0.18, s);
        b.mesh.position.y = -0.30 + b.mesh.scale.y * 0.5;
      }
      boltMesh.scale.setScalar(1 + 0.08 * beat);
    };
  } else if (idx === 1) {
    // Track 1 — STARLIGHT STRINGS (Electric Violin): Sculpted beveled violin body + neck + scroll + sweeping golden bow
    const body = new Shape();
    body.moveTo(0, -0.44);
    body.bezierCurveTo(0.32, -0.44, 0.34, -0.14, 0.14, -0.05);
    body.bezierCurveTo(0.10, 0.0, 0.10, 0.06, 0.14, 0.10);
    body.bezierCurveTo(0.26, 0.17, 0.24, 0.36, 0, 0.38);
    body.bezierCurveTo(-0.24, 0.36, -0.26, 0.17, -0.14, 0.10);
    body.bezierCurveTo(-0.10, 0.06, -0.10, 0.0, -0.14, -0.05);
    body.bezierCurveTo(-0.34, -0.14, -0.32, -0.44, 0, -0.44);
    const bodyG = keepG(new ExtrudeGeometry(body, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.02, bevelSegments: 2, curveSegments: 14 }));
    bodyG.center();

    const violin = new Group();
    violin.rotation.z = -0.34;
    violin.position.y = -0.06;
    root.add(violin);

    const bodyMesh = new Mesh(bodyG, metalAccent);
    violin.add(bodyMesh);

    const neckG = keepG(new BoxGeometry(0.065, 0.44, 0.055));
    const neck = new Mesh(neckG, darkChrome);
    neck.position.set(0, 0.50, 0.01);
    violin.add(neck);

    const scrollG = keepG(new TorusGeometry(0.055, 0.022, 8, 16));
    const scroll = new Mesh(scrollG, brightCore);
    scroll.position.set(0, 0.72, 0.01);
    violin.add(scroll);

    const bridgeG = keepG(new BoxGeometry(0.14, 0.03, 0.055));
    const bridge = new Mesh(bridgeG, brightCore);
    bridge.position.set(0, -0.08, 0.075);
    violin.add(bridge);

    const strG = keepG(new CylinderGeometry(0.008, 0.008, 0.84, 6));
    for (const sx of [-0.022, 0.022]) {
      const str = new Mesh(strG, brightCore);
      str.position.set(sx, 0.22, 0.075);
      violin.add(str);
    }

    // Sweeping golden violin bow
    const bowGroup = new Group();
    bowGroup.position.set(0, -0.02, 0.13);
    bowGroup.rotation.z = 0.65;
    root.add(bowGroup);
    const bowRodG = keepG(new CylinderGeometry(0.014, 0.012, 0.96, 8));
    const bowRod = new Mesh(bowRodG, brightCore);
    bowRod.rotation.z = Math.PI * 0.5;
    bowGroup.add(bowRod);

    anim = (t, beat) => {
      bowGroup.position.x = Math.sin(t * 2.6) * 0.14;
      bowGroup.rotation.z = 0.55 + Math.sin(t * 2.6) * 0.12;
      violin.rotation.z = -0.34 + Math.sin(t * 1.8) * 0.05 + beat * 0.03;
    };
  } else if (idx === 2) {
    // Track 2 — RAINBOW BELLS (Sparkle Bells): Twin lathed chime bells + clapper pearls + beveled 3D eighth-note
    const bellPts = [
      new Vector2(0.01, 0.34),
      new Vector2(0.09, 0.31),
      new Vector2(0.14, 0.18),
      new Vector2(0.18, 0.0),
      new Vector2(0.28, -0.20),
      new Vector2(0.32, -0.26),
      new Vector2(0.27, -0.26),
    ];
    const bellG = keepG(new LatheGeometry(bellPts, 20));
    const clapperG = keepG(new SphereGeometry(0.065, 12, 10));

    const bellL = new Group();
    bellL.position.set(-0.20, -0.08, 0);
    bellL.rotation.z = 0.30;
    bellL.add(new Mesh(bellG, metalAccent));
    const clapL = new Mesh(clapperG, brightCore);
    clapL.position.y = -0.24;
    bellL.add(clapL);
    root.add(bellL);

    const bellR = new Group();
    bellR.position.set(0.20, -0.04, 0.05);
    bellR.rotation.z = -0.28;
    bellR.scale.setScalar(0.86);
    bellR.add(new Mesh(bellG, brightCore));
    const clapR = new Mesh(clapperG, metalAccent);
    clapR.position.y = -0.24;
    bellR.add(clapR);
    root.add(bellR);

    // Sculpted floating 3D eighth-note above the bells
    const note = new Group();
    note.position.set(0.04, 0.32, 0.04);
    const headG = keepG(new SphereGeometry(0.10, 14, 10));
    const headM = new Mesh(headG, brightCore);
    headM.scale.set(1.25, 0.88, 0.72);
    headM.rotation.z = 0.35;
    note.add(headM);
    const stemG = keepG(new CylinderGeometry(0.022, 0.022, 0.34, 8));
    const stemM = new Mesh(stemG, brightCore);
    stemM.position.set(0.09, 0.16, 0);
    note.add(stemM);
    const flagS = new Shape();
    flagS.moveTo(0, 0); flagS.quadraticCurveTo(0.20, -0.04, 0.16, -0.22);
    flagS.quadraticCurveTo(0.12, -0.10, 0, -0.08); flagS.closePath();
    const flagG = keepG(new ExtrudeGeometry(flagS, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.006, bevelSegments: 1 }));
    const flagM = new Mesh(flagG, metalAccent);
    flagM.position.set(0.09, 0.32, -0.015);
    note.add(flagM);
    root.add(note);

    anim = (t, beat) => {
      bellL.rotation.z = 0.30 + Math.sin(t * 4.4) * 0.12 + beat * 0.06;
      bellR.rotation.z = -0.28 - Math.sin(t * 4.4 + 0.8) * 0.12 - beat * 0.06;
      note.position.y = 0.32 + Math.sin(t * 3.2) * 0.05;
      note.rotation.y = Math.sin(t * 1.9) * 0.35;
    };
  } else {
    // Track 3 — GROOVE FLOOR (Funky Brass & Bass): Faceted disco crystal + flared brass horn + orbiting floor-step chevrons
    const gemG = keepG(new OctahedronGeometry(0.27, 1));
    const gem = new Mesh(gemG, brightCore);
    gem.position.set(0, 0.08, 0);
    root.add(gem);

    // Sculpted funky brass trumpet flare
    const hornPts = [
      new Vector2(0.032, -0.26),
      new Vector2(0.045, -0.05),
      new Vector2(0.09, 0.14),
      new Vector2(0.20, 0.28),
      new Vector2(0.26, 0.32),
      new Vector2(0.22, 0.32),
    ];
    const hornG = keepG(new LatheGeometry(hornPts, 18));
    const horn = new Mesh(hornG, metalAccent);
    horn.position.set(0.16, -0.16, 0.12);
    horn.rotation.z = -0.78;
    horn.rotation.x = 0.25;
    root.add(horn);

    // Twin beveled glowing dance-step chevrons orbiting around the floor axis
    const chevS = new Shape();
    chevS.moveTo(-0.16, 0.12); chevS.lineTo(0.04, 0.12); chevS.lineTo(0.18, 0);
    chevS.lineTo(0.04, -0.12); chevS.lineTo(-0.16, -0.12); chevS.lineTo(-0.02, 0);
    chevS.closePath();
    const chevG = keepG(new ExtrudeGeometry(chevS, { depth: 0.045, bevelEnabled: true, bevelThickness: 0.014, bevelSize: 0.01, bevelSegments: 1 }));
    chevG.center();

    const chevRing = new Group();
    chevRing.position.y = -0.28;
    const chevR = new Mesh(chevG, metalAccent);
    chevR.position.set(0.32, 0, 0.06);
    const chevL = new Mesh(chevG, brightCore);
    chevL.position.set(-0.32, 0, 0.06);
    chevL.rotation.z = Math.PI;
    chevRing.add(chevR, chevL);
    root.add(chevRing);

    anim = (t, beat) => {
      gem.rotation.y = t * 1.4;
      gem.rotation.x = Math.sin(t * 1.1) * 0.25;
      gem.scale.setScalar(1 + 0.10 * beat);
      chevRing.position.y = -0.28 + Math.abs(Math.sin(t * 3.8)) * 0.07;
      horn.scale.setScalar(1 + 0.09 * beat);
    };
  }

  return { root, anim };
}

// ---- Borderless, Frameless Track Label (NO boxes, NO borders, NO "TAP TO PLAY") ----
function drawFramelessLabel(g, w, h, name, instrument, accentCss, best = 0) {
  g.clearRect(0, 0, w, h);
  g.textAlign = 'center';
  g.textBaseline = 'middle';

  // Optical dark contrast outline (tight text shadow only, zero box) so text pops over bright rooms
  const crispText = (text, font, fill, glow, y, maxW = w - 32) => {
    g.font = font;
    g.lineJoin = 'round';
    g.lineWidth = 10;
    g.strokeStyle = 'rgba(6,3,18,0.86)';
    g.strokeText(text, w * 0.5, y, maxW);
    g.shadowColor = glow;
    g.shadowBlur = 16;
    g.fillStyle = fill;
    g.fillText(text, w * 0.5, y, maxW);
    g.shadowBlur = 0;
  };

  crispText(name.toUpperCase(), '900 44px system-ui, sans-serif', '#ffffff', accentCss, 52);
  crispText(instrument, '700 28px system-ui, sans-serif', accentCss, 'rgba(6,3,18,0.9)', 104);

  if (best > 0) {
    crispText(best.toLocaleString('en-US'), '900 32px system-ui, sans-serif', '#ffe066', '#ffc830', 154);
  }
}

function bakeFramelessLabel(name, instrument, accentCss) {
  return canvasTex(512, 192, (g, w, h) => drawFramelessLabel(g, w, h, name, instrument, accentCss, 0));
}

// ---- Diegetic Animated 3D Ghost Hand (Composite sculpted translucent Fresnel hand) ----
function createGhostHand(parent, win) {
  const VERT = `
    uniform mat4 uToWall;
    varying vec3 vN;
    varying vec3 vV;
    varying vec3 vWallP;
    void main() {
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vN = normalize(normalMatrix * normal);
      vV = normalize(-mv.xyz);
      vWallP = (uToWall * modelMatrix * vec4(position, 1.0)).xyz;
      gl_Position = projectionMatrix * mv;
    }
  `;
  const FRAG = `
    ${win.GLSL_FRAG_HEAD}
    uniform vec3 uColor;
    uniform float uAlpha;
    uniform float uTap;
    varying vec3 vN;
    varying vec3 vV;
    varying vec3 vWallP;
    void main() {
      windowDiscard(vWallP);
      float f = 1.0 - clamp(abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0);
      float rim = pow(f, 1.85);
      vec3 c = uColor * (0.14 + rim * 1.15) + vec3(1.0) * (pow(f, 4.2) * 0.55 + uTap * 0.45);
      float a = clamp((0.16 + 0.84 * rim) * uAlpha, 0.0, 1.0);
      gl_FragColor = vec4(c * uAlpha, a);
    }
  `;
  const mat = new ShaderMaterial({
    uniforms: {
      uEyeW: win.U.uEyeW,
      uHalf: win.U.uHalf,
      uToWall: win.U.uToWall,
      uColor: { value: new Color(0x8ff8ff) },
      uAlpha: { value: 0 },
      uTap: { value: 0 },
    },
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: true,
    ...GLOW,
    depthWrite: false,
    side: DoubleSide,
    toneMapped: false,
  });

  const root = new Group();
  root.visible = false;
  root.renderOrder = 10;
  parent.add(root);

  const geos = [];
  const keepG = g => { geos.push(g); return g; };

  // Composite 11-part sculpted anatomical hand (pointing/reaching gently toward -Z to tap an orb)
  const hand = new Group();
  // Tilt palm gently forward-inward in a friendly natural right-hand tap pose
  hand.rotation.set(-0.62, -0.22, 0.16);
  root.add(hand);

  // Rounded beveled palm
  const palmS = new Shape();
  palmS.moveTo(-0.036, -0.044);
  palmS.quadraticCurveTo(0, -0.052, 0.036, -0.044);
  palmS.quadraticCurveTo(0.046, 0, 0.040, 0.042);
  palmS.quadraticCurveTo(0, 0.050, -0.040, 0.042);
  palmS.quadraticCurveTo(-0.046, 0, -0.036, -0.044);
  const palmG = keepG(new ExtrudeGeometry(palmS, { depth: 0.014, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.006, bevelSegments: 2, curveSegments: 8 }));
  palmG.center();
  hand.add(new Mesh(palmG, mat));

  // Delicate wrist halo cuff
  const cuffG = keepG(new TorusGeometry(0.036, 0.0045, 8, 22));
  const cuff = new Mesh(cuffG, mat);
  cuff.rotation.x = Math.PI * 0.5;
  cuff.position.set(0, -0.058, 0);
  hand.add(cuff);

  // 4 fingers (Index leads slightly forward as the natural tapping finger!)
  const fingerSpecs = [
    { x: -0.029, y: 0.072, z: -0.005, r: 0.0082, len: 0.048, rx: -0.10, rz: 0.06 },  // Index (extended tap!)
    { x: -0.008, y: 0.074, z: 0.004,  r: 0.0082, len: 0.050, rx: -0.30, rz: 0.01 },  // Middle
    { x: 0.013,  y: 0.068, z: 0.010,  r: 0.0076, len: 0.044, rx: -0.44, rz: -0.04 }, // Ring
    { x: 0.032,  y: 0.058, z: 0.014,  r: 0.0068, len: 0.034, rx: -0.54, rz: -0.10 }, // Pinky
  ];
  const fingers = [];
  for (const f of fingerSpecs) {
    const fg = keepG(new CapsuleGeometry(f.r, f.len, 6, 10));
    const fm = new Mesh(fg, mat);
    fm.position.set(f.x, f.y, f.z);
    fm.rotation.set(f.rx, 0, f.rz);
    hand.add(fm);
    fingers.push({ mesh: fm, baseRx: f.rx });
  }
  // Thumb angled naturally on the inner side
  const thumbG = keepG(new CapsuleGeometry(0.009, 0.036, 6, 10));
  const thumb = new Mesh(thumbG, mat);
  thumb.position.set(-0.048, 0.005, -0.004);
  thumb.rotation.set(-0.22, 0, 0.68);
  hand.add(thumb);

  // Luminous fingertip bead on the index finger so kids see the exact touch point!
  const tipG = keepG(new SphereGeometry(0.011, 12, 8));
  const tip = new Mesh(tipG, mat);
  tip.position.set(-0.031, 0.102, -0.010);
  hand.add(tip);

  let alpha = 0;
  let cycle = 0;
  let lastRipple = false;
  const _col = new Color();
  const _white = new Color(0xffffff);

  return {
    get alpha() { return alpha; },
    reset() {
      alpha = 0;
      cycle = 0;
      lastRipple = false;
      root.visible = false;
    },
    // Returns tap impulse (0..1) applied to the target orb on contact
    update(dt, active, targetPos, targetHex, rBase, reachScale, realHandNear, fx) {
      const want = active && !realHandNear ? 1 : 0;
      alpha += (want - alpha) * (1 - Math.exp(-dt * (want ? 3.2 : 9.5)));
      if (alpha < 0.01 || !targetPos) {
        root.visible = false;
        return 0;
      }
      root.visible = true;
      cycle = (cycle + dt / 2.4) % 1;

      // Choreographed 2.4s tap cycle: glide in -> gentle tap + ripple -> recoil -> rest
      let push = 0;
      let tapFlash = 0;
      if (cycle < 0.42) {
        const u = cycle / 0.42;
        push = u * u * (3 - 2 * u); // smoothstep forward
        lastRipple = false;
      } else if (cycle < 0.56) {
        const u = (cycle - 0.42) / 0.14;
        push = 1.0 - 0.12 * Math.sin(u * Math.PI);
        tapFlash = Math.sin(u * Math.PI);
        if (!lastRipple && u > 0.15) {
          lastRipple = true;
          fx?.ring(targetPos.x, targetPos.y, targetPos.z + rBase * 0.85, rBase * 1.9, 0xffffff, 0.72 * alpha);
          fx?.ring(targetPos.x, targetPos.y, targetPos.z + rBase * 0.85, rBase * 2.5, targetHex, 0.55 * alpha);
        }
      } else if (cycle < 0.86) {
        const u = (cycle - 0.56) / 0.30;
        push = 1.0 - (u * u * (3 - 2 * u));
      } else {
        push = 0;
      }

      // Position ghost hand gently out in front-right-below the target orb, reaching cleanly into its front face
      const sc = 0.88 + 0.22 * reachScale;
      const distOut = rBase + 0.025 + (1 - push) * 0.17 * reachScale;
      root.position.set(
        targetPos.x + (0.045 - 0.022 * push) * sc,
        targetPos.y - (0.088 - 0.028 * push) * sc,
        targetPos.z + distOut,
      );
      root.scale.setScalar(sc);
      hand.rotation.x = -0.62 - 0.14 * push;
      for (let i = 0; i < fingers.length; i++) {
        fingers[i].mesh.rotation.x = fingers[i].baseRx - (i === 0 ? 0.05 : 0.14) * push;
      }

      _col.setHex(targetHex).lerp(_white, 0.35);
      mat.uniforms.uColor.value.copy(_col);
      mat.uniforms.uAlpha.value = alpha * (0.72 + 0.28 * push);
      mat.uniforms.uTap.value = tapFlash;
      return tapFlash * alpha;
    },
    dispose() {
      root.removeFromParent();
      mat.dispose();
      for (const g of geos) g.dispose();
    },
  };
}

// ---- Studio Song Select Showcase (4 Fresnel Crystal Orbs + 3D Emblems + 3D Stars + Ghost Hand) ----
export function createSongSelect(free, win, tracks) {
  const clip = m => win.windowClip(m);
  const root = new Group();
  root.visible = false;
  free.add(root);

  const count = Math.min(4, tracks.length);
  const disposables = { geos: [], mats: [] };

  const shellGeo = new SphereGeometry(1, 32, 24);
  const ringOuterGeo = new TorusGeometry(1.26, 0.028, 10, 40);
  const ringInnerGeo = new TorusGeometry(1.13, 0.018, 8, 36);
  const starGeo = createStarGeometry(1, 0.44, 0.26);
  const lblW = count > 3 ? 0.34 : 0.40;
  const lblGeo = new PlaneGeometry(lblW, lblW * (192 / 512));

  const starGoldMat = clip(new MeshStandardMaterial({
    color: 0xffd54f, emissive: 0x996000, emissiveIntensity: 0.58,
    metalness: 0.90, roughness: 0.15,
  }));
  const starDimMat = clip(new MeshStandardMaterial({
    color: 0x3b3558, emissive: 0x16112c, emissiveIntensity: 0.22,
    metalness: 0.6, roughness: 0.38, transparent: true, opacity: 0.34,
  }));

  const items = tracks.slice(0, count).map((tr, i) => {
    const hex = ORB_HEX[i % ORB_HEX.length];
    const sec = ORB_SEC[i % ORB_SEC.length];
    const css = ORB_CSS[i % ORB_CSS.length];
    const holder = new Group();
    root.add(holder);

    const orbGroup = new Group();
    holder.add(orbGroup);

    // 1. Bespoke sculpted 3D instrument emblem inside the crystal sphere
    const emblem = buildEmblem(i, hex, sec, clip, disposables);
    emblem.root.scale.setScalar(0.86);
    orbGroup.add(emblem.root);

    // 2. Custom GLSL Fresnel Crystal Shell surrounding the 3D emblem
    const shellMat = createCrystalMaterial(win, hex, sec);
    const shell = new Mesh(shellGeo, shellMat);
    shell.renderOrder = 7;
    orbGroup.add(shell);

    // 3. Dual counter-rotating gyroscopic rings (metallic outer + glowing inner)
    const ringOuterMat = clip(new MeshStandardMaterial({
      color: hex, emissive: hex, emissiveIntensity: 0.42,
      metalness: 0.92, roughness: 0.14,
    }));
    const ringOuter = new Mesh(ringOuterGeo, ringOuterMat);
    ringOuter.rotation.set(Math.PI * 0.36, i * 0.5, 0);
    orbGroup.add(ringOuter);

    const ringInnerMat = clip(new MeshBasicMaterial({
      color: sec, transparent: true, opacity: 0.72, ...GLOW, depthWrite: false, toneMapped: false,
    }));
    const ringInner = new Mesh(ringInnerGeo, ringInnerMat);
    ringInner.rotation.set(-Math.PI * 0.28, -i * 0.6, Math.PI * 0.22);
    ringInner.renderOrder = 7;
    orbGroup.add(ringInner);

    // 4. Mini 3D beveled Golden Star Gems floating in a crown arc above the crystal orb
    const starsGroup = new Group();
    starsGroup.visible = false;
    holder.add(starsGroup);
    const miniStars = [];
    for (let s = 0; s < 3; s++) {
      const m = new Mesh(starGeo, starDimMat);
      m.position.set((s - 1) * 0.044, s === 1 ? 0.012 : 0, 0);
      m.scale.setScalar(s === 1 ? 0.019 : 0.0155);
      starsGroup.add(m);
      miniStars.push(m);
    }

    // 5. Borderless frameless track title + instrument label below the orb
    const lblTex = bakeFramelessLabel(tr.name, tr.instrument, css);
    const lblMat = clip(new MeshBasicMaterial({
      map: lblTex, transparent: true, depthWrite: false, side: DoubleSide, toneMapped: false,
    }));
    const lbl = new Mesh(lblGeo, lblMat);
    lbl.renderOrder = 8;
    holder.add(lbl);

    return {
      idx: i, hex, sec, css, name: tr.name, instrument: tr.instrument,
      holder, orbGroup, emblem, shell, shellMat, ringOuter, ringOuterMat, ringInner, ringInnerMat,
      starsGroup, miniStars, lbl, lblMat, lblTex,
      recKey: '0|0', stars: 0,
      pos: new Vector3(), hoverK: 0, tapK: 0, wasNear: false,
    };
  });

  const ghostHand = createGhostHand(root, win);

  let age = 0;
  let active = false;
  const _eye = new Vector3(0, 0, 1.2);

  return {
    show() {
      active = true;
      age = 0;
      root.visible = true;
      ghostHand.reset();
      for (const it of items) { it.hoverK = 0; it.tapK = 0; it.wasNear = false; }
    },
    hide() {
      active = false;
      root.visible = false;
      ghostHand.reset();
    },
    get active() { return active; },
    get ghostVisible() { return active && ghostHand.alpha > 0.05; },
    setRecords(records) {
      if (!Array.isArray(records)) return;
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        const rec = records[i];
        const best = Math.max(0, Math.floor(Number(rec?.best) || 0));
        const stars = Math.max(0, Math.min(3, Math.floor(Number(rec?.stars) || 0)));
        const k = `${best}|${stars}`;
        if (k === it.recKey) continue;
        it.recKey = k;
        it.stars = stars;
        it.starsGroup.visible = stars > 0;
        for (let s = 0; s < 3; s++) it.miniStars[s].material = s < stars ? starGoldMat : starDimMat;
        const g = it.lblTex.image?.getContext?.('2d');
        if (g) {
          drawFramelessLabel(g, it.lblTex.image.width, it.lblTex.image.height, it.name, it.instrument, it.css, best);
          it.lblTex.needsUpdate = true;
        }
      }
    },
    orbPos(idx, out) {
      const it = items[idx];
      return it ? out.copy(it.pos) : null;
    },
    update(dt, time, eyePos, reachScale, H, fx, currentTrackIdx, outResult, beatPulse = 0) {
      outResult.picked = -1;
      outResult.hovered = -1;
      if (!active) return outResult;

      age += dt;
      _eye.copy(eyePos);
      const emerge = Math.min(1, age * 1.65);
      const easeOut = 1 - (1 - emerge) * (1 - emerge) * (1 - emerge);
      const n = items.length;
      const rBase = (n > 3 ? 0.088 : 0.10) * (0.82 + 0.18 * reachScale);
      const spreadX = (n > 3 ? 0.305 : 0.36) * reachScale;
      const baseY = eyePos.y - 0.16 * reachScale;
      const baseZ = eyePos.z - Math.max(0.36, 0.54 * reachScale);
      const half = (n - 1) * 0.5;

      let anyRealHandClose = false;

      for (let i = 0; i < n; i++) {
        const it = items[i];
        const off = i - half;
        const bob = Math.sin(time * 2.2 + i * 1.65) * 0.018;
        const px = eyePos.x + off * spreadX;
        const py = baseY + (Math.abs(off) < 0.75 ? 0.028 : -0.012) + bob;
        const pz = baseZ + off * off * 0.048; // ergonomic curved arc
        it.pos.set(px, py, pz);

        let minD = 9;
        for (const side of SIDES) {
          const h = H[side];
          if (!h.seen) continue;
          const d = h.p.distanceTo(it.pos);
          if (d < minD) minD = d;
        }
        if (minD < 0.45) anyRealHandClose = true;

        const near = emerge >= 0.7 && minD < rBase + 0.15;
        if (near && !it.wasNear) outResult.hovered = i;
        it.wasNear = near;
        it.hoverK += ((near ? 1 : 0) - it.hoverK) * (1 - Math.exp(-dt * 11));
        it.tapK = Math.max(0, it.tapK - dt * 4.5);

        const isCur = i === currentTrackIdx;
        const r = rBase * easeOut * (1 + 0.19 * it.hoverK + 0.08 * it.tapK + (isCur ? 0.035 * Math.sin(time * 4.0) : 0));

        it.orbGroup.position.set(px, py, pz);
        it.orbGroup.scale.setScalar(r);

        // Rotate interior sculpted 3D emblem + animate its bespoke parts
        it.emblem.root.rotation.y += dt * (0.95 + it.hoverK * 2.1);
        it.emblem.anim?.(time + i * 0.7, Math.max(beatPulse, it.hoverK * 0.6 + it.tapK));

        // Update Fresnel Crystal Shell shader uniforms
        const u = it.shellMat.uniforms;
        u.uTime.value = time + i * 1.7;
        u.uHover.value = it.hoverK;
        u.uBeat.value = beatPulse;
        u.uEmerge.value = easeOut;
        u.uTap.value = it.tapK;

        // Counter-rotating gyroscopic rings
        it.ringOuter.rotation.z += dt * (1.1 + it.hoverK * 2.8);
        it.ringOuter.rotation.y += dt * (0.4 + it.hoverK * 1.2);
        it.ringInner.rotation.z -= dt * (1.7 + it.hoverK * 3.4);
        it.ringOuterMat.emissiveIntensity = 0.38 + 0.55 * it.hoverK + 0.4 * it.tapK;

        // Floating 3D Golden Star Gems crown above the crystal orb
        if (it.stars > 0) {
          it.starsGroup.position.set(px, py + r * 1.42, pz + 0.01);
          it.starsGroup.scale.setScalar(easeOut * (0.9 + 0.1 * reachScale));
          it.starsGroup.lookAt(_eye);
          for (let s = 0; s < 3; s++) {
            it.miniStars[s].rotation.y = time * 1.6 + s * 0.8;
          }
        }

        // Borderless frameless label directly below each crystal orb
        const lblS = (0.78 + 0.22 * reachScale) * easeOut * (1 + 0.08 * it.hoverK);
        it.lbl.position.set(px, py - r - 0.115 * reachScale, pz + 0.025);
        it.lbl.scale.set(lblS, lblS, 1);
        it.lbl.lookAt(_eye);

        // Soft passthrough-safe aura glow & hover lock halo
        fx.glow(px, py, pz, r * (4.4 + it.hoverK * 2.0), it.hex, (0.36 + 0.36 * it.hoverK + 0.28 * it.tapK) * easeOut);
        if (it.hoverK > 0.05) {
          fx.ring(px, py, pz, r * (2.55 - 0.2 * it.hoverK), 0xffffff, 0.72 * it.hoverK * easeOut);
        }

        if (emerge >= 0.92 && minD < rBase + 0.065 && outResult.picked < 0) {
          outResult.picked = i;
          outResult.pos = it.pos;
        }
      }

      // Diegetic 3D Ghost Hand gently taps the featured orb until a real hand reaches near
      const targetIdx = ((currentTrackIdx % n) + n) % n;
      const target = items[targetIdx];
      const ghostTap = ghostHand.update(
        dt,
        age > 0.65 && emerge >= 0.95,
        target.pos,
        target.hex,
        rBase,
        reachScale,
        anyRealHandClose,
        fx,
      );
      if (ghostTap > 0) target.tapK = Math.max(target.tapK, ghostTap * 0.75);

      return outResult;
    },
    dispose() {
      root.removeFromParent();
      ghostHand.dispose();
      shellGeo.dispose();
      ringOuterGeo.dispose();
      ringInnerGeo.dispose();
      starGeo.dispose();
      lblGeo.dispose();
      starGoldMat.dispose();
      starDimMat.dispose();
      for (const g of disposables.geos) g.dispose();
      for (const m of disposables.mats) m.dispose();
      for (const it of items) {
        it.shellMat.dispose();
        it.ringOuterMat.dispose();
        it.ringInnerMat.dispose();
        it.lblMat.dispose();
        it.lblTex.dispose();
      }
    },
  };
}

// ---- 3D Beveled Golden Star Gems Celebration (Frameless Song Finish) ----
export function createFinishStars(free, clip) {
  const root = new Group();
  root.visible = false;
  free.add(root);

  const starGeo = createStarGeometry(1, 0.44, 0.28);
  const goldMat = clip(new MeshStandardMaterial({
    color: 0xffd54f, emissive: 0xaa6c00, emissiveIntensity: 0.62,
    metalness: 0.92, roughness: 0.14,
  }));
  const emptyMat = clip(new MeshStandardMaterial({
    color: 0x3b3558, emissive: 0x16112c, emissiveIntensity: 0.18,
    metalness: 0.62, roughness: 0.36, transparent: true, opacity: 0.30,
  }));

  const slots = [];
  for (let i = 0; i < 3; i++) {
    const mesh = new Mesh(starGeo, emptyMat);
    mesh.renderOrder = 8;
    root.add(mesh);
    slots.push({ mesh, popped: false, popT: 0 });
  }

  let active = false;
  let earned = 0;
  let age = 0;
  const _pos = new Vector3();

  return {
    show(stars) {
      active = true;
      earned = Math.max(1, Math.min(3, Math.floor(stars || 1)));
      age = 0;
      root.visible = true;
      for (let i = 0; i < 3; i++) {
        slots[i].mesh.material = i < earned ? goldMat : emptyMat;
        slots[i].mesh.scale.setScalar(0.001);
        slots[i].popped = false;
        slots[i].popT = 0;
      }
    },
    hide() {
      active = false;
      root.visible = false;
    },
    get active() { return active; },
    update(dt, time, eyePos, reachScale, fx, onPop) {
      if (!active) return;
      age += dt;
      const sc = 0.85 + 0.15 * reachScale;
      const baseZ = eyePos.z - Math.max(0.55, 0.86 * reachScale);
      const baseY = eyePos.y + 0.24 * reachScale;
      const spread = 0.22 * sc;

      for (let i = 0; i < 3; i++) {
        const sl = slots[i];
        const delay = 0.16 + i * 0.28;
        const isEarned = i < earned;
        const px = eyePos.x + (i - 1) * spread;
        const py = baseY + (i === 1 ? 0.055 * sc : 0) + Math.sin(time * 2.4 + i * 1.1) * 0.014;
        sl.mesh.position.set(px, py, baseZ);

        if (age < delay) {
          sl.mesh.scale.setScalar(0.001);
          continue;
        }
        if (!sl.popped) {
          sl.popped = true;
          if (isEarned) {
            _pos.set(px, py, baseZ);
            fx?.sparks(px, py, baseZ, 0xffd54f, 22, 0.85, 0.022, 1.1, 0.15);
            fx?.burstRing(px, py, baseZ, 0, 0, 1, 0.04, 0.26 * sc, 0xffe888, 0.42);
            onPop?.(i, _pos);
          }
        }
        sl.popT = Math.min(1, sl.popT + dt * 3.8);
        const u = sl.popT;
        // Snappy overshoot pop-in
        const spring = u < 0.55 ? (u / 0.55) * 1.24 : 1.24 - 0.24 * ((u - 0.55) / 0.45);
        const baseR = (i === 1 ? 0.088 : 0.072) * sc;
        sl.mesh.scale.setScalar(baseR * spring);
        sl.mesh.rotation.y = Math.sin(time * 1.4 + i * 0.9) * 0.32 + (1 - u) * Math.PI * 1.5;
        if (isEarned) {
          fx?.glow(px, py, baseZ, baseR * 5.0, 0xffc830, 0.46 * u);
        }
      }
    },
    dispose() {
      root.removeFromParent();
      starGeo.dispose();
      goldMat.dispose();
      emptyMat.dispose();
    },
  };
}

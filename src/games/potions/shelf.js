// Potion Pour — Grand full-wall Midnight-Indigo Apothecary Cabinet backdrop,
// rotating celestial brass astrolabe, warm flickering lanterns (with real
// PointLights), decorative upper curio ledges, floating golden dust motes,
// smooth curved walnut-and-brass main shelf, glowing rune coasters, and
// chunky physical Undo / Reset PokeInteractable buttons.
import {
  Group, Mesh, BoxGeometry, CylinderGeometry, SphereGeometry, PlaneGeometry,
  RingGeometry, TorusGeometry, ConeGeometry,
  BufferGeometry, Float32BufferAttribute, Points, PointsMaterial,
  MeshStandardMaterial, MeshBasicMaterial, PointLight, Sprite, SpriteMaterial,
  PokeInteractable, Pressed, Hovered, Vector3, Color, DoubleSide, AdditiveBlending,
} from '@iwsdk/core';
import { canvasTex, textures, rand } from '../kit.js';
import { BOTTLE_BOTTOM_Y } from './liquid-shader.js';

const WOOD_DARK   = 0x16132b;
const WOOD_PLANK  = 0x221b38;
const BRASS       = 0xd8a654;
const BRASS_DARK  = 0x8a642c;
const WARM_GLOW   = 0xffc870;

// Compute bottle slot positions in wall-local coordinates for the tall ~25 cm tubes.
// - 3-6 bottles: 1 gently curved row at comfortable reach height (full scale 1.0).
// - 7-8 bottles: 2 tidy staggered rows with 0.84 scale so bottles never overlap planks.
export function computeShelfSlots(count, pw, ph) {
  const slots = [];
  const usableW = Math.min(0.68, Math.max(0.46, pw * 0.74));
  const baseZ = 0.115;

  if (count <= 6) {
    // Generous 11.5-14.5 cm center-to-center spacing so bare fingers grab cleanly
    const idealStep = count <= 3 ? 0.148 : count <= 5 ? 0.122 : 0.112;
    const span = Math.min(usableW, idealStep * Math.max(1, count - 1));
    const y = -Math.min(0.045, ph * 0.065);
    for (let i = 0; i < count; i++) {
      const u = count === 1 ? 0 : (i / (count - 1)) * 2 - 1;
      const x = u * (span * 0.5);
      const z = baseZ + (u * u) * 0.042;
      const yaw = -u * 0.18;
      slots.push({ x, y, z, yaw, row: 0, scale: 1.0 });
    }
  } else {
    const topCount = Math.ceil(count / 2);
    const botCount = count - topCount;
    // Scale bottles cleanly so BOTH rows + shelf planks stay inside the wall frame
    const rowScale = Math.min(0.76, Math.max(0.64, ph * 1.08));
    const topY = ph * 0.165;
    const botY = -ph * 0.185;

    const topSpan = Math.min(usableW, 0.122 * Math.max(1, topCount - 1));
    for (let i = 0; i < topCount; i++) {
      const u = topCount === 1 ? 0 : (i / (topCount - 1)) * 2 - 1;
      const x = u * (topSpan * 0.5);
      const z = baseZ + (u * u) * 0.036;
      slots.push({ x, y: topY, z, yaw: -u * 0.14, row: 0, scale: rowScale });
    }

    const botSpan = Math.min(usableW * 0.86, 0.122 * Math.max(1, botCount - 1));
    for (let i = 0; i < botCount; i++) {
      const u = botCount === 1 ? 0 : (i / (botCount - 1)) * 2 - 1;
      const x = u * (botSpan * 0.5);
      const z = baseZ + 0.025 + (u * u) * 0.034;
      slots.push({ x, y: botY, z, yaw: -u * 0.14, row: 1, scale: rowScale });
    }
  }
  return slots;
}

// High-craft procedural painted canvas for the full-wall apothecary cabinet back.
function makeCabinetBackdrop(width, height) {
  const pxW = 1024;
  const pxH = Math.max(512, Math.round(pxW * (height / width)));
  const tex = canvasTex(pxW, pxH, (g, w, h) => {
    // 1. Deep velvety midnight-indigo / twilight plum gradient
    const bg = g.createRadialGradient(w * 0.5, h * 0.45, w * 0.06, w * 0.5, h * 0.5, w * 0.68);
    bg.addColorStop(0, '#1c2052');
    bg.addColorStop(0.45, '#111334');
    bg.addColorStop(0.82, '#0a0b22');
    bg.addColorStop(1, '#060715');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);

    // 2. Subtle vertical paneled wainscoting lines on left & right wings
    g.strokeStyle = 'rgba(130, 145, 220, 0.07)';
    g.lineWidth = 2;
    const step = w / 14;
    for (let x = step; x < w; x += step) {
      g.beginPath(); g.moveTo(x, h * 0.06); g.lineTo(x, h * 0.94); g.stroke();
    }

    // 3. Recessed central apothecary arch niche
    const archW = w * 0.62;
    const archX = (w - archW) * 0.5;
    const archTop = h * 0.10;
    const archBot = h * 0.92;
    const archR = archW * 0.5;
    const springY = archTop + Math.min(h * 0.34, archR * 0.65);

    g.save();
    g.beginPath();
    g.moveTo(archX, archBot);
    g.lineTo(archX, springY);
    g.quadraticCurveTo(archX, archTop, w * 0.5, archTop);
    g.quadraticCurveTo(archX + archW, archTop, archX + archW, springY);
    g.lineTo(archX + archW, archBot);
    g.closePath();

    // Rich deep cosmic indigo inside the arch
    const archGrad = g.createRadialGradient(w * 0.5, h * 0.44, 10, w * 0.5, h * 0.48, archW * 0.62);
    archGrad.addColorStop(0, '#1f2664');
    archGrad.addColorStop(0.55, '#0f1236');
    archGrad.addColorStop(1, '#07081a');
    g.fillStyle = archGrad;
    g.fill();

    // Clip to arch for constellation lines, celestial rings, and stars
    g.clip();
    g.strokeStyle = 'rgba(220, 178, 96, 0.15)';
    g.lineWidth = 1.5;
    for (const r of [0.16, 0.25, 0.36]) {
      g.beginPath(); g.arc(w * 0.5, h * 0.42, w * r, 0, Math.PI * 2); g.stroke();
    }
    // Delicate starfield inside the alcove
    for (let i = 0; i < 95; i++) {
      const sx = archX + ((i * 197 + 43) % Math.floor(archW));
      const sy = archTop + ((i * 131 + 29) % Math.floor(archBot - archTop));
      const sr = (i % 7 === 0) ? 2.4 : (i % 3 === 0 ? 1.5 : 0.9);
      g.fillStyle = i % 5 === 0 ? 'rgba(255, 224, 150, 0.65)' : 'rgba(180, 225, 255, 0.45)';
      g.beginPath(); g.arc(sx, sy, sr, 0, Math.PI * 2); g.fill();
    }
    g.restore();

    // Gold-leaf double outline around the central arch
    g.strokeStyle = 'rgba(225, 180, 95, 0.55)';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(archX, archBot);
    g.lineTo(archX, springY);
    g.quadraticCurveTo(archX, archTop, w * 0.5, archTop);
    g.quadraticCurveTo(archX + archW, archTop, archX + archW, springY);
    g.lineTo(archX + archW, archBot);
    g.stroke();

    g.strokeStyle = 'rgba(255, 220, 145, 0.22)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(archX + 12, archBot);
    g.lineTo(archX + 12, springY + 6);
    g.quadraticCurveTo(archX + 12, archTop + 12, w * 0.5, archTop + 12);
    g.quadraticCurveTo(archX + archW - 12, archTop + 12, archX + archW - 12, springY + 6);
    g.lineTo(archX + archW - 12, archBot);
    g.stroke();

    // 4. Warm lantern bounce halos painted on upper-left & upper-right wings
    for (const lx of [w * 0.12, w * 0.88]) {
      const lg = g.createRadialGradient(lx, h * 0.24, 6, lx, h * 0.24, w * 0.24);
      lg.addColorStop(0, 'rgba(255, 198, 108, 0.34)');
      lg.addColorStop(0.45, 'rgba(255, 156, 70, 0.11)');
      lg.addColorStop(1, 'rgba(255, 140, 60, 0)');
      g.fillStyle = lg;
      g.fillRect(0, 0, w, h);
    }

    // 5. Outer carved cabinet border trim & corner filigree diamonds
    g.strokeStyle = 'rgba(216, 166, 84, 0.42)';
    g.lineWidth = 3;
    g.strokeRect(18, 18, w - 36, h - 36);
    g.strokeStyle = 'rgba(216, 166, 84, 0.18)';
    g.lineWidth = 1.5;
    g.strokeRect(30, 30, w - 60, h - 60);
  });

  // Gently curved backdrop mesh spanning the full cabinet width
  const segX = 28;
  const curveDepth = 0.042;
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  for (let iy = 0; iy <= 1; iy++) {
    const y = (iy - 0.5) * height;
    for (let ix = 0; ix <= segX; ix++) {
      const u = ix / segX;
      const s = u * 2 - 1;
      const x = s * (width * 0.5);
      const z = (s * s) * curveDepth;
      positions.push(x, y, z);
      const nx = -s * 0.16;
      const len = Math.hypot(nx, 1);
      normals.push(nx / len, 0, 1 / len);
      uvs.push(u, iy);
    }
  }
  for (let ix = 0; ix < segX; ix++) {
    const a = ix, b = ix + 1, c = ix + segX + 1, d = ix + segX + 2;
    indices.push(a, b, d, a, d, c);
  }

  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);

  const mat = new MeshStandardMaterial({
    map: tex,
    roughness: 0.78,
    metalness: 0.14,
    side: DoubleSide,
  });
  return new Mesh(geo, mat);
}

// Smooth continuous curved apothecary shelf plank (single sculpted mesh + brass edge rail).
function makeSmoothCurvedPlank(width, depth = 0.125, thickness = 0.022) {
  const g = new Group();
  const segX = 28;
  const curveDepth = 0.042;

  const positions = [];
  const indices = [];
  // Build top, bottom, front, back surfaces cleanly along the smooth parabola
  const ringVerts = 4; // 0: back-top, 1: front-top, 2: front-bot, 3: back-bot
  for (let i = 0; i <= segX; i++) {
    const u = (i / segX) * 2 - 1;
    const x = u * (width * 0.5);
    const zBack = (u * u) * curveDepth;
    const zFront = zBack + depth;
    const yTop = thickness * 0.5;
    const yBot = -thickness * 0.5;

    positions.push(
      x, yTop, zBack,
      x, yTop, zFront,
      x, yBot, zFront,
      x, yBot, zBack
    );
  }
  for (let i = 0; i < segX; i++) {
    const a = i * ringVerts;
    const b = (i + 1) * ringVerts;
    // Top face
    indices.push(a + 0, a + 1, b + 1, a + 0, b + 1, b + 0);
    // Front face
    indices.push(a + 1, a + 2, b + 2, a + 1, b + 2, b + 1);
    // Bottom face
    indices.push(a + 2, a + 3, b + 3, a + 2, b + 3, b + 2);
    // Back face
    indices.push(a + 3, a + 0, b + 0, a + 3, b + 0, b + 3);
  }
  // Left & right end caps
  indices.push(0, 3, 2, 0, 2, 1);
  const last = segX * ringVerts;
  indices.push(last + 0, last + 1, last + 2, last + 0, last + 2, last + 3);

  const plankGeo = new BufferGeometry();
  plankGeo.setAttribute('position', new Float32BufferAttribute(positions, 3));
  plankGeo.setIndex(indices);
  plankGeo.computeVertexNormals();

  const plankMat = new MeshStandardMaterial({
    color: 0x18132b,
    roughness: 0.68,
    metalness: 0.16,
  });
  g.add(new Mesh(plankGeo, plankMat));

  // Smooth curved brushed-brass front edge molding strip
  const railPos = [];
  const railIdx = [];
  for (let i = 0; i <= segX; i++) {
    const u = (i / segX) * 2 - 1;
    const x = u * (width * 0.5);
    const zFront = (u * u) * curveDepth + depth + 0.0025;
    railPos.push(x, 0.004, zFront, x, -0.004, zFront);
  }
  for (let i = 0; i < segX; i++) {
    const a = i * 2, b = (i + 1) * 2;
    railIdx.push(a, a + 1, b + 1, a, b + 1, b);
  }
  const railGeo = new BufferGeometry();
  railGeo.setAttribute('position', new Float32BufferAttribute(railPos, 3));
  railGeo.setIndex(railIdx);
  railGeo.computeVertexNormals();
  const railMat = new MeshStandardMaterial({
    color: BRASS,
    roughness: 0.30,
    metalness: 0.78,
    emissive: new Color(WARM_GLOW),
    emissiveIntensity: 0.22,
  });
  g.add(new Mesh(railGeo, railMat));

  // Two carved under-shelf corbel brackets
  const corbelMat = new MeshStandardMaterial({ color: BRASS_DARK, roughness: 0.45, metalness: 0.6 });
  for (const sx of [-1, 1]) {
    const bx = sx * (width * 0.34);
    const u = bx / (width * 0.5);
    const bz = (u * u) * curveDepth + depth * 0.45;
    const corbel = new Mesh(new BoxGeometry(0.020, 0.042, depth * 0.72), corbelMat);
    corbel.position.set(bx, -thickness * 0.5 - 0.020, bz);
    g.add(corbel);
  }

  return g;
}

// Hanging brass apothecary lantern with flickering flame + real PointLight!
function makeHangingLantern(x, y, z) {
  const root = new Group();
  root.position.set(x, y, z);

  const brassMat = new MeshStandardMaterial({ color: BRASS, roughness: 0.32, metalness: 0.8 });
  const darkIron = new MeshStandardMaterial({ color: 0x1d1c2e, roughness: 0.55, metalness: 0.65 });

  // Wall bracket arm
  const arm = new Mesh(new BoxGeometry(0.014, 0.014, 0.075), darkIron);
  arm.position.set(0, 0.045, -0.028);
  root.add(arm);

  // Swinging lantern body
  const body = new Group();
  body.position.set(0, 0, 0.012);
  root.add(body);

  const roof = new Mesh(new ConeGeometry(0.032, 0.028, 6), brassMat);
  roof.position.y = 0.028;
  body.add(roof);

  const base = new Mesh(new CylinderGeometry(0.024, 0.018, 0.014, 6), brassMat);
  base.position.y = -0.030;
  body.add(base);

  // Warm glowing glass core
  const flameMat = new MeshBasicMaterial({ color: 0xffe4a0, transparent: true, opacity: 0.92 });
  const flame = new Mesh(new CylinderGeometry(0.018, 0.016, 0.044, 8), flameMat);
  flame.position.y = -0.002;
  body.add(flame);

  // Soft warm glow halo sprite (low alpha so passthrough stays clean)
  const halo = new Sprite(new SpriteMaterial({
    map: textures().glow,
    color: 0xffb85c,
    transparent: true,
    opacity: 0.36,
    blending: AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  }));
  halo.scale.setScalar(0.24);
  body.add(halo);

  // Real warm PointLight (no shadow maps = zero FPS hit)
  const light = new PointLight(0xffbe6b, 1.35, 1.85, 1.8);
  light.position.set(0, -0.01, 0.04);
  body.add(light);

  return {
    root,
    update(t, phase) {
      const sway = Math.sin(t * 1.15 + phase) * 0.045;
      body.rotation.z = sway;
      const flick = 0.92 + 0.08 * Math.sin(t * 9.3 + phase) * Math.cos(t * 5.7 + phase * 2);
      light.intensity = 1.35 * flick;
      halo.material.opacity = 0.34 * flick;
    },
  };
}

// Decorative upper corner curio shelves (spellbooks, mini crystal orb, hourglass)
// framing the grand canvas well outside the playable bottle reach area.
function makeUpperCurios(cabW, cabH) {
  const g = new Group();
  const ledgeY = cabH * 0.24;
  const ledgeX = cabW * 0.38;
  const ledgeZ = 0.058;

  const woodMat = new MeshStandardMaterial({ color: WOOD_PLANK, roughness: 0.58, metalness: 0.18 });
  const brassMat = new MeshStandardMaterial({ color: BRASS, roughness: 0.32, metalness: 0.78 });

  // Left curio ledge: stack of 3 leather spellbooks + glowing amber crystal sphere
  const leftLedge = new Group();
  leftLedge.position.set(-ledgeX, ledgeY, ledgeZ);
  leftLedge.rotation.y = 0.16;
  g.add(leftLedge);
  leftLedge.add(new Mesh(new BoxGeometry(0.145, 0.014, 0.068), woodMat));

  const bookColors = [0x8b2635, 0x1d5c4e, 0x3b2d7a];
  bookColors.forEach((col, i) => {
    const book = new Mesh(
      new BoxGeometry(0.064 - i * 0.005, 0.016, 0.046),
      new MeshStandardMaterial({ color: col, roughness: 0.65, metalness: 0.12 })
    );
    book.position.set(-0.028, 0.015 + i * 0.016, 0);
    book.rotation.y = (i - 1) * 0.12;
    leftLedge.add(book);
  });

  // Mini glowing crystal orb on brass stand
  const stand = new Mesh(new CylinderGeometry(0.010, 0.016, 0.016, 12), brassMat);
  stand.position.set(0.036, 0.014, 0.004);
  leftLedge.add(stand);
  const orb = new Mesh(
    new SphereGeometry(0.018, 16, 12),
    new MeshStandardMaterial({ color: 0x00e5ff, emissive: 0x00c8ff, emissiveIntensity: 0.85, roughness: 0.2 })
  );
  orb.position.set(0.036, 0.034, 0.004);
  leftLedge.add(orb);

  // Right curio ledge: miniature brass hourglass + 2 tiny glowing apothecary vials
  const rightLedge = new Group();
  rightLedge.position.set(ledgeX, ledgeY, ledgeZ);
  rightLedge.rotation.y = -0.16;
  g.add(rightLedge);
  rightLedge.add(new Mesh(new BoxGeometry(0.145, 0.014, 0.068), woodMat));

  // Brass hourglass
  const hg = new Group();
  hg.position.set(0.028, 0.007, 0);
  rightLedge.add(hg);
  const hgBot = new Mesh(new CylinderGeometry(0.018, 0.020, 0.006, 14), brassMat);
  hgBot.position.y = 0.003;
  const hgTop = new Mesh(new CylinderGeometry(0.020, 0.018, 0.006, 14), brassMat);
  hgTop.position.y = 0.064;
  const hgBulb1 = new Mesh(new ConeGeometry(0.014, 0.028, 12), new MeshStandardMaterial({ color: 0xffd27d, emissive: 0xffa834, emissiveIntensity: 0.4, roughness: 0.25 }));
  hgBulb1.position.y = 0.020;
  const hgBulb2 = new Mesh(new ConeGeometry(0.014, 0.028, 12), new MeshStandardMaterial({ color: 0x99d8ff, transparent: true, opacity: 0.5, roughness: 0.15 }));
  hgBulb2.rotation.x = Math.PI;
  hgBulb2.position.y = 0.048;
  hg.add(hgBot, hgTop, hgBulb1, hgBulb2);

  // Two tiny glowing decorative vials
  for (const [vx, vh, col] of [[-0.040, 0.042, 0xff2e93], [-0.012, 0.054, 0x00e676]]) {
    const vial = new Mesh(
      new CylinderGeometry(0.010, 0.012, vh, 12),
      new MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.65, roughness: 0.22 })
    );
    vial.position.set(vx, 0.007 + vh * 0.5, 0.004);
    rightLedge.add(vial);
  }

  return g;
}

// Rotating celestial brass astrolabe mounted inside the central arch behind the bottles.
function makeAstrolabe(radius) {
  const root = new Group();
  const brassMat = new MeshStandardMaterial({
    color: BRASS,
    roughness: 0.34,
    metalness: 0.82,
    emissive: new Color(0x885c20),
    emissiveIntensity: 0.22,
  });

  const outer = new Mesh(new TorusGeometry(radius, 0.0038, 10, 48), brassMat);
  const inner = new Mesh(new TorusGeometry(radius * 0.72, 0.0028, 10, 40), brassMat);
  const core  = new Mesh(new TorusGeometry(radius * 0.36, 0.0024, 10, 32), brassMat);
  root.add(outer, inner, core);

  // Small brass star pips on the inner ring
  const pipGeo = new SphereGeometry(0.005, 8, 6);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const pip = new Mesh(pipGeo, brassMat);
    pip.position.set(Math.cos(a) * radius * 0.72, Math.sin(a) * radius * 0.72, 0);
    inner.add(pip);
  }

  return {
    root,
    update(dt) {
      outer.rotation.z += dt * 0.08;
      inner.rotation.z -= dt * 0.14;
      core.rotation.z  += dt * 0.22;
    },
  };
}

// Floating golden apothecary dust motes (1 Points draw call).
function makeAmbientMotes(cabW, cabH, count = 64) {
  const pos = new Float32Array(count * 3);
  const phases = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    pos[i * 3]     = rand(-cabW * 0.45, cabW * 0.45);
    pos[i * 3 + 1] = rand(-cabH * 0.42, cabH * 0.42);
    pos[i * 3 + 2] = rand(0.03, 0.22);
    phases[i * 3]     = rand(0, Math.PI * 2);
    phases[i * 3 + 1] = rand(0.015, 0.035); // upward drift speed
    phases[i * 3 + 2] = rand(0.6, 1.4);     // sway freq
  }
  const geo = new BufferGeometry();
  const attr = new Float32BufferAttribute(pos, 3);
  geo.setAttribute('position', attr);
  const mat = new PointsMaterial({
    size: 0.010,
    map: textures().glow,
    color: 0xffd788,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
    blending: AdditiveBlending,
    toneMapped: false,
  });
  const pts = new Points(geo, mat);
  pts.frustumCulled = false;

  return {
    pts,
    update(dt, t) {
      const topY = cabH * 0.44;
      const botY = -cabH * 0.44;
      for (let i = 0; i < count; i++) {
        pos[i * 3]     += Math.sin(t * phases[i * 3 + 2] + phases[i * 3]) * 0.008 * dt;
        pos[i * 3 + 1] += phases[i * 3 + 1] * dt;
        if (pos[i * 3 + 1] > topY) {
          pos[i * 3 + 1] = botY;
          pos[i * 3] = rand(-cabW * 0.45, cabW * 0.45);
        }
      }
      attr.needsUpdate = true;
    },
  };
}

// Chunky ornate brass-and-jewel corner press-button (Undo / Reset) with IWSDK PokeInteractable.
function makeCornerButton(world, parentEntity, labelKind, pos, onPress) {
  const root = new Group();
  root.position.copy(pos);

  const bezel = new Mesh(
    new CylinderGeometry(0.040, 0.046, 0.022, 24),
    new MeshStandardMaterial({ color: BRASS_DARK, roughness: 0.42, metalness: 0.72 })
  );
  bezel.rotation.x = Math.PI / 2;
  root.add(bezel);

  const ring = new Mesh(
    new TorusGeometry(0.036, 0.004, 10, 28),
    new MeshStandardMaterial({ color: BRASS, roughness: 0.28, metalness: 0.85, emissive: WARM_GLOW, emissiveIntensity: 0.2 })
  );
  ring.position.z = 0.011;
  root.add(ring);

  const capGroup = new Group();
  capGroup.position.z = 0.016;
  root.add(capGroup);

  const capColor = labelKind === 'undo' ? 0x2b7fff : 0xf59e0b;
  const capMat = new MeshStandardMaterial({
    color: capColor,
    roughness: 0.28,
    metalness: 0.18,
    emissive: new Color(capColor),
    emissiveIntensity: 0.35,
  });
  const capMesh = new Mesh(new CylinderGeometry(0.032, 0.034, 0.020, 24), capMat);
  capMesh.rotation.x = Math.PI / 2;
  capGroup.add(capMesh);

  const iconTex = canvasTex(128, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.strokeStyle = '#ffffff';
    g.fillStyle = '#ffffff';
    g.lineWidth = 11;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    if (labelKind === 'undo') {
      g.beginPath();
      g.arc(w * 0.52, h * 0.56, 26, Math.PI * 1.15, Math.PI * 0.15, false);
      g.stroke();
      g.beginPath();
      g.moveTo(w * 0.24, h * 0.44);
      g.lineTo(w * 0.32, h * 0.28);
      g.lineTo(w * 0.46, h * 0.42);
      g.closePath();
      g.fill();
    } else {
      g.beginPath();
      g.arc(w * 0.5, h * 0.52, 26, -Math.PI * 0.3, Math.PI * 1.35, false);
      g.stroke();
      g.beginPath();
      g.moveTo(w * 0.72, h * 0.26);
      g.lineTo(w * 0.78, h * 0.44);
      g.lineTo(w * 0.59, h * 0.40);
      g.closePath();
      g.fill();
    }
  });
  const iconPlane = new Mesh(
    new PlaneGeometry(0.046, 0.046),
    new MeshBasicMaterial({ map: iconTex, transparent: true, depthWrite: false })
  );
  iconPlane.position.z = 0.011;
  capGroup.add(iconPlane);

  const entity = world.createTransformEntity(root, { parent: parentEntity })
    .addComponent(PokeInteractable);

  let wasPressed = false;
  let pressAnim = 0;
  let cooldown = 0;

  return {
    root,
    entity,
    update(dt, touches) {
      cooldown = Math.max(0, cooldown - dt);
      const sdkPressed = entity.hasComponent(Pressed);
      const sdkHovered = entity.hasComponent(Hovered);

      let tipHit = false;
      for (const t of touches) {
        const dx = t.x - pos.x;
        const dy = t.y - pos.y;
        const dz = (t.d + 0.018) - (pos.z + 0.018);
        if (Math.hypot(dx, dy) < 0.044 && Math.abs(dz) < 0.036) {
          tipHit = true;
          break;
        }
      }

      const down = sdkPressed || tipHit;
      if (down && !wasPressed && cooldown <= 0) {
        pressAnim = 1;
        cooldown = 0.30;
        onPress();
      }
      wasPressed = down;

      pressAnim = Math.max(0, pressAnim - dt * 5.0);
      const travel = down ? 0.009 : pressAnim * 0.007;
      capGroup.position.z = 0.016 - travel;
      capMat.emissiveIntensity = sdkHovered || down ? 0.80 : 0.35;
    },
    dispose() {
      entity.dispose({ disposeResources: false });
    },
  };
}

export function createApothecaryShelf({ world, stageEntity, pw, ph, onUndo, onReset }) {
  const group = new Group();
  // Fill the floating wall canvas cleanly while staying flush inside PlayWall's neon border
  const cabW = Math.max(0.76, pw * 0.94);
  const cabH = Math.max(0.52, ph * 0.92);

  // 1. Grand curved painted cabinet backdrop spanning the wall
  const backdrop = makeCabinetBackdrop(cabW, cabH);
  backdrop.position.set(0, 0, -0.004);
  group.add(backdrop);

  // 2. Sculpted outer wooden cabinet frame molding flush inside cabW x cabH + warm brass inner rim
  const frameMat = new MeshStandardMaterial({ color: WOOD_DARK, roughness: 0.65, metalness: 0.22 });
  const trimMat = new MeshStandardMaterial({ color: BRASS, roughness: 0.32, metalness: 0.80, emissive: WARM_GLOW, emissiveIntensity: 0.16 });
  const barT = 0.024;
  const sideZ = 0.044;
  const topBar = new Mesh(new BoxGeometry(cabW, barT, 0.036), frameMat);
  topBar.position.set(0, cabH * 0.5 - barT * 0.5, 0.022);
  const botBar = new Mesh(new BoxGeometry(cabW, barT, 0.036), frameMat);
  botBar.position.set(0, -cabH * 0.5 + barT * 0.5, 0.022);
  const leftBar = new Mesh(new BoxGeometry(barT, cabH, 0.036), frameMat);
  leftBar.position.set(-cabW * 0.5 + barT * 0.5, 0, sideZ);
  const rightBar = new Mesh(new BoxGeometry(barT, cabH, 0.036), frameMat);
  rightBar.position.set(cabW * 0.5 - barT * 0.5, 0, sideZ);
  const topBrass = new Mesh(new BoxGeometry(cabW - barT * 2, 0.005, 0.008), trimMat);
  topBrass.position.set(0, cabH * 0.5 - barT - 0.003, 0.042);
  group.add(topBar, botBar, leftBar, rightBar, topBrass);

  // 3. Rotating celestial brass astrolabe in the central arch niche
  const astrolabe = makeAstrolabe(Math.min(cabW, cabH) * 0.27);
  astrolabe.root.position.set(0, cabH * 0.08, 0.014);
  group.add(astrolabe.root);

  // 4. Two hanging warm brass lanterns with flickering flames + real PointLights
  const lanternX = cabW * 0.38;
  const lanternY = cabH * 0.38;
  const lanternL = makeHangingLantern(-lanternX, lanternY, 0.075);
  const lanternR = makeHangingLantern( lanternX, lanternY, 0.075);
  group.add(lanternL.root, lanternR.root);

  // 5. Decorative upper corner curio shelves (spellbooks, crystal orb, hourglass)
  if (cabW >= 0.90) {
    group.add(makeUpperCurios(cabW, cabH));
  }

  // 6. Floating golden ambient apothecary dust motes
  const motes = makeAmbientMotes(cabW, cabH, 64);
  group.add(motes.pts);

  // 7. Top-center illuminated level crest (glowing jewel pips, zero ugly text!)
  const crestGroup = new Group();
  crestGroup.position.set(0, cabH * 0.43, 0.036);
  group.add(crestGroup);
  const crestPlate = new Mesh(
    new BoxGeometry(0.18, 0.032, 0.014),
    new MeshStandardMaterial({ color: WOOD_PLANK, roughness: 0.48, metalness: 0.3 })
  );
  const crestRim = new Mesh(
    new BoxGeometry(0.186, 0.036, 0.008),
    trimMat
  );
  crestRim.position.z = -0.002;
  crestGroup.add(crestPlate, crestRim);

  const levelGems = [];
  const gemGeo = new SphereGeometry(0.0065, 10, 8);
  for (let i = 0; i < 6; i++) {
    const gm = new MeshStandardMaterial({ color: 0x3b426b, emissive: 0x000000, roughness: 0.25 });
    const gMesh = new Mesh(gemGeo, gm);
    gMesh.position.set((i - 2.5) * 0.024, 0, 0.009);
    crestGroup.add(gMesh);
    levelGems.push(gm);
  }

  function setLevel(lv) {
    const lit = ((Math.max(1, lv) - 1) % 6) + 1;
    const tierCol = lv <= 2 ? 0x00e5ff : lv <= 5 ? 0x00e676 : lv <= 10 ? 0xffb300 : 0xff2e93;
    levelGems.forEach((gm, i) => {
      if (i < lit) {
        gm.color.setHex(tierCol);
        gm.emissive.setHex(tierCol);
        gm.emissiveIntensity = 1.0;
      } else {
        gm.color.setHex(0x282d52);
        gm.emissive.setHex(0x000000);
        gm.emissiveIntensity = 0;
      }
    });
  }

  // 8. Smooth curved main display planks & glowing rune coasters
  const planksGroup = new Group();
  group.add(planksGroup);
  const coastersGroup = new Group();
  group.add(coastersGroup);
  let coasters = [];

  const coasterBaseGeo = new CylinderGeometry(0.040, 0.044, 0.008, 24);
  const coasterRingGeo = new RingGeometry(0.036, 0.044, 28);
  const shadowDiscGeo  = new PlaneGeometry(0.088, 0.088);

  function setLayout(bottleCount, pwCur, phCur) {
    const slots = computeShelfSlots(bottleCount, pwCur, phCur);

    while (planksGroup.children.length) planksGroup.remove(planksGroup.children[0]);
    while (coastersGroup.children.length) coastersGroup.remove(coastersGroup.children[0]);
    coasters = [];

    const twoRows = bottleCount > 6;
    const plankW = Math.min(cabW * 0.84, Math.max(0.56, (slots.length > 3 ? 0.74 : 0.56)));
    const plankThick = 0.022;

    if (twoRows) {
      const topY = slots[0].y + BOTTLE_BOTTOM_Y * slots[0].scale - plankThick * 0.5 - 0.004;
      const botY = slots[slots.length - 1].y + BOTTLE_BOTTOM_Y * slots[slots.length - 1].scale - plankThick * 0.5 - 0.004;
      const p1 = makeSmoothCurvedPlank(plankW, 0.12, plankThick);
      p1.position.set(0, topY, 0.042);
      planksGroup.add(p1);

      const p2 = makeSmoothCurvedPlank(plankW * 0.92, 0.12, plankThick);
      p2.position.set(0, botY, 0.065);
      planksGroup.add(p2);
    } else {
      const shelfY = slots[0].y + BOTTLE_BOTTOM_Y * slots[0].scale - plankThick * 0.5 - 0.004;
      const p = makeSmoothCurvedPlank(plankW, 0.135, plankThick);
      p.position.set(0, shelfY, 0.042);
      planksGroup.add(p);
    }

    for (const s of slots) {
      const ySurf = s.y + BOTTLE_BOTTOM_Y * s.scale;
      const padMat = new MeshStandardMaterial({ color: 0x1e2248, roughness: 0.45, metalness: 0.52 });
      const pad = new Mesh(coasterBaseGeo, padMat);
      pad.scale.setScalar(s.scale);
      pad.position.set(s.x, ySurf - 0.004, s.z);
      coastersGroup.add(pad);

      // Grounded dark contact shadow disc directly on the coaster
      const shadowMat = new MeshBasicMaterial({
        map: textures().glow,
        color: 0x03030a,
        transparent: true,
        opacity: 0.75,
        depthWrite: false,
      });
      const shadow = new Mesh(shadowDiscGeo, shadowMat);
      shadow.rotation.x = -Math.PI / 2;
      shadow.scale.setScalar(s.scale);
      shadow.position.set(s.x, ySurf + 0.001, s.z);
      coastersGroup.add(shadow);

      // Glowing brass/potion rune ring around coaster
      const glowMat = new MeshBasicMaterial({
        color: BRASS,
        transparent: true,
        opacity: 0.55,
        side: DoubleSide,
      });
      const glow = new Mesh(coasterRingGeo, glowMat);
      glow.rotation.x = -Math.PI / 2;
      glow.scale.setScalar(s.scale);
      glow.position.set(s.x, ySurf + 0.0015, s.z);
      coastersGroup.add(glow);

      coasters.push({ padMat, glowMat, shadowMat });
    }

    return slots;
  }

  // 9. Chunky physical Undo and Reset buttons tucked cleanly inside the lower cabinet corners
  const btnX = cabW * 0.39;
  const btnY = -cabH * 0.33;
  const btnZ = 0.072;
  const undoBtn = makeCornerButton(world, stageEntity, 'undo', new Vector3(-btnX, btnY, btnZ), onUndo);
  const resetBtn = makeCornerButton(world, stageEntity, 'reset', new Vector3(btnX, btnY, btnZ), onReset);

  return {
    group,
    cabW,
    cabH,
    setLayout,
    setLevel,
    setSlotState(index, { colorHex = BRASS, highlight = 0, occupied = true }) {
      const c = coasters[index];
      if (!c) return;
      c.shadowMat.opacity = occupied ? 0.75 : 0.15;
      if (highlight > 0.01) {
        c.glowMat.color.setHex(colorHex);
        c.glowMat.opacity = 0.55 + 0.45 * highlight;
      } else {
        c.glowMat.color.setHex(colorHex);
        c.glowMat.opacity = occupied ? 0.48 : 0.28;
      }
    },
    update(dt, t, touches) {
      astrolabe.update(dt);
      lanternL.update(t, 0);
      lanternR.update(t, 2.1);
      motes.update(dt, t);
      undoBtn.update(dt, touches);
      resetBtn.update(dt, touches);
    },
    dispose() {
      undoBtn.dispose();
      resetBtn.dispose();
    },
  };
}

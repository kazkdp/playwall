// Potion Pour v3 — Wall-integrated Apothecary Alcove (mounts directly onto
// PlayWall's PW x PH wall surface so it expands seamlessly with the wall!) +
// unclipped 3D stepped rack of floating walnut-brass ledges (layout.js), eye-height placement,
// warm flickering lanterns (real PointLights), decorative curios, floating
// golden motes, and chunky physical Undo / Reset PokeInteractable buttons.
import {
  Group, Mesh, BoxGeometry, CylinderGeometry, SphereGeometry, PlaneGeometry,
  RingGeometry, TorusGeometry, ConeGeometry,
  BufferGeometry, Float32BufferAttribute, Points, PointsMaterial,
  MeshStandardMaterial, MeshBasicMaterial, PointLight, Sprite, SpriteMaterial,
  PokeInteractable, Pressed, Hovered, Vector3, Color, DoubleSide, AdditiveBlending,
} from '@iwsdk/core';
import { canvasTex, textures, rand } from '../kit.js';
import { BOTTLE_BOTTOM_Y } from './liquid-shader.js';
import { computeRackLayout, ledgeBelow } from './layout.js';

const WOOD_PLANK  = 0x1a152e;
const BRASS       = 0xd8a654;
const BRASS_DARK  = 0x8a642c;
const WARM_GLOW   = 0xffc870;

// Painted apothecary alcove mounted DIRECTLY onto the full PW x PH wall surface (no separate floating box!).
function makeWallBackground(pw, ph) {
  const pxW = 1024;
  const pxH = Math.max(512, Math.round(pxW * (ph / pw)));
  const tex = canvasTex(pxW, pxH, (g, w, h) => {
    // 1. Deep velvety midnight-indigo / twilight plum gradient spanning the entire wall
    const bg = g.createRadialGradient(w * 0.5, h * 0.45, w * 0.05, w * 0.5, h * 0.5, w * 0.68);
    bg.addColorStop(0, '#1e2258');
    bg.addColorStop(0.45, '#111438');
    bg.addColorStop(0.84, '#090b22');
    bg.addColorStop(1, '#050614');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);

    // 2. Subtle vertical wood wainscotting paneling across left & right wings
    g.strokeStyle = 'rgba(135, 152, 230, 0.07)';
    g.lineWidth = 2;
    const step = w / 16;
    for (let x = step; x < w; x += step) {
      g.beginPath(); g.moveTo(x, h * 0.04); g.lineTo(x, h * 0.96); g.stroke();
    }

    // 3. Central gothic/celestial apothecary arch alcove
    const archW = w * 0.62;
    const archX = (w - archW) * 0.5;
    const archTop = h * 0.11;
    const archBot = h * 0.94;
    const springY = archTop + Math.min(h * 0.34, archW * 0.34);

    g.save();
    g.beginPath();
    g.moveTo(archX, archBot);
    g.lineTo(archX, springY);
    g.quadraticCurveTo(archX, archTop, w * 0.5, archTop);
    g.quadraticCurveTo(archX + archW, archTop, archX + archW, springY);
    g.lineTo(archX + archW, archBot);
    g.closePath();

    const archGrad = g.createRadialGradient(w * 0.5, h * 0.44, 10, w * 0.5, h * 0.48, archW * 0.65);
    archGrad.addColorStop(0, '#242b6e');
    archGrad.addColorStop(0.55, '#11153d');
    archGrad.addColorStop(1, '#07091c');
    g.fillStyle = archGrad;
    g.fill();

    // Celestial constellation circles & starfield inside the arch (visible through translucent potions!)
    g.clip();
    g.strokeStyle = 'rgba(230, 186, 102, 0.17)';
    g.lineWidth = 1.6;
    for (const r of [0.15, 0.24, 0.35]) {
      g.beginPath(); g.arc(w * 0.5, h * 0.44, w * r, 0, Math.PI * 2); g.stroke();
    }
    for (let i = 0; i < 110; i++) {
      const sx = archX + ((i * 197 + 43) % Math.floor(archW));
      const sy = archTop + ((i * 131 + 29) % Math.floor(archBot - archTop));
      const sr = (i % 7 === 0) ? 2.5 : (i % 3 === 0 ? 1.5 : 0.9);
      g.fillStyle = i % 5 === 0 ? 'rgba(255, 226, 155, 0.72)' : 'rgba(180, 225, 255, 0.48)';
      g.beginPath(); g.arc(sx, sy, sr, 0, Math.PI * 2); g.fill();
    }
    g.restore();

    // Gold-leaf double outline around the central arch
    g.strokeStyle = 'rgba(225, 180, 95, 0.58)';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(archX, archBot);
    g.lineTo(archX, springY);
    g.quadraticCurveTo(archX, archTop, w * 0.5, archTop);
    g.quadraticCurveTo(archX + archW, archTop, archX + archW, springY);
    g.lineTo(archX + archW, archBot);
    g.stroke();

    g.strokeStyle = 'rgba(255, 224, 150, 0.24)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(archX + 12, archBot);
    g.lineTo(archX + 12, springY + 6);
    g.quadraticCurveTo(archX + 12, archTop + 12, w * 0.5, archTop + 12);
    g.quadraticCurveTo(archX + archW - 12, archTop + 12, archX + archW - 12, springY + 6);
    g.lineTo(archX + archW - 12, archBot);
    g.stroke();

    // 4. Warm lantern bounce halos painted on upper-left & upper-right wings
    for (const lx of [w * 0.11, w * 0.89]) {
      const lg = g.createRadialGradient(lx, h * 0.22, 6, lx, h * 0.22, w * 0.25);
      lg.addColorStop(0, 'rgba(255, 200, 112, 0.36)');
      lg.addColorStop(0.45, 'rgba(255, 156, 70, 0.12)');
      lg.addColorStop(1, 'rgba(255, 140, 60, 0)');
      g.fillStyle = lg;
      g.fillRect(0, 0, w, h);
    }

    // 5. Delicate gold-leaf inner border inset from PlayWall's own neon border
    g.strokeStyle = 'rgba(216, 166, 84, 0.36)';
    g.lineWidth = 2.5;
    g.strokeRect(18, 18, w - 36, h - 36);
  });

  // Flat exact PW x PH plane sitting directly ON PlayWall's wall plane (z = 0)!
  const mesh = new Mesh(
    new PlaneGeometry(pw, ph),
    new MeshStandardMaterial({ map: tex, roughness: 0.80, metalness: 0.12 })
  );
  mesh.position.set(0, 0, 0.001);
  return mesh;
}

// Smooth continuous curved apothecary shelf plank (single sculpted mesh + brushed brass rail).
function makeSmoothCurvedPlank(width, depth = 0.135, thickness = 0.022) {
  const g = new Group();
  const segX = 28;
  const curveDepth = 0.040;

  const positions = [];
  const indices = [];
  const ringVerts = 4;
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
    indices.push(a + 0, a + 1, b + 1, a + 0, b + 1, b + 0);
    indices.push(a + 1, a + 2, b + 2, a + 1, b + 2, b + 1);
    indices.push(a + 2, a + 3, b + 3, a + 2, b + 3, b + 2);
    indices.push(a + 3, a + 0, b + 0, a + 3, b + 0, b + 3);
  }
  indices.push(0, 3, 2, 0, 2, 1);
  const last = segX * ringVerts;
  indices.push(last + 0, last + 1, last + 2, last + 0, last + 2, last + 3);

  const plankGeo = new BufferGeometry();
  plankGeo.setAttribute('position', new Float32BufferAttribute(positions, 3));
  plankGeo.setIndex(indices);
  plankGeo.computeVertexNormals();

  const plankMat = new MeshStandardMaterial({
    color: WOOD_PLANK,
    roughness: 0.68,
    metalness: 0.16,
  });
  g.add(new Mesh(plankGeo, plankMat));

  // Curved brushed-brass front molding strip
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

  const arm = new Mesh(new BoxGeometry(0.012, 0.012, 0.068), darkIron);
  arm.position.set(0, 0.042, -0.028);
  root.add(arm);

  const body = new Group();
  body.position.set(0, 0, 0.008);
  root.add(body);

  const roof = new Mesh(new ConeGeometry(0.030, 0.026, 6), brassMat);
  roof.position.y = 0.026;
  body.add(roof);

  const base = new Mesh(new CylinderGeometry(0.022, 0.017, 0.013, 6), brassMat);
  base.position.y = -0.028;
  body.add(base);

  const flame = new Mesh(
    new CylinderGeometry(0.016, 0.014, 0.042, 8),
    new MeshBasicMaterial({ color: 0xffe4a0, transparent: true, opacity: 0.92 })
  );
  flame.position.y = -0.002;
  body.add(flame);

  const halo = new Sprite(new SpriteMaterial({
    map: textures().glow,
    color: 0xffb85c,
    transparent: true,
    opacity: 0.34,
    blending: AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  }));
  halo.scale.setScalar(0.22);
  body.add(halo);

  const light = new PointLight(0xffbe6b, 1.35, 1.9, 1.8);
  light.position.set(0, -0.01, 0.045);
  body.add(light);

  // Room tint: the lantern takes on a finished potion's colour
  const warmLight = new Color(0xffbe6b), warmHalo = new Color(0xffb85c), warmFlame = new Color(0xffe4a0);
  const tLight = warmLight.clone(), tHalo = warmHalo.clone(), tFlame = warmFlame.clone();
  const tmp = new Color();

  return {
    root,
    worldPos(out) { return body.getWorldPosition(out); },
    localPos(out) { return out.set(x, y, z + 0.008); },
    setTint(hex, k) {
      tmp.setHex(hex);
      tLight.copy(warmLight).lerp(tmp, k);
      tHalo.copy(warmHalo).lerp(tmp, k);
      tFlame.copy(warmFlame).lerp(tmp, k * 0.6);
    },
    update(t, phase, dt = 0.016) {
      body.rotation.z = Math.sin(t * 1.15 + phase) * 0.042;
      const flick = 0.92 + 0.08 * Math.sin(t * 9.3 + phase) * Math.cos(t * 5.7 + phase * 2);
      const a = Math.min(1, dt * 2.5);
      light.color.lerp(tLight, a);
      halo.material.color.lerp(tHalo, a);
      flame.material.color.lerp(tFlame, a);
      light.intensity = 1.35 * flick;
      halo.material.opacity = 0.32 * flick;
    },
  };
}

// Decorative upper corner curio shelves framing the central pouring stage.
function makeUpperCurios(pw, ph) {
  const g = new Group();
  const ledgeY = ph * 0.22;
  const ledgeX = pw * 0.39;
  const ledgeZ = 0.035;

  const woodMat = new MeshStandardMaterial({ color: WOOD_PLANK, roughness: 0.58, metalness: 0.18 });
  const brassMat = new MeshStandardMaterial({ color: BRASS, roughness: 0.32, metalness: 0.78 });

  // Left curio ledge: spellbooks + glowing crystal orb
  const leftLedge = new Group();
  leftLedge.position.set(-ledgeX, ledgeY, ledgeZ);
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

  const stand = new Mesh(new CylinderGeometry(0.010, 0.016, 0.016, 12), brassMat);
  stand.position.set(0.036, 0.014, 0.004);
  leftLedge.add(stand);
  const orb = new Mesh(
    new SphereGeometry(0.018, 16, 12),
    new MeshStandardMaterial({ color: 0x00e5ff, emissive: 0x00c8ff, emissiveIntensity: 0.85, roughness: 0.2 })
  );
  orb.position.set(0.036, 0.034, 0.004);
  leftLedge.add(orb);

  // Right curio ledge: brass hourglass + 2 mini glowing vials
  const rightLedge = new Group();
  rightLedge.position.set(ledgeX, ledgeY, ledgeZ);
  g.add(rightLedge);
  rightLedge.add(new Mesh(new BoxGeometry(0.145, 0.014, 0.068), woodMat));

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

// Rotating celestial brass astrolabe mounted flush on the wall arch behind the bottles.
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

// Floating golden ambient dust motes (1 Points draw call).
function makeAmbientMotes(pw, ph, count = 64) {
  const pos = new Float32Array(count * 3);
  const phases = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    pos[i * 3]     = rand(-pw * 0.44, pw * 0.44);
    pos[i * 3 + 1] = rand(-ph * 0.42, ph * 0.42);
    pos[i * 3 + 2] = rand(0.03, 0.22);
    phases[i * 3]     = rand(0, Math.PI * 2);
    phases[i * 3 + 1] = rand(0.015, 0.035);
    phases[i * 3 + 2] = rand(0.6, 1.4);
  }
  const geo = new BufferGeometry();
  const attr = new Float32BufferAttribute(pos, 3);
  geo.setAttribute('position', attr);
  const posArr = attr.array;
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
      const topY = ph * 0.44;
      const botY = -ph * 0.44;
      for (let i = 0; i < count; i++) {
        posArr[i * 3]     += Math.sin(t * phases[i * 3 + 2] + phases[i * 3]) * 0.008 * dt;
        posArr[i * 3 + 1] += phases[i * 3 + 1] * dt;
        if (posArr[i * 3 + 1] > topY) {
          posArr[i * 3 + 1] = botY;
          posArr[i * 3] = rand(-pw * 0.44, pw * 0.44);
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

export function createApothecaryShelf({ world, wallGroup, stageEntity, pw, ph, onUndo, onReset }) {
  // ---- A. Wall-mounted elements (inside PlayWall's PW x PH `group` — unfolds with the wall!) ----
  const backdrop = makeWallBackground(pw, ph);
  wallGroup.add(backdrop);

  // Room tint: a soft wash of the finished potions' colours on the dark wall
  const washMat = new MeshBasicMaterial({ map: textures().glow, color: 0xffffff, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
  const wash = new Mesh(new PlaneGeometry(pw * 1.1, ph * 1.1), washMat);
  wash.position.set(0, 0, 0.004);
  wallGroup.add(wash);
  const washTarget = new Color(0xffffff);
  let washOpacity = 0;

  const astrolabe = makeAstrolabe(Math.min(pw, ph) * 0.27);
  astrolabe.root.position.set(0, ph * 0.06, 0.009);
  wallGroup.add(astrolabe.root);

  // Top-center illuminated level crest mounted cleanly on the wall
  const trimMat = new MeshStandardMaterial({ color: BRASS, roughness: 0.32, metalness: 0.80, emissive: WARM_GLOW, emissiveIntensity: 0.16 });
  const crestGroup = new Group();
  crestGroup.position.set(0, ph * 0.42, 0.012);
  wallGroup.add(crestGroup);
  const crestPlate = new Mesh(
    new BoxGeometry(0.18, 0.030, 0.012),
    new MeshStandardMaterial({ color: WOOD_PLANK, roughness: 0.48, metalness: 0.3 })
  );
  const crestRim = new Mesh(new BoxGeometry(0.186, 0.034, 0.008), trimMat);
  crestRim.position.z = -0.002;
  crestGroup.add(crestPlate, crestRim);

  const levelGems = [];
  const gemGeo = new SphereGeometry(0.0065, 10, 8);
  for (let i = 0; i < 6; i++) {
    const gm = new MeshStandardMaterial({ color: 0x3b426b, emissive: 0x000000, roughness: 0.25 });
    const gMesh = new Mesh(gemGeo, gm);
    gMesh.position.set((i - 2.5) * 0.024, 0, 0.008);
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

  // ---- B. Unclipped 3D AR room elements (protruding ledges, lanterns, curios, buttons) ----
  const group = new Group();

  // Two hanging warm brass lanterns with real PointLights
  const lanternX = pw * 0.39;
  const lanternY = ph * 0.36;
  const lanternL = makeHangingLantern(-lanternX, lanternY, 0.068);
  const lanternR = makeHangingLantern( lanternX, lanternY, 0.068);
  group.add(lanternL.root, lanternR.root);

  // Decorative upper corner curio ledges on wide walls
  if (pw >= 0.88) {
    group.add(makeUpperCurios(pw, ph));
  }

  // Floating golden ambient motes
  const motes = makeAmbientMotes(pw, ph, 64);
  group.add(motes.pts);

  // Smooth curved main display planks & glowing rune coasters
  const planksGroup = new Group();
  group.add(planksGroup);
  const coastersGroup = new Group();
  group.add(coastersGroup);
  let coasters = [];
  let currentTiers = [];

  const coasterBaseGeo = new CylinderGeometry(0.040, 0.044, 0.008, 24);
  const coasterRingGeo = new RingGeometry(0.036, 0.044, 28);

  // Stepped rack: one floating walnut-and-brass ledge per tier, held to the wall by brass rods.
  const rodMat = new MeshStandardMaterial({ color: BRASS_DARK, roughness: 0.4, metalness: 0.75 });
  function clearGroup(g) {
    while (g.children.length) {
      const c = g.children[0];
      g.remove(c);
      c.traverse(o => {
        if (o.geometry && o.geometry !== coasterBaseGeo && o.geometry !== coasterRingGeo) o.geometry.dispose();
        if (o.material && o.material !== rodMat) o.material.dispose();
      });
    }
  }

  function setLayout(bottleCount, pwCur, phCur, eyeY = 0.06) {
    const layout = computeRackLayout(bottleCount, pwCur, phCur, eyeY);
    currentTiers = layout.tiers;
    const slots = layout.slots;

    clearGroup(planksGroup);
    clearGroup(coastersGroup);
    coasters = [];

    const plankThick = 0.022;
    const plankDepth = 0.13;
    for (const tr of layout.tiers) {
      const width = (tr.xMax - tr.xMin) + 0.17;
      const cx = (tr.xMin + tr.xMax) * 0.5;
      const y = tr.y + BOTTLE_BOTTOM_Y - plankThick * 0.5 - 0.004;
      const p = makeSmoothCurvedPlank(width, plankDepth, plankThick);
      p.position.set(cx, y, tr.z - plankDepth * 0.5);
      planksGroup.add(p);
      const rodLen = Math.max(0.02, tr.z - plankDepth * 0.5);
      for (const sx of [-1, 1]) {
        const rod = new Mesh(new CylinderGeometry(0.006, 0.006, rodLen, 8), rodMat);
        rod.rotation.x = Math.PI / 2;
        rod.position.set(cx + sx * width * 0.36, y - 0.004, rodLen * 0.5);
        planksGroup.add(rod);
      }
    }

    for (const s of slots) {
      const ySurf = s.y + BOTTLE_BOTTOM_Y * s.scale;
      const padMat = new MeshStandardMaterial({ color: 0x1e2248, roughness: 0.45, metalness: 0.52 });
      const pad = new Mesh(coasterBaseGeo, padMat);
      pad.scale.setScalar(s.scale);
      pad.position.set(s.x, ySurf - 0.004, s.z);
      coastersGroup.add(pad);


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

      coasters.push({ padMat, glowMat });
    }

    return layout;
  }

  // Chunky physical Undo and Reset buttons tucked cleanly inside the lower wall corners
  const btnX = pw * 0.39;
  const btnY = -ph * 0.34;
  const btnZ = 0.048;
  const undoBtn = makeCornerButton(world, stageEntity, 'undo', new Vector3(-btnX, btnY, btnZ), onUndo);
  const resetBtn = makeCornerButton(world, stageEntity, 'reset', new Vector3(btnX, btnY, btnZ), onReset);

  return {
    group,
    cabW: pw,
    cabH: ph,
    setLayout,
    // Top of the ledge under a point (stage coords), or null: for shadows & light pools
    surfaceBelow(x, y, z) { return ledgeBelow(currentTiers, x, y, z); },
    setLevel,
    lanterns: [lanternL, lanternR],
    // Finished potions tint the room: `colors` of the corked bottles, `k` 0..1 how much of the level is done
    setRoomTint(colors, k) {
      const c0 = colors[0], c1 = colors[colors.length - 1];
      lanternL.setTint(c0 ?? 0xffbe6b, c0 === undefined ? 0 : 0.35 + 0.65 * k);
      lanternR.setTint(c1 ?? 0xffbe6b, c1 === undefined ? 0 : 0.35 + 0.65 * k);
      if (colors.length) {
        washTarget.setRGB(0, 0, 0);
        const c = new Color();
        for (const h of colors) washTarget.add(c.setHex(h));
        washTarget.multiplyScalar(1 / colors.length);
      }
      washOpacity = colors.length ? 0.12 + 0.33 * k : 0;
    },
    setSlotState(index, { colorHex = BRASS, highlight = 0, occupied = true }) {
      const c = coasters[index];
      if (!c) return;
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
      lanternL.update(t, 0, dt);
      lanternR.update(t, 2.1, dt);
      washMat.color.lerp(washTarget, Math.min(1, dt * 2));
      washMat.opacity += (washOpacity - washMat.opacity) * Math.min(1, dt * 2);
      motes.update(dt, t);
      undoBtn.update(dt, touches);
      resetBtn.update(dt, touches);
    },
    dispose() {
      wallGroup.remove(wash);
      wash.geometry.dispose();
      washMat.dispose();
      clearGroup(planksGroup);
      clearGroup(coastersGroup);
      rodMat.dispose();
      undoBtn.dispose();
      resetBtn.dispose();
    },
  };
}

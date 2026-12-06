// Potion Pour — Dark midnight-indigo apothecary display shelf, compact slot
// layout (1 curved row for 3-6 bottles, 2 staggered rows for 7-8), and
// chunky physical Undo / Reset press-buttons with IWSDK PokeInteractable.
import {
  Group, Mesh, BoxGeometry, CylinderGeometry, PlaneGeometry, RingGeometry,
  MeshStandardMaterial, MeshBasicMaterial, BufferGeometry, Float32BufferAttribute,
  PokeInteractable, Pressed, Hovered, Vector3, Color, DoubleSide,
} from '@iwsdk/core';
import { canvasTex } from '../kit.js';

const INDIGO_MATTE = 0x0e122b;
const INDIGO_TRIM  = 0x1a2048;
const WARM_RIM     = 0xffca6a;
const BRASS_COLOR  = 0xc9964c;

// Compute compact bottle slot positions in wall-local coordinates.
// - 3-6 bottles: 1 gently curved row (~45-54 cm wide) at comfortable chest/reach height.
// - 7-8 bottles: 2 tidy staggered rows.
export function computeShelfSlots(count, pw, ph) {
  const slots = [];
  const maxSpan = Math.min(0.54, Math.max(0.42, pw * 0.62));
  const baseZ = 0.088;

  if (count <= 6) {
    const span = count <= 3 ? Math.min(0.36, maxSpan) : maxSpan;
    const y = -Math.min(0.05, ph * 0.08);
    for (let i = 0; i < count; i++) {
      const u = count === 1 ? 0 : (i / (count - 1)) * 2 - 1; // -1 .. 1
      const x = u * (span * 0.5);
      // Gentle forward curve at the sides so all bottles are equidistant from reach
      const z = baseZ + (u * u) * 0.036;
      const yaw = -u * 0.16;
      slots.push({ x, y, z, yaw, row: 0 });
    }
  } else {
    // 7-8 bottles: 2 tidy staggered rows
    const topCount = Math.ceil(count / 2);
    const botCount = count - topCount;
    const topY = 0.085;
    const botY = -0.105;

    for (let i = 0; i < topCount; i++) {
      const u = topCount === 1 ? 0 : (i / (topCount - 1)) * 2 - 1;
      const x = u * (maxSpan * 0.5);
      const z = baseZ + (u * u) * 0.034;
      slots.push({ x, y: topY, z, yaw: -u * 0.14, row: 0 });
    }
    const botSpan = maxSpan * 0.86;
    for (let i = 0; i < botCount; i++) {
      const u = botCount === 1 ? 0 : (i / (botCount - 1)) * 2 - 1;
      const x = u * (botSpan * 0.5);
      const z = baseZ + 0.022 + (u * u) * 0.032;
      slots.push({ x, y: botY, z, yaw: -u * 0.14, row: 1 });
    }
  }
  return slots;
}

// Create a gently curved dark matte backdrop mesh (no occlusion portal).
function makeCurvedBackdrop(width, height) {
  const segX = 20;
  const curveDepth = 0.045;
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  for (let iy = 0; iy <= 1; iy++) {
    const y = (iy - 0.5) * height;
    for (let ix = 0; ix <= segX; ix++) {
      const u = ix / segX;
      const s = u * 2 - 1; // -1..1
      const x = s * (width * 0.5);
      const z = (s * s) * curveDepth;
      positions.push(x, y, z);
      // Approximate normal pointing forward (+z) and slightly inward
      const nx = -s * 0.18;
      const nz = 1.0;
      const len = Math.hypot(nx, nz);
      normals.push(nx / len, 0, nz / len);
      uvs.push(u, iy);
    }
  }

  for (let ix = 0; ix < segX; ix++) {
    const a = ix;
    const b = ix + 1;
    const c = ix + segX + 1;
    const d = ix + segX + 2;
    indices.push(a, b, d, a, d, c);
  }

  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);

  const mat = new MeshStandardMaterial({
    color: INDIGO_MATTE,
    roughness: 0.88,
    metalness: 0.12,
    side: DoubleSide,
  });
  return new Mesh(geo, mat);
}

// Create a curved shelf plank with a subtle warm rim strip along its front edge.
function makeCurvedPlank(width, depth = 0.105) {
  const g = new Group();
  const segX = 18;
  const curveDepth = 0.036;

  // Build plank segments as a clean curved strip
  const plankMat = new MeshStandardMaterial({
    color: INDIGO_TRIM,
    roughness: 0.72,
    metalness: 0.22,
  });
  const rimMat = new MeshBasicMaterial({
    color: WARM_RIM,
    transparent: true,
    opacity: 0.55,
  });

  const stepW = width / segX;
  for (let i = 0; i < segX; i++) {
    const u = ((i + 0.5) / segX) * 2 - 1;
    const x = u * (width * 0.5);
    const z = (u * u) * curveDepth;
    const yaw = -Math.atan(2 * u * curveDepth / (width * 0.5));

    const seg = new Mesh(new BoxGeometry(stepW + 0.004, 0.016, depth), plankMat);
    seg.position.set(x, 0, z + depth * 0.42);
    seg.rotation.y = yaw;
    g.add(seg);

    const rim = new Mesh(new BoxGeometry(stepW + 0.004, 0.0035, 0.004), rimMat);
    rim.position.set(x, 0.006, z + depth * 0.91);
    rim.rotation.y = yaw;
    g.add(rim);
  }

  return g;
}

// Create a chunky physical press-button (Undo or Reset) with PokeInteractable.
function makeCornerButton(world, parentEntity, labelKind, pos, onPress) {
  const root = new Group();
  root.position.copy(pos);

  // Housing bezel
  const bezel = new Mesh(
    new CylinderGeometry(0.036, 0.040, 0.018, 24),
    new MeshStandardMaterial({ color: INDIGO_TRIM, roughness: 0.55, metalness: 0.45 })
  );
  bezel.rotation.x = Math.PI / 2;
  root.add(bezel);

  // Brass trim ring
  const ring = new Mesh(
    new RingGeometry(0.030, 0.035, 24),
    new MeshBasicMaterial({ color: WARM_RIM, transparent: true, opacity: 0.7, side: DoubleSide })
  );
  ring.position.z = 0.010;
  root.add(ring);

  // Pressable cap
  const capGroup = new Group();
  capGroup.position.z = 0.014;
  root.add(capGroup);

  const capColor = labelKind === 'undo' ? 0x3b82f6 : 0xf59e0b;
  const capMat = new MeshStandardMaterial({
    color: capColor,
    roughness: 0.35,
    metalness: 0.15,
    emissive: new Color(capColor),
    emissiveIntensity: 0.25,
  });
  const capMesh = new Mesh(new CylinderGeometry(0.029, 0.031, 0.018, 24), capMat);
  capMesh.rotation.x = Math.PI / 2;
  capGroup.add(capMesh);

  // Crisp icon on the button face
  const iconTex = canvasTex(128, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.strokeStyle = '#ffffff';
    g.fillStyle = '#ffffff';
    g.lineWidth = 11;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    if (labelKind === 'undo') {
      // Curved undo arrow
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
      // Circular reset arrow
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
    new PlaneGeometry(0.042, 0.042),
    new MeshBasicMaterial({ map: iconTex, transparent: true, depthWrite: false })
  );
  iconPlane.position.z = 0.010;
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

      // Also check direct fingertip proximity for reliable bare-hand poke
      let tipHit = false;
      for (const t of touches) {
        const dx = t.x - pos.x;
        const dy = t.y - pos.y;
        const dz = (t.d + 0.018) - (pos.z + 0.018);
        if (Math.hypot(dx, dy) < 0.038 && Math.abs(dz) < 0.032) {
          tipHit = true;
          break;
        }
      }

      const down = sdkPressed || tipHit;
      if (down && !wasPressed && cooldown <= 0) {
        pressAnim = 1;
        cooldown = 0.28;
        onPress();
      }
      wasPressed = down;

      pressAnim = Math.max(0, pressAnim - dt * 5.0);
      const travel = down ? 0.008 : pressAnim * 0.006;
      capGroup.position.z = 0.014 - travel;
      capMat.emissiveIntensity = sdkHovered || down ? 0.65 : 0.25;
      ring.material.opacity = sdkHovered || down ? 1.0 : 0.65;
    },
    dispose() {
      entity.dispose({ disposeResources: false });
    },
  };
}

export function createApothecaryShelf({ world, stageEntity, pw, ph, onUndo, onReset }) {
  const group = new Group();
  const shelfW = Math.min(0.68, Math.max(0.54, pw * 0.74));
  const shelfH = Math.min(0.46, Math.max(0.36, ph * 0.74));

  // Dark midnight-indigo curved matte backdrop
  const backdrop = makeCurvedBackdrop(shelfW, shelfH);
  backdrop.position.set(0, 0.01, -0.005);
  group.add(backdrop);

  // Subtle warm rim frame arch on top and sides
  const topRim = new Mesh(
    new BoxGeometry(shelfW * 0.96, 0.006, 0.012),
    new MeshBasicMaterial({ color: WARM_RIM, transparent: true, opacity: 0.45 })
  );
  topRim.position.set(0, shelfH * 0.5 + 0.01, 0.038);
  group.add(topRim);

  // Shelf planks container (rebuilt when switching between 1-row and 2-row layouts)
  const planksGroup = new Group();
  group.add(planksGroup);

  // Coaster pads under each bottle slot
  const coastersGroup = new Group();
  group.add(coastersGroup);
  let coasters = [];

  const coasterGeo = new CylinderGeometry(0.038, 0.042, 0.008, 22);
  const coasterRingGeo = new RingGeometry(0.038, 0.044, 24);

  function setLayout(bottleCount, pwCur, phCur) {
    const slots = computeShelfSlots(bottleCount, pwCur, phCur);

    // Clear old planks & coasters
    while (planksGroup.children.length) planksGroup.remove(planksGroup.children[0]);
    while (coastersGroup.children.length) coastersGroup.remove(coastersGroup.children[0]);
    coasters = [];

    const twoRows = bottleCount > 6;
    const plankW = Math.min(0.62, shelfW * 0.92);
    if (twoRows) {
      const p1 = makeCurvedPlank(plankW, 0.10);
      p1.position.set(0, 0.085 - 0.074, 0.025);
      planksGroup.add(p1);

      const p2 = makeCurvedPlank(plankW * 0.90, 0.10);
      p2.position.set(0, -0.105 - 0.074, 0.045);
      planksGroup.add(p2);
    } else {
      const p = makeCurvedPlank(plankW, 0.11);
      p.position.set(0, -Math.min(0.05, phCur * 0.08) - 0.074, 0.026);
      planksGroup.add(p);
    }

    for (const s of slots) {
      const padMat = new MeshStandardMaterial({
        color: 0x1e2554,
        roughness: 0.5,
        metalness: 0.4,
      });
      const pad = new Mesh(coasterGeo, padMat);
      pad.position.set(s.x, s.y - 0.068, s.z);
      coastersGroup.add(pad);

      const glowMat = new MeshBasicMaterial({
        color: BRASS_COLOR,
        transparent: true,
        opacity: 0.45,
        side: DoubleSide,
      });
      const glow = new Mesh(coasterRingGeo, glowMat);
      glow.rotation.x = -Math.PI / 2;
      glow.position.set(s.x, s.y - 0.063, s.z);
      coastersGroup.add(glow);

      coasters.push({ padMat, glowMat });
    }

    return slots;
  }

  // Two chunky physical press-buttons on the bottom corners of the shelf frame
  const btnX = shelfW * 0.44;
  const btnY = -shelfH * 0.46;
  const btnZ = 0.065;
  const undoBtn = makeCornerButton(world, stageEntity, 'undo', new Vector3(-btnX, btnY, btnZ), onUndo);
  const resetBtn = makeCornerButton(world, stageEntity, 'reset', new Vector3(btnX, btnY, btnZ), onReset);

  return {
    group,
    setLayout,
    highlightSlot(index, colorHex, intensity) {
      const c = coasters[index];
      if (!c) return;
      if (intensity > 0.01) {
        c.glowMat.color.setHex(colorHex);
        c.glowMat.opacity = 0.45 + 0.55 * intensity;
      } else {
        c.glowMat.color.setHex(BRASS_COLOR);
        c.glowMat.opacity = 0.45;
      }
    },
    update(dt, touches) {
      undoBtn.update(dt, touches);
      resetBtn.update(dt, touches);
    },
    dispose() {
      undoBtn.dispose();
      resetBtn.dispose();
    },
  };
}

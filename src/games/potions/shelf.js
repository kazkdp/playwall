// Potion Pour — wall-mounted tree, room-scale stepped rack and lanterns.
import {
  Group, Mesh, InstancedMesh, Object3D, BoxGeometry, CylinderGeometry, SphereGeometry,
  RingGeometry, ConeGeometry, TorusGeometry, OctahedronGeometry, PlaneGeometry,
  BufferGeometry, Float32BufferAttribute,
  MeshStandardMaterial, MeshBasicMaterial, PointLight, Sprite, SpriteMaterial,
  Color, Vector3, DoubleSide, AdditiveBlending,
} from '@iwsdk/core';
import { textures, disposeTree } from '../kit.js';
import { createGarden } from './garden.js';
import { boughY, trunkRadius } from './tree-shape.js';
import { BOTTLE_BOTTOM_Y } from './liquid-shader.js';
import { computeRackLayout, ledgeBelow } from './layout.js';

const WOOD_PLANK  = 0x311810;
const BRASS       = 0xd8a654;
const BRASS_DARK  = 0x8a642c;
const WARM_GLOW   = 0xffc870;

// Smooth continuous curved apothecary shelf plank (single sculpted mesh + brushed brass rail).
function makeSmoothCurvedPlank(width, depth, thickness, bark) {
  const g = new Group();
  const segX = 28;
  const curveDepth = 0.040;

  const positions = [];
  const indices = [];
  const uv = [];
  const ringVerts = 4;
  for (let i = 0; i <= segX; i++) {
    const u = (i / segX) * 2 - 1;
    const x = u * (width * 0.5);
    const zBack = (u * u) * curveDepth;
    const zFront = zBack + depth;
    const yTop = thickness * 0.5;
    const yBot = -thickness * 0.5;

    for (const v of [0, depth, depth+thickness, depth*2+thickness]) uv.push(v*2,x*1.55);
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
  plankGeo.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  plankGeo.setIndex(indices);
  plankGeo.computeVertexNormals();

  const plankMat = new MeshStandardMaterial({
    map: bark, color: 0x937d64,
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
  const ledgeY = ph * 0.28;
  const ledgeX = trunkRadius(pw) - 0.126;
  const ledgeZ = 0.037;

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

// Six pendants take the place of the level plate. All links share a draw call.
function makePendants(wall, w, h) {
  const brass = new MeshStandardMaterial({
    color: BRASS, roughness: 0.32, metalness: 0.74, emissive: WARM_GLOW, emissiveIntensity: 0.21,
  });
  const links = new InstancedMesh(new TorusGeometry(.0024, .00085, 4, 10), brass, 36);
  const caps = new InstancedMesh(new CylinderGeometry(.003, .0075, .006, 8), brass, 6);
  const stone = new OctahedronGeometry(1);
  const gems = new InstancedMesh(stone, new MeshStandardMaterial({
    flatShading: true, metalness: .22, roughness: .18,
  }), 6);
  const gleam = new InstancedMesh(new PlaneGeometry(.064,.064), new MeshBasicMaterial({
    map: textures().glow, transparent: true, blending: AdditiveBlending,
    toneMapped: false, depthWrite: false,
  }), 6);
  const pendants = new Group();
  pendants.name = 'Hanging level gems';
  pendants.add(links, caps, gems, gleam);
  wall.add(pendants);
  const pose = new Object3D();
  const pitch = Math.min(.035, w*.028);
  function place(mesh, i, x, y, z, rx, ry, rz, yaw, swing) {
    pose.position.set(x,y,z);
    pose.scale.set(rx,ry,rz);
    pose.rotation.set(0,yaw,swing);
    pose.updateMatrix();
    mesh.setMatrixAt(i,pose.matrix);
  }
  function update(t) {
    let link = 0;
    for (let i=0; i<6; i++) {
      const x = (i-2.5)*pitch, y = boughY(x,w,h);
      const swing = .075*Math.sin(t*1.9+i*.77);
      const count = 4 + Math.min(i,5-i);
      const dx = Math.sin(swing), dy = Math.cos(swing);
      for (let j=0; j<count; j++) {
        const d = .005+j*.006;
        place(links,link++,x+dx*d,y-dy*d,.031,1,1.6,1,j%2 ? 1.13 : -.26,swing);
      }
      const length = count*.006+.005;
      const cx = x+dx*length, cy = y-dy*length;
      const r = Math.min(.011, pitch*.34);
      place(caps,i,cx,cy,.031,1,1,1,0,swing);
      const gx = cx+dx*r*1.44, gy = cy-dy*r*1.44;
      place(gems,i,gx,gy,.031,r,r*1.67,r,.55+.47*Math.sin(t+i),swing);
      place(gleam,i,gx,gy,.044,1,1,1,0,0);
    }
    links.count = link;
    for (const mesh of pendants.children) mesh.instanceMatrix.needsUpdate = true;
  }
  update(0);
  return {
    update,
    setLevel(lv) {
      const lit = ((Math.max(1, lv)-1)%6)+1;
      const colour = new Color(lv<=2 ? 0x00e5ff : lv<=5 ? 0x00e676 : lv<=10 ? 0xffb300 : 0xff2e93);
      const dim = new Color(0x526277), dark = new Color(0);
      for (let i=0; i<6; i++) {
        gems.setColorAt(i,i<lit ? colour : dim);
        gleam.setColorAt(i,i<lit ? colour : dark);
      }
      gems.instanceColor.needsUpdate = gleam.instanceColor.needsUpdate = true;
    },
    dispose() { for (const mesh of pendants.children) mesh.dispose(); },
  };
}

export function createApothecaryShelf({ wallGroup, pw, ph, space, onBloom }) {
  const group = new Group();
  const garden = createGarden(wallGroup, group, pw, ph, space, onBloom);

  const pendants = makePendants(wallGroup, pw, ph);

  // Two hanging warm brass lanterns with real PointLights
  const lanternX = pw * 0.39;
  const lanternY = ph * 0.36;
  const lanternZ = pw < 0.85 ? 0.054 : 0.068;
  const lanternL = makeHangingLantern(-lanternX, lanternY, lanternZ);
  const lanternR = makeHangingLantern( lanternX, lanternY, lanternZ);
  group.add(lanternL.root, lanternR.root);

  // Decorative upper corner curio ledges on wide walls
  if (pw >= 1.4 && ph >= 0.94) {
    group.add(makeUpperCurios(pw, ph));
  }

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
      const p = makeSmoothCurvedPlank(width, plankDepth, plankThick, garden.bark);
      p.position.set(cx, y, tr.z - plankDepth * 0.5);
      planksGroup.add(p);
      // Bridge the recessed trunk and the curved back edge of each plank.
      const anchorZ = -0.135;
      const anchorY = Math.max(y - 0.004, -ph * 0.435);
      const rise = y - 0.004 - anchorY;
      const reach = tr.z - plankDepth * 0.5 + 0.028 - anchorZ;
      const limit = trunkRadius(pwCur) * 0.78;
      for (const sx of [-1, 1]) {
        const tipX = cx + sx * width * 0.36;
        const anchorX = Math.max(-limit, Math.min(limit, tipX));
        const rodLen = Math.hypot(tipX - anchorX, reach, rise);
        const rod = new Mesh(new CylinderGeometry(0.006, 0.006, rodLen, 8), rodMat);
        rod.quaternion.setFromUnitVectors(
          new Vector3(0, 1, 0), new Vector3(tipX - anchorX, rise, reach).normalize()
        );
        rod.position.set((anchorX + tipX) * 0.5, anchorY + rise * 0.5, anchorZ + reach * 0.5);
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

  return {
    group,
    get ready() { return garden.ready; },
    cabW: pw,
    cabH: ph,
    setLayout,
    // Top of the ledge under a point (stage coords), or null: for shadows & light pools
    surfaceBelow(x, y, z) { return ledgeBelow(currentTiers, x, y, z); },
    setLevel: pendants.setLevel,
    lanterns: [lanternL, lanternR],
    // Finished potions tint the room: `colors` of the corked bottles, `k` 0..1 how much of the level is done
    setRoomTint(colors, k) {
      const c0 = colors[0], c1 = colors[colors.length - 1];
      lanternL.setTint(c0 ?? 0xffbe6b, c0 === undefined ? 0 : 0.35 + 0.65 * k);
      lanternR.setTint(c1 ?? 0xffbe6b, c1 === undefined ? 0 : 0.35 + 0.65 * k);
      garden.enchant(colors, k);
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
    releaseMagic: garden.release,
    update(dt, t, head, bottles) {
      garden.update(dt, head, bottles);
      pendants.update(t);
      lanternL.update(t, 0, dt);
      lanternR.update(t, 2.1, dt);
    },
    dispose() {
      pendants.dispose();
      garden.dispose();
      clearGroup(planksGroup);
      clearGroup(coastersGroup);
      coasterBaseGeo.dispose();
      coasterRingGeo.dispose();
      rodMat.dispose();
      disposeTree(group);
    },
  };
}

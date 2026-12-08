// Sand Carve: the gem crown (Kas 2026-12-07; mounted in the frame's top beam 2026-12-08).
// Something to collect towards: a golden crown with five points, one per level of the current
// set of five. When every gem of a level is locked in, a jewel in that level's gem colour flies
// from the sockets up to the next point of the crown. When the fifth jewel lands the crown is
// full: it lights up, shimmers and sets off the marble rain (game.js). The next set starts empty.
// Four draw calls: gold body with its dark settings (merged), jewels (instanced), jewel halos
// (instanced), the warm glow behind it; plus the one flying jewel while it flies.
import {
  Group, Mesh, Shape, ExtrudeGeometry, CircleGeometry, OctahedronGeometry, PlaneGeometry, InstancedMesh,
  MeshStandardMaterial, MeshBasicMaterial, AdditiveBlending, Vector3, Color, Object3D, Float32BufferAttribute,
} from '@iwsdk/core';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { textures } from '../kit.js';
import { crownPosition, CROWN_W, CROWN_H } from './layout.js';

export const CROWN_POINTS = 5;
const FLY_T = 0.85;

function crownShape(w, h) {
  // a band with five points, the middle one tallest
  const s = new Shape();
  const band = h * 0.38, n = CROWN_POINTS;
  s.moveTo(-w / 2, 0);
  s.lineTo(w / 2, 0);
  s.lineTo(w / 2, band);
  for (let i = n - 1; i >= 0; i--) {
    const x = -w / 2 + (w * (i + 0.5)) / n;
    const tall = i === 2 ? 1 : (i === 1 || i === 3 ? 0.86 : 0.74);
    s.lineTo(-w / 2 + (w * (i + 1)) / n, band);
    s.lineTo(x, band + (h - band) * tall);
    s.lineTo(-w / 2 + (w * i) / n, band);
  }
  s.lineTo(-w / 2, band);
  s.lineTo(-w / 2, 0);
  return s;
}

const paint = (geo, hex) => {
  const c = new Color(hex), n = geo.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new Float32BufferAttribute(a, 3));
  return geo;
};

export function createCrown({ parent, layout, PW, PH }) {
  const pos = crownPosition(layout, PW, PH);
  const root = new Group();
  root.position.set(pos.x, pos.y - (CROWN_H * pos.scale) / 2, pos.z ?? 0.03);
  root.scale.setScalar(pos.scale);
  parent.add(root);

  // the gold body and its five dark settings, one mesh
  const band = CROWN_H * 0.38;
  const local = [];
  const parts = [];
  const body = new ExtrudeGeometry(crownShape(CROWN_W, CROWN_H), { depth: 0.008, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.002, bevelSegments: 2 });
  body.deleteAttribute('uv');
  parts.push(paint(body, 0xf2c14e));
  for (let i = 0; i < CROWN_POINTS; i++) {
    const tall = i === 2 ? 1 : (i === 1 || i === 3 ? 0.86 : 0.74);
    const x = -CROWN_W / 2 + (CROWN_W * (i + 0.5)) / CROWN_POINTS;
    const y = band + (CROWN_H - band) * tall * 0.5;
    const sock = new CircleGeometry(0.011, 12).translate(x, y, 0.0115).toNonIndexed();
    sock.deleteAttribute('uv');
    parts.push(paint(sock, 0x1b1420));
    local.push(new Vector3(x, y, 0.016));
  }
  const geo = mergeGeometries(parts);
  for (const p of parts) p.dispose();
  const goldMat = new MeshStandardMaterial({ vertexColors: true, emissive: 0xffb02e, emissiveIntensity: 0.25, metalness: 0.85, roughness: 0.28 });
  const bodyMesh = new Mesh(geo, goldMat);
  root.add(bodyMesh);

  const glowMat = new MeshBasicMaterial({ map: textures().glow, color: 0xffd36b, transparent: true, opacity: 0.15, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
  const glowGeo = new PlaneGeometry(CROWN_W * 1.7, CROWN_H * 2.6);
  const glow = new Mesh(glowGeo, glowMat);
  glow.position.set(0, CROWN_H * 0.5, -0.004);
  root.add(glow);

  // jewels and their halos: instanced, one colour each
  const jewelGeo = new OctahedronGeometry(0.011, 0);
  const jewelMat = new MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const jewels = new InstancedMesh(jewelGeo, jewelMat, CROWN_POINTS);
  jewels.frustumCulled = false;
  root.add(jewels);
  const haloGeo = new PlaneGeometry(0.05, 0.05);
  const haloMat = new MeshBasicMaterial({ map: textures().glow, transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
  const halos = new InstancedMesh(haloGeo, haloMat, CROWN_POINTS);
  halos.frustumCulled = false;
  halos.renderOrder = 8;
  root.add(halos);
  const points = local.map(l => ({ local: l, filled: false, color: new Color(0xffe066), pop: 0 }));
  const dummy = new Object3D();
  const tc = new Color();

  // the one jewel in flight (re-used)
  const flyMat = new MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const flyer = new Mesh(jewelGeo, flyMat);
  flyer.visible = false;
  parent.add(flyer);
  const fly = { on: false, i: 0, t: 0, from: new Vector3(), to: new Vector3(), color: 0xffffff };

  let filled = 0, fullT = -1, flash = 0;
  const tmp = new Vector3();

  function pointWorld(i, out) {
    out.copy(points[i].local);
    root.updateMatrix();
    return out.applyMatrix4(root.matrix);
  }

  // Show `count` jewels already in place (after a jump between levels), in these colours.
  function setFilled(count, colors = []) {
    fly.on = false; flyer.visible = false;
    filled = Math.max(0, Math.min(CROWN_POINTS, count));
    points.forEach((p, i) => {
      p.filled = i < filled;
      p.color.setHex(colors[i] ?? 0xffe066);
    });
    fullT = -1;
  }

  // A level's gems are all in: send a jewel of `color` from `from` (parent frame) to the next point.
  // Returns how long until it lands, and whether that fills the crown.
  function addJewel(from, color) {
    if (filled >= CROWN_POINTS) return { t: 0, full: true };
    const i = filled++;
    fly.on = true; fly.i = i; fly.t = 0; fly.color = color;
    fly.from.copy(from);
    pointWorld(i, fly.to);
    flyMat.color.setHex(color);
    flyer.scale.setScalar(pos.scale * 1.6);
    flyer.position.copy(from);
    flyer.visible = true;
    return { t: FLY_T, full: filled >= CROWN_POINTS };
  }

  let onLand = null;
  function update(dt, time) {
    if (fly.on) {
      fly.t += dt;
      const a = Math.min(1, fly.t / FLY_T), e = a * a * (3 - 2 * a);
      flyer.position.lerpVectors(fly.from, fly.to, e);
      flyer.position.z += Math.sin(a * Math.PI) * 0.12;   // arcs out towards the player
      flyer.rotation.y = time * 8;
      if (a >= 1) {
        fly.on = false; flyer.visible = false;
        const p = points[fly.i];
        p.filled = true; p.color.setHex(fly.color); p.pop = 1;
        flash = 1;
        let full = true;
        for (const q of points) if (!q.filled) full = false;
        if (full) fullT = 0;
        onLand?.(fly.i, full, pointWorld(fly.i, tmp));
      }
    }
    flash = Math.max(0, flash - dt * 1.5);
    let shimmer = 0;
    if (fullT >= 0) { fullT += dt; shimmer = Math.max(0, 1 - fullT / 3); }
    goldMat.emissiveIntensity = 0.25 + flash * 0.6 + shimmer * (0.6 + 0.4 * Math.sin(time * 12));
    glowMat.opacity = 0.15 + filled * 0.05 + flash * 0.35 + shimmer * 0.5;
    root.rotation.z = shimmer > 0 ? Math.sin(fullT * 9) * 0.06 * shimmer : 0;
    for (let i = 0; i < CROWN_POINTS; i++) {
      const p = points[i];
      p.pop = Math.max(0, p.pop - dt * 2.5);
      dummy.position.copy(p.local);
      dummy.rotation.set(0, time * 1.5, 0);
      const s = p.filled ? 1 + p.pop * 0.8 : 0;
      dummy.scale.set(s, s * 1.3, s * 0.7);
      dummy.updateMatrix();
      jewels.setMatrixAt(i, dummy.matrix);
      jewels.setColorAt(i, p.color);
      dummy.position.z -= 0.003;
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(p.filled ? 1 : 0);
      dummy.updateMatrix();
      halos.setMatrixAt(i, dummy.matrix);
      const k = p.filled ? 0.55 + 0.25 * Math.sin(time * 2.5 + p.local.x * 40) + p.pop * 0.5 + shimmer * 0.4 : 0;
      halos.setColorAt(i, tc.copy(p.color).multiplyScalar(Math.min(1, k)));
    }
    jewels.instanceMatrix.needsUpdate = true;
    if (jewels.instanceColor) jewels.instanceColor.needsUpdate = true;
    halos.instanceMatrix.needsUpdate = true;
    if (halos.instanceColor) halos.instanceColor.needsUpdate = true;
  }

  return {
    root, addJewel, setFilled, update,
    set onLand(fn) { onLand = fn; },
    get filled() { return filled; },
    get flying() { return fly.on; },
    dispose() {
      root.removeFromParent();
      flyer.removeFromParent();
      geo.dispose(); goldMat.dispose(); glowGeo.dispose(); glowMat.dispose();
      jewelGeo.dispose(); jewelMat.dispose(); jewels.dispose(); haloGeo.dispose(); haloMat.dispose(); halos.dispose();
      flyMat.dispose();
    },
  };
}

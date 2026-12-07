// Sand Carve: the gem crown (Kas 2026-12-07). Something to collect towards: a golden crown on the
// wall with five points, one per level of the current set of five. When every gem of a level is
// locked in, a jewel in that level's gem colour flies from the locks up to the next point of the
// crown. When the fifth jewel lands the crown is full: it lights up, spins a shimmer and sets off
// the marble rain (game.js). The next set starts with an empty crown.
import {
  Group, Mesh, Shape, ExtrudeGeometry, CircleGeometry, OctahedronGeometry, PlaneGeometry,
  MeshStandardMaterial, MeshBasicMaterial, AdditiveBlending, Vector3, Color,
} from '@iwsdk/core';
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

export function createCrown({ parent, layout, PW, PH }) {
  const pos = crownPosition(layout, PW, PH);
  const root = new Group();
  root.position.set(pos.x, pos.y - (CROWN_H * pos.scale) / 2, 0.03);
  root.scale.setScalar(pos.scale);
  parent.add(root);

  const goldMat = new MeshStandardMaterial({ color: 0xf2c14e, emissive: 0xffb02e, emissiveIntensity: 0.25, metalness: 0.85, roughness: 0.28 });
  const geo = new ExtrudeGeometry(crownShape(CROWN_W, CROWN_H), { depth: 0.008, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.002, bevelSegments: 2 });
  const body = new Mesh(geo, goldMat);
  root.add(body);
  const glowMat = new MeshBasicMaterial({ map: textures().glow, color: 0xffd36b, transparent: true, opacity: 0.15, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
  const glowGeo = new PlaneGeometry(CROWN_W * 1.7, CROWN_H * 2.6);
  const glow = new Mesh(glowGeo, glowMat);
  glow.position.set(0, CROWN_H * 0.5, -0.004);
  root.add(glow);

  // a socket and a (hidden) jewel at each point
  const socketGeo = new CircleGeometry(0.011, 12);
  const socketMat = new MeshStandardMaterial({ color: 0x1b1420, roughness: 0.5 });
  const jewelGeo = new OctahedronGeometry(0.011, 0);
  const haloGeo = new PlaneGeometry(0.05, 0.05);
  const band = CROWN_H * 0.38;
  const points = [];
  for (let i = 0; i < CROWN_POINTS; i++) {
    const tall = i === 2 ? 1 : (i === 1 || i === 3 ? 0.86 : 0.74);
    const x = -CROWN_W / 2 + (CROWN_W * (i + 0.5)) / CROWN_POINTS;
    const y = band + (CROWN_H - band) * tall * 0.5;
    const socket = new Mesh(socketGeo, socketMat);
    socket.position.set(x, y, 0.0115);
    const jmat = new MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 1, roughness: 0.15, metalness: 0.2, flatShading: true });
    const jewel = new Mesh(jewelGeo, jmat);
    jewel.position.set(x, y, 0.016);
    jewel.scale.set(1, 1.3, 0.7);
    jewel.visible = false;
    const hmat = new MeshBasicMaterial({ map: textures().glow, color: 0xffffff, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
    const halo = new Mesh(haloGeo, hmat);
    halo.position.set(x, y, 0.013);
    root.add(socket, jewel, halo);
    points.push({ socket, jewel, jmat, halo, hmat, filled: false, local: new Vector3(x, y, 0.016) });
  }

  // jewels flying from the locks to the crown (in the parent's frame)
  const flyers = [];
  let filled = 0, fullT = -1, flash = 0;
  const tmp = new Vector3();

  function pointWorld(i, out) {
    out.copy(points[i].local);
    root.updateMatrix();
    return out.applyMatrix4(root.matrix);
  }

  // Show `count` jewels already in place (after a jump between levels), in these colours.
  function setFilled(count, colors = []) {
    for (const f of flyers) { parent.remove(f.mesh); f.mesh.material.dispose(); }
    flyers.length = 0;
    filled = Math.max(0, Math.min(CROWN_POINTS, count));
    points.forEach((p, i) => {
      p.filled = i < filled;
      p.jewel.visible = p.filled;
      const c = colors[i] ?? 0xffe066;
      p.jmat.color.setHex(c); p.jmat.emissive.setHex(c); p.hmat.color.setHex(c);
    });
    fullT = -1;
  }

  // A level's gems are all in: send a jewel of `color` from `from` (parent frame) to the next point.
  // Returns how long until it lands, and whether that fills the crown.
  function addJewel(from, color) {
    if (filled >= CROWN_POINTS) return { t: 0, full: true };
    const i = filled++;
    const mat = new MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.2, roughness: 0.15, metalness: 0.2, flatShading: true });
    const mesh = new Mesh(jewelGeo, mat);
    mesh.scale.setScalar(pos.scale * 1.6);
    mesh.position.copy(from);
    parent.add(mesh);
    flyers.push({ mesh, i, color, t: 0, from: from.clone(), to: pointWorld(i, new Vector3()) });
    return { t: FLY_T, full: filled >= CROWN_POINTS };
  }

  let onLand = null;
  function update(dt, time) {
    for (let k = flyers.length - 1; k >= 0; k--) {
      const f = flyers[k];
      f.t += dt;
      const a = Math.min(1, f.t / FLY_T), e = a * a * (3 - 2 * a);
      f.mesh.position.lerpVectors(f.from, f.to, e);
      f.mesh.position.z += Math.sin(a * Math.PI) * 0.12;   // arcs out towards the player
      f.mesh.rotation.y = time * 8;
      if (a >= 1) {
        parent.remove(f.mesh); f.mesh.material.dispose();
        flyers.splice(k, 1);
        const p = points[f.i];
        p.filled = true; p.jewel.visible = true;
        p.jmat.color.setHex(f.color); p.jmat.emissive.setHex(f.color); p.hmat.color.setHex(f.color);
        p.pop = 1;
        flash = 1;
        const full = points.every(q => q.filled);
        if (full) fullT = 0;
        onLand?.(f.i, full, pointWorld(f.i, tmp).clone());
      }
    }
    flash = Math.max(0, flash - dt * 1.5);
    let shimmer = 0;
    if (fullT >= 0) { fullT += dt; shimmer = Math.max(0, 1 - fullT / 3); }
    goldMat.emissiveIntensity = 0.25 + flash * 0.6 + shimmer * (0.6 + 0.4 * Math.sin(time * 12));
    glowMat.opacity = 0.15 + filled * 0.05 + flash * 0.35 + shimmer * 0.5;
    root.rotation.z = shimmer > 0 ? Math.sin(fullT * 9) * 0.06 * shimmer : 0;
    for (const p of points) {
      p.pop = Math.max(0, (p.pop ?? 0) - dt * 2.5);
      p.jewel.rotation.y = time * 1.5;
      p.jewel.scale.set(1, 1.3, 0.7).multiplyScalar(1 + p.pop * 0.8);
      p.hmat.opacity = p.filled ? 0.55 + 0.25 * Math.sin(time * 2.5 + p.local.x * 40) + p.pop * 0.5 + shimmer * 0.4 : 0;
    }
  }

  return {
    root, addJewel, setFilled, update,
    set onLand(fn) { onLand = fn; },
    get filled() { return filled; },
    get flying() { return flyers.length > 0; },
    dispose() {
      setFilled(0);
      parent.remove(root);
      geo.dispose(); goldMat.dispose(); glowGeo.dispose(); glowMat.dispose();
      socketGeo.dispose(); socketMat.dispose(); jewelGeo.dispose(); haloGeo.dispose();
      for (const p of points) { p.jmat.dispose(); p.hmat.dispose(); }
    },
  };
}

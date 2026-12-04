// The honeycomb shelf: what the locked wall looks like when no game is on.
// A chunky, off-white hex shelf with a recessed cubby in every cell. Empty
// cubbies sit behind frosted glass; game cubbies have clear glass, a toy
// (the game's icon) inside and a pastel rim glow. Only game cubbies are SDK
// press targets; empty ones just wobble and boop when touched (PlaySystem
// reads fingertips for that), so nothing that does nothing looks pressable.
// Plain three.js meshes (via @iwsdk/core). One InstancedMesh per part keeps
// a wall of 40-80 cubbies to a handful of draw calls on Quest.
import {
  Group, Mesh, InstancedMesh, Object3D, Shape, Path, ExtrudeGeometry, ShapeGeometry, CylinderGeometry,
  RingGeometry, PlaneGeometry, MeshStandardMaterial, MeshBasicMaterial, Color, AdditiveBlending,
} from '@iwsdk/core';
import { canvasTex } from '../games/kit.js';

export const DEPTH = .045;     // how far the shelf stands out from the wall
const WALL_T = .016;           // thickness of the walls between cubbies
const SHUTTER_Z = DEPTH - .008; // glass sits just inside the rim
const PASTELS = [0xf4d8d2, 0xf7e6cc, 0xe5eed3, 0xd3e9e4, 0xd8e2f2, 0xe6ddf0];
const OFF_WHITE = 0xf3ede3;

// Pointy-top hexagon path (matches hex-layout and the old pattern).
function hexPath(target, r) {
  for (let k = 0; k < 6; k++) {
    const a = Math.PI / 2 + k * Math.PI / 3, x = Math.cos(a) * r, y = Math.sin(a) * r;
    k ? target.lineTo(x, y) : target.moveTo(x, y);
  }
  target.closePath();
  return target;
}

// Cubby walls: a hex ring, rounded at the front edge.
function ringGeometry(outer, inner) {
  const shape = hexPath(new Shape(), outer);
  shape.holes.push(hexPath(new Path(), inner));
  const bevel = .005;
  return new ExtrudeGeometry(shape, { depth: DEPTH - bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * .6, bevelSegments: 3, curveSegments: 1 });
}

// Soft sheen for glass: brighter at the top edge, a faint diagonal glint.
let glassTex = null;
function glass() {
  glassTex ??= canvasTex(128, 128, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(.35, 'rgba(255,255,255,.12)'); gr.addColorStop(1, 'rgba(255,255,255,.05)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,.35)';
    g.beginPath(); g.moveTo(w * .18, h); g.lineTo(w * .36, h); g.lineTo(w * .7, 0); g.lineTo(w * .52, 0); g.fill();
  });
  return glassTex;
}

export function buildShelf(cells, picks, radius) {
  const group = new Group();
  const inner = radius - WALL_T;
  const empty = cells.filter(c => !picks.includes(c));
  const dummy = new Object3D();
  const mk = (geo, mat, list) => { const m = new InstancedMesh(geo, mat, Math.max(1, list.length)); m.count = list.length; m.frustumCulled = false; group.add(m); return m; };

  const rings = mk(ringGeometry(radius + .0005, inner), new MeshStandardMaterial({ color: OFF_WHITE, roughness: .92 }), cells);
  const backs = mk(new ShapeGeometry(hexPath(new Shape(), radius - WALL_T * .5)), new MeshStandardMaterial({ color: 0xffffff, roughness: 1 }), cells);
  const shutterGeo = new ShapeGeometry(hexPath(new Shape(), inner - .002));
  const shutters = mk(shutterGeo, new MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: true, opacity: .68, depthWrite: false }), empty);
  // Chunky little handle at the bottom of each frosted shutter.
  const handles = mk(new CylinderGeometry(.007, .007, inner * .5, 10).rotateZ(Math.PI / 2), new MeshStandardMaterial({ color: OFF_WHITE, roughness: .8 }), empty);

  const tint = new Color();
  const parts = cells.map((cell, i) => {
    const game = picks.includes(cell);
    tint.setHex(PASTELS[(cell.row * 7 + cell.col * 3) % PASTELS.length]);
    backs.setColorAt(i, tint);
    return { cell, i, game, s: game ? -1 : empty.indexOf(cell), k: 1, wobble: 0, wobbleT: 0, touched: false };
  });

  // Per-cell transform: k = ripple scale (0 gone, 1 there), wobble = boop.
  function place(p) {
    const k = Math.max(.001, p.k), c = p.cell;
    dummy.position.set(c.x, c.y, 0); dummy.rotation.set(0, 0, 0); dummy.scale.set(k, k, k); dummy.updateMatrix();
    rings.setMatrixAt(p.i, dummy.matrix);
    dummy.position.z = .001; dummy.updateMatrix(); backs.setMatrixAt(p.i, dummy.matrix);
    if (p.s < 0) return;
    const w = p.wobble * Math.sin(p.wobbleT * 22), push = .008 * p.wobble;
    dummy.position.set(c.x, c.y, (SHUTTER_Z - push) * k); dummy.rotation.z = w * .12;
    dummy.scale.set(k * (1 + w * .04), k * (1 + w * .04), k); dummy.updateMatrix();
    shutters.setMatrixAt(p.s, dummy.matrix);
    dummy.position.set(c.x, c.y - inner * .62 * k, (SHUTTER_Z + .006 - push) * k); dummy.rotation.z = w * .12; dummy.scale.set(k, k, k); dummy.updateMatrix();
    handles.setMatrixAt(p.s, dummy.matrix);
  }
  function commit() {
    for (const m of [rings, backs, shutters, handles]) m.instanceMatrix.needsUpdate = true;
  }
  parts.forEach(place); commit();
  if (backs.instanceColor) backs.instanceColor.needsUpdate = true;

  return {
    group, parts, inner,
    update(dt) {
      for (const p of parts) {
        if (p.wobble > 0) { p.wobbleT += dt; p.wobble = Math.max(0, p.wobble - dt * 1.6); }
        place(p);
      }
      commit();
    },
  };
}

// A game cubby: an invisible press volume at the front of the shelf (the SDK
// target, which never moves) holding the toy, clear glass and rim glow.
export function buildGameCubby(cell, game, radius) {
  const inner = radius - WALL_T;
  const volume = new Mesh(new CylinderGeometry(inner, inner, .05, 6).rotateX(Math.PI / 2), new MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
  volume.position.set(cell.x, cell.y, DEPTH - .01);
  const back = DEPTH - .01; // volume centre; children are placed relative to the back of the cubby
  // Cubby back in a pale tint of the game colour, so the toy pops.
  const tint = new Color(game.color).lerp(new Color(0xffffff), .72);
  const floor = new Mesh(new ShapeGeometry(hexPath(new Shape(), inner + WALL_T * .5)), new MeshStandardMaterial({ color: tint, roughness: 1 }));
  floor.position.z = .002 - back;
  // The toy: a chunky rounded token with the game's picture, standing proud of the back.
  const toy = new Group();
  const token = new Mesh(new CylinderGeometry(inner * .68, inner * .72, .014, 40).rotateX(Math.PI / 2), new MeshStandardMaterial({ color: 0xfffbf5, roughness: .75 }));
  const face = new Mesh(new PlaneGeometry(inner * 1.3, inner * 1.3), new MeshBasicMaterial({ map: canvasTex(256, 256, (g, w, h) => game.icon(g, w, h)), transparent: true, toneMapped: false }));
  face.position.z = .0075;
  toy.add(token, face); toy.position.z = .018 - back;
  // Recessed rim glow just inside the cubby opening: the only "UI".
  const glow = new Mesh(new RingGeometry(inner * .86, inner, 6, 1).rotateZ(Math.PI / 2), new MeshBasicMaterial({ color: game.color, transparent: true, opacity: .5, blending: AdditiveBlending, depthWrite: false, toneMapped: false }));
  glow.position.z = SHUTTER_Z - .004 - back;
  // Clear glass that slides up into the shelf when the game opens.
  const shutter = new Mesh(new ShapeGeometry(hexPath(new Shape(), inner - .002)), new MeshBasicMaterial({ map: glass(), transparent: true, depthWrite: false, toneMapped: false }));
  shutter.position.z = SHUTTER_Z - back;
  // The portal: a dark glow that fills the cubby as the game opens.
  const portal = new Mesh(new ShapeGeometry(hexPath(new Shape(), inner)), new MeshBasicMaterial({ color: 0x1a1240, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
  portal.position.z = .03 - back;
  volume.add(floor, toy, glow, portal, shutter);
  return { volume, floor, toy, glow, shutter, portal, inner, shutterZ: shutter.position.z };
}

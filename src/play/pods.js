// Hex pods for the floating cluster (Kas's reference picture, 2026-12-04).
// - Window pod: a deep shadow-box with a chunky, rounded, matte pastel rim,
//   a darker interior (baked into vertex colours, no shadow maps) and a soft
//   glow line inside the opening. The game's live mini preview sits inside.
// - Outline: an empty slot, just a thin glowing hex ring.
// - Home tab: a small solid cream hex with a house, docked beside the wall
//   during games.
// - Wall outline: a thin glowing line round the space the adult set.
// Pods come forward from the wall plane (z = 0) towards the player, so they
// look right floating in the air with nothing behind them.
// Plain three.js through @iwsdk/core; the play system adds the SDK
// PokeInteractable/RayInteractable to each pod's press volume.
import {
  Group, Mesh, Shape, Path, ExtrudeGeometry, ShapeGeometry, CylinderGeometry, BufferAttribute,
  MeshStandardMaterial, MeshBasicMaterial, Color, AdditiveBlending,
} from '@iwsdk/core';
import { canvasTex, roundHex, hexPlate } from '../games/kit.js';

const CREAM = 0xf6efe4;

// Soft pastel version of a game's colour for its rim.
export const pastel = (hex, k = .5) => new Color(hex).lerp(new Color(CREAM), k);

// Extruded hex ring from z = 0 to z = depth with a rounded front edge.
function ringBody(outer, inner, depth, bevel) {
  const shape = roundHex(new Shape(), outer - bevel);
  shape.holes.push(roundHex(new Path(), inner + bevel));
  const geo = new ExtrudeGeometry(shape, { depth: depth - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4, curveSegments: 4 });
  geo.translate(0, 0, bevel);
  return geo;
}

// Darken the inside walls towards the back, like ambient occlusion.
function shadeInside(geo, depth, inner) {
  const pos = geo.attributes.position, nor = geo.attributes.normal, col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const inward = nor.getX(i) * x + nor.getY(i) * y < 0 && Math.hypot(x, y) < inner * 1.25;
    const k = inward ? .42 + .58 * Math.pow(Math.max(0, Math.min(1, z / depth)), .8) : 1;
    col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = k;
  }
  geo.setAttribute('color', new BufferAttribute(col, 3));
  return geo;
}

// Inside picture on the back wall, with a dark vignette for depth.
function backPlate(r, draw) {
  const tex = canvasTex(256, 256, (g, w, h) => {
    draw(g, w, h);
    const v = g.createRadialGradient(w / 2, h / 2, w * .18, w / 2, h / 2, w * .56);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(10,8,30,.55)');
    g.fillStyle = v; g.fillRect(0, 0, w, h);
  });
  return hexPlate(r, new MeshBasicMaterial({ map: tex, toneMapped: false }));
}

// A thin hex ring lying flat (for glow lines and outlines).
function flatRing(outer, inner, material) {
  const shape = roundHex(new Shape(), outer);
  shape.holes.push(roundHex(new Path(), inner));
  return new Mesh(new ShapeGeometry(shape, 4), material);
}

const glowMat = (color, opacity) => new MeshBasicMaterial({ color, transparent: true, opacity, blending: AdditiveBlending, depthWrite: false, toneMapped: false });

// A game's window pod. slot: {x, y, r, depth}. Returns parts for the play system.
export function windowPod(slot, game) {
  const { r, depth } = slot;
  const rim = r * .2, bevel = Math.min(rim * .45, .012), inner = r - rim;
  const body = new Mesh(shadeInside(ringBody(r, inner, depth, bevel), depth, inner),
    new MeshStandardMaterial({ color: pastel(game.color), roughness: .85, metalness: 0, vertexColors: true }));
  const back = backPlate(inner + bevel, game.preview?.back ?? ((g, w, h) => { g.fillStyle = '#' + pastel(game.color, .4).getHexString(); g.fillRect(0, 0, w, h); }));
  back.position.z = .003;
  // The live preview: a tiny diorama the game builds inside the box.
  const inside = new Group(); inside.position.z = .006;
  const live = game.preview?.build?.(inside, { r: inner * .92, depth: depth - .02 }) ?? null;
  if (!live) {
    const icon = hexPlate(inner * .7, new MeshBasicMaterial({ map: canvasTex(256, 256, (g, w, h) => game.icon(g, w, h)), transparent: true, toneMapped: false }));
    icon.position.z = .01; inside.add(icon);
  }
  // Soft light line just inside the opening, in the game's colour.
  const glow = flatRing(inner + bevel * .2, inner - .004, glowMat(game.color, .55));
  glow.position.z = depth - bevel * .6;
  // Press volume at the opening: the SDK target (the entity's object). It is
  // invisible and never moves; the visible pod hangs off it and can sink in.
  const volume = new Mesh(new CylinderGeometry(inner, inner, .06, 6).rotateX(Math.PI / 2), new MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
  const vz = depth - .02;
  volume.position.set(slot.x, slot.y, vz);
  const art = new Group(); art.add(back, inside, body, glow); art.position.z = -vz;
  volume.add(art);
  return { volume, art, body, glow, live, inner, depth, slot, game, artZ: -vz };
}

// An empty slot: a thin glowing outline with a faint halo.
export function outlinePod(slot) {
  const root = new Group(); root.position.set(slot.x, slot.y, .03);
  const w = Math.max(.008, slot.r * .09);
  const shape = roundHex(new Shape(), slot.r);
  shape.holes.push(roundHex(new Path(), slot.r - w));
  const ring = new Mesh(new ExtrudeGeometry(shape, { depth: .006, bevelEnabled: true, bevelThickness: .003, bevelSize: .002, bevelSegments: 2, curveSegments: 4 }),
    new MeshBasicMaterial({ color: new Color(slot.color).lerp(new Color(0xffffff), .25), toneMapped: false }));
  const halo = flatRing(slot.r + w * 1.6, slot.r - w * 2.2, glowMat(slot.color, .22));
  halo.position.z = -.002;
  root.add(halo, ring);
  return { root, ring, halo, slot };
}

// Home tab: small solid cream hex with a house on its face and a ring that
// fills while it is held. Materials are transparent so it can dim when tucked.
export function homePod(r) {
  const art = new Group();
  const bevel = Math.min(r * .12, .01), depth = .05;
  const body = new Mesh(new ExtrudeGeometry(roundHex(new Shape(), r - bevel), { depth: depth - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4, curveSegments: 4 }).translate(0, 0, bevel),
    new MeshStandardMaterial({ color: CREAM, roughness: .8, transparent: true }));
  const face = hexPlate(r * .62, new MeshBasicMaterial({ transparent: true, toneMapped: false, map: canvasTex(128, 128, (g, w, h) => {
    g.lineJoin = 'round'; g.lineCap = 'round'; g.lineWidth = 9; g.strokeStyle = '#8d8378';
    g.beginPath(); g.moveTo(22, 62); g.lineTo(64, 24); g.lineTo(106, 62); g.moveTo(36, 52); g.lineTo(36, 104); g.lineTo(92, 104); g.lineTo(92, 52); g.stroke();
    g.beginPath(); g.moveTo(56, 104); g.lineTo(56, 78); g.lineTo(72, 78); g.lineTo(72, 104); g.stroke();
  }) }));
  face.position.z = depth + .001;
  const glow = flatRing(r * 1.08, r * .98, glowMat(0xffb74d, .35));
  glow.position.z = .004;
  const volume = new Mesh(new CylinderGeometry(r, r, .06, 6).rotateX(Math.PI / 2), new MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
  art.add(glow, body, face); art.position.z = -(depth - .01);
  volume.add(art);
  return { volume, art, body, face, glow, depth, r, artZ: art.position.z };
}

// The fill ring on the home pod's face (0..1 of a full turn).
export function holdRing(r, fill) {
  const a = Math.max(.001, Math.PI * 2 * fill);
  const shape = new Shape(); shape.absarc(0, 0, r * .9, Math.PI / 2, Math.PI / 2 - a, true);
  shape.absarc(0, 0, r * .76, Math.PI / 2 - a, Math.PI / 2, false);
  return new ShapeGeometry(shape, 24);
}

// Thin glowing rounded-rectangle line round the wall the adult set, so the
// play space is visible while floating in the air.
export function wallOutline(width, height) {
  const cr = Math.min(.05, Math.min(width, height) * .08), w = .006;
  const rr = (t, W, Hh, c) => {
    t.moveTo(-W / 2 + c, -Hh / 2); t.lineTo(W / 2 - c, -Hh / 2); t.quadraticCurveTo(W / 2, -Hh / 2, W / 2, -Hh / 2 + c);
    t.lineTo(W / 2, Hh / 2 - c); t.quadraticCurveTo(W / 2, Hh / 2, W / 2 - c, Hh / 2); t.lineTo(-W / 2 + c, Hh / 2);
    t.quadraticCurveTo(-W / 2, Hh / 2, -W / 2, Hh / 2 - c); t.lineTo(-W / 2, -Hh / 2 + c); t.quadraticCurveTo(-W / 2, -Hh / 2, -W / 2 + c, -Hh / 2);
    return t;
  };
  const ring = (W, Hh, inset, c) => { const sh = rr(new Shape(), W, Hh, c); sh.holes.push(rr(new Path(), W - 2 * inset, Hh - 2 * inset, Math.max(.001, c - inset))); return new ShapeGeometry(sh, 6); };
  const line = new Mesh(ring(width, height, w, cr), new MeshBasicMaterial({ color: 0xe9f4ff, transparent: true, opacity: .55, depthWrite: false, toneMapped: false }));
  const halo = new Mesh(ring(width + .03, height + .03, .03, cr + .015), glowMat(0x9fd0ff, .12));
  halo.position.z = -.001;
  const g = new Group(); g.add(halo, line); g.position.z = .004;
  return { group: g, line, halo };
}

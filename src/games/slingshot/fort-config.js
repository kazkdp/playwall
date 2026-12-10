// Pure data for the Hybrid Fort Kit (no three.js / browser imports, so node:test checks it directly).
//
// The kit (assets/fort-kit/): 8 static GLBs, each authored at a real size with its origin at the
// bottom centre (min y = 0), except the lantern whose origin is its top hanging ring (max y = 0).
// The fortress stands 1.65 m behind the glass, seen through a ~1.1 m window, so the kit is used at
// about half its authored size (uniform scale `s` per piece, never stretched).
//
// size = the model's authored bounding box (x, y, z) in metres, measured from the GLBs.
// col  = the simple physics box as fractions of the scaled size [w, h, d] (Havok primitive, never a mesh
//        collider); the box sits on the model's bottom (props) and is centred on x / z.

export const KIT_FILES = Object.freeze([
  'roof_terracotta', 'battlement_stone', 'spire_slate', 'lantern_brass',
  'soot_imp', 'firework_box', 'ice_pillar', 'ice_cube',
]);

export const KIT = Object.freeze({
  // weathered terracotta gable cap: ridge along x, the slopes face the player
  roof: Object.freeze({ file: 'roof_terracotta', size: [0.72, 0.383, 0.674], s: 0.5, col: [1, 0.55, 0.9], material: 'roof' }),
  // chiselled stone parapet cap for stone towers (hollow square crown)
  battlement: Object.freeze({ file: 'battlement_stone', size: [0.64, 0.353, 0.644], s: 0.5, col: [1, 1, 1], material: 'battlement' }),
  // slate-blue shingled turret spire with a brass finial; only the eaves + lower cone collide
  spire: Object.freeze({ file: 'spire_slate', size: [0.56, 0.76, 0.558], s: 0.45, col: [0.8, 0.5, 0.8], material: 'spire' }),
  // brass lantern, origin at the TOP ring; visual only (no collider): it hangs on a damped spring
  lantern: Object.freeze({ file: 'lantern_brass', size: [0.196, 0.34, 0.174], s: 0.45, col: null, material: 'lantern' }),
  // the targets: glossy charcoal spirits, +Z forward, blank visor for procedural eyes
  imp: Object.freeze({ file: 'soot_imp', size: [0.316, 0.30, 0.212], s: 0.5, col: [0.82, 1, 0.95], material: 'imp' }),
  // crimson crate with 4 rockets; the crate (0.29 m of 0.442) collides
  firework: Object.freeze({ file: 'firework_box', size: [0.32, 0.442, 0.324], s: 0.5, col: [1, 0.66, 1], material: 'firework' }),
  // sculpted glacial ice (melted waist, snow caps); a pillar can also lie on its side as a lintel
  icePillar: Object.freeze({ file: 'ice_pillar', size: [0.27, 0.56, 0.284], s: 0.5, col: [0.96, 1, 0.96], material: 'ice' }),
  iceCube: Object.freeze({ file: 'ice_cube', size: [0.28, 0.28, 0.28], s: 0.5, col: [0.96, 1, 0.96], material: 'ice' }),
});

/** The imp's blank visor recess on the model's face (model metres, measured from a front render). */
export const IMP_VISOR = Object.freeze({ x0: -0.079, x1: 0.078, y0: 0.169, y1: 0.250 });

/** Physics box [w, h, d] for a kit piece at scale s (unrotated, model axes). */
export function kitCollider(kind, s = null) {
  const k = KIT[kind];
  if (!k || !k.col) return null;
  const sc = Number.isFinite(s) && s > 0 ? s : k.s;
  return [k.size[0] * k.col[0] * sc, k.size[1] * k.col[1] * sc, k.size[2] * k.col[2] * sc];
}

/** Lantern hang length at scale s (ring to bottom). */
export function lanternLength(s = KIT.lantern.s) {
  return KIT.lantern.size[1] * s;
}

/** Jelly cube: one procedural rounded cube (no GLB). */
export const JELLY = Object.freeze({
  size: 0.11,          // edge length (m)
  squash: 0.08,        // anticipation (s)
  swell: 0.35,         // inflate (s)
  peak: 0.16,          // comedic wobble at full size (s)
  maxScale: 3.2,       // visual only: the collider is never scaled
  pushSpeed: 2.6,      // total outward speed handed to neighbours over the swell (m/s)
  lift: 0.35,          // upward share of the push
});

/** Firework box: rockets fly out through the window and burst in the room, never in the player's face. */
export const FIREWORK = Object.freeze({
  rockets: [3, 5],
  headBubble: 0.58,     // the player's personal space (m), as in Beach Catch
  burstRadius: 0.34,    // a burst's sparks spread about this far
  blastRadius: 0.42,
  blastImpulse: 4.6,
});

/** Lantern light: up to 3 lanterns light nearby wood and stone through one uniform (no PointLights). */
export const LANTERN_LIGHT = Object.freeze({ slots: 3, color: 0xffa040, range: 0.5, strength: 1.35 });

/**
 * Safe burst points for firework rockets, in wall-local metres (the room is z > 0).
 * Bursts stay in front of the wall, around and above the player, and outside the head bubble
 * (plus the burst's own radius) so the sparks never go off in the player's face.
 * rnd: () => [0, 1). Returns n points.
 */
export function fireworkBurstPoints(eye, n, rnd = Math.random, PW = 1.1) {
  const out = [];
  const minD = FIREWORK.headBubble + FIREWORK.burstRadius;
  const ez = Number.isFinite(eye?.z) ? eye.z : 1.0;
  const ey = Number.isFinite(eye?.y) ? eye.y : 0.2;
  const ex = Number.isFinite(eye?.x) ? eye.x : 0;
  for (let i = 0; i < n; i++) {
    let p = null;
    for (let tries = 0; tries < 24 && !p; tries++) {
      // fan the bursts across the room: left, right and overhead of the player, a bit towards the wall
      const side = (i / Math.max(1, n - 1)) * 2 - 1;
      const x = ex + side * (0.75 + rnd() * 0.45) * Math.max(0.8, PW) + (rnd() - 0.5) * 0.2;
      const y = ey + 0.15 + rnd() * 0.6;
      const z = Math.max(0.6, Math.min(ez + 0.5, ez * (0.4 + rnd() * 0.8)));
      if (Math.hypot(x - ex, y - ey, z - ez) >= minD) p = { x, y, z };
    }
    out.push(p ?? { x: ex + (i % 2 ? 1 : -1) * minD * 1.1, y: ey + 0.5, z: Math.max(0.6, ez - 0.2) });
  }
  return out;
}

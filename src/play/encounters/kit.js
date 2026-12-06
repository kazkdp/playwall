// Shared pieces for the Easter Egg encounters (see ./index.js): how a
// creature flies (mover), a path for followers (trail), and small effect
// pools (puffs, bubbles, drops: instanced meshes; sparkles: points).
// Everything is wall-local (x across, y up, z out into the room) and made
// once; a frame allocates nothing.
import {
  Vector3, Quaternion, Matrix4, Color, InstancedMesh, Points, BufferGeometry, BufferAttribute, PointsMaterial,
  AdditiveBlending, DynamicDrawUsage,
} from '@iwsdk/core';
import { textures, easeOutBack } from '../../games/kit.js';

export { part, build, mesh, glowSprite, toyMaterial, CREAM, DARK, BRASS, GLASS } from '../escapee-art.js';

const UP = new Vector3(0, 1, 0), ZERO = new Vector3(), Z = new Vector3(0, 0, 1);
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const smooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
export const rand = (a, b) => a + Math.random() * (b - a);

// A palette everyone shares: warm creams, muted corals, soft teals,
// pastels, gold and amber (Kas: "no harsh default RGB").
export const PAL = {
  cream: 0xfff3df, ivory: 0xfbf6ea, coral: 0xf28a72, coralDeep: 0xd9604e, peach: 0xffbf9a, apricot: 0xffcf8a,
  gold: 0xf2c14e, amber: 0xffa94d, teal: 0x4fb3a9, tealDeep: 0x2f7f86, ocean: 0x4a86c5, oceanDeep: 0x2f5f9a,
  sky: 0x9fd4f2, mint: 0x9fe3c8, lavender: 0xc3b1f2, lilac: 0xa48be0, rose: 0xf2a1b8, emerald: 0x3fa98a,
  emeraldDeep: 0x23725f, silver: 0xcfd6de, ink: 0x2b2330, robin: 0xd9624a,
};

// ---------- how a creature flies ----------
// A mover goes where it is steered, turning smoothly (turn: how fast its
// heading follows, per s) and banking into turns. Life: 'in' (grows out of
// a portal), 'roam' (wanders to targets in the room box), 'out' (flies back
// into a portal and shrinks into it), 'vanish' (fades where it is), 'gone'.
// k: its presence (scale) 0..1.
export function mover({ speed = .12, turn = 1.2, bank = .7, upright = false, prefer = null, wander = [3, 6], pitch = 1 } = {}) {
  const M = {
    pos: new Vector3(), dir: new Vector3(0, 0, 1), q: new Quaternion(), target: new Vector3(), home: new Vector3(),
    roll: 0, yaw: 0, k: 0, t: 0, phase: 'idle', speed, mul: 1, retarget: 0, hold: false,
    enter(from) { M.pos.copy(from); M.dir.set(rand(-.3, .3), rand(0, .4), 1).normalize(); M.phase = 'in'; M.t = 0; M.k = 0; M.retarget = 0; },
    exit(to) { if (M.phase === 'gone') return; M.home.copy(to); M.phase = 'out'; },
    vanish() { if (M.phase !== 'gone') M.phase = 'vanish'; },
    get done() { return M.phase === 'gone'; },
  };
  const want = new Vector3(), prev = new Vector3(), m4 = new Matrix4(), qr = new Quaternion(), look = new Vector3();
  M.pick = (E) => {
    const b = E.box;
    M.target.set(rand(b.x0, b.x1), prefer === 'up' ? b.y0 + (b.y1 - b.y0) * rand(.55, 1) : prefer === 'low' ? b.y0 + (b.y1 - b.y0) * rand(.05, .5) : rand(b.y0, b.y1), rand(b.z0, b.z1));
    // never at your face: a target near the eye is pushed aside
    if (E.eye && M.target.distanceTo(E.eye) < .6) M.target.x += (M.target.x < E.eye.x ? -.6 : .6);
    M.retarget = rand(wander[0], wander[1]);
  };
  // dt; E: {box, eye}. Returns nothing; read pos, dir, q, k.
  M.step = (dt, E) => {
    if (M.phase === 'idle' || M.phase === 'gone') return;
    M.t += dt;
    if (M.phase === 'in') { M.k = easeOutBack(M.t / .9); if (M.t > .9) { M.phase = 'roam'; M.pick(E); } }
    if (M.phase === 'roam') { M.retarget -= dt; if (M.retarget <= 0 || M.pos.distanceTo(M.target) < .12) M.pick(E); }
    if (M.phase === 'out') {
      M.target.copy(M.home);
      const d = M.pos.distanceTo(M.home);
      if (d < .14) M.k = Math.max(0, M.k - dt / .35);
      if (M.k <= 0) { M.phase = 'gone'; return; }
    }
    if (M.phase === 'vanish') { M.k = Math.max(0, M.k - dt / .45); if (M.k <= 0) { M.phase = 'gone'; return; } }
    if (!M.hold && M.phase !== 'vanish') {
      prev.copy(M.dir);
      want.subVectors(M.target, M.pos);
      if (want.lengthSq() > 1e-8) { want.normalize(); M.dir.lerp(want, Math.min(1, turn * dt * (M.phase === 'out' ? 2 : 1))).normalize(); }
      M.pos.addScaledVector(M.dir, M.speed * M.mul * dt);
      const yaw = prev.x * M.dir.z - prev.z * M.dir.x;
      M.yaw = yaw / Math.max(dt, 1e-3);
      M.roll += (clamp(M.yaw * bank, -.9, .9) - M.roll) * Math.min(1, dt * 3);
    }
    // face along the way it flies (upright things only turn, a little pitch)
    look.copy(M.dir); if (upright) { look.y *= .25 * pitch; } else look.y *= pitch;
    if (look.lengthSq() < 1e-6) look.copy(Z);
    m4.lookAt(look.normalize(), ZERO, UP); M.q.setFromRotationMatrix(m4);
    M.q.multiply(qr.setFromAxisAngle(Z, M.roll * (upright ? .25 : 1)));
  };
  M.place = (obj, s = 1) => { obj.position.copy(M.pos); obj.quaternion.copy(M.q); obj.scale.setScalar(Math.max(.001, M.k * s)); };
  return M;
}

// ---------- a path to follow ----------
// The leader's last few metres, sampled every `step` m, so followers
// (dragon segments, a school of fish) can sit exactly on its path.
export function trail(n = 512, step = .004) {
  const xs = new Float32Array(n), ys = new Float32Array(n), zs = new Float32Array(n);
  let head = 0;
  const T = {
    reset(p) { for (let i = 0; i < n; i++) { xs[i] = p.x; ys[i] = p.y; zs[i] = p.z; } head = 0; },
    push(p) {
      // add samples while the leader is a whole step past the last one
      for (let guard = 0; guard < 8; guard++) {
        const dx = p.x - xs[head], dy = p.y - ys[head], dz = p.z - zs[head], d = Math.hypot(dx, dy, dz);
        if (d < step) return;
        const h = (head + 1) % n, f = step / d;
        xs[h] = xs[head] + dx * f; ys[h] = ys[head] + dy * f; zs[h] = zs[head] + dz * f; head = h;
      }
    },
    // the point `dist` m back along the path
    at(dist, out) {
      const s = Math.min(n - 2, dist / step), i = Math.floor(s), f = s - i;
      const a = (head - i + n * 4) % n, b = (a - 1 + n) % n;
      return out.set(xs[a] + (xs[b] - xs[a]) * f, ys[a] + (ys[b] - ys[a]) * f, zs[a] + (zs[b] - zs[a]) * f);
    },
  };
  return T;
}

// ---------- effect pools ----------
// Instanced little things that are born, move and die: smoke puffs,
// bubbles, rain drops. curve(u) gives the scale over the life (u 0..1).
export function pool(parent, geo, mat, n, { curve = u => 1 - u, grav = 0, drag = 0 } = {}) {
  const im = new InstancedMesh(geo, mat, n);
  im.instanceMatrix.setUsage(DynamicDrawUsage); im.frustumCulled = false;
  const d = new Float32Array(n * 9); // x y z vx vy vz age life size
  const m = new Matrix4(), zero = new Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < n; i++) { im.setMatrixAt(i, zero); d[i * 9 + 7] = 0; }
  parent.add(im);
  let next = 0, live = 0;
  return {
    mesh: im,
    emit(x, y, z, vx, vy, vz, life, size) {
      const i = next; next = (next + 1) % n; const o = i * 9;
      d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = vx; d[o + 4] = vy; d[o + 5] = vz; d[o + 6] = 0; d[o + 7] = life; d[o + 8] = size;
      live = n;
      return i;
    },
    update(dt) {
      if (!live) return;
      let any = 0;
      for (let i = 0; i < n; i++) {
        const o = i * 9;
        if (d[o + 7] <= 0) continue;
        d[o + 6] += dt;
        const u = d[o + 6] / d[o + 7];
        if (u >= 1) { d[o + 7] = 0; im.setMatrixAt(i, zero); continue; }
        any++;
        const k = Math.exp(-drag * dt);
        d[o + 3] *= k; d[o + 4] = d[o + 4] * k - grav * dt; d[o + 5] *= k;
        d[o] += d[o + 3] * dt; d[o + 1] += d[o + 4] * dt; d[o + 2] += d[o + 5] * dt;
        const s = Math.max(.0001, d[o + 8] * curve(u));
        m.makeScale(s, s, s); m.setPosition(d[o], d[o + 1], d[o + 2]);
        im.setMatrixAt(i, m);
      }
      im.instanceMatrix.needsUpdate = true;
      if (!any) live = 0;
    },
    dispose() { parent.remove(im); im.dispose(); im.geometry.dispose(); im.material.dispose(); },
  };
}
// Glowing sparkles (stars or soft dots), additive; alpha fades with life.
// On passthrough an additive colour's alpha must stay as faint as its light.
export function sparkles(parent, n, { size = .012, tex = 'star', color = 0xffe7a0 } = {}) {
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 4), d = new Float32Array(n * 8);
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('color', new BufferAttribute(col, 4));
  const pts = new Points(g, new PointsMaterial({ size, map: textures()[tex], vertexColors: true, transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false }));
  pts.frustumCulled = false; parent.add(pts);
  const c = new Color(color);
  let next = 0, live = 0;
  return {
    points: pts,
    emit(x, y, z, vx, vy, vz, life, colr = null) {
      const i = next; next = (next + 1) % n; const o = i * 8;
      d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = vx; d[o + 4] = vy; d[o + 5] = vz; d[o + 6] = 0; d[o + 7] = life;
      const cc = colr ? c.set(colr) : c.set(color);
      col[i * 4] = cc.r; col[i * 4 + 1] = cc.g; col[i * 4 + 2] = cc.b;
      live = n;
    },
    update(dt) {
      if (!live) return;
      let any = 0;
      for (let i = 0; i < n; i++) {
        const o = i * 8;
        if (d[o + 7] <= 0) { col[i * 4 + 3] = 0; continue; }
        d[o + 6] += dt; const u = d[o + 6] / d[o + 7];
        if (u >= 1) { d[o + 7] = 0; col[i * 4 + 3] = 0; continue; }
        any++;
        d[o] += d[o + 3] * dt; d[o + 1] += d[o + 4] * dt; d[o + 2] += d[o + 5] * dt;
        pos[i * 3] = d[o]; pos[i * 3 + 1] = d[o + 1]; pos[i * 3 + 2] = d[o + 2];
        col[i * 4 + 3] = .85 * (1 - u) * Math.min(1, u * 8) * (.7 + .3 * Math.sin(d[o + 6] * 30 + i));
      }
      g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true;
      if (!any) live = 0;
    },
    dispose() { parent.remove(pts); g.dispose(); pts.material.dispose(); },
  };
}

// Keep a copy of a geometry's positions, for shapes bent each frame (a
// whale's body flexing, jellyfish tentacles).
export const rest = geo => Float32Array.from(geo.attributes.position.array);

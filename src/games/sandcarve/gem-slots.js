// Sand Carve: gems, the cave shelf and the gem sockets (Kas 2026-12-07, studio pass 2026-12-08).
// Four chunky faceted gems with silhouettes you can't mix up: Sapphire Diamond (blue rhombus),
// Ruby Pentagon, Emerald Hexagon, Amber Triangle (type ids diamond / ruby / emerald / topaz).
// A gem dug free pops out of the sand, tumbles down with gravity and clinks onto the stone shelf
// in the cave mouth under the sand, where it waits glinting. The child reaches in and pinches it
// (IWSDK OneHandGrabbable on an oversized invisible proxy) and brings it to the socket of the same
// shape in the frame's right pillar. Within 14 cm the socket shows a glowing pull-ring and a
// tether of light; let go there (or push within 5 cm) and the gem slorps in by itself, lines up
// whatever way the hand held it, and locks with a chord and sparkles. A gem only fits its own
// socket; let go anywhere else and it floats back to its spot on the shelf. A short grace
// (65 ms with the hand there, 200 ms if hand tracking drops out) means a flickering pinch never
// drops a gem mid-reach: if the pinch comes back in time the gem is still held.
// No allocations per frame: every vector a gem needs is made when it is freed.
import {
  Group, Mesh, SphereGeometry, PlaneGeometry, InstancedMesh, Object3D, Color,
  MeshBasicMaterial, MeshStandardMaterial, AdditiveBlending, Vector3,
  OneHandGrabbable, Grabbed, GrabSystem,
} from '@iwsdk/core';
import { slotPositions, shelfSpot } from './layout.js';
import { GeoBuilder } from './geo-builder.js';
import { textures } from '../kit.js';

export const CAPTURE_DIST = 0.14;  // a held gem this close to its socket: pull-ring + tether, let go = slorp in
export const PUSH_DIST = 0.05;     // ... and this close it goes in without letting go
const GRACE_HAND = 0.065;          // s: a released gem is still "held" if the pinch comes back this fast
const GRACE_LOST = 0.2;            // s: the same while hand tracking has dropped out
const PROXY_R = 0.075;             // the invisible grab sphere (oversized on purpose)
const SLORP_T = 0.5;
const GRAVITY = 2.4;               // toy gravity for the tumble (m/s^2)
const HINT_AFTER = 3;              // level 1: seconds a gem waits untouched before the hint starts
const HINT_EVERY = 4;
const DOTS = 12;

// Outline of each gem as seen from the front: [sides, turn, scaleX, scaleY, radius].
const OUTLINE = {
  diamond: [4, Math.PI / 2, 0.74, 1.16, 0.029],
  ruby: [5, Math.PI / 2, 1, 1, 0.027],
  emerald: [6, 0, 1, 0.92, 0.026],
  topaz: [3, Math.PI / 2, 1.08, 1.08, 0.032],
};

function outlinePts(type, scale = 1) {
  const [n, turn, sx, sy, r] = OUTLINE[type] || OUTLINE.diamond;
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = turn + (i / n) * Math.PI * 2;
    pts.push([Math.cos(a) * r * sx * scale, Math.sin(a) * r * sy * scale]);
  }
  return pts;
}

// A brilliant-ish cut: table on the front, crown facets, a girdle and a pointed back.
export function gemGeometry(type) {
  const P = outlinePts(type);
  const n = P.length;
  const g = new GeoBuilder();
  const zT = 0.013, zG0 = 0.004, zG1 = -0.003, zC = -0.016;
  const T = P.map(([x, y]) => [x * 0.55, y * 0.55, zT]);
  const G0 = P.map(([x, y]) => [x, y, zG0]);
  const G1 = P.map(([x, y]) => [x, y, zG1]);
  const cul = [0, 0, zC];
  for (let i = 1; i < n - 1; i++) g.tri(T[0], T[i], T[i + 1], 0xffffff, 1.15);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    g.quad(G0[i], G0[j], T[j], T[i], 0xffffff, i % 2 ? 0.95 : 0.8);
    g.quad(G1[i], G1[j], G0[j], G0[i], 0xffffff, 0.7);
    g.tri(G1[j], G1[i], cul, 0xffffff, 0.55);
  }
  return g.build();
}
export const GEM_SCALE = { diamond: [1, 1, 1], ruby: [1, 1, 1], emerald: [1, 1, 1], topaz: [1, 1, 1] };

// The socket: a brass rim in the gem's outline around a dark recess of the same shape.
function socketGeometry(type) {
  const inner = outlinePts(type, 1.18), outer = outlinePts(type, 1.42);
  const n = inner.length;
  const g = new GeoBuilder();
  const zf = 0.006, zr = -0.004;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    g.quad([outer[i][0], outer[i][1], 0], [outer[j][0], outer[j][1], 0], [outer[j][0], outer[j][1], zf * 0.5], [outer[i][0], outer[i][1], zf * 0.5], 0xd9b25e, 0.8);
    g.quad([outer[i][0], outer[i][1], zf * 0.5], [outer[j][0], outer[j][1], zf * 0.5], [inner[j][0], inner[j][1], zf], [inner[i][0], inner[i][1], zf], 0xd9b25e, 1.1);
    g.quad([inner[i][0], inner[i][1], zf], [inner[j][0], inner[j][1], zf], [inner[j][0], inner[j][1], zr], [inner[i][0], inner[i][1], zr], 0x5a4630, 0.6);
  }
  for (let i = 1; i < n - 1; i++) g.tri([inner[0][0], inner[0][1], zr], [inner[i][0], inner[i][1], zr], [inner[i + 1][0], inner[i + 1][1], zr], 0x1b1520, 1);
  return g.build();
}

const ease = k => k * k * (3 - 2 * k);
const easeOutBack = k => { const c = 1.9; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };

export function createGemSlots({ arGroup, world = null, freeEntity = null, layout, PW, shelfTopY = null, onPlaced = null, onHint = null, onLand = null, onCapture = null }) {
  const grabSystem = world?.getSystem?.(GrabSystem) ?? null;
  const root = new Group();
  arGroup.add(root);
  const f = layout.frame;
  const shelfY = shelfTopY ?? (f.shelfBot + 0.016);
  const frontZ = layout.sandZ + 0.045;      // where a gem tumbles down in front of the sand

  const geos = {};
  const gemGeo = type => (geos[type] ??= gemGeometry(type));
  const sockGeos = {};
  const sockGeo = type => (sockGeos[type] ??= socketGeometry(type));
  const proxyGeo = new SphereGeometry(PROXY_R, 10, 8);
  const proxyMat = new MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false });
  const planeGeo = new PlaneGeometry(1, 1);

  // tether / hint dots: one instanced draw
  const dotMat = new MeshBasicMaterial({ map: textures().glow, transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
  const dots = new InstancedMesh(planeGeo, dotMat, DOTS);
  dots.frustumCulled = false;
  dots.renderOrder = 12;
  dots.count = 0;
  root.add(dots);
  const dummy = new Object3D();
  const dotColor = new Color();

  let slots = [];
  let gems = [];
  let tutorial = false;
  let hintCd = 0;
  const hintA = new Vector3(), hintC = new Vector3(), tmp = new Vector3();

  function clear() {
    for (const g of gems) dropGem(g);
    gems = [];
    for (const s of slots) {
      s.group.removeFromParent();
      s.mat.dispose(); s.ringMat.dispose();
    }
    slots = [];
  }

  function dropGem(g) {
    if (g.entity) {
      if (g.entity.hasComponent?.(Grabbed)) grabSystem?.forceRelease?.(g.entity);
      g.entity.dispose();
      g.entity = null;
    }
    g.proxy.removeFromParent();
    g.mesh.removeFromParent(); g.halo.removeFromParent();
    g.mesh.material.dispose(); g.haloMat.dispose();
  }

  // New level: one empty socket per buried gem, shaped for its kind. gemDefs: [{ type, color }]
  function setLevel(gemDefs = []) {
    clear();
    const pos = slotPositions(layout, PW, gemDefs.length);
    gemDefs.forEach((def, i) => {
      const p = pos[i];
      const group = new Group();
      group.position.set(p.x, p.y, p.z - 0.008);
      const mat = new MeshStandardMaterial({ vertexColors: true, color: 0xffffff, emissive: def.color, emissiveIntensity: 0.3, roughness: 0.35, metalness: 0.55 });
      const socket = new Mesh(sockGeo(def.type), mat);
      const ringMat = new MeshBasicMaterial({ map: textures().ring, color: def.color, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
      const ring = new Mesh(planeGeo, ringMat);
      ring.position.z = 0.012;
      ring.renderOrder = 11;
      group.add(socket, ring);
      root.add(group);
      slots.push({ group, ring, mat, ringMat, type: def.type, color: def.color, pos: new Vector3(p.x, p.y, p.z + 0.004), gem: null, flash: 0, near: 0, pull: 0 });
    });
  }

  // A gem was dug free at `pos` (wall-local): it pops out of the sand and tumbles to the shelf.
  function free(pos, type, color) {
    const mat = new MeshStandardMaterial({ vertexColors: true, color, emissive: color, emissiveIntensity: 0.5, roughness: 0.1, metalness: 0.3, flatShading: true });
    const mesh = new Mesh(gemGeo(type), mat);
    mesh.position.copy(pos);
    mesh.renderOrder = 6;
    root.add(mesh);
    const haloMat = new MeshBasicMaterial({ map: textures().glow, color, transparent: true, opacity: 0.6, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
    const halo = new Mesh(planeGeo, haloMat);
    halo.renderOrder = 7;
    root.add(halo);
    const spot = shelfSpot(layout, pos.x, gems.filter(q => !q.slot).map(q => q.home.x));
    const home = new Vector3(spot.x, shelfY + 0.03, spot.z);
    const proxy = new Mesh(proxyGeo, proxyMat);
    proxy.position.copy(pos);
    let entity = null;
    if (world && freeEntity) {
      entity = world.createTransformEntity(proxy, { parent: freeEntity });
      entity.addComponent(OneHandGrabbable, { translate: true, rotate: false });
    } else {
      root.add(proxy);
    }
    const g = {
      mesh, halo, haloMat, proxy, entity, home, type, color,
      state: 'pop', t: 0, phase: Math.random() * 6,
      from: new Vector3().copy(pos), to: new Vector3(), mid: new Vector3(),
      vy: 0, x0: pos.x, y0: pos.y, bounces: 0, grace: 0, spin: 0, turn: 0, scale0: 1,
      slot: null, clicked: false,
    };
    gems.push(g);
    return g;
  }

  function nearestSlot(g, p, maxDist) {
    let best = null, bestD = maxDist;
    for (const s of slots) {
      if (s.gem || s.type !== g.type) continue;
      const d = p.distanceTo(s.pos);
      if (d < bestD) { bestD = d; best = s; }
    }
    return best;
  }

  function sendToSlot(g, s) {
    if (g.entity?.hasComponent?.(Grabbed)) grabSystem?.forceRelease?.(g.entity);
    s.gem = g;
    g.slot = s;
    g.state = 'slorp';
    g.t = 0;
    g.clicked = false;
    g.from.copy(g.mesh.position);
    g.to.copy(s.pos);
    g.mid.copy(s.pos); g.mid.z += 0.07;
    g.turn = g.mesh.rotation.z;
    g.spin = g.mesh.rotation.y % (Math.PI * 2);
    onCapture?.(g, s);
  }

  const isHeld = g => !!(g.entity && g.entity.hasComponent(Grabbed));

  // hands: the frame's hands list (wall coordinates), for the release grace
  function handNear(hands, p) {
    if (!hands) return false;
    for (let i = 0; i < hands.length; i++) {
      const h = hands[i];
      if (!h.hand) continue;
      const dx = h.x - p.x, dy = h.y - p.y, dz = h.z - p.z;
      if (dx * dx + dy * dy + dz * dz < 0.2 * 0.2) return true;
    }
    return false;
  }

  function update(dt, time, hands = null) {
    for (const s of slots) {
      s.flash = Math.max(0, s.flash - dt * 1.2);
      // its own gem being carried close: the pull-ring
      let near = 0;
      for (const g of gems) {
        if (g.type !== s.type || (g.state !== 'held' && g.state !== 'grace')) continue;
        const d = g.mesh.position.distanceTo(s.pos);
        near = Math.max(near, d < CAPTURE_DIST ? 1 : Math.max(0, 1 - (d - CAPTURE_DIST) / 0.25) * 0.5);
      }
      s.near += (near - s.near) * Math.min(1, dt * 10);
      let free = false;
      for (const g of gems) if (g.type === s.type && !g.slot) free = true;
      const pulse = 0.5 + 0.5 * Math.sin(time * 3 + s.pos.y * 9);
      if (s.gem && s.gem.state === 'placed') {
        s.mat.emissiveIntensity = 0.8 + s.flash * 1.2;
      } else {
        s.mat.emissiveIntensity = 0.25 + (free ? 0.35 * pulse : 0.1 * pulse) + s.near * 0.9;
      }
      // pull-ring: shown while the gem is inside the capture radius, drawn in towards the socket
      s.pull += ((s.near >= 0.99 ? 1 : 0) - s.pull) * Math.min(1, dt * 12);
      const ringK = Math.max(s.pull, s.flash);
      s.ring.visible = ringK > 0.01;
      if (s.ring.visible) {
        const shrink = s.flash > 0 ? 1 + (1 - s.flash) * 1.6 : 1.5 - ((time * 1.6) % 1) * 0.6;
        s.ring.scale.setScalar(0.11 * shrink);
        s.ringMat.opacity = ringK * (s.flash > 0 ? s.flash : 0.85);
      }
      s.group.scale.setScalar(1 + s.near * 0.08 + s.flash * 0.1);
    }

    let dotN = 0;
    for (let gi = 0; gi < gems.length; gi++) {
      const g = gems[gi];
      g.t += dt;
      const m = g.mesh;
      let glow = 0.5 + 0.2 * Math.sin(time * 3 + g.phase);
      let spinRate = 1.2;
      if (g.state === 'pop') {
        // out of the sand towards the player with a little hop
        const k = Math.min(1, g.t / 0.28);
        m.position.set(g.from.x, g.from.y + Math.sin(k * Math.PI) * 0.03, g.from.z + (frontZ - g.from.z) * ease(k));
        m.scale.setScalar(0.6 + 0.4 * k);
        spinRate = 6;
        glow = 1.2;
        if (k >= 1) { g.state = 'fall'; g.t = 0; g.vy = 0.15; g.x0 = m.position.x; g.y0 = m.position.y; }
      } else if (g.state === 'fall' || g.state === 'return') {
        // tumble down the sand's face, then duck back into the cave mouth onto the shelf
        if (isHeld(g)) { g.state = 'held'; g.t = 0; continue; }
        g.vy -= GRAVITY * dt;
        m.position.y += g.vy * dt;
        const span = Math.max(0.02, g.y0 - g.home.y);
        const k = Math.min(1, Math.max(0, (g.y0 - m.position.y) / span));
        m.position.x = g.x0 + (g.home.x - g.x0) * ease(k);
        const intoMouth = Math.min(1, Math.max(0, (f.sandBot + 0.03 - m.position.y) / (f.sandBot + 0.03 - g.home.y + 1e-4)));
        m.position.z = g.state === 'return' ? g.from.z + (g.home.z - g.from.z) * ease(k) : frontZ + (g.home.z - frontZ) * ease(intoMouth);
        spinRate = 5;
        if (m.position.y <= g.home.y) {
          m.position.y = g.home.y;
          if (g.vy < -0.18 && g.bounces < 2) {
            g.vy = -g.vy * 0.35;
            g.bounces++;
            onLand?.(g, g.bounces === 1);
          } else {
            m.position.set(g.home.x, g.home.y, g.home.z);
            g.state = 'waiting'; g.t = 0; g.bounces = 0;
          }
        }
        g.proxy.position.copy(m.position);
      } else if (g.state === 'waiting') {
        if (isHeld(g)) { g.state = 'held'; g.t = 0; continue; }
        m.position.copy(g.home);
        m.position.y += Math.max(0, Math.sin(time * 2.2 + g.phase)) * 0.004;
        g.proxy.position.copy(g.home);
        spinRate = 0.8;
      } else if (g.state === 'held' || g.state === 'grace') {
        if (g.state === 'grace') {
          if (isHeld(g)) g.state = 'held';
          else g.grace -= dt;
        }
        m.position.copy(g.proxy.position);
        glow = 1.0;
        spinRate = 0;
        // face the sockets: ease the spin out so its outline lines up
        g.spin += (Math.round(g.spin / (Math.PI * 2)) * Math.PI * 2 - g.spin) * Math.min(1, dt * 8);
        const s = nearestSlot(g, m.position, CAPTURE_DIST);
        if (s && m.position.distanceTo(s.pos) < PUSH_DIST) { sendToSlot(g, s); continue; }
        if (s) {
          // tether of light from the gem into its socket
          for (let k = 0; k < 6 && dotN < DOTS; k++) {
            const tt = ((time * 1.3) + k / 6) % 1;
            tmp.lerpVectors(m.position, s.pos, tt);
            dummy.position.copy(tmp);
            dummy.scale.setScalar(0.012 + 0.012 * Math.sin(tt * Math.PI));
            dummy.updateMatrix();
            dots.setMatrixAt(dotN, dummy.matrix);
            dots.setColorAt(dotN, dotColor.setHex(g.color).multiplyScalar(0.6 + 0.4 * Math.sin(tt * Math.PI)));
            dotN++;
          }
        }
        if (g.state === 'held' && !isHeld(g)) {
          g.state = 'grace';
          g.grace = handNear(hands, m.position) ? GRACE_HAND : GRACE_LOST;
        }
        if (g.state === 'grace' && g.grace <= 0) {
          if (s) sendToSlot(g, s);
          else {
            g.state = 'return'; g.t = 0; g.vy = 0.2; g.bounces = 1;
            g.from.copy(m.position); g.x0 = m.position.x; g.y0 = Math.max(m.position.y, g.home.y + 0.02);
          }
        }
      } else if (g.state === 'slorp') {
        // glide in front of the socket while lining up, then push in with an overshoot and a click
        if (g.entity) { g.entity.dispose(); g.entity = null; g.proxy.removeFromParent(); }
        const k = Math.min(1, g.t / SLORP_T);
        if (k < 0.55) {
          const a = ease(k / 0.55);
          m.position.lerpVectors(g.from, g.mid, a);
          m.scale.setScalar(1 + 0.15 * a);
          g.spin *= 1 - a; g.turn *= 1 - a;
        } else {
          const a = (k - 0.55) / 0.45;
          m.position.lerpVectors(g.mid, g.to, Math.min(1.12, easeOutBack(a)));
          const sq = Math.sin(Math.min(1, a * 1.6) * Math.PI) * 0.16;
          m.scale.set(1.15 - 0.15 * a + sq, 1.15 - 0.15 * a - sq * 0.6, 1.15 - 0.15 * a);
          g.spin = 0; g.turn = 0;
          if (!g.clicked && a > 0.45) {
            g.clicked = true;
            g.slot.flash = 1;
            let all = true;
            for (const s2 of slots) if (!(s2.gem && (s2.gem.state === 'placed' || s2.gem.clicked))) all = false;
            onPlaced?.(g, all);
          }
        }
        glow = 1.3;
        spinRate = 0;
        if (k >= 1) { g.state = 'placed'; m.position.copy(g.to); m.scale.setScalar(1); }
      } else if (g.state === 'placed') {
        glow = 0.6 + 0.2 * Math.sin(time * 2 + g.phase) + (g.slot?.flash ?? 0);
        spinRate = 0;
      }
      if (g.state !== 'pop' && g.state !== 'slorp' && g.state !== 'placed') m.scale.setScalar(1);
      g.spin += spinRate * dt;
      m.rotation.set(0, g.spin, g.turn);
      m.material.emissiveIntensity = 0.35 + glow * 0.5;
      g.halo.position.copy(m.position); g.halo.position.z -= 0.01;
      g.halo.scale.setScalar(0.1 * (0.8 + 0.35 * glow));
      g.haloMat.opacity = Math.min(1, 0.25 + 0.4 * glow);
    }
    dotN = updateHint(dt, time, dotN);
    dots.count = dotN;
    if (dotN) {
      dots.instanceMatrix.needsUpdate = true;
      if (dots.instanceColor) dots.instanceColor.needsUpdate = true;
    }
  }

  // Level 1: a gem left waiting pulses with its socket, a trail of light shows the way, and the
  // gem softly calls with its own voice every few seconds.
  function updateHint(dt, time, dotN) {
    if (!tutorial) return dotN;
    let g = null;
    for (const q of gems) if (!q.slot && (q.state === 'held' || (q.state === 'waiting' && q.t > HINT_AFTER))) { g = q; break; }
    let lock = null;
    if (g) for (const s of slots) if (!s.gem && s.type === g.type) { lock = s; break; }
    if (!g || !lock) { hintCd = 0; return dotN; }
    const beat = 0.5 + 0.5 * Math.sin(time * 5);
    g.mesh.material.emissiveIntensity = 0.9 + 0.8 * beat;
    lock.mat.emissiveIntensity = 1.0 + beat;
    lock.group.scale.setScalar(1.08 + 0.1 * beat);
    hintA.copy(g.mesh.position); hintA.z += 0.03;
    hintC.copy(hintA).lerp(lock.pos, 0.5); hintC.z += 0.12;
    const n = Math.min(DOTS - dotN, 8);
    for (let i = 0; i < n; i++) {
      const t = ((time * 0.45) + i / n) % 1, o = 1 - t;
      dummy.position.set(
        o * o * hintA.x + 2 * o * t * hintC.x + t * t * lock.pos.x,
        o * o * hintA.y + 2 * o * t * hintC.y + t * t * lock.pos.y,
        o * o * hintA.z + 2 * o * t * hintC.z + t * t * lock.pos.z);
      dummy.scale.setScalar(0.03 * (0.6 + 0.6 * Math.sin(t * Math.PI)));
      dummy.updateMatrix();
      dots.setMatrixAt(dotN, dummy.matrix);
      dots.setColorAt(dotN, dotColor.setHex(g.color).multiplyScalar(Math.sin(t * Math.PI) * 0.95));
      dotN++;
    }
    hintCd -= dt;
    if (g.state === 'waiting' && hintCd <= 0) { hintCd = HINT_EVERY; onHint?.(g); }
    return dotN;
  }

  return {
    setTutorial(on) { tutorial = !!on; },
    setLevel,
    free,
    update,
    get slots() { return slots; },
    get gems() { return gems; },
    get allPlaced() { return slots.every(s => s.gem && s.gem.state === 'placed'); },
    get waiting() { return gems.filter(g => !g.slot).length; },
    get anyHeld() { return gems.some(g => g.state === 'held' || g.state === 'grace' || g.state === 'slorp'); },
    // dev/test: put every free gem into its socket
    placeAll() {
      for (const g of gems) {
        if (g.slot) continue;
        const s = nearestSlot(g, g.mesh.position, 99);
        if (s) sendToSlot(g, s);
      }
    },
    // dev/test: carry a gem to (x, y, z) as if held (no SDK grab in the emulator)
    carry(i, x, y, z, release = false) {
      const g = gems[i];
      if (!g || g.slot) return null;
      g.state = release ? 'grace' : 'held';
      g.grace = 0;
      g.proxy.position.set(x, y, z);
      g.mesh.position.set(x, y, z);
      return g.state;
    },
    dispose() {
      clear();
      root.removeFromParent();
      for (const k in geos) geos[k].dispose();
      for (const k in sockGeos) sockGeos[k].dispose();
      proxyGeo.dispose(); proxyMat.dispose(); planeGeo.dispose(); dotMat.dispose(); dots.dispose();
    },
  };
}

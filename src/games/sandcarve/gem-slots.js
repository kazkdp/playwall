// Sand Carve: gems and the gem sockets (Kas 2026-12-07; on the wall itself again 2026-12-08).
// Four chunky faceted gems with silhouettes you can't mix up: Sapphire Diamond (blue rhombus),
// Ruby Pentagon, Emerald Hexagon, Amber Triangle (type ids diamond / ruby / emerald / topaz).
// A gem dug free slips back out of the sand into the cavern behind the wall (depth-world.js) and
// floats there, right behind where it was dug, bobbing and glinting through the channel (Kas: "let
// the gems float so we can go in and grab them as we did before"). The child reaches into the
// wall and pinches it (IWSDK OneHandGrabbable on an oversized invisible proxy) and brings it to
// the socket of the same shape, carved into the rock face beside the sand. There are always four
// sockets, one per kind, two each side (Kas 2026-12-08: no crown); only the ones this level
// wants glow and throw a little light on the rock around them, the others sit dark. Within 14 cm the socket shows a glowing pull-ring and a
// tether of light; let go there (or push within 5 cm) and the gem slorps in by itself, lines up,
// clicks home and the socket's brass rim turns a notch like a lock, with a chord and sparkles.
// A gem only fits its own socket; let go anywhere else and it floats back to its spot in the
// cavern. A short grace (65 ms with the hand there, 200 ms if hand tracking drops out) means a
// flickering pinch never drops a gem mid-reach.
// While a gem is behind the glass it is drawn only inside the wall's window (stencil), so it
// never shows past the wall's edges; pulled out into the room, it is drawn everywhere.
// No allocations per frame: every vector a gem needs is made when it is freed.
import {
  Group, Mesh, SphereGeometry, PlaneGeometry, InstancedMesh, Object3D, Color,
  MeshBasicMaterial, MeshStandardMaterial, AdditiveBlending, Vector3,
  OneHandGrabbable, Grabbed, GrabSystem,
} from '@iwsdk/core';
import { slotPositions, gemHome, WINDOW_Z, ROCK_Z } from './layout.js';
import { stencilIn, stencilOut } from './depth-world.js';
import { GeoBuilder } from './geo-builder.js';
import { textures } from '../kit.js';
import { GEM_TYPES } from './levels.js';

export const CAPTURE_DIST = 0.14;  // a held gem this close to its socket: pull-ring + tether, let go = slorp in
export const PUSH_DIST = 0.05;     // ... and this close it goes in without letting go
const GRACE_HAND = 0.065;          // s: a released gem is still "held" if the pinch comes back this fast
const GRACE_LOST = 0.2;            // s: the same while hand tracking has dropped out
const PROXY_R = 0.075;             // the invisible grab sphere (oversized on purpose)
const SLORP_T = 0.5;
const POP_T = 0.45;                // dug free -> floating in the cavern
const RETURN_T = 0.6;              // let go away from a socket -> back to its spot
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

// The socket: a brass rim in the gem's outline around a dark recess of the same shape, on a stone
// collar that rises out of the rock face.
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
  // a carved stone collar from the rim back into the rock face, so the socket grows out of it
  const collar = outlinePts(type, 1.62), zb = ROCK_Z - 0.03 - 0.008;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    g.quad([collar[i][0], collar[i][1], zb], [collar[j][0], collar[j][1], zb], [outer[j][0], outer[j][1], 0], [outer[i][0], outer[i][1], 0], 0x8a7058, 0.75 + 0.2 * (i % 2));
  }
  return g.build();
}

const ease = k => k * k * (3 - 2 * k);
const easeOutBack = k => { const c = 1.9; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };

export function createGemSlots({ arGroup, world = null, freeEntity = null, layout, PW, pools = null, onPlaced = null, onHint = null, onCapture = null }) {
  const grabSystem = world?.getSystem?.(GrabSystem) ?? null;
  const root = new Group();
  arGroup.add(root);
  const sandZ = layout.sandZ;
  const insideZ = WINDOW_Z - 0.003;         // behind this a gem is inside the wall's window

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

  function clearGems() {
    for (const g of gems) dropGem(g);
    gems = [];
    for (const s of slots) { s.gem = null; s.flash = 0; s.near = 0; s.pull = 0; s.twist = 0; s.wanted = false; }
  }

  function clear() {
    clearGems();
    for (const s of slots) {
      s.group.removeFromParent();
      s.mat.dispose(); s.ringMat.dispose(); s.glowMat.dispose();
    }
    slots = [];
    pools?.clearPools();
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

  // The four sockets, one per gem kind, carved into the rock once for the whole game
  function buildSockets() {
    const pos = slotPositions(layout, PW, GEM_TYPES.length);
    GEM_TYPES.forEach((def, i) => {
      const p = pos[i];
      const group = new Group();
      group.position.set(p.x, p.y, p.z - 0.008);
      const mat = new MeshStandardMaterial({ vertexColors: true, color: 0xffffff, emissive: def.color, emissiveIntensity: 0.3, roughness: 0.35, metalness: 0.55 });
      const socket = new Mesh(sockGeo(def.id), mat);
      const ringMat = new MeshBasicMaterial({ map: textures().ring, color: def.color, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
      const ring = new Mesh(planeGeo, ringMat);
      ring.position.z = 0.012;
      ring.renderOrder = 11;
      // the light inside the empty socket
      const glowMat = new MeshBasicMaterial({ map: textures().glow, color: def.color, transparent: true, opacity: 0.5, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
      const glow = new Mesh(planeGeo, glowMat);
      glow.position.z = 0.001;
      glow.scale.setScalar(0.07);
      glow.renderOrder = 8;
      group.add(socket, glow, ring);
      root.add(group);
      slots.push({ group, socket, ring, mat, ringMat, glow, glowMat, type: def.id, color: def.color, pos: new Vector3(p.x, p.y, p.z + 0.004), gem: null, wanted: false, flash: 0, near: 0, pull: 0, twist: 0 });
    });
  }
  buildSockets();

  // New level: last level's gems go, and the sockets for this level's gems light up.
  // gemDefs: [{ type, color }]
  function setLevel(gemDefs = []) {
    clearGems();
    for (const def of gemDefs) {
      const s = slots.find(q => q.type === def.type);
      if (s) s.wanted = true;
    }
  }

  // A gem was dug free at `pos` (wall-local): it slips back into the cavern and floats there.
  function free(pos, type, color) {
    const mat = new MeshStandardMaterial({ vertexColors: true, color, emissive: color, emissiveIntensity: 0.5, roughness: 0.1, metalness: 0.3, flatShading: true });
    const mesh = new Mesh(gemGeo(type), mat);
    mesh.position.set(pos.x, pos.y, sandZ - 0.004);
    mesh.renderOrder = 6;
    root.add(mesh);
    const haloMat = new MeshBasicMaterial({ map: textures().glow, color, transparent: true, opacity: 0.6, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
    const halo = new Mesh(planeGeo, haloMat);
    halo.renderOrder = 7;
    root.add(halo);
    const spot = gemHome(layout, pos.x, pos.y, gems.filter(q => !q.slot).map(q => q.home));
    const home = new Vector3(spot.x, spot.y, spot.z);
    const proxy = new Mesh(proxyGeo, proxyMat);
    proxy.position.copy(home);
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
      from: new Vector3().copy(mesh.position), to: new Vector3(), mid: new Vector3(),
      grace: 0, spin: 0, turn: 0,
      slot: null, clicked: false, inside: null,
    };
    gems.push(g);
    setInside(g, false);
    return g;
  }

  // behind the glass: drawn only inside the wall's window; in the room: everywhere
  function setInside(g, inside) {
    if (g.inside === inside) return;
    g.inside = inside;
    if (inside) { stencilIn(g.mesh.material); stencilIn(g.haloMat); } else { stencilOut(g.mesh.material); stencilOut(g.haloMat); }
  }

  function nearestSlot(g, p, maxDist) {
    let best = null, bestD = maxDist;
    for (const s of slots) {
      if (s.gem || !s.wanted || s.type !== g.type) continue;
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
    for (let si = 0; si < slots.length; si++) {
      const s = slots[si];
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
      let light;
      if (!s.wanted && !s.gem) {
        // not wanted this level: a dark, quiet socket
        s.mat.emissiveIntensity = 0.06;
        light = 0;
        s.glowMat.opacity = 0;
      } else if (s.gem && s.gem.state === 'placed') {
        s.mat.emissiveIntensity = 0.8 + s.flash * 1.2;
        light = 0.9 + 0.1 * pulse + s.flash * 1.4;
        s.glowMat.opacity = 0.25 + s.flash * 0.6;
      } else {
        s.mat.emissiveIntensity = 0.25 + (free ? 0.35 * pulse : 0.1 * pulse) + s.near * 0.9;
        light = 0.35 + (free ? 0.3 * pulse : 0.08 * pulse) + s.near * 0.7;
        s.glowMat.opacity = 0.35 + (free ? 0.35 * pulse : 0.1) + s.near * 0.4;
      }
      s.glow.visible = s.glowMat.opacity > 0.01;
      // a little light on the rock face around the socket
      pools?.setPool(si, s.pos.x, s.pos.y, s.color, light, 0.07 + s.flash * 0.04);
      // the lock: the brass rim turns a notch as the gem clicks home, and settles back
      s.twist = Math.max(0, s.twist - dt * 2.2);
      s.socket.rotation.z = -0.3 * Math.sin(s.twist * Math.PI) * s.twist;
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
        // out of the sand and back into the cavern, growing to full size with a twirl
        const k = Math.min(1, g.t / POP_T);
        m.position.lerpVectors(g.from, g.home, ease(k));
        m.position.y += Math.sin(k * Math.PI) * 0.012;
        m.scale.setScalar(0.6 + 0.4 * ease(k));
        spinRate = 6 * (1 - k) + 1;
        glow = 1.2;
        g.proxy.position.copy(g.home);
        if (k >= 1) { g.state = 'waiting'; g.t = 0; }
      } else if (g.state === 'return') {
        // let go away from a socket: it drifts back to its spot in the cavern
        if (isHeld(g)) { g.state = 'held'; g.t = 0; continue; }
        const k = Math.min(1, g.t / RETURN_T);
        m.position.lerpVectors(g.from, g.home, ease(k));
        spinRate = 2.5;
        g.proxy.position.copy(m.position);
        if (k >= 1) { g.state = 'waiting'; g.t = 0; }
      } else if (g.state === 'waiting') {
        // floating in the cavern behind where it was dug, bobbing gently
        if (isHeld(g)) { g.state = 'held'; g.t = 0; continue; }
        m.position.set(
          g.home.x + Math.sin(time * 0.9 + g.phase) * 0.003,
          g.home.y + Math.sin(time * 1.7 + g.phase) * 0.006,
          g.home.z + Math.sin(time * 1.1 + g.phase * 2) * 0.004);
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
            g.state = 'return'; g.t = 0;
            g.from.copy(m.position);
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
            g.slot.twist = 1;
            let all = true;
            for (const s2 of slots) if (s2.wanted && !(s2.gem && (s2.gem.state === 'placed' || s2.gem.clicked))) all = false;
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
      setInside(g, m.position.z < insideZ);
      g.spin += spinRate * dt;
      m.rotation.set(0, g.spin, g.turn);
      // brighter while it floats in the dark cavern (Kas 2026-12-08: "should glow a little more")
      const deep = g.inside ? 1 : 0;
      m.material.emissiveIntensity = 0.35 + glow * 0.5 + deep * (0.55 + 0.25 * Math.sin(time * 2.4 + g.phase));
      if ((g.state === 'placed' || g.clicked) && g.slot) m.rotation.z += g.slot.socket.rotation.z;
      g.halo.position.copy(m.position); g.halo.position.z -= 0.01;
      g.halo.scale.setScalar((0.1 + deep * 0.07) * (0.8 + 0.35 * glow));
      g.haloMat.opacity = Math.min(1, 0.25 + 0.4 * glow + deep * 0.35);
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
    if (g) for (const s of slots) if (!s.gem && s.wanted && s.type === g.type) { lock = s; break; }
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
    get allPlaced() { return slots.every(s => !s.wanted || (s.gem && s.gem.state === 'placed')); },
    get waiting() { return gems.filter(g => !g.slot).length; },
    // is a carried gem within reach of this point (a fingertip)? Then that hand doesn't dig.
    heldNear(x, y, z, r = 0.12) {
      for (let i = 0; i < gems.length; i++) {
        const g = gems[i];
        if (g.state !== 'held' && g.state !== 'grace' && g.state !== 'slorp') continue;
        const p = g.mesh.position, dx = p.x - x, dy = p.y - y, dz = p.z - z;
        if (dx * dx + dy * dy + dz * dz < r * r) return true;
      }
      return false;
    },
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
    // dev/test: where a freed gem floats, and whether it is drawn inside the window
    gemInfo(i) {
      const g = gems[i];
      return g ? { state: g.state, inside: g.inside, x: g.mesh.position.x, y: g.mesh.position.y, z: g.mesh.position.z, home: { x: g.home.x, y: g.home.y, z: g.home.z } } : null;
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

// The glass wall (Kas, 2026-12-04, from reference pictures of neon hex
// portals in a dark glass wall). The wall the adult set is a pane of glass.
// Nothing sticks out towards the player: the depth is BEHIND the glass.
// - Behind the glass is a dark "dimension" with drifting sparks.
// - In the middle is a large hex reactor: a tunnel of neon hexes going deep
//   into the dimension, down to a glowing core. Later it can show short
//   how-to-play animations (see reactor().screen); for now it just breathes.
// - Each game is a hex portal cut into the glass, edged with a crisp neon
//   tube. Through it you see that game's little world floating behind.
// - Thin conduits in the glass carry pulses of light from the reactor to the
//   portals. Empty slots are faint glass-wire hexes, not wired up.
// How "behind the glass" works: stencil masks at the glass plane (plain
// three.js material stencil state, enabled by world.render.stencil in
// iwsdk.config.json; the SDK has no portal component). The glass writes
// GLASS_REF, each portal and the reactor write their own value, and what is
// behind the glass is only drawn where its value is, so it can only ever be
// seen through the glass, from any angle.
// Crisp lines: real geometry (flat strips of even width), unlit colours with
// tone mapping off, plus a soft additive glow strip whose alpha falls off to
// the sides. No textures for lines.
import {
  Group, Mesh, Points, Shape, Path, ShapeGeometry, PlaneGeometry, CircleGeometry, CylinderGeometry, TorusGeometry, SphereGeometry,
  BufferGeometry, BufferAttribute, MeshBasicMaterial, MeshStandardMaterial, MeshPhysicalMaterial, PointsMaterial, Color,
  AdditiveBlending, NormalBlending, DoubleSide,
  AlwaysStencilFunc, EqualStencilFunc, NotEqualStencilFunc, ReplaceStencilOp, KeepStencilOp,
} from '@iwsdk/core';
import { canvasTex, roundHex, textures } from '../games/kit.js';

export const NEON = 0xe8f9ff;        // the tube's bright core: white with a little cyan
export const NEON_GLOW = 0x4fc3ff;   // the soft light round it
export const CORE = 0x46e6ff;        // reactor core
export const SPARK = 0xffb45c;       // warm sparks in the dimension
export const GLASS_REF = 1, REACTOR_REF = 9, PORTAL_REF = i => 2 + i; // up to 7 portals
// The play system's growing game window writes WINDOW_REF. It has none of the
// low bits, so the dimension (tested on the low bits only) is never drawn
// inside the window, even where the window reaches past the glass.
export const WINDOW_REF = 64, BEHIND = 0x0f;
const CORNER = .1;                   // hex corner rounding: nearly sharp, crisp
const CREAM = 0xf6efe4;

// ---------- helpers ----------
// Test a whole tree against the stencil value ref (only the bits in mask).
export function stencil(obj, ref, func = EqualStencilFunc, mask = 0xff) {
  obj.traverse(o => {
    for (const m of [].concat(o.material || [])) {
      m.stencilWrite = true; m.stencilRef = ref; m.stencilFunc = func; m.stencilFuncMask = mask;
      m.stencilFail = m.stencilZFail = m.stencilZPass = KeepStencilOp;
    }
  });
  return obj;
}
// Invisible mask that writes ref wherever it covers.
function maskMesh(geo, ref, order) {
  const m = new Mesh(geo, new MeshBasicMaterial({
    colorWrite: false, depthWrite: false, depthTest: false,
    stencilWrite: true, stencilRef: ref, stencilFunc: AlwaysStencilFunc,
    stencilFail: ReplaceStencilOp, stencilZFail: ReplaceStencilOp, stencilZPass: ReplaceStencilOp,
  }));
  m.renderOrder = order;
  return m;
}
const hexShape = r => roundHex(new Shape(), r, r * CORNER);
export const hexMask = (r, ref) => maskMesh(new ShapeGeometry(hexShape(r), 6), ref, -100);

// Points along a rounded hex (counter-clockwise, no repeated end point).
function hexPoints(r) {
  const pts = hexShape(r).getPoints(6);
  if (pts.length > 1 && pts[0].distanceTo(pts[pts.length - 1]) < 1e-9) pts.pop();
  return pts;
}

// A closed strip along an outline: one loop per offset (outward is +), each
// loop with its own alpha. Even width everywhere (mitred corners).
function strip(pts, offsets, alphas, color, z = 0) {
  const n = pts.length, L = offsets.length, c = new Color(color);
  const nx = new Float32Array(n), ny = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const p = pts[(i + n - 1) % n], q = pts[i], s = pts[(i + 1) % n];
    let ax = q.x - p.x, ay = q.y - p.y, bx = s.x - q.x, by = s.y - q.y;
    const la = Math.hypot(ax, ay) || 1, lb = Math.hypot(bx, by) || 1; ax /= la; ay /= la; bx /= lb; by /= lb;
    let mx = ay + by, my = -ax - bx; const lm = Math.hypot(mx, my) || 1; mx /= lm; my /= lm;
    const k = 1 / Math.max(.5, mx * ay - my * ax);
    nx[i] = mx * k; ny[i] = my * k;
  }
  const pos = new Float32Array(n * L * 3), col = new Float32Array(n * L * 4), idx = [];
  for (let l = 0; l < L; l++) for (let i = 0; i < n; i++) {
    const v = l * n + i;
    pos.set([pts[i].x + nx[i] * offsets[l], pts[i].y + ny[i] * offsets[l], z], v * 3);
    col.set([c.r, c.g, c.b, alphas[l]], v * 4);
  }
  for (let l = 0; l < L - 1; l++) for (let i = 0; i < n; i++) {
    const a = l * n + i, b = l * n + (i + 1) % n, d = (l + 1) * n + (i + 1) % n, e = (l + 1) * n + i;
    idx.push(a, b, d, a, d, e);
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(pos, 3)); geo.setAttribute('color', new BufferAttribute(col, 4)); geo.setIndex(idx);
  return geo;
}
const lineMat = additive => new MeshBasicMaterial({
  vertexColors: true, transparent: true, depthWrite: false, toneMapped: false, side: DoubleSide,
  blending: additive ? AdditiveBlending : NormalBlending,
});

// A neon tube round a hex of radius r: bright core, soft glow, and a faint
// cut line just inside, like the edge of the hole in the glass.
export function neonHex(r, { core = .003, glow = .014, color = NEON, glowColor = NEON_GLOW, cut = true } = {}) {
  const pts = hexPoints(r), group = new Group();
  const glowMesh = new Mesh(strip(pts, [-glow, 0, glow], [0, 1, 0], glowColor), lineMat(true));
  const coreMesh = new Mesh(strip(pts, [-core / 2, core / 2], [1, 1], color), lineMat(false));
  glowMesh.renderOrder = 5; coreMesh.renderOrder = 6;
  group.add(glowMesh, coreMesh);
  let cutMesh = null;
  if (cut) {
    const o = -(core / 2 + .004);
    cutMesh = new Mesh(strip(pts, [o - .0006, o + .0006], [1, 1], color), lineMat(false));
    cutMesh.material.opacity = .25; cutMesh.renderOrder = 6; group.add(cutMesh);
  }
  return { group, core: coreMesh, glow: glowMesh, cut: cutMesh };
}

// ---------- the glass ----------
// Rounded rectangle path (the wall outline Kas likes, and the glass mask).
function roundRect(t, W, Hh, c) {
  t.moveTo(-W / 2 + c, -Hh / 2); t.lineTo(W / 2 - c, -Hh / 2); t.quadraticCurveTo(W / 2, -Hh / 2, W / 2, -Hh / 2 + c);
  t.lineTo(W / 2, Hh / 2 - c); t.quadraticCurveTo(W / 2, Hh / 2, W / 2 - c, Hh / 2); t.lineTo(-W / 2 + c, Hh / 2);
  t.quadraticCurveTo(-W / 2, Hh / 2, -W / 2, Hh / 2 - c); t.lineTo(-W / 2, -Hh / 2 + c); t.quadraticCurveTo(-W / 2, -Hh / 2, -W / 2 + c, -Hh / 2);
  return t;
}
const outlineCorner = (width, height) => Math.min(.05, Math.min(width, height) * .08);

// Everything about the glass pane itself: the stencil mask, the dark
// dimension and nebula behind it, drifting sparks, and a faint sheen on the
// front. Returns {group, update(dt, t)}.
export function glassPane(width, height) {
  const group = new Group();
  const c = outlineCorner(width, height);
  group.add(maskMesh(new ShapeGeometry(roundRect(new Shape(), width, height, c), 6), GLASS_REF, -110));

  // The dark dimension: a big plane far back, only seen through the glass.
  // It is large so it still fills the glass when you look in from the side.
  const D = 1.0, VW = width + 4.2, VH = height + 3.2, f = width / VW;
  const voidTex = canvasTex(512, 512, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * Math.max(.2, f * .75));
    gr.addColorStop(0, 'rgba(18,44,58,.94)'); gr.addColorStop(.6, 'rgba(8,22,32,.94)'); gr.addColorStop(1, 'rgba(3,9,14,.94)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
  const voidPlane = new Mesh(new PlaneGeometry(VW, VH), new MeshBasicMaterial({ map: voidTex, transparent: true, depthWrite: false, toneMapped: false }));
  voidPlane.position.z = -D; voidPlane.renderOrder = -20;
  stencil(voidPlane, 0, NotEqualStencilFunc, BEHIND);

  // Faint nebula clouds half way back: they slide against the glass edge as
  // you move your head, which is most of the feeling of depth.
  const nebTex = canvasTex(1024, 1024, (g, w, h) => {
    const blob = (x, y, r, col, a) => { const gr = g.createRadialGradient(x * w, y * h, 0, x * w, y * h, r * w); gr.addColorStop(0, `rgba(${col},${a})`); gr.addColorStop(1, `rgba(${col},0)`); g.fillStyle = gr; g.fillRect(0, 0, w, h); };
    for (const [x, y, r, col, a] of [[.3, .38, .3, '40,150,190', .35], [.7, .62, .28, '40,120,180', .3], [.55, .3, .2, '90,200,220', .22],
      [.22, .7, .22, '30,110,150', .25], [.78, .3, .18, '255,150,70', .12], [.45, .72, .16, '255,170,90', .1]]) blob(x, y, r, col, a);
  });
  const nebula = new Mesh(new PlaneGeometry(width * 2.2, height * 2.2), new MeshBasicMaterial({ map: nebTex, transparent: true, opacity: .55, depthWrite: false, blending: AdditiveBlending, toneMapped: false }));
  nebula.position.z = -.62; nebula.renderOrder = -19;
  stencil(nebula, 0, NotEqualStencilFunc, BEHIND);

  // Drifting sparks at all depths: cool white specks and fewer warm ones.
  const specks = sparkField(width, height, 240, .0042, 0xd8f3ff, .85);
  const embers = sparkField(width, height, 70, .0075, SPARK, .9);

  // A faint diagonal sheen on the front of the glass.
  const sheenGeo = new ShapeGeometry(roundRect(new Shape(), width, height, c), 6), uv = sheenGeo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / width + .5, uv.getY(i) / height + .5);
  const sheen = new Mesh(sheenGeo, new MeshBasicMaterial({
    map: canvasTex(512, 256, (g, w, h) => {
      for (const [x0, wd, a] of [[.18, .16, .1], [.42, .05, .08], [.62, .1, .05]]) {
        const gr = g.createLinearGradient(w * x0, 0, w * (x0 + wd), 0);
        gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.5, `rgba(255,255,255,${a})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.save(); g.transform(1, 0, -.6, 1, h * .3, 0); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.restore();
      }
    }), transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false,
  }));
  sheen.position.z = .002; sheen.renderOrder = 7;

  group.add(voidPlane, nebula, specks.points, embers.points, sheen);
  return { group, voidPlane, nebula, sheen, update(dt, t) { specks.update(dt, t); embers.update(dt, t); } };
}

// Points drifting slowly upwards behind the glass, twinkling. Spread wider
// with depth so the glass stays full when you look in from the side.
function sparkField(width, height, n, size, color, alpha) {
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 4), c = new Color(color), info = [];
  for (let i = 0; i < n; i++) {
    const z = -(.03 + Math.pow(Math.random(), .75) * .9), sx = width / 2 + .5 * -z + .04, sy = height / 2 + .4 * -z + .04;
    pos.set([(Math.random() * 2 - 1) * sx, (Math.random() * 2 - 1) * sy, z], i * 3);
    col.set([c.r, c.g, c.b, 0], i * 4);
    info.push({ sy, sp: .006 + Math.random() * .016, ph: Math.random() * 7, tw: .6 + Math.random() * 1.8, a: alpha * (.35 + .65 * Math.random()) });
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(pos, 3)); geo.setAttribute('color', new BufferAttribute(col, 4));
  const points = new Points(geo, new PointsMaterial({ size, map: textures().glow, vertexColors: true, transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false, sizeAttenuation: true }));
  points.renderOrder = -10; points.frustumCulled = false;
  stencil(points, 0, NotEqualStencilFunc, BEHIND);
  return {
    points,
    update(dt, t) {
      const P = geo.attributes.position, C = geo.attributes.color;
      for (let i = 0; i < n; i++) {
        const s = info[i];
        let y = P.getY(i) + s.sp * dt; if (y > s.sy) y = -s.sy;
        P.setXY(i, P.getX(i) + Math.sin(t * .4 + s.ph) * .0015 * dt, y);
        C.setW(i, s.a * (.55 + .45 * Math.sin(t * s.tw + s.ph)));
      }
      P.needsUpdate = true; C.needsUpdate = true;
    },
  };
}

// ---------- the reactor ----------
// A tunnel of neon hexes going deep behind the glass to a glowing core.
// screen: an empty group half way down the tunnel, kept for the short
// how-to-play animations the reactor will show later.
export function reactor(r) {
  const group = new Group();
  const mask = hexMask(r, REACTOR_REF);
  const inner = new Group();
  const depth = r * 2.4, back = .4, N = 8;
  const radiusAt = k => r * (1 - (1 - back) * k / N), zAt = k => -depth * k / N;
  // Tunnel walls: dark, darker further down (vertex colours).
  const base = hexPoints(1), n = base.length, pos = [], col = [], idx = [];
  const front = new Color(0x0f2430), deep = new Color(0x02070b), tmp = new Color();
  for (let k = 0; k <= N; k++) {
    const rk = radiusAt(k); tmp.copy(front).lerp(deep, Math.pow(k / N, .7));
    for (const p of base) { pos.push(p.x * rk, p.y * rk, zAt(k)); col.push(tmp.r, tmp.g, tmp.b); }
  }
  for (let k = 0; k < N; k++) for (let i = 0; i < n; i++) {
    const a = k * n + i, b = k * n + (i + 1) % n, c = (k + 1) * n + (i + 1) % n, d = (k + 1) * n + i;
    idx.push(a, b, c, a, c, d);
  }
  const wg = new BufferGeometry();
  wg.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); wg.setAttribute('color', new BufferAttribute(new Float32Array(col), 3)); wg.setIndex(idx);
  inner.add(new Mesh(wg, new MeshBasicMaterial({ vertexColors: true, side: DoubleSide, toneMapped: false })));
  // Neon rings down the tunnel.
  const rings = [];
  for (let k = 1; k < N; k++) {
    const ring = neonHex(radiusAt(k) * .985, { core: .0028 * (1 - .4 * k / N), glow: .012 * (1 - .4 * k / N), cut: false, color: new Color(NEON).lerp(new Color(CORE), k / N).getHex() });
    ring.group.position.z = zAt(k) + .001; inner.add(ring.group); rings.push({ ...ring, k });
  }
  // The core at the bottom: a lens of light that slowly turns.
  const lens = new Mesh(new CircleGeometry(radiusAt(N) * .82, 64), new MeshBasicMaterial({
    map: canvasTex(1024, 1024, (g, w, h) => {
      const cx = w / 2, gr = g.createRadialGradient(cx, cx, 0, cx, cx, cx);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.08, 'rgba(190,250,255,1)'); gr.addColorStop(.3, 'rgba(70,230,255,.85)');
      gr.addColorStop(.62, 'rgba(20,120,170,.35)'); gr.addColorStop(1, 'rgba(0,40,60,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(210,250,255,.85)'; g.lineCap = 'round';
      for (const [rr, lw, gaps] of [[.2, 7, 3], [.34, 4, 5], [.48, 3, 0]]) {
        g.lineWidth = lw;
        if (!gaps) { g.beginPath(); g.arc(cx, cx, cx * rr, 0, 7); g.stroke(); continue; }
        for (let s = 0; s < gaps; s++) { const a0 = s * Math.PI * 2 / gaps; g.beginPath(); g.arc(cx, cx, cx * rr, a0 + .25, a0 + Math.PI * 2 / gaps - .25); g.stroke(); }
      }
    }), transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false,
  }));
  lens.position.z = zAt(N) + .003;
  const halo = new Mesh(new PlaneGeometry(radiusAt(N) * 3.4, radiusAt(N) * 3.4), new MeshBasicMaterial({ map: textures().glow, color: CORE, transparent: true, opacity: .55, depthWrite: false, blending: AdditiveBlending, toneMapped: false }));
  halo.position.z = zAt(N) + .002;
  const screen = new Group(); screen.position.z = -depth * .5;
  inner.add(lens, halo, screen);
  // Sparks streaming down the tunnel into the core.
  const S = 28, sp = new Float32Array(S * 3), sc = new Float32Array(S * 4), sInfo = [];
  for (let i = 0; i < S; i++) { sInfo.push({ a: Math.random() * Math.PI * 2, t: Math.random(), sp: .25 + Math.random() * .3, w: .55 + Math.random() * .35 }); sc.set([.7, .95, 1, 0], i * 4); }
  const sGeo = new BufferGeometry(); sGeo.setAttribute('position', new BufferAttribute(sp, 3)); sGeo.setAttribute('color', new BufferAttribute(sc, 4));
  const flow = new Points(sGeo, new PointsMaterial({ size: .006, map: textures().glow, vertexColors: true, transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false }));
  flow.frustumCulled = false; inner.add(flow);
  stencil(inner, REACTOR_REF);
  // The tube round the reactor's opening in the glass: thicker than a portal's.
  const rim = neonHex(r, { core: .0045, glow: .024 });
  rim.group.position.z = .001;
  group.add(mask, inner, rim.group);
  return {
    group, mask, inner, rim, rings, lens, halo, screen, depth,
    // level: 0 asleep .. 1 awake (more when flaring)
    update(dt, t, level) {
      const L = Math.max(0, level);
      for (const ring of rings) {
        const wave = .5 + .5 * Math.sin(t * 2.2 - ring.k * .8);
        ring.core.material.opacity = Math.min(1, (.25 + .55 * wave) * L * (1 - .35 * ring.k / N));
        ring.glow.material.opacity = (.12 + .4 * wave) * L * (1 - .3 * ring.k / N);
      }
      lens.rotation.z -= dt * .35;
      const pulse = .85 + .15 * Math.sin(t * 1.6);
      lens.material.opacity = Math.min(1, (.55 + .45 * pulse) * L);
      halo.material.opacity = .45 * pulse * L;
      halo.scale.setScalar(.9 + .2 * pulse + .25 * Math.max(0, L - 1));
      rim.core.material.opacity = Math.min(1, .85 * L + .1);
      rim.glow.material.opacity = Math.min(1, .5 * L);
      const P = sGeo.attributes.position, C = sGeo.attributes.color;
      for (let i = 0; i < S; i++) {
        const s = sInfo[i]; s.t += dt * s.sp * (.6 + .6 * L); if (s.t > 1) { s.t -= 1; s.a = Math.random() * Math.PI * 2; }
        const k = s.t * N, rr = radiusAt(k) * s.w;
        P.setXYZ(i, Math.cos(s.a) * rr, Math.sin(s.a) * rr, zAt(k));
        C.setW(i, Math.sin(Math.PI * s.t) * .9 * Math.min(1, L));
      }
      P.needsUpdate = true; C.needsUpdate = true;
    },
  };
}

// ---------- portals ----------
// The game's back picture as a round world with soft edges, so it floats in
// the dark dimension instead of ending in a hard border.
function worldDisc(r, draw) {
  const tex = canvasTex(1024, 1024, (g, w, h) => {
    g.save(); g.scale(w / 256, h / 256); draw(g, 256, 256); g.restore();
    const v = g.createRadialGradient(w / 2, h / 2, w * .2, w / 2, h / 2, w * .5);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(2,8,14,.6)');
    g.fillStyle = v; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'destination-in';
    const m = g.createRadialGradient(w / 2, h / 2, w * .3, w / 2, h / 2, w * .5);
    m.addColorStop(0, 'rgba(0,0,0,1)'); m.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = m; g.fillRect(0, 0, w, h);
  });
  const m = new Mesh(new CircleGeometry(r, 64), new MeshBasicMaterial({ map: tex, transparent: true, alphaTest: .4, toneMapped: false }));
  m.renderOrder = -15;
  return m;
}

// A game's portal. slot {x, y, r}; ref: its stencil value.
export function portal(slot, game, ref) {
  const { r } = slot, depth = r * 1.3;
  const root = new Group();
  const mask = hexMask(r - .0015, ref);
  const world = new Group(); world.position.z = -depth;
  const disc = worldDisc(r * 1.5, game.preview?.back ?? ((g, w, h) => { g.fillStyle = '#' + new Color(game.color).getHexString(); g.fillRect(0, 0, w, h); }));
  const inside = new Group(); inside.position.z = .01;
  world.add(disc, inside);
  const live = game.preview?.build?.(inside, { r: r * .8, depth: depth * .8 }) ?? null;
  if (!live) {
    const icon = new Mesh(new CircleGeometry(r * .6, 48), new MeshBasicMaterial({ map: canvasTex(512, 512, (g, w, h) => game.icon(g, w, h)), transparent: true, toneMapped: false }));
    icon.position.z = depth * .4; inside.add(icon);
  }
  stencil(world, ref);
  const neon = neonHex(r);
  neon.group.position.z = .001;
  root.add(mask, world, neon.group);
  // Press target at the glass: the SDK entity's object. Invisible; the
  // portal hangs off it.
  const volume = new Mesh(new CylinderGeometry(r * .92, r * .92, .05, 6).rotateX(Math.PI / 2), new MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
  volume.position.set(slot.x, slot.y, .008);
  root.position.z = -.008;
  volume.add(root);
  return { volume, root, mask, world, inside, live, neon, depth, slot, game };
}

// An empty slot: a faint glass-wire hex.
export function emptySlot(slot) {
  const root = new Group(); root.position.set(slot.x, slot.y, .001);
  const n = neonHex(slot.r, { core: .0016, glow: .007, cut: false });
  n.core.material.opacity = .3; n.glow.material.opacity = .15;
  root.add(n.group);
  return { root, ring: n.core, halo: n.glow, slot };
}

// A conduit in the glass from the reactor to a portal: a thin line, a dot at
// each end and a pulse of light that runs along it.
export function conduit(c) {
  const dx = c.x1 - c.x0, dy = c.y1 - c.y0, len = Math.hypot(dx, dy);
  const group = new Group(); group.position.set(c.x0, c.y0, .0008); group.rotation.z = Math.atan2(dy, dx);
  const basic = (color, opacity, additive = false, map = null) => new MeshBasicMaterial({ color, map, opacity, transparent: true, depthWrite: false, toneMapped: false, blending: additive ? AdditiveBlending : NormalBlending });
  const line = new Mesh(new PlaneGeometry(len, .0016).translate(len / 2, 0, 0), basic(NEON, .4));
  const glowGeo = new PlaneGeometry(len, .012, 1, 2).translate(len / 2, 0, 0), ga = new Float32Array(glowGeo.attributes.position.count * 4);
  for (let i = 0; i < glowGeo.attributes.position.count; i++) ga.set([1, 1, 1, Math.abs(glowGeo.attributes.position.getY(i)) < 1e-6 ? 1 : 0], i * 4);
  glowGeo.setAttribute('color', new BufferAttribute(ga, 4));
  const glow = new Mesh(glowGeo, new MeshBasicMaterial({ color: NEON_GLOW, vertexColors: true, transparent: true, opacity: .2, depthWrite: false, blending: AdditiveBlending, toneMapped: false }));
  const dots = [0, len].map(x => { const d = new Mesh(new CircleGeometry(.0032, 20), basic(NEON, .8)); d.position.x = x; return d; });
  const pulse = new Group();
  pulse.add(new Mesh(new PlaneGeometry(.04, .012), basic(NEON_GLOW, 1, true, textures().glow)), new Mesh(new PlaneGeometry(.014, .0026), basic(0xffffff, 1, true)));
  line.renderOrder = glow.renderOrder = 4; pulse.renderOrder = 6; for (const d of dots) d.renderOrder = 6;
  group.add(glow, line, ...dots, pulse);
  return { group, line, glow, dots, pulse, len };
}

// ---------- kept from the pod wall ----------
// Thin glowing rounded-rectangle line round the wall the adult set (Kas:
// "crisp, straight lines, it pops out really nicely").
export function wallOutline(width, height) {
  const cr = outlineCorner(width, height), w = .006;
  const ring = (W, Hh, inset, c) => { const sh = roundRect(new Shape(), W, Hh, c); sh.holes.push(roundRect(new Path(), W - 2 * inset, Hh - 2 * inset, Math.max(.001, c - inset))); return new ShapeGeometry(sh, 6); };
  const line = new Mesh(ring(width, height, w, cr), new MeshBasicMaterial({ color: 0xe9f4ff, transparent: true, opacity: .55, depthWrite: false, toneMapped: false }));
  const halo = new Mesh(ring(width + .03, height + .03, .03, cr + .015), new MeshBasicMaterial({ color: 0x9fd0ff, transparent: true, opacity: .12, blending: AdditiveBlending, depthWrite: false, toneMapped: false }));
  halo.position.z = -.001;
  const g = new Group(); g.add(halo, line); g.position.z = .004;
  return { group: g, line, halo };
}

// Pull-ring: a chunky ring on a short elastic cord from a socket. Pinch or grab
// the ring and pull it out to go home. The visible parts are posed by the play
// system; the SDK grabs an invisible proxy (see play-system.js).
export function pullRing() {
  const group = new Group();
  const socket = new Mesh(new CylinderGeometry(.036, .041, .034, 32).rotateX(Math.PI / 2).translate(0, 0, .017),
    new MeshPhysicalMaterial({ color: CREAM, roughness: .75, sheen: .5, sheenRoughness: .7, sheenColor: 0xffffff }));
  const cord = new Mesh(new CylinderGeometry(.0055, .0055, 1, 10).rotateX(Math.PI / 2).translate(0, 0, .5),
    new MeshStandardMaterial({ color: 0xffb74d, roughness: .5, emissive: 0xff8a1a, emissiveIntensity: 0 }));
  const ringMat = new MeshPhysicalMaterial({ color: 0xffc46b, roughness: .55, sheen: .4, sheenColor: 0xffffff, emissive: 0xff8a1a, emissiveIntensity: 0 });
  const ring = new Mesh(new TorusGeometry(.04, .0135, 16, 44), ringMat);
  const knob = new Mesh(new SphereGeometry(.015, 16, 12), ringMat); knob.position.y = -.04; ring.add(knob);
  const glow = new Mesh(new TorusGeometry(.04, .024, 8, 32), new MeshBasicMaterial({ color: 0xffb74d, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, toneMapped: false }));
  ring.add(glow);
  group.add(socket, cord, ring);
  return { group, socket, cord, ring, ringMat, glow };
}

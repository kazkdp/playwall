// The glass wall (Kas, 2026-12-04, from reference pictures of neon hex
// portals in a dark glass wall). The wall the adult set is a pane of glass.
// Nothing sticks out towards the player: the depth is BEHIND the glass.
// - Behind the glass is a dark "dimension" with drifting sparks.
// - In the middle is a large hex reactor: a tunnel of neon hexes going deep
//   into the dimension, down to a glowing core. Later it can show short
//   how-to-play animations (see reactor().screen); for now it just breathes.
// - Each game is a hex portal cut into the glass, edged with a crisp neon
//   tube. Through it you see that game's little world floating behind.
// - Continuous neon conduits in the glass wire every portal into the
//   reactor; an energy wave (chargePath) runs along them when a portal
//   opens. Empty slots are faint glass-wire hexes, not wired up.
// - The glass can be dark, light smoked or clear (TONES).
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
  Group, Mesh, InstancedMesh, Matrix4, Vector3, Points, Shape, Path, ShapeGeometry, PlaneGeometry, CircleGeometry, CylinderGeometry, TorusGeometry, SphereGeometry,
  BufferGeometry, BufferAttribute, MeshBasicMaterial, MeshStandardMaterial, MeshPhysicalMaterial, PointsMaterial, Color,
  AdditiveBlending, NormalBlending, DoubleSide,
  AlwaysStencilFunc, EqualStencilFunc, NotEqualStencilFunc, LessStencilFunc, ReplaceStencilOp, KeepStencilOp,
} from '@iwsdk/core';
import { canvasTex, roundHex, textures } from '../games/kit.js';

export const NEON = 0xe8f9ff;        // the tube's bright core: white with a little cyan
export const NEON_GLOW = 0x4fc3ff;   // the soft light round it
export const CORE = 0x46e6ff;        // reactor core
export const SPARK = 0xffb45c;       // warm sparks in the dimension
const SHADE = 0x06121a;              // dark edge under the tubes on light glass
export const GLASS_REF = 1, REACTOR_REF = 2, PORTAL_REF = i => 3 + i; // up to 29 portals
// The play system's growing game window writes WINDOW_REF. It has none of the
// low bits, so the dimension (tested on the low bits only) is never drawn
// inside the window, even where the window reaches past the glass.
export const WINDOW_REF = 64, BEHIND = 0x1f;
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
export function hexPoints(r) {
  const pts = hexShape(r).getPoints(6);
  if (pts.length > 1 && pts[0].distanceTo(pts[pts.length - 1]) < 1e-9) pts.pop();
  return pts;
}

// A strip along a line of points: one loop per offset (outward is +), each
// loop with its own alpha. Even width everywhere (mitred corners). closed:
// the line is a loop (a hex outline); otherwise it is an open path.
function strip(pts, offsets, alphas, color, closed = true) {
  const n = pts.length, L = offsets.length, c = new Color(color);
  const nx = new Float32Array(n), ny = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const p = pts[closed ? (i + n - 1) % n : Math.max(0, i - 1)], q = pts[i], s = pts[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
    let ax = q.x - p.x, ay = q.y - p.y, bx = s.x - q.x, by = s.y - q.y;
    if (!ax && !ay) { ax = bx; ay = by; } if (!bx && !by) { bx = ax; by = ay; }
    const la = Math.hypot(ax, ay) || 1, lb = Math.hypot(bx, by) || 1; ax /= la; ay /= la; bx /= lb; by /= lb;
    let mx = ay + by, my = -ax - bx; const lm = Math.hypot(mx, my) || 1; mx /= lm; my /= lm;
    const k = 1 / Math.max(.5, mx * ay - my * ax);
    nx[i] = mx * k; ny[i] = my * k;
  }
  const pos = new Float32Array(n * L * 3), col = new Float32Array(n * L * 4), idx = [];
  for (let l = 0; l < L; l++) for (let i = 0; i < n; i++) {
    const v = l * n + i;
    pos.set([pts[i].x + nx[i] * offsets[l], pts[i].y + ny[i] * offsets[l], 0], v * 3);
    col.set([c.r, c.g, c.b, alphas[l]], v * 4);
  }
  for (let l = 0; l < L - 1; l++) for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = l * n + i, b = l * n + (i + 1) % n, d = (l + 1) * n + (i + 1) % n, e = (l + 1) * n + i;
    idx.push(a, b, d, a, d, e);
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(pos, 3)); geo.setAttribute('color', new BufferAttribute(col, 4)); geo.setIndex(idx);
  return geo;
}
// Join several strips into one geometry (one draw call).
function joinStrips(geos) {
  let nv = 0, ni = 0; for (const g of geos) { nv += g.attributes.position.count; ni += g.index.count; }
  const pos = new Float32Array(nv * 3), col = new Float32Array(nv * 4), idx = new Uint32Array(ni);
  let v = 0, k = 0;
  for (const g of geos) {
    pos.set(g.attributes.position.array, v * 3); col.set(g.attributes.color.array, v * 4);
    for (let i = 0; i < g.index.count; i++) idx[k++] = g.index.array[i] + v;
    v += g.attributes.position.count; g.dispose();
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(pos, 3)); geo.setAttribute('color', new BufferAttribute(col, 4)); geo.setIndex(new BufferAttribute(idx, 1));
  return geo;
}
const lineMat = additive => new MeshBasicMaterial({
  vertexColors: true, transparent: true, depthWrite: false, toneMapped: false, side: DoubleSide,
  blending: additive ? AdditiveBlending : NormalBlending,
});

// A neon tube round a hex of radius r: bright core, soft glow, and a faint
// cut line just inside, like the edge of the hole in the glass. shade: on
// light glass, a soft dark band under the tube so it stays crisp.
export function neonHex(r, { core = .003, glow = .014, color = NEON, glowColor = NEON_GLOW, cut = true, shade = 0 } = {}) {
  const pts = hexPoints(r), group = new Group();
  const glowMesh = new Mesh(strip(pts, [-glow, 0, glow], [0, 1, 0], glowColor), lineMat(true));
  const coreMesh = new Mesh(strip(pts, [-core / 2, core / 2], [1, 1], color), lineMat(false));
  glowMesh.renderOrder = 5; coreMesh.renderOrder = 6;
  group.add(glowMesh, coreMesh);
  let shadeMesh = null;
  if (shade) {
    const e = core / 2 + .0016, w = glow * .9;
    shadeMesh = new Mesh(strip(pts, [-w, -e, e, w], [0, shade, shade, 0], SHADE), lineMat(false));
    shadeMesh.renderOrder = 4; group.add(shadeMesh);
  }
  let cutMesh = null;
  if (cut) {
    const o = -(core / 2 + .004);
    cutMesh = new Mesh(strip(pts, [o - .0006, o + .0006], [1, 1], color), lineMat(false));
    cutMesh.material.opacity = .25; cutMesh.renderOrder = 6; group.add(cutMesh);
  }
  return { group, core: coreMesh, glow: glowMesh, cut: cutMesh, shade: shadeMesh };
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

// Glass tones (Kas asked 2026-12-04 why the glass has to be dark):
// - dark: the whole pane looks into the dark dimension (0.11.0).
// - smoke: light smoked glass; the room shows through a pale tint, with a
//   soft dark halo only round the portals and the reactor.
// - clear: clear glass like the pod wall; the dimension only shows inside
//   the portals and the reactor, with the same soft halos.
export const TONES = ['dark', 'smoke', 'clear'];

// Everything about the glass pane itself: the stencil mask, the dimension
// behind it, drifting sparks, halos (light tones) and a faint sheen on the
// front. hexes: [{x, y, r}] of the reactor and portals, for the halos.
// Returns {group, update(dt, t), setFade(f)}; setFade(0) clears the glass
// away for room games and setFade(1) brings it back.
export function glassPane(width, height, tone = 'dark', hexes = []) {
  const group = new Group(), light = tone !== 'dark';
  const c = outlineCorner(width, height);
  group.add(maskMesh(new ShapeGeometry(roundRect(new Shape(), width, height, c), 6), GLASS_REF, -110));
  // Where the dimension shows: the whole glass (dark, smoke) or only the
  // portals and the reactor (clear). Never inside the game window.
  const behind = obj => tone === 'clear' ? stencil(obj, GLASS_REF, LessStencilFunc, BEHIND) : stencil(obj, 0, NotEqualStencilFunc, BEHIND);

  // The dimension: a big plane far back, only seen through the glass. It is
  // very large so it still fills the glass when you look in steeply from the
  // side or from above (on 0.12 Kas saw its edge slide into view up close).
  const D = 1.0, VW = width + 10, VH = height + 10;
  const glowR = Math.max(.2 * (width + 4.2), .75 * width) / VW; // centre glow, as in 0.11
  const voidTex = canvasTex(512, 512, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * glowR);
    gr.addColorStop(0, 'rgba(18,44,58,1)'); gr.addColorStop(.6, 'rgba(8,22,32,1)'); gr.addColorStop(1, 'rgba(3,9,14,1)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
  const voidA = .94;
  const voidPlane = new Mesh(new PlaneGeometry(VW, VH), new MeshBasicMaterial({ map: voidTex, transparent: true, opacity: voidA, depthWrite: false, toneMapped: false }));
  voidPlane.position.z = -D; voidPlane.renderOrder = -20;
  // Smoked glass: the pale tint is ON the glass (a sheet the shape of the
  // pane, just behind the tubes), so it never slides about as you move;
  // only the portals and the reactor look into the dark.
  let tint = null;
  if (tone === 'smoke') {
    const tg = new ShapeGeometry(roundRect(new Shape(), width, height, c), 6), tuv = tg.attributes.uv;
    for (let i = 0; i < tuv.count; i++) tuv.setXY(i, tuv.getX(i) / width + .5, tuv.getY(i) / height + .5);
    tint = new Mesh(tg, new MeshBasicMaterial({
      map: canvasTex(512, 512, (g, w, h) => {
        const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * .75);
        gr.addColorStop(0, 'rgba(214,230,240,1)'); gr.addColorStop(1, 'rgba(176,198,214,1)');
        g.fillStyle = gr; g.fillRect(0, 0, w, h);
      }), transparent: true, opacity: .3, depthWrite: false, toneMapped: false,
    }));
    tint.position.z = -.0005; tint.renderOrder = 2;
    stencil(tint, GLASS_REF, EqualStencilFunc, BEHIND);
    stencil(voidPlane, GLASS_REF, LessStencilFunc, BEHIND);
    group.add(tint);
  } else behind(voidPlane);

  // Faint nebula clouds half way back: they slide against the glass edge as
  // you move your head, which is most of the feeling of depth.
  const nebTex = canvasTex(1024, 1024, (g, w, h) => {
    const blob = (x, y, r, col, a) => { const gr = g.createRadialGradient(x * w, y * h, 0, x * w, y * h, r * w); gr.addColorStop(0, `rgba(${col},${a})`); gr.addColorStop(1, `rgba(${col},0)`); g.fillStyle = gr; g.fillRect(0, 0, w, h); };
    for (const [x, y, r, col, a] of [[.3, .38, .3, '40,150,190', .35], [.7, .62, .28, '40,120,180', .3], [.55, .3, .2, '90,200,220', .22],
      [.22, .7, .22, '30,110,150', .25], [.78, .3, .18, '255,150,70', .12], [.45, .72, .16, '255,170,90', .1]]) blob(x, y, r, col, a);
  });
  const nebA = light ? .3 : .55;
  const nebula = new Mesh(new PlaneGeometry(width * 2.2, height * 2.2), new MeshBasicMaterial({ map: nebTex, transparent: true, opacity: nebA, depthWrite: false, blending: AdditiveBlending, toneMapped: false }));
  nebula.position.z = -.62; nebula.renderOrder = -19;
  behind(nebula);

  // Drifting sparks at all depths: cool specks and fewer warm ones.
  const specks = sparkField(width, height, 240, .0042, 0xd8f3ff, tone === 'smoke' ? .45 : .85, behind);
  const embers = sparkField(width, height, 70, .0075, SPARK, .9, behind);

  // Light tones: a smoked rim on the glass round each portal and the
  // reactor: dark at the tube, fading out over a few centimetres, in the
  // shape of the hex, so the neon keeps its contrast against the room and
  // the edge stays crisp.
  const halos = [];
  if (light) {
    for (const hx of hexes) {
      const w = Math.min(.04, hx.r * .24), a = tone === 'clear' ? .5 : .6;
      const m = new Mesh(strip(hexPoints(hx.r), [0, w * .35, w], [a, a * .55, 0], SHADE), lineMat(false));
      m.position.set(hx.x, hx.y, .0004); m.renderOrder = 3;
      stencil(m, GLASS_REF, EqualStencilFunc, BEHIND);
      halos.push(m); group.add(m);
    }
  }

  // A faint diagonal sheen on the front of the glass.
  const sheenGeo = new ShapeGeometry(roundRect(new Shape(), width, height, c), 6), uv = sheenGeo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / width + .5, uv.getY(i) / height + .5);
  const sheenA = tone === 'clear' ? .7 : 1;
  const sheen = new Mesh(sheenGeo, new MeshBasicMaterial({
    map: canvasTex(512, 256, (g, w, h) => {
      for (const [x0, wd, a] of [[.18, .16, .1], [.42, .05, .08], [.62, .1, .05]]) {
        const gr = g.createLinearGradient(w * x0, 0, w * (x0 + wd), 0);
        gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.5, `rgba(255,255,255,${a})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.save(); g.transform(1, 0, -.6, 1, h * .3, 0); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.restore();
      }
    }), transparent: true, opacity: sheenA, depthWrite: false, blending: AdditiveBlending, toneMapped: false,
  }));
  sheen.position.z = .002; sheen.renderOrder = 7;

  group.add(voidPlane, nebula, specks.points, embers.points, sheen);
  const base = [[voidPlane, voidA], [nebula, nebA], [sheen, sheenA], ...halos.map(h => [h, h.material.opacity]), ...(tint ? [[tint, .3]] : [])];
  let fade = 1;
  return {
    group, tone, voidPlane, tint, nebula, sheen, halos,
    update(dt, t) { if (fade > .01) { specks.update(dt, t, fade); embers.update(dt, t, fade); } },
    setFade(k) { fade = Math.max(0, Math.min(1, k)); for (const [m, a] of base) { m.material.opacity = a * fade; m.visible = fade > .01; } specks.points.visible = embers.points.visible = fade > .01; },
  };
}

// Points drifting slowly upwards behind the glass, twinkling. Spread wider
// with depth so the glass stays full when you look in from the side.
function sparkField(width, height, n, size, color, alpha, behind) {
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
  behind(points);
  return {
    points,
    update(dt, t, fade = 1) {
      const P = geo.attributes.position, C = geo.attributes.color;
      for (let i = 0; i < n; i++) {
        const s = info[i];
        let y = P.getY(i) + s.sp * dt; if (y > s.sy) y = -s.sy;
        P.setXY(i, P.getX(i) + Math.sin(t * .4 + s.ph) * .0015 * dt, y);
        C.setW(i, fade * s.a * (.55 + .45 * Math.sin(t * s.tw + s.ph)));
      }
      P.needsUpdate = true; C.needsUpdate = true;
    },
  };
}

// ---------- the reactor ----------
// A tunnel of neon hexes going deep behind the glass to a glowing core.
// screen: an empty group half way down the tunnel, kept for the short
// how-to-play animations the reactor will show later.
export function reactor(r, { shade = 0 } = {}) {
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
  const rim = neonHex(r, { core: .0045, glow: .024, shade });
  rim.group.position.z = .001;
  group.add(mask, inner, rim.group);
  return {
    group, mask, inner, rim, rings, lens, halo, screen, depth,
    // level: 0 asleep .. 1 awake (more when flaring). rise: where a band of
    // energy is in the tunnel, 1 at the core .. 0 at the opening (null: none).
    update(dt, t, level, rise = null) {
      const L = Math.max(0, level);
      for (const ring of rings) {
        const wave = .5 + .5 * Math.sin(t * 2.2 - ring.k * .8);
        const band = rise === null ? 0 : Math.exp(-Math.pow(ring.k / N - rise, 2) / .012);
        ring.core.material.opacity = Math.min(1, (.25 + .55 * wave) * L * (1 - .35 * ring.k / N) + band);
        ring.glow.material.opacity = (.12 + .4 * wave) * L * (1 - .3 * ring.k / N) + .9 * band;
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

// A game's portal. slot {x, y, r}; ref: its stencil value; shade: see neonHex.
export function portal(slot, game, ref, { shade = 0 } = {}) {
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
  // The tube's colours live on its materials (white vertex colours), so the
  // play system can turn it towards the game's colour when you reach for it.
  const neon = neonHex(r, { shade, color: 0xffffff, glowColor: 0xffffff });
  neon.core.material.color.set(NEON); neon.glow.material.color.set(NEON_GLOW); neon.cut.material.color.set(NEON);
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
export function emptySlot(slot, { shade = 0 } = {}) {
  const root = new Group(); root.position.set(slot.x, slot.y, .001);
  const n = neonHex(slot.r, { core: .0016, glow: .007, cut: false, shade: shade * .5 });
  n.core.material.opacity = .3; n.glow.material.opacity = .15;
  root.add(n.group);
  return { root, ring: n.core, halo: n.glow, slot };
}

// A conduit in the glass: one continuous neon tube from one hex's tube to
// the next (edge to edge, no gaps or end dots), so the reactor, the conduits
// and the portals read as one circuit. seg: {x0, y0, x1, y1}.
export function conduit(seg, { shade = 0 } = {}) {
  const pts = [{ x: seg.x0, y: seg.y0 }, { x: seg.x1, y: seg.y1 }];
  const group = new Group(); group.position.z = .0008;
  const core = new Mesh(strip(pts, [-.0011, .0011], [1, 1], NEON, false), lineMat(false));
  const glow = new Mesh(strip(pts, [-.01, 0, .01], [0, 1, 0], NEON_GLOW, false), lineMat(true));
  glow.renderOrder = 5; core.renderOrder = 6; group.add(glow, core);
  let shadeMesh = null;
  if (shade) { shadeMesh = new Mesh(strip(pts, [-.009, -.0027, .0027, .009], [0, shade, shade, 0], SHADE, false), lineMat(false)); shadeMesh.renderOrder = 4; group.add(shadeMesh); }
  return { group, core, glow, shade: shadeMesh, len: Math.hypot(seg.x1 - seg.x0, seg.y1 - seg.y0) };
}

// The energy wave that runs from the reactor to a portal when it opens.
// steps, in order: {line: {x0, y0, x1, y1}} along a conduit, {arc: {x, y, r},
// from, to} round a portal's tube on the way to the next conduit, and last
// {wrap: {x, y, r}, from} round the chosen portal's tube both ways at once.
// Every point knows how far along the wave (s, metres) it is; update() lights
// what the front has passed (fill) or what it has not yet drained (drain),
// and moves a bright head along the path. Returns {group, length, wrapAt
// (where the wrap round the portal starts), update}.
export function chargePath(steps, { tint = null } = {}) {
  const spine = [], pieces = [];        // spine: the head's path; pieces: [{pts, s}]
  let s0 = 0, wrapAt = 0;
  const push = (pts, closedS) => { pieces.push({ pts, s: closedS }); };
  const near = (pts, p) => { let bi = 0, bd = Infinity; pts.forEach((q, i) => { const d = Math.hypot(q.x - p.x, q.y - p.y); if (d < bd) { bd = d; bi = i; } }); return bi; };
  const ring = h => hexPoints(h.r).map(q => ({ x: q.x + h.x, y: q.y + h.y }));
  const walk = (pts, i0, steps, dir) => { const out = [pts[i0]]; for (let k = 1; k <= steps; k++) out.push(pts[(i0 + dir * k + pts.length * 4) % pts.length]); return out; };
  const along = (pts, start) => { const ss = [start]; for (let i = 1; i < pts.length; i++) ss.push(ss[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y)); return ss; };
  for (const st of steps) {
    if (st.line) {
      const pts = [{ x: st.line.x0, y: st.line.y0 }, { x: st.line.x1, y: st.line.y1 }], ss = along(pts, s0);
      push(pts, ss); pts.forEach((p, i) => spine.push({ ...p, s: ss[i] })); s0 = ss[1];
    } else if (st.arc) {
      const R = ring(st.arc), n = R.length, i0 = near(R, st.from), i1 = near(R, st.to);
      const ccw = (i1 - i0 + n) % n, dir = ccw <= n / 2 ? 1 : -1, cnt = dir > 0 ? ccw : n - ccw;
      const pts = [st.from, ...walk(R, i0, cnt, dir), st.to], ss = along(pts, s0);
      push(pts, ss); pts.forEach((p, i) => spine.push({ ...p, s: ss[i] })); s0 = ss[ss.length - 1];
    } else if (st.wrap) {
      const R = ring(st.wrap), n = R.length, i0 = near(R, st.from), half = Math.ceil(n / 2);
      wrapAt = s0;
      for (const dir of [1, -1]) { const pts = [st.from, ...walk(R, i0, half, dir)]; push(pts, along(pts, s0)); }
      const per = along([...R, R[0]], 0); s0 += per[per.length - 1] / 2;
    }
  }
  const length = s0;
  if (!wrapAt) wrapAt = length;
  const build = (offsets, alphas, color) => {
    const geos = pieces.map(pc => strip(pc.pts, offsets, alphas, color, false));
    const sv = []; pieces.forEach(pc => { for (let l = 0; l < offsets.length; l++) for (const x of pc.s) sv.push(x); });
    const base = []; pieces.forEach(pc => { for (let l = 0; l < offsets.length; l++) for (let i = 0; i < pc.pts.length; i++) base.push(alphas[l]); });
    const geo = joinStrips(geos);
    return { geo, sv: new Float32Array(sv), base: new Float32Array(base) };
  };
  const C = build([-.0016, .0016], [1, 1], 0xffffff), G = build([-.016, 0, .016], [0, 1, 0], NEON_GLOW);
  // tint: the game's colour. The energy leaves the reactor cyan and takes on
  // the colour of the world it is going to as it nears the portal.
  if (tint !== null) {
    const tc = new Color(tint), a = new Color(), from = wrapAt * .35, span = Math.max(1e-3, wrapAt * .65);
    for (const [B, base, mix] of [[C, new Color(0xffffff), .45], [G, new Color(NEON_GLOW), 1]]) {
      const col = B.geo.attributes.color;
      for (let i = 0; i < B.sv.length; i++) {
        let f = Math.min(1, Math.max(0, (B.sv[i] - from) / span)); f = f * f * (3 - 2 * f);
        a.copy(base).lerp(tc, f * mix); col.setXYZ(i, a.r, a.g, a.b);
      }
    }
  }
  const core = new Mesh(C.geo, lineMat(false)), glow = new Mesh(G.geo, lineMat(true));
  core.renderOrder = 8; glow.renderOrder = 7;
  const head = new Mesh(new PlaneGeometry(.05, .05), new MeshBasicMaterial({ map: textures().glow, color: 0xdff8ff, transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false }));
  head.renderOrder = 9;
  const group = new Group(); group.position.z = .0012; group.add(glow, core, head);
  const set = (B, mesh, alphaAt) => { const col = mesh.geometry.attributes.color; for (let i = 0; i < B.sv.length; i++) col.setW(i, B.base[i] * alphaAt(B.sv[i])); col.needsUpdate = true; };
  const headAt = sAt => {
    if (!spine.length || sAt < 0 || sAt > spine[spine.length - 1].s) return null;
    let i = 1; while (i < spine.length - 1 && spine[i].s < sAt) i++;
    const a = spine[i - 1], b = spine[i], f = b.s > a.s ? (sAt - a.s) / (b.s - a.s) : 0;
    return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
  };
  return {
    group, length, wrapAt,
    // mode 'fill': lit behind the front; 'drain': lit ahead of the front
    // (the energy pulls back towards s = 0); 'pulse': only a short glow
    // round the front. k scales everything; headK the head's brightness.
    update(front, mode, k = 1, headK = 1) {
      const soft = .012;
      const alphaAt = mode === 'fill' ? x => Math.min(1, Math.max(0, (front - x) / soft)) * (.75 + .6 * Math.exp(-Math.abs(front - x) / .02))
        : mode === 'drain' ? x => Math.min(1, Math.max(0, (front - x) / soft))
        : x => Math.exp(-Math.abs(front - x) / .015) * .6;
      group.visible = k > .01;
      if (!group.visible) return;
      set(C, core, x => k * alphaAt(x)); set(G, glow, x => k * alphaAt(x));
      const h = headAt(front);
      head.visible = !!h && headK > .01;
      if (h) { head.position.set(h.x, h.y, .001); head.material.opacity = k * headK; }
    },
  };
}

// ---------- the launch (0.14) ----------
// The chosen portal lifts out of the glass towards you. The play system
// moves the portal itself (its tube, window and world); this is what stays
// behind: a ghost hex in the glass and six neon edges joining it to the
// lifted tube, so the portal reads as a glowing hex box pushed out of the
// wall.
export function liftFrame(r) {
  const group = new Group();
  const back = neonHex(r, { core: .002, glow: .01, cut: false, color: 0xffffff, glowColor: 0xffffff });
  back.group.position.z = .001; group.add(back.group);
  const dirs = []; for (let k = 0; k < 6; k++) dirs.push([Math.cos(k * Math.PI / 3), Math.sin(k * Math.PI / 3)]);
  // Each edge is two crossed ribbons (radial and tangential), so it keeps
  // its width from any side. Positions are rewritten every frame.
  const ribbons = (offs, alphas) => {
    const n = 6 * 2 * offs.length * 2, col = new Float32Array(n * 4), idx = [];
    let v = 0;
    for (let e = 0; e < 12; e++) {
      const b = v;
      for (let o = 0; o < offs.length; o++) for (let end = 0; end < 2; end++) col.set([1, 1, 1, alphas[o]], 4 * v++);
      for (let o = 0; o < offs.length - 1; o++) { const a = b + 2 * o; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); }
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(new Float32Array(n * 3), 3)); geo.setAttribute('color', new BufferAttribute(col, 4)); geo.setIndex(idx);
    return geo;
  };
  const gOffs = [-.008, 0, .008], cOffs = [-.0012, .0012];
  const glow = new Mesh(ribbons(gOffs, [0, 1, 0]), lineMat(true)), core = new Mesh(ribbons(cOffs, [1, 1]), lineMat(false));
  glow.renderOrder = 5; core.renderOrder = 6; glow.frustumCulled = core.frustumCulled = false;
  group.add(glow, core);
  const place = (mesh, offs, z, rf) => {
    const P = mesh.geometry.attributes.position; let v = 0;
    for (const [dx, dy] of dirs) for (let c = 0; c < 2; c++) {
      const ux = c ? -dy : dx, uy = c ? dx : dy;
      for (const o of offs) for (let end = 0; end < 2; end++) {
        const rr = (end ? rf : r) * .975;
        P.setXYZ(v++, dx * rr + ux * o, dy * rr + uy * o, end ? z : 0);
      }
    }
    P.needsUpdate = true;
  };
  const white = new Color(0xffffff), tmp = new Color();
  return {
    group,
    // z: how far the front tube has come out; rf: its radius now; color:
    // the game's colour; a: brightness (0 hides it).
    set(z, rf, color, a) {
      group.visible = a > .01;
      if (!group.visible) return;
      glow.visible = core.visible = z > .003;
      if (glow.visible) { place(glow, gOffs, z, rf); place(core, cOffs, z, rf); }
      tmp.copy(white).lerp(color, .5);
      core.material.color.copy(tmp); back.core.material.color.copy(tmp);
      glow.material.color.copy(color); back.glow.material.color.copy(color);
      core.material.opacity = Math.min(1, a); glow.material.opacity = .7 * a;
      back.core.material.opacity = .8 * Math.min(1, a); back.glow.material.opacity = .6 * a;
    },
  };
}

// The honeycomb a wall game unfolds through: hex tiles covering the wall,
// centred on the opened portal. Each tile is a stencil mask (WINDOW_REF)
// the running game is drawn through, hinged on its side towards the
// portal: closed, it stands folded up out of the glass; opening, it swings
// down flat, so the game unfolds outwards tile by tile. Each tile has a
// neon rim in the game's colour that flashes as it lands.
// The masks only write on the glass (where the low stencil bits are set),
// and the rims only draw on the glass, so nothing spills past the wall.
export function honeycomb(width, height, cx, cy, rT, color) {
  const tiles = [], dx = 1.5 * rT, dy = Math.sqrt(3) * rT;
  const i0 = Math.floor((-width / 2 - rT - cx) / dx), i1 = Math.ceil((width / 2 + rT - cx) / dx);
  for (let i = i0; i <= i1; i++) {
    const x = cx + i * dx, off = (i & 1) ? dy / 2 : 0;
    if (Math.abs(x) > width / 2 + rT) continue;
    const j0 = Math.floor((-height / 2 - rT - cy - off) / dy), j1 = Math.ceil((height / 2 + rT - cy - off) / dy);
    for (let j = j0; j <= j1; j++) {
      const y = cy + off + j * dy;
      if (Math.abs(y) > height / 2 + rT) continue;
      const d = Math.hypot(x - cx, y - cy);
      tiles.push({ x, y, d, ux: d > 1e-6 ? (x - cx) / d : 1, uy: d > 1e-6 ? (y - cy) / d : 0, e: 0 });
    }
  }
  const n = tiles.length, group = new Group();
  const masks = new InstancedMesh(new ShapeGeometry(hexShape(rT * 1.025), 6), new MeshBasicMaterial({
    colorWrite: false, depthWrite: false, depthTest: false,
    stencilWrite: true, stencilRef: WINDOW_REF, stencilFunc: LessStencilFunc, stencilFuncMask: BEHIND,
    stencilFail: KeepStencilOp, stencilZFail: ReplaceStencilOp, stencilZPass: ReplaceStencilOp,
  }), n);
  masks.renderOrder = -90;
  const pts = hexPoints(rT * .985);
  const rimGeo = joinStrips([strip(pts, [-.007, 0, .007], [0, .6, 0], 0xffffff), strip(pts, [-.0013, .0013], [1, 1], 0xffffff)]);
  const rims = stencil(new InstancedMesh(rimGeo, lineMat(true), n), 0, NotEqualStencilFunc);
  rims.renderOrder = 10; rims.position.z = .004;
  masks.frustumCulled = rims.frustumCulled = false;
  const zero = new Matrix4().makeScale(0, 0, 0), black = new Color(0);
  for (let i = 0; i < n; i++) { masks.setMatrixAt(i, zero); rims.setMatrixAt(i, zero); rims.setColorAt(i, black); }
  group.add(masks, rims);
  const m = new Matrix4(), t = new Matrix4(), axis = new Vector3(), c = new Color(color), lit = new Color(0xffffff).lerp(c, .85), tmp = new Color();
  const apothem = rT * Math.sqrt(3) / 2;
  return {
    group, tiles, dmax: tiles.reduce((a, q) => Math.max(a, q.d), 0),
    // e: 0 folded up (hidden) .. 1 flat open (may overshoot a little);
    // rim: brightness of its neon edge.
    set(i, e, rim) {
      const q = tiles[i]; q.e = e;
      if (e <= .001) { masks.setMatrixAt(i, zero); rims.setMatrixAt(i, zero); return; }
      if (q.d < 1e-6) m.makeTranslation(q.x, q.y, 0).multiply(t.makeScale(e, e, 1));
      else {
        // Hinge on the inner edge; folded, the tile stands out towards you
        // and leans back over the portal.
        m.makeRotationAxis(axis.set(-q.uy, q.ux, 0), -(1 - e) * 1.75);
        m.multiply(t.makeTranslation(q.ux * apothem, q.uy * apothem, 0));
        m.premultiply(t.makeTranslation(q.x - q.ux * apothem, q.y - q.uy * apothem, 0));
      }
      masks.setMatrixAt(i, m); rims.setMatrixAt(i, m);
      rims.setColorAt(i, tmp.copy(lit).multiplyScalar(Math.max(0, rim)));
    },
    commit() { masks.instanceMatrix.needsUpdate = true; rims.instanceMatrix.needsUpdate = true; if (rims.instanceColor) rims.instanceColor.needsUpdate = true; },
  };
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

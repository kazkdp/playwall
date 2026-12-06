// Easter Egg encounters from the sky: garden butterflies, a little
// woodland bird and a mini rain cloud.
import {
  Group, Mesh, Shape, ShapeGeometry, ExtrudeGeometry, LatheGeometry, SphereGeometry, CapsuleGeometry, ConeGeometry, TubeGeometry,
  QuadraticBezierCurve3, MeshStandardMaterial, Color, Vector2, Vector3, Quaternion, Matrix4, DoubleSide,
} from '@iwsdk/core';
import { canvasTex, sfx } from '../../games/kit.js';
import { part, build, glowSprite, toyMaterial, PAL, mover, pool, rand, smooth, clamp } from './kit.js';

const _v = new Vector3(), _q = new Quaternion(), _m = new Matrix4(), _y = new Vector3(0, 1, 0);

// ---------- garden butterflies ----------
// Three butterflies (~7 cm across): scalloped double wings (a forewing and a
// rounder hindwing on each side, cut as real shapes), painted in layered
// bands with soft dark edges, white edge dots and fine veins; a slim body,
// curled antennae. Light, bouncy, uneven flight; now and then one slows
// down and hovers by the edge of the wall before darting away.
// The right wing's outline, one list for the 3D shape and the painting.
const WING = [
  ['m', .0012, .004],
  ['c', .012, .02, .026, .034, .034, .028], ['c', .04, .023, .039, .012, .033, .0065], // forewing, scalloped tip
  ['c', .029, .004, .025, .004, .021, .002], ['c', .027, -.002, .031, -.012, .026, -.021], // hindwing lobe
  ['c', .022, -.028, .012, -.028, .007, -.022], ['c', .004, -.016, .002, -.01, .0012, -.004],
];
const WX = .042, WY0 = -.031, WY = .066;
function wingShape(s) {
  const sh = new Shape();
  for (const [k, ...a] of WING) {
    const p = a.map((v, i) => i % 2 ? v : v * s);
    if (k === 'm') sh.moveTo(...p); else sh.bezierCurveTo(...p);
  }
  const g = new ShapeGeometry(sh, 14);
  const P = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < P.count; i++) uv.setXY(i, Math.abs(P.getX(i)) / WX, (P.getY(i) - WY0) / WY);
  return g.rotateX(Math.PI / 2); // flat; forewings to the front (+z)
}
function wingPaint(inner, outer, edge, dots) {
  return canvasTex(256, 256, (g, w, h) => {
    const X0 = x => x / WX * w, Y0 = y => (1 - (y - WY0) / WY) * h;
    const path = () => { g.beginPath(); for (const [k, ...a] of WING) { const p = a.map((v, i) => i % 2 ? Y0(v) : X0(v)); if (k === 'm') g.moveTo(...p); else g.bezierCurveTo(...p); } g.closePath(); };
    path(); g.save(); g.clip();
    const gr = g.createRadialGradient(X0(0), Y0(0), 4, X0(0), Y0(0), w * .95);
    gr.addColorStop(0, inner); gr.addColorStop(.55, outer); gr.addColorStop(1, outer);
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    // layered bands following the wing's curve
    g.globalAlpha = .28; g.strokeStyle = edge; g.lineWidth = 7;
    for (const r of [.5, .68]) { g.beginPath(); g.arc(X0(0), Y0(.002), w * r, -1.3, 1.3); g.stroke(); }
    // fine veins
    g.globalAlpha = .45; g.lineWidth = 2.2;
    for (const [x, y] of [[.034, .028], [.036, .012], [.026, .03], [.028, -.016], [.018, -.026], [.032, .02]]) { g.beginPath(); g.moveTo(X0(.002), Y0(0)); g.quadraticCurveTo(X0(x * .5), Y0(y * .7), X0(x), Y0(y)); g.stroke(); }
    // soft dark edge with white dots
    g.globalAlpha = 1; path(); g.lineWidth = 26; g.strokeStyle = edge; g.stroke();
    g.fillStyle = dots;
    for (const [x, y] of [[.033, .022], [.036, .015], [.03, .028], [.026, -.015], [.022, -.022], [.015, -.025], [.029, -.008], [.035, .008]]) { g.beginPath(); g.arc(X0(x), Y0(y), 3.4, 0, 7); g.fill(); }
    g.restore();
  });
}
const BUTTERFLIES = [
  { inner: '#ffd98a', outer: '#ff9a3d', edge: '#3a2a2e', dots: '#fff6e6' },  // monarch
  { inner: '#d8f0ff', outer: '#a48be0', edge: '#2e3560', dots: '#ffffff' },  // pastel blue
  { inner: '#fff0e0', outer: '#f2a1b8', edge: '#6b3048', dots: '#fff3df' },  // rose
];
export function butterflies(group) {
  const bodyMat = toyMaterial({ rough: .6 });
  const R = wingShape(1), L = wingShape(-1);
  const bodyGeo = build([
    part(new CapsuleGeometry(.0024, .02, 4, 10).rotateX(Math.PI / 2), PAL.ink, { p: [0, 0, -.004], paint: (c, x, y, z) => { if (Math.sin(z * 900) > .4) c.multiplyScalar(1.6); } }),
    part(new SphereGeometry(.0032, 10, 8), PAL.ink, { p: [0, .0005, .0105] }),
    ...[1, -1].flatMap(s => {
      const curve = new QuadraticBezierCurve3(new Vector3(s * .001, .002, .012), new Vector3(s * .006, .012, .02), new Vector3(s * .009, .011, .027));
      return [part(new TubeGeometry(curve, 8, .00045, 4), PAL.ink), part(new SphereGeometry(.0011, 6, 4), PAL.gold, { p: [s * .009, .011, .027] })];
    }),
  ]);
  const flies = BUTTERFLIES.map((B, i) => {
    const root = new Group(); group.add(root);
    root.add(new Mesh(bodyGeo, bodyMat));
    const mat = new MeshStandardMaterial({ map: wingPaint(B.inner, B.outer, B.edge, B.dots), alphaTest: .5, side: DoubleSide, roughness: .65 });
    const rw = new Mesh(R, mat), lw = new Mesh(L, mat);
    root.add(rw, lw);
    const M = mover({ speed: .1, turn: 2.6, bank: .35, wander: [1, 2.2], pitch: .5 });
    return { root, rw, lw, M, ph: i * 2.1, hover: 0, hoverAt: null, spot: new Vector3(), flap: 0 };
  });
  let hoverT = 4;
  return {
    movers: flies.map(f => f.M), anchors: flies.map(f => ({ obj: f.root, size: .04 })),
    update(dt, t, E) {
      hoverT -= dt;
      if (hoverT <= 0) {
        hoverT = rand(5, 8);
        const f = flies[Math.floor(Math.random() * flies.length)];
        if (f.M.phase === 'roam') {
          const s = Math.random() < .5 ? -1 : 1;
          f.hoverAt = f.spot.set(s * (E.w / 2 + rand(.02, .08)), rand(-E.h / 2 + .08, E.h / 2 - .05), rand(.08, .16));
          f.M.target.copy(f.hoverAt); f.M.retarget = 9; f.hover = 0;
        }
      }
      for (const f of flies) {
        const M = f.M;
        let slow = 0;
        if (f.hoverAt && M.phase === 'roam') {
          M.target.copy(f.hoverAt);
          if (M.pos.distanceTo(f.hoverAt) < .05) f.hover += dt;
          slow = smooth(f.hover / .4);
          if (f.hover > 2.6) { f.hoverAt = null; f.hover = 0; M.pick(E); M.mul = 2.6; } // dart away
        } else if (f.hoverAt) f.hoverAt = null;
        M.mul += ((1 - .9 * slow) - M.mul) * Math.min(1, dt * (M.mul > 1.2 ? 1.2 : 4));
        M.step(dt, E); M.place(f.root);
        // bouncy, uneven: a hop up with every few beats
        f.root.position.y += .012 * Math.abs(Math.sin(t * 3.1 + f.ph)) * (1 - slow);
        const rate = (16 + 6 * Math.sin(t * .7 + f.ph)) * (1 - .55 * slow);
        f.flap += dt * rate;
        const a = .25 + 1.05 * Math.pow(Math.abs(Math.sin(f.flap)), .7);
        f.rw.rotation.z = a; f.lw.rotation.z = -a;
      }
    },
    dispose() {},
  };
}

// ---------- a little woodland bird ----------
// A plump bird (~9 cm long): teal back, soft cream belly, peach cheeks, a
// tucked golden beak, glossy eyes, fanned tail, swept wings with tapered
// feather tips. Swoops in wide joyful arcs: 3-4 quick flaps to climb, then
// a long banking glide with its wings spread flat.
export function bird(group) {
  const mat = toyMaterial({ rough: .55 }), root = new Group(); group.add(root);
  const back = new Color(PAL.teal), deep = new Color(PAL.tealDeep), cream = new Color(PAL.cream);
  const prof = [];
  for (let i = 0; i <= 22; i++) {
    const a = i / 22, f = a < .55 ? .5 * a / .55 : .5 + .5 * (a - .55) / .45;
    prof.push(new Vector2(Math.max(.0005, .024 * Math.pow(Math.sin(Math.PI * f), .75)), -.042 + a * .078));
  }
  const body = new LatheGeometry(prof, 24).rotateX(Math.PI / 2).scale(.92, 1, 1);
  const tailShape = new Shape();
  tailShape.moveTo(-.006, 0);
  for (let i = 0; i <= 5; i++) { const a = -.55 + i * .22, x = Math.sin(a) * .032, y = -Math.cos(a) * .032; tailShape.quadraticCurveTo(x * .85 - .003, y * .85, x, y); }
  tailShape.lineTo(.006, 0); tailShape.lineTo(-.006, 0);
  const tail = new ExtrudeGeometry(tailShape, { depth: .002, bevelEnabled: true, bevelThickness: .001, bevelSize: .001, bevelSegments: 1, curveSegments: 6 });
  tail.translate(0, 0, -.001).rotateX(Math.PI / 2).rotateX(-.25);
  root.add(new Mesh(build([
    part(body, 0xffffff, { shade: .25, paint: (c, x, y, z) => c.copy(back).lerp(deep, smooth((y - .012) / .012) * .3).lerp(cream, smooth((-y + .002) / .012) * smooth((z + .025) / .03)) }),
    part(new SphereGeometry(.0185, 18, 14), 0xffffff, { p: [0, .012, .03], paint: (c, x, y, z) => c.copy(back).lerp(cream, smooth((-y + .006) / .01) * .9) }),
    part(new SphereGeometry(.0052, 10, 8), PAL.peach, { p: [.0125, .0075, .038], s: [.35, .8, 1], shade: 0 }),
    part(new SphereGeometry(.0052, 10, 8), PAL.peach, { p: [-.0125, .0075, .038], s: [.35, .8, 1], shade: 0 }),
    part(new ConeGeometry(.0042, .011, 12).rotateX(Math.PI / 2), PAL.gold, { p: [0, .0095, .051], r: [.22, 0, 0], shade: .15 }),
    part(new SphereGeometry(.0029, 10, 8), PAL.ink, { p: [.0118, .0158, .0405], shade: 0 }),
    part(new SphereGeometry(.0029, 10, 8), PAL.ink, { p: [-.0118, .0158, .0405], shade: 0 }),
    part(new SphereGeometry(.0009, 6, 4), 0xffffff, { p: [.0138, .0172, .0425], shade: 0 }),
    part(new SphereGeometry(.0009, 6, 4), 0xffffff, { p: [-.0138, .0172, .0425], shade: 0 }),
    part(tail, 0xffffff, { p: [0, .006, -.038], paint: (c, x, y, z) => c.copy(deep).lerp(back, smooth((z + .055) / .02)) }),
  ]), mat));
  // wings: tapered, the trailing edge cut into feathers
  const wingGeo = s => {
    const w = new Shape(); w.moveTo(0, .013);
    w.bezierCurveTo(s * .025, .016, s * .05, .008, s * .068, -.006);
    for (let i = 0; i < 5; i++) { const x0 = s * (.068 - i * .013), x1 = s * (.068 - (i + 1) * .013); w.quadraticCurveTo((x0 + x1) / 2, -.02 + i * .0012, x1, -.012 + i * .0004); }
    w.lineTo(0, -.012); w.lineTo(0, .013);
    const g = new ExtrudeGeometry(w, { depth: .0025, bevelEnabled: true, bevelThickness: .001, bevelSize: .001, bevelSegments: 1, curveSegments: 8 });
    g.translate(0, 0, -.00125).rotateX(Math.PI / 2);
    return build([part(g, 0xffffff, { shade: .3, paint: (c, x, y, z) => c.copy(back).lerp(deep, smooth((Math.abs(x) - .03) / .035)).lerp(cream, z < -.006 && Math.abs(x) < .03 ? .45 : 0) })]);
  };
  const wings = [1, -1].map(s => { const p = new Group(); p.position.set(s * .016, .013, .004); p.add(new Mesh(wingGeo(s), mat)); root.add(p); return { p, s }; });
  const M = mover({ speed: .3, turn: .95, bank: 1.15, wander: [2, 3.5], pitch: .8 });
  let mode = 'flap', left = 4, beat = 0, glideT = 0, ang = 0, chirpT = 3;
  return {
    movers: [M], anchors: [{ obj: root, size: .06 }],
    update(dt, t, E) {
      if (mode === 'flap') {
        beat += dt * 7.5 * Math.PI * 2;
        if (beat >= Math.PI * 2) { beat -= Math.PI * 2; if (--left <= 0) { mode = 'glide'; glideT = rand(1.2, 1.9); } }
        ang = .2 + .95 * Math.sin(beat);
        M.mul = 1.12; M.dir.y += dt * .5;
      } else {
        glideT -= dt;
        ang += (.06 + .03 * Math.sin(t * 3) - ang) * Math.min(1, dt * 8);
        M.mul = .92; M.dir.y -= dt * .12;
        if (glideT <= 0) { mode = 'flap'; left = 3 + Math.floor(Math.random() * 2); beat = 0; }
      }
      M.dir.normalize();
      M.step(dt, E); M.place(root);
      root.position.y += .004 * Math.sin(beat);
      for (const w of wings) { w.p.rotation.z = w.s * ang; w.p.rotation.y = w.s * (mode === 'flap' ? -.25 * Math.cos(beat) : .1); }
      chirpT -= dt;
      if (chirpT <= 0 && M.k > .9) { chirpT = rand(4, 8); [0, .09, .2].forEach((a, i) => sfx.tone({ type: 'sine', at: a, f: 2400 + i * 300, f2: 3100 + i * 200, d: .06, peak: .012 })); }
    },
    dispose() {},
  };
}

// ---------- a mini rain cloud ----------
// A storybook cloud (~22 cm wide): nine soft warm-white puffs of different
// sizes, flattened underneath. It pootles about, dropping little glossy
// sky-blue drops that shrink away before they reach the floor; every 8-10 s
// it glows warm inside and flashes a tiny golden zigzag of lightning.
export function rainCloud(group) {
  const root = new Group(); group.add(root);
  const mat = toyMaterial({ rough: .95 }); mat.emissive = new Color(0xffc777); mat.emissiveIntensity = 0;
  const puffs = [[0, 0, 0, .05], [.055, -.005, .005, .038], [-.055, -.008, 0, .036], [.025, .03, -.004, .035], [-.024, .028, .008, .032], [.092, -.012, -.004, .026], [-.09, -.014, .006, .024], [.004, .012, .036, .03], [-.01, .006, -.036, .03]];
  const warm = new Color(0xfffaf2), under = new Color(0xe4e0ee);
  const geo = build(puffs.map(([x, y, z, r]) => part(new SphereGeometry(r, 20, 14), 0xffffff, { p: [x, y, z], shade: .15, paint: (c, px, py) => c.copy(warm).lerp(under, smooth((-py - .005) / .02)) })));
  const P = geo.attributes.position, N = geo.attributes.normal, FLAT = -.019;
  for (let i = 0; i < P.count; i++) {
    const y = P.getY(i);
    if (y < FLAT) { P.setY(i, FLAT + (y - FLAT) * .22); N.setXYZ(i, N.getX(i) * .4, -1, N.getZ(i) * .4); }
  }
  for (let i = 0; i < N.count; i++) { _v.fromBufferAttribute(N, i).normalize(); N.setXYZ(i, _v.x, _v.y, _v.z); }
  const cloud = new Mesh(geo, mat); root.add(cloud);
  const inner = glowSprite(0xffd28a, .22, 0); inner.position.y = .005; root.add(inner);
  // lightning: a little extruded golden zigzag, always turned to you
  const zig = new Shape(); [[-.004, 0], [.009, 0], [.003, -.016], [.013, -.016], [-.006, -.046], [-.001, -.024], [-.01, -.024], [-.004, 0]].forEach(([x, y], i) => i ? zig.lineTo(x, y) : zig.moveTo(x, y));
  const bolt = new Mesh(new ExtrudeGeometry(zig, { depth: .003, bevelEnabled: true, bevelThickness: .001, bevelSize: .0008, bevelSegments: 1 }),
    new MeshStandardMaterial({ color: PAL.gold, emissive: PAL.amber, emissiveIntensity: 1.4, roughness: .3, metalness: .3 }));
  const boltGlow = glowSprite(0xffd36b, .09, 0);
  const boltG = new Group(); boltG.add(bolt, boltGlow); boltG.visible = false; boltGlow.position.set(0, -.02, 0); group.add(boltG);
  // rain: glossy drops
  const dprof = []; for (let i = 0; i <= 12; i++) { const a = i / 12; dprof.push(new Vector2(Math.max(.0001, .62 * Math.sin(Math.PI * Math.pow(a, .65)) * (1 - .35 * a)), -1 + 2.1 * a)); }
  const drops = pool(group, new LatheGeometry(dprof, 10), new MeshStandardMaterial({ color: 0x86c9f2, roughness: .06, metalness: .15, emissive: 0x2a6fa8, emissiveIntensity: .25 }), 40, {
    curve: u => (u < .08 ? u / .08 : 1) * Math.pow(1 - u, .6), grav: .9,
  });
  const M = mover({ speed: .06, turn: .5, bank: 0, upright: true, prefer: 'up', wander: [4, 7] });
  let rainT = 0, flashT = rand(4, 6), flash = -1, glow = 0;
  return {
    movers: [M], anchors: [{ obj: root, size: .16 }],
    update(dt, t, E) {
      M.step(dt, E); M.place(root);
      root.scale.multiplyScalar(1 + .025 * Math.sin(t * 1.3));
      root.quaternion.setFromAxisAngle(_v.set(0, 1, 0), Math.sin(t * .15) * .6);
      if (M.k > .9) {
        rainT -= dt;
        while (rainT <= 0) {
          rainT += .11;
          const a = Math.random() * 6.3, r = Math.sqrt(Math.random()) * .07;
          drops.emit(M.pos.x + Math.cos(a) * r, M.pos.y - .02, M.pos.z + Math.sin(a) * r * .6, 0, -.12, 0, rand(.7, .95), .0055);
        }
      }
      drops.update(dt);
      flashT -= dt;
      if (flashT <= 0 && M.k > .9) {
        flashT = rand(8, 10); flash = 0;
        sfx.noise({ type: 'lowpass', f: 220, f2: 90, a: .05, d: .9, peak: .03 });
        sfx.tone({ type: 'triangle', at: .02, f: 1318.5, d: .12, peak: .015 });
      }
      if (flash >= 0) {
        flash += dt;
        const on = (flash < .08) || (flash > .13 && flash < .36);
        boltG.visible = on;
        if (on) {
          boltG.position.set(M.pos.x + .01, M.pos.y - .028, M.pos.z);
          if (E.eye) boltG.quaternion.setFromRotationMatrix(_m.lookAt(E.eye, boltG.position, _y)); // faces you (wall coordinates)
          boltG.scale.setScalar(M.k); boltGlow.material.opacity = .6;
        }
        glow = Math.max(glow, flash < .4 ? 1 : 0);
        if (flash > .5) flash = -1;
      }
      glow = Math.max(0, glow - dt * 1.6);
      mat.emissiveIntensity = .45 * glow; inner.material.opacity = .5 * glow;
    },
    dispose() { drops.dispose(); },
  };
}

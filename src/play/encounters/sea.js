// Easter Egg encounters from the sea: the Sky Whale, a school of tiny fish
// and glowing jellyfish. The living room becomes underwater for a while.
// Shapes are sculpted (lathed bodies, bevelled extruded fins and flukes,
// bent each frame where they flex), painted with vertex colours and lit
// by the SDK (scene IBL + key light) with a warm rim (toyMaterial).
import {
  Group, Mesh, InstancedMesh, Shape, ExtrudeGeometry, ShapeGeometry, LatheGeometry, SphereGeometry, IcosahedronGeometry,
  MeshStandardMaterial, MeshPhysicalMaterial, Color, Vector2, Vector3, Quaternion, Matrix4, DoubleSide,
} from '@iwsdk/core';
import { sfx } from '../../games/kit.js';
import { part, build, mesh, glowSprite, toyMaterial, PAL, mover, trail, pool, rest, rand, smooth, clamp } from './kit.js';

const _v = new Vector3(), _w = new Vector3(), _q = new Quaternion(), _m = new Matrix4(), _s = new Vector3(), _c = new Color();
const Y = new Vector3(0, 1, 0);

// A bevelled, extruded flat shape (fins, flukes), centred on its thickness
// and laid flat (shape x -> x, shape y -> z), so it lies in the x-z plane.
function slab(shape, depth, bevel, flat = true) {
  const g = new ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 10 });
  g.translate(0, 0, -depth / 2);
  if (flat) g.rotateX(Math.PI / 2);
  return g;
}

// ---------- the Sky Whale ----------
// A gentle humpback, ~42 cm long: ocean-blue back, warm cream belly with
// curved grooves, long swept pectoral fins, small glossy eyes, a fluke on
// a hinge. Swims in slow motion across the top of the room, its body
// flexing up and down with the beat of its tail, now and then breathing
// out a few pearly bubbles that drift up and pop.
export function whale(group) {
  const root = new Group(); group.add(root);
  const L = .42, mat = toyMaterial({ rough: .45 });
  const prof = [];
  for (let i = 0; i <= 34; i++) {
    const a = i / 34; // 0 tail .. 1 nose
    const f = a < .62 ? .5 * a / .62 : .5 + .5 * (a - .62) / .38;
    let r = .074 * Math.pow(Math.sin(Math.PI * f), .75);
    r = Math.max(r, .011 * (1 - a));
    prof.push(new Vector2(Math.max(.0005, r), -L * .48 + a * L));
  }
  const body = new LatheGeometry(prof, 30).rotateX(Math.PI / 2); // nose along +z
  body.scale(1, .82, 1);
  const top = new Color(PAL.ocean), deep = new Color(PAL.oceanDeep), cream = new Color(PAL.cream), groove = new Color(0xe9d6bb);
  const bodyGeo = build([part(body, 0xffffff, { shade: .22, paint: (c, x, y, z) => {
    const belly = smooth((-y + .006) / .022);
    c.copy(top).lerp(deep, smooth((y - .03) / .03) * .5).lerp(cream, belly);
    // throat grooves: thin curved lines along the front of the belly
    if (belly > .5 && z > -.02 && Math.abs(Math.sin(x * 260 + z * z * 40)) > .82) c.lerp(groove, .8);
    // a soft mouth line
    if (z > .1 && Math.abs(y + .004 - (z - .1) * .12) < .0025 && Math.abs(x) > .03) c.lerp(deep, .55);
  } })]);
  const bodyMesh = new Mesh(bodyGeo, mat); root.add(bodyMesh);
  const R0 = rest(bodyGeo);
  // eyes: small, dark, glossy, with a catch-light
  const eyeMat = new MeshStandardMaterial({ color: 0x1d1820, roughness: .12, metalness: .1 });
  const eyes = new Mesh(build([
    part(new SphereGeometry(.0065, 12, 8), 0xffffff, { p: [.051, -.006, .135], shade: 0 }),
    part(new SphereGeometry(.0065, 12, 8), 0xffffff, { p: [-.051, -.006, .135], shade: 0 }),
  ]), eyeMat);
  const glint = new Mesh(build([
    part(new SphereGeometry(.0018, 6, 4), 0xffffff, { p: [.0565, -.003, .139], shade: 0 }),
    part(new SphereGeometry(.0018, 6, 4), 0xffffff, { p: [-.0565, -.003, .139], shade: 0 }),
  ]), new MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: .8 }));
  root.add(eyes, glint);
  // pectoral fins: long, swept back, white-edged like a humpback's
  const finShape = s => { const p = new Shape(); p.moveTo(0, .012); p.bezierCurveTo(s * .05, .01, s * .1, -.03, s * .13, -.075); p.bezierCurveTo(s * .115, -.07, s * .06, -.03, 0, -.012); p.lineTo(0, .012); return p; };
  const fins = [1, -1].map(s => {
    const piv = new Group(); piv.position.set(s * .055, -.025, .07);
    const g = slab(finShape(s), .004, .002);
    piv.add(new Mesh(build([part(g, 0xffffff, { shade: .25, paint: (c, x) => c.copy(top).lerp(cream, smooth((Math.abs(x) - .06) / .06)) })]), mat));
    root.add(piv); return { piv, s };
  });
  // dorsal hump and fin
  const dorsal = new Shape(); dorsal.moveTo(-.02, 0); dorsal.quadraticCurveTo(.005, .004, .012, .022); dorsal.quadraticCurveTo(.016, .008, .03, 0); dorsal.lineTo(-.02, 0);
  const dg = new ExtrudeGeometry(dorsal, { depth: .006, bevelEnabled: true, bevelThickness: .002, bevelSize: .002, bevelSegments: 2, curveSegments: 8 });
  dg.translate(0, 0, -.003).rotateY(-Math.PI / 2).translate(0, .039, -.09);
  const dorsalMesh = new Mesh(build([part(dg, PAL.oceanDeep, { shade: .2 })]), mat);
  root.add(dorsalMesh);
  // the fluke, on a hinge at the end of the tail
  const fluke = new Shape();
  fluke.moveTo(0, .01); fluke.bezierCurveTo(.04, .012, .09, -.004, .105, -.04); fluke.bezierCurveTo(.08, -.03, .04, -.035, .012, -.022);
  fluke.lineTo(0, -.014); fluke.lineTo(-.012, -.022); fluke.bezierCurveTo(-.04, -.035, -.08, -.03, -.105, -.04); fluke.bezierCurveTo(-.09, -.004, -.04, .012, 0, .01);
  const tailPiv = new Group(); root.add(tailPiv);
  tailPiv.add(new Mesh(build([part(slab(fluke, .005, .0022), 0xffffff, { shade: .25, paint: (c, x, y, z) => c.copy(top).lerp(deep, .3).lerp(cream, y < -.001 ? .55 : 0) })]), mat));
  // bubbles from the blowhole: pearly, they drift up and pop
  const bubbleMat = new MeshPhysicalMaterial({ color: 0xf6fbff, roughness: .05, metalness: 0, transparent: true, opacity: .5, iridescence: 1, iridescenceIOR: 1.35, depthWrite: false });
  const bubbles = pool(group, new SphereGeometry(1, 14, 10), bubbleMat, 12, {
    curve: u => u < .12 ? u / .12 : u < .9 ? 1 + .05 * Math.sin(u * 30) : 1.35 * (1 - (u - .9) / .1), drag: .4,
  });
  const M = mover({ speed: .075, turn: .32, bank: .45, prefer: 'up', wander: [6, 10], pitch: .6 });
  let phase = 0, breathT = 4, songT = 3;
  const P = bodyGeo.attributes.position.array;
  // vertical body wave: nothing at the head, most at the tail
  const flexAt = (z, ph) => { const w = clamp((.12 - z) / .32, 0, 1); return .022 * w * w * Math.sin(ph - z * 9); };
  return {
    movers: [M], anchors: [{ obj: root, size: .2 }], speedHint: 'slow',
    update(dt, t, E) {
      M.step(dt, E); M.place(root);
      phase += dt * 1.6;
      for (let i = 0; i < P.length; i += 3) P[i + 1] = R0[i + 1] + flexAt(R0[i + 2], phase);
      bodyGeo.attributes.position.needsUpdate = true;
      const tz = -L * .48, ty = flexAt(tz, phase), slope = (flexAt(tz + .01, phase) - ty) / .01;
      tailPiv.position.set(0, ty, tz); tailPiv.rotation.x = Math.atan(slope) * 1.4;
      dorsalMesh.position.y = flexAt(-.09, phase);
      for (const f of fins) { f.piv.rotation.z = f.s * (-.35 + .22 * Math.sin(phase * .7 + 1)); f.piv.rotation.x = .1 * Math.sin(phase * .7); }
      root.quaternion.multiply(_q.setFromAxisAngle(_w.set(1, 0, 0), .05 * Math.sin(phase))); // a gentle pitch with each beat
      breathT -= dt;
      if (breathT <= 0 && M.k > .9) {
        breathT = rand(6, 9);
        const n = 3 + Math.floor(Math.random() * 3);
        _v.set(0, .062, .08).applyQuaternion(M.q).add(M.pos);
        for (let i = 0; i < n; i++) bubbles.emit(_v.x + rand(-.01, .01), _v.y + i * .012, _v.z + rand(-.01, .01), rand(-.02, .02), rand(.04, .08), rand(-.02, .02), rand(2.6, 3.8), rand(.007, .013));
        sfx.noise({ type: 'bandpass', f: 900, f2: 1600, q: 2, a: .05, d: .35, peak: .012 });
      }
      bubbles.update(dt);
      songT -= dt;
      if (songT <= 0) { songT = rand(9, 14); sfx.tone({ type: 'sine', f: 196, f2: 293.66, a: .4, d: 1.4, peak: .018 }); sfx.tone({ type: 'sine', at: 1.2, f: 293.66, f2: 174.61, a: .3, d: 1.6, peak: .014 }); }
    },
    dispose() { bubbles.dispose(); },
  };
}

// ---------- a school of tiny fish ----------
// Eleven little koi and reef fish (~5.5 cm): tapered bodies in coral with
// cream stripes, gold with coral spots and cream koi with coral patches;
// fanned see-through tails that wag on their own. They swim as one
// twisting ribbon along the leader's path and turn sharply together.
const FISH = [
  { base: PAL.coral, mark: PAL.cream, stripes: true },
  { base: PAL.gold, mark: PAL.coralDeep, spots: true },
  { base: PAL.ivory, mark: PAL.coral, patches: true },
];
export function fishSchool(group) {
  const N = 11, mat = toyMaterial({ rough: .35 });
  const prof = [];
  for (let i = 0; i <= 20; i++) {
    const a = i / 20, f = a < .65 ? .5 * a / .65 : .5 + .5 * (a - .65) / .35;
    prof.push(new Vector2(Math.max(.0004, .0115 * Math.pow(Math.sin(Math.PI * f), .8)), -.028 + a * .05));
  }
  const bodyBase = new LatheGeometry(prof, 16).rotateX(Math.PI / 2).scale(.62, 1, 1); // slim sideways
  const tailShape = new Shape();
  tailShape.moveTo(0, 0); tailShape.quadraticCurveTo(.012, .004, .022, .016); tailShape.quadraticCurveTo(.016, .002, .019, 0);
  tailShape.quadraticCurveTo(.016, -.002, .022, -.016); tailShape.quadraticCurveTo(.012, -.004, 0, 0);
  const tailGeo = new ShapeGeometry(tailShape, 8).rotateY(Math.PI / 2); // shape x -> back (-z)
  const tailMat = new MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: .72, side: DoubleSide, roughness: .3, depthWrite: false });
  const kinds = FISH.map(F => {
    const b = new Color(F.base), m = new Color(F.mark), belly = new Color(PAL.cream);
    const geo = build([
      part(bodyBase, 0xffffff, { shade: .25, paint: (c, x, y, z) => {
        c.copy(b).lerp(belly, smooth((-y - .002) / .006) * .6);
        if (F.stripes && Math.abs(Math.sin(z * 150)) > .82 && z < .015) c.copy(m);
        if (F.spots && Math.sin(z * 260 + x * 300) * Math.sin(y * 400) > .55) c.copy(m);
        if (F.patches && Math.sin(z * 90 + 1) + Math.sin(y * 160 + x * 80) > 1.1) c.copy(m);
      } }),
      part(new SphereGeometry(.0042, 8, 6), F.mark, { p: [.006, -.004, .004], s: [.25, .5, 1.2], r: [0, .5, -.6] }), // side fins
      part(new SphereGeometry(.0042, 8, 6), F.mark, { p: [-.006, -.004, .004], s: [.25, .5, 1.2], r: [0, -.5, .6] }),
      part(new SphereGeometry(.0018, 8, 6), PAL.ink, { p: [.0056, .002, .015], shade: 0 }),
      part(new SphereGeometry(.0018, 8, 6), PAL.ink, { p: [-.0056, .002, .015], shade: 0 }),
      part(new SphereGeometry(.0006, 4, 3), 0xffffff, { p: [.0068, .0028, .0162], shade: 0 }),
      part(new SphereGeometry(.0006, 4, 3), 0xffffff, { p: [-.0068, .0028, .0162], shade: 0 }),
    ]);
    const tg = build([part(tailGeo, 0xffffff, { shade: 0, paint: (c, x, y, z) => c.copy(m).lerp(new Color(0xffffff), clamp(-z / .022, 0, 1) * .45) })]);
    const count = Math.ceil(N / FISH.length);
    const bodies = new InstancedMesh(geo, mat, count), tails = new InstancedMesh(tg, tailMat, count);
    bodies.frustumCulled = tails.frustumCulled = false;
    group.add(bodies, tails);
    return { bodies, tails, n: 0 };
  });
  const fish = [];
  for (let i = 0; i < N; i++) { const kd = kinds[i % kinds.length]; fish.push({ kd, j: kd.n++, d: .04 + i * .022, ph: Math.random() * 6, s: rand(.85, 1.1) }); }
  for (const kd of kinds) { kd.bodies.count = kd.n; kd.tails.count = kd.n; }
  const M = mover({ speed: .24, turn: 1.7, bank: .9, wander: [1.6, 3.2], pitch: .7 });
  const T = trail(700, .004);
  const anchor = new Group(); group.add(anchor);
  const p0 = new Vector3(), p1 = new Vector3(), dir = new Vector3(), side = new Vector3(), up = new Vector3(), m4 = new Matrix4(), tm = new Matrix4(), tq = new Quaternion();
  let started = false, dart = 0, dartT = 4;
  return {
    movers: [M], anchors: [{ obj: anchor, size: .12 }],
    update(dt, t, E) {
      dartT -= dt;
      if (dartT <= 0 && M.phase === 'roam') { dartT = rand(3, 6); dart = .7; M.pick(E); M.dir.lerp(_v.subVectors(M.target, M.pos).normalize(), .7).normalize(); }
      dart = Math.max(0, dart - dt); M.mul = 1 + 1.4 * smooth(dart / .7);
      M.step(dt, E);
      if (!started && M.phase !== 'idle') { T.reset(M.pos); started = true; }
      T.push(M.pos);
      anchor.position.copy(M.pos); anchor.scale.setScalar(M.k);
      for (const F of fish) {
        T.at(F.d + .008, p0); T.at(Math.max(0, F.d - .008), p1);
        dir.subVectors(p1, p0); if (dir.lengthSq() < 1e-10) dir.copy(M.dir); dir.normalize();
        side.crossVectors(dir, Y).normalize(); up.crossVectors(side, dir);
        // the ribbon twists: each fish rides a little off the path
        const tw = t * .9 + F.d * 9;
        T.at(F.d, _v).addScaledVector(side, (.045 + .02 * Math.sin(F.ph)) * Math.sin(tw)).addScaledVector(up, .035 * Math.cos(tw * .8 + F.ph));
        m4.makeBasis(side.negate(), up, dir); side.negate();
        tq.setFromRotationMatrix(m4).multiply(_q.setFromAxisAngle(_w.set(0, 0, 1), M.roll * .8));
        const k = Math.max(.001, M.k * F.s);
        m4.compose(_v, tq, _s.set(k, k, k));
        F.kd.bodies.setMatrixAt(F.j, m4);
        const wag = Math.sin(t * (12 + 6 * dart) + F.ph) * .55;
        tm.makeRotationY(wag).setPosition(0, 0, -.026);
        F.kd.tails.setMatrixAt(F.j, m4.multiply(tm));
      }
      for (const kd of kinds) { kd.bodies.instanceMatrix.needsUpdate = true; kd.tails.instanceMatrix.needsUpdate = true; }
    },
    dispose() {},
  };
}

// ---------- glowing jellyfish ----------
// Three jellies (bell ~7 cm) in lavender, sea-cyan and peach: pearly
// see-through bells with scalloped rims, a soft glowing core, beaded
// tentacles. Each pulses: the bell squeezes and pushes it up, the
// tentacles lag behind in a slow wave, then it drifts and sinks a little.
const JELLY = [PAL.lavender, 0x9fe3e8, PAL.peach];
export function jellyfish(group) {
  const R = .036, H = .03, prof = [];
  for (let i = 0; i <= 14; i++) { const a = i / 14; prof.push(new Vector2(Math.max(.0005, R * Math.pow(Math.sin(a * Math.PI / 2), .8)), H * Math.cos(a * Math.PI / 2))); }
  prof.push(new Vector2(R * .9, -.002)); // a lip turned in under the rim
  const bell = new LatheGeometry(prof, 40);
  const bp = bell.attributes.position;
  for (let i = 0; i < bp.count; i++) {
    const x = bp.getX(i), y = bp.getY(i), z = bp.getZ(i), th = Math.atan2(z, x), low = clamp(1 - y / (H * .5), 0, 1);
    const k = 1 + .07 * Math.cos(th * 8) * low * low;
    bp.setX(i, x * k); bp.setZ(i, z * k);
  }
  bell.computeVertexNormals();
  const B = 10, T = 6, beadGeo = new IcosahedronGeometry(1, 1);
  const beads = new InstancedMesh(beadGeo, new MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: .35, roughness: .3, transparent: true, opacity: .85 }), JELLY.length * T * B);
  beads.frustumCulled = false; group.add(beads);
  const jellies = JELLY.map((col, j) => {
    const root = new Group(); group.add(root);
    const c = new Color(col);
    const mat = new MeshPhysicalMaterial({ color: c.clone().lerp(new Color(0xffffff), .35), roughness: .15, transparent: true, opacity: .55, iridescence: .8, iridescenceIOR: 1.3,
      emissive: c, emissiveIntensity: .25, side: DoubleSide, depthWrite: false });
    const bellMesh = new Mesh(bell, mat); bellMesh.renderOrder = 6; root.add(bellMesh);
    const core = new Mesh(new SphereGeometry(.011, 14, 10), new MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: .9, transparent: true, opacity: .75 }));
    core.position.y = .012; core.scale.set(1.2, .8, 1.2); root.add(core);
    const glow = glowSprite(col, .09, .35); glow.position.y = .012; root.add(glow);
    for (let i = 0; i < T * B; i++) beads.setColorAt(j * T * B + i, _c.copy(c).lerp(new Color(0xffffff), (i % B) / B * .5));
    const M = mover({ speed: 0, turn: 0, prefer: 'up', wander: [5, 8] });
    M.hold = true;
    return { root, M, c, vel: new Vector3(), pulse: rand(0, 2), squeeze: 0, ph: rand(0, 6), glow, core, lag: new Vector3() };
  });
  beads.instanceColor.needsUpdate = true;
  const m4 = new Matrix4(), q = new Quaternion();
  return {
    movers: jellies.map(J => J.M), anchors: jellies.map(J => ({ obj: J.root, size: .06, glowing: true })),
    update(dt, t, E) {
      jellies.forEach((J, j) => {
        const M = J.M;
        if (M.phase === 'in' && M.t === 0) { J.vel.set(rand(-.02, .02), .04, .1); }
        M.step(dt, E);
        // a pulse: squeeze for .35 s, pushing towards where it wants to go (mostly up)
        J.pulse -= dt;
        if (J.pulse <= 0) {
          J.pulse = rand(2.2, 3.2); J.squeeze = 1;
          _v.subVectors(M.target, M.pos); const d = _v.length();
          _v.multiplyScalar(d > 1e-4 ? 1 / d : 0).multiplyScalar(.6).add(_w.set(0, .55, 0)).normalize();
          J.vel.addScaledVector(_v, M.phase === 'out' ? .16 : .11);
        }
        J.squeeze = Math.max(0, J.squeeze - dt / .55);
        const sq = Math.sin(Math.PI * (1 - J.squeeze)) * (J.squeeze > 0 ? 1 : 0);
        J.vel.multiplyScalar(Math.exp(-dt * 1.1)); J.vel.y -= .006 * dt;
        M.pos.addScaledVector(J.vel, dt);
        const b = E.box; M.pos.y = Math.min(b.y1 + .1, M.pos.y);
        J.lag.lerp(J.vel, Math.min(1, dt * 2));
        J.root.position.copy(M.pos);
        J.root.rotation.set(J.vel.z * 2.5, 0, -J.vel.x * 2.5); // tips the way it swims
        const k = Math.max(.001, M.k);
        J.root.scale.set(k * (1 - .14 * sq), k * (1 + .2 * sq), k * (1 - .14 * sq));
        J.core.material.emissiveIntensity = .7 + .6 * sq; J.glow.material.opacity = (.25 + .3 * sq) * M.k;
        // tentacles: beads hanging from under the rim, waving and trailing
        for (let m = 0; m < T; m++) {
          const a = m / T * Math.PI * 2 + J.ph, rx = Math.cos(a) * R * .55, rz = Math.sin(a) * R * .55;
          for (let i = 0; i < B; i++) {
            const u = (i + 1) / B, len = .012 * (i + 1) * (1 + .15 * sq);
            const sway = .007 * u * Math.sin(t * 2.2 - i * .55 + m);
            _v.set(rx * (1 - .3 * u) + sway - J.lag.x * u * .35, -.002 - len, rz * (1 - .3 * u) + .006 * u * Math.cos(t * 1.7 - i * .5 + m) - J.lag.z * u * .35);
            _v.multiplyScalar(k).add(M.pos);
            const s = k * .0022 * (1.15 - .6 * u);
            m4.compose(_v, q, _s.set(s, s, s));
            beads.setMatrixAt((j * T + m) * B + i, m4);
          }
        }
      });
      beads.instanceMatrix.needsUpdate = true;
    },
    dispose() {},
  };
}

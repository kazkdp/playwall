// Easter Egg encounters from the toy box: the hot-air balloon with its
// paper planes (encounter #1, our existing toys), a tiny retro UFO, a
// pocket retro rocket and a mini ribbon dragon.
import {
  Group, Mesh, InstancedMesh, Shape, ExtrudeGeometry, LatheGeometry, SphereGeometry, ConeGeometry, TorusGeometry, CircleGeometry, TubeGeometry,
  CylinderGeometry, CapsuleGeometry, QuadraticBezierCurve3, MeshStandardMaterial, MeshPhysicalMaterial, MeshBasicMaterial, Color, Vector2, Vector3,
  Quaternion, Matrix4, AdditiveBlending, DoubleSide,
} from '@iwsdk/core';
import { canvasTex, sfx } from '../../games/kit.js';
import { MAKE } from '../escapee-art.js';
import { part, build, glowSprite, toyMaterial, PAL, mover, trail, pool, sparkles, rand, smooth, clamp } from './kit.js';

const UP = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);
const _v = new Vector3(), _w = new Vector3(), _u = new Vector3(), _x = new Vector3(), _q = new Quaternion(), _m = new Matrix4(), _s = new Vector3();
const easeIO = x => { x = clamp(x, 0, 1); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };

// Orientation with +z along dir and up as near to `up` as it can be.
function basis(dir, up, out) {
  _x.crossVectors(up, dir); if (_x.lengthSq() < 1e-8) _x.set(1, 0, 0); _x.normalize();
  _u.crossVectors(dir, _x);
  _m.makeBasis(_x, _u, dir);
  return out.setFromRotationMatrix(_m);
}

// ---------- 1. the balloon and its paper planes (common, existing) ----------
// Our striped hot-air balloon (escapee-art.js, its passenger waves when you
// are near) drifting high across the room with four paper planes circling
// it, banking into the circle.
export function balloonPlanes(group) {
  const B = MAKE.hotair(PAL.coral); group.add(B.root);
  const planes = [PAL.teal, PAL.gold, PAL.rose, PAL.sky].map((c, i) => {
    const P = MAKE.paper(c); group.add(P.root);
    return { P, a: i * Math.PI / 2, r: rand(.2, .3), h: rand(-.06, .06), w: rand(.9, 1.2), q: new Quaternion() };
  });
  const M = mover({ speed: .06, turn: .4, bank: 0, upright: true, prefer: 'up', wander: [5, 8] });
  const inv = new Matrix4(), eyeL = new Vector3(), dir = new Vector3(), up = new Vector3();
  return {
    movers: [M], anchors: [{ obj: B.root, size: .1 }],
    update(dt, t, E) {
      M.step(dt, E); M.place(B.root);
      B.root.quaternion.multiply(_q.setFromAxisAngle(Z, Math.sin(t * 1.3) * .06));
      let eye = null;
      if (E.eye) { B.root.updateMatrix(); eye = eyeL.copy(E.eye).applyMatrix4(inv.copy(B.root.matrix).invert()); }
      B.animate(dt, t, M.pos, eye);
      for (const p of planes) {
        p.a += p.w * dt;
        const r = p.r * M.k;
        p.P.root.position.set(M.pos.x + Math.cos(p.a) * r, M.pos.y + p.h + .03 * Math.sin(p.a * 2), M.pos.z + Math.sin(p.a) * r);
        dir.set(-Math.sin(p.a), .06 * Math.cos(p.a * 2), Math.cos(p.a)).normalize();
        up.set(-Math.cos(p.a) * .7, 1, -Math.sin(p.a) * .7).normalize(); // bank in towards the balloon
        basis(dir, up, p.q); p.P.root.quaternion.slerp(p.q, Math.min(1, dt * 8));
        p.P.root.scale.setScalar(Math.max(.001, M.k * .85));
      }
    },
    dispose() {},
  };
}

// ---------- 8. tiny retro UFO (rare) ----------
// A toy flying saucer (~12 cm): bevelled brushed-silver disc, a clear glass
// dome with a little glowing alien at its console, a ring of warm coloured
// lights chasing round the rim. Alien physics: it zips to a spot, stops
// dead and spins, shines a soft mint beam down for 3 s (a tiny glowing mote
// floats up it), then snaps off somewhere else.
export function ufo(group) {
  const root = new Group(); group.add(root);
  const disc = [[.0001, -.013], [.022, -.0145], [.044, -.011], [.057, -.0055], [.0625, -.0015], [.0625, .0012], [.058, .0045], [.044, .008], [.03, .0105], [.0001, .0115]].map(([r, y]) => new Vector2(r, y));
  const metal = new MeshStandardMaterial({ vertexColors: true, metalness: .78, roughness: .3 });
  const silver = new Color(PAL.silver), dark = new Color(0x8a93a3), light = new Color(0xf2f5f8);
  root.add(new Mesh(build([
    part(new LatheGeometry(disc, 48), 0xffffff, { shade: .2, paint: (c, x, y, z) => { const r = Math.hypot(x, z); c.copy(silver); if (y < -.006 && r < .045) c.copy(dark); if (r > .06) c.copy(light); if (Math.abs(r - .036) < .0012 && y > 0) c.copy(dark); } }),
    part(new CylinderGeometry(.012, .016, .006, 24), 0x707888, { p: [0, -.016, 0] }),
  ]), metal));
  const alienMat = new MeshStandardMaterial({ vertexColors: true, emissive: 0x6bd9a8, emissiveIntensity: .35, roughness: .4 });
  const alien = new Mesh(build([
    part(new SphereGeometry(.0085, 16, 12), PAL.mint, { p: [0, .02, 0], s: [1, .92, 1] }),
    part(new CapsuleGeometry(.0055, .006, 4, 10), PAL.mint, { p: [0, .011, 0] }),
    part(new SphereGeometry(.0032, 10, 8), PAL.ink, { p: [.004, .0215, .0068], s: [1, 1.3, .6], r: [0, .3, -.3], shade: 0 }),
    part(new SphereGeometry(.0032, 10, 8), PAL.ink, { p: [-.004, .0215, .0068], s: [1, 1.3, .6], r: [0, -.3, .3], shade: 0 }),
    part(new CylinderGeometry(.0005, .0005, .008, 4), PAL.mint, { p: [0, .031, 0] }),
    part(new SphereGeometry(.0018, 8, 6), PAL.amber, { p: [0, .035, 0], shade: 0 }),
    part(new CylinderGeometry(.008, .01, .004, 16), 0x5a6070, { p: [0, .013, .012], r: [.5, 0, 0] }),
  ]), alienMat);
  root.add(alien);
  const consoleGlow = glowSprite(0x9ff5d8, .03, .7); consoleGlow.position.set(0, .016, .014); root.add(consoleGlow);
  const dome = new Mesh(new SphereGeometry(.028, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), new MeshPhysicalMaterial({ color: 0xe2f6ff, roughness: .04, metalness: 0, transparent: true, opacity: .28, depthWrite: false, clearcoat: 1 }));
  dome.position.y = .0105; dome.renderOrder = 6; root.add(dome);
  // the chasing rim lights
  const lights = new Group(); root.add(lights);
  const cols = [PAL.amber, PAL.coral, PAL.mint, PAL.gold, PAL.sky, PAL.rose];
  const lightMat = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  lights.add(new Mesh(build(Array.from({ length: 12 }, (_, i) => { const a = i / 12 * Math.PI * 2; return part(new SphereGeometry(.0028, 8, 6), cols[i % cols.length], { p: [Math.cos(a) * .0595, 0, Math.sin(a) * .0595], shade: 0 }); })), lightMat));
  const under = glowSprite(0x9ff5d8, .09, .25); under.position.y = -.02; root.add(under);
  // the beam: a soft mint cone, faint (additive on passthrough stays faint)
  const beamMat = new MeshBasicMaterial({ map: canvasTex(16, 128, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }),
    color: 0x9ff5d8, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, toneMapped: false });
  const beam = new Mesh(new ConeGeometry(.075, .34, 32, 1, true).translate(0, -.17 - .016, 0), beamMat);
  root.add(beam);
  const mote = glowSprite(0xc8ffe8, .025, 0); group.add(mote);
  const spark = sparkles(group, 24, { size: .008, tex: 'dot', color: 0xb8ffe0 });
  const M = mover({ speed: 0, turn: 0 }); M.hold = true;
  const A = new Vector3(), Bp = new Vector3(), vel = new Vector3();
  let st = 'zip', T = 0, dur = .5, spin = 0, spinV = 2, tilt = 0, tiltV = 0, aim = new Vector3();
  const zipTo = (to) => { A.copy(M.pos); Bp.copy(to); st = 'zip'; T = 0; dur = clamp(A.distanceTo(Bp) / 1.6, .3, .6); sfx.tone({ type: 'sine', f: 520, f2: 1500, d: .18, peak: .014 }); };
  return {
    movers: [M], anchors: [{ obj: root, size: .1 }],
    update(dt, t, E) {
      const wasIn = M.phase === 'in';
      M.step(dt, E);
      if (wasIn && M.t <= dt + 1e-6) { M.pick(E); zipTo(M.target); }
      if (M.phase === 'out' && !(st === 'zip' && Bp.equals(M.home))) zipTo(M.home);
      T += dt;
      vel.copy(M.pos);
      if (st === 'zip') {
        M.pos.lerpVectors(A, Bp, easeIO(T / dur));
        if (T >= dur) { st = M.phase === 'out' ? 'home' : 'spin'; T = 0; tiltV -= 1.5; }
      } else if (st === 'spin' && T > 1.1) { st = 'beam'; T = 0; sfx.tone({ type: 'triangle', f: 330, f2: 349, a: .2, d: 3, peak: .008 }); }
      else if (st === 'beam' && T > 3) { st = 'wait'; T = 0; }
      else if (st === 'wait' && T > .25) { M.pick(E); zipTo(M.target); }
      vel.subVectors(M.pos, vel).divideScalar(Math.max(dt, 1e-3));
      // lean into a zip, wobble to a dead stop
      const lean = clamp(vel.length() * .5, 0, .45);
      tiltV += ((lean - tilt) * 60 - tiltV * 7) * dt; tilt += tiltV * dt;
      aim.set(vel.z, 0, -vel.x); if (aim.lengthSq() < 1e-6) aim.set(1, 0, 0); aim.normalize();
      spinV += ((st === 'spin' || st === 'beam' ? 7 : 2.2) - spinV) * Math.min(1, dt * 2); spin += spinV * dt;
      root.position.copy(M.pos); root.position.y += .004 * Math.sin(t * 2.3);
      root.quaternion.setFromAxisAngle(aim, tilt).multiply(_q.setFromAxisAngle(UP, spin * .25));
      root.scale.setScalar(Math.max(.001, M.k));
      lights.rotation.y = t * 2.5; lightMat.color.setScalar(.75 + .25 * Math.sin(t * 9));
      const b = st === 'beam' ? smooth(T / .25) * smooth((3 - T) / .25) : 0;
      beamMat.opacity = .18 * b; beam.visible = b > .01;
      mote.visible = b > .01;
      if (mote.visible) {
        const u = clamp(T / 3, 0, 1);
        mote.position.set(M.pos.x + .01 * Math.sin(t * 4), M.pos.y - .3 + .28 * smooth(u), M.pos.z + .01 * Math.cos(t * 3));
        mote.material.opacity = .9 * b; mote.scale.setScalar(.02 + .006 * Math.sin(t * 12));
        if (Math.random() < dt * 14) spark.emit(M.pos.x + rand(-.05, .05), M.pos.y - rand(.05, .32), M.pos.z + rand(-.05, .05), 0, .06, 0, rand(.5, .9));
      }
      spark.update(dt);
      consoleGlow.material.opacity = .5 + .3 * Math.sin(t * 6);
      under.material.opacity = (.18 + .25 * b) * M.k;
    },
    dispose() { spark.dispose(); },
  };
}

// ---------- 10. pocket retro rocket (uncommon) ----------
// A chunky mid-century toy rocket (~13 cm): cream fuselage with a retro
// coral-red nose and band, a polished tip, a round glossy porthole in a
// brass rim, three swept fins, a flickering amber flame. It loops round
// the room in banked barrel rolls, leaving little shrinking cream puffs and
// the odd sparkling star.
export function rocket(group) {
  const root = new Group(); group.add(root);
  const mat = toyMaterial({ rough: .35 });
  const prof = [[.0001, -.056], [.012, -.056], [.0165, -.05], [.0205, -.036], [.0222, -.016], [.0218, .004], [.0195, .024], [.0148, .041], [.0088, .053], [.0036, .06], [.0001, .0615]].map(([r, y]) => new Vector2(r, y));
  const fus = new LatheGeometry(prof, 32).rotateX(Math.PI / 2);
  const cream = new Color(PAL.cream), coral = new Color(PAL.coralDeep);
  const finShape = new Shape(); finShape.moveTo(0, .012); finShape.bezierCurveTo(.008, .004, .02, -.012, .027, -.03); finShape.quadraticCurveTo(.02, -.03, .012, -.026); finShape.lineTo(0, -.02); finShape.lineTo(0, .012);
  const fin = new ExtrudeGeometry(finShape, { depth: .003, bevelEnabled: true, bevelThickness: .0012, bevelSize: .0012, bevelSegments: 2, curveSegments: 10 });
  fin.translate(0, 0, -.0015).rotateX(Math.PI / 2); // shape x -> out, shape y -> along the rocket
  const fins = [0, 1, 2].map(i => part(fin, PAL.coralDeep, { p: [Math.sin(i * 2.094) * .016, -Math.cos(i * 2.094) * .016, -.036], r: [0, 0, i * 2.094 - Math.PI / 2], shade: .25 }));
  root.add(new Mesh(build([
    part(fus, 0xffffff, { shade: .25, paint: (c, x, y, z) => { c.copy(cream); if (z > .036 || (z > -.044 && z < -.036)) c.copy(coral); } }),
    ...fins,
    part(new CircleGeometry(.0066, 20).rotateX(-Math.PI / 2), PAL.tealDeep, { p: [0, .0218, .012], shade: 0 }),
    part(new SphereGeometry(.0016, 6, 4), 0xffffff, { p: [.0022, .0222, .0145], s: [1, .3, 1], shade: 0 }),
  ]), mat));
  const metal = new MeshStandardMaterial({ vertexColors: true, metalness: .85, roughness: .25 });
  const bell = [[.0105, -.052], [.0115, -.06], [.0145, -.068], [.0135, -.0685], [.0095, -.061], [.009, -.052]].map(([r, y]) => new Vector2(r, y));
  root.add(new Mesh(build([
    part(new SphereGeometry(.0042, 12, 8), 0xe8edf2, { p: [0, 0, .0605], s: [1, 1, 1.4] }),
    part(new TorusGeometry(.0074, .0016, 8, 24).rotateX(Math.PI / 2), PAL.gold, { p: [0, .0214, .012] }),
    part(new LatheGeometry(bell, 20).rotateX(Math.PI / 2), 0x8d939c),
  ]), metal));
  const flameMat = new MeshBasicMaterial({ color: PAL.amber, transparent: true, opacity: .85, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
  const flame = new Mesh(new ConeGeometry(.009, .032, 14).rotateX(-Math.PI / 2).translate(0, 0, -.016), flameMat); flame.position.z = -.066;
  const core = new Mesh(new ConeGeometry(.0045, .018, 10).rotateX(-Math.PI / 2).translate(0, 0, -.009), new MeshBasicMaterial({ color: 0xfff1c9, transparent: true, opacity: .9, blending: AdditiveBlending, depthWrite: false, toneMapped: false })); core.position.z = -.066;
  const glow = glowSprite(0xffb45c, .07, .6); glow.position.z = -.075;
  root.add(flame, core, glow);
  const puffs = pool(group, new SphereGeometry(1, 12, 8), new MeshStandardMaterial({ color: 0xfff6ea, roughness: .95 }), 36, { curve: u => u < .25 ? .5 + 2 * u : (1 - u) / .75, drag: 1.5 });
  const stars = sparkles(group, 20, { size: .014, tex: 'star', color: 0xffe08a });
  const M = mover({ speed: .38, turn: 1.5, bank: 1, wander: [1.2, 2.4], pitch: 1 });
  let puffT = 0, starT = .3, rollT = rand(2, 4), roll = -1;
  return {
    movers: [M], anchors: [{ obj: root, size: .07 }],
    update(dt, t, E) {
      M.step(dt, E); M.place(root);
      rollT -= dt;
      if (rollT <= 0 && roll < 0 && M.phase === 'roam') { roll = 0; rollT = rand(3, 5); sfx.noise({ type: 'bandpass', f: 600, f2: 1400, q: 1.5, a: .1, d: .7, peak: .012 }); }
      if (roll >= 0) { roll += dt / .9; root.quaternion.multiply(_q.setFromAxisAngle(Z, easeIO(roll) * Math.PI * 2)); if (roll >= 1) roll = -1; }
      const fl = .75 + .25 * Math.sin(t * 37) * Math.sin(t * 23);
      flame.scale.set(1, 1, fl * (1 + .2 * M.mul)); core.scale.set(1, 1, fl);
      glow.material.opacity = .45 + .2 * fl;
      if (M.k > .5) {
        puffT -= dt;
        while (puffT <= 0) {
          puffT += .045;
          _v.set(0, 0, -.075).applyQuaternion(root.quaternion).multiplyScalar(M.k).add(M.pos);
          puffs.emit(_v.x, _v.y, _v.z, rand(-.02, .02) - M.dir.x * .05, rand(-.02, .02) - M.dir.y * .05, rand(-.02, .02) - M.dir.z * .05, rand(.6, .85), .0065 * M.k);
        }
        starT -= dt;
        if (starT <= 0) { starT = rand(.2, .45); _v.set(0, 0, -.09).applyQuaternion(root.quaternion).add(M.pos); stars.emit(_v.x + rand(-.02, .02), _v.y + rand(-.02, .02), _v.z, rand(-.03, .03), rand(-.01, .03), rand(-.03, .03), rand(.5, .9)); }
      }
      puffs.update(dt); stars.update(dt);
    },
    dispose() { puffs.dispose(); stars.dispose(); },
  };
}

// ---------- 9. mini ribbon dragon (rare) ----------
// A storybook sky dragon (~55 cm): emerald head with small curved golden
// horns, flowing whiskers, big friendly eyes; 13 tapering body segments in
// emerald with a warm gold belly and little crest fins, and a fluffy tufted
// tail. It glides round the room in rollercoaster figure-eights and the odd
// lazy vertical loop, every segment riding exactly on the head's path.
export function dragon(group) {
  const mat = toyMaterial({ rough: .4 });
  const em = new Color(PAL.emerald), emD = new Color(PAL.emeraldDeep), gold = new Color(PAL.gold), cream = new Color(PAL.cream);
  const skin = (c, x, y, z, ny = y) => c.copy(em).lerp(emD, smooth(ny / .9) * .35).lerp(gold, smooth((-ny - .15) / .45));
  // head
  const head = new Group(); group.add(head);
  const hornGeo = () => { const g = new ConeGeometry(.0038, .028, 10, 6); const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i) + .014; P.setZ(i, P.getZ(i) - .45 * y * y / .028); } g.computeVertexNormals(); return g; };
  const whisker = s => new TubeGeometry(new QuadraticBezierCurve3(new Vector3(s * .009, -.004, .043), new Vector3(s * .035, -.006, .04), new Vector3(s * .05, -.03, .008)), 12, .0008, 5);
  head.add(new Mesh(build([
    part(new SphereGeometry(.021, 20, 16), 0xffffff, { s: [1, .86, 1.05], paint: (c, x, y) => skin(c, x, y, 0, y / .018) }),
    part(new CapsuleGeometry(.0115, .02, 6, 14).rotateX(Math.PI / 2), 0xffffff, { p: [0, -.004, .024], s: [1.05, .78, 1], paint: (c, x, y) => skin(c, x, y + .004, 0, (y + .004) / .009) }),
    ...[1, -1].flatMap(s => [
      part(new SphereGeometry(.0068, 14, 10), 0xffffff, { p: [s * .0118, .0075, .0145], shade: 0 }),
      part(new SphereGeometry(.0042, 12, 8), PAL.amber, { p: [s * .0145, .0083, .0178], shade: 0 }),
      part(new SphereGeometry(.0027, 10, 8), PAL.ink, { p: [s * .0158, .0087, .0193], shade: 0 }),
      part(new SphereGeometry(.0009, 6, 4), 0xffffff, { p: [s * .0164, .0101, .0207], shade: 0 }),
      part(new CapsuleGeometry(.0028, .009, 4, 8), PAL.emeraldDeep, { p: [s * .011, .0145, .015], r: [0, 0, s * 1.2] }), // brows
      part(hornGeo(), PAL.gold, { p: [s * .009, .02, -.004], r: [-.75, 0, s * -.35] }),
      part(new SphereGeometry(.0012, 6, 4), PAL.ink, { p: [s * .0045, .0018, .046], shade: 0 }), // nostrils
      part(whisker(s), PAL.gold),
      part(new ConeGeometry(.005, .014, 8).rotateX(-Math.PI / 2), PAL.teal, { p: [s * .02, .004, -.006], r: [0, s * .6, s * .4] }), // cheek fins
    ]),
  ]), mat));
  // body segments and crest fins (instanced: 2 draw calls for the body)
  const S = 13, segGeo = build([part(new SphereGeometry(1, 18, 12), 0xffffff, { s: [1, .9, 1.45], paint: (c, x, y, z) => { skin(c, x, y, z, y / .9); if (y < -.45 && Math.sin(z * 9) > .3) c.lerp(new Color(0xd9a23a), .5); } })]);
  const segs = new InstancedMesh(segGeo, mat, S);
  const crest = new Shape(); crest.moveTo(-.012, 0); crest.quadraticCurveTo(-.004, .004, .002, .016); crest.quadraticCurveTo(.004, .006, .01, 0); crest.lineTo(-.012, 0);
  const crestGeo = new ExtrudeGeometry(crest, { depth: .0018, bevelEnabled: true, bevelThickness: .0008, bevelSize: .0008, bevelSegments: 1, curveSegments: 6 });
  crestGeo.translate(0, 0, -.0009).rotateY(-Math.PI / 2);
  const crests = new InstancedMesh(build([part(crestGeo, 0xffffff, { shade: .1, paint: (c, x, y) => c.copy(new Color(PAL.teal)).lerp(gold, smooth(y / .016)) })]), mat, S);
  segs.frustumCulled = crests.frustumCulled = false; group.add(segs, crests);
  const tuft = new Mesh(build([[0, 0, -.012, .011], [.006, .005, -.02, .009], [-.006, .004, -.021, .009], [0, -.004, -.024, .008], [0, .007, -.027, .007], [0, 0, -.033, .006]].map(([x, y, z, r], i) =>
    part(new SphereGeometry(r, 12, 10), i % 2 ? PAL.cream : PAL.apricot, { p: [x, y, z], shade: .2 }))), mat);
  group.add(tuft);
  const R = Array.from({ length: S }, (_, i) => .0175 * (1 - .62 * i / (S - 1)));
  const D = []; { let d = .028; for (let i = 0; i < S; i++) { d += R[i] * 1.55 + .006; D.push(d); } }
  const tailD = D[S - 1] + R[S - 1] * 1.2;
  const ups = Array.from({ length: S + 2 }, () => new Vector3(0, 1, 0));
  const T = trail(900, .003);
  const M = mover({ speed: 0, turn: 0 }); M.hold = true;
  const C = new Vector3(), base = new Vector3(), p0 = new Vector3(), p1 = new Vector3(), dir = new Vector3(), from = new Vector3(), fwd = new Vector3();
  let s = 0, started = false, loop = -1, loopT = rand(5, 8), outT = 0, inT = 0, chimeT = 3;
  const pathAt = (E, sv, out) => {
    const b = E.box, ax = Math.min(.65, (b.x1 - b.x0) * .33), az = Math.max(.08, Math.min(.3, (b.z1 - b.z0) * .42)), ay = .12;
    C.set((b.x0 + b.x1) / 2 * .5 + (E.eye ? E.eye.x * .3 : 0), b.y0 + (b.y1 - b.y0) * .62, (b.z0 + b.z1) / 2);
    return out.set(C.x + ax * Math.sin(sv), C.y + ay * Math.sin(3 * sv) + .05 * Math.sin(sv * .5), C.z + az * Math.sin(2 * sv));
  };
  const qq = new Quaternion();
  return {
    movers: [M], anchors: [{ obj: head, size: .08 }],
    update(dt, t, E) {
      M.step(dt, E);
      // constant speed along the curve
      pathAt(E, s, p0); pathAt(E, s + .01, p1);
      const v = .3, ds = v * dt / Math.max(.002, p0.distanceTo(p1) / .01);
      s += ds;
      pathAt(E, s, base);
      // a lazy vertical loop now and then (smooth in and out)
      loopT -= dt;
      if (loopT <= 0 && loop < 0 && M.phase === 'roam') { loop = 0; loopT = rand(8, 12); }
      if (loop >= 0) {
        loop += dt / 3.2; const e = smooth(loop) * Math.PI * 2, R0 = .14;
        fwd.subVectors(p1, p0).normalize();
        base.addScaledVector(UP, R0 * (1 - Math.cos(e))).addScaledVector(fwd, -R0 * .9 * Math.sin(e));
        if (loop >= 1) loop = -1;
      }
      // in: from the portal onto the path; out: off it, back into a portal
      if (M.phase === 'idle' || M.phase === 'gone') return;
      if (!started) { from.copy(M.pos); started = true; inT = 0; T.reset(M.pos); }
      if (M.phase === 'out') { if (outT === 0) from.copy(M.pos); outT += dt; M.pos.lerpVectors(from, M.home, smooth(outT / 2.4)); }
      else { inT += dt; M.pos.lerpVectors(from, base, smooth(inT / 2.2)); }
      T.push(M.pos);
      const k = Math.max(.001, M.k);
      // head
      T.at(.012, p0); dir.subVectors(M.pos, p0); if (dir.lengthSq() < 1e-10) dir.copy(Z); dir.normalize();
      ups[0].addScaledVector(dir, -ups[0].dot(dir)).lerp(UP, .03).normalize();
      head.position.copy(M.pos); basis(dir, ups[0], head.quaternion);
      head.quaternion.multiply(_q.setFromAxisAngle(Z, .12 * Math.sin(t * 1.4)));
      head.scale.setScalar(k);
      // body: every segment on the path, its own up carried along
      for (let i = 0; i < S; i++) {
        const d = D[i] * k;
        T.at(d, _w); T.at(d + .01, p0); T.at(Math.max(0, d - .01), p1);
        dir.subVectors(p1, p0); if (dir.lengthSq() < 1e-10) dir.copy(Z); dir.normalize();
        const u = ups[i + 1]; u.addScaledVector(dir, -u.dot(dir)).lerp(ups[i], .25).normalize();
        basis(dir, u, qq);
        const r = R[i] * k * (1 + .04 * Math.sin(t * 2 - i * .6));
        _m.compose(_w, qq, _s.set(r, r, r)); segs.setMatrixAt(i, _m);
        _v.set(0, R[i] * .82 * k, 0).applyQuaternion(qq).add(_w);
        const cs = k * (1 - .45 * i / S);
        _m.compose(_v, qq, _s.set(cs, cs, cs)); crests.setMatrixAt(i, _m);
      }
      segs.instanceMatrix.needsUpdate = true; crests.instanceMatrix.needsUpdate = true;
      T.at(tailD * k, _w); T.at(tailD * k + .01, p0); dir.subVectors(_w, p0).normalize();
      const ut = ups[S + 1]; ut.addScaledVector(dir, -ut.dot(dir)).lerp(ups[S], .3).normalize();
      tuft.position.copy(_w); basis(dir, ut, tuft.quaternion);
      tuft.quaternion.multiply(_q.setFromAxisAngle(UP, .3 * Math.sin(t * 2.4)));
      tuft.scale.setScalar(k);
      chimeT -= dt;
      if (chimeT <= 0 && M.k > .9) { chimeT = rand(7, 11); [0, 2, 4, 7].forEach((n, j) => sfx.tone({ type: 'triangle', at: j * .07, f: [523.25, 659.25, 783.99, 1046.5][j], d: .25, peak: .01 })); }
    },
    dispose() {},
  };
}

// The toys that escape from the wall into the room (0.17, Kas 2026-12-06:
// "the hot air balloon looks like something from 1999 ... a beautiful, tiny
// little 3D cartoonish plane with a character inside it").
// Each toy is made in code (no model files, nothing to download): rounded
// shapes merged into ONE mesh per toy with painted vertex colours, so a toy
// is 1-3 draw calls however detailed it is. The look:
// - chunky rounded shapes, a soft toy palette with the world's colour;
// - painted-in shading: faces turned down are darker (a cheap ambient
//   occlusion), so they read as solid even under flat passthrough light;
// - a warm rim light (fresnel, added to the SDK's standard material), so
//   they stay readable against any room;
// - small characters that react: the pilot turns to look at you and waves
//   as the plane passes; the balloon's passenger peeks over the basket.
// The SDK lights them (scene IBL + the key light) and gives them soft
// shadows (ContactShadow, see leaks.js).
// Every toy: {root, speed, turn, life, ...flags, animate(dt, t, pos, eyeLocal)}
// (eyeLocal: your eye in the toy's own coordinates, or null). Forward is +z,
// up is +y, metres.
import {
  Group, Mesh, Sprite, SpriteMaterial, BufferGeometry, BufferAttribute, Points, PointsMaterial,
  CylinderGeometry, SphereGeometry, LatheGeometry, PlaneGeometry, CapsuleGeometry, TorusGeometry, ConeGeometry, CircleGeometry,
  MeshStandardMaterial, MeshBasicMaterial, Color, Vector2, Vector3, Matrix4, Quaternion, Euler, DoubleSide, AdditiveBlending,
} from '@iwsdk/core';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvasTex, textures } from '../games/kit.js';

// ---------- the look ----------
// The SDK's standard material plus a warm rim light. The same function is
// used every time, so every toy shares one compiled shader program.
const RIM = new Color(0xfff1dc);
function rimPatch(shader) {
  shader.uniforms.rimColor = { value: RIM };
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform vec3 rimColor;')
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{ float f = 1.0 - clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0); totalEmissiveRadiance += rimColor * (f * f * f) * 0.55; }');
}
export function toyMaterial({ flat = false, side, rough = .5 } = {}) {
  const m = new MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: 0, flatShading: flat, side });
  m.onBeforeCompile = rimPatch;
  return m;
}

// A model is built from parts: each part is a geometry, a colour and a
// placement. build() bakes the colours (darker where a face looks down: the
// painted-in shading) and merges everything into one geometry.
const _m = new Matrix4(), _q = new Quaternion(), _e = new Euler(), _v = new Vector3(), _s = new Vector3(), _n = new Vector3();
function part(geo, color, { p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], shade = .3, paint = null } = {}) {
  // (the source geometry's own smooth normals are kept)
  let g = geo.index ? geo.toNonIndexed() : geo;
  if (g === geo) g = geo.clone();
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  _m.compose(_v.set(...p), _q.setFromEuler(_e.set(...r)), _s.set(...s));
  g.applyMatrix4(_m);
  const P = g.attributes.position, N = g.attributes.normal, col = new Float32Array(P.count * 3), c = new Color(color), tmp = new Color();
  for (let i = 0; i < P.count; i++) {
    _n.fromBufferAttribute(N, i);
    tmp.copy(c);
    if (paint) paint(tmp, P.getX(i), P.getY(i), P.getZ(i), i);
    const k = 1 - shade * (.5 - .5 * _n.y); // down-facing: darker
    col[i * 3] = tmp.r * k; col[i * 3 + 1] = tmp.g * k; col[i * 3 + 2] = tmp.b * k;
  }
  g.setAttribute('color', new BufferAttribute(col, 3));
  return g;
}
const build = parts => mergeGeometries(parts, false);
const mesh = (parts, mat) => new Mesh(build(parts), mat);
const glowSprite = (color, size, opacity = 1) => {
  const s = new Sprite(new SpriteMaterial({ map: textures().glow, color, transparent: true, opacity, blending: AdditiveBlending, depthWrite: false, toneMapped: false }));
  s.scale.setScalar(size);
  return s;
};
// The world's colour, made a little richer and warmer for a toy's paint.
const paintOf = (color, warm = 0xff7a59, k = .2) => {
  const c = new Color(color).lerp(new Color(warm), k), hsl = {};
  c.getHSL(hsl); return c.setHSL(hsl.h, Math.min(1, hsl.s * 1.1 + .1), Math.min(.62, Math.max(.42, hsl.l)));
};
const CREAM = 0xfff3df, SKIN = 0xffcfa8, LEATHER = 0x7a4a2a, BRASS = 0xe0b04c, DARK = 0x35282a, GLASS = 0xbfe8ff;

// ---------- the little plane, with its pilot ----------
// A chubby toy plane (wingspan ~14 cm): round body in the world's colour,
// cream wings with coloured tips, wheels, a spinning propeller, and a pilot
// in a leather cap and brass goggles whose scarf streams out behind. As the
// plane passes, the pilot turns to look at you and waves.
export function aeroplane(color) {
  const root = new Group(), body = paintOf(color, 0xff6a4d, .3), mat = toyMaterial();
  const parts = [];
  // Body: a chubby teardrop along z (lathe about y, then laid along z).
  const prof = [];
  for (let i = 0; i <= 14; i++) {
    const a = i / 14, y = -.052 + a * .094;
    const r = a < .15 ? .004 + a / .15 * .006 : .01 + .009 * Math.sin(Math.PI * Math.min(1, (a - .15) / .85 * .78 + .1));
    prof.push(new Vector2(r, y));
  }
  prof.push(new Vector2(.001, .043));
  const fus = new LatheGeometry(prof, 20).rotateX(Math.PI / 2);
  parts.push(part(fus, body));
  // A cream stripe round the body.
  parts.push(part(new TorusGeometry(.0172, .0016, 6, 24), CREAM, { p: [0, 0, -.012] }));
  // Nose: a cream cowl and a red spinner.
  parts.push(part(new CylinderGeometry(.0145, .0165, .012, 20).rotateX(Math.PI / 2), CREAM, { p: [0, 0, .038] }));
  parts.push(part(new ConeGeometry(.0065, .014, 14).rotateX(Math.PI / 2), 0xe84a3c, { p: [0, 0, .051] }));
  // Cockpit: a dark rim and a little windscreen.
  parts.push(part(new TorusGeometry(.0095, .0022, 8, 20).rotateX(Math.PI / 2), LEATHER, { p: [0, .0145, -.004] }));
  parts.push(part(new SphereGeometry(.009, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, .9, .5), GLASS, { p: [0, .015, .009], r: [-.5, 0, 0], shade: 0 }));
  // Wings: flat rounded slabs, cream with coloured tips.
  const wing = new CapsuleGeometry(.0125, .108, 6, 14).rotateZ(Math.PI / 2);
  parts.push(part(wing, CREAM, { p: [0, -.004, .008], s: [1, .2, 1], paint: (c, x) => { if (Math.abs(x) > .046) c.set(body); } }));
  // Roundels on the wings.
  for (const sx of [-1, 1]) {
    parts.push(part(new CircleGeometry(.0068, 16).rotateX(-Math.PI / 2), body, { p: [sx * .036, -.0013, .008], shade: 0 }));
    parts.push(part(new CircleGeometry(.0034, 12).rotateX(-Math.PI / 2), CREAM, { p: [sx * .036, -.0011, .008], shade: 0 }));
  }
  // Tail: stabiliser and a round fin.
  parts.push(part(new CapsuleGeometry(.0075, .03, 4, 10).rotateZ(Math.PI / 2), CREAM, { p: [0, .002, -.047], s: [1, .25, 1] }));
  parts.push(part(new CapsuleGeometry(.0075, .01, 4, 10), body, { p: [0, .013, -.049], s: [.28, 1, 1.15] }));
  // Wheels on little struts.
  for (const sx of [-1, 1]) {
    parts.push(part(new CylinderGeometry(.0011, .0011, .014, 5), DARK, { p: [sx * .009, -.017, .017], r: [0, 0, sx * -.35] }));
    parts.push(part(new CylinderGeometry(.0058, .0058, .0045, 14).rotateZ(Math.PI / 2), DARK, { p: [sx * .012, -.024, .017] }));
    parts.push(part(new CylinderGeometry(.0025, .0025, .0052, 10).rotateZ(Math.PI / 2), CREAM, { p: [sx * .012, -.024, .017] }));
  }
  root.add(mesh(parts, mat));
  // Propeller: two blades and a soft blur disc.
  const prop = new Group(); prop.position.z = .0585;
  prop.add(mesh([part(new CapsuleGeometry(.0028, .03, 4, 8), 0x6b4a33, { s: [1, 1, .3] })], mat));
  const blur = new Mesh(new CircleGeometry(.021, 24), new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .12, depthWrite: false }));
  prop.add(blur); root.add(prop);
  // The pilot: head, cap, goggles, ears; turns to look at you.
  const pilot = new Group(); pilot.position.set(0, .017, -.004);
  const pp = [];
  pp.push(part(new SphereGeometry(.0085, 16, 12), SKIN, { p: [0, .007, 0], shade: .2 }));
  pp.push(part(new SphereGeometry(.0091, 16, 8, 0, Math.PI * 2, 0, Math.PI * .55), LEATHER, { p: [0, .008, -.0008], r: [-.25, 0, 0] }));
  for (const sx of [-1, 1]) {
    pp.push(part(new SphereGeometry(.0032, 8, 6), LEATHER, { p: [sx * .0085, .0055, -.001], s: [.6, 1, 1] }));      // ear flaps
    pp.push(part(new TorusGeometry(.003, .0011, 6, 14), BRASS, { p: [sx * .0036, .011, .0068], r: [-.35, 0, 0] })); // goggles on the cap
    pp.push(part(new CircleGeometry(.0026, 12), GLASS, { p: [sx * .0036, .011, .0074], r: [-.35, 0, 0], shade: 0 }));
    pp.push(part(new SphereGeometry(.0011, 6, 4), DARK, { p: [sx * .0031, .0068, .0079], shade: 0 }));            // eyes
    pp.push(part(new SphereGeometry(.0016, 6, 4), 0xff9a8a, { p: [sx * .0052, .0048, .0068], s: [1, .7, .5], shade: 0 })); // cheeks
  }
  pp.push(part(new TorusGeometry(.009, .0022, 6, 16).rotateX(Math.PI / 2), 0xe84a3c, { p: [0, -.001, 0] }));    // scarf round the neck
  pilot.add(mesh(pp, mat)); root.add(pilot);
  // His waving arm (a leather sleeve and a mitten), hinged at the shoulder.
  const arm = new Group(); arm.position.set(.009, .016, -.004);
  arm.add(mesh([part(new CapsuleGeometry(.0024, .011, 4, 8), LEATHER, { p: [0, .0065, 0] }), part(new SphereGeometry(.003, 8, 6), CREAM, { p: [0, .0145, 0] })], mat));
  arm.rotation.z = -1.9; root.add(arm);
  // The scarf's tail: a ribbon streaming back, rippling (a few vertices moved each frame).
  const SEG = 9, sg = new PlaneGeometry(.0045, .03, 1, SEG).rotateX(-Math.PI / 2);
  const sp = sg.attributes.position, base = Float32Array.from(sp.array);
  const scarf = new Mesh(sg, new MeshStandardMaterial({ color: 0xe84a3c, roughness: .7, side: DoubleSide }));
  scarf.position.set(-.004, .019, -.019); root.add(scarf);
  let wave = 0, look = 0;
  return {
    root, speed: .78, turn: 1.6, life: 12, bank: true, hero: true,
    animate(dt, t, pos, eye) {
      prop.rotation.z += dt * 70; blur.rotation.z = -prop.rotation.z;
      for (let i = 0; i < sp.count; i++) {
        const z = base[i * 3 + 2], u = (.015 - z) / .03; // 0 at the neck, 1 at the end
        sp.setY(i, base[i * 3 + 1] + Math.sin(t * 22 - u * 6) * .004 * u);
        sp.setX(i, base[i * 3] + Math.sin(t * 15 - u * 5 + 1) * .002 * u);
      }
      sp.needsUpdate = true;
      // Look at you and wave when you are close.
      let want = Math.sin(t * .9) * .5, close = 0;
      if (eye) {
        const d = Math.hypot(eye.x, eye.y, eye.z);
        want = Math.max(-1.4, Math.min(1.4, Math.atan2(eye.x, eye.z)));
        close = d < 1.1 ? 1 : 0;
      }
      look += (want - look) * Math.min(1, dt * 6); pilot.rotation.y = look;
      wave += (close - wave) * Math.min(1, dt * 5);
      const side = look >= 0 ? 1 : -1;
      arm.position.x = .009 * side;
      arm.rotation.z = side * (-1.9 * (1 - wave) - .5 * wave) + side * wave * Math.sin(t * 16) * .45;
    },
  };
}

// ---------- the paper plane ----------
// A crisp folded dart (~10 cm): two wings with a little dihedral, a keel,
// a coloured stripe on each wing, flat folds catching the light.
export function paperPlane(color) {
  const paper = new Color(0xfdfbf6).lerp(new Color(color), .28), stripe = paintOf(color, 0xffffff, .05);
  const keel = paper.clone().multiplyScalar(.86);
  const N = [0, 0, .058], LT = [-.042, .009, -.038], RT = [.042, .009, -.038], R0 = [0, 0, -.038], K = [0, -.016, -.038];
  const up = v => [v[0], v[1] + .0008, v[2]]; // the stripes sit a hair above the wing
  const LS = up([-.034, .0074, -.038]), RS = up([.034, .0074, -.038]), MID = up([0, 0, .03]), LTs = up(LT), RTs = up(RT);
  const tri = [], col = [];
  const add = (a, b, c, k) => { tri.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) col.push(k.r, k.g, k.b); };
  add(N, LT, R0, paper); add(N, R0, RT, paper);           // wings
  add(N, R0, K, keel); add(N, K, R0, keel);                // keel (both sides)
  add(MID, LTs, LS, stripe); add(MID, RS, RTs, stripe);      // stripes near the wing tips
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(tri), 3));
  g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
  g.computeVertexNormals();
  const root = new Group();
  const m = new Mesh(g, toyMaterial({ flat: true, side: DoubleSide, rough: .85 }));
  root.add(m);
  return { root, speed: .95, turn: 1.3, life: 9, bank: true, glide: true };
}

// ---------- the hot-air balloon, with a passenger ----------
// ~16 cm tall: an envelope of twelve stitched, bulging panels in the world's
// colours and cream, a crown cap, a wicker basket with sandbags, ropes, a
// burner that flares, and a little passenger in a bobble hat who peeks over
// the rim and waves when you come close.
export function hotAirBalloon(color) {
  const root = new Group(), mat = toyMaterial({ rough: .6 }), main = paintOf(color, 0xff9a5c, .15);
  const accent = paintOf(new Color(color).offsetHSL(.5, 0, 0), 0xffd166, .3);
  const GORES = 12, parts = [];
  const prof = [];
  for (let i = 0; i <= 22; i++) {
    const a = i / 22, y = -.042 + a * .108;
    let r = Math.sin(Math.PI * Math.pow(a, .78)) * .05;
    if (a < .22) r = .012 + (r - .012) * Math.pow(a / .22, 1.4);
    prof.push(new Vector2(Math.max(.011, r), y));
  }
  prof.push(new Vector2(.0001, .066));
  let env = new LatheGeometry(prof, GORES * 4);
  // Panels bulge between the seams (smooth normals, then one colour per
  // panel face: crisp panel edges); a band near the top.
  let P = env.attributes.position;
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), z = P.getZ(i), th = Math.atan2(z, x), u = ((th / (Math.PI * 2 / GORES)) % 1 + 1) % 1;
    const k = 1 + .045 * Math.sin(u * Math.PI);
    P.setX(i, x * k); P.setZ(i, z * k);
  }
  env.computeVertexNormals();
  env = env.toNonIndexed(); P = env.attributes.position;
  const ec = new Float32Array(P.count * 3), c = new Color(), cream = new Color(CREAM), seam = new Color(0x5a3a2a);
  for (let f = 0; f < P.count; f += 3) {
    let cx = 0, cy = 0, cz = 0;
    for (let j = 0; j < 3; j++) { cx += P.getX(f + j); cy += P.getY(f + j); cz += P.getZ(f + j); }
    const th = Math.atan2(cz, cx), gi = Math.floor(((th / (Math.PI * 2 / GORES)) + GORES) % GORES), y = cy / 3;
    c.copy(gi % 2 ? main : cream);
    if (y > .03 && y < .042) c.copy(accent);                 // band near the top
    if (y < -.025) c.copy(gi % 2 ? accent : main);           // coloured skirt
    for (let j = 0; j < 3; j++) {
      const vx = P.getX(f + j), vz = P.getZ(f + j), u = ((Math.atan2(vz, vx) / (Math.PI * 2 / GORES)) % 1 + 1) % 1;
      const s = (u < .06 || u > .94) ? .78 : 1;               // stitched seams
      const ny = env.attributes.normal.getY(f + j), shade = 1 - .28 * (.5 - .5 * ny);
      const out = c.clone().lerp(seam, s < 1 ? .25 : 0).multiplyScalar(shade);
      ec.set([out.r, out.g, out.b], (f + j) * 3);
    }
  }
  for (const k of Object.keys(env.attributes)) if (!['position', 'normal'].includes(k)) env.deleteAttribute(k);
  env.setAttribute('color', new BufferAttribute(ec, 3));
  env.translate(0, .035, 0);
  parts.push(env);
  // Crown cap.
  parts.push(part(new SphereGeometry(.012, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2), accent, { p: [0, .098, 0], s: [1, .45, 1] }));
  // Ropes from the skirt to the basket.
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + Math.PI / 4, x0 = Math.cos(a) * .012, z0 = Math.sin(a) * .012, x1 = Math.cos(a) * .0105, z1 = Math.sin(a) * .0105;
    const len = Math.hypot(x0 - x1, .021, z0 - z1);
    parts.push(part(new CylinderGeometry(.0006, .0006, len, 4), 0x6b5440, { p: [(x0 + x1) / 2, -.0175, (z0 + z1) / 2] }));
  }
  // Basket: wicker with woven bands, a dark rim, sandbags.
  const wick = new Color(0xc08a52);
  parts.push(part(new CylinderGeometry(.0135, .0115, .017, 16, 4), wick, {
    p: [0, -.036, 0], paint: (cc, x, y, z) => { const band = Math.floor((y + .045) / .0034); const a = Math.atan2(z, x); if ((band + Math.floor(a * 4)) % 2) cc.multiplyScalar(.82); },
  }));
  parts.push(part(new TorusGeometry(.0135, .0018, 6, 20).rotateX(Math.PI / 2), 0x7a4f2c, { p: [0, -.0275, 0] }));
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    parts.push(part(new SphereGeometry(.0042, 8, 6), 0xd9c39a, { p: [Math.cos(a) * .0145, -.034, Math.sin(a) * .0145], s: [.8, 1.1, .8] }));
  }
  // Burner frame.
  parts.push(part(new CylinderGeometry(.0042, .0042, .004, 10), 0x5b5b66, { p: [0, -.021, 0] }));
  root.add(mesh(parts, mat));
  // Flame: a bright cone and a glow; it flares every few seconds.
  const flameMat = new MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: .85, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
  const flame = new Mesh(new ConeGeometry(.0035, .014, 10), flameMat); flame.position.y = -.012;
  const glow = glowSprite(0xffb45c, .035, .7); glow.position.y = -.012;
  root.add(flame, glow);
  // Passenger: peeks over the rim, looks at you, waves.
  const pass = new Group(); pass.position.set(0, -.031, .004);
  pass.add(mesh([
    part(new SphereGeometry(.0068, 14, 10), SKIN, { p: [0, .0055, 0], shade: .2 }),
    part(new SphereGeometry(.0071, 14, 8, 0, Math.PI * 2, 0, Math.PI * .5), accent, { p: [0, .0068, 0] }), // bobble hat
    part(new SphereGeometry(.0026, 8, 6), CREAM, { p: [0, .0145, 0] }),
    part(new SphereGeometry(.001, 6, 4), DARK, { p: [-.0025, .0058, .0063], shade: 0 }),
    part(new SphereGeometry(.001, 6, 4), DARK, { p: [.0025, .0058, .0063], shade: 0 }),
    part(new SphereGeometry(.0014, 6, 4), 0xff9a8a, { p: [-.0042, .004, .0052], s: [1, .7, .5], shade: 0 }),
    part(new SphereGeometry(.0014, 6, 4), 0xff9a8a, { p: [.0042, .004, .0052], s: [1, .7, .5], shade: 0 }),
  ], mat));
  const arm = new Group(); arm.position.set(.007, .002, 0);
  arm.add(mesh([part(new CapsuleGeometry(.0018, .008, 4, 6), accent, { p: [0, .005, 0] }), part(new SphereGeometry(.0024, 8, 6), SKIN, { p: [0, .011, 0] })], mat));
  pass.add(arm); root.add(pass);
  let flare = 0, burnT = 1, look = 0, wave = 0, peek = 0;
  return {
    root, speed: .07, turn: .5, life: 15, upright: true, prefer: 'up', hero: true,
    animate(dt, t, pos, eye) {
      burnT -= dt; if (burnT <= 0) { burnT = 2.5 + Math.random() * 2; flare = 1; }
      flare = Math.max(0, flare - dt * 1.4);
      const fl = .7 + .3 * Math.abs(Math.sin(t * 17) * Math.sin(t * 5.3));
      flame.scale.set(1, (.6 + 1.3 * flare) * fl, 1); flame.position.y = -.012 + .004 * flare;
      glow.material.opacity = .35 + .55 * flare * fl; glow.scale.setScalar(.03 + .03 * flare);
      let want = Math.sin(t * .6) * .8, close = 0;
      if (eye) { want = Math.atan2(eye.x, eye.z); close = Math.hypot(eye.x, eye.y, eye.z) < 1 ? 1 : 0; }
      look += (want - look) * Math.min(1, dt * 3); pass.rotation.y = look;
      peek += ((close ? 1 : .55 + .45 * Math.sin(t * .8)) - peek) * Math.min(1, dt * 3);
      pass.position.y = -.0335 + .0045 * peek;
      wave += (close - wave) * Math.min(1, dt * 4);
      arm.rotation.z = -wave * (.9 + .5 * Math.sin(t * 14));
      arm.visible = wave > .05;
    },
  };
}

// ---------- butterflies ----------
// Two butterflies with painted wings (a soft gradient, white spots, a dark
// edge), flapping and bobbing.
export function butterflies(color) {
  const root = new Group(), flies = [];
  const wingTex = (a, b) => canvasTex(128, 128, (g, w, h) => {
    const gr = g.createRadialGradient(w * .2, h * .5, 4, w * .2, h * .5, w * .8); gr.addColorStop(0, a); gr.addColorStop(1, b);
    g.fillStyle = gr;
    g.beginPath(); g.ellipse(w * .45, h * .34, w * .42, h * .3, -.35, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(w * .38, h * .74, w * .28, h * .2, .45, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,.9)'; for (const [x, y, r] of [[.66, .26, .06], [.76, .38, .04], [.5, .78, .04]]) { g.beginPath(); g.arc(w * x, h * y, w * r, 0, 7); g.fill(); }
    g.strokeStyle = 'rgba(40,24,30,.8)'; g.lineWidth = 6; g.beginPath(); g.ellipse(w * .45, h * .34, w * .4, h * .28, -.35, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.ellipse(w * .38, h * .74, w * .26, h * .18, .45, 0, Math.PI * 2); g.stroke();
  });
  const base = new Color(color), hsl = {}; base.getHSL(hsl);
  const pair = [[`hsl(${hsl.h * 360},90%,72%)`, `hsl(${hsl.h * 360 + 30},85%,52%)`], ['#ffd166', '#ff7a3c']];
  pair.forEach(([a, b], k) => {
    const dx = k ? .03 : -.03;
    const f = new Group(); f.position.x = dx;
    const mat = new MeshStandardMaterial({ map: wingTex(a, b), transparent: true, alphaTest: .5, side: DoubleSide, roughness: .7 });
    const body = new Mesh(new CapsuleGeometry(.0018, .017, 4, 8).rotateX(Math.PI / 2), new MeshStandardMaterial({ color: 0x2d2424, roughness: .6 }));
    const L = new Group(), R = new Group();
    const wl = new Mesh(new PlaneGeometry(.03, .03).rotateX(-Math.PI / 2), mat); wl.position.x = -.015; L.add(wl);
    const wr = new Mesh(new PlaneGeometry(.03, .03).rotateX(-Math.PI / 2).scale(-1, 1, 1), mat); wr.position.x = .015; R.add(wr);
    f.add(body, L, R); root.add(f); flies.push({ f, L, R, ph: Math.random() * 6 });
  });
  return {
    root, speed: .14, turn: 2.2, life: 13, flutter: true,
    animate(dt, t) {
      for (const b of flies) {
        const a = Math.sin(t * 22 + b.ph) * .95;
        b.L.rotation.z = a; b.R.rotation.z = -a;
        b.f.position.y = Math.sin(t * 3 + b.ph) * .012; b.f.position.z = Math.cos(t * 2.3 + b.ph) * .015;
      }
    },
  };
}

// ---------- the comet ----------
export function comet(color) {
  const root = new Group(), tint = new Color(color).lerp(new Color(0xff9f43), .35);
  const head = new Mesh(new SphereGeometry(.009, 16, 12), new MeshBasicMaterial({ color: new Color(0xffe2b0).lerp(tint, .25), toneMapped: false }));
  const halo = glowSprite(tint, .07, .9);
  root.add(head, halo);
  // The trail lives in wall space, not on the comet.
  const N = 28, tp = new Float32Array(N * 3), tc = new Float32Array(N * 4), c = tint.clone().lerp(new Color(0xffffff), .2);
  for (let i = 0; i < N; i++) tc.set([c.r, c.g, c.b, (1 - i / N) * .8], i * 4);
  const tg = new BufferGeometry(); tg.setAttribute('position', new BufferAttribute(tp, 3)); tg.setAttribute('color', new BufferAttribute(tc, 4));
  const trail = new Points(tg, new PointsMaterial({ size: .018, map: textures().glow, vertexColors: true, transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false }));
  trail.frustumCulled = false;
  let filled = false;
  return {
    root, extra: trail, speed: 1.4, turn: 2.4, life: 6, bank: false, glowing: true,
    animate(dt, t, pos) {
      if (!filled) { for (let i = 0; i < N; i++) tp.set([pos.x, pos.y, pos.z], i * 3); filled = true; }
      tp.copyWithin(3, 0, (N - 1) * 3); tp.set([pos.x, pos.y, pos.z], 0);
      tg.attributes.position.needsUpdate = true;
      halo.material.opacity = .7 + .3 * Math.sin(t * 13);
    },
  };
}

// ---------- fireflies ----------
export function fireflies(color) {
  const root = new Group(), bugs = [];
  for (let i = 0; i < 3; i++) {
    const g = new Group();
    g.add(new Mesh(new SphereGeometry(.004, 10, 8), new MeshBasicMaterial({ color: new Color(color).lerp(new Color(0xffffff), .6), toneMapped: false })), glowSprite(color, .05, .9));
    root.add(g); bugs.push({ g, ph: i * 2.1, r: .03 + i * .012 });
  }
  return {
    root, speed: .1, turn: 1.4, life: 11, glowing: true,
    animate(dt, t) {
      for (const b of bugs) {
        b.g.position.set(Math.cos(t * 1.3 + b.ph) * b.r, Math.sin(t * 1.9 + b.ph * 1.7) * b.r * .8, Math.sin(t * 1.1 + b.ph) * b.r);
        b.g.children[1].material.opacity = .45 + .45 * Math.abs(Math.sin(t * 2.5 + b.ph));
      }
    },
  };
}

export const MAKE = { plane: aeroplane, paper: paperPlane, hotair: hotAirBalloon, butterflies, comet, fireflies };

// Shared with the Easter Egg encounters (src/play/encounters/).
export { part, build, mesh, glowSprite, paintOf, CREAM, SKIN, DARK, BRASS, GLASS };

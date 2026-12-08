// The reactor tool well (Kas, 2026-12-04): a game can ask for a tool
// (`tool: 'glove'` in its definition). After its portal is chosen, the tool
// floats up in the reactor's core; the player reaches a hand through the
// glass into the core and the tool goes on that hand; pulling the hand back
// out starts the game. When the game ends the tool comes off.
// - toolModel(kind, color): the tool as a 3D toy, shown in the core.
// - wearGlove(model, color): dresses the SDK's own hand model in a glove.
//   The SDK draws a tracked hand as a skinned mesh (AnimatedHand in
//   @iwsdk/xr-input); a second skinned mesh on the same skeleton follows
//   every finger for free. The glove rolls on from the fingertips to the
//   wrist (the SDK's own `wristDist` vertex attribute) with a bright edge.
// Glove v2 (0.16.1, Kas: "a little bit bigger and a little better designed
// with the same theme"): the wall's look on a toy glove. Soft fabric in the
// game's colour, chunky curled fingers with glowing tips (the hand the
// sparkles come from), a rolled cream cuff with a neon band, and a little
// reactor on the back of the hand: a neon hex round a glass dome with a
// core that beats like the wall's heart. The toy is ~16 cm tall (11 before).
// Custom on purpose: the SDK has no hand skinning or tool system; this only
// adds meshes beside the SDK's hand mesh and never changes the SDK's own
// (the glove's geometry shares the SDK's buffers and adds one of its own).
import {
  Group, Mesh, SphereGeometry, CapsuleGeometry, CylinderGeometry, TorusGeometry, BufferGeometry, BufferAttribute,
  MeshStandardMaterial, MeshPhysicalMaterial, MeshBasicMaterial, Color, Vector3, Matrix4,
} from '@iwsdk/core';
import { glowPlane, disposeTree } from '../games/kit.js';
import { neonHex } from './glass-wall.js';

const SHELL = 0xf3eeff;  // the cuff: the bubble gun's toy shell
const DARK = 0x121a2c;   // the little reactor's plate: the wall's dark glass
const WHITE = new Color(0xffffff);
// A soft, toy-like version of the game's colour, and a bright neon one.
const pastel = (color, k = .18) => new Color(color).lerp(WHITE, k);
const bright = color => new Color(color).lerp(WHITE, .45);
const BEAT = 1.6;        // the reactor's heartbeat while it holds the tool (play-system toolWell)
// One heartbeat: a strong beat and a softer echo.
const pulseAt = t => { const ph = ((t % BEAT) + BEAT) % BEAT; return Math.exp(-ph * 7) + .5 * Math.exp(-Math.abs(ph - .24) * 12); };

// Soft fabric: sheen gives the velvety edge light of cloth.
const fabric = (color, k = .18) => new MeshPhysicalMaterial({
  color: pastel(color, k), roughness: .65, sheen: .6, sheenRoughness: .5, sheenColor: pastel(color, .6),
  emissive: new Color(color), emissiveIntensity: .1,
});
const shellMat = () => new MeshPhysicalMaterial({ color: SHELL, roughness: .5, sheen: .6, sheenColor: WHITE.clone(), emissive: new Color(SHELL), emissiveIntensity: .06 });
const glowMat = color => new MeshBasicMaterial({ color: bright(color), toneMapped: false });

// The little reactor: a cream hex plate ringed by a neon hex, a glass dome
// and a beating core inside. Faces +z. r: the hex's radius.
function reactorBadge(color, r) {
  const group = new Group(), hot = bright(color);
  const plate = new Mesh(new CylinderGeometry(r * .92, r, r * .3, 6).rotateY(Math.PI / 6).rotateX(Math.PI / 2),
    new MeshStandardMaterial({ color: DARK, roughness: .3, metalness: .2 }));
  plate.position.z = r * .15; group.add(plate);
  const neon = neonHex(r * 1.02, { core: r * .13, glow: r * .38, color: bright(color), glowColor: new Color(color), cut: false });
  neon.group.position.z = r * .31; group.add(neon.group);
  const core = new Mesh(new SphereGeometry(1, 16, 12), glowMat(color));
  core.position.z = r * .33; group.add(core);
  const dome = new Mesh(new SphereGeometry(r * .62, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2),
    new MeshPhysicalMaterial({ color: 0xffffff, roughness: .05, transparent: true, opacity: .25, depthWrite: false }));
  dome.position.z = r * .3; dome.renderOrder = 7; group.add(dome);
  const halo = glowPlane(r * 3.2, color, .45); halo.position.z = r * .34; halo.renderOrder = 8; group.add(halo);
  return {
    group,
    beat(p, k = 1) {
      core.scale.setScalar(r * (.34 + .14 * p) * k);
      core.material.color.copy(hot).lerp(WHITE, .2 + .3 * Math.min(1, p));
      halo.material.opacity = (.25 + .35 * p) * k; halo.scale.setScalar(.8 + .3 * p);
    },
  };
}

// A chunky cartoon glove, about 16 cm from cuff to fingertips. The back of
// the hand faces you (+z), fingers up (+y), thumb on the left, so it reads
// like your own right hand seen from behind: reach in and wear it.
function gloveToy(color) {
  const root = new Group(), cloth = fabric(color), shell = shellMat(), hot = new Color(color).lerp(WHITE, .62);
  const glow = new MeshBasicMaterial({ color: hot.clone(), toneMapped: false });
  const R = .0118;  // finger radius
  // The hand: a soft rounded slab with a broader knuckle ridge on top.
  const body = new Mesh(new SphereGeometry(1, 32, 20), cloth); body.scale.set(.044, .047, .021); root.add(body);
  const ridge = new Mesh(new CapsuleGeometry(.0135, .05, 8, 16).rotateZ(Math.PI / 2), cloth);
  ridge.scale.z = .95; ridge.position.set(0, .03, -.001); root.add(ridge);
  // Fingers and thumb: two segments each, curled a little towards the palm
  // (-z), with a glowing tip.
  const tipGeo = new SphereGeometry(R * 1.08, 16, 8, 0, Math.PI * 2, 0, Math.PI * .5);
  const finger = (x, y, z, l1, l2, spread, curl, r = R) => {
    const base = new Group(); base.position.set(x, y, z); base.rotation.set(-curl, 0, spread); root.add(base);
    const a = new Mesh(new CapsuleGeometry(r, l1, 6, 14), cloth); a.position.y = l1 / 2; base.add(a);
    const mid = new Group(); mid.position.y = l1; mid.rotation.x = -curl * 2.4; base.add(mid);
    const b = new Mesh(new CapsuleGeometry(r * .97, l2, 6, 14), cloth); b.position.y = l2 / 2; mid.add(b);
    const tip = new Mesh(tipGeo, glow); tip.position.y = l2 - .0015; tip.scale.setScalar(r / R); mid.add(tip);
  };
  finger(-.031, .034, -.002, .026, .02, .13, .1);
  finger(-.0105, .039, -.002, .029, .022, .04, .1);
  finger(.0105, .038, -.002, .027, .02, -.04, .1);
  finger(.03, .031, -.002, .02, .016, -.14, .1, R * .93);
  finger(-.037, -.008, .003, .019, .016, .9, .2, R * 1.05);  // thumb
  // The cuff: cream, flared, rolled at the top, with two neon rings.
  const cuff = new Mesh(new CylinderGeometry(.041, .036, .032, 32), shell); cuff.position.y = -.058; root.add(cuff);
  const roll = new Mesh(new TorusGeometry(.042, .0095, 12, 36).rotateX(Math.PI / 2), shell); roll.position.y = -.042; root.add(roll);
  const rings = [[-.062, .0386], [-.07, .0372]].map(([y, r]) => {
    const m = new Mesh(new TorusGeometry(r, .0021, 6, 40).rotateX(Math.PI / 2), new MeshBasicMaterial({ color, toneMapped: false })); m.position.y = y; root.add(m); return m;
  });
  // The little reactor on the back of the hand.
  const badge = reactorBadge(color, .019); badge.group.position.set(0, .004, .0195); root.add(badge.group);
  return {
    root,
    // T: seconds since the tool appeared; it beats with the wall's heart.
    tick(T) {
      const p = pulseAt(T - .06);
      badge.beat(p);
      glow.color.copy(hot).lerp(WHITE, .15 * p);
      rings.forEach((m, i) => m.material.color.set(color).lerp(WHITE, .35 * pulseAt(T - .12 * (i + 1))));
    },
  };
}

// Throw!'s ball (`tool: 'ball'`, 2026-12-04): three toy balls in the core,
// circling and beating with the wall's heart. Nothing goes on the hand: the
// game itself puts a ball on the palm once you have reached in.
function ballToy(color) {
  const root = new Group();
  const cols = [0xff4081, 0x00e5ff, 0xffc400];
  const balls = cols.map((c, i) => {
    const m = new Mesh(new SphereGeometry(.026, 24, 16), new MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: .3, roughness: .35 }));
    const h = glowPlane(.1, c, .25); h.position.z = -.01; m.add(h);
    root.add(m); return { m, a: i * Math.PI * 2 / 3 };
  });
  return {
    root,
    tick(T) {
      const p = pulseAt(T - .06);
      for (const b of balls) {
        const a = b.a + T * 1.4;
        b.m.position.set(Math.cos(a) * .032, Math.sin(a) * .032 + .012, Math.sin(a * 2) * .006);
        b.m.scale.setScalar(1 + .12 * p);
      }
    },
  };
}

// Flumpkin paws (`tool: 'paw'`, Kas 2026-12-08: "make the glove design fun"):
// a big round paw of soot-black fuzz with pink squishy toe beans and a palm
// pad, shown palm-first in the core, with two little eyes peeking over the top.
// In the game you wear one on each hand (wearGlove with { paw: true }).
const PAW_FUR = 0x1e1c26, PAW_PAD = 0xff8fc0;
function pawToy(color) {
  const root = new Group();
  const fur = new MeshPhysicalMaterial({ color: PAW_FUR, roughness: .95, sheen: 1, sheenRoughness: .35, sheenColor: new Color(0x8a86a0), emissive: new Color(color), emissiveIntensity: .04 });
  const pad = new MeshPhysicalMaterial({ color: PAW_PAD, roughness: .35, clearcoat: .6, clearcoatRoughness: .3, emissive: new Color(PAW_PAD), emissiveIntensity: .25 });
  const paw = new Mesh(new SphereGeometry(1, 32, 22), fur); paw.scale.set(.052, .056, .03); root.add(paw);
  // fuzzy bumps all round the edge
  for (let i = 0; i < 18; i++) {
    const a = i / 18 * Math.PI * 2, b = new Mesh(new SphereGeometry(.011, 10, 8), fur);
    b.position.set(Math.cos(a) * .05, Math.sin(a) * .054, -.004); root.add(b);
  }
  // the palm pad and four toe beans, facing you (+z)
  const big = new Mesh(new SphereGeometry(1, 24, 16), pad); big.scale.set(.022, .018, .008); big.position.set(0, -.012, .026); root.add(big);
  const beans = [[-.027, .024], [-.009, .036], [.009, .036], [.027, .024]].map(([x, y]) => {
    const m = new Mesh(new SphereGeometry(1, 16, 12), pad); m.scale.set(.0085, .0095, .005); m.position.set(x, y, .022); root.add(m); return m;
  });
  // eyes peeking over the top
  const white = new MeshBasicMaterial({ color: 0xfffdf8 }), dark = new MeshBasicMaterial({ color: 0x15131c });
  const eyes = [-1, 1].map(sx => {
    const g = new Group(); g.position.set(sx * .013, .052, .012);
    const w = new Mesh(new SphereGeometry(.0095, 16, 12), white); w.scale.z = .5; g.add(w);
    const pp = new Mesh(new SphereGeometry(.0048, 12, 10), dark); pp.position.z = .004; g.add(pp);
    root.add(g); return g;
  });
  return {
    root,
    tick(T) {
      const p = pulseAt(T - .06);
      beans.forEach((m, i) => m.scale.setScalar(1).multiply(new Vector3(.0085, .0095, .005)).multiplyScalar(1 + .12 * pulseAt(T - .05 * i)));
      big.scale.set(.022, .018, .008).multiplyScalar(1 + .08 * p);
      const blink = (T % 3.1) < .12 ? .15 : 1;
      for (const e of eyes) e.scale.y = blink;
    },
  };
}

const TOYS = { glove: gloveToy, ball: ballToy, paw: pawToy };
// tools that go on the hand as a glove
export const isGloveTool = kind => kind === 'glove' || kind === 'paw';

// The tool as shown in the reactor's core: the toy with a soft glow behind
// it in the game's colour. tick(T) animates it (call every frame).
export function toolModel(kind, color) {
  const group = new Group();
  const made = (TOYS[kind] ?? gloveToy)(color);
  const glow = glowPlane(.26, color, .55); glow.position.z = -.035;
  made.root.position.y = -.012;  // centred: cuff bottom to fingertips
  group.add(glow, made.root);
  made.tick(0);
  return { group, toy: made.root, glow, tick: T => made.tick(T) };
}

// Two little eyes for the back of a paw (facing +z like the badge): they blink.
function pawEyes() {
  const group = new Group(), white = new MeshBasicMaterial({ color: 0xfffdf8 }), dark = new MeshBasicMaterial({ color: 0x15131c });
  const eyes = [-1, 1].map(sx => {
    const g = new Group(); g.position.set(sx * .0105, 0, 0);
    const w = new Mesh(new SphereGeometry(.0078, 16, 12), white); w.scale.z = .45; g.add(w);
    const p = new Mesh(new SphereGeometry(.004, 12, 10), dark); p.position.set(0, -.0008, .0033); p.scale.z = .5; g.add(p);
    const hl = new Mesh(new SphereGeometry(.0012, 8, 6), white); hl.position.set(.0015, .0012, .0052); g.add(hl);
    group.add(g); return g;
  });
  let t = 0, next = 2;
  return {
    group,
    beat() {
      t += 1 / 72;
      const b = t > next ? Math.max(.1, 1 - Math.sin(Math.min(1, (t - next) / .16) * Math.PI)) : 1;
      if (t > next + .16) { t = 0; next = 1.5 + Math.random() * 3; }
      for (const e of eyes) e.scale.y = b;
    },
  };
}

// Dress the SDK hand model (the visual's `model` group) in a glove.
// Returns {set(k): 0 off .. 1 fully on, update(dt), remove()} or null if the
// hand has no skinned mesh (for example a controller).
// { paw: true }: Flumpkin paws (soot-black fuzz, pink toe beans and palm pad,
// two blinking eyes on the back of the hand instead of the little reactor).
export function wearGlove(model, color, { paw = false } = {}) {
  let skin = null;
  model?.traverse(o => { if (!skin && o.isSkinnedMesh && o.renderOrder !== 999) skin = o; });
  if (!skin || !skin.parent) return null;
  const src = skin.geometry, A = src.attributes, wd = A.wristDist, n = A.position.count;
  let maxWD = .2;
  if (wd) { maxWD = 0; for (let i = 0; i < n; i++) maxWD = Math.max(maxWD, wd.getX(i)); }
  // Fingertips: how much each vertex follows a fingertip bone (the last
  // segment of each finger and thumb), from the SDK model's own skin weights.
  const bones = skin.skeleton?.bones ?? [];
  const isTip = bones.map(b => /phalanx-distal$|-tip$/.test(b.name));
  const tipW = new Float32Array(n);
  if (A.skinIndex && A.skinWeight) {
    for (let i = 0; i < n; i++) for (let c = 0; c < 4; c++) if (isTip[A.skinIndex.getComponent(i, c)]) tipW[i] += A.skinWeight.getComponent(i, c);
  }
  // The glove's geometry shares the SDK's buffers and adds the tip weights.
  // Paws: how much each vertex is a pink pad (palm side of a fingertip: a toe
  // bean; palm side of the hand: the palm pad), from its main bone's frame
  // (WebXR joints: +y out of the back of the hand).
  const padW = new Float32Array(n);
  if (paw && A.skinIndex && A.skinWeight && A.normal) {
    const inv = bones.map((b, i) => new Matrix4().multiplyMatrices(skin.skeleton.boneInverses[i], skin.bindMatrix));
    const nv = new Vector3(), pv = new Vector3();
    for (let i = 0; i < n; i++) {
      let bi = 0, bw = -1;
      for (let c = 0; c < 4; c++) { const w = A.skinWeight.getComponent(i, c); if (w > bw) { bw = w; bi = A.skinIndex.getComponent(i, c); } }
      const name = bones[bi]?.name ?? '';
      nv.fromBufferAttribute(A.normal, i).transformDirection(inv[bi]);
      const palm = Math.max(0, Math.min(1, (-nv.y - .35) / .35));
      if (/(index|middle|ring|pinky)-finger-(phalanx-distal|tip)$/.test(name)) padW[i] = palm;
      else if (/(index|middle|ring)-finger-metacarpal$/.test(name)) {
        pv.fromBufferAttribute(A.position, i).applyMatrix4(inv[bi]);
        padW[i] = palm * (pv.z < -.012 && pv.z > -.06 ? 1 : 0);
      }
    }
  }
  const geo = new BufferGeometry();
  for (const k in A) geo.setAttribute(k, A[k]);
  geo.setIndex(src.index); geo.setAttribute('tipW', new BufferAttribute(tipW, 1)); geo.setAttribute('padW', new BufferAttribute(padW, 1));
  geo.boundingSphere = src.boundingSphere; geo.boundingBox = src.boundingBox;

  const u = {
    uFrom: { value: maxWD + .01 }, uPulse: { value: 0 },
    uEdge: { value: new Color(color).lerp(WHITE, .35) }, uCuff: { value: new Color(SHELL) }, uGlow: { value: bright(color) }, uRim: { value: new Color(color) },
  };
  const mat = paw ? new MeshPhysicalMaterial({ color: PAW_FUR, roughness: .95, sheen: 1, sheenRoughness: .35, sheenColor: new Color(0x8a86a0), emissive: new Color(color), emissiveIntensity: .03 }) : fabric(color, .1);
  if (paw) { u.uCuff.value.set(color).lerp(WHITE, .25); u.uPad = { value: new Color(PAW_PAD) }; }
  if (wd && paw) {
    mat.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, u);
      // Puffier than the glove (fur), the palm and toe pads plumper still.
      sh.vertexShader = 'attribute float wristDist;\nattribute float tipW;\nattribute float padW;\nvarying float vWD;\nvarying float vPad;\nvarying vec3 vLoc;\n' + sh.vertexShader
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n  transformed += normal * (0.006 + 0.003 * padW + 0.003 * (1.0 - smoothstep(0.034, 0.046, wristDist)));\n  vWD = wristDist;\n  vPad = padW;\n  vLoc = position;');
      sh.fragmentShader = 'uniform float uFrom;\nuniform float uPulse;\nuniform vec3 uEdge;\nuniform vec3 uCuff;\nuniform vec3 uGlow;\nuniform vec3 uRim;\nuniform vec3 uPad;\nvarying float vWD;\nvarying float vPad;\nvarying vec3 vLoc;\n'
        + 'float pawHash(vec3 p) { return fract(sin(dot(floor(p), vec3(127.1, 311.7, 74.7))) * 43758.5453); }\n' + sh.fragmentShader
        .replace('#include <color_fragment>', '#include <color_fragment>\n  if (vWD < uFrom) discard;\n  float cuff = 1.0 - smoothstep(0.039, 0.042, vWD);\n'
          + '  float fuzz = pawHash(vLoc * 900.0);\n  float pad = smoothstep(0.45, 0.8, vPad) * (1.0 - cuff);\n'
          + '  diffuseColor.rgb = mix(diffuseColor.rgb * (0.75 + 0.5 * fuzz), uCuff, cuff);\n  diffuseColor.rgb = mix(diffuseColor.rgb, uPad, pad);')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n'
          + '  totalEmissiveRadiance += uEdge * (1.0 - smoothstep(0.0, 0.018, vWD - uFrom)) * 1.4;\n'
          + '  totalEmissiveRadiance += uGlow * (1.0 - smoothstep(0.0012, 0.003, abs(vWD - 0.0435))) * 1.5;\n'
          + '  totalEmissiveRadiance += uPad * pad * (0.22 + 0.12 * uPulse);\n'
          + '  float rim = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 2.0);\n'
          + '  totalEmissiveRadiance += vec3(0.55, 0.52, 0.66) * rim * fuzz * 0.55 * (1.0 - cuff) * (1.0 - pad);');   // fuzzy light on the silhouette
    };
  } else if (wd) {
    mat.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, u);
      // Puffy: the glove stands 4 mm off the hand and the cuff swells round the wrist.
      sh.vertexShader = 'attribute float wristDist;\nattribute float tipW;\nvarying float vWD;\nvarying float vTip;\n' + sh.vertexShader
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n  transformed += normal * (0.004 + 0.0025 * (1.0 - smoothstep(0.034, 0.046, wristDist)));\n  vWD = wristDist;\n  vTip = tipW;');
      sh.fragmentShader = 'uniform float uFrom;\nuniform float uPulse;\nuniform vec3 uEdge;\nuniform vec3 uCuff;\nuniform vec3 uGlow;\nuniform vec3 uRim;\nvarying float vWD;\nvarying float vTip;\n' + sh.fragmentShader
        .replace('#include <color_fragment>', '#include <color_fragment>\n  if (vWD < uFrom) discard;\n  float cuff = 1.0 - smoothstep(0.039, 0.042, vWD);\n  diffuseColor.rgb = mix(diffuseColor.rgb, uCuff, cuff);')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n'
          + '  totalEmissiveRadiance += uEdge * (1.0 - smoothstep(0.0, 0.018, vWD - uFrom)) * 1.4;\n'      // the rolling edge
          + '  totalEmissiveRadiance += uGlow * (1.0 - smoothstep(0.0012, 0.003, abs(vWD - 0.0435))) * 1.5;\n' // neon band on the cuff
          + '  totalEmissiveRadiance += uGlow * smoothstep(0.55, 0.8, vTip) * (0.85 + 0.35 * uPulse);\n'      // glowing fingertips
          + '  float rim = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 3.0);\n'
          + '  totalEmissiveRadiance += uRim * rim * 0.5 * (1.0 - cuff);');                                   // soft neon rim
    };
  } else { mat.transparent = true; mat.opacity = 0; }
  const glove = skin.clone();
  glove.geometry = geo; glove.material = mat; glove.renderOrder = 1; glove.frustumCulled = false; glove.visible = true;
  skin.parent.add(glove);

  // The little reactor on the back of the hand, riding the middle finger's
  // metacarpal bone (WebXR joints: -z runs to the fingertips, +y out of the
  // back of the hand), sitting on the glove's surface.
  const bone = bones.find(b => b.name === 'middle-finger-metacarpal');
  let badge = null;
  if (bone) {
    const bi = bones.indexOf(bone), inv = new Matrix4().multiplyMatrices(skin.skeleton.boneInverses[bi], skin.bindMatrix);
    const v = new Vector3(); let top = .012, z = -.032;
    if (A.skinIndex) {
      let len = .064;
      const next = bones.find(b => b.name === 'middle-finger-phalanx-proximal');
      if (next) len = v.setFromMatrixPosition(new Matrix4().copy(skin.skeleton.boneInverses[bones.indexOf(next)]).invert())
        .applyMatrix4(new Matrix4().copy(skin.skeleton.boneInverses[bi])).length();
      z = -len * .5;
      top = 0;
      for (let i = 0; i < n; i++) {
        v.fromBufferAttribute(A.position, i).applyMatrix4(inv);
        if (Math.abs(v.x) < .012 && Math.abs(v.z - z) < .01) top = Math.max(top, v.y);
      }
      if (top < .005 || top > .04) top = .012;
    }
    badge = paw ? pawEyes() : reactorBadge(color, .014);
    badge.group.rotation.x = -Math.PI / 2;
    badge.group.position.set(0, top + (paw ? .007 : .0045), z);
    badge.group.scale.setScalar(.001);
    bone.add(badge.group);
  }
  let t = 0, k = 0;
  return {
    // Fingertips first (the hand dips into the core), down to the wrist.
    set(kk) {
      k = Math.max(0, Math.min(1, kk));
      if (wd) u.uFrom.value = (1 - k) * (maxWD + .04) - .035; else mat.opacity = k;
      glove.visible = k > .001;
    },
    // The fingertips and the little reactor beat with the wall's heart.
    update(dt) {
      t += dt;
      const p = pulseAt(t);
      u.uPulse.value = p;
      if (badge) {
        const s = Math.max(0, Math.min(1, (k - .55) / .3));
        badge.group.scale.setScalar(Math.max(.001, s * s * (3 - 2 * s)));
        badge.group.visible = k > .56;
        badge.beat(p);
      }
    },
    // The buffers are the SDK's, shared with its hand: free only our own.
    remove() {
      glove.parent?.remove(glove); mat.dispose();
      if (badge) { badge.group.parent?.remove(badge.group); disposeTree(badge.group); }
      for (const name of Object.keys(geo.attributes)) if (name !== 'tipW' && name !== 'padW') geo.deleteAttribute(name);
      geo.setIndex(null); geo.dispose();
    },
  };
}

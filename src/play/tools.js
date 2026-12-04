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

const TOYS = { glove: gloveToy, ball: ballToy };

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

// Dress the SDK hand model (the visual's `model` group) in a glove.
// Returns {set(k): 0 off .. 1 fully on, update(dt), remove()} or null if the
// hand has no skinned mesh (for example a controller).
export function wearGlove(model, color) {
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
  const geo = new BufferGeometry();
  for (const k in A) geo.setAttribute(k, A[k]);
  geo.setIndex(src.index); geo.setAttribute('tipW', new BufferAttribute(tipW, 1));
  geo.boundingSphere = src.boundingSphere; geo.boundingBox = src.boundingBox;

  const u = {
    uFrom: { value: maxWD + .01 }, uPulse: { value: 0 },
    uEdge: { value: new Color(color).lerp(WHITE, .35) }, uCuff: { value: new Color(SHELL) }, uGlow: { value: bright(color) }, uRim: { value: new Color(color) },
  };
  const mat = fabric(color, .1);
  if (wd) {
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
    badge = reactorBadge(color, .014);
    badge.group.rotation.x = -Math.PI / 2;
    badge.group.position.set(0, top + .0045, z);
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
      for (const name of Object.keys(geo.attributes)) if (name !== 'tipW') geo.deleteAttribute(name);
      geo.setIndex(null); geo.dispose();
    },
  };
}

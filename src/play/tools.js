// The reactor tool well (Kas, 2026-12-04): a game can ask for a tool
// (`tool: 'glove'` in its definition). After its portal is chosen, the tool
// floats up in the reactor's core; the player reaches a hand through the
// glass into the core and the tool goes on that hand; pulling the hand back
// out starts the game. When the game ends the tool comes off.
// - toolModel(kind, color): the tool as a little 3D toy, shown in the core.
// - wearGlove(model, color): dresses the SDK's own hand model in a glove.
//   The SDK draws a tracked hand as a skinned mesh (AnimatedHand in
//   @iwsdk/xr-input); a second skinned mesh on the same skeleton follows
//   every finger for free. The glove rolls on from the fingertips to the
//   wrist (the SDK's own `wristDist` vertex attribute) with a bright edge.
// Custom on purpose: the SDK has no hand skinning or tool system; this only
// adds a mesh beside the SDK's hand mesh and never changes the SDK's own.
import {
  Group, Mesh, SphereGeometry, CapsuleGeometry, CylinderGeometry, TorusGeometry, MeshStandardMaterial, Color,
} from '@iwsdk/core';
import { glowPlane } from '../games/kit.js';

const CREAM = 0xf6efe4;
// A soft, toy-like version of the game's colour.
const pastel = color => new Color(color).lerp(new Color(0xffffff), .28);

// A chunky cartoon glove (a mitten with a cuff), about 11 cm tall, palm
// facing +z, fingers up (+y).
function gloveToy(color) {
  const root = new Group(), mat = new MeshStandardMaterial({ color: pastel(color), roughness: .55 });
  const cuffMat = new MeshStandardMaterial({ color: CREAM, roughness: .7 });
  const palm = new Mesh(new SphereGeometry(.032, 24, 16), mat); palm.scale.set(1.05, 1.15, .55); palm.position.y = .012;
  root.add(palm);
  for (let i = 0; i < 4; i++) {
    const f = new Mesh(new CapsuleGeometry(.0085, .03 - Math.abs(i - 1.5) * .004, 6, 12), mat);
    f.position.set((i - 1.5) * .017, .058 - Math.abs(i - 1.5) * .004, 0); f.rotation.z = (i - 1.5) * -.08;
    root.add(f);
  }
  const thumb = new Mesh(new CapsuleGeometry(.009, .022, 6, 12), mat);
  thumb.position.set(.036, .012, .006); thumb.rotation.z = -.9; root.add(thumb);
  const cuff = new Mesh(new CylinderGeometry(.03, .028, .022, 24), cuffMat); cuff.position.y = -.03; root.add(cuff);
  const roll = new Mesh(new TorusGeometry(.03, .006, 10, 24).rotateX(Math.PI / 2), cuffMat); roll.position.y = -.019; root.add(roll);
  return root;
}

const TOYS = { glove: gloveToy };

// The tool as shown in the reactor's core: the toy with a soft glow behind
// it in the game's colour.
export function toolModel(kind, color) {
  const group = new Group();
  const toy = (TOYS[kind] ?? gloveToy)(color);
  const glow = glowPlane(.2, color, .55); glow.position.z = -.03;
  group.add(glow, toy);
  return { group, toy, glow };
}

// Dress the SDK hand model (the visual's `model` group) in a glove.
// Returns {set(k): 0 off .. 1 fully on, remove()} or null if the hand has
// no skinned mesh (for example a controller).
export function wearGlove(model, color) {
  let skin = null;
  model?.traverse(o => { if (!skin && o.isSkinnedMesh && o.renderOrder !== 999) skin = o; });
  if (!skin || !skin.parent) return null;
  const wd = skin.geometry.attributes.wristDist;
  let maxWD = .2;
  if (wd) { maxWD = 0; for (let i = 0; i < wd.count; i++) maxWD = Math.max(maxWD, wd.getX(i)); }
  const u = { uFrom: { value: maxWD + .01 }, uEdge: { value: new Color(color).lerp(new Color(0xffffff), .35) }, uCuff: { value: new Color(CREAM) } };
  const mat = new MeshStandardMaterial({ color: pastel(color), roughness: .55 });
  if (wd) {
    mat.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = 'attribute float wristDist;\nvarying float vWD;\n' + sh.vertexShader
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n  transformed += normal * 0.0025;\n  vWD = wristDist;');
      sh.fragmentShader = 'uniform float uFrom;\nuniform vec3 uEdge;\nuniform vec3 uCuff;\nvarying float vWD;\n' + sh.fragmentShader
        .replace('#include <color_fragment>', '#include <color_fragment>\n  if (vWD < uFrom) discard;\n  diffuseColor.rgb = mix(uCuff, diffuseColor.rgb, smoothstep(0.028, 0.038, vWD));')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += uEdge * (1.0 - smoothstep(0.0, 0.018, vWD - uFrom)) * 1.4;');
    };
  } else { mat.transparent = true; mat.opacity = 0; }
  const glove = skin.clone();
  glove.material = mat; glove.renderOrder = 1; glove.frustumCulled = false; glove.visible = true;
  skin.parent.add(glove);
  return {
    // Fingertips first (the hand dips into the core), down to the wrist.
    set(k) {
      k = Math.max(0, Math.min(1, k));
      if (wd) u.uFrom.value = (1 - k) * (maxWD + .04) - .035; else mat.opacity = k;
      glove.visible = k > .001;
    },
    // The geometry is the SDK's, shared with its hand: only free the material.
    remove() { glove.parent?.remove(glove); mat.dispose(); },
  };
}

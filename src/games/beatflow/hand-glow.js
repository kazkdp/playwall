// Beat Flow's glowing hands (round 3, Kas 2026-12-09): your own hands become
// the cyan (left) and magenta (right) riders, like the orbs in rhythm games
// where the hand IS the light. The SDK's hand visual (@iwsdk/xr-input
// AnimatedHand) is a SkinnedMesh on the tracked skeleton; here each hand gets
// one clone of it (same skeleton, so it follows every finger) drawn with a
// neon rim-light shader: bright at the silhouette, faint in the middle, added
// on top of the passthrough hand (alpha left alone, clip.js GLOW). Same trick
// as src/games/potions/hand-punch.js and the wall's gloves (src/play/tools.js),
// kept inside this game's folder. Only while Beat Flow is open; controllers
// (no hand mesh) just keep their orbs.
import { ShaderMaterial, Color, DoubleSide } from '@iwsdk/core';
import { GLOW } from './clip.js';

const VERT = `
  #include <common>
  #include <skinning_pars_vertex>
  uniform float uPuff;
  varying vec3 vN;
  varying vec3 vV;
  void main() {
    #include <skinbase_vertex>
    #include <beginnormal_vertex>
    #include <skinnormal_vertex>
    #include <defaultnormal_vertex>
    vec3 transformed = position + normal * uPuff;
    #include <skinning_vertex>
    vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
    vN = normalize(transformedNormal);
    vV = -mvPosition.xyz;
    gl_Position = projectionMatrix * mvPosition;
  }
`;
const FRAG = `
  uniform vec3 uColor;
  uniform float uK;
  varying vec3 vN;
  varying vec3 vV;
  void main() {
    float f = 1.0 - abs(dot(normalize(vN), normalize(vV)));
    float rim = pow(f, 2.2);
    vec3 c = uColor * (0.06 + rim * 1.25) * uK + vec3(1.0) * pow(f, 6.0) * 0.35 * uK;
    gl_FragColor = vec4(c, 1.0);
  }
`;

export function createHandGlow(world) {
  const mats = {}, worn = { left: null, right: null };
  for (const side of ['left', 'right']) {
    mats[side] = new ShaderMaterial({
      uniforms: { uColor: { value: new Color() }, uK: { value: 0 }, uPuff: { value: 0.0025 } },
      vertexShader: VERT, fragmentShader: FRAG,
      transparent: true, ...GLOW, depthWrite: false, depthTest: true, side: DoubleSide, toneMapped: false,
    });
  }
  function findSkin(model) {
    let skin = null;
    model?.traverse(o => { if (!skin && o.isSkinnedMesh && o.renderOrder !== 999 && !o.userData.beatGlow && !o.userData.potionPunch) skin = o; });
    return skin;
  }
  function drop(side) {
    const w = worn[side];
    if (!w) return;
    w.clone.removeFromParent();
    worn[side] = null;
  }
  return {
    // look: { left: { hex, k }, right: { hex, k } }, k = brightness (0 hides)
    update(look) {
      for (const side of ['left', 'right']) {
        const model = world?.input?.xr?.visualAdapters?.hand?.[side]?.visual?.model ?? null;
        const skin = findSkin(model);
        if (!skin || !skin.parent) { drop(side); continue; }
        if (worn[side]?.skin !== skin) {
          drop(side);
          const clone = skin.clone();
          clone.material = mats[side];
          clone.renderOrder = 997;          // after the game, before the SDK's outline (999)
          clone.frustumCulled = false;
          clone.userData.beatGlow = true;
          skin.parent.add(clone);
          worn[side] = { skin, clone };
        }
        const L = look[side], m = mats[side];
        m.uniforms.uColor.value.setHex(L.hex);
        m.uniforms.uK.value = L.k;
        worn[side].clone.visible = skin.visible && L.k > 0.01;
      }
    },
    get active() { return !!(worn.left || worn.right); },
    dispose() { drop('left'); drop('right'); mats.left.dispose(); mats.right.dispose(); },
  };
}

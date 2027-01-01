// Beat Flow's glowing hands: your own tracked hands become the cyan (left) and
// magenta (right) riders via a lightweight rim-light clone on the SDK AnimatedHand
// skeleton.
// Tactile upgrade:
//   - Idle: crisp translucent cyan/magenta rim outline (keeps real hands clear).
//   - Riding (uRide): swells slightly with warm inner energy & electric rim glow.
//   - Beat-Pearl pop / drum slap (uPop): blazing white-hot energy surge across
//     the fingers so you physically SEE every pop right on your hands.
import { ShaderMaterial, Color, DoubleSide } from '@iwsdk/core';
import { GLOW } from './clip.js';

const SIDES = ['left', 'right'];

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
  uniform float uRide;
  uniform float uPop;
  varying vec3 vN;
  varying vec3 vV;
  void main() {
    float f = 1.0 - abs(dot(normalize(vN), normalize(vV)));
    float rim = pow(f, 2.0);
    float inner = 0.05 + 0.22 * uRide + 0.38 * uPop;
    vec3 c = uColor * (inner + rim * (1.2 + 0.75 * uRide)) * uK;
    c += vec3(1.0) * (pow(f, 5.0) * (0.35 + 0.45 * uRide) + (0.25 + 0.9 * rim) * uPop) * uK;
    gl_FragColor = vec4(c, 1.0);
  }
`;

export function createHandGlow(world) {
  const mats = {}, worn = { left: null, right: null };
  for (const side of SIDES) {
    mats[side] = new ShaderMaterial({
      uniforms: {
        uColor: { value: new Color() },
        uK: { value: 0 },
        uRide: { value: 0 },
        uPop: { value: 0 },
        uPuff: { value: 0.0025 },
      },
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
    // look: { left: { hex, k, ride, pop }, right: { hex, k, ride, pop } }
    update(look) {
      for (const side of SIDES) {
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
        const ride = L.ride ?? 0, pop = L.pop ?? 0;
        m.uniforms.uColor.value.setHex(L.hex);
        m.uniforms.uK.value = L.k;
        m.uniforms.uRide.value = ride;
        m.uniforms.uPop.value = pop;
        m.uniforms.uPuff.value = 0.0022 + ride * 0.0018 + pop * 0.0042;
        worn[side].clone.visible = skin.visible && L.k > 0.01;
      }
    },
    get active() { return !!(worn.left || worn.right); },
    dispose() { drop('left'); drop('right'); mats.left.dispose(); mats.right.dispose(); },
  };
}

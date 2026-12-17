// Elixir Grove — let the player's REAL hands show in front of the game.
//
// The SDK's hand visual (@iwsdk/xr-input AnimatedHand) draws the tracked hand as
// an invisible depth-only "stencil" SkinnedMesh plus a glowing outline. That
// hides game content BEHIND the hand, but anything drawn before it (the dark
// window, foliage, bottles) still covers the passthrough hand, so fingers look
// like they're behind the game. Here we add one clone of the SDK's own hand mesh
// (same skeleton, same shrink, so the same depth) that writes transparent black
// with no blending after the game has drawn: where the hand is nearest, the
// pixels clear and Quest passthrough shows the real hand.
// No depth sensing is needed (that froze Quest with custom shaders, docs/SDK.md),
// and it only exists while this game is open.
import { ShaderMaterial, NoBlending } from '@iwsdk/core';

const VERT = `
  #include <common>
  #include <skinning_pars_vertex>
  uniform float outlineThickness;
  void main() {
    #include <skinbase_vertex>
    #include <beginnormal_vertex>
    #include <skinnormal_vertex>
    #include <defaultnormal_vertex>
    vec3 transformed = position - normal * outlineThickness;
    #include <skinning_vertex>
    vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

export function createHandPunch(world) {
  const mat = new ShaderMaterial({
    uniforms: { outlineThickness: { value: 0.0012 } }, // same inset as the SDK's stencil hand
    vertexShader: VERT,
    fragmentShader: 'void main() { gl_FragColor = vec4(0.0); }',
    transparent: true,
    blending: NoBlending,
    depthWrite: false,
    depthTest: true,
  });
  const worn = { left: null, right: null };

  function findSkin(model) {
    let skin = null;
    model?.traverse(o => { if (!skin && o.isSkinnedMesh && o.renderOrder !== 999 && !o.userData.potionPunch) skin = o; });
    return skin;
  }

  function drop(side) {
    const w = worn[side];
    if (!w) return;
    w.clone.removeFromParent();
    worn[side] = null;
  }

  return {
    update() {
      for (const side of ['left', 'right']) {
        const model = world?.input?.xr?.visualAdapters?.hand?.[side]?.visual?.model ?? null;
        const skin = findSkin(model);
        if (!skin || !skin.parent) { drop(side); continue; }
        if (worn[side]?.skin !== skin) {
          drop(side);
          const clone = skin.clone();
          clone.material = mat;
          clone.renderOrder = 998;          // after the game, before the SDK's outline (999)
          clone.frustumCulled = false;
          clone.userData.potionPunch = true;
          skin.parent.add(clone);
          worn[side] = { skin, clone };
        }
        worn[side].clone.visible = skin.visible;
      }
    },
    get active() { return !!(worn.left || worn.right); },
    dispose() {
      drop('left');
      drop('right');
      mat.dispose();
    },
  };
}

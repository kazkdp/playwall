// Beach Catch — let the player's REAL hands show in front of the beach ball (copied from Sand Carve).
// Ported from Potion Pour's hand-punch.js (src/games/potions/, Kas 2026-12-08: "use the Potion
// Pour method", never the Depth API; a game may not import from another game's folder).
//
// The SDK's hand visual (@iwsdk/xr-input AnimatedHand) draws the tracked hand as an invisible
// depth-only SkinnedMesh plus a glowing outline. That hides game content BEHIND the hand, but
// anything drawn before it (the sand, the rock, the cavern) still covers the passthrough hand, so
// fingers look like they are inside the wall. Here one clone of the SDK's own hand mesh (same
// skeleton, same shrink, so the same depth) writes transparent black with no blending after the
// game has drawn: where the hand is nearest, the pixels clear and Quest passthrough shows the
// real hand. It is depth-tested, so a gem held in the fingers still wraps naturally: the parts of
// the gem in front of the fingers stay drawn. Only exists while this game is open.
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
const SIDES = ['left', 'right'];

export function createHandCutout(world) {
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
    model?.traverse(o => { if (!skin && o.isSkinnedMesh && o.renderOrder !== 999 && !o.userData.beachCutout && !o.userData.potionPunch) skin = o; });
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
      for (const side of SIDES) {
        const model = world?.input?.xr?.visualAdapters?.hand?.[side]?.visual?.model ?? null;
        const w = worn[side];
        // the common case: the same hand mesh as last frame, nothing to look up
        if (w && w.model === model && w.skin.parent) { w.clone.visible = w.skin.visible; continue; }
        const skin = findSkin(model);
        if (!skin || !skin.parent) { drop(side); continue; }
        drop(side);
        const clone = skin.clone();
        clone.material = mat;
        clone.renderOrder = 998;          // after the game, before the SDK's outline (999)
        clone.frustumCulled = false;
        clone.userData.beachCutout = true;
        skin.parent.add(clone);
        worn[side] = { model, skin, clone };
        clone.visible = skin.visible;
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

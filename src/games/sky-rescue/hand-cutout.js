// Sky Rescue — Real-Hand Passthrough Cutout (zero depth-sensing overhead, Quest 3 safe).
// Clones the IWSDK tracked hand SkinnedMesh (same skeleton, same inset) with transparent-black
// NoBlending at renderOrder 998 so the player's real passthrough fingers wrap naturally around
// the slingshot leather pouch and ammo orb without ever occluding or triggering depth-API stalls.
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
    uniforms: { outlineThickness: { value: 0.0012 } },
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
    model?.traverse(o => {
      if (!skin && o.isSkinnedMesh && o.renderOrder !== 999 && !o.userData.skyRescueCutout && !o.userData.beachCutout && !o.userData.potionPunch) {
        skin = o;
      }
    });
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
        if (w && w.model === model && w.skin.parent) {
          w.clone.visible = w.skin.visible;
          continue;
        }
        const skin = findSkin(model);
        if (!skin || !skin.parent) {
          drop(side);
          continue;
        }
        drop(side);
        const clone = skin.clone();
        clone.material = mat;
        clone.renderOrder = 998;
        clone.frustumCulled = false;
        clone.userData.skyRescueCutout = true;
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

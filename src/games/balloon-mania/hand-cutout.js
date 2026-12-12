// Balloon Mania — Bare-hand skeleton cutout mask (adapted cleanly from PlayWall's
// Potion Pour hand-punch pattern; zero cross-game imports).
// Clones the SDK's tracked AnimatedHand SkinnedMesh onto the same skeleton and
// clears framebuffer alpha with NoBlending at renderOrder 998 so real Quest 3
// passthrough hands slice cleanly through balloons, ribbons, and the wall vault.
import { ShaderMaterial, NoBlending } from '@iwsdk/core';

const HAND_CUTOUT_VERT = `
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

export function createHandCutout(world) {
  const mat = new ShaderMaterial({
    uniforms: { outlineThickness: { value: 0.0012 } },
    vertexShader: HAND_CUTOUT_VERT,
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
      if (!skin && o.isSkinnedMesh && o.renderOrder !== 999 && !o.userData.bmHandCutout) {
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
    material: mat,
    update() {
      for (const side of ['left', 'right']) {
        const model = world?.input?.xr?.visualAdapters?.hand?.[side]?.visual?.model ?? null;
        const skin = findSkin(model);
        if (!skin || !skin.parent) {
          drop(side);
          continue;
        }
        if (worn[side]?.skin !== skin) {
          drop(side);
          const clone = skin.clone();
          clone.material = mat;
          clone.renderOrder = 998;
          clone.frustumCulled = false;
          clone.userData.bmHandCutout = true;
          skin.parent.add(clone);
          worn[side] = { skin, clone };
        }
        worn[side].clone.visible = skin.visible;
      }
    },
    get active() {
      return !!(worn.left || worn.right);
    },
    dispose() {
      drop('left');
      drop('right');
      mat.dispose();
    },
  };
}

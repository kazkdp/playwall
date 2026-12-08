// Beat Flow's window onto the tunnel (see docs/DEPTH-WINDOW.md).
// Two ways of only being seen through the wall:
// 1. The tunnel itself (always behind the glass) uses the stencil recipe:
//    an invisible mask the size of the wall writes WORLD_REF, and the tunnel's
//    materials draw only where the stencil holds it (inWorld()).
// 2. Things that fly OUT of the tunnel into the room (rails, orbs, tiles,
//    sparks...) can't use the stencil, since they must show in the room too.
//    windowClip() patches their shaders instead: a fragment behind the glass
//    (wall z < 0) is dropped unless the line from the player's eye to it
//    passes through the wall's rectangle. In front of the glass nothing
//    changes. Plain three.js material patching; the SDK has no portal.
import { CustomBlending, AddEquation, SrcAlphaFactor, OneFactor, ZeroFactor, Mesh, PlaneGeometry, MeshBasicMaterial, Vector2, Vector3, Matrix4, AlwaysStencilFunc, EqualStencilFunc, ReplaceStencilOp, KeepStencilOp } from '@iwsdk/core';

export const WORLD_REF = 128;   // no low five bits, so the wall's dimension never draws over it

export function createWindow(PW, PH) {
  const U = { uEyeW: { value: new Vector3(0, 0, 1) }, uHalf: { value: new Vector2(PW / 2 - 0.004, PH / 2 - 0.004) }, uToWall: { value: new Matrix4() } };
  const maskGeo = new PlaneGeometry(PW - 0.008, PH - 0.008);
  const maskMat = new MeshBasicMaterial({
    colorWrite: false, depthWrite: false, depthTest: false,
    stencilWrite: true, stencilRef: WORLD_REF, stencilFunc: AlwaysStencilFunc,
    stencilFail: ReplaceStencilOp, stencilZFail: ReplaceStencilOp, stencilZPass: ReplaceStencilOp,
  });
  const mask = new Mesh(maskGeo, maskMat); mask.renderOrder = -90; mask.position.z = 0.001;
  // GLSL for hand-written shaders: declare GLSL_FRAG_HEAD, call `windowDiscard(p)` with the wall-space position
  const GLSL_FRAG_HEAD = `uniform vec3 uEyeW; uniform vec2 uHalf;
    void windowDiscard(vec3 p) {
      if (p.z < 0.0) {
        if (uEyeW.z < 0.05) discard;
        vec3 d = p - uEyeW; float t = -uEyeW.z / d.z; vec2 h = uEyeW.xy + d.xy * t;
        if (abs(h.x) > uHalf.x || abs(h.y) > uHalf.y) discard;
      }
    }\n`;
  return {
    mask, U, GLSL_FRAG_HEAD,
    // eye: the live head in wall coordinates; freeWorld: the room group's matrixWorld
    update(eye, freeWorld) { U.uEyeW.value.copy(eye); U.uToWall.value.copy(freeWorld).invert(); },
    // patch a built-in material so it is only seen through the wall when behind it
    windowClip(mat) {
      const prev = mat.onBeforeCompile;
      mat.onBeforeCompile = (sh, r) => {
        prev?.call(mat, sh, r);
        sh.uniforms.uEyeW = U.uEyeW; sh.uniforms.uHalf = U.uHalf; sh.uniforms.uToWall = U.uToWall;
        sh.vertexShader = 'uniform mat4 uToWall;\nvarying vec3 vWallP;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
          { vec4 bwP = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            bwP = instanceMatrix * bwP;
          #endif
            vWallP = (uToWall * modelMatrix * bwP).xyz; }`);
        sh.fragmentShader = 'varying vec3 vWallP;\n' + GLSL_FRAG_HEAD + sh.fragmentShader.replace('void main() {', 'void main() {\n  windowDiscard(vWallP);');
      };
      const key = mat.customProgramCacheKey?.bind(mat);
      mat.customProgramCacheKey = () => 'bfwin|' + (key ? key() : '');
      mat.needsUpdate = true;
      return mat;
    },
    // a tunnel material: drawn only where the mask wrote WORLD_REF
    inWorld(mat) {
      mat.stencilWrite = true; mat.stencilRef = WORLD_REF; mat.stencilFunc = EqualStencilFunc; mat.stencilFuncMask = 0xff;
      mat.stencilFail = mat.stencilZFail = mat.stencilZPass = KeepStencilOp;
      return mat;
    },
    dispose() { mask.removeFromParent(); maskGeo.dispose(); maskMat.dispose(); },
  };
}

// Additive glow that leaves the framebuffer's alpha alone. Three's
// AdditiveBlending also adds the fragment's alpha, and on Quest the
// framebuffer alpha hides passthrough, so faint glows over the room show as
// dark blobs (found in Floor is Lava, 2026-12-08). Spread into a material's
// parameters instead of `blending: AdditiveBlending`.
export const GLOW = {
  blending: CustomBlending, blendEquation: AddEquation, blendEquationAlpha: AddEquation,
  blendSrc: SrcAlphaFactor, blendDst: OneFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor,
};

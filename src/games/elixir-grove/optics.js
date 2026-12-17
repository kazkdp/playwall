// The wall's IWSDK IBLTexture owns a prefiltered RoomEnvironment. Physical
// glass picks it up automatically. Give the custom water shaders the same
// cube-UV map, without generating or disposing a second probe.
import { CubeUVReflectionMapping, Matrix3, Matrix4 } from '@iwsdk/core';

export function createRoomReflections(scene) {
  const map = scene?.environment;
  if (map?.mapping !== CubeUVReflectionMapping) return () => {};
  const rotation = new Matrix3().setFromMatrix4(new Matrix4().makeRotationFromEuler(scene.environmentRotation)).transpose();
  const uniforms = {
    envMap: { value: map },
    envMapRotation: { value: rotation },
    envMapIntensity: { value: scene.environmentIntensity },
  };
  return material => {
    // The SDK's Three renderer derives cube atlas dimensions and shader
    // defines from material.envMap, even for a ShaderMaterial.
    material.envMap = map;
    Object.assign(material.uniforms, uniforms);
  };
}

export const ROOM_REFLECTION = /* glsl */ `
#include <cube_uv_reflection_fragment>
#include <envmap_common_pars_fragment>
vec3 roomReflection(vec3 normalW, vec3 eye) {
  #ifdef ENVMAP_TYPE_CUBE_UV
    vec3 ray = envMapRotation * reflect(-eye, normalW);
    // One filtered fetch at the sharpest level. Compress the brightest
    // panels so glints keep their shape over a saturated potion.
    vec3 light = bilinearCubeUV(envMap, ray, CUBEUV_MAX_MIP) * envMapIntensity;
    return light / (1.0 + light * 0.32);
  #else
    return vec3(0.0);
  #endif
}
`;

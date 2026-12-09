import * as T from '@iwsdk/core';

// Paired eye patches measured in the supplied Meshy model's bind coordinates.
// Compress the dark eye surface and draw surrounding fur down over the socket.
export function addBlink(mesh) {
  const geometry = mesh.geometry;
  const positions = geometry.attributes.position;
  const deltas = new Float32Array(positions.count * 3);
  const eyes = [[-.781, .215, .358], [-.628, .237, .351]];
  for (let i = 0; i < positions.count; i++) {
    for (const [x, y, z] of eyes) {
      const dx = (positions.getX(i) - x) / .049;
      const dy = positions.getY(i) - y;
      const dz = (positions.getZ(i) - z) / .069;
      const edge = dx * dx + (dy / .051) ** 2 + dz * dz;
      const weight = 1 - T.MathUtils.smoothstep(edge, .16, 1);
      deltas[i * 3 + 1] -= weight * (dy + .004) * .94;
    }
  }
  geometry.morphTargetsRelative = true;
  geometry.morphAttributes.position = [new T.Float32BufferAttribute(deltas, 3)];
  mesh.updateMorphTargets();
  return mesh;
}

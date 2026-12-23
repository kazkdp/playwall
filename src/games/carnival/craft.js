// Painted geometry: many small shapes merged into one mesh, with the colour
// and soft light baked into the vertices. Shapes that carry a picture keep
// their own uv; the rest point at the picture's white corner (0, 0).
import { Color, BufferAttribute } from '@iwsdk/core';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const c = new Color();
export function paint(geo, color, { lit = true, uv = null } = {}) {
  const g = geo.index ? geo.toNonIndexed() : geo, P = g.attributes.position, N = g.attributes.normal, out = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) {
    c.set(color);
    if (lit) c.multiplyScalar(.62 + .3 * Math.max(0, N.getZ(i)) + .22 * N.getY(i) - .06 * N.getX(i));
    out.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new BufferAttribute(out, 3));
  const U = g.attributes.uv;
  for (let i = 0; i < P.count; i++) uv ? U.setXY(i, uv[0] + U.getX(i) * uv[2], uv[1] + U.getY(i) * uv[3]) : U.setXY(i, 0, 0);
  g.deleteAttribute('normal');
  return g;
}
export const merge = list => { const g = mergeGeometries(list); for (const x of list) x.dispose(); return g; };

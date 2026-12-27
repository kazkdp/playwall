// The same linear-light pigment for folded sheets, moving spines and GLBs.
// The species chooses where the light travels. Keep it on the paper itself.
import { Triangle, Vector3 } from '@iwsdk/core';

export const PAPER_PAINT = `
vec3 paperSpectrum(float band) {
  return .52+.46*cos(6.2831853*(band+vec3(0.,.667,.333)));
}
vec3 pigmentLight(vec3 ink, float wet, float depth, float light, float edge) {
  // Keep the underside saturated without flattening the darker folds.
  return ink*wet*clamp(depth,.52,1.12)*(.36+.11*light+.20*edge);
}
float foldPulse(float age, float path) {
  float beat=age-(.21+.51*clamp(path,0.,1.));
  return smoothstep(-.09,.045,beat)*(1.-smoothstep(.05,.29,beat));
}`;

// Forgiving hit volumes extend past the paper. Project once at impact onto
// the actual resting sheet. Exclude the tucked-away return envelope.
export function anchorWash(geometry, contact, out) {
  const p = geometry.attributes.position;
  const end = geometry.userData.sheetVertices ?? p.count;
  const tri = new Triangle(), point = new Vector3();
  const origin = contact === out ? contact.clone() : contact;
  let nearest = Infinity;
  for (let i=0; i<end; i+=3) {
    tri.a.fromBufferAttribute(p,i);
    tri.b.fromBufferAttribute(p,i+1);
    tri.c.fromBufferAttribute(p,i+2);
    tri.closestPointToPoint(origin, point);
    const d = point.distanceToSquared(origin);
    if (d < nearest) { nearest = d; out.copy(point); }
  }
}

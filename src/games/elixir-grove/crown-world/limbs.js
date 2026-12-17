// Our own giant tree: the great limb under the hole that the vines root
// in, a side branch with the courier's perch, and boughs rising into the
// near foliage. One bark draw for all of them.
import { CatmullRomCurve3, Mesh, ShaderMaterial, TubeGeometry, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CLIP, EYE, SKY } from './shared.js';



// Tapered tube: scale each ring's offset from the curve by `radius(t)`.
function limb(points, r0, r1, segments = 48, radial = 14) {
  const curve = new CatmullRomCurve3(points);
  const geo = new TubeGeometry(curve, segments, 1, radial, false);
  const pos = geo.attributes.position, uv = geo.attributes.uv, centre = new Vector3(), p = new Vector3();
  for (let i = 0; i < pos.count; i++) {
    const t = uv.getX(i);
    curve.getPointAt(Math.min(1, t), centre);
    p.fromBufferAttribute(pos, i).sub(centre);
    const r = r0 + (r1 - r0) * t;
    p.multiplyScalar(r).add(centre);
    pos.setXYZ(i, p.x, p.y, p.z);
    uv.setXY(i, t * curve.getLength() / (r0 + r1), uv.getY(i));
  }
  geo.computeVertexNormals();
  return geo;
}

// Wall metres. The top of the great limb runs just under the soil joint
// and the low runner, so the stalk and both climbs grow out of real bark.
export function limbCurves(w, h, soil, fit) {
  const R = .24;
  const { perch } = fit.destination;
  const y = soil.y - R + .004, z = soil.z - .02;
  const main = [
    [new Vector3(-w * .5 - 2.6, y - .9, z - 2.2), new Vector3(-w * .5 - .8, y - .18, z - .35),
      new Vector3(soil.x, y, z), new Vector3(w * .12, y - .006, z + .015), new Vector3(w * .38, y - .02, z - .06),
      new Vector3(w * .5 + .5, y - .35, z - 1.0), new Vector3(w * .5 + 1.4, y - 1.6, z - 3.2)], R, .16];
  const perchBranch = [
    [new Vector3(w * .36, y + R * .5, z - .1), new Vector3(perch.x - .28, perch.y - .07, perch.z * .55),
      new Vector3(perch.x - .05, perch.y - .028, perch.z + .05), new Vector3(perch.x + .2, perch.y - .01, perch.z - .12),
      new Vector3(perch.x + .5, perch.y + .06, perch.z - .2)], .065, .018];
  // Thick boughs rising at the edges of the view, so the hole is framed by
  // our own tree rather than crossed by it.
  const leftBough = [
    [new Vector3(-w * .5 - 1.0, y - .2, z - .7), new Vector3(-w * .5 - 1.5, y + h * .5, -1.6),
      new Vector3(-w * .5 - 1.5, h * .5 + .5, -1.9), new Vector3(-w * .5 - 1.1, h * .5 + 1.4, -2.2)], .22, .1];
  const rightBough = [
    [new Vector3(w * .5 + .5, y - .35, z - 1.0), new Vector3(w * .5 + 1.5, y + h * .4, -2.4),
      new Vector3(fit.roost.x + 1.1, fit.roost.y + .3, fit.roost.z - .5), new Vector3(w * .5 + 1.8, h * .5 + 1.2, -3.8)], .2, .09];
  const overhead = [
    [new Vector3(-w * .5 - .85, h * .5 + .9, -1.9), new Vector3(-.2, h * .5 + 1.15, -2.4),
      new Vector3(.7, h * .5 + 1.3, -3.4), new Vector3(w * .5 + 1.3, h * .5 + 1.0, -3.6)], .14, .08];
  return [main, perchBranch, leftBough, rightBough, overhead];
}

export function createLimbs(root, u, w, h, soil, fit) {
  const parts = limbCurves(w, h, soil, fit).map(([pts, a, b], i) => limb(pts, a, b, i ? 32 : 64, i ? 10 : 18));
  const geo = mergeGeometries(parts);
  for (const p of parts) p.dispose();
  u.soil.value.copy(soil);
  const mat = new ShaderMaterial({
    uniforms: u,
    vertexShader: /* glsl */ `
      varying vec3 vWorld, vEye, vNormal;
      varying vec2 vUv;
      uniform float wind, time;
      void main(){
        vec3 p=position;
        vWorld=p; vNormal=normal; vUv=uv;
        ${EYE}
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader: /* glsl */ `
      ${CLIP}
      ${SKY}
      uniform vec3 soil;
      uniform vec4 junction;
      varying vec3 vNormal;
      varying vec2 vUv;
      void main(){
        if(hidden(vWorld)) discard;
        vec3 n=normalize(vNormal);
        // Deep vertical bark plates and fissures along the limb.
        float around=vUv.y*6.2832;
        float plates=noise(vec2(vUv.x*1.3,around*2.2))*.6+noise(vec2(vUv.x*4.,around*5.))*.4;
        float fissure=smoothstep(.36,.18,abs(fract(around*2.4+.6*noise(vec2(vUv.x*.8,around)))-.5));
        vec3 bark=mix(vec3(.30,.21,.15),vec3(.46,.36,.27),plates)*(1.-.55*fissure);
        // Moss and lichen on the upper side.
        float moss=smoothstep(.7,1.,n.y+.3*noise(vWorld.xz*7.)-.2);
        bark=mix(bark,mix(vec3(.22,.32,.12),vec3(.36,.46,.18),plates),moss*.7);
        float diff=max(dot(n,sunDir),0.);
        vec3 c=bark*(ambient*(.6+.4*n.y)+sunCol*.85*diff);
        // The soil joint lights in the poured colour when a dose arrives.
        vec3 d=vWorld-soil;
        float age=time-junction.w;
        c+=junction.rgb*max(0.,1.-age*.7)*step(0.,age)*exp(-dot(d,d)*90.)*1.4;
        gl_FragColor=vec4(hazed(c,vWorld),1.);
      }`,
  });
  const mesh = new Mesh(geo, mat);
  mesh.name = 'Great limb';
  mesh.frustumCulled = false;
  root.add(mesh);
  return mesh;
}


import * as T from 'three';
import { mesh, windowed } from './art.js';

// Four strips in the same buffer. Local X runs from the shackle to the
// pivot. The coil pair counter-rotates about X independently of the links.
function strips() {
  const positions = [], uv = [], indices = [];
  const segments = 96;
  for (let band = 0; band < 4; band++) {
    for (let i = 0; i <= segments; i++) {
      const u = i / segments, a = positions.length / 3;
      for (let edge = -1; edge <= 1; edge += 2) {
        positions.push(u, edge, band);
        uv.push(u, edge);
      }
      if (i) indices.push(a - 2, a - 1, a, a, a - 1, a + 1);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  return geo;
}

const vertexShader = `
  uniform float prog, clockTime, span, rim;
  uniform mat4 toGlass;
  varying vec2 glass, tex;
  varying float coil;
  void main() {
    float band = position.z;
    coil = step(1.5, band);
    float turn = clockTime * (4. + 6.5 * prog);
    float a = coil < .5 ? band * 1.5707963
      : uv.x * 50.26548 + (band < 2.5 ? turn : -turn + 3.14159265);
    float scale = .72 + prog * .92;
    float radius = mix(uv.y * .035, .021 + uv.y * .0038, coil);
    vec2 offset = vec2(cos(a),sin(a)) * radius * scale;
    float phase = uv.x * mix(10.5, 25.5, prog) * 3.14159265;
    float beat = clockTime * (19. + 42. * prog);
    offset += vec2(sin(phase) * cos(beat), cos(phase) * sin(beat))
      * sin(uv.x * 3.14159265) * mix(.008, .032, prog);
    vec4 point = vec4(span * uv.x, offset, 1.);
    glass = (toGlass * modelMatrix * point).yz;
    vec2 eye = (toGlass * vec4(cameraPosition, 1.)).yz;
    glass.x = (glass.x - rim) * eye.y + (rim - eye.x) * glass.y;
    tex = uv;
    gl_Position = projectionMatrix * modelViewMatrix * point;
  }`;

const fragmentShader = `
  uniform float prog, flash, sideSign;
  varying vec2 glass, tex;
  varying float coil;
  void main() {
    if (sideSign > 0. ? (glass.y < 0. || glass.x > 0.) : glass.y >= 0.) discard;
    float edge = 1. - smoothstep(.03, 1., abs(tex.y));
    float alpha = mix(.34 * edge, .86 * edge, coil);
    vec3 heat = mix(vec3(1.,.26,.019), vec3(1.,.9,.49), prog * prog);
    heat += edge * vec3(.23,.19,.18) * (prog + flash);
    gl_FragColor = vec4(heat, alpha * (.28 + .72 * prog + flash));
    #include <colorspace_fragment>
  }`;

export function tension(root, toGlass, rim, flash) {
  const geometry = strips(), axis = new T.Vector3(1, 0, 0);
  const prog = { value: 0 }, clockTime = { value: 0 }, span = { value: 0 };
  function half(far) {
    const material = new T.ShaderMaterial({
      vertexShader, fragmentShader, side: T.DoubleSide, transparent: true,
      forceSinglePass: true, depthWrite: false, toneMapped: false,
      uniforms: { toGlass: { value: toGlass }, rim: { value: rim }, flash,
        sideSign: { value: far ? -1 : 1 }, prog, clockTime, span },
    });
    const part = mesh(root, geometry, far ? windowed(material) : material);
    part.frustumCulled = false;
    part.name = 'TensionSheath';
    part.visible = false;
    return part;
  }
  const near = half(false), far = half(true);
  return (p, time, start, direction, length) => {
    far.visible = p.phase === 'held';
    near.visible = far.visible && start.z > -.08;
    if (!far.visible) return;
    prog.value = p.prog;
    clockTime.value = time;
    span.value = length;
    far.position.copy(start);
    far.quaternion.setFromUnitVectors(axis, direction);
    near.position.copy(start);
    near.quaternion.copy(far.quaternion);
  };
}

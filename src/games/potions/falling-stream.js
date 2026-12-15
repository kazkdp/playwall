// One dynamic surface per live pour, including the last two detached drops.
// All positions are in stage space. No screen-facing ribbons in either eye.
import {
  BufferGeometry, Float32BufferAttribute, DynamicDrawUsage, Vector3, Color, ShaderMaterial,
} from '@iwsdk/core';
import { GRAVITY, distanceFallen, sampleFlight, createFlight } from './stream-physics.js';

const SECTIONS = 64;
const SIDES = 12;
const DROP_RINGS = 9;
const RINGS = SECTIONS + 1 + 3 * DROP_RINGS;
const clamp01 = x => Math.max(0, Math.min(1, x));
const sin = new Float32Array(SIDES), cos = new Float32Array(SIDES);
for (let i = 0; i < SIDES; i++) {
  sin[i] = Math.sin(i * 2 * Math.PI / SIDES);
  cos[i] = Math.cos(i * 2 * Math.PI / SIDES);
}

// Thin transmitted edges, a soft core and two reflected strips. Surface normals
// follow the swell and constriction of the moving liquid, including the tips.
const vertexShader = /* glsl */ `
varying vec3 vNormalW;
varying vec3 vEye;
uniform vec3 uColor;
varying vec3 vColor;
void main() {
  vec4 pos = vec4(position, 1.0);
  vec3 n = normal;
  vColor = uColor;
  #ifdef USE_INSTANCING_COLOR
    pos = instanceMatrix * pos;
    // Inverse transpose for stretched droplets, including rotated instances.
    mat3 m = mat3(instanceMatrix);
    vec3 squared = vec3(dot(m[0], m[0]), dot(m[1], m[1]), dot(m[2], m[2]));
    n = m * (n / max(squared, vec3(1e-10)));
    vColor = instanceColor;
  #endif
  vec4 world = modelMatrix * pos;
  vNormalW = mat3(modelMatrix) * n;
  vEye = cameraPosition - world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;
const fragmentShader = /* glsl */ `
varying vec3 vColor;
varying vec3 vNormalW;
varying vec3 vEye;
void main() {
  vec3 n = normalize(vNormalW);
  vec3 v = normalize(vEye);
  float nv = clamp(dot(n, v), 0.0, 1.0);
  float edge = (1.0 - nv) * (1.0 - nv);
  vec3 reflection = reflect(-v, n);
  float key = pow(max(0.0, dot(reflection, normalize(vec3(-0.74, 0.32, 0.6)))), 20.0);
  float strip = pow(max(0.0, dot(normalize(reflection.xz), vec2(0.8, 0.6))), 42.0);
  #ifdef AIR_BUBBLE
    // Clear centre, bright curved rim, an overhead glint and a softer
    // inverted reflection caught on the underside of the air pocket.
    float rim = smoothstep(0.24, 0.90, 1.0 - nv);
    float lower = pow(max(0.0, dot(reflection, normalize(vec3(0.2, -0.9, 0.35)))), 5.0);
    float shine = key + 0.42 * lower + 0.78 * rim;
    vec3 film = vColor * (0.24 + 0.48 * rim) + vec3(0.93, 0.99, 1.0) * shine;
    gl_FragColor = vec4(film, min(0.97, 0.25 + shine));
  #else
    float shine = key * 0.72 + strip * 0.45 + edge * 0.28;
    vec3 body = vColor * (0.90 + 0.36 * nv + 0.76 * edge);
    gl_FragColor = vec4(body + vec3(1.0, 0.98, 0.91) * shine, min(1.0, 0.82 + edge * 0.16 + shine * 0.25));
  #endif
}
`;

export function createStreamMaterial(bubble = false) {
  return new ShaderMaterial({
    defines: bubble ? { AIR_BUBBLE: 1 } : {},
    vertexShader, fragmentShader, transparent: true, depthWrite: false,
    uniforms: { uColor: { value: new Color() } },
  });
}

export function createFallingStream() {
  const flight = createFlight();
  const geo = new BufferGeometry();
  const mat = createStreamMaterial();
  const position = new Float32BufferAttribute(RINGS * SIDES * 3, 3).setUsage(DynamicDrawUsage);
  const normal = new Float32BufferAttribute(RINGS * SIDES * 3, 3).setUsage(DynamicDrawUsage);
  geo.setAttribute('position', position);
  geo.setAttribute('normal', normal);
  const indices = [];
  for (let i = 0; i < RINGS - 1; i++) {
    if (i >= SECTIONS && (i - SECTIONS) % DROP_RINGS === 0) continue;
    for (let j = 0; j < SIDES; j++) {
      const a = i * SIDES + j, b = i * SIDES + (j + 1) % SIDES;
      indices.push(a, b, a + SIDES, b, b + SIDES, a + SIDES);
    }
  }
  geo.setIndex(indices);

  const centres = Array.from({ length: RINGS }, () => new Vector3());
  const radii = new Float32Array(RINGS);
  const tangent = new Vector3(), axis = new Vector3(), side = new Vector3();
  const drop = new Vector3(), direction = new Vector3();

  // Sample the actual historic lip position for each section. Gravity drives
  // descent, while gentle sideways guidance keeps the jet inside a tilted neck.
  function path(out, age, mouth, up, end) {
    const f = flight;
    const s = sampleFlight(f, age);
    const d = distanceFallen(f.speed, age);
    const entry = distanceFallen(f.speed, f.mouthTime);
    if (age < f.mouthTime) {
      const t = age / f.mouthTime, left = 1 - t;
      const curve = t * left * Math.min(0.07, entry);
      out.set(
        mouth.x + (s.x - mouth.x) * left * left + up.x * curve,
        s.y + (mouth.y - s.y) * d / entry,
        mouth.z + (s.z - mouth.z) * left * left + up.z * curve
      );
      // Small travelling bends are strongest in the unsupported middle.
      const sway = t * left * Math.min(0.016, entry * 0.095);
      out.x += sway * Math.sin(4.6 * s.phase + age * 10);
      out.z += sway * Math.sin(7.3 * s.phase - age * 8);
    } else {
      const inside = distanceFallen(f.speed, f.duration) - entry;
      const u = clamp01((d - entry) / Math.max(0.0001, inside));
      const guide = inside * 0.5;
      out.lerpVectors(mouth, end, u * u).addScaledVector(up, -2 * (1 - u) * u * guide);
    }
    return s.flow;
  }

  // Parallel transport avoids a sudden twist when the pour crosses a world axis.
  function sweep(first, last) {
    for (let i = first; i <= last; i++) {
      const a = Math.max(first, i - 1), b = Math.min(last, i + 1);
      tangent.subVectors(centres[b], centres[a]);
      const length = tangent.length();
      if (length < 1e-7) tangent.set(0, -1, 0);
      else tangent.divideScalar(length);
      if (i === first || Math.abs(axis.dot(tangent)) > 0.995) {
        if (Math.abs(tangent.x) < 0.9) axis.set(1, 0, 0);
        else axis.set(0, 0, 1);
      }
      side.crossVectors(tangent, axis).normalize();
      axis.crossVectors(side, tangent);
      const slope = (radii[b] - radii[a]) / Math.max(length, 0.00001);
      const k = 1 / Math.sqrt(1 + slope * slope);
      const p = centres[i], r = radii[i];
      for (let j = 0; j < SIDES; j++) {
        const x = axis.x * cos[j] + side.x * sin[j];
        const y = axis.y * cos[j] + side.y * sin[j];
        const z = axis.z * cos[j] + side.z * sin[j];
        const index = i * SIDES + j;
        position.setXYZ(index, p.x + x * r, p.y + y * r, p.z + z * r);
        normal.setXYZ(index, (x - slope * tangent.x) * k, (y - slope * tangent.y) * k, (z - slope * tangent.z) * k);
      }
    }
  }

  function update(mouth, up, end) {
    const f = flight;
    const { head, tail, mouthTime, duration, speed } = f;
    const length = head - tail;
    const strand = length > 0.0001;
    if (strand) {
      // Put one ring exactly in the aperture whenever the visible jet crosses it.
      const split = Math.round(clamp01((mouthTime - tail) / length) * SECTIONS);
      const pivot = split === 0 ? tail : split === SECTIONS ? head : mouthTime;
      const startD = distanceFallen(speed, tail), endD = distanceFallen(speed, head);
      for (let i = 0; i <= SECTIONS; i++) {
        // Reserve more sections at the foot so the jet can curve smoothly
        // into the pool without losing the exact ring at the bottle mouth.
        const t = (i - split) / Math.max(1, SECTIONS - split);
        const age = i < split ? tail + (pivot - tail) * i / split
          : split === SECTIONS ? head : pivot + (head - pivot) * t * (1.75 - 0.75 * t);
        const flow = path(centres[i], age, mouth, up, end);
        const d = distanceFallen(speed, age);
        // Continuity: cross-sectional area shrinks as the falling jet speeds up.
        const stretch = Math.sqrt(speed / (speed + GRAVITY * age));
        const pinch = clamp01((flow - 0.28) / 0.24);
        const thread = 1 - (1 - pinch) * clamp01(d / 0.035);
        const corrugation = 1 + 0.065 * Math.sin(15.2 * f.scratch.phase + age * 7);
        let radius = Math.min(0.0061, 0.00365 * Math.sqrt(flow)) * stretch * thread * corrugation;
        if (f.time < duration) {
          const tip = clamp01((endD - d) / 0.010);
          radius *= Math.sqrt(tip * (2 - tip)) * (1 + 0.55 * Math.sin(Math.PI * tip));
        } else {
          // Surface tension rounds the junction into a small liquid foot.
          const wet = clamp01(1 - (endD - d) / 0.009);
          radius *= 1 + 1.18 * wet * wet * wet;
        }
        if (!f.feeding) {
          const back = clamp01((d - startD) / 0.014);
          radius *= Math.sqrt(back * (2 - back)) * (1 + 0.28 * Math.sin(Math.PI * back));
        }
        radii[i] = radius;
      }
      sweep(0, SECTIONS);
    }

    // Occasionally a small satellite breaks away on the surge after an
    // intake of air. It rejoins the core before the narrow receiver throat.
    let drops = 0;
    for (let i = 0; i < 3; i++) {
      const satellite = i === 2;
      if (!satellite && f.feeding) continue;
      const age = satellite ? f.time - f.satellite : f.age + f.separation * (i ? 0 : 0.48);
      if (age >= duration || (satellite && (age >= mouthTime || age < tail))) continue;
      path(drop, age, mouth, up, end);
      path(direction, age + 0.0005, mouth, up, end);
      direction.sub(drop).normalize();
      let size = (i ? 0.0028 : 0.0041) * clamp01(f.separation / 0.014);
      if (satellite) {
        const spread = Math.sin(Math.PI * age / mouthTime);
        drop.x += f.side * spread * 0.011;
        drop.z += spread * 0.005;
        size = 0.0022 * Math.sqrt(spread);
      }
      const first = SECTIONS + 1 + drops * DROP_RINGS;
      for (let j = 0; j < DROP_RINGS; j++) {
        const a = j * Math.PI / (DROP_RINGS - 1);
        centres[first + j].copy(drop).addScaledVector(direction, -Math.cos(a) * size * 1.32);
        radii[first + j] = size * Math.sin(a) * (1 - 0.14 * Math.cos(a));
      }
      sweep(first, first + DROP_RINGS - 1);
      drops++;
    }
    const start = strand ? 0 : SECTIONS;
    geo.setDrawRange(start * SIDES * 6, ((strand ? SECTIONS : 0) + drops * (DROP_RINGS - 1)) * SIDES * 6);
    position.needsUpdate = normal.needsUpdate = true;
  }

  return { geo, mat, flight, update };
}

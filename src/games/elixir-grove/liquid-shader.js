// Elixir Grove v3 — Optical Translucent Water/Elixir & Real IWSDK IBL PBR Glass.
// Five-pass render order without a transmission pass:
//   1: Outer glass back inner wall (BackSide, depthWrite: false)
//   2: Liquid back wall (BackSide, transparent Beer-Lambert absorption + far-depth bubbles)
//   3: True 3D Meniscus water surface (DoubleSide, matched wave sign, capillary rim + wet spec)
//   4: Liquid front wall (FrontSide, transparent Beer-Lambert jewel body + near-depth bubbles + caustics)
//   5: Outer glass front wall (MeshPhysicalMaterial PBR + IWSDK room IBL + 360° graduation rings)
import {
  LatheGeometry, TorusGeometry, PlaneGeometry, BufferGeometry, Float32BufferAttribute,
  MeshPhysicalMaterial, MeshStandardMaterial, Vector2, Vector3, Vector4, Matrix4, ShaderMaterial, Color,
  DoubleSide, FrontSide, BackSide,
} from '@iwsdk/core';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ROOM_REFLECTION } from './optics.js';
import { CAVITY, FILM_SAMPLES, LIQUID_RADIUS, LIQUID_MIN_Y, LIQUID_MAX_Y, LIP_Y, LIP_INNER_R } from './liquid-physics.js';

// Heroic ~25 cm tall uniform cylindrical apothecary tube (exact 4.0 cm per unit!)
export const BOTTLE_BOTTOM_Y    = -0.114; // thick solid glass pedestal bottom
export const BOTTLE_LOCAL_LIP_Y = LIP_Y;
export const BOTTLE_OUTER_R     =  0.034; // 6.8 cm outer tube diameter

export const ROTOR_SEAT = .035;

export function createBottleGeometries() {
  // Slightly recessed punt, two bevels at the heel, cylindrical measuring
  // body and a rolled lip returning down the inside of the neck. The top
  // opening, grip radius, ledge contact and stream takeoff stay fixed.
  const glassPts = [
    [0, -0.107], [0.012, -0.108], [0.020, -0.112],
    [0.023, BOTTLE_BOTTOM_Y], [0.029, BOTTLE_BOTTOM_Y],
    [0.032, -0.113], [0.034, -0.110], [0.0345, -0.106],
    [0.0345, -0.102], [0.0336, -0.100], [0.0336, -0.098],
    [BOTTLE_OUTER_R, -0.095], [BOTTLE_OUTER_R, -0.088],
    [BOTTLE_OUTER_R, 0.062], [BOTTLE_OUTER_R, 0.070],
    [0.0334, 0.076], [0.0315, 0.082], [0.028, 0.087],
    [0.023, 0.092], [0.021, 0.096], [0.0205, 0.100],
    [0.0205, 0.119], [0.021, 0.123], [0.023, 0.126],
    [0.0265, 0.128], [0.0275, 0.130], [0.0275, 0.133],
    [0.0268, 0.135], [0.025, LIP_Y], [LIP_INNER_R, LIP_Y],
    [0.0208, 0.133], [0.0175, 0.125], [0.0165, 0.099],
  ].map(([r, y]) => new Vector2(r, y));
  // Keep LatheGeometry's analytic normals across the UV seam.
  const glassGeo = new LatheGeometry(glassPts, 48);

  // 2. Close the inner cavity at both ends of the physics profile.
  const liqPts = CAVITY.map(([y, r]) => new Vector2(r, y));
  liqPts.unshift(new Vector2(0, LIQUID_MIN_Y));
  liqPts.push(new Vector2(0, CAVITY.at(-1)[0]));
  const liquidGeo = new LatheGeometry(liqPts, 48);

  // 3. Polar grid disc for true 3D water meniscus surface
  const meniscusGeo = buildMeniscusDiscGeometry(0.13, 22, 48);

  // Turned brass ferrule. Rounded rails flank the recessed channel.
  const collarGeo = new LatheGeometry([
    [0.0205, -0.004], [0.0235, -0.005], [0.0246, -0.0043],
    [0.0248, -0.0032], [0.0237, -0.0023], [0.0237, 0.0023],
    [0.0248, 0.0032], [0.0246, 0.0043], [0.0235, 0.005], [0.0205, 0.004],
  ].map(([r, y]) => new Vector2(r, y)), 40);

  // 5. Chunky beveled cork stopper + wax top seal
  const corkPts = [
    new Vector2(0.000, -0.016),
    new Vector2(0.0145, -0.016),
    new Vector2(0.0175,  0.004),
    new Vector2(0.022,   0.010),
    new Vector2(0.0225,  0.020),
    new Vector2(0.0195,  0.024),
    new Vector2(0.0165,  0.024),
    new Vector2(0.0155,  0.023),
    new Vector2(0.0145,  0.024),
    new Vector2(0.013,   0.025),
    new Vector2(0.000,   0.025),
  ];
  const stopper = new LatheGeometry(corkPts, 36);
  // Sink the feet of a brass loop into the seal. Its apex is also the
  // rotor bearing, so the blades stay attached through the whole tilt.
  const loop = new TorusGeometry(ROTOR_SEAT-.024,.00225,6,14,Math.PI)
    .translate(0,.024,0);
  const corkGeo = mergeGeometries([stopper,loop]);
  stopper.dispose();
  loop.dispose();

  // Parameter grid for the short sheet curling over the rim.
  const rimGeo = new PlaneGeometry(1, 1, 18, 14);
  // Resting glass retains every bevel and the exact cavity profile.
  // At 32 sectors the outer chord falls less than 0.17 mm inside the rim.
  const rack = {
    glassGeo: new LatheGeometry(glassPts, 32),
    liquidGeo: new LatheGeometry(liqPts, 32),
    meniscusGeo: buildMeniscusDiscGeometry(.13, 14, 32),
    collarGeo: new LatheGeometry(collarGeo.parameters.points, 28),
  };
  return { glassGeo, liquidGeo, meniscusGeo, collarGeo, corkGeo, rimGeo, rack };
}

// The cork and stamped wax share one draw. The seal is readable from
// above when a finished bottle is below the player's eye line.
export function createStopperMaterial(liquid) {
  const mat = new MeshStandardMaterial({ color: 0xc28346, roughness: 0.76 });
  mat.onBeforeCompile = shader => {
    shader.uniforms.uSeal = liquid.uTopColor;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vStopper;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvStopper = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vStopper;\nuniform vec3 uSeal;')
      .replace('#include <color_fragment>', `
        #include <color_fragment>
        float r = length(vStopper.xz);
        float wax = step(0.0228, vStopper.y) * (1.0 - smoothstep(0.0145, 0.0155, r));
        vec3 cell = floor(vStopper * vec3(590.0, 1050.0, 590.0));
        vec3 h = fract(cell * vec3(0.1031, 0.1030, 0.0973));
        h += dot(h, h.yzx + 33.33);
        float grain = fract((h.x + h.y) * h.z);
        diffuseColor.rgb *= 0.67 + grain * 0.45 - 0.32 * step(0.90, grain);
        vec2 p = abs(vStopper.xz);
        float star = max(p.x, p.y) + 2.4 * min(p.x, p.y);
        float stamp = 1.0 - smoothstep(0.0080, 0.0095, star);
        stamp += 1.0 - smoothstep(0.00025, 0.00085, abs(r - 0.011));
        vec3 seal = mix(uSeal * 0.65 + vec3(0.015), vec3(1.0, 0.67, 0.22), stamp);
        diffuseColor.rgb = mix(diffuseColor.rgb, seal, wax);
        if(vStopper.y>.025) diffuseColor.rgb=vec3(1.,.61,.095);
      `)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.32, wax);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nif(vStopper.y>.025) metalnessFactor=.58;');
  };
  return mat;
}

function buildMeniscusDiscGeometry(maxRadius, rings, segs) {
  const positions = [0, 0, 0];
  const uvs = [0.5, 0.5];
  const indices = [];

  for (let r = 1; r <= rings; r++) {
    const frac = r / rings;
    const rad = maxRadius * Math.pow(frac, 1.15);
    for (let s = 0; s < segs; s++) {
      const a = (s / segs) * Math.PI * 2;
      const x = Math.cos(a) * rad;
      const z = Math.sin(a) * rad;
      positions.push(x, 0, z);
      uvs.push(0.5 + x / (2 * maxRadius), 0.5 + z / (2 * maxRadius));
    }
  }
  for (let s = 0; s < segs; s++) {
    const next = (s + 1) % segs;
    indices.push(0, 1 + next, 1 + s);
  }
  for (let r = 1; r < rings; r++) {
    const row0 = 1 + (r - 1) * segs;
    const row1 = 1 + r * segs;
    for (let s = 0; s < segs; s++) {
      const next = (s + 1) % segs;
      indices.push(row0 + s, row0 + next, row1 + next);
      indices.push(row0 + s, row1 + next, row1 + s);
    }
  }

  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Generate the meniscus clipping profile from the same radii as the liquid walls.
const GLSL_CAVITY_FN = /* glsl */ `
float cavityRadius(float y) {
  if (y < ${LIQUID_MIN_Y}) return -1.0;
  ${CAVITY.slice(1).map(([y, r], i) => {
    const [y0, r0] = CAVITY[i];
    return `if (y <= ${y}) return mix(${r0}, ${r}, (y - (${y0})) / ${y - y0});`;
  }).join('\n  ')}
  return -1.0;
}
`;

// All three passes sample the same field in metres along the surface axes.
// The long wave is the solved plane itself. Shorter crests lag it by a
// quarter-cycle, and vertical movement excites a concentric standing wave.
const GLSL_WAVES = /* glsl */ `
uniform mat4 uMeniscusMatrix;
uniform vec3 uCrest;
// Depression, crown height, crown radius and advancing wet front, in metres.
// A zero front skips all impact work for idle bottles.
uniform vec4 uImpact;
uniform vec2 uRings[3];
uniform vec4 uWake; // local origin, radius and signed amplitude of a secondary ripple
uniform float uAeration;

float bell(float x) {
  float t = max(0.0, 1.0 - x * x);
  return t * t;
}

float surfaceWave(vec2 p) {
  float r = length(p);
  float side = dot(sin(p * 112.0), uCrest.xz);
  float lift = uCrest.y * (cos(r * 135.0) + 0.56);
  // The contact line climbs the straight wall. A shallow compensating
  // depression keeps the average height near the solved plane. Use the
  // same field for the disc, its normals and the cut through both walls.
  vec3 q = uMeniscusMatrix[3].xyz + uMeniscusMatrix[0].xyz * p.x + uMeniscusMatrix[2].xyz * p.y;
  float barrel = smoothstep(-0.086, -0.076, q.y) * (1.0 - smoothstep(0.064, 0.073, q.y));
  float climb = 1.0 - smoothstep(0.0, 0.005, ${LIQUID_RADIUS} - length(q.xz));
  float wave = side + lift + barrel * (0.0019 * climb - 0.00030);
  if (uImpact.w == 0.0 && uWake.w == 0.0) return wave;

  // The displaced core heaps up in a low collar. Each passing crest carries
  // a trough of its own, so successive drops can interfere.
  wave += uImpact.x * (0.26 * bell((r - 0.009) / 0.005) - bell(r / 0.008));
  float swell = 0.0;
  for (int i = 0; i < 3; i++) {
    float x = (r - uRings[i].x) / 0.009;
    swell += uRings[i].y * bell(x) * (1.0 - 5.0 * x * x);
  }
  if (uWake.w != 0.0) {
    float x = (length(p - uWake.xy) - uWake.z) / 0.005;
    swell += uWake.w * bell(x) * (1.0 - 5.0 * x * x);
  }
  wave += swell * smoothstep(0.001, 0.006, r);

  // Six rising tips on a continuous sheet. The same directions launch
  // the free drops. Keep the sheet away from the core of the jet.
  if (uImpact.y > 0.0 && r < 0.024) {
    float c = p.x / max(0.0001, r);
    float lobes = c * (4.0 * c * c - 3.0);
    float peak = lobes * lobes;
    wave += uImpact.y * (0.43 + 0.57 * peak * peak + 0.1 * c)
          * bell((r - uImpact.z) / 0.0048);
  }
  // Roll the advancing film down to the glass as it spreads across the foot.
  if (uImpact.w > 0.0 && uImpact.w < 0.045) {
    float margin = uImpact.w - r;
    float foot = uMeniscusMatrix[3].y + dot(p, vec2(uMeniscusMatrix[0].y, uMeniscusMatrix[2].y));
    wave += 0.0012 * bell((margin - 0.003) / 0.0028);
    wave = mix(${LIQUID_MIN_Y} - foot, wave, smoothstep(0.0, 0.003, margin));
  }
  return wave;
}
`;

// All optical passes must see the same moving interface through the glass.
// Taper displacement to zero at the free surface as a layer empties.
const GLSL_LAYERS = /* glsl */ `
uniform vec3 uShear;
uniform float uFeed;

float layerHeight(vec3 pos, float height, float cut) {
  float tilt = clamp(dot(pos, uShear), -0.005, 0.005);
  float displaced = height + tilt * smoothstep(0.0, 0.014, cut - height);
  // The puzzle draws the top layer first. Bend the visible interface down
  // into the shoulder as the actual wet front climbs the throat. This keeps
  // a continuous path to the lip even when the neck is below the base.
  float pull = uFeed * smoothstep(0.031, 0.092, pos.y);
  return mix(displaced, max(displaced, cut), pull);
}

vec3 sampleLayerColor(float height, float bounds[3], vec3 cols[4]) {
  float soft = 0.0011;
  vec3 c = cols[0];
  c = mix(c, cols[1], smoothstep(bounds[0] - soft, bounds[0] + soft, height));
  c = mix(c, cols[2], smoothstep(bounds[1] - soft, bounds[1] + soft, height));
  c = mix(c, cols[3], smoothstep(bounds[2] - soft, bounds[2] + soft, height));
  return c;
}
`;

const GLSL_LIQUID_HELPERS = /* glsl */ `
float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.5);
  return fract(p.x * p.y);
}

${GLSL_WAVES}

float surfaceHeight(vec3 pos, float h, float cut) {
  if (abs(h - cut) > 0.016) return cut;
  vec3 d = pos - uMeniscusMatrix[3].xyz;
  vec2 p = vec2(dot(d, uMeniscusMatrix[0].xyz), dot(d, uMeniscusMatrix[2].xyz));
  // Keep the fine ripples in the body. The bulk plane drives the neck
  // so the visible liquid and the outlet's depth test agree at the lip.
  return cut + surfaceWave(p) * (1.0 - smoothstep(0.078, 0.099, pos.y));
}

${GLSL_LAYERS}
`;

const LIQUID_VERT = /* glsl */ `
varying vec3 vLocalEye;
uniform vec2 uFront; // current end height and inner radius
varying vec3 vLocalPos;
varying vec3 vWorldNormal;
varying vec3 vViewDir;

void main() {
  vLocalPos = position;
  // Slide the neck rings and their closing disc together. The leading edge
  // stays closed for a viewer looking straight down the bore.
  if (position.y > uFront.x) {
    float r = length(position.xz);
    vLocalPos.y = uFront.x;
    if (r > 0.0) vLocalPos.xz *= uFront.y / r;
  }
  vec4 worldPos = modelMatrix * vec4(vLocalPos, 1.0);
  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  vViewDir = cameraPosition - worldPos.xyz;
  vLocalEye = vViewDir * mat3(modelMatrix);
  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

// ---- Pass 2: Liquid Back Inner Wall (translucent optical depth + far-side stereo bubbles) ----
const LIQUID_BACK_FRAG = /* glsl */ `
uniform vec3 uTopColor;
uniform vec3 uLocalUp;
uniform float uCut;
uniform float uHMin;
uniform float uHMax;
uniform float uFill;
uniform float uTime;
uniform float uLayerBounds[3];
uniform vec3 uColors[4];

varying vec3 vLocalPos;
varying vec3 vWorldNormal;
varying vec3 vViewDir;

${GLSL_LIQUID_HELPERS}

void main() {
  if (uFill <= 0.0) discard;
  if (uImpact.w > 0.0 && length(vLocalPos.xz) > uImpact.w) discard;

  float h = dot(vLocalPos, uLocalUp);
  float hCut = surfaceHeight(vLocalPos, h, uCut);
  float span = max(0.001, uHMax - uHMin);
  if (h > hCut) discard;

  float tNorm = clamp((h - uHMin) / span, 0.0, 1.0);
  float layerH = layerHeight(vLocalPos, h, uCut);
  vec3 baseCol = sampleLayerColor(layerH, uLayerBounds, uColors);
  // The puzzle always draws from the top colour, even if the bottle is
  // inverted far enough to put a different layer against the shoulder.
  float feed = uFeed * smoothstep(0.080, 0.101, vLocalPos.y);
  baseCol = mix(baseCol, uTopColor, feed);

  // Far-side internal caustic waves & submerged rising bubbles (stereo depth parallax!)
  float angle = atan(vLocalPos.z, vLocalPos.x);
  float caustic = 0.5 + 0.5 * sin(angle * 5.0 + tNorm * 14.0 - uTime * 2.1) * cos(angle * 3.0 - tNorm * 10.0 + uTime * 1.6);

  vec2 uvFar = vec2(angle * 4.5 + 2.1, tNorm * 15.0 - uTime * 0.52);
  vec2 cell = floor(uvFar);
  vec2 f = fract(uvFar) - 0.5;
  float hv = hash21(cell);
  float farBubble = step(0.80, hv) * (1.0 - smoothstep(0.06, 0.24, length(f))) * (0.5 + 0.5 * sin(uTime * 3.5 + hv * 15.0));

  // Rich Beer-Lambert deep back interior tint
  vec3 deepTint = baseCol * (0.58 + 0.24 * caustic) + baseCol * baseCol * 0.22;
  deepTint += mix(baseCol, vec3(1.0), 0.65) * farBubble * 0.55 * (1.0 - uAeration);

  gl_FragColor = vec4(deepTint, 0.52);
}
`;

// ---- Pass 4: Liquid Front Wall (Beer-Lambert translucent water/elixir — ZERO mercury look!) ----
const LIQUID_FRONT_FRAG = /* glsl */ `
varying vec3 vLocalEye;
uniform vec2 uFront;
uniform vec3 uTopColor;
uniform vec3 uLocalUp;
uniform float uCut;
uniform float uHMin;
uniform float uHMax;
uniform float uFill;
uniform float uTime;
uniform float uLayerBounds[3];
uniform vec3 uColors[4];
uniform float uColorDiffs[3];
uniform float uBrew;

varying vec3 vLocalPos;
varying vec3 vWorldNormal;
varying vec3 vViewDir;

${GLSL_LIQUID_HELPERS}

void main() {
  if (uFill <= 0.0) discard;
  if (uImpact.w > 0.0 && length(vLocalPos.xz) > uImpact.w) discard;

  float h = dot(vLocalPos, uLocalUp);
  float hCut = surfaceHeight(vLocalPos, h, uCut);
  float span = max(0.001, uHMax - uHMin);
  if (h > hCut) discard;

  float tNorm = clamp((h - uHMin) / span, 0.0, 1.0);
  float layerH = layerHeight(vLocalPos, h, uCut);
  vec3 baseCol = sampleLayerColor(layerH, uLayerBounds, uColors);
  // The puzzle always draws from the top colour, even if the bottle is
  // inverted far enough to put a different layer against the shoulder.
  float feed = uFeed * smoothstep(0.080, 0.101, vLocalPos.y);
  baseCol = mix(baseCol, uTopColor, feed);

  // Subtle realistic optical meniscus seams between distinct stacked color layers
  vec3 dist = (vec3(layerH) - vec3(uLayerBounds[0], uLayerBounds[1], uLayerBounds[2])) / 0.0013;
  vec3 seams = exp(-dist * dist);
  float layerSeam = clamp(dot(seams, vec3(uColorDiffs[0], uColorDiffs[1], uColorDiffs[2])), 0.0, 1.0);

  layerSeam *= 1.0 - feed;

  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(vViewDir);
  float ndv = clamp(dot(N, V), 0.0, 1.0);
  float edge = pow(1.0 - ndv, 1.8);

  // Estimate the optical path of a ray refracted into the cylindrical
  // body. Bound the chord at the free surface, floor and shoulder. The
  // amber/red/blue absorption follows the visible layer, even on a tilt.
  vec3 wallN = vec3(vLocalPos.x, 0.0, vLocalPos.z);
  wallN /= max(0.00001, length(wallN));
  vec3 ray = refract(-normalize(vLocalEye), wallN, 0.7502);
  float chord = -2.0 * dot(vLocalPos.xz, ray.xz) / max(dot(ray.xz, ray.xz), 0.001);
  float limit = (hCut - h) / max(dot(ray, uLocalUp), 0.0001);
  float axial = ray.y > 0.0 ? uFront.x - vLocalPos.y : vLocalPos.y - (${LIQUID_MIN_Y});
  float path = min(min(max(chord, 0.0), limit), axial / max(abs(ray.y), 0.0001));
  float depth = clamp(path / ${2 * LIQUID_RADIUS}, 0.0, 1.6);
  vec3 transmittance = exp(-depth * (vec3(1.0) - baseCol) * 2.25);
  vec3 transCol = baseCol * (0.67 + 0.51 * transmittance) + vec3(0.025);
  transCol += (1.0 - smoothstep(0.03, 0.50, depth)) * (0.16 * baseCol + vec3(0.085));

  // Subtle shimmering internal caustic light ribbons
  float angle = atan(vLocalPos.z, vLocalPos.x);
  float caustic = pow(0.5 + 0.5 * sin(angle * 4.0 - tNorm * 12.0 + uTime * 2.4), 3.0);
  transCol += baseCol * caustic * 0.24 * ndv;

  // Near-side rising glossy micro-bubbles (front parallax layer)
  // Stagger bubble trails and break up the regular spacing at the seam.
  float lane = angle * 5.729578;
  float speed = hash21(vec2(floor(lane), 7.0));
  vec2 uvNear = vec2(lane, (h - uHMin) * 135.0 - uTime * (0.94 + speed * 1.87) + speed * 8.0);
  vec2 cell = floor(uvNear);
  vec2 f = fract(uvNear) - 0.5;
  float hv = hash21(cell);
  f.x += 0.19 * sin(hv * 37.0 + uTime * 1.9);
  f *= 0.71 + 0.89 * fract(hv * 49.0);
  float dBub = length(f);
  float bubRing = step(0.84, hv) * (1.0 - smoothstep(0.14, 0.22, dBub)) * smoothstep(0.05, 0.13, dBub);
  float bubSpec = step(0.84, hv) * (1.0 - smoothstep(0.02, 0.09, length(f - vec2(-0.06, 0.06))));
  bubRing *= 1.0 - uAeration;
  bubSpec *= 1.0 - uAeration;
  transCol += mix(baseCol, vec3(1.0), 0.80) * (bubRing * 0.45 + bubSpec * 0.65);

  // Optical interface ring between layers (subtle dark refraction band + crisp light edge)
  transCol = mix(transCol, baseCol * 1.40 + vec3(0.20), layerSeam * 0.36);

  // Thin wet specular glint from overhead key light (pure water sheen)
  vec3 L1 = normalize(vec3(-0.32, 0.72, 0.65));
  vec3 H1 = normalize(L1 + V);
  float wetSpec = pow(max(dot(N, H1), 0.0), 96.0);
  transCol += vec3(1.0, 0.99, 0.96) * wetSpec * 0.45;

  // Wet capillary highlight right below the top meniscus line
  float distTop = max(0.0, hCut - h);
  float edgeOfFront = max(uFront.x - vLocalPos.y, uFront.y - length(vLocalPos.xz));
  float leading = feed * (1.0 - smoothstep(0.0, 0.0022, edgeOfFront));
  float topRim = max(leading, 1.0 - smoothstep(0.0, 0.0045, distTop));
  transCol = mix(transCol, uTopColor * 1.38 + vec3(0.28), topRim * 0.65);

  // A pair of fine luminous coils climb from the foot to the cork.
  // Their head reaches the surface just as the constellation opens.
  if (uBrew >= 0.0 && uBrew < 0.55) {
    float rise = uBrew * 4.0 - 0.08;
    float height = (vLocalPos.y + 0.09) / 0.16;
    float swirl = sin(2.0 * angle - height * 14.0 + uBrew * 16.0);
    float head = bell((height - rise) / 0.18);
    float trail = bell((height - rise + 0.32) / 0.44);
    float ribbon = smoothstep(0.67, 1.0, swirl) * trail;
    transCol += (baseCol + vec3(0.35)) * (0.72 * head + 0.92 * ribbon);
  }

  // Keep submerged bubbles readable through the near face.
  float alpha = clamp(0.42 + 0.25 * (1.0 - exp(-2.1 * depth)) + 0.18 * edge + topRim * 0.15 + wetSpec * 0.25 + bubSpec * 0.2, 0.0, 0.94);
  gl_FragColor = vec4(transCol, alpha);
}
`;

export function createLiquidMaterials() {
  // Shared uniform objects so JS updates both back & front passes in one write!
  const shared = {
    uLocalUp: { value: new Vector3(0, 1, 0) },
    uCut: { value: LIQUID_MIN_Y },
    uFront: { value: new Vector2(LIP_Y, LIP_INNER_R) },
    uTopColor: { value: new Color() },
    uFeed: { value: 0 },
    uMeniscusMatrix: { value: new Matrix4() },
    uHMin: { value: LIQUID_MIN_Y },
    uHMax: { value: LIQUID_MAX_Y },
    uFill: { value: 0 },
    uTime: { value: 0 },
    uCrest: { value: new Vector3() },
    uImpact: { value: new Vector4(0, 0, 0, 0) },
    uRings: { value: new Float32Array(6) },
    uWake: { value: new Vector4(0, 0, 0, 0) },
    uAeration: { value: 0 },
    uShear: { value: new Vector3() },
    uLayerBounds: { value: new Float32Array(3) },
    uColors: { value: [new Color(0x00e5ff), new Color(0x00e5ff), new Color(0x00e5ff), new Color(0x00e5ff)] },
    uBrew: { value: -1 },
    uColorDiffs: { value: [0, 0, 0] },
  };

  const backMat = new ShaderMaterial({
    vertexShader: LIQUID_VERT,
    fragmentShader: LIQUID_BACK_FRAG,
    side: BackSide,
    depthWrite: false,
    transparent: true,
    uniforms: shared,
  });

  const frontMat = new ShaderMaterial({
    vertexShader: LIQUID_VERT,
    fragmentShader: LIQUID_FRONT_FRAG,
    side: FrontSide,
    // Writes depth so a real hand BEHIND the liquid stays hidden (hand-punch.js);
    // the empty part of the tube is discarded by the shader, so it writes nothing.
    depthWrite: true,
    transparent: true,
    uniforms: shared,
  });

  return { backMat, frontMat, uniforms: shared };
}

// ---- Pass 3: True 3D Refractive Water Meniscus Surface (welded exact wave sign!) ----
const MENISCUS_VERT = /* glsl */ `
${GLSL_WAVES}
uniform float uRadius;

varying vec3 vBottlePos;
varying vec3 vWorldNormal;
varying vec3 vViewDir;
varying float vWave;

void main() {
  vec2 p = position.xz * (uRadius / 0.13);
  float bottleY = uMeniscusMatrix[3].y + uMeniscusMatrix[0].y * p.x + uMeniscusMatrix[2].y * p.y;
  float attenuation = 1.0 - smoothstep(0.078, 0.099, bottleY);
  float wave = surfaceWave(p) * attenuation;
  vWave = wave;
  vec3 pos = vec3(p.x, wave, p.y);
  vBottlePos = (uMeniscusMatrix * vec4(pos, 1.0)).xyz;

  // The highlights follow both the slosh and the impact, including during decay.
  const float e = 0.0002;
  float dx = (surfaceWave(p + vec2(e, 0.0)) * attenuation - wave) / e;
  float dz = (surfaceWave(p + vec2(0.0, e)) * attenuation - wave) / e;
  vec3 localN = normalize(vec3(-dx, 1.0, -dz));

  vec4 worldPos = modelMatrix * vec4(pos, 1.0);
  vWorldNormal = normalize(mat3(modelMatrix) * localN);
  vViewDir = normalize(cameraPosition - worldPos.xyz);
  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

const MENISCUS_FRAG = /* glsl */ `
uniform vec3 uCottage, uFalls;
${ROOM_REFLECTION}
uniform vec2 uFront;
uniform vec3 uTopColor;
uniform float uTime;
uniform vec4 uImpact;

varying vec3 vBottlePos;
varying vec3 vWorldNormal;
varying vec3 vViewDir;
varying float vWave;

${GLSL_CAVITY_FN}

void main() {
  if (vBottlePos.y > uFront.x) discard;
  float R = cavityRadius(vBottlePos.y);
  if (R <= 0.0) discard;

  float r = length(vBottlePos.xz);
  R += 0.0006;
  if (uImpact.w > 0.0) R = min(R, uImpact.w);
  if (r > R) discard;
  float capRim = 1.0 - smoothstep(0.0, 0.004, R - r);

  vec3 N = normalize(vWorldNormal);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(vViewDir);
  float ndv = clamp(dot(N, V), 0.0, 1.0);
  float fresnel = pow(1.0 - ndv, 2.2);

  // Wet highlights rotate with the wall and match both openings.
  vec3 L1 = uCottage;
  vec3 H1 = normalize(L1 + V);
  float spec1 = pow(max(dot(N, H1), 0.0), 90.0);

  vec3 L2 = uFalls;
  vec3 H2 = normalize(L2 + V);
  float spec2 = pow(max(dot(N, H2), 0.0), 42.0) * 0.45;

  // Catch light on actual moving crests and deepen the hollow below the jet.
  float crest = smoothstep(0.0002, 0.0038, vWave);
  float hollow = smoothstep(0.0002, 0.005, -vWave);

  // Shimmering water caustic across the meniscus pool
  float caustic = 0.5 + 0.5 * sin(vBottlePos.x * 115.0 + uTime * 3.4) * cos(vBottlePos.z * 115.0 - uTime * 2.9);

  vec3 reflected = roomReflection(N, V);
  vec3 poolCol = uTopColor * (0.89 + 0.22 * caustic) + vec3(0.035);
  // Steep faces pick up the dark reflection of the cabinet. Keep a thin
  // ribbon of light across the crest instead of bleaching the whole sheet.
  float slope = 1.0 - abs(N.y);
  poolCol *= 1.0 - 0.32 * hollow - 0.38 * slope;
  // Bright total-internal-reflection capillary ring where water meets glass
  float edgeLight = mix(0.78, 0.40, slope);
  poolCol = mix(poolCol, uTopColor * 1.42 + vec3(0.42), capRim * edgeLight);
  poolCol += vec3(1.0, 0.99, 0.96) * (spec1 * 0.95 + crest * (0.10 + 0.18 * ndv));
  poolCol += vec3(.58, .91, 1.) * spec2;
  poolCol += reflected * (0.12 + 0.36 * fresnel) + vec3(0.85, 0.95, 1.0) * fresnel * 0.16;

  // Translucent glossy water top surface (clearer looking down, brighter at rim & grazing angle)
  float alpha = clamp(0.74 + capRim * 0.24 + fresnel * 0.20 + spec1 * 0.25 + crest * 0.16, 0.0, 0.96);
  gl_FragColor = vec4(poolCol, alpha);
}
`;

export function createMeniscusMaterial(shared, windows) {
  return new ShaderMaterial({
    vertexShader: MENISCUS_VERT,
    fragmentShader: MENISCUS_FRAG,
    side: DoubleSide,
    // The submerged end of the stream and far-side drops must disappear
    // behind a raised crown. Air has already drawn beneath this pass.
    depthWrite: true,
    transparent: true,
    uniforms: {
      ...windows,
      uMeniscusMatrix: shared.uMeniscusMatrix,
      uTopColor: shared.uTopColor,
      uFront: shared.uFront,
      uTime: shared.uTime,
      uCrest: shared.uCrest,
      uImpact: shared.uImpact,
      uRings: shared.uRings,
      uWake: shared.uWake,
      uRadius: { value: 0.13 },
    },
  });
}

// ---- Pass 1: Subtle Back Inner Glass Wall (gives empty bottles solid blown-crystal presence) ----
const GLASS_BACK_VERT = /* glsl */ `
varying vec3 vLocalPos;
varying vec3 vWorldNormal;
varying vec3 vViewDir;

void main() {
  vLocalPos = position;
  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  vViewDir = normalize(cameraPosition - worldPos.xyz);
  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

const GLASS_BACK_FRAG = /* glsl */ `
uniform vec3 uTint;
uniform float uFill;

varying vec3 vLocalPos;
varying vec3 vWorldNormal;
varying vec3 vViewDir;

void main() {
  vec3 N = normalize(-vWorldNormal);
  vec3 V = normalize(vViewDir);
  float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
  float rim = pow(1.0 - ndv, 2.3);
  float baseThick = 1.0 - smoothstep(-0.108, -0.088, vLocalPos.y);

  vec3 col = mix(vec3(0.18, 0.24, 0.38), uTint * 0.45 + vec3(0.52), rim * 0.65 + baseThick * 0.35);
  float emptyBoost = mix(1.0, 0.45, step(0.05, uFill));
  float alpha = clamp((0.10 + rim * 0.26 + baseThick * 0.24) * emptyBoost, 0.0, 0.48);
  gl_FragColor = vec4(col, alpha);
}
`;

export function createGlassBackMaterial() {
  return new ShaderMaterial({
    vertexShader: GLASS_BACK_VERT,
    fragmentShader: GLASS_BACK_FRAG,
    side: BackSide,
    depthWrite: false,
    transparent: true,
    uniforms: {
      uTint: { value: new Color(0x99dcff) },
      uFill: { value: 0 },
    },
  });
}

// ---- Pass 5: Real IWSDK IBL PBR Blown Laboratory Glass (MeshPhysicalMaterial, NO transmission!) ----
// Automatically reflects IWSDK's room HDR environment map + warm lanterns + potion PointLight,
// with 360° etched graduation rings at exact 25/50/75/100% heights for unmistakable level reading!
export function createGlassFrontMaterial(film, liquid) {
  const uniforms = {
    uTint: { value: new Color(0x99dcff) },
    uHover: { value: 0 },
    uFilmActive: { value: false },
    uFilmPlanes: { value: film.planes },
    uFilmLimits: { value: film.limits },
    uFilmUp: liquid.uLocalUp,
    uFilmCut: liquid.uCut,
    uFilmFront: liquid.uFront,
    uShear: liquid.uShear,
    uFeed: liquid.uFeed,
    uLayerBounds: liquid.uLayerBounds,
    uColors: liquid.uColors,
    uTargetGlow: { value: 0 },
    uFill: { value: 0 },
  };

  const mat = new MeshPhysicalMaterial({
    color: 0x8cabbd,
    roughness: 0.065,
    metalness: 0.0,
    ior: 1.52,
    transparent: true,
    opacity: 0.065,
    depthWrite: false,
    side: FrontSide,
    // NEVER set transmission > 0: avoids Quest 3 WebXR multiview freeze!
  });

  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGlassLocal, vGlassEye;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlassLocal = position;\nvGlassEye = (cameraPosition - (modelMatrix * vec4(position, 1.0)).xyz) * mat3(modelMatrix);');

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
uniform vec3 uTint;
uniform bool uFilmActive;
uniform vec4 uFilmPlanes[${FILM_SAMPLES}];
uniform vec2 uFilmLimits[${FILM_SAMPLES}];
uniform vec3 uFilmUp;
uniform float uFilmCut;
uniform vec2 uFilmFront;
${GLSL_CAVITY_FN}
${GLSL_LAYERS}
uniform float uHover;
uniform float uTargetGlow;
uniform float uFill;
uniform vec3 uColors[4];
uniform float uLayerBounds[3];
varying vec3 vGlassLocal, vGlassEye;`)
      .replace('#include <dithering_fragment>', `
{
  vec3 vN = normalize(normal);
  vec3 vV = normalize(vViewPosition);
  float f = pow(1.0 - clamp(abs(dot(vN, vV)), 0.0, 1.0), 2.4);

  // The glass is clear through the centre, but the room, lanterns and
  // pouring light must still be visible in reflection. Weight the SDK's
  // actual specular contribution independently of the diffuse opacity.
  float reflected = max(max(totalSpecular.r, totalSpecular.g), totalSpecular.b);
  float glint = reflected / (reflected + 0.22);
  gl_FragColor.a += glint * 0.72;

  float yGlass = vGlassLocal.y;
  float baseZone = 1.0 - smoothstep(-0.105, -0.089, yGlass);
  float lipZone = smoothstep(0.123, 0.132, yGlass);
  float foot = 1.0 - smoothstep(0.0003, 0.0017, abs(yGlass + 0.100));
  float rolled = 1.0 - smoothstep(0.0002, 0.0013, abs(yGlass - 0.130));

  // Etch the four graduations into the straight part. Derivative filtering
  // keeps their edges steady at playing distance. A short lozenge crosses
  // each band at quarter turns so the marks read even when held sideways.
  float line = abs(mod(yGlass + 0.070, 0.040) - 0.020);
  float aa = clamp(fwidth(yGlass) * 0.65, 0.00018, 0.002);
  float mark = 1.0 - smoothstep(0.00048 - aa, 0.00048 + aa, line);
  float diamond = line + min(abs(vGlassLocal.x), abs(vGlassLocal.z));
  float ticks = max(mark, 1.0 - smoothstep(0.0033 - aa, 0.0033 + aa, diamond));
  ticks *= step(-0.06, yGlass) * step(yGlass, 0.075) * (1.0 - 0.65 * f);

  // Snell's law through the cylindrical wall. At grazing angles a ray
  // through the outer silhouette can still reach liquid at the inner wall.
  // Trace this short path locally, with no screen copy or passthrough read.
  if (uFill > 0.0 && yGlass > -0.091 && yGlass < 0.076) {
    vec3 eye = normalize(vGlassEye);
    vec3 n = normalize(vec3(vGlassLocal.x, 0.0, vGlassLocal.z));
    vec3 ray = refract(-eye, n, 1.0 / 1.52);
    float b = dot(vGlassLocal.xz, ray.xz);
    float a = dot(ray.xz, ray.xz);
    float c = dot(vGlassLocal.xz, vGlassLocal.xz) - ${LIQUID_RADIUS ** 2};
    float travel = (-b - sqrt(max(0.0, b*b - a*c))) / max(a, 0.001);
    vec3 inside = vGlassLocal + ray * travel;
    float h = dot(inside, uFilmUp);
    vec3 tint = sampleLayerColor(layerHeight(inside, h, uFilmCut), uLayerBounds, uColors);
    float wet = smoothstep(-0.001, 0.001, uFilmCut - h);
    wet *= smoothstep(-0.091, -0.085, inside.y) * (1.0 - smoothstep(0.068, 0.076, inside.y));
    float side = abs(eye.x * n.z - eye.z * n.x) / max(0.001, length(eye.xz));
    float lens = smoothstep(0.72, 0.91, side) * wet * (1.0 - glint);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, tint * 0.86 + vec3(0.04), lens);
    gl_FragColor.a += 0.53 * lens;
  }

  // Project the outer glass onto the cavity. Only the newly exposed
  // portion catches small clear highlights that fade in place.
  if (uFilmActive && vGlassLocal.y > -0.087 && vGlassLocal.y < 0.135) {
    vec3 q = vGlassLocal;
    q.xz *= cavityRadius(q.y) / max(0.001, length(q.xz));
    float air = uFill > 0.0 ? max(dot(q, uFilmUp) - uFilmCut, q.y - uFilmFront.x) : 1.0;
    if (air > 0.0) {
      float wet = 0.0;
      for (int i = 0; i < ${FILM_SAMPLES}; i++) {
        vec4 plane = uFilmPlanes[i];
        float depth = min(plane.w - dot(plane.xyz, q), uFilmLimits[i].x - q.y);
        float life = uFilmLimits[i].y * smoothstep(0.0, 0.003, depth);
        wet = max(wet, life);
      }
      wet *= smoothstep(0.0, 0.0025, air);
      if (wet > 0.0) {
        float lane = atan(q.z, q.x) * 3.8197186; // 24 lanes around the glass
        float seed = fract(sin(floor(lane) * 42.1) * 738.57);
        float row = q.y * 49.0 + seed * 7.0;
        float jitter = fract(seed * 53.73 + floor(row) * 0.618);
        float x = fract(lane) - 0.5 - (jitter - 0.5) * 0.29;
        float y = fract(row) - 0.5 - (fract(jitter * 13.7) - 0.5) * 0.30;
        vec2 d = vec2(x, y * 2.2);
        float radius = (0.08 + 0.19 * jitter) * sqrt(wet);
        float r = length(d);
        float bead = (1.0 - smoothstep(radius - 0.055, radius, r)) * wet;
        float rim = smoothstep(0.42 * radius, radius, r);
        float glint = 1.0 - smoothstep(0.0, 0.115, length(d - vec2(-0.06, 0.07)));
        gl_FragColor.rgb *= 1.0 - 0.45 * bead;
        gl_FragColor.rgb += vec3(bead * (0.52 * rim + glint));
        gl_FragColor.a += 0.42 * bead;
      }
    }
  }

  // Interactive hover & valid pour target highlight
  float glow = max(uHover * 0.65, uTargetGlow);

  vec3 heel = mix(vec3(0.66, 0.81, 1.0), uColors[0], min(0.65, uFill * 3.0));
  gl_FragColor.rgb += heel * baseZone * 0.29;
  gl_FragColor.rgb += vec3(0.86, 0.94, 1.0) * (f * 0.23 + lipZone * 0.15 + foot * 0.31 + rolled * 0.24);
  gl_FragColor.rgb += vec3(1.0, 0.92, 0.72) * ticks * 0.42;
  gl_FragColor.rgb += mix(vec3(1.0, 0.92, 0.72), uTint, 0.55) * glow * (0.28 + 0.85 * f);
  gl_FragColor.a = clamp(gl_FragColor.a + f * 0.34 + baseZone * 0.24 + lipZone * 0.20 + (foot + rolled) * 0.24 + ticks * 0.38 + glow * 0.15, 0.0, 0.94);
}
#include <dithering_fragment>`);
  };
  mat.customProgramCacheKey = () => 'elixir-grove-pbr-glass-lens';
  mat.userData.glassUniforms = uniforms;
  return mat;
}

// In the low-side radial plane, the tongue rises from inside the neck,
// clears the rolled glass and rounds into a pendant bead. The outgoing jet
// starts inside that bead at t = 0.80 on the same quadratic.
const RIM_ROOT = 0.0195;
const RIM_EXIT = 0.80;
export const EXIT_RADIUS = RIM_ROOT + RIM_EXIT * (0.005 + 0.0115 * RIM_EXIT);
export const EXIT_Y = LIP_Y - 0.003 + RIM_EXIT * (0.022 - 0.018 * RIM_EXIT);

export function createRimMaterial(shared) {
  return new ShaderMaterial({
    uniforms: {
      uTopColor: shared.uTopColor,
      uWrap: { value: 0 },
      uWidth: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    vertexShader: /* glsl */ `
      uniform float uWrap;
      uniform float uWidth;
      varying vec3 vNormalW;
      varying vec3 vEye;
      varying float vTip;
      void main() {
        float t = uv.x * uWrap;
        float angle = uv.y * 6.2831853;
        vec2 centre = vec2(${RIM_ROOT} + t * (0.005 + 0.0115 * t),
                           ${LIP_Y} - 0.003 + t * (0.022 - 0.018 * t));
        vec2 tangent = normalize(vec2(0.005 + 0.023 * t, 0.022 - 0.036 * t));
        vec3 across = vec3(-tangent.y, tangent.x, 0.0);
        vec3 around = vec3(0.0, 0.0, 1.0);
        // Flatten the film across the glass, then round it off past the edge.
        float bead = smoothstep(0.46, 0.80, t);
        float cap = clamp((uv.x - 0.78) / 0.22, 0.0, 1.0);
        float size = sqrt(max(0.0, 1.0 - cap * cap)) * smoothstep(0.0, 0.24, uWrap);
        float thickness = mix(0.0028, 0.0060, bead) * uWidth;
        float width = mix(0.009, 0.006, bead) * uWidth;
        vec3 offset = cos(angle) * thickness * across + sin(angle) * width * around;
        vec3 n = normalize(cos(angle) * width * across + sin(angle) * thickness * around);
        n = n * sqrt(max(0.0, 1.0 - cap * cap)) + vec3(tangent, 0.0) * cap;
        vec4 world = modelMatrix * vec4(vec3(centre, 0.0) + offset * size, 1.0);
        vNormalW = mat3(modelMatrix) * n;
        vEye = cameraPosition - world.xyz;
        vTip = bead;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: /* glsl */ `
      ${ROOM_REFLECTION}
      uniform vec3 uTopColor;
      varying vec3 vNormalW;
      varying vec3 vEye;
      varying float vTip;
      void main() {
        vec3 n = normalize(vNormalW);
        vec3 eye = normalize(vEye);
        float edge = pow(1.0 - min(1.0, abs(dot(n, eye))), 2.0);
        vec3 halfDir = normalize(eye + normalize(vec3(-0.32, 0.72, 0.65)));
        float glint = pow(max(0.0, dot(n, halfDir)), 64.0);
        vec3 body = uTopColor * (0.78 + vTip * 0.29 + edge * 0.24);
        body += roomReflection(n, eye) * (0.16 + 0.29 * edge);
        gl_FragColor = vec4(body + vec3(1.0, 0.98, 0.94) * (glint + edge * 0.32), 0.84 + edge * 0.15);
      }
    `,
  });
}

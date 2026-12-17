// Room under the trees (Kas, 2026-12-17): the growing canopy darkens and
// dapples the REAL room. Passthrough can't be brightened, only tinted, so
// a thin shell on the room's floor, walls and ceiling lays translucent
// forest shade over it. Same sun (lighting.js SUN_DIRECTION) and same wind
// (garden magic) as the leaves and the valley, so the light patches on the
// real floor move with the canopy overhead. Meta's passthrough guidance:
// "simulate lighting by dimming passthrough". One draw, no shadow maps.
import { BackSide, BoxGeometry, Mesh, ShaderMaterial, Vector2, Vector4 } from 'three';
import { SUN_DIRECTION } from './lighting.js';
import { crownPaths } from './crown.js';

const {min,max}=Math;
const clamp01=x=>min(1,max(0,x));

// Tunables.
export const SHADE = {
  fadeIn: 4,        // s to reach the starting shade after the game opens
  base: .34,        // shade before the first seal (canopy just budding)
  growth: .46,      // extra shade as the canopy grows over the room
  season: .20,      // extra shade earned over nine clears
  maxDim: .62,      // darkest alpha under full canopy (never pitch black)
};

// How dense the forest shade is, 0..1, from the garden's own growth clocks.
export function shadeCover(age, growth, season) {
  const fade = clamp01(age / SHADE.fadeIn);
  return fade * clamp01(SHADE.base + SHADE.growth * clamp01((growth - .06) / .94) + SHADE.season * clamp01(season));
}

// Where the canopy hangs, as an xz rectangle in wall metres. Shade is
// densest under it and thins away from it, so the dark follows the leaves.
export function canopyFootprint(w, h, space) {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  const low = (space?.floorY ?? -1.4) + 1.5;
  try {
    for (const stem of crownPaths(w, h, space)) {
      for (const p of stem.curve.getPoints(16)) {
        if (p.y < low) continue;
        x0 = min(x0, p.x); x1 = max(x1, p.x); z0 = min(z0, p.z); z1 = max(z1, p.z);
      }
    }
  } catch { /* fall back below */ }
  if (!Number.isFinite(x0)) return { x0: -w / 2 - .8, x1: w / 2 + .8, z0: 0, z1: 1.3 };
  // Fans spread past their stems.
  return { x0: x0 - .45, x1: x1 + .45, z0: min(0, z0), z1: z1 + .45 };
}

const VERTEX = /* glsl */ `
  varying vec3 vP;
  varying vec3 vN;
  varying vec3 vEye;
  void main() {
    vP = position;
    vN = -normal; // BackSide: faces point into the room
    vEye = (inverse(modelViewMatrix) * vec4(0., 0., 0., 1.)).xyz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }
`;

const FRAGMENT = /* glsl */ `
  uniform float cover, time, wind, canopyY, floorY, maxDim;
  uniform vec2 lean, wallSize;
  uniform vec4 footprint; // x0, x1, z0, z1
  uniform vec3 front;
  varying vec3 vP;
  varying vec3 vN;
  varying vec3 vEye;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3. - 2. * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  // Clustered leaf masses with small holes: two octaves of big blobs,
  // one of fine leaf edges.
  float foliage(vec2 q) {
    return .55 * noise(q * 1.7) + .30 * noise(q * 4.1 + 7.3) + .15 * noise(q * 9.3 - 3.1);
  }

  void main() {
    vec3 p = vP;
    // Never cover the play hole or the wall itself: the valley stays clear.
    if (vEye.z > .01 && p.z < .0) {
      vec3 hit = mix(vEye, p, vEye.z / (vEye.z - p.z));
      if (abs(hit.x) < wallSize.x * .5 + .02 && abs(hit.y) < wallSize.y * .5 + .02) discard;
    }

    // Project this surface point up to the canopy along the shared sun.
    vec3 sun = normalize(${SUN_DIRECTION});
    float drop = max(0., canopyY - p.y);
    vec2 q = p.xz + sun.xz * drop / sun.y;
    // The same wind that sways the leaves slides their shadows.
    float gust = front.y * (1. - smoothstep(0., 1., abs(q.x + q.y * front.z - front.x) * 1.32));
    q += vec2(.045 * (lean.x + lean.y) + .03 * gust, .02 * wind);

    // Under the canopy footprint the shade is full; it thins over ~1.2 m.
    float dx = max(footprint.x - q.x, q.x - footprint.y);
    float dz = max(footprint.z - q.y, q.y - footprint.w);
    float outside = max(0., max(dx, dz));
    float under = 1. - smoothstep(0., 1.2, outside);

    // Light gaps: soft far from the leaves (penumbra), crisper up close.
    float soft = .035 + .07 * clamp(drop / 2.4, 0., 1.);
    float leaf = foliage(q * 2.3 + vec2(.11, -.07) * time * .05);
    float gap = smoothstep(.66 - soft, .66 + soft, leaf) * under;

    // The bright valley spills a soft glow onto the floor at the hole.
    vec3 g = p - vec3(0., floorY, .25);
    float glow = exp(-dot(g, g) * 1.1) * step(0., p.z);

    float ceiling = step(.5, -vN.y);        // the ceiling sits inside the leaves
    float dim = cover * (mix(.55, 1., under) + .2 * ceiling) * (1. - .55 * glow);
    dim = min(dim, 1.) * maxDim;

    vec3 shadeCol = mix(vec3(.010, .034, .018), vec3(.004, .018, .010), ceiling);
    vec3 sunCol = vec3(1.0, .86, .56);
    vec3 skyCol = vec3(.62, .82, .70);
    vec3 col = mix(shadeCol, sunCol, gap);
    float a = mix(dim, cover * .085, gap);
    col = mix(col, skyCol, glow * .5 * cover);
    a = max(a, glow * cover * .07);
    gl_FragColor = vec4(col, a);
  }
`;

// stageRoot is wall-local (+Y up, +Z toward the player). `magic` = garden uniforms.
export function createRoomShade(stageRoot, w, h, space, magic) {
  const floorY = space?.floorY ?? -1.4;
  const ceilY = space?.ceilY ?? floorY + 2.6;
  const x0 = space?.x0 ?? -w / 2 - 1.5, x1 = space?.x1 ?? w / 2 + 1.5;
  const z0 = space?.z0 ?? .15, z1 = space?.z1 ?? 3.5;
  // Hug the real surfaces a hair inside so passthrough depth reads true.
  const inset = .01;
  const sx = x1 - x0 - 2 * inset, sy = ceilY + .12 - floorY - 2 * inset, sz = z1 - z0 - 2 * inset;
  const geo = new BoxGeometry(sx, sy, sz);
  geo.translate((x0 + x1) / 2, floorY + inset + sy / 2, (z0 + z1) / 2);
  const fp = canopyFootprint(w, h, space);
  const uniforms = {
    cover: { value: 0 }, time: magic.time, wind: magic.wind, lean: magic.lean, front: magic.front,
    canopyY: { value: ceilY - .13 }, floorY: { value: floorY }, maxDim: { value: SHADE.maxDim },
    wallSize: { value: new Vector2(w, h) },
    footprint: { value: new Vector4(fp.x0, fp.x1, fp.z0, fp.z1) },
  };
  const mat = new ShaderMaterial({
    uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT,
    side: BackSide, transparent: true, depthWrite: false, depthTest: true,
  });
  const mesh = new Mesh(geo, mat);
  mesh.name = 'Elixir Grove room shade';
  mesh.renderOrder = -50;      // first of the see-through things: glass and leaves blend over it
  mesh.frustumCulled = false;  // the viewer is inside it
  stageRoot.add(mesh);
  let age = 0;
  return {
    mesh,
    update(dt) {
      age += dt;
      uniforms.cover.value = shadeCover(age, magic.growth.value, magic.season.value);
    },
    dispose() {
      mesh.removeFromParent();
      geo.dispose();
      mat.dispose();
    },
  };
}

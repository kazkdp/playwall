// Sand Carve: the GPU-lit kinetic sand (Kas 2026-12-08, part 1).
// One plane, one draw call. The fragment shader reads the single-channel carve mask
// (sand-field.js) at the headset's own resolution and works out:
// - crisp anti-aliased channel edges (alpha-to-coverage on Quest's MSAA, discard below that),
// - a 4-tap gradient of the mask as a 3D bevel normal, so the top rim of every channel catches a
//   warm highlight and the lower lip falls into a soft cavity shadow,
// - wavy, high-contrast sedimentary strata from the level's palette (same maths as
//   sand-field.js strataAt, so falling crumbs match), fine grain and a few sparkling grains,
// - a gentle pulse of colour through the sand above each buried gem.
// uScrollOffset / uVisibleFrac choose which block of the two-block mask is on the wall (part 2,
// Deep Dig); the second block is a deeper, darker stratum whose bands start two stops further on.
// - Thick sand (Kas 2026-12-08, round 3: "the sand feels like it's only on the surface"): the
//   sand is a slab SAND_DEPTH thick. Where a channel is dug, the fragment marches its own view
//   ray (per eye, so it reads in stereo) a few steps into the slab through the mask; where the
//   ray meets sand it draws that channel wall in its strata colours, darker the deeper it is,
//   and writes the wall's true depth, so the marbles rolling inside the channel pass in front
//   of or behind its walls correctly. Rays that get through see the cavern behind.
// No lights, no transmission, no post-processing: the shading is all in this shader.
import { ShaderMaterial, Vector2, Vector3, Vector4 } from '@iwsdk/core';
import { parseHex, STRATA_BAND_M, DEEP_TINT } from './sand-field.js';

export const MAX_SHADER_GEMS = 4;
export const SAND_DEPTH = 0.036;   // metres of sand behind the face
const MARCH = 7;                   // steps through the slab, then two refinements

const VERT = /* glsl */`
  varying vec2 vUv;
  varying vec3 vView;     // view-space position (this eye)
  varying vec3 vObjDir;   // view ray in the sand's own space
  varying vec2 vProj;     // projection terms for the wall's depth
  void main() {
    vUv = uv;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vView = mv.xyz;
    vObjDir = (vec4(mv.xyz, 0.0) * modelViewMatrix).xyz;
    vProj = vec2(projectionMatrix[2][2], projectionMatrix[3][2]);
    gl_Position = projectionMatrix * mv;
  }
`;

const FRAG = /* glsl */`
  uniform sampler2D uMask;
  uniform vec2 uTexel;
  uniform vec2 uBoard;          // metres: board width, height of the whole (scrollable) mask
  uniform float uPhase;
  uniform float uScrollOffset;  // top of the visible window, as a fraction of the whole mask
  uniform float uVisibleFrac;   // how much of the mask is on the wall at once
  uniform float uStages;
  uniform float uTime;
  uniform vec3 uStops[5];
  uniform vec4 uGems[${MAX_SHADER_GEMS}];    // u, v (whole mask), strength 0..1, radius (m)
  uniform vec3 uGemCol[${MAX_SHADER_GEMS}];
  varying vec2 vUv;
  varying vec3 vView;
  varying vec3 vObjDir;
  varying vec2 vProj;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  vec3 strata(float x, float y, float deep) {
    float wave = sin(x * 2.6 + uPhase) * 0.03 + sin(x * 6.3 - y * 2.2 + uPhase * 1.7) * 0.014
      + cos(x * 15.0 + y * 9.0) * 0.004;
    float tb = (y + wave) / ${STRATA_BAND_M.toFixed(4)} + uPhase * 0.37;
    float bi = floor(tb), bf = tb - bi;
    int i0 = int(mod(bi + 2.0 * deep, 5.0));
    int i1 = int(mod(bi + 2.0 * deep + 1.0, 5.0));
    vec3 c0 = uStops[0], c1 = uStops[1];
    for (int k = 0; k < 5; k++) { if (k == i0) c0 = uStops[k]; if (k == i1) c1 = uStops[k]; }
    vec3 col = mix(c0, c1, smoothstep(0.80, 1.0, bf)) * mix(1.0, ${DEEP_TINT.toFixed(3)}, deep);
    return col * (1.0 + 0.035 * sin((y + wave) * 260.0));                 // fine sediment lines
  }

  // the mask along the view ray, s metres into the slab; outside this screen of sand = solid
  float maskAt(vec2 mc, vec2 lat, float s, float vTop) {
    vec2 p = mc + vec2(lat.x, -lat.y) * s / uBoard;
    if (p.x < 0.0 || p.x > 1.0 || p.y < vTop || p.y > vTop + uVisibleFrac) return 1.0;
    return texture2D(uMask, p).r;
  }

  void main() {
    float u = vUv.x;
    float v = (1.0 - vUv.y) * uVisibleFrac + uScrollOffset;   // 0 = top of the mask
    vec2 mc = vec2(u, v);
    float m = texture2D(uMask, mc).r;

    // crisp edge where the channel opens
    float fw = max(fwidth(m), 0.006);
    float alpha = smoothstep(0.04 - fw, 0.04 + fw, m);
    float deep = step(1.0, floor(v * uStages + 1e-4));

    // the channel's walls: march this eye's ray into the slab
    vec3 wallCol = vec3(0.0);
    float wallHit = 0.0, depthOut = gl_FragCoord.z;
    if (alpha < 0.98) {
      vec3 od = normalize(vObjDir);
      float inv = 1.0 / max(0.25, -od.z);
      vec2 lat = od.xy * inv;                       // sideways metres per metre of depth
      float vTop = uScrollOffset;
      float s0 = 0.0, s1 = -1.0;
      for (int i = 1; i <= ${MARCH}; i++) {
        float s = ${SAND_DEPTH.toFixed(4)} * float(i) / ${MARCH}.0;
        if (maskAt(mc, lat, s, vTop) > 0.5) { s1 = s; break; }
        s0 = s;
      }
      if (s1 > 0.0) {
        for (int r = 0; r < 2; r++) {
          float sm = 0.5 * (s0 + s1);
          if (maskAt(mc, lat, sm, vTop) > 0.5) s1 = sm; else s0 = sm;
        }
        float s = s1;
        vec2 hp = mc + vec2(lat.x, -lat.y) * s / uBoard;
        // the wall's facing from the mask's gradient there
        vec2 tt = uTexel * 2.0;
        vec2 gw = vec2(texture2D(uMask, hp + vec2(tt.x, 0.0)).r - texture2D(uMask, hp - vec2(tt.x, 0.0)).r,
                       texture2D(uMask, hp - vec2(0.0, tt.y)).r - texture2D(uMask, hp + vec2(0.0, tt.y)).r);
        vec2 wn = -normalize(gw + vec2(1e-5));      // out of the sand, into the channel (y up)
        float k = s / ${SAND_DEPTH.toFixed(4)};
        float facing = 0.62 + 0.38 * dot(wn, normalize(vec2(-0.42, 0.68)));
        vec2 hx = hp * uBoard;
        wallCol = strata(hx.x, hx.y, deep) * facing * mix(0.92, 0.34, k);
        wallCol *= 0.9 + 0.12 * hash12(floor(vec2(hx.x, s) / 0.0016));
        wallHit = 1.0;
        // the wall's own depth (so marbles in the channel sort against it)
        float zv = vView.z + normalize(vView).z * s * inv;
        depthOut = ((vProj.x * zv + vProj.y) / -zv) * 0.5 + 0.5;
      }
    }
    if (alpha < 0.02 && wallHit < 0.5) discard;

    // 4-tap gradient -> bevel normal (y up on the wall, mask rows go down)
    vec2 t = uTexel * 1.5;
    float hl = texture2D(uMask, mc - vec2(t.x, 0.0)).r;
    float hr = texture2D(uMask, mc + vec2(t.x, 0.0)).r;
    float hu = texture2D(uMask, mc - vec2(0.0, t.y)).r;
    float hd = texture2D(uMask, mc + vec2(0.0, t.y)).r;
    vec2 g = vec2(hr - hl, hu - hd);
    vec3 n = normalize(vec3(-g * 2.4, 1.0));
    vec3 L = normalize(vec3(-0.42, 0.68, 0.60));
    float lit = dot(n, L) - L.z;            // 0 on flat sand, + on rims facing the light, - on lower lips

    // strata (metres from the mask's top-left corner)
    float x = u * uBoard.x, y = v * uBoard.y;
    vec3 col = strata(x, y, deep);

    // grain (~1.6 mm) and a few sparkling grains
    vec2 gp = floor(vec2(x, y) / 0.0016);
    float gn = hash12(gp);
    col *= 0.92 + 0.16 * gn;
    float h = smoothstep(0.0, 1.0, m);
    float spark = step(0.9935, hash12(gp + 17.3));
    col += vec3(0.6, 0.58, 0.5) * spark * (0.5 + 0.5 * sin(uTime * 3.1 + gn * 40.0)) * h;

    // bevel light and cavity shadow
    col *= 1.0 + lit * 1.5;
    col += vec3(1.0, 0.9, 0.72) * pow(max(lit, 0.0), 1.4) * 0.75;
    col *= mix(0.42, 1.0, smoothstep(0.0, 0.9, m));

    // buried gems glow softly through the sand
    for (int k = 0; k < ${MAX_SHADER_GEMS}; k++) {
      vec4 gm = uGems[k];
      if (gm.z <= 0.0) continue;
      vec2 d = (mc - gm.xy) * uBoard;
      float r = gm.w;
      float glow = exp(-dot(d, d) / (r * r));
      float pulse = 0.55 + 0.45 * sin(uTime * 2.4 + float(k) * 1.7);
      col += uGemCol[k] * glow * pulse * gm.z * 0.5;
      col += vec3(1.0) * spark * glow * gm.z * 0.6;
    }

    if (wallHit > 0.5) {
      // the face's soft edge over the wall behind it
      col = mix(wallCol, col, alpha);
      gl_FragDepthEXT = alpha > 0.5 ? gl_FragCoord.z : depthOut;
      gl_FragColor = vec4(col, 1.0);
    } else {
      gl_FragDepthEXT = gl_FragCoord.z;
      gl_FragColor = vec4(col, alpha);
    }
  }
`;

const srgb = (hex, out) => { const c = parseHex(hex); return out.set(c[0] / 255, c[1] / 255, c[2] / 255); };

export function createSandMaterial(field) {
  const uniforms = {
    uMask: { value: field.texture },
    uTexel: { value: new Vector2(1 / field.maskW, 1 / field.maskH) },
    uBoard: { value: new Vector2(field.boardW, field.boardH * field.stages) },
    uPhase: { value: 0 },
    uScrollOffset: { value: 0 },
    uVisibleFrac: { value: 1 / field.stages },
    uStages: { value: field.stages },
    uTime: { value: 0 },
    uStops: { value: Array.from({ length: 5 }, () => new Vector3(0.9, 0.7, 0.5)) },
    uGems: { value: Array.from({ length: MAX_SHADER_GEMS }, () => new Vector4(0, 0, 0, 0.05)) },
    uGemCol: { value: Array.from({ length: MAX_SHADER_GEMS }, () => new Vector3(1, 1, 1)) },
  };
  const material = new ShaderMaterial({
    uniforms,
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: false,
    depthWrite: true,
    alphaToCoverage: true,
  });
  material.toneMapped = false;

  return {
    material,
    uniforms,
    setPalette(palette, phase) {
      palette.stops.forEach((hex, i) => srgb(hex, uniforms.uStops.value[i]));
      uniforms.uPhase.value = phase;
    },
    // gems: [{ u, v, stage, color, found }] (u, v of their own stage); strength eases in the
    // game loop (setGemStrength)
    setGems(gems) {
      for (let i = 0; i < MAX_SHADER_GEMS; i++) {
        const g = gems[i], slot = uniforms.uGems.value[i];
        if (!g) { slot.z = 0; continue; }
        slot.set(g.u, ((g.stage ?? 0) + g.v) / field.stages, g.found ? 0 : 1, 0.045);
        srgb('#' + (g.color ?? 0xffffff).toString(16).padStart(6, '0'), uniforms.uGemCol.value[i]);
      }
    },
    setGemStrength(i, k, radius = 0.045) {
      const slot = uniforms.uGems.value[i];
      if (slot) { slot.z = k; slot.w = radius; }
    },
    // 0 = first stage on the wall, 1 = second stage (in stages, eased by the game)
    setScroll(stagePos) { uniforms.uScrollOffset.value = stagePos / field.stages; },
    update(time) { uniforms.uTime.value = time; },
    dispose() { material.dispose(); },
  };
}

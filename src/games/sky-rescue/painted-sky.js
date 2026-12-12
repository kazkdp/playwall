// Painted panorama backdrop (Kas 2026-12-12, technique from the Monster Diner game): one hand-painted
// 2.5:1 lake-and-mountains illustration wrapped on the inside of a big sphere behind the 3D sky.
// - Normal perspective painting (not 360): it spans ~125 deg across and ~56 deg up/down around the
//   view; past its edges the texture mirrors, top/bottom clamp. sRGB texture, no extra passes or lights.
// - The painting is a night scene; a cheap shader grade turns it into morning, midday and sunset
//   (palette colours from world.js) and lights the warm window pixels after dark.
// - A moon rises out of the lake in the gap between the mountains as night falls, and sets again by
//   day. It is drawn inside the dome shader only where the painting is sky, so it sits behind the
//   painted ridges and clouds.
// - The real 3D clouds, meadow, village and targets stay in front for depth and parallax.
import {
  Mesh, SphereGeometry, ShaderMaterial, TextureLoader, SRGBColorSpace,
  BackSide, Color, Vector3,
} from '@iwsdk/core';
import paintingUrl from './assets/lake_night_panorama.webp?url';

const RADIUS = 40;

const DOME_VERT = /* glsl */`
  varying vec2 vSt;
  varying vec3 vDir;
  void main() {
    vSt = uv;
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const DOME_FRAG = /* glsl */`
  uniform sampler2D uPainting;
  uniform float uNight;
  uniform float uGold;
  uniform float uFlash;
  uniform vec3 uSky;
  uniform vec3 uSunCol;
  uniform vec3 uMoonDir;
  uniform float uMoonA;
  varying vec2 vSt;
  varying vec3 vDir;
  void main() {
    vec2 q = 1.0 - abs(mod(vSt, 2.0) - 1.0);   // mirror past the painting's left/right edges
    q.y = clamp(vSt.y, 0.002, 0.998);
    vec3 night = texture2D(uPainting, q).rgb;
    float lum = dot(night, vec3(0.299, 0.587, 0.114));
    // warm, bright pixels are the lit windows
    float warm = smoothstep(0.08, 0.25, night.r - night.b) * smoothstep(0.3, 0.55, lum);
    float skyness = smoothstep(0.47, 0.6, q.y);  // above the far shore
    // daylight grade: lift the shadows, cool-to-fresh tint, sky washed toward the palette colour
    vec3 day = pow(max(night, 0.0), vec3(0.55)) * vec3(1.02, 1.08, 1.05);
    day = mix(day, uSky, skyness * 0.5);
    day = mix(day, day * vec3(0.92, 0.95, 1.0), warm);     // windows unlit by day
    // sunset: warm it through the sun colour
    day = mix(day, day * mix(vec3(1.0), uSunCol * 1.25, 0.65), uGold);
    vec3 col = mix(day, night, uNight);
    col += night * warm * uNight * 1.6;                     // windows glow at night
    // the moon, only where the painting shows sky (deep blue, not ridges or trees)
    float skyPix = smoothstep(0.05, 0.14, night.b - max(night.r, night.g)) * skyness;
    vec3 d = normalize(vDir);
    float c = dot(d, uMoonDir);
    float ang = acos(clamp(c, -1.0, 1.0));
    float disc = 1.0 - smoothstep(0.042, 0.046, ang);
    vec3 t = normalize(cross(uMoonDir, vec3(0.0, 1.0, 0.0)));
    vec3 b = cross(t, uMoonDir);
    vec2 mp = vec2(dot(d, t), dot(d, b)) / 0.044;
    float crater = smoothstep(0.32, 0.0, length(mp - vec2(0.3, 0.25))) * 0.12
                 + smoothstep(0.22, 0.0, length(mp - vec2(-0.35, -0.3))) * 0.1
                 + smoothstep(0.16, 0.0, length(mp - vec2(0.1, -0.5))) * 0.08;
    vec3 moonCol = vec3(1.0, 0.96, 0.84) * (0.9 + 0.1 * mp.x - crater);
    float halo = exp(-max(ang - 0.044, 0.0) * 22.0) * (1.0 - disc) * 0.45;
    col = mix(col, moonCol, disc * skyPix * uMoonA);
    col += vec3(0.55, 0.65, 0.95) * halo * skyPix * uMoonA;
    col += uSunCol * uFlash * 0.35;
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

export function createPaintedSky({ parent, clip, onReady }) {
  const geo = new SphereGeometry(RADIUS, 36, 16, Math.PI / 2);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(
      i,
      0.5 + (0.5 - uv.getX(i)) * Math.PI * 2 * 0.456,
      0.54 + (uv.getY(i) - 0.5) * Math.PI * 1.02, // 0.54 (not 0.51): sits a little lower so more sky shows above the ridges
    );
  }
  const mat = clip(new ShaderMaterial({
    uniforms: {
      uPainting: { value: null },
      uNight: { value: 0 },
      uGold: { value: 0 },
      uFlash: { value: 0 },
      uSky: { value: new Color(0x6fc2ff) },
      uSunCol: { value: new Color(0xfff5d4) },
      uMoonDir: { value: new Vector3(0, 0, -1) },
      uMoonA: { value: 0 },
    },
    vertexShader: DOME_VERT,
    fragmentShader: DOME_FRAG,
    side: BackSide,
    depthWrite: false,
  }));
  const dome = new Mesh(geo, mat);
  dome.renderOrder = -50;
  dome.visible = false; // shown once the painting has loaded (the old gradient sky covers until then)
  parent.add(dome);

  // moon path (dome space): rises from below the far shore to just over the low middle ridges
  const AZ = -0.07;
  const EL_SET = -0.12, EL_UP = 0.12;
  const moonDir = mat.uniforms.uMoonDir.value;

  let tex = null;
  let disposed = false;
  new TextureLoader().load(paintingUrl, (t) => {
    if (disposed) { t.dispose(); return; }
    t.colorSpace = SRGBColorSpace;
    tex = t;
    mat.uniforms.uPainting.value = t;
    dome.visible = true;
    onReady?.();
  });

  let moonK = 0;
  /** night 0..1, gold 0..1 (sunset amount), sky + sun palette colours, sky flash. */
  function update(dt, night, gold, skyCol, sunCol, flash) {
    const u = mat.uniforms;
    u.uNight.value = night;
    u.uGold.value = gold;
    u.uFlash.value = flash;
    u.uSky.value.copy(skyCol);
    u.uSunCol.value.copy(sunCol);
    // the moon rises as night falls, and sets again in the morning
    moonK += (night - moonK) * Math.min(1, dt * 0.6);
    const el = EL_SET + (EL_UP - EL_SET) * Math.min(1, moonK * 1.2);
    moonDir.set(Math.sin(AZ) * Math.cos(el), Math.sin(el), -Math.cos(AZ) * Math.cos(el));
    u.uMoonA.value = Math.min(1, moonK * 1.6);
  }

  function reapplyStencils() { clip(mat); }

  function dispose() {
    disposed = true;
    dome.removeFromParent();
    geo.dispose(); mat.dispose();
    tex?.dispose();
  }

  return { dome, update, reapplyStencils, dispose, get ready() { return dome.visible; } };
}

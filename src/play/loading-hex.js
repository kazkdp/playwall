// The loading hex (Kas, 2026-12-15: "the wall collapses into a single
// hexagon, it glows, then it expands into the game world; this is our loading
// screen"). A heavy game opens with the wall's eye shut (blink.js); this is
// what you see meanwhile: one glowing hex where the chosen portal was, deep
// swirling energy inside, a charge running round its rim, a heartbeat, and a
// burst when the game is ready.
// The trick: it is an SDK quad layer (IWSDK XRQuadLayer, world.xr.features.
// layers in iwsdk.config.json), which the Quest's compositor draws itself,
// pinned in the room, like passthrough. When the page freezes while a game
// loads, the layer keeps its place and only holds its last picture for that
// moment; everything we draw in the scene would slide with the head instead.
// The picture is one full-quad shader (no textures, nothing to load), drawn
// into the layer each frame. Output is premultiplied: the glow adds light to
// the room, the inside darkens it a little for depth.
// Outside a layers session the SDK shows the same picture on a plane.
import { XRQuadLayer, Group, Mesh, PlaneGeometry, ShaderMaterial, Scene, OrthographicCamera, Color, Vector3, Quaternion, NoBlending } from '@iwsdk/core';

export const HEX_PX = 512;     // layer picture size
export const HEX_SPAN = 3.4;   // the layer is this many hex radii wide (room for glow and burst)

const vertexShader = /* glsl */`
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const fragmentShader = /* glsl */`
precision highp float;
varying vec2 vUv;
uniform float uTime, uCharge, uFade, uBurst, uBeat, uR;
uniform vec3 uColor;
// rounded hex, flat top (vertices left and right, like the portals); r = apothem
float sdHex(vec2 p, float r) {
  const vec3 k = vec3(-0.866025404, 0.5, 0.577350269);
  p = abs(p); p -= 2.0 * min(dot(k.xy, p), 0.0) * k.xy;
  p -= vec2(clamp(p.x, -k.z * r, k.z * r), r);
  return length(p) * sign(p.y);
}
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x), f.y);
}
float fbm(vec2 p) {
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; }
  return s;
}
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float R = uR, ap = R * 0.866025, t = uTime, beat = uBeat, open = 1.0 - uBurst;
  float d = sdHex(p, ap * 0.94) - ap * 0.06;
  vec3 c = uColor, hot = mix(c, vec3(1.0), 0.6);
  vec3 col = vec3(0.0); float a = 0.0;
  float r = length(p), ang = atan(p.y, p.x);

  // Inside: a deep well of swirling energy, twisting in towards the centre
  // (cartesian twist, so there is no seam anywhere).
  float inside = 1.0 - smoothstep(-0.006, 0.006, d);
  float depth = clamp(-d / ap, 0.0, 1.0);
  float tw = t * 0.35 + 2.2 / (r + 0.18);
  vec2 pr = mat2(cos(tw), -sin(tw), sin(tw), cos(tw)) * p;
  float swirl = fbm(pr * 3.2 + vec2(0.0, t * 0.15) + 1.2 * fbm(pr * 2.1 - t * 0.1));
  float energy = pow(swirl, 2.2) * (0.55 + 0.75 * uCharge) * (0.75 + 0.45 * beat) * smoothstep(0.0, 0.35, depth + 0.1);
  vec3 inner = mix(c * 0.2, hot, energy) * energy * 1.9;
  float core = exp(-r * r / (0.01 + 0.028 * uCharge + 0.01 * beat)) * (0.45 + 0.7 * beat + 0.6 * uCharge);
  inner += hot * core;
  // a thin inner glass edge for a bevelled, finished look
  inner += hot * 0.35 * exp(-pow((d + 0.03) / 0.004, 2.0));
  // motes circling the well, faster as it charges
  for (int i = 0; i < 9; i++) {
    float fi = float(i);
    float rr = ap * (0.28 + 0.55 * hash(vec2(fi, 1.0)));
    float sp = (0.35 + 0.6 * hash(vec2(fi, 2.0))) * (1.0 + 1.5 * uCharge);
    float aa = t * sp + fi * 0.698;
    vec2 m = vec2(cos(aa), sin(aa)) * rr;
    float md = length(p - m);
    inner += hot * exp(-md * md / 0.00018) * (0.6 + 0.4 * sin(t * 3.0 + fi));
  }
  col += inner * inside * open;
  a += inside * (0.5 + 0.3 * depth) * open;

  // The rim: a white-hot neon tube in a coloured halo. The charge runs round it
  // clockwise from the top, a bright spark riding its front.
  float e = abs(d);
  float tube = exp(-e * e / 0.00006);
  float halo = exp(-e / 0.03) * 0.5 + exp(-e / 0.11) * 0.22;
  float u = fract(0.25 - ang / 6.2831853);
  // the filled part of the rim, soft at its front and at the top where it starts
  float filled = smoothstep(uCharge + 0.01, uCharge - 0.01, u) * smoothstep(0.0, 0.01, uCharge);
  float near = exp(-e / 0.02);
  float spark = exp(-pow((u - uCharge) * 45.0, 2.0)) * step(0.01, uCharge) * (1.0 - step(0.995, uCharge));
  vec3 rim = mix(c * 0.5, hot, 0.35 + 0.65 * filled * near);
  col += (rim * halo * (0.6 + 0.35 * beat) + c * filled * near * 0.5 + vec3(1.0) * tube * (0.45 + 0.55 * filled)) * open;
  col += vec3(1.0) * spark * exp(-e / 0.025) * 1.6 * open;
  a += (tube * 0.55 + halo * 0.2) * open;

  // The burst: the rim races outwards as a ring and the well flashes white.
  if (uBurst > 0.0) {
    float bd = abs(sdHex(p, ap * (1.0 + 0.75 * uBurst)));
    float ring = exp(-bd * bd / (0.0004 + 0.004 * uBurst)) * (1.0 - uBurst);
    col += hot * ring * 2.2;
    a += ring * 0.4;
    col += hot * 4.0 * uBurst * (1.0 - uBurst) * exp(-r * r / 0.12);
  }
  // fade with the blink; soft edge so the square never shows
  float edge = 1.0 - smoothstep(0.9, 1.0, max(abs(p.x), abs(p.y)));
  col *= uFade * edge; a = clamp(a * uFade * edge, 0.0, 1.0);
  gl_FragColor = vec4(min(col, vec3(1.0)), a);
}`;

// world: the SDK world. Returns {set(state), hide(), dispose()} where state is
// {position (Vector3, world), quaternion (world), r (hex radius m), color,
// fade 0..1, charge 0..1, beat 0..1, burst 0..1, dt}.
export function createLoadingHex(world) {
  const material = new ShaderMaterial({
    vertexShader, fragmentShader, blending: NoBlending, depthTest: false, depthWrite: false,
    uniforms: {
      uTime: { value: 0 }, uCharge: { value: 0 }, uFade: { value: 0 }, uBurst: { value: 0 }, uBeat: { value: 0 },
      uR: { value: 2 / HEX_SPAN }, uColor: { value: new Color() },
    },
  });
  const quad = new Mesh(new PlaneGeometry(2, 2), material); quad.frustumCulled = false;
  const scene = new Scene(); scene.add(quad);
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const holder = new Group(); holder.visible = false;
  let entity = null;
  try {
    entity = world.createTransformEntity(holder, { persistent: true });
    entity.addComponent(XRQuadLayer, {
      width: 1, height: 1, pixelWidth: HEX_PX, pixelHeight: HEX_PX,
      renderCallback: () => world.renderer.render(scene, camera),
    });
  } catch (error) {
    // layers not enabled in this build: the blink still works, just without the hex
    console.warn('[PlayWall] loading hex unavailable:', error?.message);
    entity?.destroy?.();
    entity = null;
  }
  const u = material.uniforms;
  return {
    get available() { return !!entity; },
    set({ position, quaternion, r, color, fade = 1, charge = 0, beat = 0, burst = 0, dt = 0 }) {
      if (!entity) return;
      holder.position.copy(position); holder.quaternion.copy(quaternion);
      holder.scale.setScalar(r * HEX_SPAN);
      u.uTime.value += dt; u.uFade.value = fade; u.uCharge.value = charge; u.uBeat.value = beat; u.uBurst.value = burst;
      u.uColor.value.set(color);
      holder.visible = fade > .005;
    },
    hide() { holder.visible = false; u.uBurst.value = 0; },
    dispose() { entity?.destroy?.(); material.dispose(); quad.geometry.dispose(); },
  };
}

// The hex's place in the room: the wall's local point (x, y, z) in world space,
// facing out of the wall. root: the wall's group.
const _p = new Vector3(), _q = new Quaternion();
export function wallPose(root, x, y, z) {
  root.updateWorldMatrix(true, false);
  _p.set(x, y, z).applyMatrix4(root.matrixWorld);
  root.getWorldQuaternion(_q);
  return { position: _p, quaternion: _q };
}

// The loading hex (Kas, 2026-12-15: "the wall collapses into a single
// hexagon, it glows, then it expands into the game world; this is our loading
// screen"). A heavy game opens with the wall's eye shut (blink.js); this is
// what you see meanwhile: one crisp neon hex where the chosen portal is, a
// smoked glass pane inside, a fine line filling round its rim as the game
// loads, a slow heartbeat glow, and it opens when the game is ready (Kas
// 2026-12-15: the first version's swirling galaxy "looks cheap": no image).
// The trick: it is an SDK quad layer (IWSDK XRQuadLayer, world.xr.features.
// layers in iwsdk.config.json), which the Quest's compositor draws itself,
// pinned in the room, like passthrough. When the page freezes while a game
// loads, the layer keeps its place and only holds its last picture for that
// moment; everything we draw in the scene would slide with the head instead.
// The picture is one full-quad shader (no textures, nothing to load), drawn
// into the layer each frame. Output is premultiplied: the glow adds light to
// the room, the pane darkens it a little.
// Outside a layers session the SDK shows the same picture on a plane.
import { XRQuadLayer, Group, Mesh, PlaneGeometry, ShaderMaterial, Scene, OrthographicCamera, Color, Vector3, Quaternion, NoBlending } from '@iwsdk/core';

export const HEX_PX = 512;     // layer picture size
export const HEX_SPAN = 2.9;   // the layer is this many hex radii wide (room for the glow and the opening)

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
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float ap = uR * 0.866025, beat = uBeat, b = uBurst, open = 1.0 - b;
  vec3 c = uColor, hot = mix(c, vec3(1.0), 0.55);
  // As it opens the hex grows a little and thins out.
  float grow = 1.0 + 0.22 * b * (2.0 - b);
  float d = sdHex(p, ap * grow * 0.95) - ap * grow * 0.05;
  float e = abs(d);
  vec3 col = vec3(0.0); float a = 0.0;

  // The glass inside: a faint smoked pane, lit softly from its rim inwards.
  float inside = 1.0 - smoothstep(-0.004, 0.004, d);
  float rimLight = exp(-max(-d, 0.0) / 0.05);
  col += c * (0.10 + 0.22 * rimLight) * inside * open * (0.85 + 0.15 * beat);
  a += inside * (0.28 + 0.1 * rimLight) * open;

  // The rim: a white-hot neon line in a tight halo of the game's colour.
  float core = exp(-e * e / 0.000025);
  float halo = exp(-e / 0.012) * 0.75 + exp(-e / 0.045) * 0.22;
  col += (vec3(1.0) * core + c * halo * (0.8 + 0.3 * beat)) * mix(1.0, 0.0, b * b);
  a += (core * 0.7 + halo * 0.25) * (1.0 - b * b);

  // Progress: a fine inner line that fills clockwise from the top, with a
  // bright point at its front.
  float di = abs(d + 0.032);
  float ang = atan(p.y, p.x), u = fract(0.25 - ang / 6.2831853);
  float filled = smoothstep(uCharge + 0.006, uCharge - 0.006, u) * smoothstep(0.0, 0.006, uCharge);
  float line = exp(-di * di / 0.00002);
  col += line * mix(c * 0.12, hot, filled) * open;
  a += line * (0.15 + 0.5 * filled) * open;
  float head = exp(-pow((u - uCharge) * 60.0, 2.0)) * step(0.005, uCharge) * (1.0 - step(0.995, uCharge));
  col += vec3(1.0) * head * exp(-di / 0.008) * 1.2 * open;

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
    // Build its shader ahead (with the hub), so its first show costs nothing.
    warm(renderer) {
      if (!entity || !renderer) return;
      renderer.compile(scene, camera);
      renderer.properties.get(material)?.currentProgram?.getUniforms();
    },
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

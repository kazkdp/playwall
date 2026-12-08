// Floor is Lava worlds: shared pieces for the world plug-ins (GLSL chunks,
// the pit-floor vertex shader, and small helpers for the wall window).
// A world file only describes its own look; nothing here knows any world.
import { ShaderMaterial, PlaneGeometry, Mesh, Color, DoubleSide, MeshBasicMaterial, CustomBlending, AddEquation, OneFactor, ZeroFactor } from '@iwsdk/core';

export const NOISE = /* glsl */`
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 3; i++) { s += a * vnoise(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
// cellular distance (Voronoi F1), cheap 3x3
float cells(vec2 p) {
  vec2 i = floor(p), f = fract(p); float d = 1.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(float(x), float(y)); vec2 o = vec2(hash(i + g), hash(i + g + 7.7));
    d = min(d, length(g + o - f));
  }
  return d;
}
`;

// The pit floor is a horizontal plane. The vertex shader hands the fragment
// shader its world position; with the camera position the fragment shader
// gets the view ray and can sample layers that float above (or sink below)
// the plane: real stereo parallax from one draw call.
export const PIT_VERT = /* glsl */`
uniform float uT;
varying vec3 vW;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
// in the fragment shader: the layer `h` metres above the plane (negative: below)
export const PARALLAX = /* glsl */`
vec2 layerAt(vec3 w, float h) {
  vec3 V = normalize(w - cameraPosition);
  return w.xz - V.xz * (h / max(-V.y, 0.25));
}
// analytic glow: a soft halo around hot cores, and a near-white core
vec3 bloom(vec3 col, float heat) {
  return col * (0.6 + 1.6 * heat) + vec3(1.0, 0.96, 0.78) * pow(heat, 3.0) * 1.3;
}
`;

export function pitMaterial(fragment, uniforms) {
  return new ShaderMaterial({ vertexShader: PIT_VERT, fragmentShader: fragment, uniforms });
}

// Wall-window helpers. All coordinates: x across the wall, y up from the
// wall's centre, z out of the glass (window content lives at z < 0).
// A big backdrop shader plane far back, sized so it fills the opening even
// when looked into at a steep angle.
export function skyPlane({ PW, PH, z, fragment, uniforms, inWindow }) {
  const geo = new PlaneGeometry(PW + Math.abs(z) * 3.2, PH + Math.abs(z) * 3.2);
  const mat = inWindow(new ShaderMaterial({
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: fragment, uniforms, depthWrite: false,
  }));
  const m = new Mesh(geo, mat); m.position.z = z; m.renderOrder = -30;
  return m;
}
export const flat = (color, inWindow, opts = {}) => inWindow(new MeshBasicMaterial({ color, side: DoubleSide, toneMapped: false, ...opts }));
export const glowMat = (color, opacity, inWindow) => inWindow(addBlend(new MeshBasicMaterial({ color: new Color(color).multiplyScalar(opacity), side: DoubleSide, toneMapped: false })));
export const col = hex => new Color(hex);

// Additive light over passthrough. Three's AdditiveBlending also writes the
// fragment's alpha into the framebuffer, and on Quest the framebuffer alpha
// hides the real room: a faint glow drawn with alpha 1 shows as a dark blob
// (Kas saw big black bubbles, 2026-12-08). This adds colour only and leaves
// the alpha as it was, so dim parts stay see-through.
export function addBlend(m) {
  m.transparent = true; m.depthWrite = false;
  m.blending = CustomBlending; m.blendEquation = AddEquation; m.blendEquationAlpha = AddEquation;
  m.blendSrc = OneFactor; m.blendDst = OneFactor; m.blendSrcAlpha = ZeroFactor; m.blendDstAlpha = OneFactor;
  m.premultipliedAlpha = false;
  return m;
}

// free everything under a group
export function disposeAll(group) {
  group.traverse(o => {
    o.geometry?.dispose?.();
    for (const m of [].concat(o.material || [])) { m.map?.dispose?.(); m.dispose?.(); }
  });
  group.removeFromParent();
}

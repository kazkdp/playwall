// The swirling space holes Flumpkins come out of (the game and its portal preview).
import * as THREE from '@iwsdk/core';

// ---- the space holes: one flat shader each, unchanged from vrtest ----
export const VOID_EXT = 1.75;
export const VOID_GEO = new THREE.PlaneGeometry(2 * VOID_EXT, 2 * VOID_EXT); VOID_GEO.userData.shared = true;
export function voidMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uFlash: { value: 0 }, uSeed: { value: Math.random() * 10 } },
    vertexShader: `varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform float uTime, uFlash, uSeed;
      varying vec2 vP;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        float d = length(vP);
        float a = atan(vP.y, vP.x);
        float t = uTime + uSeed;
        float arm = 0.5 + 0.5 * sin(3.0 * a + 7.0 * log(max(d, 0.05)) - t * 2.6);
        float n = noise(vec2(a * 2.4 + t * 0.6, d * 5.0 - t * 1.3));
        float swirl = pow(arm, 2.0) * (0.55 + 0.45 * n) * smoothstep(${VOID_EXT.toFixed(2)}, 1.05, d) * step(0.98, d);
        vec3 sc = mix(vec3(0.45, 0.2, 1.0), vec3(0.3, 0.9, 1.0), arm);
        sc = mix(sc, vec3(1.0, 0.45, 0.85), n * 0.45);
        float edge = exp(-pow((d - 1.0) / 0.045, 2.0)) * (0.75 + 0.5 * noise(vec2(a * 6.0, t * 3.0)));
        float core = 1.0 - smoothstep(0.97, 1.01, d);
        vec3 inside = vec3(0.01, 0.0, 0.03) + vec3(0.25, 0.1, 0.5) * 0.18 * (1.0 - d) * (0.5 + 0.5 * sin(a * 2.0 - t * 1.5 + d * 9.0));
        vec2 sg = floor(vP * 18.0 + vec2(t * 0.4, 0.0));
        inside += vec3(0.9, 0.85, 1.0) * step(0.985, hash(sg)) * (0.5 + 0.5 * sin(t * 6.0 + hash(sg) * 40.0)) * 0.6 * (1.0 - d);
        vec3 col = inside * core + sc * swirl * 1.3 + vec3(0.9, 0.8, 1.0) * edge;
        col += vec3(1.0, 0.9, 1.0) * uFlash * core;
        float alpha = clamp(core + swirl * 0.85 + edge, 0.0, 1.0);
        gl_FragColor = vec4(col, alpha);
      }`,
  });
}

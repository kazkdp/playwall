// World: Neon Slime Pit ('cavern'). Lime and magenta goo with bubble-pop rings
// expanding over a deeper glowing layer; glowing slime mist; mushroom-cap
// stones; the wall window shows stalactites and bioluminescent mushrooms.
// Gems: Fizz Bombs into the goofy Slime King Core. Hazard: Slime Blobs.
import { Group, InstancedMesh, ConeGeometry, SphereGeometry, MeshBasicMaterial, Matrix4, Color } from '@iwsdk/core';
import { NOISE, PARALLAX, pitMaterial, skyPlane, flat, disposeAll } from './common.js';

const PIT = /* glsl */`
uniform float uT, uHeat;
varying vec3 vW;
${NOISE}
${PARALLAX}
void main() {
  vec2 deep = layerAt(vW, -0.2) * 1.6;
  float g = fbm(deep + vec2(uT * 0.04, -uT * 0.03));
  vec3 c = mix(vec3(0.1, 0.35, 0.02), vec3(0.55, 1.0, 0.1), smoothstep(0.3, 0.75, g));
  c = mix(c, vec3(0.9, 0.1, 0.7), smoothstep(0.62, 0.8, fbm(deep * 1.3 + 9.0)) * 0.7);
  // bubbles popping on the surface: rings that grow and fade in each cell
  vec2 top = layerAt(vW, 0.12) * 3.0;
  vec2 i = floor(top), f = fract(top);
  float h = hash(i), ph = fract(uT * (0.25 + 0.2 * h) + h);
  float r = ph * 0.45, d = length(f - vec2(0.5));
  float ring = (1.0 - smoothstep(0.0, 0.03, abs(d - r))) * (1.0 - ph) * step(0.45, h);
  float heat = smoothstep(0.5, 0.85, g);
  c = bloom(c, heat * 0.6) + vec3(0.8, 1.0, 0.5) * ring * 0.9;
  gl_FragColor = vec4(c * uHeat, 1.0);
}`;
const SKY = /* glsl */`
uniform float uT; varying vec2 vUv;
${NOISE}
void main() {
  vec3 c = mix(vec3(0.1, 0.25, 0.04), vec3(0.04, 0.02, 0.06), smoothstep(0.0, 0.8, vUv.y));
  c += vec3(0.6, 0.1, 0.5) * smoothstep(0.55, 0.9, fbm(vUv * 4.0 + uT * 0.02)) * 0.3;
  gl_FragColor = vec4(c, 1.0);
}`;

export default {
  id: 'slime', name: 'Neon Slime', gemName: 'Fizz Bomb', coreName: 'Slime King Core',
  palette: {
    stoneTop: 0xd060c8, stoneSide: 0x1a0a1c, activeRimGlow: 0xd8ff6a, crackWarnGlow: 0xff8a1c, pitUnderlight: 0x8aff2a,
    crystalColor: 0xff5ad8, archTint: 0x1e1424, accentColor: 0x8aff2a, coreGlow: 0x8aff2a, coreCold: 0xff8af0,
    wallRock: 0x081004, wallVein: 0x8aff2a, lip: 0x18101a, lipGlow: 0x8aff2a,
  },
  pitWallStyle: 'cavern',
  createPitMaterial(uniforms) { return pitMaterial(PIT, uniforms); },
  gemShape: 'bomb',
  drawCore(g, w, h) {
    g.fillStyle = '#7dff2a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,90,220' : '220,255,140'},.5)`; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 6 + Math.random() * 22, 0, 7); g.fill(); }
  },
  ambientConfig: {
    rise: { color: 0xb8ff4a, color2: 0xff6ad8, speed: [0.1, 0.25], size: [0.005, 0.012], top: 2.0 },
    wisp: { color: 0x8aff2a, opacity: 0.06, size: [0.1, 0.2], speed: [0.04, 0.09] },
  },
  hazardConfig: { kind: 'pop', name: 'Slime Blob', color: 0x8aff2a, emissive: 0x4aa010, shape: 'blob', points: 3, bounce: true },
  audioProfile: {
    bed: { noise: 'lowpass', f: 260, q: 4, gain: 0.12, drone: 73.4, droneGain: 0.03 }, sparkle: 'bloop',
    burn: 'squelch', scale: [261.63, 311.13, 349.23, 392.0, 466.16, 523.25, 622.25, 698.46],
  },
  buildWallWindow(container, { PW, PH, inWindow }) {
    const g = new Group(); container.add(g);
    const u = { uT: { value: 0 } };
    g.add(skyPlane({ PW, PH, z: -3.8, fragment: SKY, uniforms: u, inWindow }));
    const N = 14, sm = new InstancedMesh(new ConeGeometry(1, 1, 6, 1), flat(0x150c14, inWindow), N); sm.frustumCulled = false;
    const _m = new Matrix4();
    for (let i = 0; i < N; i++) { const s = 0.06 + Math.random() * 0.12, hgt = 0.3 + Math.random() * 0.8; _m.makeScale(s, -hgt, s).setPosition((Math.random() - 0.5) * (PW + 1.5), PH / 2 + 0.1 - hgt / 2 + Math.random() * 0.3, -0.6 - Math.random() * 1.8); sm.setMatrixAt(i, _m); }
    g.add(sm);
    const M = 12, caps = new InstancedMesh(new SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), inWindow(new MeshBasicMaterial({ color: 0xffffff, toneMapped: false })), M); caps.frustumCulled = false;
    const cols = [0x8aff2a, 0xff5ad8, 0x5af0ff];
    const C = [], tint = new Color();
    for (let i = 0; i < M; i++) {
      const s = 0.05 + Math.random() * 0.12;
      C.push({ s, x: (Math.random() - 0.5) * (PW + 1.2), y: -PH / 2 + Math.random() * 0.25, z: -0.8 - Math.random() * 2.2, ph: Math.random() * 6 });
      caps.setColorAt(i, tint.set(cols[i % 3]));
    }
    g.add(caps);
    return {
      group: g,
      update(dt, t) {
        u.uT.value = t;
        C.forEach((c, i) => { const k = 1 + 0.08 * Math.sin(t * 1.5 + c.ph); caps.setMatrixAt(i, _m.makeScale(c.s * k, c.s * 0.6 * k, c.s * k).setPosition(c.x, c.y, c.z)); });
        caps.instanceMatrix.needsUpdate = true;
      },
      dispose() { disposeAll(g); },
    };
  },
};

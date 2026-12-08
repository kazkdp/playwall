// World: Volcano Lava ('cavern'). Dark basalt crust plates float 18 cm above
// white-hot molten veins; orange embers and heat wisps rise; the wall window
// opens onto obsidian cave ribs and a distant smoking volcano with lava
// streams. Gems: Ice Crystals into the Volcano Core. Hazard: Magma Bubbles.
import { Mesh, Group, ConeGeometry, TorusGeometry, PlaneGeometry, SphereGeometry, ShaderMaterial, AdditiveBlending, DoubleSide } from '@iwsdk/core';
import { NOISE, PARALLAX, pitMaterial, skyPlane, flat, glowMat, disposeAll } from './common.js';

const PIT = /* glsl */`
uniform float uT, uHeat;
varying vec3 vW;
${NOISE}
${PARALLAX}
void main() {
  vec2 deep = vW.xz * 1.3;
  vec2 w = vec2(fbm(deep + vec2(0.0, uT * 0.05)), fbm(deep + vec2(5.2, 1.3) - uT * 0.04));
  float m = fbm(deep * 1.5 + 2.0 * w);
  float heat = smoothstep(0.3, 0.72, m) * (0.85 + 0.15 * sin(uT * 1.6 + m * 8.0));
  vec3 c = bloom(mix(vec3(0.55, 0.05, 0.0), vec3(1.0, 0.42, 0.04), heat), heat);
  // crust plates floating above the melt
  vec2 top = layerAt(vW, 0.18) * 1.7 + vec2(uT * 0.015, 0.0);
  float cl = cells(top);
  float plate = 1.0 - smoothstep(0.42, 0.56, cl);
  float edge = smoothstep(0.3, 0.5, cl);
  vec3 crust = vec3(0.05, 0.036, 0.034) * (0.7 + 0.6 * vnoise(top * 6.0)) + vec3(1.0, 0.35, 0.05) * edge * 0.55;
  crust += vec3(0.3, 0.25, 0.22) * pow(vnoise(top * 3.0 + 1.0), 6.0) * 0.4;  // a hint of specular sheen
  c = mix(c, crust, plate * 0.96);
  gl_FragColor = vec4(c * uHeat, 1.0);
}`;
const SKY = /* glsl */`
uniform float uT; varying vec2 vUv;
${NOISE}
void main() {
  float y = vUv.y;
  vec3 c = mix(vec3(0.5, 0.12, 0.03), vec3(0.06, 0.03, 0.04), smoothstep(0.25, 0.75, y));
  float smoke = fbm(vUv * vec2(4.0, 3.0) + vec2(uT * 0.02, -uT * 0.01));
  c = mix(c, vec3(0.12, 0.08, 0.08), smoothstep(0.45, 0.8, smoke) * 0.7);
  c += vec3(1.0, 0.35, 0.05) * pow(1.0 - y, 6.0) * 0.6;
  gl_FragColor = vec4(c, 1.0);
}`;
const STREAM = /* glsl */`
uniform float uT; varying vec2 vUv;
${NOISE}
void main() {
  float x = abs(vUv.x - 0.5) * 2.0;
  float flow = vnoise(vec2(vUv.x * 6.0, vUv.y * 8.0 + uT * 1.5));
  float a = (1.0 - smoothstep(0.2, 1.0, x)) * (0.6 + 0.4 * flow);
  gl_FragColor = vec4(vec3(1.0, 0.45 + 0.3 * flow, 0.08) * a * 1.5, 1.0);
}`;

export default {
  id: 'lava', name: 'Volcano', gemName: 'Ice Crystal', coreName: 'Volcano Core',
  palette: {
    stoneTop: 0x6b6460, stoneSide: 0x161112, activeRimGlow: 0xffc070, crackWarnGlow: 0xff7a1a, pitUnderlight: 0xff5a10,
    crystalColor: 0x8ff4ff, archTint: 0x2a2022, accentColor: 0xff7a1a, coreGlow: 0xff6a1a, coreCold: 0x9fe8ff,
    wallRock: 0x0b0809, wallVein: 0xff6a12, lip: 0x1a1414, lipGlow: 0xff6a12,
  },
  pitWallStyle: 'cavern',
  createPitMaterial(uniforms) { return pitMaterial(PIT, uniforms); },
  gemShape: 'cluster',
  drawCore(g, w, h) {
    g.fillStyle = '#ff7a12'; g.fillRect(0, 0, w, h);
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,240,160,.6)'); gr.addColorStop(0.5, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,200,80,.5)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 46; i++) {
      const x = Math.random() * w, y = Math.random() * h, r = 18 + Math.random() * 34;
      g.fillStyle = `rgba(${30 + Math.random() * 20 | 0},16,12,.92)`;
      g.beginPath(); for (let k = 0; k < 7; k++) { const a = k / 7 * 6.28, rr = r * (0.7 + Math.random() * 0.4); g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.8); } g.fill();
    }
  },
  ambientConfig: {
    rise: { color: 0xff7a1a, color2: 0xffd24a, speed: [0.12, 0.34], size: [0.004, 0.011], top: 2.4 },
    wisp: { color: 0xff4a10, opacity: 0.07, size: [0.08, 0.16], speed: [0.06, 0.12] },
  },
  hazardConfig: { kind: 'pop', name: 'Magma Bubble', color: 0xff5a10, emissive: 0xff4a00, shape: 'bubble', points: 3 },
  audioProfile: {
    bed: { noise: 'lowpass', f: 110, q: 0.8, gain: 0.32, drone: 41, droneGain: 0.05 }, sparkle: 'crackle',
    burn: 'sizzle', scale: [261.63, 293.66, 329.63, 349.23, 392.0, 440.0, 493.88, 523.25],
  },
  buildWallWindow(container, { PW, PH, inWindow }) {
    const g = new Group(); container.add(g);
    const u = { uT: { value: 0 } };
    g.add(skyPlane({ PW, PH, z: -4.0, fragment: SKY, uniforms: u, inWindow }));
    // the distant volcano, its glowing crater and lava streams
    const peak = new Mesh(new ConeGeometry(1.5, 1.7, 9, 1, true), flat(0x1a1213, inWindow));
    peak.position.set(PW * 0.15, -PH / 2 + 0.1, -3.5); g.add(peak);
    const crater = new Mesh(new SphereGeometry(0.35, 12, 8), glowMat(0xff6a1a, 0.8, inWindow));
    crater.position.set(PW * 0.15, -PH / 2 + 0.95, -3.5); crater.scale.y = 0.45; g.add(crater);
    const smat = inWindow(new ShaderMaterial({ vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`, fragmentShader: STREAM, uniforms: u, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide }));
    for (const [dx, rot] of [[-0.35, 0.42], [0.25, -0.38], [0.02, 0.05]]) {
      const s = new Mesh(new PlaneGeometry(0.12, 1.4), smat); s.position.set(PW * 0.15 + dx, -PH / 2 + 0.3, -3.3); s.rotation.z = rot; g.add(s);
    }
    // obsidian cave ribs framing the opening
    const ribMat = flat(0x0d090a, inWindow);
    for (const [z, k] of [[-0.55, 1.05], [-1.2, 1.25]]) {
      const rib = new Mesh(new TorusGeometry(Math.max(PW, PH) * 0.55 * k, 0.09 * k, 6, 18, Math.PI), ribMat);
      rib.position.set(0, -PH * 0.55, z); rib.scale.y = PH / PW * 1.6 + 0.3; g.add(rib);
    }
    return {
      group: g,
      update(dt, t) { u.uT.value = t; crater.material.opacity = 0.6 + 0.3 * Math.sin(t * 2.3); },
      dispose() { disposeAll(g); },
    };
  },
};

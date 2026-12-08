// World: Frozen Crevasse ('cavern'). Glacial cyan-white fissures at several
// depths fading into a dark sapphire abyss; snow flurries rise; frosted
// ice-floe stones; the wall window opens down a jagged glacial canyon onto a
// glowing aurora sky. Gems: Fire Orbs into the Frost Giant Core. Hazard: Frost Shards.
import { Mesh, Group, BufferGeometry, Float32BufferAttribute } from '@iwsdk/core';
import { NOISE, PARALLAX, pitMaterial, skyPlane, flat, disposeAll } from './common.js';

const PIT = /* glsl */`
uniform float uT, uHeat;
varying vec3 vW;
${NOISE}
${PARALLAX}
float cracks(vec2 p) { float a = cells(p), b = cells(p * 1.9 + 3.3); return 1.0 - smoothstep(0.0, 0.06, min(abs(a - 0.5), abs(b - 0.45))); }
void main() {
  vec3 c = vec3(0.0, 0.02, 0.08);
  // three depths of fissures, dimmer and bluer the deeper they are
  c += vec3(0.1, 0.25, 0.6) * cracks(layerAt(vW, -0.9) * 1.6) * 0.6;
  c += vec3(0.3, 0.7, 1.0) * cracks(layerAt(vW, -0.35) * 2.0) * 0.8;
  float top = cracks(layerAt(vW, 0.1) * 2.6);
  float sheen = fbm(layerAt(vW, 0.1) * 3.0 + uT * 0.03);
  c = mix(c, vec3(0.55, 0.8, 0.95), 0.18 * sheen) + vec3(0.85, 1.0, 1.0) * top * 0.9;
  c = bloom(c, top * 0.5);
  gl_FragColor = vec4(c * uHeat, 1.0);
}`;
const SKY = /* glsl */`
uniform float uT; varying vec2 vUv;
${NOISE}
void main() {
  vec3 c = mix(vec3(0.02, 0.04, 0.1), vec3(0.0, 0.0, 0.03), vUv.y);
  float band = fbm(vec2(vUv.x * 3.0 + uT * 0.05, vUv.y * 1.5));
  float curtain = smoothstep(0.35, 0.75, vUv.y) * (1.0 - smoothstep(0.75, 1.0, vUv.y));
  float ray = 0.5 + 0.5 * sin(vUv.x * 60.0 + band * 10.0 + uT * 0.5);
  c += mix(vec3(0.1, 1.0, 0.5), vec3(0.6, 0.3, 1.0), vUv.y) * curtain * band * (0.5 + 0.5 * ray) * 0.8;
  float st = step(0.995, hash(floor(vUv * vec2(200.0, 120.0))));
  gl_FragColor = vec4(c + st * 0.6, 1.0);
}`;

// a jagged ice cliff running back from the opening, its face towards the middle
function canyonWall(sideX, PH, z0, z1) {
  const nz = 8, ny = 5, pos = [], idx = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nz; i++) {
    const z = z0 + (z1 - z0) * i / nz, y = -PH + j / ny * PH * 2.8;
    const jag = 0.12 * Math.sin(i * 2.3 + j * 1.7 + sideX * 5) + 0.08 * Math.sin(i * 5.1 - j * 2.9) + (i / nz) * 0.25;
    pos.push(sideX - Math.sign(sideX) * jag, y, z);
  }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nz; i++) { const a = j * (nz + 1) + i, b = a + 1, c = a + nz + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

export default {
  id: 'ice', name: 'Frozen Crevasse', gemName: 'Fire Orb', coreName: 'Frost Giant Core',
  palette: {
    stoneTop: 0xd8f0ff, stoneSide: 0x0a1830, activeRimGlow: 0xffffff, crackWarnGlow: 0xff8a1c, pitUnderlight: 0x5ac8ff,
    crystalColor: 0xff7a2a, archTint: 0x22303e, accentColor: 0x8ae0ff, coreGlow: 0x8ae0ff, coreCold: 0xff9a4a,
    wallRock: 0x0a1a2e, wallVein: 0x8ae0ff, lip: 0xbcd8ea, lipGlow: 0x8ae0ff,
  },
  pitWallStyle: 'cavern',
  createPitMaterial(uniforms) { return pitMaterial(PIT, uniforms); },
  gemShape: 'orb',
  drawCore(g, w, h) {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#6ab8ff');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 3;
    for (let i = 0; i < 18; i++) { let x = Math.random() * w, y = Math.random() * h; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (Math.random() - 0.5) * 60; y += (Math.random() - 0.5) * 60; g.lineTo(x, y); } g.stroke(); }
  },
  ambientConfig: {
    rise: { color: 0xffffff, color2: 0xbfe8ff, speed: [0.08, 0.2], size: [0.004, 0.009], top: 2.4, swirl: 0.25 },
    wisp: { color: 0x8ae0ff, opacity: 0.05, size: [0.08, 0.15], speed: [0.04, 0.08] },
  },
  hazardConfig: { kind: 'pop', name: 'Frost Shard', color: 0xbff4ff, emissive: 0x4aa8ff, shape: 'shard', points: 3 },
  audioProfile: {
    bed: { noise: 'bandpass', f: 900, q: 0.8, gain: 0.07, drone: 98, droneGain: 0.015, swell: 0.25 }, sparkle: 'chime',
    burn: 'crack', scale: [329.63, 369.99, 415.3, 493.88, 554.37, 659.25, 739.99, 830.61],
  },
  buildWallWindow(container, { PW, PH, inWindow }) {
    const g = new Group(); container.add(g);
    const u = { uT: { value: 0 } };
    g.add(skyPlane({ PW, PH, z: -3.8, fragment: SKY, uniforms: u, inWindow }));
    const iceA = flat(0x9cc8e8, inWindow), iceB = flat(0x5a8ab8, inWindow);
    g.add(new Mesh(canyonWall(-PW / 2 - 0.02, PH, -0.3, -3.2), iceA));
    g.add(new Mesh(canyonWall(PW / 2 + 0.02, PH, -0.3, -3.2), iceB));
    return {
      group: g,
      update(dt, t) { u.uT.value = t; },
      dispose() { disposeAll(g); },
    };
  },
};

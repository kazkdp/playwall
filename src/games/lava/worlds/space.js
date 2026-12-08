// World: Outer Space ('void'). No pit walls: the room floats over open space.
// Three starfield layers at different depths and a swirling purple/cyan
// nebula give real parallax; little ringed planets drift below the floor;
// moon-rock pads; the wall window is an observation bay onto a turning gas
// giant and drifting asteroids. Gems: Comet Shards into the Black Hole Core.
// Hazard: slow neon Space Laser Rings to duck under.
import { Mesh, Group, InstancedMesh, SphereGeometry, TorusGeometry, IcosahedronGeometry, MeshBasicMaterial, MeshStandardMaterial, Matrix4, Vector3, Quaternion, Euler, Color } from '@iwsdk/core';
import { NOISE, PARALLAX, pitMaterial, skyPlane, flat, disposeAll } from './common.js';

const PIT = /* glsl */`
uniform float uT, uHeat;
varying vec3 vW;
${NOISE}
${PARALLAX}
float stars(vec2 p, float dens) {
  vec2 i = floor(p), f = fract(p); float h = hash(i);
  vec2 o = vec2(hash(i + 3.1), hash(i + 9.7)) * 0.8 + 0.1;
  float d = length(f - o);
  return step(1.0 - dens, h) * smoothstep(0.08, 0.0, d) * (0.6 + 0.4 * sin(uT * 2.0 + h * 40.0));
}
void main() {
  vec2 a = layerAt(vW, -0.6), b = layerAt(vW, -1.8), d = layerAt(vW, -5.0);
  vec2 n = d * 0.35 + vec2(uT * 0.01, 0.0);
  float neb = fbm(n + fbm(n * 1.7 + uT * 0.02));
  vec3 c = mix(vec3(0.01, 0.0, 0.03), vec3(0.35, 0.08, 0.5), smoothstep(0.35, 0.8, neb));
  c += vec3(0.05, 0.45, 0.6) * smoothstep(0.55, 0.9, fbm(n * 2.3 + 4.0)) * 0.7;
  c += vec3(1.0) * stars(a * 9.0, 0.08) + vec3(0.8, 0.9, 1.0) * stars(b * 14.0, 0.12) * 0.8 + vec3(0.7, 0.7, 1.0) * stars(d * 6.0, 0.2) * 0.6;
  gl_FragColor = vec4(c * uHeat, 1.0);
}`;
const SKY = /* glsl */`
uniform float uT; varying vec2 vUv;
${NOISE}
void main() {
  vec2 p = vUv * vec2(30.0, 20.0);
  vec2 i = floor(p), f = fract(p); float h = hash(i);
  float st = step(0.9, h) * smoothstep(0.1, 0.0, length(f - 0.5)) * (0.6 + 0.4 * sin(uT * 2.0 + h * 30.0));
  float neb = fbm(vUv * 3.0 + uT * 0.01);
  vec3 c = vec3(0.01, 0.0, 0.03) + vec3(0.25, 0.06, 0.4) * smoothstep(0.4, 0.8, neb) + vec3(st);
  gl_FragColor = vec4(c, 1.0);
}`;

export default {
  id: 'space', name: 'Outer Space', gemName: 'Comet Shard', coreName: 'Black Hole Core',
  palette: {
    stoneTop: 0x9a9aa6, stoneSide: 0x14141c, activeRimGlow: 0xc8b8ff, crackWarnGlow: 0xff6ad8, pitUnderlight: 0x8a5cff,
    crystalColor: 0xb8f0ff, archTint: 0x1a1a26, accentColor: 0x9a6aff, coreGlow: 0xa46aff, coreCold: 0xffffff,
    wallRock: 0x000000, wallVein: 0x8a5cff, lip: 0x101018, lipGlow: 0x8a5cff,
  },
  pitWallStyle: 'void',
  pillarDepth: 0.35,             // moon-rock pads float: short undersides
  createPitMaterial(uniforms) { return pitMaterial(PIT, uniforms); },
  gemShape: 'shard',
  drawCore(g, w, h) {
    g.fillStyle = '#05010a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 14; i++) {
      g.strokeStyle = `rgba(${150 + i * 6},${60 + i * 8},255,${0.15 + i * 0.03})`; g.lineWidth = 6;
      g.beginPath(); for (let x = 0; x <= w; x += 12) g.lineTo(x, h * 0.5 + Math.sin(x / 50 + i * 0.7) * (i * 6)); g.stroke();
    }
  },
  coreEmissive: 0.6,
  ambientConfig: {
    rise: { color: 0xc8d8ff, color2: 0xb88aff, speed: [0.05, 0.12], size: [0.003, 0.007], top: 2.4 },
    wisp: { color: 0x8a5cff, opacity: 0.05, size: [0.06, 0.12], speed: [0.03, 0.06] },
    createLife(parent, inPit, box) {
      // three little ringed planets drifting below the floor: two instanced meshes
      const g = new Group(); parent.add(g);
      const cx = (box.x0 + box.x1) / 2, cz = (box.z0 + box.z1) / 2;
      const P = [[0xff9a5a, 0.09, -0.7, 0.4], [0x5ad8ff, 0.06, -1.1, -0.5], [0xd6a0ff, 0.12, -1.6, 0.1]];
      const balls = new InstancedMesh(new SphereGeometry(1, 16, 10), inPit(new MeshStandardMaterial({ color: 0xffffff, emissive: 0x3a3040, roughness: 0.8 })), 3);
      const rings = new InstancedMesh(new TorusGeometry(1.7, 0.12, 2, 24), inPit(new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5 })), 3);
      const c = new Color();
      P.forEach(([col], i) => { balls.setColorAt(i, c.set(col)); rings.setColorAt(i, c.set(col).lerp(new Color(1, 1, 1), 0.6)); });
      for (const m of [balls, rings]) { m.frustumCulled = false; g.add(m); }
      const _m = new Matrix4(), _p = new Vector3(), _q = new Quaternion(), _s = new Vector3(), _e = new Euler();
      return {
        object: g,
        update(dt, t) {
          for (let i = 0; i < 3; i++) {
            const [, r, y, dx] = P[i];
            _p.set(cx + dx + Math.sin(t * 0.05 + i) * 0.2, y, cz + (i - 1) * 0.4);
            _q.setFromEuler(_e.set(0, t * (0.2 + i * 0.1), 0)); _s.setScalar(r);
            balls.setMatrixAt(i, _m.compose(_p, _q, _s));
            _q.setFromEuler(_e.set(1.2, t * (0.2 + i * 0.1), 0.3)); rings.setMatrixAt(i, _m.compose(_p, _q, _s));
          }
          balls.instanceMatrix.needsUpdate = rings.instanceMatrix.needsUpdate = true;
        },
        dispose() { disposeAll(g); },
      };
    },
  },
  hazardConfig: { kind: 'ring', name: 'Space Laser Ring', color: 0xff3ad8, emissive: 0xff3ad8, shape: 'ring', points: 5 },
  audioProfile: {
    bed: { noise: 'highpass', f: 3000, q: 0.5, gain: 0.02, drone: 110, droneGain: 0.03, drone2: 164.8 }, sparkle: 'twinkle',
    burn: 'warp', scale: [220.0, 246.94, 277.18, 329.63, 369.99, 440.0, 493.88, 554.37],
  },
  buildWallWindow(container, { PW, PH, inWindow }) {
    const g = new Group(); container.add(g);
    const u = { uT: { value: 0 } };
    g.add(skyPlane({ PW, PH, z: -4.0, fragment: SKY, uniforms: u, inWindow }));
    const giant = new Group(); giant.position.set(PW * 0.2, PH * 0.05, -3.5); g.add(giant);
    giant.add(new Mesh(new SphereGeometry(1.0, 28, 18), inWindow(new MeshStandardMaterial({ color: 0xd8a06a, emissive: 0x5a2a10, emissiveIntensity: 0.5, roughness: 0.9 }))));
    const ring = new Mesh(new TorusGeometry(1.6, 0.2, 2, 48), inWindow(new MeshBasicMaterial({ color: 0xffe0b0, transparent: true, opacity: 0.55 })));
    ring.scale.z = 0.05; ring.rotation.x = 1.25; giant.add(ring);
    const N = 10, rocks = new InstancedMesh(new IcosahedronGeometry(1, 0), flat(0x2a2630, inWindow), N); rocks.frustumCulled = false; g.add(rocks);
    const R = Array.from({ length: N }, () => ({ x: (Math.random() - 0.5) * (PW + 2), y: (Math.random() - 0.5) * (PH + 1), z: -1.3 - Math.random() * 1.3, s: 0.04 + Math.random() * 0.09, v: 0.02 + Math.random() * 0.04, r: Math.random() * 6 }));
    const _m = new Matrix4(), _p = new Vector3(), _q = new Quaternion(), _s = new Vector3(), _e = new Euler();
    return {
      group: g,
      update(dt, t) {
        u.uT.value = t; giant.rotation.y = t * 0.05;
        R.forEach((r, i) => {
          r.x += r.v * dt; if (r.x > PW / 2 + 1.3) r.x = -PW / 2 - 1.3;
          _p.set(r.x, r.y, r.z); _q.setFromEuler(_e.set(t * 0.3 + r.r, t * 0.2, r.r)); _s.setScalar(r.s); rocks.setMatrixAt(i, _m.compose(_p, _q, _s));
        });
        rocks.instanceMatrix.needsUpdate = true;
      },
      dispose() { disposeAll(g); },
    };
  },
};

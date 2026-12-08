// World: Volcano Lava ('cavern'). In the pit: ragged basalt crust rafts float
// 18 cm above white-hot molten veins, drifting towards the player (the same
// way the river behind the glass flows). Through the wall: a lava valley at
// the real floor's height running ~11 m back to a distant smoking volcano; a
// river of lava pours from the volcano down the valley, under the glass and
// on into the pit in the room, so the wall and the floor read as one flow
// (Kas, 2026-12-08: "the wall and the floor becomes one"). Real geometry at
// real depth, drawn only through the glass (no overlays on the wall).
import { Mesh, Group, InstancedMesh, PlaneGeometry, CylinderGeometry, SphereGeometry, OctahedronGeometry, ShaderMaterial, MeshBasicMaterial, Matrix4, Vector3, Quaternion, Color } from '@iwsdk/core';
import { NOISE, PARALLAX, pitMaterial, skyPlane, addBlend, disposeAll } from './common.js';

// the river's line and width behind the glass (z < 0), the same in JS and GLSL
const RIVER_GLSL = /* glsl */`
uniform float uX0;
float riverX(float z) { float D = -z; return uX0 + 0.3 * sin(D * 0.5 + 1.0) * smoothstep(0.0, 2.5, D) - 0.3 * sin(1.0) * smoothstep(0.0, 2.5, D); }
float riverW(float z) { return 0.42 + 0.06 * (-z); }`;
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const riverX = (x0, z) => { const D = -z, k = sm(0, 2.5, D); return x0 + 0.3 * Math.sin(D * 0.5 + 1.0) * k - 0.3 * Math.sin(1.0) * k; };
const riverW = z => 0.42 + 0.06 * (-z);
const hash = (x, y) => { const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return h - Math.floor(h); };
function vnoise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}
// the valley floor's height above the real floor at (x, z)
function ground(x0, x, z) {
  const D = -z, w = riverW(z), d = Math.abs(x - riverX(x0, z));
  let h = d < w ? -0.1 * (1 - (d / w) * (d / w)) : 0;
  const near = sm(0, 0.8, D);
  h += sm(w, w + 0.5, d) * 0.06 * near;
  h += sm(w + 0.5, w + 3.2, d) * (0.6 + 1.6 * vnoise(x * 0.35, z * 0.35)) * sm(0.6, 4.0, D);
  h += sm(6.5, 11, D) * (1.0 + 0.8 * vnoise(x * 0.5, 3.0)) * sm(1.5, 4.0, Math.abs(x - x0 - 0.6));
  return h;
}

const PIT = /* glsl */`
uniform float uT, uHeat;
varying vec3 vW;
${NOISE}
${PARALLAX}
void main() {
  // the melt and the crust both drift towards the player (+z), like the river
  vec2 deep = vW.xz * 1.3 - vec2(0.0, uT * 0.12);
  vec2 w = vec2(fbm(deep + vec2(0.0, uT * 0.05)), fbm(deep + vec2(5.2, 1.3) - uT * 0.04));
  float m = fbm(deep * 1.5 + 2.0 * w);
  float heat = smoothstep(0.3, 0.72, m) * (0.85 + 0.15 * sin(uT * 1.6 + m * 8.0));
  vec3 c = bloom(mix(vec3(0.55, 0.05, 0.0), vec3(1.0, 0.42, 0.04), heat), heat);
  // the crust: big ragged basalt rafts (warped noise, never round cells,
  // which read as rows of black bubbles), a glowing seam round each one
  vec2 top = layerAt(vW, 0.18) * 1.1 - vec2(0.0, uT * 0.06);
  vec2 q = vec2(fbm(top * 0.8), fbm(top * 0.8 + vec2(3.1, 7.4)));
  float n = fbm(top * 1.4 + 1.2 * q);
  float plate = smoothstep(0.43, 0.47, n);
  float edge = smoothstep(0.37, 0.45, n) * (1.0 - smoothstep(0.45, 0.5, n));
  vec3 crust = vec3(0.07, 0.05, 0.045) * (0.7 + 0.6 * vnoise(top * 7.0));
  crust += vec3(0.3, 0.25, 0.22) * pow(vnoise(top * 3.0 + 1.0), 6.0) * 0.4;
  c += vec3(1.0, 0.45, 0.08) * edge * 0.6;
  c = mix(c, crust, plate * 0.96);
  gl_FragColor = vec4(c * uHeat, 1.0);
}`;
const SKY = /* glsl */`
uniform float uT, uSkyH, uFloor; varying vec2 vUv;
${NOISE}
void main() {
  float h = (vUv.y - 0.5) * uSkyH - uFloor;            // metres above the real floor
  vec3 c = mix(vec3(0.55, 0.13, 0.03), vec3(0.05, 0.025, 0.035), smoothstep(0.5, 6.0, h));
  float smoke = fbm(vec2(vUv.x * 9.0 + uT * 0.015, h * 0.35 - uT * 0.03));
  c = mix(c, vec3(0.13, 0.08, 0.08), smoothstep(0.45, 0.8, smoke) * 0.6 * smoothstep(1.0, 4.0, h));
  c += vec3(1.0, 0.35, 0.05) * exp(-max(h, 0.0) * 0.7) * 0.5;
  gl_FragColor = vec4(c, 1.0);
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
  },
  hazardConfig: { kind: 'pop', name: 'Magma Bubble', color: 0xff5a10, emissive: 0xff4a00, shape: 'bubble', points: 3 },
  audioProfile: {
    bed: { noise: 'lowpass', f: 110, q: 0.8, gain: 0.32, drone: 41, droneGain: 0.05 }, sparkle: 'crackle',
    burn: 'sizzle', scale: [261.63, 293.66, 329.63, 349.23, 392.0, 440.0, 493.88, 523.25],
  },
  // the valley behind the glass. floorY: the real floor in wall coordinates;
  // riverX0: where the pit's middle is, so the river runs straight into it.
  buildWallWindow(container, { PW, PH, inWindow, floorY = -1.4, riverX0 = 0 }) {
    const g = new Group(); container.add(g);
    const u = { uT: { value: 0 }, uX0: { value: riverX0 }, uSkyH: { value: PH + 12 * 3.2 }, uFloor: { value: floorY } };
    g.add(skyPlane({ PW, PH, z: -12, fragment: SKY, uniforms: u, inWindow }));

    // ---- the valley floor: one displaced plane at the real floor's height ----
    const GW = 16, GD = 11.5, NX = 96, NZ = 64;
    const geo = new PlaneGeometry(GW, GD, NX, NZ); geo.rotateX(-Math.PI / 2); geo.translate(riverX0, 0, -GD / 2 - 0.01);
    const P = geo.attributes.position;
    for (let i = 0; i < P.count; i++) P.setY(i, ground(riverX0, P.getX(i), P.getZ(i)));
    geo.computeVertexNormals();
    const groundMat = inWindow(new ShaderMaterial({
      uniforms: u,
      vertexShader: `varying vec3 vP; varying vec3 vN;
        void main() { vP = position; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform float uT; varying vec3 vP; varying vec3 vN;
        ${NOISE}
        ${RIVER_GLSL}
        void main() {
          float D = -vP.z, xr = riverX(vP.z), w = riverW(vP.z), d = abs(vP.x - xr);
          // lava: flowing towards the glass, crust plates riding on it
          vec2 q = vec2((vP.x - xr) * 2.2, vP.z * 1.1 - uT * 0.35);
          float n = fbm(q + fbm(q * 1.3 + uT * 0.05));
          float heat = smoothstep(0.3, 0.75, n);
          vec3 lava = mix(vec3(0.7, 0.08, 0.0), vec3(1.0, 0.55, 0.08), heat) * 1.5 + vec3(1.0, 0.95, 0.7) * pow(heat, 4.0);
          // ragged crust along the banks (warped noise, not round cells)
          float cn = fbm(q * 0.9 + 1.3 * vec2(fbm(q * 0.6), fbm(q * 0.6 + 4.7)));
          float plate = smoothstep(0.44, 0.5, cn);
          lava = mix(lava, vec3(0.08, 0.04, 0.03), plate * 0.8 * smoothstep(0.35, 0.95, d / w));
          // the banks: dark basalt, lit a little from above, glowing near the lava
          float lit = 0.35 + 0.65 * max(dot(normalize(vN), normalize(vec3(0.3, 0.8, 0.5))), 0.0);
          float r = fbm(vP.xz * 2.5);
          vec3 rock = vec3(0.07, 0.05, 0.05) * (0.6 + 0.8 * r) * lit;
          float near = exp(-max(d - w, 0.0) * 2.2);
          float vein = (1.0 - smoothstep(0.0, 0.035, abs(fbm(vP.xz * 3.0 + 7.0) - 0.5))) * exp(-max(d - w, 0.0) * 0.9);
          rock += vec3(1.0, 0.3, 0.04) * (near * 0.55 + vein * 0.9);
          float inLava = 1.0 - smoothstep(w - 0.05, w + 0.03, d);
          vec3 col = mix(rock, lava, inLava);
          // haze into the distance
          col = mix(col, vec3(0.3, 0.07, 0.03), smoothstep(3.0, 11.0, D) * 0.65);
          gl_FragColor = vec4(col, 1.0);
        }`,
    }));
    const valley = new Mesh(geo, groundMat); valley.position.y = floorY; g.add(valley);

    // ---- the volcano, far back, with lava streams running down its face ----
    const VX = riverX0 + 0.6, VZ = -8.8, VH = 3.6;
    const vgeo = new CylinderGeometry(0.6, 3.4, VH, 56, 18, true); vgeo.translate(0, VH / 2, 0);
    const VP = vgeo.attributes.position;
    for (let i = 0; i < VP.count; i++) {
      const x = VP.getX(i), y = VP.getY(i), z = VP.getZ(i), a = Math.atan2(x, z);
      const k = 1 + 0.12 * (vnoise(a * 3 + 5, y * 1.5) - 0.5) + 0.05 * Math.sin(a * 9 + y * 2);
      VP.setX(i, x * k); VP.setZ(i, z * k);
    }
    vgeo.computeVertexNormals();
    const volMat = inWindow(new ShaderMaterial({
      uniforms: u,
      vertexShader: `varying vec3 vP; varying vec3 vN;
        void main() { vP = position; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform float uT; varying vec3 vP; varying vec3 vN;
        ${NOISE}
        void main() {
          float a = atan(vP.x, vP.z), y = vP.y / ${VH.toFixed(2)};
          float lit = 0.3 + 0.7 * max(dot(normalize(vN), normalize(vec3(0.3, 0.8, 0.5))), 0.0);
          vec3 rock = vec3(0.09, 0.06, 0.06) * (0.6 + 0.8 * fbm(vec2(a * 4.0, vP.y * 2.0))) * lit;
          // three streams: the big one faces the glass and feeds the river
          float wig = 0.12 * sin(vP.y * 3.0 + a * 2.0);
          float s = smoothstep(0.22, 0.0, abs(a + wig)) + smoothstep(0.09, 0.0, abs(a - 1.1 + wig)) * 0.8 + smoothstep(0.08, 0.0, abs(a + 1.3 - wig)) * 0.7;
          float flow = fbm(vec2(a * 8.0, vP.y * 3.0 + uT * 0.9));
          vec3 lava = mix(vec3(0.9, 0.15, 0.0), vec3(1.0, 0.65, 0.12), flow) * 1.6;
          vec3 col = mix(rock, lava, clamp(s, 0.0, 1.0) * (0.55 + 0.45 * flow));
          col += vec3(1.0, 0.35, 0.05) * smoothstep(0.75, 1.0, y) * 0.8;   // the crater's glow on the rim
          col = mix(col, vec3(0.3, 0.07, 0.03), 0.45);                     // far away: hazy
          gl_FragColor = vec4(col, 1.0);
        }`,
    }));
    const volcano = new Mesh(vgeo, volMat); volcano.position.set(VX, floorY + ground(riverX0, VX, VZ) - 0.2, VZ); g.add(volcano);
    // the crater's glow and its smoke column
    const crater = new Mesh(new SphereGeometry(0.7, 16, 8), inWindow(addBlend(new MeshBasicMaterial({ color: 0xff6a1a, toneMapped: false }))));
    crater.scale.set(1, 0.35, 1); crater.position.set(VX, volcano.position.y + VH, VZ); g.add(crater);

    // ---- embers rising off the river ----
    const N = 50, egeo = new OctahedronGeometry(1, 0);
    const emat = inWindow(addBlend(new MeshBasicMaterial({ color: 0xffffff, toneMapped: false })));
    const embers = new InstancedMesh(egeo, emat, N); g.add(embers);
    const E = new Float32Array(N * 5), c = new Color();
    const spawn = (i, anyY) => {
      const z = -0.3 - Math.random() * 5.5;
      E[i * 5] = riverX(riverX0, z) + (Math.random() - 0.5) * riverW(z); E[i * 5 + 1] = anyY ? Math.random() * 2.5 : 0; E[i * 5 + 2] = z;
      E[i * 5 + 3] = 0.15 + Math.random() * 0.3; E[i * 5 + 4] = Math.random() * 6.28;
    };
    for (let i = 0; i < N; i++) { spawn(i, true); embers.setColorAt(i, c.setHSL(0.03 + Math.random() * 0.08, 1, 0.55)); }
    const _m = new Matrix4(), _p = new Vector3(), _q = new Quaternion(), _s = new Vector3();
    return {
      group: g,
      update(dt, t) {
        u.uT.value = t;
        crater.scale.set(1, 0.3 + 0.08 * Math.sin(t * 2.3), 1);
        for (let i = 0; i < N; i++) {
          const o = i * 5;
          E[o + 1] += E[o + 3] * dt;
          if (E[o + 1] > 2.5) spawn(i, false);
          const y = E[o + 1];
          _p.set(E[o] + Math.sin(t * 0.8 + E[o + 4]) * 0.06 * y, floorY + y, E[o + 2]);
          _s.setScalar(0.012 * Math.max(0, 1 - y / 2.5) * (0.7 + 0.3 * Math.sin(t * 9 + E[o + 4])) + 1e-4);
          embers.setMatrixAt(i, _m.compose(_p, _q, _s));
        }
        embers.instanceMatrix.needsUpdate = true;
      },
      dispose() { disposeAll(g); },
    };
  },
};

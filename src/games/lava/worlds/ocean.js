// World: Deep Ocean ('reef'). Sunlit turquoise caustics shimmer 15 cm above
// a deeper sandy seabed; manta silhouettes cruise under the floor; bubbles
// rise; the wall window shows slanting sunbeams, swaying kelp, a reef arch and
// a slow whale. Gems: Golden Pearls into the Sea Spirit Core. Hazard: Neon Jellyfish.
import { Mesh, Group, InstancedMesh, PlaneGeometry, TorusGeometry, Shape, ShapeGeometry, ShaderMaterial, MeshBasicMaterial, AdditiveBlending, DoubleSide, Matrix4, Vector3, Quaternion } from '@iwsdk/core';
import { NOISE, PARALLAX, pitMaterial, skyPlane, flat, glowMat, disposeAll } from './common.js';

const PIT = /* glsl */`
uniform float uT, uHeat;
varying vec3 vW;
${NOISE}
${PARALLAX}
void main() {
  // the seabed 25 cm below the plane: sand ripples
  vec2 bed = layerAt(vW, -0.25) * 2.0;
  float rip = 0.5 + 0.5 * sin(bed.x * 7.0 + fbm(bed * 1.5) * 5.0);
  vec3 c = mix(vec3(0.02, 0.12, 0.16), vec3(0.16, 0.3, 0.3), rip * 0.5 + 0.25 * fbm(bed * 3.0));
  // caustics on the bed, moving
  float k1 = cells(bed * 1.6 + vec2(uT * 0.12, uT * 0.07)), k2 = cells(bed * 2.1 - vec2(uT * 0.09, -uT * 0.05));
  float caust = pow(1.0 - min(k1, k2), 6.0);
  c += vec3(0.4, 1.0, 0.95) * caust * 0.6;
  // the shimmering surface layer floating above, sunlit
  vec2 top = layerAt(vW, 0.15) * 1.4;
  float s = pow(1.0 - cells(top + vec2(uT * 0.05, -uT * 0.04)), 8.0);
  c = mix(c, vec3(0.05, 0.35, 0.42), 0.35) + vec3(0.7, 1.0, 1.0) * s * 0.45;
  gl_FragColor = vec4(bloom(c, s * 0.5) * uHeat, 1.0);
}`;
const SKY = /* glsl */`
uniform float uT; varying vec2 vUv;
${NOISE}
void main() {
  vec3 c = mix(vec3(0.0, 0.08, 0.14), vec3(0.05, 0.45, 0.55), smoothstep(0.0, 1.0, vUv.y));
  float caust = pow(1.0 - cells(vUv * vec2(9.0, 5.0) + vec2(uT * 0.1, uT * 0.05)), 7.0);
  c += vec3(0.5, 1.0, 1.0) * caust * 0.25 * smoothstep(0.5, 1.0, vUv.y);
  gl_FragColor = vec4(c, 1.0);
}`;
const BEAM = `varying vec2 vUv; void main() { float a = (1.0 - abs(vUv.x - 0.5) * 2.0) * vUv.y; gl_FragColor = vec4(vec3(0.6, 1.0, 0.95) * a * 0.22, 1.0); }`;
const KELP_V = `uniform float uT; varying float vY;
void main() { vec3 p = position; vec4 base = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  p.x += sin(uT * 0.9 + base.x * 3.0 + p.y * 2.0) * 0.12 * (p.y + 0.5); vY = p.y + 0.5;
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.0); }`;
const KELP_F = `varying float vY; void main() { gl_FragColor = vec4(mix(vec3(0.0, 0.07, 0.05), vec3(0.05, 0.25, 0.15), vY), 1.0); }`;

function mantaShape(s) {
  const sh = new Shape();
  sh.moveTo(0, 0.5 * s); sh.quadraticCurveTo(0.25 * s, 0.2 * s, 0.9 * s, -0.05 * s); sh.quadraticCurveTo(0.3 * s, -0.1 * s, 0.08 * s, -0.4 * s);
  sh.lineTo(0, -1.1 * s); sh.lineTo(-0.08 * s, -0.4 * s); sh.quadraticCurveTo(-0.3 * s, -0.1 * s, -0.9 * s, -0.05 * s); sh.quadraticCurveTo(-0.25 * s, 0.2 * s, 0, 0.5 * s);
  return sh;
}

export default {
  id: 'ocean', name: 'Deep Ocean', gemName: 'Golden Pearl', coreName: 'Sea Spirit Core',
  palette: {
    stoneTop: 0x7fb08a, stoneSide: 0x0a2a2c, activeRimGlow: 0xbfffe8, crackWarnGlow: 0xffa84a, pitUnderlight: 0x3fe0d0,
    crystalColor: 0xffe08a, archTint: 0x1d3a40, accentColor: 0x3fe0d0, coreGlow: 0x3fd8ff, coreCold: 0xffffff,
    wallRock: 0x05181c, wallVein: 0x3fe0d0, lip: 0x183034, lipGlow: 0x3fe0d0,
  },
  pitWallStyle: 'reef',
  createPitMaterial(uniforms) { return pitMaterial(PIT, uniforms); },
  gemShape: 'pearl',
  drawCore(g, w, h) {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#bffcff'); gr.addColorStop(0.5, '#2fb8d8'); gr.addColorStop(1, '#0a4a6a');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 6;
    for (let i = 0; i < 10; i++) { g.beginPath(); for (let x = 0; x <= w; x += 16) g.lineTo(x, h * (0.1 + i * 0.09) + Math.sin(x / 40 + i) * 10); g.stroke(); }
  },
  ambientConfig: {
    rise: { color: 0xbffcff, color2: 0x7fe8ff, speed: [0.15, 0.35], size: [0.004, 0.012], top: 2.2 },
    wisp: { color: 0x3fe0d0, opacity: 0.05, size: [0.03, 0.06], speed: [0.1, 0.2] },
    createLife(parent, inPit, box) {
      // mantas and sharks: one instanced silhouette, ~10 tris each, gliding under the floor
      const geo = new ShapeGeometry(mantaShape(1), 2); geo.rotateX(-Math.PI / 2);
      const mat = inPit(new MeshBasicMaterial({ color: 0x021012, side: DoubleSide }));
      const N = 6, mesh = new InstancedMesh(geo, mat, N); mesh.frustumCulled = false; mesh.renderOrder = -42; parent.add(mesh);
      const fish = Array.from({ length: N }, (_, i) => ({ y: -0.4 - Math.random() * 0.8, r: 0.5 + Math.random() * 0.6, sp: 0.15 + Math.random() * 0.12, ph: Math.random() * 6.28, s: i < 2 ? 0.45 : 0.22 + Math.random() * 0.12 }));
      const _m = new Matrix4(), _p = new Vector3(), _q = new Quaternion(), _s = new Vector3(), up = new Vector3(0, 1, 0);
      const cx = (box.x0 + box.x1) / 2, cz = (box.z0 + box.z1) / 2;
      return {
        object: mesh,
        update(dt, t) {
          fish.forEach((f, i) => {
            const a = f.ph + t * f.sp / f.r;
            _p.set(cx + Math.cos(a) * f.r * 1.2, f.y + Math.sin(t * 0.7 + i) * 0.05, cz + Math.sin(a) * f.r);
            _q.setFromAxisAngle(up, -a); _s.set(f.s * (1 + 0.15 * Math.sin(t * 2 + i)), 1, f.s);
            mesh.setMatrixAt(i, _m.compose(_p, _q, _s));
          });
          mesh.instanceMatrix.needsUpdate = true;
        },
        dispose() { mesh.removeFromParent(); mesh.dispose(); geo.dispose(); mat.dispose(); },
      };
    },
  },
  hazardConfig: { kind: 'pop', name: 'Neon Jellyfish', color: 0xff6af0, emissive: 0xd02ad0, shape: 'jelly', points: 3 },
  audioProfile: {
    bed: { noise: 'bandpass', f: 380, q: 0.6, gain: 0.18, drone: 55, droneGain: 0.03, swell: 0.12 }, sparkle: 'bubble',
    burn: 'splash', scale: [293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25, 739.99],
  },
  buildWallWindow(container, { PW, PH, inWindow }) {
    const g = new Group(); container.add(g);
    const u = { uT: { value: 0 } };
    g.add(skyPlane({ PW, PH, z: -4.0, fragment: SKY, uniforms: u, inWindow }));
    // reef arch and a slow whale far back
    const arch = new Mesh(new TorusGeometry(0.9, 0.16, 6, 14, Math.PI), flat(0x0b2c30, inWindow));
    arch.position.set(-PW * 0.25, -PH / 2 - 0.3, -3.0); g.add(arch);
    const whaleGeo = new ShapeGeometry(mantaShape(0.6), 2); whaleGeo.scale(1.8, 0.5, 1);
    const whale = new Mesh(whaleGeo, flat(0x06222a, inWindow)); whale.rotation.z = Math.PI / 2; whale.position.z = -3.3; g.add(whale);
    // slanting sunbeams
    const bmat = inWindow(new ShaderMaterial({ vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`, fragmentShader: BEAM, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide }));
    const beams = [];
    for (const [x, z] of [[-0.4, -1.8], [0.3, -2.3], [0.8, -1.4]]) { const b = new Mesh(new PlaneGeometry(0.35, PH * 3), bmat); b.position.set(x * PW, PH * 0.3, z); b.rotation.z = -0.35; g.add(b); beams.push(b); }
    // swaying kelp (one instanced mesh)
    const kgeo = new PlaneGeometry(0.07, 1, 1, 8); kgeo.translate(0, 0, 0);
    const kmat = inWindow(new ShaderMaterial({ vertexShader: KELP_V, fragmentShader: KELP_F, uniforms: u, side: DoubleSide }));
    const kelp = new InstancedMesh(kgeo, kmat, 9); kelp.frustumCulled = false;
    const _m = new Matrix4();
    for (let i = 0; i < 9; i++) { const x = (i / 8 - 0.5) * PW * 1.3, h = 0.6 + Math.random() * 0.8; kelp.setMatrixAt(i, _m.makeScale(1, h, 1).setPosition(x, -PH / 2 + h / 2 - 0.05, -0.7 - Math.random() * 0.8)); }
    g.add(kelp);
    return {
      group: g,
      update(dt, t) {
        u.uT.value = t;
        whale.position.x = ((t * 0.05) % 2 - 1) * (PW + 2.5); whale.position.y = PH * 0.1 + Math.sin(t * 0.3) * 0.1;
        beams.forEach((b, i) => { b.material.opacity = 1; b.rotation.z = -0.35 + Math.sin(t * 0.2 + i) * 0.03; });
      },
      dispose() { disposeAll(g); },
    };
  },
};

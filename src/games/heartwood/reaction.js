import {
  AdditiveBlending, BufferGeometry, Float32BufferAttribute, Mesh, ShaderMaterial,
} from '@iwsdk/core';
import { RECIPES } from './recipes.js';
import { LIP_Y } from './liquid-physics.js';

const TAU = 2 * Math.PI;
const REACTION_TIME = 1.18;

// Trace each constellation once. Quads keep the stars the same physical size
// in both eyes without relying on a device's point-size limits.
function constellation(id) {
  const positions = [], uvs = [], indices = [];
  function star(x, y, size = 1) {
    const i = positions.length / 3;
    for (let j = 0; j < 4; j++) positions.push(x, y, size);
    uvs.push(-1,-1, 1,-1, 1,1, -1,1);
    indices.push(i, i+1, i+2, i, i+2, i+3);
  }
  function radial(a, r, side = 0, size = 1) {
    star(Math.sin(a)*r + Math.cos(a)*side, Math.cos(a)*r - Math.sin(a)*side, size);
  }
  if (id === 'cyan') {
    for (let arm = 0; arm < 6; arm++) {
      const a = arm * TAU / 6;
      for (let j = 1; j <= 6; j++) radial(a, j / 6, 0, j === 6 ? 1.5 : 1);
      for (const side of [-1, 1]) {
        radial(a, 0.62, side * 0.12);
        radial(a, 0.74, side * 0.24);
      }
    }
    star(0, 0, 1.8);
  } else if (id === 'amber') {
    for (let j = 0; j < 20; j++) radial(TAU * j / 20, 0.47);
    for (let j = 0; j < 10; j++) {
      radial(TAU * j / 10, 0.72);
      radial(TAU * j / 10, 0.95, 0, 1.45);
    }
    star(0, 0, 2.6);
  } else if (id === 'magenta') {
    for (let j = 0; j < 60; j++) {
      const a = j * TAU / 60;
      radial(a, 0.68 + 0.30 * Math.cos(5 * a));
    }
    star(0, 0, 2);
  } else if (id === 'emerald') {
    for (let j = 0; j < 8; j++) star(0, -0.90 + j * 0.16);
    for (const side of [-1, 1]) {
      for (let j = 1; j <= 10; j++) {
        const t = j / 10, bend = 0.21 * Math.sin(t * Math.PI);
        const y = 0.70 * t + side * 0.24;
        star(side * (0.8 * t + bend), y - bend);
        if (j < 10) star(side * (0.8 * t - bend), y + bend);
      }
    }
  } else if (id === 'coral') {
    for (let arc = -2; arc <= 2; arc++) {
      for (let j = 1; j <= 10; j++) {
        const t = j / 10;
        star(arc * 0.49 * t, -0.85 + (1.85 - 0.36 * Math.abs(arc)) * t * (2.6 - 1.7*t), j === 10 ? 1.6 : 1);
      }
    }
  } else if (id === 'violet') {
    for (let j = 1; j <= 30; j++) {
      const t = j / 30;
      radial(t * TAU * 0.82, t);
      radial(t * TAU * 0.82 + Math.PI, t);
    }
    star(0, 0, 1.8);
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

export function createReactions() {
  const shapes = new Map(Object.keys(RECIPES).map(id => [id, constellation(id)]));
  return {
    attach(parent, liquid) {
      const mat = new ShaderMaterial({
        transparent: true, depthWrite: false, blending: AdditiveBlending,
        uniforms: { uBrew: liquid.uBrew, uTint: liquid.uTopColor },
        vertexShader: /* glsl */ `
          uniform float uBrew;
          varying vec2 vStar;
          varying float vLight;
          void main() {
            float seed = fract(float(gl_VertexID / 4) * 0.618034);
            float t = uBrew - 0.17 - seed * 0.055;
            float open = smoothstep(0.0, 0.28, t);
            float drift = smoothstep(0.52, 1.0, t);
            float twinkle = 0.82 + 0.18 * sin(19.0 * t + seed * 31.0);
            vLight = smoothstep(0.0, 0.12, t) * (1.0 - drift) * twinkle;
            vStar = uv;
            vec4 eye = modelViewMatrix * vec4(0.0, ${LIP_Y + 0.023}, 0.0, 1.0);
            float scale = length(modelViewMatrix[0].xyz);
            vec2 offset = position.xy * (0.061 * open + drift * seed * 0.047);
            offset.y += 0.080 * open + 0.043 * drift;
            eye.xy += scale * (offset + uv * 0.012 * position.z * twinkle);
            gl_Position = projectionMatrix * eye;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform vec3 uTint;
          varying vec2 vStar;
          varying float vLight;
          void main() {
            vec2 p = abs(vStar);
            float r = length(p);
            float halo = max(0.0, 1.0 - r);
            float rays = 1.0 - smoothstep(0.0, 0.85, max(p.x,p.y) + 5.0 * min(p.x,p.y));
            float core = 1.0 - smoothstep(0.03, 0.24, r);
            gl_FragColor = vec4(uTint * (0.65 * halo * halo + rays) + vec3(core), vLight);
          }
        `,
      });
      const mesh = new Mesh(shapes.get('cyan'), mat);
      mesh.frustumCulled = false;
      mesh.renderOrder = 7;
      mesh.visible = false;
      parent.add(mesh);
      return {
        start(id) {
          mesh.geometry = shapes.get(id);
          liquid.uBrew.value = 0;
        },
        update(dt) {
          const clock = liquid.uBrew;
          if (clock.value < 0) return 0;
          clock.value += dt;
          if (clock.value >= REACTION_TIME) {
            this.reset();
            return 0;
          }
          mesh.visible = clock.value > 0.17;
          return Math.sin(Math.PI * Math.min(1, clock.value / 0.7));
        },
        reset() {
          mesh.visible = false;
          liquid.uBrew.value = -1;
        },
        dispose() { mat.dispose(); },
      };
    },
    dispose() { for (const geo of shapes.values()) geo.dispose(); },
  };
}

import {
  BufferGeometry,
  Float32BufferAttribute,
  DynamicDrawUsage,
  Mesh,
  ShaderMaterial,
  AdditiveBlending,
} from '@iwsdk/core';
import { rng } from './paint.js';
import { clamp } from './dive.js';

// All rings, shafts of moving bubbles, suspended plankton and pearl light
// share a single batch. World-size quads stay stereo-correct in both eyes.
export function sparkle(root, layout) {
  const max = 512,
    geo = new BufferGeometry(),
    indices = [];
  const pos = new Float32BufferAttribute(new Float32Array(max * 12), 3).setUsage(DynamicDrawUsage);
  const paint = new Float32BufferAttribute(new Float32Array(max * 16), 4).setUsage(DynamicDrawUsage);
  const uv = [];
  for (let i = 0; i < max; i++) {
    const k = i * 4;
    indices.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
    uv.push(-1, -1, 1, -1, -1, 1, 1, 1);
  }
  geo.setIndex(indices);
  geo.setAttribute('position', pos);
  geo.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geo.setAttribute('paint', paint);
  const mesh = new Mesh(
    geo,
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      vertexShader: `
      varying vec2 v;
      attribute vec4 paint;
      varying vec4 col;
      void main(){
        col=paint; v=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      varying vec2 v;
      varying vec4 col;
      void main(){
        float d=length(v), k=col.w;
        float edge=max(0.,1.-d);
        float a=edge;
        if(k<.5){
          float glint=length(v-vec2(-.37,.5));
          a=.12*edge+max(0.,1.-abs(.81-d)*7.)*.51+max(0.,1.-glint*3.7);
        } else if(k<1.5) a=edge*edge;
        else if(k<2.5) a=edge*max(0.,1.-abs(v.x*v.y)*17.);
        else {
          float line=abs(v.y*(k>3.5?-1.:1.)-.31+.86*abs(v.x));
          a=edge*max(0.,1.-5.*line);
        }
        gl_FragColor=vec4(col.rgb*col.rgb,a);
        #include <colorspace_fragment>
      }`,
    }),
  );
  mesh.frustumCulled = false;
  root.add(mesh);
  let count = 0;
  function add(x, y, z, r, c, alpha, kind) {
    if (count >= max || alpha <= 0) return;
    const a = ((c >> 16) * alpha) / 255,
      b = (((c >> 8) & 255) * alpha) / 255,
      g = ((c & 255) * alpha) / 255;
    for (let k = 0; k < 4; k++) {
      const i = count * 4 + k;
      pos.setXYZ(i, x + (k & 1 ? r : -r), y + (k & 2 ? r : -r), z);
      paint.setXYZW(i, a, b, g, kind);
    }
    count++;
  }
  const random = rng(781);
  const motes = Array.from({ length: 184 }, () => [random(), random(), random(), random()]);
  const sprays = [];
  function burst(type, x, y) {
    sprays.push({ x, y, age: 0, kind: type === 'pearl' ? 2 : 0 });
  }
  function update(s, dt) {
    const t = s.time,
      w = layout.span + 2.4,
      ox = layout.fishX;
    for (const [a, b, c, d] of motes) {
      const x = a * w - s.distance * (0.22 + 0.48 * d);
      add(
        x - w * Math.round(x / w),
        ((b * 2 + t * 0.026 * (1 + c)) % 2) - 1,
        -0.17 - 1.65 * d,
        0.003 + c ** 5 * 0.013,
        0xcbffff,
        0.42 + 0.34 * Math.sin(a * 36 + t * 1.8),
        c > 0.91 ? 0 : 1,
      );
    }
    for (let i = 0; i < 9; i++) {
      const f = (i / 9 + t * 0.81) % 1;
      add(
        ox - 0.075 - f * 0.28,
        s.y + 0.081 * f * f - 0.05 * s.v * f + Math.sin(i + t * 5) * 0.012,
        -0.17,
        0.005 + 0.008 * f,
        0xbcffff,
        (1 - f) * 0.86,
        0,
      );
    }
    for (const e of s.course) {
      const dx = e.x - s.distance,
        x = ox + dx;
      if (Math.abs(x) > layout.span * 0.68 + 0.35) continue;
      if (e.flow) {
        const tone = e.flow > 0 ? 0x87fffb : 0xe2aeff;
        for (let i = 0; i < 43; i++) {
          const f = (t * 0.61 + i * 0.283) % 1;
          add(
            x + Math.sin(i * 8 + t * 0.84) * 0.235,
            (f - 0.5) * e.flow,
            -0.17 - (i % 5) * 0.03,
            0.009 + 0.009 * (i % 3),
            tone,
            Math.sin(f * Math.PI) * 0.68,
            0,
          );
        }
        for (let i = 0; i < 6; i++) {
          const f = (t * 0.6 + i / 6) % 1;
          add(x, (f - 0.5) * e.flow, -0.149, 0.077, tone, Math.sin(f * Math.PI), e.flow > 0 ? 3 : 4);
        }
      }
      if (e.kind === 'jelly') add(x, e.blocks[0].hi - 0.06, -0.165, 0.194, 0xff77c4, 0.65, 1);
      if (e.kind === 'fork' && dx > 0.55) add(x, e.pearls[1].y, -0.17, 0.118, 0xffdb6e, 0.54, 1);
    }
    for (let j = sprays.length - 1; j >= 0; j--) {
      const a = sprays[j],
        f = (a.age += dt * 1.63);
      if (f > 1) {
        sprays.splice(j, 1);
        continue;
      }
      for (let i = 0; i < 15; i++) {
        const r = 0.05 + (0.08 + 0.059 * Math.sin(i * 7)) * Math.sqrt(f);
        add(
          a.x + r * Math.cos(i * 4.5) - 0.13 * f,
          a.y + r * Math.sin(i * 4.5) + 0.075 * f,
          -0.044,
          0.023 - 0.012 * f,
          a.kind ? 0xffe264 : 0xe2ffff,
          1 - f,
          a.kind,
        );
      }
    }
    geo.setDrawRange(0, count * 6);
    pos.needsUpdate = paint.needsUpdate = true;
    count = 0;
  }
  return { add, burst, update };
}

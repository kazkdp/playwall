import { CanvasTexture, SRGBColorSpace } from 'three';
import { finish } from './art.js';

// Neutral brushwork takes the instance tint of each piece. Enamel and
// crystal carry their own pigment. The grain stays put across rebuilds.
function gouache(kind) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const g = canvas.getContext('2d');
  let seed = 117;
  function next() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  function stroke(x, y, w, h, r, color, weight) {
    g.strokeStyle = color; g.lineWidth = weight;
    g.beginPath(); g.roundRect(x, y, w, h, r); g.stroke();
  }
  const wash = g.createLinearGradient(0, 0, 0, 256);
  wash.addColorStop(0, '#fffbeb'); wash.addColorStop(.74, '#f6e7dc'); wash.addColorStop(1, '#be9c8a');
  g.fillStyle = wash; g.fillRect(0, 0, 256, 256);
  if (kind === 'timber') {
    for (let i = 0; i < 66; i++) {
      const y = next() * 256;
      g.beginPath(); g.moveTo(0, y);
      g.bezierCurveTo(70, y - 17 * next(), 135, y + 26 * next(), 256, y + 6);
      g.lineWidth = 1 + next() * 5;
      g.strokeStyle = i % 2 ? '#89442538' : '#ffefbc75'; g.stroke();
    }
    for (const [x, y] of [[62, 83], [195, 182]]) {
      for (let i = 1; i <= 5; i++) {
        g.beginPath(); g.ellipse(x, y, 6 * i, 2.6 * i, -.14, 0, Math.PI * 2);
        g.strokeStyle = '#71361e75'; g.lineWidth = 3 - i * .35; g.stroke();
      }
    }
    stroke(4, 4, 248, 248, 11, '#87432b9c', 13);
    stroke(13, 13, 230, 230, 9, '#fffcca98', 3);
  } else if (kind === 'stone') {
    for (let i = 0; i < 75; i++) {
      const x = next() * 256, y = next() * 256;
      g.fillStyle = i % 3 ? '#fffcda69' : '#ac745023';
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + 36, y - 4); g.lineTo(x + 13, y + 20); g.fill();
    }
    stroke(5, 5, 246, 246, 26, '#965734ba', 14);
    stroke(16, 16, 224, 224, 21, '#fff8d4', 6);
    stroke(21, 21, 214, 214, 22, '#9a643f54', 4);
  } else if (kind === 'roof') {
    for (let y = 252; y >= -42; y -= 42) {
      for (let x = -54 + (y % 84 ? 0 : 24); x < 256; x += 50) {
        g.beginPath(); g.roundRect(x, y, 50, 63, 19);
        g.fillStyle = next() < .5 ? '#ffe8d8' : '#efc7b0'; g.fill();
        g.strokeStyle = '#9c6659'; g.lineWidth = 4; g.stroke();
        g.beginPath(); g.arc(x + 25, y + 42, 14, .32, 2.08);
        g.strokeStyle = '#fffbe1'; g.stroke();
      }
    }
  } else if (kind === 'domino') {
    g.fillStyle = '#fff0c8'; g.fillRect(0, 0, 256, 256);
    stroke(11, 9, 234, 238, 18, '#b66533', 10);
    stroke(23, 18, 210, 220, 15, '#ffbd54', 4);
    g.fillStyle = '#af602e'; g.fillRect(26, 126, 204, 4);
    for (const [x, y] of [[75, 50], [181, 96], [75, 163], [128, 188], [181, 214]]) {
      g.beginPath(); g.ellipse(x, y, 22, 13, 0, 0, Math.PI * 2);
      g.fillStyle = '#233749'; g.fill();
      g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke();
    }
  } else if (kind === 'crystal') {
    const ice = g.createLinearGradient(0, 0, 185, 220);
    ice.addColorStop(0, '#eaffff'); ice.addColorStop(.42, '#32fff4');
    ice.addColorStop(.47, '#93ffff'); ice.addColorStop(.7, '#08c4d4'); ice.addColorStop(1, '#2769a9');
    g.fillStyle = ice; g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#ffffffa3';
    for (let i = 0; i < 5; i++) {
      g.beginPath(); g.moveTo(i * 60, 0); g.lineTo(50 + i * 60, 191); g.lineTo(40 + i * 60, 170); g.fill();
    }
  }
  for (let i = 0; i < 650; i++) {
    g.fillStyle = i % 2 ? '#ffffd937' : '#602e191a';
    g.fillRect(next() * 256, next() * 256, next() * 5, next() * 2.6);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function blockFinish(kind) {
  const m = finish(kind === 'gong' || kind === 'sunbell' ? .3 : .09);
  const crystal = kind === 'crystal';
  if (typeof document !== 'undefined' && ['timber', 'stone', 'domino', 'roof', 'crystal'].includes(kind)) {
    m.map = gouache(kind);
  }
  m.customProgramCacheKey = () => crystal ? 'timber-quartz' : 'timber-gouache';
  m.onBeforeCompile = shader => {
    shader.vertexShader = 'varying float vQuarryDepth;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vQuarryDepth = -instanceMatrix[3].z;
      #else
        vQuarryDepth = 0.;
      #endif`);
    shader.fragmentShader = 'varying float vQuarryDepth;\n' + shader.fragmentShader.replace(
      '#include <opaque_fragment>', `
      float edge = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 2.);
      outgoingLight += ${crystal ? 'vec3(.05,.95,1.) * (.16 + edge)' : 'vec3(1.,.65,.28) * edge * .13'};
      outgoingLight = mix(outgoingLight, vec3(1.,.791,.479), smoothstep(2.,4.3,vQuarryDepth)*.52);
      #include <opaque_fragment>`);
  };
  return m;
}

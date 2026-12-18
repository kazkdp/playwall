import { CanvasTexture, SRGBColorSpace } from 'three';
import { finish } from './art.js';

// Neutral brushwork takes the instance tint of each piece. Enamel and
// crystal carry their own pigment. The grain stays put across rebuilds.
export function gouache(kind) {
  if (typeof document === 'undefined') return null;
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
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, 256, 256);
    stroke(7, 7, 242, 242, 18, '#bdc5cf', 5);
    g.fillStyle = '#fff0c8'; g.fillRect(29, 27, 198, 202);
    stroke(27, 25, 202, 206, 10, '#a88861', 4);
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

// Select the green vertex paint only, leaving the wood and hoops rigid.
// The same deformation works in the vat's unit box and on the 12 cm ball.
const gooVertex = `
  vGoo = 0.;
  #ifdef USE_COLOR
    vGoo = smoothstep(.04, .21, color.g - color.r);
  #endif
  vGel = position * GEL_SCALE;
  float flow = sin(12. * vGel.x + uTime * 2.3) * cos(9. * vGel.z - uTime * 2.);
  transformed += normal * (vGoo * .019 / GEL_SCALE) * (flow + .53 * sin(13.*vGel.y + uTime*3.));
`;
const gooFragment = `
  if (vGoo > .01) {
    vec2 cell = vec2(vGel.x + .39 * vGel.z, vGel.y) * 12.;
    cell.y -= uTime * 1.45 + sin(cell.x * .8 + uTime) * .21;
    float seed = fract(dot(floor(cell), vec2(.7321,.2576)));
    float r = length(fract(cell) - .5);
    float bubble = (1.-smoothstep(.078,.2,r)) * step(.59,seed);
    float wet = pow(max(0.,dot(reflect(-normalize(vViewPosition),normal),normalize(vec3(-.4,.8,.5)))),22.);
    outgoingLight += vGoo * (vec3(.55,1.,.16) * (.75*bubble + .28*edge) +
      vec3(.9,1.,.82) * (wet + .55*edge*edge));
  }`;
const prism = `
  float phase = 5.6 * edge + uTime * 2.1 + normal.y * 4.;
  vec3 film = mix(vec3(.035,1.,.97), vec3(.71,.245,1.), .5 + .5 * sin(phase));
  float pulse = .5 + .5 * sin(uTime * 3.6 + 2. * vQuarryDepth);
  outgoingLight += film * (.08 + 1.3 * edge) + vec3(.015,.87,.95) *
    (.11 + .08 * pulse + uNight * (.22 + .31 * pulse));`;

export function blockFinish(kind, mood, recessed = true, grain = null) {
  const frame = kind === 'frame', coating = kind === 'coating';
  const goo = kind === 'slime' || coating, crystal = kind === 'crystal';
  const m = finish(frame || kind === 'gong' || kind === 'sunbell' || kind === 'vault' ? .3 : .09, recessed);
  if (frame || kind === 'timber') m.map = grain;
  else if (['stone', 'domino', 'roof', 'crystal'].includes(kind)) m.map = gouache(kind);
  if (goo) m.roughness = .23;
  if (kind === 'keg') m.emissive.setHex(0x120500);
  const key = frame || crystal || goo || kind === 'domino' || kind === 'keg' ? kind : 'gouache';
  m.customProgramCacheKey = () => 'timber-' + key;
  m.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, mood.uniforms);
    const shared = 'uniform float uTime; varying float vQuarryDepth;\n' +
      (goo ? 'varying float vGoo; varying vec3 vGel;\n' : '');
    shader.vertexShader = shared + shader.vertexShader.replace(
      '#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vQuarryDepth = -instanceMatrix[3].z;
      #else
        vQuarryDepth = 0.;
      #endif
      ${goo ? gooVertex.replaceAll('GEL_SCALE', coating ? '4.17' : '1.') : ''}`);
    if (kind === 'domino' || frame) {
      // Instance tint paints the enamel border. Preserve the cream centre
      // and pips. Only the oak pieces of the merged gantry take the grain.
      shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
        #if defined(USE_MAP) && defined(USE_COLOR)
          ${frame ? `float wood = step(.20, vColor.r) * (1.-step(.154,vColor.g));
            diffuseColor.rgb = vColor.rgb * mix(vec3(1.), diffuseColor.rgb, wood);` :
          `vec2 border = abs(vMapUv - .5);
            float trim = smoothstep(.38,.406,max(border.x,border.y));
            diffuseColor.rgb *= mix(vec3(1.),vColor.rgb,trim);`}
        #else
          #include <color_fragment>
        #endif`);
    }
    shader.fragmentShader = shared + 'uniform float uNight; uniform vec3 uRim, uMist;\n' +
      shader.fragmentShader.replace('#include <opaque_fragment>', `
      float edge = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 2.);
      outgoingLight += diffuseColor.rgb * ${frame ? '.33' : '.13'};
      outgoingLight += uRim * edge * (.14 + .23 * max(0.,uRim.r-uRim.g));
      ${crystal ? prism : goo ? gooFragment : ''}
      ${kind === 'keg' ? `
      #ifdef USE_COLOR
        outgoingLight += vColor.rgb * max(0., vColor.r - 1.) * .38;
      #endif` : ''}
      outgoingLight = mix(outgoingLight, uMist, smoothstep(2.,4.3,vQuarryDepth)*.52);
      #include <opaque_fragment>`);
  };
  return m;
}

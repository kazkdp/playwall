// Beat Flow's stage pieces:
//   1. Architectural Horizon Sound Halo: razor-sharp analytical SDF thin horizon ring
//      (zero blurry 2D donut sprites behind the play lane!) + 48 crisp tapered radial
//      light bars that softly breathe with the groove and answer Beat-Pearl pops.
//   2. Sleek Top-Edge Studio HUD: wide-tracked pearlescent BEAT FLOW wordmark on menu,
//      compact top-pinned SCORE / STREAK / BEST + 4 diamond flow pips + segmented glass
//      Energy meter during play (leaving the upper play lane 100% unobstructed!).
import { GLOW } from './clip.js';
import {
  InstancedMesh, PlaneGeometry, MeshBasicMaterial, ShaderMaterial, Mesh,
  DynamicDrawUsage, Color,
} from '@iwsdk/core';
import { canvasTex } from '../kit.js';
import { hue } from './logic.js';
import { drawStudioText } from './typo.js';

const BARS = 48;

export function createEqualizer(parent, R0, decorate = m => m) {
  // Crisp tapered light-bar texture (replaces blurry round glow blobs!)
  const barTex = canvasTex(32, 128, (g, w, h) => {
    const gr = g.createLinearGradient(0, h, 0, 0);
    gr.addColorStop(0, 'rgba(255,255,255,0)');
    gr.addColorStop(0.14, 'rgba(255,255,255,0.92)');
    gr.addColorStop(0.75, 'rgba(255,255,255,0.72)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.roundRect(w * 0.24, 4, w * 0.52, h - 8, w * 0.26);
    g.fill();
  });

  const geo = new PlaneGeometry(1, 1).translate(0, 0.5, 0);
  const mat = decorate(new MeshBasicMaterial({
    map: barTex, transparent: true, ...GLOW, depthWrite: false, toneMapped: false,
  }));
  const bars = new InstancedMesh(geo, mat, BARS);
  bars.instanceMatrix.setUsage(DynamicDrawUsage);
  bars.setColorAt(0, new Color());
  bars.instanceColor.setUsage(DynamicDrawUsage);
  bars.frustumCulled = false;
  bars.renderOrder = 2;
  bars.position.z = 0.003;
  parent.add(bars);

  // Razor-sharp analytical SDF thin horizon ring (1 draw call, zero blurry concentric donuts!)
  const haloGeo = new PlaneGeometry(1, 1);
  const haloMat = decorate(new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    ...GLOW,
    uniforms: {
      uCol: { value: new Color(0x8a7bff) },
      uPulseCol: { value: new Color(0x00f0ff) },
      uKick: { value: 0 },
      uEnergy: { value: 0.2 },
      uPulse: { value: 0 },
      uGold: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 uCol;
      uniform vec3 uPulseCol;
      uniform float uKick;
      uniform float uEnergy;
      uniform float uPulse;
      uniform float uGold;
      varying vec2 vUv;
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0) discard;

        // Ultra-crisp primary architectural ring (hairline core + delicate tight glow)
        float ringR = 0.62;
        float d = abs(r - ringR);
        float core = smoothstep(0.013, 0.002, d);
        float tightAura = exp(-d * 28.0) * (0.28 + 0.18 * uKick + 0.22 * uPulse);

        // Delicate outward-rippling harmonic echo only on hit pulses (stays super thin!)
        float echoR = ringR + (1.0 - uPulse) * 0.28;
        float echo = smoothstep(0.012, 0.002, abs(r - echoR)) * uPulse * 0.55;

        // Subtle soft horizon mist strictly near the ring perimeter (keeps center dark for foreground orbs!)
        float rimMist = exp(-pow(r - ringR, 2.0) * 18.0) * (0.09 + 0.08 * uEnergy + 0.10 * uGold);

        vec3 base = mix(uCol, uPulseCol, clamp(uPulse * 0.65, 0.0, 1.0));
        base = mix(base, vec3(1.0, 0.84, 0.34), clamp(uGold, 0.0, 1.0));

        float intensity = (core * (0.58 + 0.28 * uKick + 0.30 * uGold) + tightAura + rimMist);
        vec3 col = base * intensity + vec3(1.0, 0.98, 0.94) * core * (0.24 + 0.22 * uKick + 0.25 * uGold);
        col += mix(uPulseCol, vec3(1.0), 0.35) * echo;

        float a = clamp(intensity + echo, 0.0, 1.0);
        gl_FragColor = vec4(col, a);
      }`,
  }));
  const halo = new Mesh(haloGeo, haloMat);
  halo.position.z = 0.001;
  halo.renderOrder = 1;
  parent.add(halo);

  const arr = bars.instanceMatrix.array;
  const col = bars.instanceColor.array;
  const rgb = [0, 0, 0];
  const pulseCol = new Color(0x00f0ff);
  const baseCol = new Color(0x8a7bff);
  const targetBaseCol = new Color(0x8a7bff);
  let gold = 0;
  let pulseK = 0;

  return {
    flashGold() { gold = 1; },
    setBaseColor(hex) { if (typeof hex === 'number') targetBaseCol.setHex(hex); },
    pulse(hex, strength = 0.7) {
      pulseCol.setHex(hex);
      pulseK = Math.min(1.1, Math.max(pulseK, strength));
    },
    update(dt, cx, cy, kick, energy, flow, t) {
      gold = Math.max(0, gold - dt * 1.4);
      pulseK = Math.max(0, pulseK - dt * 3.6);
      baseCol.lerp(targetBaseCol, 1 - Math.exp(-dt * 4.5));
      const r0 = R0 * (1.03 + kick * 0.05 + pulseK * 0.06);
      for (let i = 0; i < BARS; i++) {
        const a = (i / BARS) * Math.PI * 2 + t * 0.05;
        const wave = 0.5 + 0.5 * Math.sin(t * 3.2 + i * 0.68) * Math.sin(t * 1.8 - i * 0.29);
        const len = R0 * (0.09 + kick * 0.36 * (0.6 + 0.4 * Math.sin(i * 2.3)) + energy * 0.42 * wave + flow * 0.05 + gold * 0.42 + pulseK * 0.34);
        const ca = Math.cos(a), sa = Math.sin(a), wdt = R0 * 0.052;
        const o = i * 16;
        arr[o] = -sa * wdt; arr[o + 1] = ca * wdt; arr[o + 2] = 0; arr[o + 3] = 0;
        arr[o + 4] = ca * len; arr[o + 5] = sa * len; arr[o + 6] = 0; arr[o + 7] = 0;
        arr[o + 8] = 0; arr[o + 9] = 0; arr[o + 10] = 1; arr[o + 11] = 0;
        arr[o + 12] = cx + ca * r0; arr[o + 13] = cy + sa * r0; arr[o + 14] = 0; arr[o + 15] = 1;

        hue(0.74 - 0.26 * energy + (flow >= 3 ? i / BARS + t * 0.10 : 0), 0.88, 0.54, rgb);
        // Restrained luminosity so distant horizon bars never compete with foreground orbs!
        const k = 0.24 + kick * 0.34 + energy * 0.28 + pulseK * 0.30;
        const pr = pulseCol.r * pulseK * 0.42, pg = pulseCol.g * pulseK * 0.42, pb = pulseCol.b * pulseK * 0.42;
        const bt = flow >= 3 ? 0 : 0.38;
        const br = rgb[0] * (1 - bt) + baseCol.r * bt;
        const bg = rgb[1] * (1 - bt) + baseCol.g * bt;
        const bb = rgb[2] * (1 - bt) + baseCol.b * bt;
        col[i * 3] = (br + gold * 0.85 + pr) * k;
        col[i * 3 + 1] = (bg + gold * 0.70 + pg) * k;
        col[i * 3 + 2] = (bb * (1 - gold * 0.65) + pb) * k;
      }
      bars.instanceMatrix.needsUpdate = true;
      bars.instanceColor.needsUpdate = true;

      const s = R0 * (3.18 + kick * 0.12 + pulseK * 0.14);
      halo.position.x = cx;
      halo.position.y = cy;
      halo.scale.set(s, s, 1);
      haloMat.uniforms.uCol.value.copy(baseCol);
      haloMat.uniforms.uPulseCol.value.copy(pulseCol);
      haloMat.uniforms.uKick.value = kick;
      haloMat.uniforms.uEnergy.value = energy;
      haloMat.uniforms.uPulse.value = pulseK;
      haloMat.uniforms.uGold.value = gold;
    },
    dispose() {
      bars.removeFromParent(); halo.removeFromParent();
      bars.dispose(); geo.dispose(); mat.dispose(); barTex.dispose();
      haloGeo.dispose(); haloMat.dispose();
    },
  };
}

// Slim, studio-grade top-wall HUD (Wordmark on select; uncluttered top bar during play)
export function createHud(PW, PH) {
  const w = Math.min(PW * 0.9, 1.0, PH * 0.26 * 4), h = w / 4;
  const W = 1024, H = 256;
  const tex = canvasTex(W, H, () => {}), g = tex.image.getContext('2d');
  const geo = new PlaneGeometry(w, h);
  const mat = new MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false });
  const mesh = new Mesh(geo, mat);
  mesh.position.set(0, PH / 2 - h / 2 - Math.min(0.010, PH * 0.012), 0.005);
  mesh.renderOrder = 3;
  let key = '';
  const FLOW_C = ['#9a8cff', '#00f0ff', '#ff2bd6', '#ffd34d', '#ffffff'];

  function drawDiamond(cx, cy, r, fill, glow) {
    g.save();
    g.translate(cx, cy);
    g.rotate(Math.PI * 0.25);
    if (glow) { g.shadowColor = glow; g.shadowBlur = 10; }
    g.fillStyle = fill;
    g.beginPath();
    g.roundRect(-r * 0.72, -r * 0.72, r * 1.44, r * 1.44, 2);
    g.fill();
    g.restore();
  }

  function draw(s) {
    const prog = Math.round((s.progress ?? 0) * 80);
    const en = Math.round(Math.max(0, Math.min(100, s.energy ?? 100)));
    const flash = (s.energyFlash ?? 0) > 0.15 ? 1 : 0;
    const low = en < 25 ? (Math.round((s.lowPulse ?? 0) * 3)) : 0;
    const k = `${s.phase}|${s.score}|${s.streak}|${s.best}|${s.flow}|${s.newBest}|${s.stars ?? 0}|${prog}|${en}|${flash}|${low}`;
    if (k === key) return;
    key = k;
    g.clearRect(0, 0, W, H);

    const drawStat = (x, label, value, glowHex, colors, big = 82) => {
      drawStudioText(g, label, x, 58, {
        ui: true, size: 22, weight: 700, tracking: 4.5,
        colors: ['rgba(232,234,255,0.88)', 'rgba(180,192,235,0.72)'],
        glow: null, extrude: 1.5, strokeAlpha: 0.45, sheen: false, maxW: 300,
      });
      drawStudioText(g, Number(value || 0).toLocaleString('en-US'), x, 134, {
        size: big, weight: 900, tracking: 1.5,
        colors, glow: glowHex, glowBlur: 18, extrude: 3.5, strokeAlpha: 0.55, maxW: 340,
      });
    };

    if (s.phase === 'select') {
      // Sculpted wide-tracked BEAT FLOW wordmark + delicate luminous horizon underline
      drawStudioText(g, 'BEAT FLOW', W / 2, 108, {
        size: 102, weight: 900, italic: true, skew: -0.05, tracking: 13,
        colors: ['#ffffff', '#bffaff', '#ffe694'],
        glow: '#00f0ff', glowBlur: 24, extrude: 4.5, strokeAlpha: 0.52, maxW: W - 96,
      });
      // Sleek luminous light-beam underline (zero boxes, pure architectural polish)
      const ul = g.createLinearGradient(W * 0.20, 0, W * 0.80, 0);
      ul.addColorStop(0, 'rgba(0, 240, 255, 0)');
      ul.addColorStop(0.28, 'rgba(0, 240, 255, 0.85)');
      ul.addColorStop(0.5, 'rgba(255, 255, 255, 0.95)');
      ul.addColorStop(0.72, 'rgba(255, 210, 77, 0.85)');
      ul.addColorStop(1, 'rgba(255, 210, 77, 0)');
      g.fillStyle = ul;
      g.fillRect(W * 0.20, 172, W * 0.60, 3);
    } else if (s.phase === 'play' || s.phase === 'countdown') {
      // Compact top-pinned HUD: leaves the entire lower half open so Sky Chimes never overlap!
      const metric = (x, label, value, glowHex, colors, align) => {
        drawStudioText(g, label, x, 24, {
          ui: true, size: 19, weight: 700, tracking: 4, align,
          colors: ['rgba(225,232,255,0.82)', 'rgba(175,190,230,0.68)'],
          glow: null, extrude: 1.2, strokeAlpha: 0.42, sheen: false, maxW: 240,
        });
        drawStudioText(g, Number(value || 0).toLocaleString('en-US'), x, 68, {
          size: 52, weight: 900, tracking: 1, align,
          colors, glow: glowHex, glowBlur: 14, extrude: 2.8, strokeAlpha: 0.52, maxW: 300,
        });
      };

      metric(68, 'SCORE', s.score, '#00f0ff', ['#ffffff', '#d8fcff', '#92f4ff'], 'left');
      metric(W - 68, 'BEST', s.best, '#ffd34d', ['#ffffff', '#fff3c4', '#ffd34d'], 'right');

      // Center Streak / Ready + 4 crisp diamond flow gems
      if (s.phase === 'countdown') {
        drawStudioText(g, 'READY', W / 2, 48, {
          size: 38, weight: 900, italic: true, tracking: 5,
          colors: ['#ffffff', '#ffe88a', '#ffb830'],
          glow: '#ffc830', glowBlur: 16, extrude: 2.5, maxW: 300,
        });
      } else if (s.streak > 0) {
        const fc = FLOW_C[s.flow] || '#ffffff';
        drawStudioText(g, `${s.streak}×`, W / 2, 48, {
          size: 46, weight: 900, italic: true, tracking: 1,
          colors: ['#ffffff', fc],
          glow: fc, glowBlur: 16, extrude: 2.5, maxW: 240,
        });
      }
      for (let i = 0; i < 4; i++) {
        const lit = i < s.flow;
        drawDiamond(W / 2 - 48 + i * 32, 84, lit ? 7.5 : 5.5, lit ? FLOW_C[i + 1] : 'rgba(255,255,255,0.18)', lit ? FLOW_C[i + 1] : null);
      }

      // Ultra-slim song progress hairline + subtle glowing comet dot
      const px0 = 68, pw = W - 136, py = 108;
      g.fillStyle = 'rgba(255,255,255,0.12)';
      g.beginPath(); g.roundRect(px0, py, pw, 3, 1.5); g.fill();
      const fillProg = pw * Math.min(1, s.progress ?? 0);
      if (fillProg > 1) {
        g.fillStyle = FLOW_C[s.flow];
        g.beginPath(); g.roundRect(px0, py, fillProg, 3, 1.5); g.fill();
        g.fillStyle = '#ffffff';
        g.beginPath(); g.arc(px0 + fillProg, py + 1.5, 4.2, 0, Math.PI * 2); g.fill();
      }

      // Sleek Segmented Glass Energy Meter (20 crisp micro-segments — ZERO chunky solid red pill!)
      const segs = 20;
      const bx = 200, by = 124, bw = W - 268, bh = 13, gap = 4.5;
      const segW = (bw - gap * (segs - 1)) / segs;
      const litCount = Math.ceil((en / 100) * segs);
      const isLow = en < 25;
      const eCol = flash ? '#ff3864' : (en >= 45 ? '#2df0d4' : en >= 24 ? '#ffd04d' : '#ff4670');

      drawStudioText(g, 'ENERGY', 68, by + bh * 0.5, {
        ui: true, size: 17, weight: 800, tracking: 3.5, align: 'left',
        colors: (flash || isLow) ? ['#ffb8c8', '#ff4d74'] : ['rgba(220,242,255,0.88)', 'rgba(165,210,245,0.72)'],
        glow: (flash || isLow) ? '#ff3864' : null, glowBlur: 10, extrude: 1, strokeAlpha: 0.4, sheen: false, maxW: 120,
      });

      for (let i = 0; i < segs; i++) {
        const sx = bx + i * (segW + gap);
        const lit = i < litCount;
        g.fillStyle = lit ? eCol : 'rgba(12, 10, 28, 0.52)';
        if (lit) {
          g.shadowColor = eCol;
          g.shadowBlur = flash ? 14 : (isLow ? 8 + low * 3 : 8);
        } else {
          g.shadowBlur = 0;
        }
        g.beginPath();
        g.roundRect(sx, by, segW, bh, 3.5);
        g.fill();
        // Delicate top glass highlight on lit segments
        if (lit) {
          g.shadowBlur = 0;
          g.fillStyle = 'rgba(255,255,255,0.38)';
          g.beginPath();
          g.roundRect(sx + 1, by + 1, segW - 2, bh * 0.36, 2);
          g.fill();
        }
      }
      g.shadowBlur = 0;
    } else if (s.phase === 'failed') {
      drawStudioText(g, 'TRY AGAIN', W / 2, 52, {
        size: 50, weight: 900, italic: true, tracking: 6,
        colors: ['#ffffff', '#ff9eb4', '#ff4770'],
        glow: '#ff355e', glowBlur: 18, extrude: 3, maxW: 480,
      });
      drawStat(245, 'SCORE', s.score, '#00f0ff', ['#ffffff', '#c8fbff', '#72eeff'], 72);
      drawStat(W - 245, s.newBest ? 'NEW BEST!' : 'BEST', s.best, '#ffd34d', ['#ffffff', '#fff0b8', '#ffc830'], 72);
    } else {
      // Song Finish: joyful celebratory header (detailed score & stars also shine right in front of you!)
      if (s.newBest) {
        drawStudioText(g, 'NEW BEST!', W / 2, 118, {
          size: 74, weight: 900, italic: true, skew: -0.06, tracking: 8,
          colors: ['#ffffff', '#fff2a6', '#ffbe26'],
          glow: '#ffc830', glowBlur: 24, extrude: 4, maxW: 640,
        });
      } else {
        drawStudioText(g, 'SONG COMPLETE!', W / 2, 118, {
          size: 62, weight: 900, italic: true, skew: -0.05, tracking: 7,
          colors: ['#ffffff', '#c8fbff', '#8ae8ff'],
          glow: '#00f0ff', glowBlur: 20, extrude: 3.5, maxW: 760,
        });
      }
    }
    tex.needsUpdate = true;
  }

  return {
    mesh, draw, width: w, height: h,
    scoreAt(out) { return out.set(mesh.position.x - w / 2 + w * (145 / W), mesh.position.y + h / 2 - h * (68 / H), mesh.position.z); },
    dispose() { mesh.removeFromParent(); geo.dispose(); mat.dispose(); tex.dispose(); },
  };
}

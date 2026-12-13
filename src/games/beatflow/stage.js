// Beat Flow's stage pieces:
//   1. Cosmic Sound Halo (equalizer at the far horizon): 48 crisp radial EQ bars,
//      double luminous harmonic rings, central aurora portal core, and instant
//      reactive color-pulses whenever you pop a Beat-Pearl or smash a drum!
//   2. Slim top score strip on the wall (SCORE, STREAK + 4 flow pips, BEST,
//      and song progress line). Redrawn only when values change.
import { GLOW } from './clip.js';
import { InstancedMesh, PlaneGeometry, MeshBasicMaterial, Mesh, DynamicDrawUsage, Color } from '@iwsdk/core';
import { canvasTex, textures } from '../kit.js';
import { hue } from './logic.js';

const BARS = 48;

export function createEqualizer(parent, R0, decorate = m => m) {
  const geo = new PlaneGeometry(1, 1).translate(0, 0.5, 0);
  const mat = decorate(new MeshBasicMaterial({ map: textures().glow, transparent: true, ...GLOW, depthWrite: false, toneMapped: false }));
  const bars = new InstancedMesh(geo, mat, BARS);
  bars.instanceMatrix.setUsage(DynamicDrawUsage);
  bars.setColorAt(0, new Color());
  bars.instanceColor.setUsage(DynamicDrawUsage);
  bars.frustumCulled = false;
  bars.renderOrder = 2;
  bars.position.z = 0.003;
  parent.add(bars);

  const ringGeo = new PlaneGeometry(1, 1);
  const ringMat = decorate(new MeshBasicMaterial({ map: textures().ring, color: 0x8a7bff, transparent: true, ...GLOW, depthWrite: false, toneMapped: false }));
  const ring = new Mesh(ringGeo, ringMat);
  ring.position.z = 0.004;
  ring.renderOrder = 2;
  parent.add(ring);

  // Outer harmonic halo ring that blooms outward when riding / popping Beat-Pearls
  const outerMat = decorate(new MeshBasicMaterial({ map: textures().ring, color: 0x00f0ff, transparent: true, ...GLOW, depthWrite: false, toneMapped: false }));
  const outerRing = new Mesh(ringGeo, outerMat);
  outerRing.position.z = 0.002;
  outerRing.renderOrder = 2;
  parent.add(outerRing);

  const holeTex = canvasTex(128, 128, g => {
    const gr = g.createRadialGradient(64, 64, 4, 64, 64, 63);
    gr.addColorStop(0, 'rgba(255,255,255,.95)');
    gr.addColorStop(0.32, 'rgba(255,255,255,.38)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
  });
  const holeMat = decorate(new MeshBasicMaterial({ map: holeTex, color: 0x8a7bff, transparent: true, ...GLOW, depthWrite: false, toneMapped: false }));
  const hole = new Mesh(ringGeo, holeMat);
  hole.position.z = -0.02;
  hole.renderOrder = 1;
  parent.add(hole);

  const arr = bars.instanceMatrix.array;
  const col = bars.instanceColor.array;
  const rgb = [0, 0, 0];
  const pulseCol = new Color(0x00f0ff);
  const baseCol = new Color(0x8a7bff);
  const targetBaseCol = new Color(0x8a7bff);
  const goldCol = new Color(0xffd34d);
  let gold = 0;
  let pulseK = 0;

  return {
    flashGold() { gold = 1; },
    setBaseColor(hex) { if (typeof hex === 'number') targetBaseCol.setHex(hex); },
    // Instant Beat-Pearl / drum surge so the horizon Sound Halo answers your hands!
    pulse(hex, strength = 0.7) {
      pulseCol.setHex(hex);
      pulseK = Math.min(1.2, Math.max(pulseK, strength));
    },
    update(dt, cx, cy, kick, energy, flow, t) {
      gold = Math.max(0, gold - dt * 1.2);
      pulseK = Math.max(0, pulseK - dt * 3.8);
      baseCol.lerp(targetBaseCol, 1 - Math.exp(-dt * 4.5));
      const r0 = R0 * (1 + kick * 0.08 + pulseK * 0.10);
      for (let i = 0; i < BARS; i++) {
        const a = i / BARS * Math.PI * 2 + t * 0.08;
        const wave = 0.5 + 0.5 * Math.sin(t * 3.4 + i * 0.7) * Math.sin(t * 1.9 - i * 0.31);
        const len = R0 * (0.14 + kick * 0.55 * (0.6 + 0.4 * Math.sin(i * 2.3)) + energy * 0.58 * wave + flow * 0.07 + gold * 0.65 + pulseK * 0.48);
        const ca = Math.cos(a), sa = Math.sin(a), wdt = R0 * 0.085;
        const o = i * 16;
        arr[o] = -sa * wdt; arr[o + 1] = ca * wdt; arr[o + 2] = 0; arr[o + 3] = 0;
        arr[o + 4] = ca * len; arr[o + 5] = sa * len; arr[o + 6] = 0; arr[o + 7] = 0;
        arr[o + 8] = 0; arr[o + 9] = 0; arr[o + 10] = 1; arr[o + 11] = 0;
        arr[o + 12] = cx + ca * r0; arr[o + 13] = cy + sa * r0; arr[o + 14] = 0; arr[o + 15] = 1;
        hue(0.74 - 0.28 * energy + (flow >= 3 ? i / BARS + t * 0.12 : 0), 0.92, 0.56, rgb);
        const k = 0.36 + kick * 0.52 + energy * 0.38 + pulseK * 0.42;
        const pr = pulseCol.r * pulseK * 0.55, pg = pulseCol.g * pulseK * 0.55, pb = pulseCol.b * pulseK * 0.55;
        const bt = flow >= 3 ? 0 : 0.32;
        const br = rgb[0] * (1 - bt) + baseCol.r * bt;
        const bg = rgb[1] * (1 - bt) + baseCol.g * bt;
        const bb = rgb[2] * (1 - bt) + baseCol.b * bt;
        col[i * 3] = (br + (1 - br) * gold * 0.2 + gold + pr) * k;
        col[i * 3 + 1] = (bg + gold * 0.8 + pg) * k;
        col[i * 3 + 2] = (bb * (1 - gold * 0.7) + pb) * k;
      }
      bars.instanceMatrix.needsUpdate = true;
      bars.instanceColor.needsUpdate = true;

      const s = R0 * 2 * (1.0 + kick * 0.12 + pulseK * 0.14);
      ring.position.x = hole.position.x = outerRing.position.x = cx;
      ring.position.y = hole.position.y = outerRing.position.y = cy;
      ring.scale.set(s, s, 1);
      hole.scale.set(s * 1.15, s * 1.15, 1);

      ringMat.color.copy(gold > 0.05 ? goldCol : baseCol).lerp(pulseCol, Math.min(1, pulseK * 0.7)).multiplyScalar(0.65 + kick * 0.8 + gold + pulseK * 0.5);
      holeMat.color.copy(gold > 0.05 ? goldCol : baseCol).lerp(pulseCol, Math.min(1, pulseK * 0.5)).multiplyScalar(0.35 + kick * 0.4 + energy * 0.38 + gold + pulseK * 0.4);

      const sOut = R0 * (2.55 + energy * 0.45 + pulseK * 0.75 + kick * 0.18);
      outerRing.scale.set(sOut, sOut, 1);
      outerMat.color.copy(pulseK > 0.05 ? pulseCol : ringMat.color).multiplyScalar(0.28 + energy * 0.45 + pulseK * 0.9);
    },
    dispose() {
      bars.removeFromParent(); ring.removeFromParent(); outerRing.removeFromParent(); hole.removeFromParent();
      bars.dispose(); geo.dispose(); mat.dispose(); ringGeo.dispose(); ringMat.dispose(); outerMat.dispose(); holeMat.dispose(); holeTex.dispose();
    },
  };
}

// The score board high on the wall.
export function createHud(PW, PH) {
  const w = Math.min(PW * 0.9, 1.0, PH * 0.3 * 4), h = w / 4;
  const W = 1024, H = 256;
  const tex = canvasTex(W, H, () => {}), g = tex.image.getContext('2d');
  const geo = new PlaneGeometry(w, h);
  const mat = new MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false });
  const mesh = new Mesh(geo, mat);
  mesh.position.set(0, PH / 2 - h / 2 - Math.min(0.015, PH * 0.02), 0.005);
  mesh.renderOrder = 3;
  let key = '';
  const FLOW_C = ['#8a7bff', '#00f0ff', '#ff2bd6', '#ffd34d', '#ffffff'];

  // Crisp frameless text with tight dark contrast halo (legible over bright passthrough, zero box!)
  function crisp(text, x, y, font, fill, glow, maxW = W - 80, align = 'center') {
    g.textAlign = align;
    g.font = font;
    g.lineJoin = 'round';
    g.lineWidth = 10;
    g.strokeStyle = 'rgba(6,3,18,0.88)';
    g.strokeText(text, x, y, maxW);
    if (glow) { g.shadowColor = glow; g.shadowBlur = 20; }
    g.fillStyle = fill;
    g.fillText(text, x, y, maxW);
    g.shadowBlur = 0;
  }

  function draw(s) {
    const prog = Math.round((s.progress ?? 0) * 60);
    const en = Math.round(Math.max(0, Math.min(100, s.energy ?? 100)));
    const flash = (s.energyFlash ?? 0) > 0.15 ? 1 : 0;
    const low = en < 25 ? (Math.round((s.lowPulse ?? 0) * 3)) : 0;
    const k = `${s.phase}|${s.score}|${s.streak}|${s.best}|${s.flow}|${s.newBest}|${s.stars ?? 0}|${s.track ?? ''}|${s.instrument ?? ''}|${prog}|${en}|${flash}|${low}`;
    if (k === key) return;
    key = k;
    g.clearRect(0, 0, W, H);
    g.textBaseline = 'middle';

    const col = (x, label, value, c, big = 88) => {
      crisp(label, x, 64, '800 26px system-ui, sans-serif', 'rgba(218,210,255,.86)', null, 300);
      crisp(String(value), x, 144, `900 ${big}px system-ui, sans-serif`, '#ffffff', c, 320);
    };

    if (s.phase === 'select') {
      // Studio frameless title wordmark: zero boxes, zero borders, zero instructional sentences!
      const gr = g.createLinearGradient(W * 0.25, 0, W * 0.75, 0);
      gr.addColorStop(0, '#9bfbff');
      gr.addColorStop(0.5, '#ffffff');
      gr.addColorStop(1, '#ffe694');
      crisp('BEAT FLOW', W / 2, 118, '900 104px system-ui, sans-serif', gr, '#00f0ff', W - 80);
    } else if (s.phase === 'play' || s.phase === 'countdown') {
      g.textBaseline = 'alphabetic';
      const num = (x, label, value, c, align) => {
        crisp(label, x, 30, '800 24px system-ui, sans-serif', 'rgba(220,212,255,.84)', null, 280, align);
        crisp(String(value), x, 86, '900 58px system-ui, sans-serif', '#ffffff', c, 300, align);
      };
      num(70, 'SCORE', s.score, '#00f0ff', 'left');
      num(W - 70, 'BEST', s.best, '#ffd34d', 'right');
      if (s.phase === 'countdown') {
        crisp('READY', W / 2, 66, '900 42px system-ui, sans-serif', '#ffd84d', '#ffc830', 320);
      } else if (s.streak > 0) {
        crisp(`${s.streak}`, W / 2, 66, '900 52px system-ui, sans-serif', FLOW_C[s.flow], FLOW_C[s.flow], 240);
      }
      for (let i = 0; i < 4; i++) {
        g.beginPath(); g.arc(W / 2 - 54 + i * 36, 88, 7.5, 0, 7);
        g.fillStyle = i < s.flow ? FLOW_C[i + 1] : 'rgba(255,255,255,.18)'; g.fill();
      }
      // Song progress hairline
      g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(70, 108, W - 140, 4);
      g.fillStyle = FLOW_C[s.flow]; g.fillRect(70, 108, (W - 140) * Math.min(1, s.progress ?? 0), 4);

      // Sleek frameless glowing ENERGY bar
      const bx = 210, by = 128, bw = W - 280, bh = 22;
      const eCol = flash ? '#ff355e' : (en >= 45 ? '#38f2c8' : en >= 24 ? '#ffc830' : '#ff3b6b');
      g.textBaseline = 'middle';
      crisp('ENERGY', 70, by + bh * 0.5 + 1, '900 22px system-ui, sans-serif', flash || en < 25 ? '#ff6b88' : 'rgba(225,240,255,.92)', null, 130, 'left');
      g.fillStyle = 'rgba(10,6,24,.55)';
      g.beginPath(); g.roundRect(bx, by, bw, bh, 11); g.fill();
      const fillW = Math.max(en > 0 ? 16 : 0, bw * (en / 100));
      if (fillW > 0) {
        g.fillStyle = eCol;
        g.shadowColor = eCol;
        g.shadowBlur = flash ? 22 : (en < 25 ? 12 + low * 5 : 14);
        g.beginPath(); g.roundRect(bx, by, fillW, bh, 11); g.fill();
        g.shadowBlur = 0;
      }

      // Clean unboxed track title
      if (s.track) {
        g.textBaseline = 'alphabetic';
        crisp(s.track.toUpperCase(), W / 2, 190, '800 24px system-ui, sans-serif', 'rgba(235,230,255,.9)', FLOW_C[s.flow], W - 140);
      }
      g.textBaseline = 'middle';
    } else if (s.phase === 'failed') {
      // Frameless single-word RETRY + Score & Best (zero box, zero sentences)
      crisp('RETRY', W / 2, 54, '900 54px system-ui, sans-serif', '#ff7b96', '#ff355e', 420);
      col(240, 'SCORE', s.score, '#00f0ff', 76);
      col(W - 240, s.newBest ? 'NEW BEST!' : 'BEST', s.best, '#ffd34d', 76);
    } else {
      // Frameless Song Finish: SCORE + BEST at top while 3D Golden Star Gems shine in front!
      col(230, 'SCORE', s.score, s.newBest ? '#ffd34d' : '#00f0ff', 90);
      col(W - 230, s.newBest ? 'NEW BEST!' : 'BEST', s.best, '#ffd34d', 84);
      if (s.newBest) {
        crisp('NEW BEST!', W / 2, 114, '900 44px system-ui, sans-serif', '#ffe066', '#ffc830', 340);
      }
    }
    tex.needsUpdate = true;
  }
  return {
    mesh, draw, width: w, height: h,
    scoreAt(out) { return out.set(mesh.position.x - w / 2 + w * (150 / W), mesh.position.y + h / 2 - h * (70 / H), mesh.position.z); },
    dispose() { mesh.removeFromParent(); geo.dispose(); mat.dispose(); tex.dispose(); },
  };
}

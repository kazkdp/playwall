// Balloon Mania — Procedural studio PBR surface texture library (100% Canvas, zero 404s).
// Generates tileable brushed toy-factory brass (albedo + linear roughness + bump),
// glossy pinstriped carnival enamel, riveted warm-furnace factory interior walls,
// subterranean hazard-chevron pit steel, embossed starburst wall button cap, and
// soft vertical alpha-fade air plume gradient. Properly tags SRGBColorSpace vs NoColorSpace.
import { CanvasTexture, SRGBColorSpace, NoColorSpace, RepeatWrapping, ClampToEdgeWrapping } from '@iwsdk/core';

function configureTex(canvas, { srgb = true, repeat = true, aniso = 4 } = {}) {
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = srgb ? SRGBColorSpace : NoColorSpace;
  tex.wrapS = repeat ? RepeatWrapping : ClampToEdgeWrapping;
  tex.wrapT = repeat ? RepeatWrapping : ClampToEdgeWrapping;
  tex.anisotropy = Math.max(1, Math.min(4, aniso | 0));
  tex.needsUpdate = true;
  return tex;
}

// Deterministic pseudo-random helper so every procedural texture looks crisp & repeatable
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createStudioPbrMaps(maxAniso = 4) {
  const disposables = [];
  const aniso = Math.max(1, Math.min(4, maxAniso || 4));

  // ---- 1. Brushed Toy-Factory Brass (Albedo + Linear Roughness + Micro-Bump) ----
  const brassAlbedoC = document.createElement('canvas');
  const brassRoughC = document.createElement('canvas');
  const brassBumpC = document.createElement('canvas');
  brassAlbedoC.width = brassRoughC.width = brassBumpC.width = 256;
  brassAlbedoC.height = brassRoughC.height = brassBumpC.height = 256;
  const ba = brassAlbedoC.getContext('2d');
  const br = brassRoughC.getContext('2d');
  const bb = brassBumpC.getContext('2d');
  const rng1 = mulberry32(1019);

  // Warm champagne-gold brushed base
  const bgA = ba.createLinearGradient(0, 0, 0, 256);
  bgA.addColorStop(0.0, '#f3ca6b');
  bgA.addColorStop(0.45, '#dfa842');
  bgA.addColorStop(0.78, '#c98e2d');
  bgA.addColorStop(1.0, '#ebbf5e');
  ba.fillStyle = bgA;
  ba.fillRect(0, 0, 256, 256);

  // Base linear roughness (~0.24 mid-polished brass) & neutral bump (128)
  br.fillStyle = 'rgb(64,64,64)';
  br.fillRect(0, 0, 256, 256);
  bb.fillStyle = 'rgb(128,128,128)';
  bb.fillRect(0, 0, 256, 256);

  // Fine horizontal anisotropic lathe/brush streaks
  for (let i = 0; i < 420; i++) {
    const y = rng1() * 256;
    const h = 0.6 + rng1() * 1.8;
    const bright = rng1() > 0.48;
    ba.fillStyle = bright ? 'rgba(255, 240, 190, 0.13)' : 'rgba(110, 68, 16, 0.12)';
    ba.fillRect(0, y, 256, h);

    const rv = Math.round(46 + rng1() * 48); // roughness 0.18 .. 0.37
    br.fillStyle = `rgba(${rv},${rv},${rv},0.42)`;
    br.fillRect(0, y, 256, h);

    const bv = bright ? 152 : 104;
    bb.fillStyle = `rgba(${bv},${bv},${bv},0.38)`;
    bb.fillRect(0, y, 256, h);
  }

  // Subtle machined panel seam & bevel patina line
  ba.strokeStyle = 'rgba(72, 42, 10, 0.34)';
  ba.lineWidth = 2;
  ba.strokeRect(2, 2, 252, 252);
  bb.strokeStyle = 'rgb(60,60,60)';
  bb.lineWidth = 3;
  bb.strokeRect(2, 2, 252, 252);
  br.strokeStyle = 'rgb(145,145,145)';
  br.lineWidth = 3;
  br.strokeRect(2, 2, 252, 252);

  const brassMap = configureTex(brassAlbedoC, { srgb: true, repeat: true, aniso });
  const brassRoughMap = configureTex(brassRoughC, { srgb: false, repeat: true, aniso });
  const brassBumpMap = configureTex(brassBumpC, { srgb: false, repeat: true, aniso });
  disposables.push(brassMap, brassRoughMap, brassBumpMap);

  // ---- 2. Glossy Carnival Enamel (Cherry Lacquer + Subtle Cream-Gold Pinstripes) ----
  const enamelC = document.createElement('canvas');
  enamelC.width = 256;
  enamelC.height = 256;
  const ec = enamelC.getContext('2d');
  const eg = ec.createLinearGradient(0, 0, 256, 256);
  eg.addColorStop(0.0, '#e32b3e');
  eg.addColorStop(0.5, '#c91e30');
  eg.addColorStop(1.0, '#ab1524');
  ec.fillStyle = eg;
  ec.fillRect(0, 0, 256, 256);

  // Crisp subtle diagonal carnival candy-stripe sheen (very refined, never loud)
  ec.fillStyle = 'rgba(255, 224, 156, 0.08)';
  for (let x = -256; x < 512; x += 32) {
    ec.beginPath();
    ec.moveTo(x, 0);
    ec.lineTo(x + 12, 0);
    ec.lineTo(x + 140, 256);
    ec.lineTo(x + 128, 256);
    ec.closePath();
    ec.fill();
  }
  // Fine gold pinstripe trim borders
  ec.strokeStyle = 'rgba(255, 222, 138, 0.55)';
  ec.lineWidth = 4;
  ec.strokeRect(10, 10, 236, 236);

  const enamelMap = configureTex(enamelC, { srgb: true, repeat: true, aniso });
  disposables.push(enamelMap);

  // ---- 3. Lit Deep Inflator Factory Interior Wall (Riveted Copper-Crimson Panels + Baked AO) ----
  const facC = document.createElement('canvas');
  facC.width = 256;
  facC.height = 256;
  const fc = facC.getContext('2d');
  const rng3 = mulberry32(4049);

  // Warm sunlit copper-plum toy-factory wall plates
  const fg = fc.createLinearGradient(0, 0, 0, 256);
  fg.addColorStop(0.0, '#96473d');
  fg.addColorStop(0.5, '#733134');
  fg.addColorStop(1.0, '#4f2029');
  fc.fillStyle = fg;
  fc.fillRect(0, 0, 256, 256);

  // 2x2 riveted steel/copper boiler plates with baked bevel AO
  for (let py = 0; py < 2; py++) {
    for (let px = 0; px < 2; px++) {
      const x0 = px * 128;
      const y0 = py * 128;
      // Soft interior warmth glow per plate
      const pg = fc.createRadialGradient(x0 + 64, y0 + 54, 8, x0 + 64, y0 + 64, 84);
      pg.addColorStop(0, 'rgba(255, 198, 120, 0.18)');
      pg.addColorStop(1, 'rgba(22, 8, 14, 0.34)');
      fc.fillStyle = pg;
      fc.fillRect(x0 + 3, y0 + 3, 122, 122);

      // Plate seam & bevel highlight
      fc.strokeStyle = 'rgba(24, 10, 14, 0.62)';
      fc.lineWidth = 3;
      fc.strokeRect(x0 + 2, y0 + 2, 124, 124);
      fc.strokeStyle = 'rgba(255, 210, 145, 0.24)';
      fc.lineWidth = 1.5;
      fc.strokeRect(x0 + 5, y0 + 5, 118, 118);

      // 4 brass corner rivets per plate
      const rvPos = [
        [x0 + 14, y0 + 14], [x0 + 114, y0 + 14],
        [x0 + 14, y0 + 114], [x0 + 114, y0 + 114],
      ];
      for (const [rx, ry] of rvPos) {
        fc.fillStyle = '#3a1a12';
        fc.beginPath();
        fc.arc(rx + 1, ry + 1.5, 5.2, 0, Math.PI * 2);
        fc.fill();
        fc.fillStyle = '#e6b44d';
        fc.beginPath();
        fc.arc(rx, ry, 4.4, 0, Math.PI * 2);
        fc.fill();
        fc.fillStyle = '#fff1c2';
        fc.beginPath();
        fc.arc(rx - 1.3, ry - 1.3, 1.5, 0, Math.PI * 2);
        fc.fill();
      }
    }
  }
  // Subtle industrial grain noise
  for (let i = 0; i < 180; i++) {
    fc.fillStyle = rng3() > 0.5 ? 'rgba(255,220,160,0.05)' : 'rgba(12,6,10,0.06)';
    fc.fillRect(rng3() * 256, rng3() * 256, 2 + rng3() * 14, 1.5);
  }

  const factoryWallMap = configureTex(facC, { srgb: true, repeat: true, aniso });
  factoryWallMap.repeat.set(3, 2);
  disposables.push(factoryWallMap);

  // ---- 4. Subterranean Floor Pit Shaft Texture (Riveted Steel + Carnival Hazard Chevrons) ----
  const pitC = document.createElement('canvas');
  pitC.width = 256;
  pitC.height = 256;
  const pc = pitC.getContext('2d');

  // Deep gunmetal-to-warm-amber subterranean shaft vertical gradient
  const pg = pc.createLinearGradient(0, 0, 0, 256);
  pg.addColorStop(0.00, '#2a2430');
  pg.addColorStop(0.24, '#362b38');
  pg.addColorStop(0.68, '#663a2a');
  pg.addColorStop(1.00, '#d98829');
  pc.fillStyle = pg;
  pc.fillRect(0, 0, 256, 256);

  // Top collar carnival gold/charcoal hazard chevron band (y: 12..46)
  pc.save();
  pc.beginPath();
  pc.rect(0, 12, 256, 32);
  pc.clip();
  pc.fillStyle = '#201822';
  pc.fillRect(0, 12, 256, 32);
  pc.fillStyle = '#f2b838';
  for (let x = -64; x < 320; x += 32) {
    pc.beginPath();
    pc.moveTo(x, 12);
    pc.lineTo(x + 16, 12);
    pc.lineTo(x + 34, 44);
    pc.lineTo(x + 18, 44);
    pc.closePath();
    pc.fill();
  }
  pc.restore();

  // Horizontal steel ribbing + vertical panel seams + rivets
  for (const ry of [12, 44, 112, 180]) {
    pc.fillStyle = 'rgba(15, 10, 18, 0.55)';
    pc.fillRect(0, ry, 256, 4);
    pc.fillStyle = 'rgba(255, 212, 130, 0.28)';
    pc.fillRect(0, ry + 4, 256, 2);
  }
  for (let vx = 0; vx < 256; vx += 64) {
    pc.fillStyle = 'rgba(15, 10, 18, 0.45)';
    pc.fillRect(vx, 46, 3, 210);
    for (const ry of [62, 128, 196]) {
      pc.fillStyle = '#e5b248';
      pc.beginPath();
      pc.arc(vx + 10, ry, 3.2, 0, Math.PI * 2);
      pc.arc(vx + 54, ry, 3.2, 0, Math.PI * 2);
      pc.fill();
    }
  }

  const pitShaftMap = configureTex(pitC, { srgb: true, repeat: true, aniso });
  pitShaftMap.repeat.set(2, 1);
  disposables.push(pitShaftMap);

  // ---- 5. Embossed Starburst Brass Wall Button Cap (Zero Words, Instant Icon Read!) ----
  const btnC = document.createElement('canvas');
  btnC.width = 256;
  btnC.height = 256;
  const bc = btnC.getContext('2d');

  // Rich candy-apple radial lacquer base
  const bgBtn = bc.createRadialGradient(128, 112, 12, 128, 128, 126);
  bgBtn.addColorStop(0.0, '#ff485e');
  bgBtn.addColorStop(0.62, '#d91c32');
  bgBtn.addColorStop(1.0, '#8a0c1b');
  bc.fillStyle = bgBtn;
  bc.fillRect(0, 0, 256, 256);

  // Raised golden ring & crisp 8-point carnival pop starburst emblem in the center
  bc.strokeStyle = '#ffdf78';
  bc.lineWidth = 8;
  bc.beginPath();
  bc.arc(128, 128, 88, 0, Math.PI * 2);
  bc.stroke();

  bc.save();
  bc.translate(128, 128);
  bc.shadowColor = 'rgba(60, 8, 14, 0.55)';
  bc.shadowBlur = 10;
  bc.fillStyle = '#fff2bd';
  bc.beginPath();
  const spikes = 8;
  for (let i = 0; i < spikes * 2; i++) {
    const rad = i % 2 === 0 ? 64 : 28;
    const a = (i / (spikes * 2)) * Math.PI * 2 - Math.PI * 0.5;
    if (i === 0) bc.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
    else bc.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  bc.closePath();
  bc.fill();
  // Glossy center balloon-pop pip
  bc.fillStyle = '#ff364c';
  bc.beginPath();
  bc.arc(0, 0, 14, 0, Math.PI * 2);
  bc.fill();
  bc.restore();

  const buttonCapMap = configureTex(btnC, { srgb: true, repeat: false, aniso });
  disposables.push(buttonCapMap);

  // ---- 6. Soft Vertical Alpha-Fade Plume Gradient (Tall Pit Telegraph & Factory Skylights) ----
  const plC = document.createElement('canvas');
  plC.width = 64;
  plC.height = 256;
  const plc = plC.getContext('2d');
  const plG = plc.createLinearGradient(0, 0, 0, 256);
  // Top of canvas (v=1): fades smoothly to 0.0; bottom (v=0): bright core with soft lip feather
  plG.addColorStop(0.00, 'rgba(255, 255, 255, 0.00)');
  plG.addColorStop(0.28, 'rgba(255, 255, 255, 0.24)');
  plG.addColorStop(0.68, 'rgba(255, 255, 255, 0.78)');
  plG.addColorStop(0.92, 'rgba(255, 255, 255, 0.95)');
  plG.addColorStop(1.00, 'rgba(255, 255, 255, 0.00)');
  plc.fillStyle = plG;
  plc.fillRect(0, 0, 64, 256);

  const plumeAlphaMap = configureTex(plC, { srgb: true, repeat: false, aniso: 1 });
  disposables.push(plumeAlphaMap);

  return {
    brassMap,
    brassRoughMap,
    brassBumpMap,
    enamelMap,
    factoryWallMap,
    pitShaftMap,
    buttonCapMap,
    plumeAlphaMap,
    dispose() {
      for (const d of disposables) d.dispose();
    },
  };
}

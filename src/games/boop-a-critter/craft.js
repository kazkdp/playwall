// Procedural carnival textures & sculpted geometries for Boop-a-Critter.
// Zero external asset dependencies; matches the bright red-and-white Carnival visual language.
import {
  Shape, Path, ExtrudeGeometry, LatheGeometry, CanvasTexture,
  SRGBColorSpace, RepeatWrapping, Vector2,
} from 'three';

function makeTex(w, h, draw, { repeatX = 1, repeatY = 1 } = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  if (repeatX !== 1 || repeatY !== 1) {
    t.wrapS = RepeatWrapping;
    t.wrapT = RepeatWrapping;
    t.repeat.set(repeatX, repeatY);
  }
  return t;
}

export function roundedRectShape(w, h, r) {
  const s = new Shape();
  const hw = w / 2;
  const hh = h / 2;
  const cr = Math.min(r, hw, hh);
  s.moveTo(-hw + cr, -hh);
  s.lineTo(hw - cr, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + cr);
  s.lineTo(hw, hh - cr);
  s.quadraticCurveTo(hw, hh, hw - cr, hh);
  s.lineTo(-hw + cr, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - cr);
  s.lineTo(-hw, -hh + cr);
  s.quadraticCurveTo(-hw, -hh, -hw + cr, -hh);
  return s;
}

// Extruded wooden stage deck with real circular holes punched right through it.
export function createStageDeckGeometry(w, h, depth, holes) {
  const shape = roundedRectShape(w, h, 0.032);
  for (let i = 0; i < holes.length; i++) {
    const hole = holes[i];
    const p = new Path();
    p.absarc(hole.u, hole.v, hole.r, 0, Math.PI * 2, true);
    shape.holes.push(p);
  }
  const geo = new ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
    curveSegments: 24,
  });
  // Shift so front deck surface sits at z = 0 and thickness extends toward -z.
  geo.translate(0, 0, -depth);
  // Normalize UVs smoothly across deck width/height for wood grain.
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) / w + 0.5, uv.getY(i) / h + 0.5);
  }
  uv.needsUpdate = true;
  return geo;
}

// Thick chunky beveled wooden collar rim around each pop-up hole (LatheGeometry).
export function createBeveledRimGeometry(holeR) {
  const inner = holeR * 0.96;
  const outer = holeR * 1.24;
  const pts = [
    new Vector2(inner, -0.006),
    new Vector2(inner, 0.011),
    new Vector2(inner + (outer - inner) * 0.25, 0.017),
    new Vector2(inner + (outer - inner) * 0.72, 0.017),
    new Vector2(outer, 0.008),
    new Vector2(outer, -0.004),
  ];
  const geo = new LatheGeometry(pts, 28);
  // Lathe revolves around +Y; rotate so ring normal aligns with +Z (stage pop axis).
  geo.rotateX(Math.PI / 2);
  return geo;
}

// Sculpted glossy hard-hat dome + front visor brim (oriented +Y up, +Z front).
export function createHardHatBrimGeometry(r) {
  const s = new Shape();
  // Oval brim wider toward the front (+Y in 2D shape -> +Z after rotateX).
  s.absellipse(0, 0.008, r * 1.16, r * 1.32, 0, Math.PI * 2, false, 0);
  const geo = new ExtrudeGeometry(s, {
    depth: r * 0.14,
    bevelEnabled: true,
    bevelThickness: r * 0.04,
    bevelSize: r * 0.04,
    bevelSegments: 2,
    curveSegments: 18,
  });
  geo.rotateX(Math.PI / 2);
  return geo;
}

// 5-pointed chunky comic star geometry for pooled particle bursts.
export function createStarGeometry(outerR = 1, innerR = 0.45, depth = 0.22) {
  const s = new Shape();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? outerR : innerR;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  s.closePath();
  const geo = new ExtrudeGeometry(s, {
    depth,
    bevelEnabled: false,
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

// Bright red-and-cream striped carnival tent backdrop with warm spotlight glow.
export function tentBackTex() {
  return makeTex(512, 512, (g, w, h) => {
    const stripes = 10;
    const sw = w / stripes;
    for (let i = 0; i < stripes; i++) {
      const gr = g.createLinearGradient(i * sw, 0, (i + 1) * sw, 0);
      if (i % 2 === 0) {
        gr.addColorStop(0, '#ba1b2b');
        gr.addColorStop(0.5, '#ea2e40');
        gr.addColorStop(1, '#b51828');
      } else {
        gr.addColorStop(0, '#ebd8bc');
        gr.addColorStop(0.5, '#fff8eb');
        gr.addColorStop(1, '#e8d4b5');
      }
      g.fillStyle = gr;
      g.fillRect(i * sw, 0, sw + 1, h);
    }
    // Warm midway spotlight glow.
    const spot = g.createRadialGradient(w * 0.5, h * 0.44, w * 0.06, w * 0.5, h * 0.5, w * 0.72);
    spot.addColorStop(0, 'rgba(255,244,196,0.22)');
    spot.addColorStop(0.65, 'rgba(255,214,140,0.04)');
    spot.addColorStop(1, 'rgba(38,8,18,0.44)');
    g.fillStyle = spot;
    g.fillRect(0, 0, w, h);

    // Subtle fabric seam stitching lines.
    g.strokeStyle = 'rgba(70,20,24,0.12)';
    g.lineWidth = 2;
    for (let i = 1; i < stripes; i++) {
      g.beginPath();
      g.moveTo(i * sw, 0);
      g.lineTo(i * sw, h);
      g.stroke();
    }
  });
}

// Warm lacquered honey-oak wood grain for the 45° stage deck.
export function oakDeckTex() {
  return makeTex(512, 512, (g, w, h) => {
    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#c87e3c');
    bg.addColorStop(0.5, '#d9934c');
    bg.addColorStop(1, '#b86d2e');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);

    // Horizontal plank joints & wood grain ribbons.
    const planks = 6;
    const ph = h / planks;
    for (let p = 0; p < planks; p++) {
      const y0 = p * ph;
      g.fillStyle = p % 2 === 0 ? 'rgba(255,228,176,0.10)' : 'rgba(90,38,10,0.08)';
      g.fillRect(0, y0, w, ph);

      for (let i = 0; i < 16; i++) {
        g.strokeStyle = i % 3 === 0 ? 'rgba(105,48,14,0.16)' : 'rgba(255,232,188,0.12)';
        g.lineWidth = 1.5 + (i % 3);
        g.beginPath();
        const yy = y0 + ((i + 0.5) / 16) * ph;
        for (let x = 0; x <= w; x += 24) {
          const wave = Math.sin(x * 0.018 + p * 2.1 + i * 0.7) * 3.5;
          if (x === 0) g.moveTo(x, yy + wave);
          else g.lineTo(x, yy + wave);
        }
        g.stroke();
      }
      g.fillStyle = 'rgba(68,26,8,0.28)';
      g.fillRect(0, y0, w, 2.5);
    }
  });
}

// Red-and-cream diagonal barber pole texture for booth pillars.
export function barberPoleTex() {
  return makeTex(256, 256, (g, w, h) => {
    g.fillStyle = '#fff5e2';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#e5283a';
    const step = 64;
    for (let i = -h; i < w + h; i += step) {
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i + step * 0.48, 0);
      g.lineTo(i + step * 0.48 - h, h);
      g.lineTo(i - h, h);
      g.closePath();
      g.fill();
    }
    // Thin gold accent ribbon beside each stripe.
    g.strokeStyle = '#f2be3d';
    g.lineWidth = 4;
    for (let i = -h; i < w + h; i += step) {
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i - h, h);
      g.stroke();
    }
  }, { repeatX: 1, repeatY: 2.5 });
}

// Red-and-cream carnival apron stripes with gold trim border.
export function apronTex() {
  return makeTex(512, 256, (g, w, h) => {
    const n = 8;
    const sw = w / n;
    for (let i = 0; i < n; i++) {
      g.fillStyle = i % 2 === 0 ? '#dd2436' : '#fff6e4';
      g.fillRect(i * sw, 0, sw + 1, h);
    }
    g.fillStyle = '#f4c23e';
    g.fillRect(0, 0, w, 16);
    g.fillRect(0, h - 16, w, 16);
    g.fillStyle = '#8a1422';
    g.fillRect(0, 16, w, 5);
  });
}

// Scalloped red-and-cream awning valance with golden braided rim.
export function valanceTex() {
  return makeTex(512, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const sc = 8;
    const r = w / (sc * 2);
    for (let i = 0; i < sc; i++) {
      const cx = i * 2 * r + r;
      g.fillStyle = i % 2 === 0 ? '#e5293b' : '#fff7e8';
      g.beginPath();
      g.rect(i * 2 * r, 0, 2 * r + 0.5, h * 0.58);
      g.arc(cx, h * 0.58, r, 0, Math.PI);
      g.fill();

      g.strokeStyle = '#ffd24a';
      g.lineWidth = 6;
      g.beginPath();
      g.arc(cx, h * 0.58, r - 3, 0, Math.PI);
      g.stroke();
    }
  });
}

// Soft radial glow sprite for marquee bulbs & combo halos (additive).
export function softGlowTex() {
  return makeTex(128, 128, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w * 0.49);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.35, 'rgba(255,244,196,0.55)');
    gr.addColorStop(1, 'rgba(255,220,120,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  });
}

// Crisp comic impact ring texture for slap rim flashes.
export function comicRingTex() {
  return makeTex(128, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.strokeStyle = '#ffffff';
    g.lineWidth = 14;
    g.beginPath();
    g.arc(w / 2, h / 2, w * 0.39, 0, Math.PI * 2);
    g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.45)';
    g.lineWidth = 6;
    g.beginPath();
    g.arc(w / 2, h / 2, w * 0.46, 0, Math.PI * 2);
    g.stroke();
  });
}

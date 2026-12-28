// Procedural handcrafted carnival textures and sculpted geometries for Can Tumble.
// Zero external asset downloads, zero shadow maps, zero transmission.
import {
  CanvasTexture, SRGBColorSpace, RepeatWrapping,
  LatheGeometry, ExtrudeGeometry, Shape, Vector2,
} from 'three';

export function makeTex(w, h, draw, repeat = false) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) {
    t.wrapS = RepeatWrapping;
    t.wrapT = RepeatWrapping;
  }
  return t;
}

export function drawStar(g, cx, cy, rOut, rIn, points = 5) {
  g.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / points;
    const r = i % 2 ? rIn : rOut;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.closePath();
}

export function roundedRectShape(w, h, r) {
  const hw = w / 2, hh = h / 2, cr = Math.min(r, hw * 0.4, hh * 0.4);
  const s = new Shape();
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

// ---- Sculpted geometries ----

// Rolled-rim tin can body (with beaded top/bottom lip & subtle recessed lid).
export function createCanRimGeometry(r, h) {
  const hh = h / 2;
  const bead = r * 0.085;
  const lip = h * 0.07;
  const pts = [
    new Vector2(0.0005, -hh + bead * 0.45),
    new Vector2(r * 0.84, -hh + bead * 0.45),
    new Vector2(r * 0.96, -hh),
    new Vector2(r + bead, -hh + bead * 0.6),
    new Vector2(r + bead * 0.9, -hh + lip),
    new Vector2(r * 0.975, -hh + lip + bead * 0.4),
    new Vector2(r * 0.975, hh - lip - bead * 0.4),
    new Vector2(r + bead * 0.9, hh - lip),
    new Vector2(r + bead, hh - bead * 0.6),
    new Vector2(r * 0.96, hh),
    new Vector2(r * 0.84, hh - bead * 0.55),
    new Vector2(r * 0.58, hh - bead * 0.65),
    new Vector2(0.0005, hh - bead * 0.55),
  ];
  return new LatheGeometry(pts, 20);
}

// Slightly proud cylindrical label sleeve wrapping the middle of a normal tin can,
// so the silver metallic rims never get darkened or tinted by instanceColor.
export function createCanLabelGeometry(r, h) {
  const hh = h / 2;
  const top = hh * 0.77;
  const rr = r * 1.012;
  const ridge = r * 0.022;
  const pts = [
    new Vector2(rr * 0.985, -top),
    new Vector2(rr, -top + h * 0.04),
    new Vector2(rr - ridge, -top + h * 0.08),
    new Vector2(rr, -top + h * 0.12),
    new Vector2(rr, top - h * 0.12),
    new Vector2(rr - ridge, top - h * 0.08),
    new Vector2(rr, top - h * 0.04),
    new Vector2(rr * 0.985, top),
  ];
  return new LatheGeometry(pts, 20);
}

// Chunky reinforced heavy can silhouette with thick flanged iron bands.
export function createHeavyCanGeometry(r, h) {
  const hh = h / 2;
  const rr = r * 1.045;
  const band = r * 0.11;
  const pts = [
    new Vector2(0.0005, -hh + 0.002),
    new Vector2(rr * 0.92, -hh),
    new Vector2(rr + band, -hh + 0.004),
    new Vector2(rr + band, -hh + h * 0.15),
    new Vector2(rr, -hh + h * 0.17),
    new Vector2(rr, hh - h * 0.17),
    new Vector2(rr + band, hh - h * 0.15),
    new Vector2(rr + band, hh - 0.004),
    new Vector2(rr * 0.92, hh),
    new Vector2(rr * 0.78, hh - 0.004),
    new Vector2(0.0005, hh - 0.004),
  ];
  return new LatheGeometry(pts, 20);
}

// Crisp 3D 5-point star badge for Gold Star cans and confetti sparkles.
export function createStarBadgeGeometry(rOut, rIn, depth) {
  const s = new Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 ? rIn : rOut;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  s.closePath();
  const geo = new ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: rOut * 0.06, bevelThickness: depth * 0.3, bevelSegments: 1 });
  geo.center();
  return geo;
}

// ---- Handcrafted procedural textures ----

// Warm striped carnival tent canvas with cloth weave, stitched seams,
// wainscoting wood dado on lower back wall, and warm overhead spotlight pool.
export function tentBackTex() {
  return makeTex(512, 512, (g, w, h) => {
    const stripes = 10, sw = w / stripes;
    const dadoY = Math.round(h * 0.66);

    // Upper striped tent canvas.
    for (let i = 0; i < stripes; i++) {
      const x = i * sw;
      const isRed = i % 2 === 0;
      const sg = g.createLinearGradient(x, 0, x + sw, 0);
      if (isRed) {
        sg.addColorStop(0, '#b81d2c');
        sg.addColorStop(0.5, '#e0283b');
        sg.addColorStop(1, '#b01826');
      } else {
        sg.addColorStop(0, '#ead8bc');
        sg.addColorStop(0.5, '#fff6e6');
        sg.addColorStop(1, '#e6d3b5');
      }
      g.fillStyle = sg;
      g.fillRect(x, 0, sw + 1, dadoY);

      // Subtle vertical canvas seam line.
      g.fillStyle = 'rgba(45,10,12,0.16)';
      g.fillRect(x, 0, 2, dadoY);
    }

    // Subtle fabric weave lines.
    g.fillStyle = 'rgba(255,245,220,0.04)';
    for (let y = 0; y < dadoY; y += 6) g.fillRect(0, y, w, 2);

    // Lower warm carnival wooden wainscot paneling behind the shelf.
    const wg = g.createLinearGradient(0, dadoY, 0, h);
    wg.addColorStop(0, '#783f1d');
    wg.addColorStop(0.12, '#623115');
    wg.addColorStop(1, '#2b1308');
    g.fillStyle = wg;
    g.fillRect(0, dadoY, w, h - dadoY);

    // Vertical beadboard grooves + warm gold trim molding along dado rail.
    g.fillStyle = 'rgba(20,6,2,0.35)';
    for (let x = 0; x < w; x += 24) g.fillRect(x, dadoY + 12, 3, h - dadoY);
    g.fillStyle = '#e8b038';
    g.fillRect(0, dadoY - 4, w, 10);
    g.fillStyle = '#995c10';
    g.fillRect(0, dadoY + 6, w, 4);

    // Warm golden overhead boardwalk spotlight pool focused on center stage!
    const spot = g.createRadialGradient(w * 0.5, h * 0.36, 20, w * 0.5, h * 0.42, w * 0.62);
    spot.addColorStop(0, 'rgba(255,244,200,0.22)');
    spot.addColorStop(0.52, 'rgba(255,220,150,0.03)');
    spot.addColorStop(1, 'rgba(28,6,14,0.48)');
    g.fillStyle = spot;
    g.fillRect(0, 0, w, h);

    // Deep vignette under the awning overhang.
    const topShade = g.createLinearGradient(0, 0, 0, h * 0.2);
    topShade.addColorStop(0, 'rgba(24,5,10,0.52)');
    topShade.addColorStop(1, 'rgba(24,5,10,0)');
    g.fillStyle = topShade;
    g.fillRect(0, 0, w, h * 0.2);
  });
}

export function tentSideTex() {
  return makeTex(256, 256, (g, w, h) => {
    const stripes = 6, sw = w / stripes;
    for (let i = 0; i < stripes; i++) {
      g.fillStyle = i % 2 === 0 ? '#c41d2e' : '#f7ead4';
      g.fillRect(i * sw, 0, sw + 1, h);
      g.fillStyle = 'rgba(40,8,10,0.14)';
      g.fillRect(i * sw, 0, 2, h);
    }
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, 'rgba(25,5,10,0.42)');
    gr.addColorStop(0.4, 'rgba(255,235,190,0.05)');
    gr.addColorStop(1, 'rgba(20,6,12,0.58)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  });
}

// Rich lacquered oak/walnut planks with bevel grooves and warm highlight sheen.
export function plankWoodTex(base = '#c87e3b', dark = '#8f4d1a', hi = '#e5a45c', planks = 4) {
  return makeTex(512, 256, (g, w, h) => {
    const ph = h / planks;
    for (let p = 0; p < planks; p++) {
      const y0 = p * ph;
      const pg = g.createLinearGradient(0, y0, 0, y0 + ph);
      pg.addColorStop(0, hi);
      pg.addColorStop(0.18, base);
      pg.addColorStop(0.85, base);
      pg.addColorStop(1, dark);
      g.fillStyle = pg;
      g.fillRect(0, y0, w, ph);

      // Soft organic grain streaks.
      for (let i = 0; i < 12; i++) {
        const gy = y0 + ((i + 0.5) / 12) * ph;
        g.fillStyle = i % 2 === 0 ? 'rgba(90,40,10,0.14)' : 'rgba(255,230,185,0.11)';
        g.fillRect(0, gy, w, 1.5 + (i % 3));
      }
      // Crisp plank seam shadow.
      g.fillStyle = 'rgba(42,18,6,0.48)';
      g.fillRect(0, y0 + ph - 3, w, 3);
      g.fillStyle = 'rgba(255,232,190,0.22)';
      g.fillRect(0, y0, w, 2);
    }
  }, true);
}

// Plush diamond-tufted crimson carnival velvet for the ball trough bed.
export function tuftedVelvetTex() {
  return makeTex(256, 128, (g, w, h) => {
    const bg = g.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w * 0.65);
    bg.addColorStop(0, '#a31b30');
    bg.addColorStop(1, '#5e0c19');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);

    g.strokeStyle = 'rgba(40,4,10,0.45)';
    g.lineWidth = 2;
    const step = 32;
    for (let x = -h; x < w + h; x += step) {
      g.beginPath(); g.moveTo(x, 0); g.lineTo(x + h, h); g.stroke();
      g.beginPath(); g.moveTo(x + h, 0); g.lineTo(x, h); g.stroke();
    }
    // Little gold velvet tuft buttons at diamond intersections.
    g.fillStyle = '#e8b84a';
    for (let y = step / 2; y < h; y += step) {
      for (let x = step / 2; x < w; x += step) {
        g.beginPath(); g.arc(x, y, 2.6, 0, Math.PI * 2); g.fill();
      }
    }
  });
}

// Red-and-cream carnival counter apron with brass trim studs.
export function counterApronTex() {
  return makeTex(512, 256, (g, w, h) => {
    const stripes = 12, sw = w / stripes;
    for (let i = 0; i < stripes; i++) {
      g.fillStyle = i % 2 === 0 ? '#d92235' : '#fff5e4';
      g.fillRect(i * sw, 0, sw + 1, h);
    }
    // Top gold molding + under-counter lip shadow.
    g.fillStyle = 'rgba(30,8,8,0.42)';
    g.fillRect(0, 0, w, 24);
    g.fillStyle = '#f2be42';
    g.fillRect(0, 22, w, 12);
    g.fillStyle = '#996012';
    g.fillRect(0, 34, w, 4);
    // Bottom gold rail.
    g.fillStyle = '#f2be42';
    g.fillRect(0, h - 18, w, 12);
    // Brass rivets along top trim.
    g.fillStyle = '#fff3b8';
    for (let i = 0; i < 12; i++) {
      g.beginPath();
      g.arc((i + 0.5) * sw, 28, 3.2, 0, Math.PI * 2);
      g.fill();
    }
  });
}

// Barber-pole diagonal stripes for the framed booth corner columns.
export function barberPoleTex() {
  return makeTex(128, 256, (g, w, h) => {
    g.fillStyle = '#fff5e6';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#d92235';
    for (let y = -w; y < h + w; y += 44) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(w, y + 36);
      g.lineTo(w, y + 58);
      g.lineTo(0, y + 22);
      g.closePath();
      g.fill();
    }
    // Gold pinstripe along stripe edges.
    g.strokeStyle = '#f0ba3e';
    g.lineWidth = 2;
    for (let y = -w; y < h + w; y += 44) {
      g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + 36); g.stroke();
    }
  }, true);
}

// Scalloped red-and-cream carnival awning valance with gold braided tassels.
export function scallopedValanceTex() {
  return makeTex(512, 160, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const scallops = 10, sw = w / scallops, r = sw / 2;
    for (let i = 0; i < scallops; i++) {
      const x = i * sw;
      const sg = g.createLinearGradient(x, 0, x, h);
      if (i % 2 === 0) {
        sg.addColorStop(0, '#c2182a');
        sg.addColorStop(0.6, '#e82a3e');
        sg.addColorStop(1, '#b81425');
      } else {
        sg.addColorStop(0, '#eedec3');
        sg.addColorStop(0.6, '#fff8eb');
        sg.addColorStop(1, '#e6d3b4');
      }
      g.fillStyle = sg;
      g.beginPath();
      g.rect(x, 0, sw + 0.6, h - r - 8);
      g.arc(x + r, h - r - 8, r, 0, Math.PI);
      g.fill();

      // Subtle cloth fold shading between scallops.
      g.fillStyle = 'rgba(35,8,12,0.18)';
      g.fillRect(x, 0, 2, h - r - 8);
    }
    // Gold braided trim + tiny golden fringe scallops.
    g.strokeStyle = '#ffd24a';
    g.lineWidth = 7;
    for (let i = 0; i < scallops; i++) {
      const cx = i * sw + r;
      g.beginPath();
      g.arc(cx, h - r - 8, r - 3.5, 0, Math.PI);
      g.stroke();
      // Little gold tassel drop at the lowest point of each scallop.
      g.fillStyle = '#ffcb38';
      g.beginPath();
      g.arc(cx, h - 5, 4.5, 0, Math.PI * 2);
      g.fill();
    }
  });
}

// Brushed silver tinplate texture for can rims & lids.
export function brushedTinTex() {
  return makeTex(128, 128, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#eef2f6');
    gr.addColorStop(0.5, '#cdd5df');
    gr.addColorStop(1, '#e5ebf2');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,0.22)';
    for (let y = 0; y < h; y += 5) g.fillRect(0, y, w, 1.5);
  });
}

// Vintage circus-tin label (white-tinted via instanceColor, paired with untinted silver rims!).
export function vintageCanLabelTex() {
  return makeTex(256, 256, (g, w, h) => {
    // Rich bright tintable base with subtle vertical cylinder highlight.
    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#f2f2f2');
    bg.addColorStop(0.5, '#ffffff');
    bg.addColorStop(1, '#e4e4e4');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);

    // Classic horizontal pinstripe borders top & bottom.
    g.fillStyle = 'rgba(0,0,0,0.22)';
    g.fillRect(0, 14, w, 6);
    g.fillRect(0, h - 20, w, 6);
    g.fillStyle = 'rgba(255,255,255,0.9)';
    g.fillRect(0, 22, w, 5);
    g.fillRect(0, h - 27, w, 5);

    // Bold cream-white carnival belly band with diamond trim.
    g.fillStyle = 'rgba(255,255,255,0.88)';
    g.fillRect(0, h * 0.30, w, h * 0.40);
    g.fillStyle = 'rgba(0,0,0,0.16)';
    g.fillRect(0, h * 0.30, w, 5);
    g.fillRect(0, h * 0.70 - 5, w, 5);

    // Three vintage circus star medallions around the can.
    for (let i = 0; i < 3; i++) {
      const cx = (i + 0.5) * (w / 3);
      g.fillStyle = 'rgba(0,0,0,0.16)';
      g.beginPath(); g.arc(cx, h * 0.5, 31, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.95)';
      g.beginPath(); g.arc(cx, h * 0.5, 25, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(0,0,0,0.28)';
      drawStar(g, cx, h * 0.5, 19, 8.5);
      g.fill();
    }
  });
}

// Gleaming 24k brushed gold sunburst texture for Gold Star cans.
export function goldStarCanTex() {
  return makeTex(256, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#fff9d1');
    gr.addColorStop(0.14, '#ffd038');
    gr.addColorStop(0.35, '#fff099');
    gr.addColorStop(0.55, '#f5b312');
    gr.addColorStop(0.84, '#ffda4d');
    gr.addColorStop(1, '#fff6c4');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);

    // Warm golden sunburst rays around waist.
    g.fillStyle = 'rgba(255,252,225,0.34)';
    for (let i = 0; i < 16; i++) {
      if (i % 2 === 0) g.fillRect((i / 16) * w, 30, w / 16, h - 60);
    }
    // Rim grooves.
    g.fillStyle = '#a86400';
    g.fillRect(0, 24, w, 5);
    g.fillRect(0, h - 29, w, 5);

    // Crisp gleaming white-and-gold stars.
    for (let i = 0; i < 3; i++) {
      const cx = (i + 0.5) * (w / 3);
      g.fillStyle = '#ffffff';
      g.strokeStyle = '#b56a00';
      g.lineWidth = 4;
      drawStar(g, cx, h * 0.5, 34, 15);
      g.fill();
      g.stroke();
    }
  });
}

// Heavy reinforced industrial steel + black-and-amber hazard enamel texture.
export function heavyStripedCanTex() {
  return makeTex(256, 256, (g, w, h) => {
    // Gunmetal iron bands top & bottom.
    const iron = g.createLinearGradient(0, 0, 0, 42);
    iron.addColorStop(0, '#626d7d');
    iron.addColorStop(0.5, '#3b424f');
    iron.addColorStop(1, '#232830');
    g.fillStyle = iron;
    g.fillRect(0, 0, w, 42);
    g.fillRect(0, h - 42, w, 42);

    // Bold diagonal black & golden-amber hazard enamel.
    g.save();
    g.beginPath();
    g.rect(0, 42, w, h - 84);
    g.clip();
    g.fillStyle = '#f8be14';
    g.fillRect(0, 42, w, h - 84);
    g.fillStyle = '#1f252e';
    for (let x = -h; x < w + h; x += 46) {
      g.beginPath();
      g.moveTo(x, 42);
      g.lineTo(x + 23, 42);
      g.lineTo(x + 23 - 96, h - 42);
      g.lineTo(x - 96, h - 42);
      g.closePath();
      g.fill();
    }
    g.restore();

    // Raised steel rivets around top & bottom collars.
    for (let i = 0; i < 10; i++) {
      const rx = (i + 0.5) * (w / 10);
      for (const ry of [21, h - 21]) {
        g.fillStyle = '#181c24';
        g.beginPath(); g.arc(rx + 1, ry + 1, 5, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#b4c0cf';
        g.beginPath(); g.arc(rx, ry, 4.2, 0, Math.PI * 2); g.fill();
      }
    }
  });
}

// Crisp stitched leather/canvas striped carnival ball texture in true bright
// cream-white + vivid color (never darkened by instanceColor!).
export function carnivalBallTex(hexColor) {
  const col = `#${hexColor.toString(16).padStart(6, '0')}`;
  return makeTex(256, 128, (g, w, h) => {
    const panels = 6, pw = w / panels;
    for (let i = 0; i < panels; i++) {
      const x = i * pw;
      const isColor = i % 2 === 0;
      g.fillStyle = isColor ? col : '#fff8eb';
      g.fillRect(x, 0, pw + 1, h);

      // Subtle leather panel seam & stitching dashes.
      g.fillStyle = 'rgba(40,14,14,0.22)';
      g.fillRect(x, 0, 2, h);
      g.strokeStyle = isColor ? 'rgba(255,248,235,0.45)' : 'rgba(110,60,40,0.25)';
      g.lineWidth = 1.5;
      g.setLineDash([4, 4]);
      g.beginPath();
      g.moveTo(x + 5, 16); g.lineTo(x + 5, h - 16);
      g.moveTo(x + pw - 5, 16); g.lineTo(x + pw - 5, h - 16);
      g.stroke();
      g.setLineDash([]);
    }

    // Gold-trimmed cream equatorial band + bright white/gold stars on the colored panels!
    g.fillStyle = '#fffaf0';
    g.fillRect(0, h * 0.455, w, h * 0.09);
    g.fillStyle = '#f2be38';
    g.fillRect(0, h * 0.44, w, 3);
    g.fillRect(0, h * 0.545, w, 3);

    // Polar leather cap medallions.
    g.fillStyle = '#f2be38';
    g.fillRect(0, 0, w, 15);
    g.fillRect(0, h - 15, w, 15);
    g.fillStyle = '#fff6df';
    g.fillRect(0, 0, w, 9);
    g.fillRect(0, h - 9, w, 9);
  });
}

// Soft radial contact shadow (baked alpha gradient, zero shadow maps!).
export function contactShadowTex() {
  return makeTex(64, 64, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w * 0.48);
    gr.addColorStop(0, 'rgba(22, 8, 4, 0.58)');
    gr.addColorStop(0.62, 'rgba(22, 8, 4, 0.24)');
    gr.addColorStop(1, 'rgba(22, 8, 4, 0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  });
}

// Soft radial additive glow halo for marquee bulbs, streak lights, and gold cans.
export function softGlowTex() {
  return makeTex(64, 64, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w * 0.48);
    gr.addColorStop(0, 'rgba(255, 250, 220, 1)');
    gr.addColorStop(0.35, 'rgba(255, 220, 130, 0.42)');
    gr.addColorStop(1, 'rgba(255, 180, 60, 0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  });
}

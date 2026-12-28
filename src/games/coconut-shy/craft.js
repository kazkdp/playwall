// Handcrafted procedural carnival textures and sculpted geometries for Coconut Shy.
// Zero external asset downloads, zero shadow maps, zero transmission.
import {
  CanvasTexture, SRGBColorSpace, RepeatWrapping,
  LatheGeometry, SphereGeometry, ExtrudeGeometry, Shape, Vector2,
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

// ---- Sculpted Geometries ----

// Sturdy turned-wood carnival post topped with a shallow cup (origin at cup bottom seat, y = 0).
export function createPostGeometry(postR, cupR, stemH) {
  const pts = [
    new Vector2(0.001, -stemH),
    new Vector2(postR * 1.65, -stemH),
    new Vector2(postR * 1.65, -stemH + 0.018),
    new Vector2(postR * 1.32, -stemH + 0.032),
    new Vector2(postR * 1.08, -stemH + 0.052),
    new Vector2(postR * 0.94, -stemH * 0.62),
    // Decorative turned-wood bead ring midway up the shaft.
    new Vector2(postR * 1.24, -stemH * 0.56),
    new Vector2(postR * 0.92, -stemH * 0.50),
    new Vector2(postR * 0.88, -0.056),
    // Narrow neck flaring smoothly into the shallow wooden cup.
    new Vector2(postR * 1.15, -0.042),
    new Vector2(postR * 0.82, -0.028),
    new Vector2(cupR * 0.86, -0.014),
    new Vector2(cupR * 1.06, 0.004),
    new Vector2(cupR * 1.04, 0.015),
    new Vector2(cupR * 0.92, 0.016),
    new Vector2(cupR * 0.72, 0.002),
    new Vector2(0.001, -0.003),
  ];
  return new LatheGeometry(pts, 18);
}

// Chunky slightly-ovoid fuzzy coconut mesh with subtle organic contour.
export function createCoconutGeometry(r) {
  const geo = new SphereGeometry(r, 20, 16);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const yn = y / r;
    // Slight egg-like coconut silhouette (rounder belly, subtly tapered top).
    const taper = 1.0 - 0.06 * yn - 0.04 * yn * yn;
    const ridge = 1.0 + 0.022 * Math.sin(Math.atan2(x, z) * 3.0) * (1 - yn * yn);
    x *= taper * ridge;
    z *= taper * ridge;
    y *= 1.08;
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

// Bright domed carnival tin helmet with flared brim & brass top finial.
export function createHelmetGeometry(cocoR) {
  const hr = cocoR * 1.08;
  const pts = [
    new Vector2(hr * 0.88, 0.004),
    new Vector2(hr * 1.24, -0.006),
    new Vector2(hr * 1.27, 0.004),
    new Vector2(hr * 1.04, 0.015),
    new Vector2(hr * 1.02, hr * 0.34),
    new Vector2(hr * 0.88, hr * 0.64),
    new Vector2(hr * 0.56, hr * 0.86),
    new Vector2(hr * 0.22, hr * 0.96),
    // Cute tin finial button on top.
    new Vector2(hr * 0.14, hr * 0.99),
    new Vector2(hr * 0.17, hr * 1.08),
    new Vector2(0.001, hr * 1.13),
  ];
  return new LatheGeometry(pts, 20);
}

// Tiny 3D royal gold crown sitting atop the Golden Crown Coconut.
export function createCrownGeometry(cocoR) {
  const cr = cocoR * 0.54;
  const ch = cocoR * 0.44;
  const pts = [
    new Vector2(cr * 0.84, 0),
    new Vector2(cr * 0.94, 0),
    new Vector2(cr * 1.02, ch * 0.32),
    new Vector2(cr * 1.12, ch * 0.92),
    new Vector2(cr * 0.98, ch * 0.98),
    new Vector2(cr * 0.84, ch * 0.46),
    new Vector2(cr * 0.72, ch * 0.12),
    new Vector2(0.001, ch * 0.08),
  ];
  const geo = new LatheGeometry(pts, 10);
  // Carve 5 distinct royal crown points along the upper rim!
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y > ch * 0.48) {
      const a = Math.atan2(pos.getZ(i), pos.getX(i));
      const peak = 0.5 + 0.5 * Math.cos(a * 5);
      pos.setY(i, ch * 0.48 + (y - ch * 0.48) * (0.42 + 0.78 * peak));
    }
  }
  geo.computeVertexNormals();
  return geo;
}

// Crisp 3D 5-point star for golden fireworks & spark bursts.
export function createStarGeometry(rOut, rIn, depth) {
  const s = new Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 ? rIn : rOut;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  s.closePath();
  const geo = new ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelSize: rOut * 0.05,
    bevelThickness: depth * 0.25,
    bevelSegments: 1,
  });
  geo.center();
  return geo;
}

// ---- Handcrafted Procedural Textures ----

// Taut bright red-and-white striped carnival canvas back curtain with woven texture
// and warm boardwalk spotlight pool (vertex-rippled when hit by a ball!).
export function curtainTex() {
  return makeTex(512, 512, (g, w, h) => {
    const stripes = 10, sw = w / stripes;
    for (let i = 0; i < stripes; i++) {
      const x = i * sw;
      const isRed = i % 2 === 0;
      const sg = g.createLinearGradient(x, 0, x + sw, 0);
      if (isRed) {
        sg.addColorStop(0, '#ba1b2c');
        sg.addColorStop(0.5, '#e82b3e');
        sg.addColorStop(1, '#b21726');
      } else {
        sg.addColorStop(0, '#ecdbc0');
        sg.addColorStop(0.5, '#fff8eb');
        sg.addColorStop(1, '#e6d4b7');
      }
      g.fillStyle = sg;
      g.fillRect(x, 0, sw + 1, h);

      // Subtle vertical canvas seam & slight cloth pleat shadow.
      g.fillStyle = 'rgba(42,10,12,0.18)';
      g.fillRect(x, 0, 2.5, h);
    }

    // Crisp horizontal woven canvas threads.
    g.fillStyle = 'rgba(255,246,225,0.055)';
    for (let y = 0; y < h; y += 5) g.fillRect(0, y, w, 1.5);

    // Subtle heavy canvas bottom hem & gold carnival braid near the gutter.
    const hemY = Math.round(h * 0.84);
    g.fillStyle = 'rgba(45,10,12,0.28)';
    g.fillRect(0, hemY, w, h - hemY);
    g.fillStyle = '#efc042';
    g.fillRect(0, hemY - 3, w, 6);

    // Warm overhead boardwalk spotlight focused on the 5-coconut firing lane.
    const spot = g.createRadialGradient(w * 0.5, h * 0.44, 24, w * 0.5, h * 0.46, w * 0.64);
    spot.addColorStop(0, 'rgba(255,248,215,0.22)');
    spot.addColorStop(0.55, 'rgba(255,220,150,0.02)');
    spot.addColorStop(1, 'rgba(26,5,12,0.44)');
    g.fillStyle = spot;
    g.fillRect(0, 0, w, h);

    // Top awning overhang shadow.
    const topShade = g.createLinearGradient(0, 0, 0, h * 0.18);
    topShade.addColorStop(0, 'rgba(24,5,10,0.50)');
    topShade.addColorStop(1, 'rgba(24,5,10,0)');
    g.fillStyle = topShade;
    g.fillRect(0, 0, w, h * 0.18);
  });
}

export function sideWallTex() {
  return makeTex(256, 256, (g, w, h) => {
    const stripes = 6, sw = w / stripes;
    for (let i = 0; i < stripes; i++) {
      g.fillStyle = i % 2 === 0 ? '#c81e30' : '#f9eed9';
      g.fillRect(i * sw, 0, sw + 1, h);
      g.fillStyle = 'rgba(40,8,10,0.15)';
      g.fillRect(i * sw, 0, 2, h);
    }
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, 'rgba(25,5,10,0.40)');
    gr.addColorStop(0.45, 'rgba(255,235,190,0.05)');
    gr.addColorStop(1, 'rgba(20,6,12,0.56)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  });
}

export function scallopedValanceTex() {
  return makeTex(512, 160, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const scallops = 10, sw = w / scallops, r = sw / 2;
    for (let i = 0; i < scallops; i++) {
      const x = i * sw;
      const sg = g.createLinearGradient(x, 0, x, h);
      if (i % 2 === 0) {
        sg.addColorStop(0, '#c2182a');
        sg.addColorStop(0.6, '#ec2d42');
        sg.addColorStop(1, '#b81425');
      } else {
        sg.addColorStop(0, '#efe0c5');
        sg.addColorStop(0.6, '#fff9ee');
        sg.addColorStop(1, '#e7d5b6');
      }
      g.fillStyle = sg;
      g.beginPath();
      g.rect(x, 0, sw + 0.6, h - r - 8);
      g.arc(x + r, h - r - 8, r, 0, Math.PI);
      g.fill();
      g.fillStyle = 'rgba(35,8,12,0.16)';
      g.fillRect(x, 0, 2, h - r - 8);
    }
    g.strokeStyle = '#ffd44c';
    g.lineWidth = 7;
    for (let i = 0; i < scallops; i++) {
      const cx = i * sw + r;
      g.beginPath();
      g.arc(cx, h - r - 8, r - 3.5, 0, Math.PI);
      g.stroke();
      g.fillStyle = '#ffcb38';
      g.beginPath();
      g.arc(cx, h - 5, 4.5, 0, Math.PI * 2);
      g.fill();
    }
  });
}

export function barberPoleTex() {
  return makeTex(128, 256, (g, w, h) => {
    g.fillStyle = '#fff6e8';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#dc2236';
    for (let y = -w; y < h + w; y += 44) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(w, y + 36);
      g.lineTo(w, y + 58);
      g.lineTo(0, y + 22);
      g.closePath();
      g.fill();
    }
    g.strokeStyle = '#f2bc3f';
    g.lineWidth = 2;
    for (let y = -w; y < h + w; y += 44) {
      g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + 36); g.stroke();
    }
  }, true);
}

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

      for (let i = 0; i < 12; i++) {
        const gy = y0 + ((i + 0.5) / 12) * ph;
        g.fillStyle = i % 2 === 0 ? 'rgba(90,40,10,0.14)' : 'rgba(255,230,185,0.11)';
        g.fillRect(0, gy, w, 1.5 + (i % 3));
      }
      g.fillStyle = 'rgba(42,18,6,0.48)';
      g.fillRect(0, y0 + ph - 3, w, 3);
      g.fillStyle = 'rgba(255,232,190,0.22)';
      g.fillRect(0, y0, w, 2);
    }
  }, true);
}

export function counterApronTex() {
  return makeTex(512, 256, (g, w, h) => {
    const stripes = 12, sw = w / stripes;
    for (let i = 0; i < stripes; i++) {
      g.fillStyle = i % 2 === 0 ? '#dc2235' : '#fff6e6';
      g.fillRect(i * sw, 0, sw + 1, h);
    }
    g.fillStyle = 'rgba(30,8,8,0.40)';
    g.fillRect(0, 0, w, 24);
    g.fillStyle = '#f4c042';
    g.fillRect(0, 22, w, 12);
    g.fillStyle = '#996012';
    g.fillRect(0, 34, w, 4);
    g.fillStyle = '#f4c042';
    g.fillRect(0, h - 18, w, 12);
    g.fillStyle = '#fff3b8';
    for (let i = 0; i < 12; i++) {
      g.beginPath();
      g.arc((i + 0.5) * sw, 28, 3.2, 0, Math.PI * 2);
      g.fill();
    }
  });
}

// Turned-wood post texture with rich warm honey-walnut lathe rings.
export function turnedWoodTex() {
  return makeTex(128, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, 0);
    gr.addColorStop(0, '#965624');
    gr.addColorStop(0.35, '#c9813f');
    gr.addColorStop(0.7, '#b26b2d');
    gr.addColorStop(1, '#85491b');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);

    // Subtle vertical wood grain + lathe groove accents.
    for (let i = 0; i < 16; i++) {
      const x = (i / 16) * w;
      g.fillStyle = i % 2 === 0 ? 'rgba(62,24,6,0.16)' : 'rgba(255,224,172,0.12)';
      g.fillRect(x, 0, 2.5, h);
    }
    // Red & gold carnival painted collar rings near top of post.
    g.fillStyle = '#d92436';
    g.fillRect(0, h * 0.16, w, h * 0.05);
    g.fillStyle = '#f2c03d';
    g.fillRect(0, h * 0.21, w, h * 0.025);
    g.fillStyle = '#f2c03d';
    g.fillRect(0, h * 0.145, w, h * 0.015);
  });
}

// Chunky tan wooden throwing ball texture: warm turned maple/birch grain rings.
export function woodenBallTex() {
  return makeTex(256, 128, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#e8c48c');
    gr.addColorStop(0.22, '#ddb172');
    gr.addColorStop(0.5, '#efcfa0');
    gr.addColorStop(0.78, '#d4a362');
    gr.addColorStop(1, '#c48f4d');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);

    // Concentric organic woodgrain waves around the turned sphere.
    g.lineWidth = 2;
    for (let i = 0; i < 18; i++) {
      const y0 = (i / 18) * h;
      g.strokeStyle = i % 2 === 0 ? 'rgba(130,72,24,0.22)' : 'rgba(255,244,218,0.20)';
      g.beginPath();
      for (let x = 0; x <= w; x += 8) {
        const y = y0 + Math.sin(x * 0.05 + i * 0.7) * 4.5 + Math.cos(x * 0.12 - i) * 2;
        if (x === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.stroke();
    }

    // Classic carnival red-band stripe around the wooden ball's equator so spin pops in air!
    g.fillStyle = 'rgba(214,38,52,0.82)';
    g.fillRect(0, h * 0.455, w, h * 0.09);
    g.fillStyle = '#7a3e14';
    g.fillRect(0, h * 0.45, w, 2);
    g.fillRect(0, h * 0.545, w, 2);
  });
}

// Fuzzy brown coconut husk with rich fibrous coir strokes and natural shading.
export function coconutHuskTex() {
  return makeTex(256, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#8a5229');
    gr.addColorStop(0.35, '#72411e');
    gr.addColorStop(0.75, '#592f14');
    gr.addColorStop(1, '#3e1e0b');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);

    // Layered coir husk hair strokes (deterministic pseudo-random so crisp & repeatable).
    let s = 42;
    const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 0x100000000; };
    for (let i = 0; i < 650; i++) {
      const x = rnd() * w;
      const y = rnd() * h;
      const len = 10 + rnd() * 24;
      const ang = Math.PI * 0.5 + (rnd() - 0.5) * 0.55;
      const tone = rnd();
      g.strokeStyle = tone > 0.66
        ? 'rgba(196,136,78,0.45)'
        : tone > 0.32
          ? 'rgba(54,24,8,0.45)'
          : 'rgba(148,92,46,0.38)';
      g.lineWidth = 1.2 + rnd() * 1.8;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      g.stroke();
    }

    // Subtle warm patch on the front face so cartoon eyes pop crisply!
    const face = g.createRadialGradient(w * 0.25, h * 0.48, 8, w * 0.25, h * 0.48, 66);
    face.addColorStop(0, 'rgba(176,114,62,0.32)');
    face.addColorStop(1, 'rgba(176,114,62,0)');
    g.fillStyle = face;
    g.fillRect(0, 0, w, h);

    // Classic three dark coconut dimples near the back/crown.
    const dimples = [[w * 0.74, h * 0.36], [w * 0.80, h * 0.44], [w * 0.70, h * 0.45]];
    for (const [dx, dy] of dimples) {
      g.fillStyle = 'rgba(34,14,4,0.65)';
      g.beginPath();
      g.ellipse(dx, dy, 9, 12, 0.2, 0, Math.PI * 2);
      g.fill();
    }
  });
}

// Gleaming 24k shimmering golden coconut husk texture.
export function goldCoconutTex() {
  return makeTex(256, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#fff7bd');
    gr.addColorStop(0.28, '#ffd43b');
    gr.addColorStop(0.58, '#f5b014');
    gr.addColorStop(0.84, '#ffda4d');
    gr.addColorStop(1, '#c97e0a');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);

    // Shimmering brushed golden coir fiber highlights.
    let s = 99;
    const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 0x100000000; };
    for (let i = 0; i < 420; i++) {
      const x = rnd() * w;
      const y = rnd() * h;
      const len = 10 + rnd() * 20;
      g.strokeStyle = rnd() > 0.45 ? 'rgba(255,253,225,0.48)' : 'rgba(180,104,6,0.30)';
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (rnd() - 0.5) * 6, y + len);
      g.stroke();
    }
  });
}

// Bright red-and-white / cobalt-and-gold striped tin helmet texture with rivets.
export function helmetTex() {
  return makeTex(256, 128, (g, w, h) => {
    const stripes = 8, sw = w / stripes;
    for (let i = 0; i < stripes; i++) {
      g.fillStyle = i % 2 === 0 ? '#1b85f5' : '#fff8e8';
      g.fillRect(i * sw, 0, sw + 1, h);
    }
    // Bright carnival red brim & gold trim collar.
    g.fillStyle = '#e62638';
    g.fillRect(0, 0, w, 26);
    g.fillStyle = '#ffd23f';
    g.fillRect(0, 24, w, 10);
    // Metallic rim rivets.
    g.fillStyle = '#fff5c8';
    for (let i = 0; i < 12; i++) {
      g.beginPath();
      g.arc((i + 0.5) * (w / 12), 29, 3.2, 0, Math.PI * 2);
      g.fill();
    }
    // Top brass button sheen.
    g.fillStyle = '#ffd23f';
    g.fillRect(0, h - 18, w, 18);
  });
}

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

export function softGlowTex() {
  return makeTex(64, 64, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w * 0.48);
    gr.addColorStop(0, 'rgba(255, 250, 220, 1)');
    gr.addColorStop(0.35, 'rgba(255, 220, 130, 0.44)');
    gr.addColorStop(1, 'rgba(255, 180, 60, 0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  });
}

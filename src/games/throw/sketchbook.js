// Open sketchbook wall for Throw! (replaces the old pencil book.js, portal tear.js,
// and floating HUD board).
// - Displays varied-size sketched outlines of all creatures on the current spread.
// - Creatures peel physically off their outline into 3D paper flight (no pencil, no portal),
//   either in gentle waves or immediately when poked by hand on the page!
// - Returning coloured creatures stamp back onto their outline with rich duo-tone
//   watercolour washes and procedural species patterns (matching their 3D markings).
// - Handwritten page score (got / total), page number, and generous 3:00 timer are
//   drawn right on the sketchbook page itself.
// - Completing a page flips a real 3D paper sheet across the gutter to the next spread.
import {
  Group, Mesh, InstancedMesh, PlaneGeometry, MeshBasicMaterial, MeshStandardMaterial,
  CanvasTexture, SRGBColorSpace, DoubleSide, DynamicDrawUsage, Object3D, Color,
} from '@iwsdk/core';
import { rand, clamp01, easeOutBack, sfx, RAINBOW, animateSpillIn } from '../kit.js';
import { OUTLINES, accentColorFor, isPaperAnimal } from './paper-roster.js';
import { createLivingPage } from './living-page.js';
import { firstPageVisitors, visitorArt, drawVisitorInk } from './paper-trial.js';
import { splatCanvases } from './splash.js';

export const PEEL_T = 0.42;

const css = c => '#' + new Color(c).getHexString();

// In the same coordinates as each four-part sketch. Clip a single drawing
// against each painted section so small folds keep the player's own hue.
const heroMarks = {
  dragon: 'M-1 -.42L-.26 -.18 .26 .23 .72 .32 1 .2 M-1 -.3L-.29 -.06 .24 .35 .74 .46',
  phoenix: 'M-.96 -.36L-.58 -.22 -.77 -.1 -.3 -.25 -.4 -.04 .06 .02 .1 .27 .28 .16 .38 .43 .55 .23 .78 .35',
  owl: 'M-.78 .78Q-.56 .17 -.94 -.35 M-.63 .7Q-.4 .2 -.78 -.32 M.78 .78Q.56 .17 .94 -.35 M.63 .7Q.4 .2 .78 -.32 M-.27 .54L0 .29 .27 .54',
  hammerhead: 'M-1 -.38L-.34 -.18 .34 .18 1 .22 M.18 .05L.29 .43 M.29 .05L.4 .43 M.4 .05L.51 .43',
  wolf: 'M.28 .5L.46 -.12 M.4 .5L.58 -.12 M-.78 .4L-.68 -.2 M-.5 -.58H.4',
  trex: 'M-.85 .18L-.69 -.04 -.61 .16 -.43 -.1 -.36 .16 -.14 .04 .01 .43 .12 .26 .24 .61 .42 .46 .58 .79 M.52 .53L1 .6 M-.48 -.64H.2',
  turtle: 'M0 .43L.2 .3V.07L0 -.06 -.2 .07V.3Z M0 -.06V-.3L.21 -.44 .42 -.32 M0 -.3L-.21 -.44 -.42 -.32 M-.2 .07L-.42 -.05 M.2 .07L.42 -.05 M-.63 .72L-.48 -.02 M.63 .72L.48 -.02',
};

function drawHeroMarks(g, kind, r) {
  g.scale(r,-r);
  g.lineWidth = .048;
  g.lineJoin = 'round';
  g.strokeStyle = g.fillStyle = 'rgba(255,252,232,.68)';
  if (kind === 'whale') {
    for (const [x,y] of [[-.68,-.27],[-.32,-.05],[0,.1],[.32,.15],[.68,.19]]) {
      g.save();
      g.translate(x,y);
      g.fill(new Path2D('M0 .13L.028 .028 .12 0 .028 -.028 0 -.13 -.028 -.028 -.12 0 -.028 .028Z'));
      g.restore();
    }
  } else if (kind === 'koi') {
    for (let i=-3; i<=4; i++) {
      const x = i*.15;
      for (const y of [-.12,.08,.28]) {
        g.beginPath(); g.arc(x, .44*x+y, .105, .55*Math.PI, 1.45*Math.PI); g.stroke();
      }
    }
  } else if (heroMarks[kind]) {
    g.stroke(new Path2D(heroMarks[kind]));
  }
}

// Species-specific 2D markings clipped inside the painted silhouette (px coords, +y down, r radius)
function drawSpeciesMarkings(g, kind, r, accCss) {
  if (visitorArt[kind]) return drawVisitorInk(g, visitorArt[kind], r);
  g.fillStyle = accCss;
  g.strokeStyle = accCss;
  g.globalAlpha = 0.86;
  if (kind === 'plane') {
    // Nose dart + wingtip racing stripes
    g.beginPath(); g.arc(r * 0.82, 0, r * 0.28, 0, Math.PI * 2); g.fill();
    g.lineWidth = Math.max(2, r * 0.09);
    g.beginPath();
    g.moveTo(-r * 0.85, -r * 0.45); g.lineTo(-r * 0.15, -r * 0.18);
    g.moveTo(-r * 0.78, r * 0.42); g.lineTo(-r * 0.15, r * 0.16);
    g.stroke();
  } else if (kind === 'butterfly') {
    // Wingtip margins + twin Monarch eyespots + hindwing crescents
    for (const sx of [-1, 1]) {
      g.beginPath(); g.arc(sx * r * 0.82, -r * 0.42, r * 0.26, 0, Math.PI * 2); g.fill();
      g.lineWidth = Math.max(1.8, r * 0.065);
      g.beginPath(); g.arc(sx * r * 0.48, -r * 0.34, r * 0.16, 0, Math.PI * 2); g.stroke();
      g.beginPath();
      g.arc(sx*r*.34,r*.42,r*.1,0,Math.PI);
      g.lineWidth = .056*r; g.stroke();
    }
  } else if (kind === 'crane') {
    // Chiyogami diagonal wing stripes + bright crown/beak
    g.beginPath(); g.arc(r * 0.06, -r * 0.78, r * 0.26, 0, Math.PI * 2); g.fill();
    g.lineWidth = Math.max(1.8, r * 0.065);
    for (let k = -2; k <= 2; k++) {
      g.beginPath();
      g.moveTo(-r * 0.9, -r * 0.25 + k * r * 0.16);
      g.lineTo(r * 0.95, -r * 0.65 + k * r * 0.16);
      g.stroke();
    }
  } else if (kind === 'manta') {
    // Paired crests follow the same swept folds as the moving ray.
    for (const sx of [-1,1]) {
      for (const offset of [0,.14]) {
        g.lineWidth = r*(offset ? .038 : .075);
        g.beginPath();
        g.moveTo(0,(-.25+offset)*r);
        g.lineTo(sx*.84*r,(.018+offset)*r);
        g.stroke();
      }
      g.beginPath();
      g.moveTo(sx*.74*r,-.28*r);
      g.lineTo(sx*1.04*r,0);
      g.lineTo(sx*.74*r,.28*r);
      g.fill();
    }
  } else if (kind === 'bat') {
    // Ear tips + scalloped wing-rib crescents
    for (const sx of [-1, 1]) {
      g.beginPath(); g.arc(sx * r * 0.18, -r * 0.46, r * 0.14, 0, Math.PI * 2); g.fill();
      g.lineWidth = Math.max(1.8, r * 0.06);
      g.beginPath(); g.arc(sx * r * 0.56, 0, r * 0.28, -Math.PI * 0.7, Math.PI * 0.5); g.stroke();
    }
  } else if (kind === 'dragonfly') {
    // Ringed needle abdomen + stained-glass wingtip bars
    g.lineWidth = Math.max(2, r * 0.07);
    for (let y = 0.10; y <= 0.85; y += 0.18) {
      g.beginPath(); g.moveTo(-r * 0.14, y * r); g.lineTo(r * 0.14, y * r); g.stroke();
    }
    for (const sx of [-1, 1]) {
      g.fillRect(sx > 0 ? r * 0.68 : -r * 0.96, -r * 0.55, r * 0.28, r * 0.78);
    }
  } else if (kind === 'jellyfish') {
    // Alternating pleated lampshade wedges
    for (const ux of [-0.48, -0.14, 0.18, 0.50]) {
      g.beginPath();
      g.moveTo(0, -r * 0.88);
      g.lineTo((ux - 0.13) * r, -r * 0.10);
      g.lineTo((ux + 0.13) * r, -r * 0.10);
      g.closePath();
      g.fill();
    }
  } else if (kind === 'pterodactyl') {
    // Prehistoric crest blaze + double wingtip warpaint
    g.beginPath(); g.arc(0, -r * 0.56, r * 0.22, 0, Math.PI * 2); g.fill();
    for (const sx of [-1, 1]) {
      g.beginPath(); g.arc(sx * r * 0.88, r * 0.02, r * 0.24, 0, Math.PI * 2); g.fill();
    }
  } else if (kind === 'shuriken') {
    // Opposing two-tone pinwheel quadrants + center star
    g.fillRect(0, -r, r, r);
    g.fillRect(-r, 0, r, r);
    g.fillStyle = '#fffdf6';
    g.beginPath(); g.arc(0, 0, r * 0.18, 0, Math.PI * 2); g.fill();
  } else if (kind === 'hummingbird') {
    // Shining throat patch + wingtip
    g.beginPath(); g.arc(r * 0.30, r * 0.02, r * 0.16, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(-r * 0.30, -r * 0.80, r * 0.14, 0, Math.PI * 2); g.fill();
  } else if (kind === 'bee') {
    // Bold body bands
    for (const x of [0.46, 0.12, -0.22, -0.56]) g.fillRect(x * r - r * 0.08, -r * 0.42, r * 0.16, r * 0.84);
  } else if (kind === 'flyingfish' || kind === 'tropicbird') {
    g.lineWidth = r*.064;
    for (const side of [-1,1]) {
      g.beginPath();
      if (kind === 'flyingfish') {
        g.moveTo(-r*.48,side*r*.34); g.lineTo(r*.12,side*r*.66);
        g.moveTo(-r*.7,0); g.lineTo(r*.82,0);
      } else {
        g.moveTo(side*r*.45,-r*.5); g.lineTo(side*r*.67,r*.15);
        g.moveTo(side*r*.106,r*.52); g.lineTo(side*r*.12,r*.85);
      }
      g.stroke();
    }
  } else if (kind === 'goldfish') {
    // Overlapping scales and striped fan tail
    for (const [ux, uy] of [[0.30, 0.12], [0.06, -0.06], [0.30, -0.16], [0.06, 0.20]]) {
      g.lineWidth = r*.04;
      g.beginPath(); g.arc(ux*r,uy*r,r*.11,.54*Math.PI,1.46*Math.PI); g.stroke();
    }
    g.lineWidth = Math.max(1.8, r * 0.06);
    for (const uy of [-0.40, 0, 0.40]) { g.beginPath(); g.moveTo(-r * 0.50, 0); g.lineTo(-r * 0.86, uy * r); g.stroke(); }
  } else if (kind === 'wolfPup') {
    // Wolf ear/neck ruff + fluffy tail-tip blaze
    g.beginPath(); g.arc(r * 0.56, -r * 0.42, r * 0.22, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(-r * 0.84, -r * 0.14, r * 0.20, 0, Math.PI * 2); g.fill();
  }
  g.globalAlpha = 1;
}

const faceDots = {
  goldfish: [[.59,.1]], flyingfish: [[.66,.04]], tropicbird: [[.055,.45],[-.055,.45]],
  hummingbird: [[.31,.15]], bee: [[.6,.09]], wolfPup: [[.67,.41]],
  trex: [[.65,.64]], wolf: [[.65,.39]], turtle: [[.085,.64],[-.085,.64]],
  dragon: [[.79,.26]], phoenix: [[.8,.27]], owl: [[.108,.39],[-.108,.39]],
  hammerhead: [[.85,.32]], whale: [[.71,.11]], koi: [[.78,.16]],
};

// Draw one creature outline/fill onto any 2D context centered at (cx, cy) with radius `r` (px) and `rot` (rad)
export function drawCreatureArt(g, kind, cx, cy, r, rot, {
  mode = 'on_page', colors = null, rainbow = false, sectionColors = null, sectionRainbow = null,
} = {}) {
  const art = OUTLINES[kind] ?? visitorArt[kind] ?? OUTLINES.plane;
  g.save();
  g.translate(cx, cy);
  g.rotate(rot);
  const trace = pts => {
    g.beginPath();
    pts.forEach(([x, y], i) => {
      const px = x * r, py = -y * r;
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    });
  };
  const polys = art.sections ?? [...(art.fill ?? []), ...(art.extra ?? [])];

  if (mode === 'on_page') {
    // Folded cream paper cutout sitting on aged parchment with dark sepia ink outline
    g.save();
    g.shadowColor = 'rgba(36, 22, 10, 0.36)';
    g.shadowBlur = Math.max(4, r * 0.18);
    g.shadowOffsetX = r * 0.05;
    g.shadowOffsetY = r * 0.065;
    g.fillStyle = '#efe3cb';
    for (const p of polys) { trace(p); g.closePath(); g.fill(); }
    g.restore();
    g.strokeStyle = 'rgba(50, 34, 20, 0.88)';
    g.lineWidth = Math.max(1.8, r * 0.032);
    g.lineJoin = 'round'; g.lineCap = 'round';
    for (const p of polys) { trace(p); g.closePath(); g.stroke(); }
    g.strokeStyle = 'rgba(68, 46, 26, 0.44)';
    g.lineWidth = Math.max(1.1, r * 0.019);
    for (const c of art.creases ?? []) { trace(c); g.stroke(); }
  } else if (mode === 'out') {
    // Creature has peeled off: leave a faint vintage sepia dotted outline on the parchment
    g.strokeStyle = 'rgba(54, 36, 20, 0.48)';
    g.lineWidth = Math.max(1.5, r * 0.026);
    g.lineJoin = 'round'; g.lineCap = 'round';
    g.setLineDash([Math.max(4, r * 0.09), Math.max(3, r * 0.06)]);
    for (const p of polys) { trace(p); g.closePath(); g.stroke(); }
    g.setLineDash([]);
    g.strokeStyle = 'rgba(58, 40, 24, 0.22)';
    g.lineWidth = Math.max(1.0, r * 0.015);
    for (const c of art.creases ?? []) { trace(c); g.stroke(); }
  } else if (mode === 'colored') {
    // Returned in full patterned duo-tone watercolour!
    const mainCol = colors?.[0] ?? 0xff4081;
    const animal = isPaperAnimal(kind) || kind === 'wolfPup';
    const accCol = animal ? new Color(mainCol).lerp(new Color(0xfffaed),.52).getHex() : accentColorFor(mainCol);
    // Soft watercolour paper bloom underneath
    g.save();
    g.shadowColor = css(mainCol);
    g.shadowBlur = Math.max(6, r * 0.22);
    g.globalAlpha = 0.28;
    g.fillStyle = css(mainCol);
    for (const p of polys) { trace(p); g.closePath(); g.fill(); }
    g.restore();

    if (art.sections && sectionColors) {
      art.sections.forEach((p, idx) => {
        const col = sectionColors[idx] ?? mainCol;
        g.save();
        trace(p); g.closePath(); g.clip();
        if (sectionRainbow?.[idx]) {
          const grad = g.createLinearGradient(-r,-r*.6,r,r*.6);
          RAINBOW.forEach((c,i) => grad.addColorStop(i/(RAINBOW.length-1),css(c)));
          g.fillStyle = grad;
        } else {
          g.fillStyle = css(col);
        }
        g.globalAlpha = .95;
        g.fillRect(-r * 1.2, -r * 1.2, r * 2.4, r * 2.4);
        drawHeroMarks(g,kind,r);
        g.restore();
      });
    } else if (rainbow) {
      const grad = g.createLinearGradient(-r, -r * 0.6, r, r * 0.6);
      RAINBOW.forEach((c, i) => grad.addColorStop(i / (RAINBOW.length - 1), css(c)));
      g.save();
      g.beginPath();
      for (const p of polys) {
        p.forEach(([x, y], i) => { if (i === 0) g.moveTo(x * r, -y * r); else g.lineTo(x * r, -y * r); });
        g.closePath();
      }
      g.clip();
      g.fillStyle = grad;
      g.globalAlpha = 0.90;
      g.fillRect(-r * 1.2, -r * 1.2, r * 2.4, r * 2.4);
      drawSpeciesMarkings(g, kind, r, '#ffffff');
      g.restore();
    } else {
      g.save();
      g.beginPath();
      for (const p of polys) {
        p.forEach(([x, y], i) => { if (i === 0) g.moveTo(x * r, -y * r); else g.lineTo(x * r, -y * r); });
        g.closePath();
      }
      g.clip();
      const grad = g.createLinearGradient(-r * 0.8, -r * 0.8, r * 0.8, r * 0.8);
      grad.addColorStop(0, css(mainCol));
      if (animal) grad.addColorStop(.52, css(mainCol));
      grad.addColorStop(1, animal ? css(new Color(mainCol).multiplyScalar(.42)) : css(mainCol));
      g.fillStyle = grad;
      g.globalAlpha = 0.90;
      g.fillRect(-r * 1.2, -r * 1.2, r * 2.4, r * 2.4);
      drawSpeciesMarkings(g, kind, r, css(accCol));
      // Paper crease highlight wash
      g.fillStyle = animal ? 'rgba(255,255,255,0.045)' : 'rgba(255,255,255,0.16)';
      if (polys[0]) { trace(polys[0]); g.closePath(); g.fill(); }
      g.restore();
    }
    // Jellyfish coloured trailing ribbons
    if (kind === 'jellyfish') {
      g.strokeStyle = css(rainbow ? 0xffd43b : accCol);
      g.lineWidth = Math.max(2.2, r * 0.05);
      g.lineCap = 'round';
      for (const c of (art.creases ?? []).slice(5)) { trace(c); g.stroke(); }
    }
    // Delicate illuminated gold-leaf rim + crisp dark ink outline & fold lines
    g.strokeStyle = 'rgba(246, 206, 98, 0.88)';
    g.lineWidth = Math.max(3.6, r * 0.064);
    g.lineJoin = 'round'; g.lineCap = 'round';
    for (const p of polys) { trace(p); g.closePath(); g.stroke(); }
    g.strokeStyle = 'rgba(34, 30, 46, 0.92)';
    g.lineWidth = Math.max(2.0, r * 0.036);
    for (const p of polys) { trace(p); g.closePath(); g.stroke(); }
    g.strokeStyle = 'rgba(34, 30, 46, 0.38)';
    g.lineWidth = Math.max(1.2, r * 0.022);
    for (const c of art.creases ?? []) { trace(c); g.stroke(); }
  }
  if (mode !== 'out' && faceDots[kind]) {
    g.lineWidth = Math.max(.7,r*.018);
    g.strokeStyle = '#fff2cf';
    g.fillStyle = '#191528';
    for (const [x,y] of faceDots[kind]) {
      g.beginPath(); g.arc(x*r,-y*r,Math.max(1.2,.038*r),0,Math.PI*2); g.fill(); g.stroke();
    }
  }
  g.restore();
}

export function createSketchbook({ PW, PH, group, free }) {
  const PX = 1024, PY = Math.round(PX * PH / PW);

  // Layer 1: authentic aged leather-bound antique storybook spread (warm dark parchment so bright origami pops!)
  const baseCanvas = document.createElement('canvas');
  baseCanvas.width = PX; baseCanvas.height = PY;
  const bg = baseCanvas.getContext('2d');
  function drawBasePaper() {
    const gx = PX / 2;
    const padX = Math.round(PX * 0.018), padY = Math.round(PY * 0.024);

    // 1. Dark embossed antique leather cover peeking around the book edges
    const cov = bg.createLinearGradient(0, 0, PX, PY);
    cov.addColorStop(0, '#3e2718');
    cov.addColorStop(0.5, '#2c1a0f');
    cov.addColorStop(1, '#3b2415');
    bg.fillStyle = cov;
    bg.fillRect(0, 0, PX, PY);

    // Subtle antique gold cover edge trim
    bg.strokeStyle = 'rgba(184, 146, 82, 0.38)';
    bg.lineWidth = 2;
    bg.strokeRect(5, 5, PX - 10, PY - 10);

    // 2. Warm aged tea-stained parchment pages (rich ochre/sepia, NOT glaring white!)
    const gr = bg.createRadialGradient(gx, PY * 0.48, 30, gx, PY * 0.5, PX * 0.64);
    gr.addColorStop(0, '#ccb082');
    gr.addColorStop(0.58, '#b99766');
    gr.addColorStop(1, '#8c6940');
    bg.fillStyle = gr;
    bg.fillRect(padX, padY, PX - padX * 2, PY - padY * 2);

    // Subtle darkened edge burn around the page perimeter
    const topBurn = bg.createLinearGradient(0, padY, 0, padY + PY * 0.14);
    topBurn.addColorStop(0, 'rgba(64, 40, 18, 0.34)');
    topBurn.addColorStop(1, 'rgba(64, 40, 18, 0)');
    bg.fillStyle = topBurn;
    bg.fillRect(padX, padY, PX - padX * 2, PY * 0.14);
    const botBurn = bg.createLinearGradient(0, PY - padY, 0, PY - padY - PY * 0.16);
    botBurn.addColorStop(0, 'rgba(58, 36, 16, 0.38)');
    botBurn.addColorStop(1, 'rgba(58, 36, 16, 0)');
    bg.fillStyle = botBurn;
    bg.fillRect(padX, PY - padY - PY * 0.16, PX - padX * 2, PY * 0.16);

    // 3. Deterministic paper fibers, foxing speckles & subtle tea-stain watermarks
    let seed = 4242;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 18; i++) {
      const sx = padX + rnd() * (PX - padX * 2);
      const sy = padY + rnd() * (PY - padY * 2);
      const sr = 24 + rnd() * 68;
      const st = bg.createRadialGradient(sx, sy, sr * 0.15, sx, sy, sr);
      st.addColorStop(0, `rgba(92, 60, 26, ${0.03 + rnd() * 0.045})`);
      st.addColorStop(1, 'rgba(92, 60, 26, 0)');
      bg.fillStyle = st;
      bg.beginPath(); bg.arc(sx, sy, sr, 0, Math.PI * 2); bg.fill();
    }
    for (let i = 0; i < 1600; i++) {
      const x = padX + rnd() * (PX - padX * 2), y = padY + rnd() * (PY - padY * 2);
      const a = rnd() * Math.PI, l = 3 + rnd() * 12;
      bg.strokeStyle = `rgba(${rnd() < 0.65 ? '86,58,28' : '232,208,168'},${0.05 + rnd() * 0.07})`;
      bg.lineWidth = 0.6 + rnd() * 0.9;
      bg.beginPath(); bg.moveTo(x, y); bg.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); bg.stroke();
    }
    for (let i = 0; i < 2800; i++) {
      const dark = rnd() < 0.72;
      bg.fillStyle = dark
        ? `rgba(74, 46, 20, ${0.04 + rnd() * 0.08})`
        : `rgba(235, 212, 175, ${0.03 + rnd() * 0.05})`;
      const s = 1 + rnd() * 1.8;
      bg.fillRect(padX + rnd() * (PX - padX * 2), padY + rnd() * (PY - padY * 2), s, s);
    }

    // 4. Faint antique double-ruled ink border + corner flourishes & compass watermark inside each page
    bg.strokeStyle = 'rgba(72, 46, 22, 0.24)';
    bg.lineWidth = 1.6;
    const m = 24;
    const lpX = padX + m, rpX = gx + m * 0.9, pW = gx - padX - m * 1.9, pH = PY - (padY + m) * 2;
    bg.strokeRect(lpX, padY + m, pW, pH);
    bg.strokeRect(rpX, padY + m, pW, pH);
    bg.strokeStyle = 'rgba(72, 46, 22, 0.13)';
    bg.lineWidth = 1.0;
    bg.strokeRect(lpX + 5, padY + m + 5, pW - 10, pH - 10);
    bg.strokeRect(rpX + 5, padY + m + 5, pW - 10, pH - 10);
    // Ornamental corner brackets & tiny diamond finials
    bg.strokeStyle = 'rgba(72, 46, 22, 0.30)';
    bg.lineWidth = 1.5;
    for (const bx of [lpX, rpX]) {
      for (const [cx, cy, dx, dy] of [
        [bx, padY + m, 1, 1], [bx + pW, padY + m, -1, 1],
        [bx, padY + m + pH, 1, -1], [bx + pW, padY + m + pH, -1, -1],
      ]) {
        bg.beginPath();
        bg.moveTo(cx + dx * 2, cy + dy * 18);
        bg.quadraticCurveTo(cx + dx * 6, cy + dy * 6, cx + dx * 18, cy + dy * 2);
        bg.stroke();
        bg.fillStyle = 'rgba(72, 46, 22, 0.28)';
        bg.beginPath(); bg.arc(cx + dx * 10, cy + dy * 10, 2.2, 0, Math.PI * 2); bg.fill();
      }
    }
    // Ultra-faint compass-rose watermark in the bottom-left parchment corner
    const wmx = lpX + 64, wmy = padY + m + pH - 64, wmr = 32;
    bg.save();
    bg.strokeStyle = 'rgba(72, 46, 22, 0.12)';
    bg.lineWidth = 1.2;
    bg.beginPath(); bg.arc(wmx, wmy, wmr, 0, Math.PI * 2); bg.stroke();
    bg.beginPath(); bg.arc(wmx, wmy, wmr * 0.72, 0, Math.PI * 2); bg.stroke();
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const r0 = k % 2 ? wmr * 0.65 : wmr * 1.05;
      bg.beginPath(); bg.moveTo(wmx, wmy); bg.lineTo(wmx + Math.cos(a) * r0, wmy + Math.sin(a) * r0); bg.stroke();
    }
    bg.restore();

    // 5. Deep curved spine gutter & stitched binding thread
    const gut = bg.createLinearGradient(gx - PX * 0.095, 0, gx + PX * 0.095, 0);
    gut.addColorStop(0, 'rgba(42, 24, 10, 0)');
    gut.addColorStop(0.38, 'rgba(42, 24, 10, 0.22)');
    gut.addColorStop(0.5, 'rgba(26, 14, 6, 0.56)');
    gut.addColorStop(0.62, 'rgba(42, 24, 10, 0.22)');
    gut.addColorStop(1, 'rgba(42, 24, 10, 0)');
    bg.fillStyle = gut;
    bg.fillRect(gx - PX * 0.095, padY, PX * 0.19, PY - padY * 2);
    bg.strokeStyle = 'rgba(32, 18, 8, 0.55)';
    bg.lineWidth = 2;
    bg.beginPath(); bg.moveTo(gx, padY); bg.lineTo(gx, PY - padY); bg.stroke();
    // Binding linen stitches along the spine
    bg.strokeStyle = 'rgba(225, 200, 158, 0.45)';
    bg.lineWidth = 1.6;
    for (let k = 1; k <= 5; k++) {
      const sy = padY + (PY - padY * 2) * (k / 6);
      bg.beginPath(); bg.moveTo(gx - 5, sy); bg.lineTo(gx + 5, sy); bg.stroke();
    }

    // 6. Stacked yellowed page edges on left & right
    for (const side of [0, 1]) {
      for (let i = 0; i < 6; i++) {
        const x = side ? PX - padX + 1 - i * 3.0 : padX - 1 + i * 3.0;
        bg.strokeStyle = `rgba(58, 36, 16, ${0.34 - i * 0.04})`;
        bg.lineWidth = 1.2;
        bg.beginPath(); bg.moveTo(x, padY + 4 + i * 2); bg.lineTo(x, PY - padY - 4 - i * 2); bg.stroke();
      }
    }

    // 7. Curved page tops/bottoms
    bg.strokeStyle = 'rgba(58, 36, 16, 0.30)';
    bg.lineWidth = 2;
    for (const y of [padY + 2, PY - padY - 2]) {
      bg.beginPath();
      bg.moveTo(padX, y);
      bg.quadraticCurveTo(gx * 0.5, y + (y < PY / 2 ? 6 : -6), gx, y);
      bg.quadraticCurveTo(gx * 1.5, y + (y < PY / 2 ? 6 : -6), PX - padX, y);
      bg.stroke();
    }

    // 8. Aged burgundy-crimson silk bookmark ribbon with gold trim
    bg.fillStyle = '#7e1d2b';
    bg.beginPath();
    bg.moveTo(gx + 5, padY); bg.lineTo(gx + 21, padY);
    bg.quadraticCurveTo(gx + 31, PY * 0.19, gx + 42, PY * 0.27);
    bg.lineTo(gx + 34, PY * 0.29); bg.lineTo(gx + 28, PY * 0.26);
    bg.quadraticCurveTo(gx + 16, PY * 0.18, gx + 5, padY);
    bg.fill();
    bg.strokeStyle = 'rgba(218, 178, 96, 0.45)';
    bg.lineWidth = 1.2;
    bg.stroke();
  }
  drawBasePaper();

  // Layer 2: missed-ball paint splats (cleared on each page turn)
  const splatCanvas = document.createElement('canvas');
  splatCanvas.width = PX; splatCanvas.height = PY;
  const sg = splatCanvas.getContext('2d');

  // Composite canvas shown on the wall mesh
  const wallCanvas = document.createElement('canvas');
  wallCanvas.width = PX; wallCanvas.height = PY;
  const wg = wallCanvas.getContext('2d');
  const wallTex = new CanvasTexture(wallCanvas);
  wallTex.colorSpace = SRGBColorSpace;
  wallTex.anisotropy = 8;
  const backdrop = new Mesh(new PlaneGeometry(PW, PH), new MeshBasicMaterial({ map: wallTex, toneMapped: false }));
  backdrop.position.z = .001;
  group.add(backdrop);

  const tint = document.createElement('canvas');
  tint.width = tint.height = 128;
  const tg2 = tint.getContext('2d');
  const inWall = (x, y) => Math.abs(x) < PW / 2 && Math.abs(y) < PH / 2;

  let slots = [];
  let livingPage = null;
  let hud = { page: 1, got: 0, total: 0, timeLeft: 180, started: false, over: false, complete: false };
  let lastHudKey = '';
  let dirty = true;

  function toPx(x, y) {
    return [(x / PW + 0.5) * PX, (0.5 - y / PH) * PY];
  }

  function paintSplat(x, y, color, sx, sy, rot, shape) {
    if (!inWall(x, y)) return false;
    tg2.globalCompositeOperation = 'source-over';
    tg2.clearRect(0, 0, 128, 128);
    tg2.drawImage(splatCanvases()[shape % 4], 0, 0);
    tg2.globalCompositeOperation = 'source-in';
    tg2.fillStyle = css(color);
    tg2.fillRect(0, 0, 128, 128);
    const [px, py] = toPx(x, y), k = PX / PW;
    sg.save();
    sg.translate(px, py);
    sg.rotate(-rot);
    sg.drawImage(tint, -sx * k / 2, -sy * k / 2, sx * k, sy * k);
    sg.restore();
    dirty = true;
    return true;
  }

  function paintDot(x, y, color, r) {
    const [px, py] = toPx(x, y), k = PX / PW;
    sg.fillStyle = css(color);
    sg.beginPath();
    sg.arc(px, py, Math.max(1, r * k), 0, Math.PI * 2);
    sg.fill();
    dirty = true;
  }

  function paintDrip(x, y0, y1, color, w) {
    const [px, p0] = toPx(x, y0), [, p1] = toPx(x, y1), k = PX / PW;
    sg.strokeStyle = css(color);
    sg.lineCap = 'round';
    sg.lineWidth = Math.max(2, w * k * .45);
    sg.beginPath(); sg.moveTo(px, p0); sg.lineTo(px, p1); sg.stroke();
    sg.fillStyle = css(color);
    sg.beginPath(); sg.arc(px, p1, Math.max(2, w * k * .38), 0, Math.PI * 2); gFill(sg);
    dirty = true;
  }
  function gFill(g) { g.fill(); }

  // Find an unpeeled slot on the page when the player pokes/touches the sketchbook
  function slotAt(x, y, pad = 0.03) {
    let best = null, bd = 99;
    for (const s of slots) {
      if (s.state !== 'on_page') continue;
      const d = Math.hypot(x - s.x, y - s.y);
      if (d <= s.r * 1.15 + pad && d < bd) { bd = d; best = s; }
    }
    return best;
  }

  const toRoman = n => {
    const vals = [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
    let r = '', x = Math.max(1, Math.floor(n));
    for (const [v, s] of vals) while (x >= v) { r += s; x -= v; }
    return r;
  };

  function drawHandwrittenHud() {
    const scale = Math.min(PX / 1024, PY / 600);
    const padX = 52 * scale, padY = 40 * scale;
    wg.save();
    wg.fillStyle = 'rgba(54, 34, 16, 0.80)';
    wg.font = `italic bold ${Math.round(30 * scale)}px Georgia, "Palatino Linotype", serif`;
    wg.textAlign = 'left'; wg.textBaseline = 'top';
    wg.fillText(toRoman(hud.page), padX, padY);
    wg.strokeStyle = 'rgba(68, 44, 22, 0.38)';
    wg.lineWidth = 1.8 * scale;
    wg.beginPath();
    wg.moveTo(padX - 4, padY + 34 * scale);
    wg.quadraticCurveTo(padX + 26 * scale, padY + 37 * scale, padX + 58 * scale, padY + 33 * scale);
    wg.stroke();

    const rx = PX - padX;
    const sec = Math.max(0, Math.ceil(hud.timeLeft));
    const minStr = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

    wg.fillStyle = 'rgba(196, 166, 120, 0.72)';
    wg.beginPath();
    wg.roundRect(rx - 178 * scale, padY - 10 * scale, 186 * scale, 108 * scale, 12 * scale);
    wg.fill();
    wg.strokeStyle = 'rgba(66, 42, 20, 0.45)';
    wg.lineWidth = 2 * scale;
    wg.stroke();

    wg.textAlign = 'right'; wg.textBaseline = 'top';
    wg.fillStyle = hud.complete ? '#8e1b35' : '#2e1d10';
    wg.font = `bold ${Math.round(46 * scale)}px Georgia, "Palatino Linotype", serif`;
    wg.fillText(`${hud.got} / ${hud.total}`, rx - 10 * scale, padY - 2 * scale);

    wg.strokeStyle = hud.complete ? '#8e1b35' : 'rgba(62, 40, 20, 0.55)';
    wg.lineWidth = 2.2 * scale;
    wg.beginPath();
    wg.moveTo(rx - 156 * scale, padY + 50 * scale);
    wg.quadraticCurveTo(rx - 86 * scale, padY + 55 * scale, rx - 12 * scale, padY + 49 * scale);
    wg.stroke();

    if (hud.over && !hud.complete) {
      const ax = rx - 52 * scale, ay = padY + 74 * scale, ar = 15 * scale;
      wg.strokeStyle = '#255c8a'; wg.lineWidth = 4 * scale; wg.lineCap = 'round';
      wg.beginPath(); wg.arc(ax, ay, ar, -Math.PI * 0.15, Math.PI * 1.45); wg.stroke();
      wg.fillStyle = '#255c8a';
      wg.beginPath(); wg.moveTo(ax + 3 * scale, ay - ar - 7 * scale); wg.lineTo(ax + 15 * scale, ay - ar); wg.lineTo(ax + 3 * scale, ay - ar + 7 * scale); wg.fill();
      wg.fillStyle = '#255c8a';
      wg.font = `bold ${Math.round(22 * scale)}px Georgia, "Palatino Linotype", serif`;
      wg.fillText('next', rx - 78 * scale, padY + 62 * scale);
    } else if (hud.complete) {
      wg.fillStyle = '#8e1b35';
      wg.font = `bold ${Math.round(24 * scale)}px Georgia, "Palatino Linotype", serif`;
      wg.fillText('★ done!', rx - 12 * scale, padY + 60 * scale);
    } else {
      wg.fillStyle = hud.started && sec <= 15 ? '#8e1b2a' : 'rgba(46, 28, 14, 0.85)';
      wg.font = `bold ${Math.round(28 * scale)}px Georgia, "Palatino Linotype", serif`;
      wg.fillText(hud.started ? minStr : '3:00', rx - 12 * scale, padY + 58 * scale);
    }
    wg.restore();
  }

  function redraw() {
    wg.clearRect(0, 0, PX, PY);
    wg.drawImage(baseCanvas, 0, 0);
    // Clip watercolour paint splats strictly inside the parchment pages (never onto the dark leather cover!)
    const padX = Math.round(PX * 0.020), padY = Math.round(PY * 0.026);
    wg.save();
    wg.beginPath();
    wg.rect(padX, padY, PX - padX * 2, PY - padY * 2);
    wg.clip();
    wg.globalAlpha = 0.60;
    wg.drawImage(splatCanvas, 0, 0);
    wg.restore();
    // Warm golden illumination border when a spread is completed!
    if (hud.complete) {
      wg.save();
      wg.strokeStyle = 'rgba(255, 214, 96, 0.68)';
      wg.lineWidth = 10;
      wg.shadowColor = 'rgba(255, 196, 48, 0.75)';
      wg.shadowBlur = 22;
      wg.strokeRect(padX + 16, padY + 16, PX - (padX + 16) * 2, PY - (padY + 16) * 2);
      wg.restore();
    }
    const k = PX / PW;
    for (const s of slots) {
      if (s.spillHidden) continue;   // still flying out of the portal (spillIn)
      if (s.state === 'colored' && hud.page === 1 && firstPageVisitors.length) {
        livingPage ??= createLivingPage(group);
        if (livingPage.add(s)) continue;
      }
      const [px, py] = toPx(s.x, s.y);
      drawCreatureArt(wg, s.kind, px, py, s.r * k, s.rot, {
        mode: s.state === 'colored' ? 'colored' : s.state === 'on_page' ? 'on_page' : 'out',
        colors: s.colors,
        rainbow: s.rainbow,
        sectionColors: s.sectionColors,
        sectionRainbow: s.sectionRainbow,
      });
    }
    drawHandwrittenHud();
    wallTex.needsUpdate = true;
    dirty = false;
  }

  // ---- 3D Peel-off cutout animation ----
  const peelGroup = new Group();
  free.add(peelGroup);
  const peels = [];
  function peel(slot) {
    const CPX = 192;
    const c = document.createElement('canvas');
    c.width = c.height = CPX;
    drawCreatureArt(c.getContext('2d'), slot.kind, CPX / 2, CPX / 2, CPX * 0.42, slot.rot, { mode: 'on_page' });
    const tex = new CanvasTexture(c);
    tex.colorSpace = SRGBColorSpace;
    const mat = new MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: DoubleSide, toneMapped: false });
    const size = slot.r * 2.35;
    const hinge = new Group();
    const side = slot.x < 0 ? -1 : 1;
    hinge.position.set(slot.x + side * slot.r * 0.55, slot.y - slot.r * 0.45, 0.004);
    peelGroup.add(hinge);
    const mesh = new Mesh(new PlaneGeometry(size, size), mat);
    mesh.position.set(-side * slot.r * 0.55, slot.r * 0.45, 0);
    mesh.renderOrder = 5;
    hinge.add(mesh);
    peels.push({ hinge, mesh, mat, tex, side, t: 0 });
    sfx.noise({ type: 'bandpass', f: 1900, f2: 4200, q: 1.4, a: .006, d: .14, peak: .075 });
    dirty = true;
  }

  // ---- 0.19 Spill-Out: the page's creatures arc out of the portal ----
  // Each creature on the page flies out as a paper cutout from origin (the
  // portal the game opened from) to its outline, nearest first, and is
  // drawn onto the page as it lands. Cutouts live in `group`, so the
  // unfold window clips them like the page.
  const cards = [];
  function spillIn(origin) {
    const list = slots.filter(s => s.state === 'on_page');
    const meshes = list.map(slot => {
      const CPX = 128, c = document.createElement('canvas');
      c.width = c.height = CPX;
      drawCreatureArt(c.getContext('2d'), slot.kind, CPX / 2, CPX / 2, CPX * 0.42, slot.rot, { mode: 'on_page' });
      const tex = new CanvasTexture(c); tex.colorSpace = SRGBColorSpace;
      const size = slot.r * 2.35;
      const m = new Mesh(new PlaneGeometry(size, size), new MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: DoubleSide, toneMapped: false }));
      m.position.set(slot.x, slot.y, 0.006); m.renderOrder = 5;
      group.add(m); cards.push(m);
      slot.spillHidden = true;
      return m;
    });
    dirty = true;
    animateSpillIn(meshes, origin, {
      arc: 0.13,
      onLand: (m, i) => {
        list[i].spillHidden = false; dirty = true;
        dropCard(m);
        sfx.noise({ type: 'bandpass', f: 2200, f2: 3600, q: 1.4, a: .004, d: .07, peak: .03 });
      },
    });
  }
  function dropCard(m) {
    const i = cards.indexOf(m); if (i >= 0) cards.splice(i, 1);
    m.removeFromParent(); m.material.map.dispose(); m.material.dispose(); m.geometry.dispose();
  }

  // ---- 3D Page-turn sweep across the gutter ----
  const flipHinge = new Group();
  flipHinge.position.set(0, 0, 0.006);
  free.add(flipHinge);
  const flipGeo = new PlaneGeometry(PW / 2, PH, 10, 1);
  flipGeo.translate(PW / 4, 0, 0);
  const flipMat = new MeshStandardMaterial({ color: 0xc2a272, roughness: 0.92, side: DoubleSide });
  const flipMesh = new Mesh(flipGeo, flipMat);
  flipMesh.visible = false;
  flipMesh.renderOrder = 8;
  flipHinge.add(flipMesh);
  let flip = null;

  function turnPage(onMid) {
    flip = { t: 0, dur: 0.65, swapped: false, onMid };
    flipMesh.visible = true;
    flipHinge.rotation.y = 0;
    sfx.noise({ type: 'bandpass', f: 1100, f2: 2800, q: 1.0, a: .02, d: .32, peak: .14 });
    sfx.noise({ type: 'highpass', f: 3200, q: .8, a: .04, d: .22, peak: .05, at: .08 });
  }

  function setPage(newSlots, pageNum) {
    livingPage?.dispose();
    livingPage = null;
    slots = newSlots;
    sg.clearRect(0, 0, PX, PY);
    hud.page = pageNum;
    dirty = true;
  }

  function setHud(next) {
    const sec = Math.max(0, Math.ceil(next.timeLeft));
    const key = `${next.page}|${next.got}|${next.total}|${sec}|${next.started}|${next.over}|${next.complete}`;
    if (key === lastHudKey) return;
    lastHudKey = key;
    hud = { ...next };
    dirty = true;
  }

  function markDirty() { dirty = true; }

  function clearEffects() {
    for (const p of peels.splice(0)) {
      p.hinge.removeFromParent();
      p.mesh.geometry.dispose();
      p.mat.dispose();
      p.tex.dispose();
    }
    flip = null;
    flipMesh.visible = false;
  }

  // ---- Living golden shimmer motes rising off painted creatures on the antique book ----
  const MOTE_CAP = 18;
  const moteGeo = new PlaneGeometry(0.011, 0.011);
  moteGeo.rotateZ(Math.PI * 0.25);
  const moteMat = new MeshBasicMaterial({ color: 0xffdf7a, transparent: true, opacity: 0.72, depthWrite: false, toneMapped: false });
  const moteMesh = new InstancedMesh(moteGeo, moteMat, MOTE_CAP);
  moteMesh.instanceMatrix.setUsage(DynamicDrawUsage);
  moteMesh.frustumCulled = false;
  moteMesh.renderOrder = 6;
  moteMesh.count = 0;
  free.add(moteMesh);
  const moteDummy = new Object3D();
  let moteTime = 0;

  function update(dt) {
    moteTime += dt;
    for (let i = peels.length - 1; i >= 0; i--) {
      const p = peels[i];
      p.t += dt;
      const k = clamp01(p.t / PEEL_T);
      const e = easeOutBack(k);
      p.hinge.rotation.x = e * 0.95;
      p.hinge.rotation.y = -p.side * e * 0.72;
      p.hinge.position.z = 0.004 + k * 0.045;
      p.mat.opacity = 1 - clamp01((p.t - PEEL_T * 0.55) / (PEEL_T * 0.45));
      if (p.t >= PEEL_T) {
        p.hinge.removeFromParent();
        p.mesh.geometry.dispose();
        p.mat.dispose();
        p.tex.dispose();
        peels.splice(i, 1);
      }
    }
    if (flip) {
      flip.t += dt;
      const k = clamp01(flip.t / flip.dur);
      const smooth = k * k * (3 - 2 * k);
      flipHinge.rotation.y = -smooth * Math.PI;
      flipHinge.position.z = 0.006 + Math.sin(smooth * Math.PI) * 0.035;
      if (!flip.swapped && k >= 0.5) {
        flip.swapped = true;
        flip.onMid?.();
      }
      if (k >= 1) {
        flip = null;
        flipMesh.visible = false;
      }
    }
    if (dirty) redraw();
    if (hud.complete) livingPage?.update(dt, !!flip);

    // Update gentle rising golden motes over painted slots
    const coloredSlots = slots.filter(s => s.state === 'colored');
    let mc = 0;
    if (coloredSlots.length && !flip) {
      const perSlot = Math.max(1, Math.min(3, Math.floor(MOTE_CAP / coloredSlots.length)));
      for (let si = 0; si < coloredSlots.length && mc < MOTE_CAP; si++) {
        const s = coloredSlots[si];
        for (let m = 0; m < perSlot && mc < MOTE_CAP; m++) {
          const u = (moteTime * 0.42 + si * 0.31 + m * 0.37) % 1;
          const ang = si * 1.7 + m * 2.1 + moteTime * 1.1;
          const rad = s.r * 0.55 * (0.5 + 0.5 * Math.sin(ang * 0.7));
          moteDummy.position.set(
            s.x + Math.cos(ang) * rad,
            s.y + Math.sin(ang) * rad * 0.4 + u * 0.08,
            0.012 + Math.sin(u * Math.PI) * 0.024,
          );
          const sc = Math.sin(u * Math.PI) * (hud.complete ? 1.25 : 0.85);
          moteDummy.scale.setScalar(Math.max(0.001, sc));
          moteDummy.rotation.z = moteTime * 1.8 + m;
          moteDummy.updateMatrix();
          moteMesh.setMatrixAt(mc++, moteDummy.matrix);
        }
      }
    }
    moteMesh.count = mc;
    if (mc > 0) moteMesh.instanceMatrix.needsUpdate = true;
  }

  function dispose() {
    clearEffects();
    livingPage?.dispose();
    for (const m of cards.slice()) dropCard(m);
    peelGroup.removeFromParent();
    flipHinge.removeFromParent();
    flipGeo.dispose();
    flipMat.dispose();
    moteMesh.removeFromParent();
    moteGeo.dispose();
    moteMat.dispose();
    moteMesh.dispose();
    backdrop.removeFromParent();
    backdrop.geometry.dispose();
    backdrop.material.dispose();
    wallTex.dispose();
  }

  return {
    setPage, setHud, markDirty, peel, turnPage, slotAt, spillIn,
    paintSplat, paintDot, paintDrip, inWall,
    clearEffects, update, dispose,
    get turning() { return !!flip; },
    get slots() { return slots; },
  };
}

// Beat Flow's Unified Studio Kinetic Typography Engine:
//   Replaces flat OS-font stickers and thick black outlines with crisp, airy,
//   studio-grade display lettering: custom tracking, kinetic italic momentum,
//   multi-stop pearlescent/metallic fills, clean deep drop separation, and
//   automatic fit-to-width scaling so no word ever clips or squishes.

const DISPLAY_STACK = '"Avenir Next", "Futura", "Trebuchet MS", "Segoe UI", system-ui, sans-serif';
const UI_STACK = '"Avenir Next", "Segoe UI", system-ui, sans-serif';

export function displayFont(size, italic = false, weight = 900) {
  return `${italic ? 'italic ' : ''}${weight} ${Math.round(size)}px ${DISPLAY_STACK}`;
}

export function uiFont(size, weight = 700) {
  return `${weight} ${Math.round(size)}px ${UI_STACK}`;
}

// Draw text with optional letter-spacing (tracking), compatible across Quest & desktop browsers
function drawTracked(g, text, x, y, tracking, mode) {
  if (!tracking || Math.abs(tracking) < 0.25 || text.length <= 1) {
    if (mode === 'stroke') g.strokeText(text, x, y);
    else g.fillText(text, x, y);
    return;
  }
  const widths = [];
  let total = 0;
  for (let i = 0; i < text.length; i++) {
    const cw = g.measureText(text[i]).width;
    widths.push(cw);
    total += cw + (i < text.length - 1 ? tracking : 0);
  }
  const align = g.textAlign || 'center';
  let cur = align === 'left' ? x : (align === 'right' ? x - total : x - total * 0.5);
  const prevAlign = g.textAlign;
  g.textAlign = 'left';
  for (let i = 0; i < text.length; i++) {
    if (mode === 'stroke') g.strokeText(text[i], cur, y);
    else g.fillText(text[i], cur, y);
    cur += widths[i] + tracking;
  }
  g.textAlign = prevAlign;
}

function measureTracked(g, text, tracking) {
  if (!tracking || Math.abs(tracking) < 0.25 || text.length <= 1) {
    return g.measureText(text).width;
  }
  let total = 0;
  for (let i = 0; i < text.length; i++) {
    total += g.measureText(text[i]).width + (i < text.length - 1 ? tracking : 0);
  }
  return total;
}

/**
 * Render studio-grade kinetic display text onto a 2D canvas.
 * opts:
 *   size, weight (900), italic (false), skew (0), tracking (0),
 *   align ('center'), baseline ('middle'), maxW,
 *   colors: [topHex, midHex, botHex] or single string fill,
 *   glow: glow hex or null, glowBlur (14),
 *   extrude (3), strokeAlpha (0.58)
 */
export function drawStudioText(g, text, x, y, opts = {}) {
  const str = String(text ?? '');
  if (!str) return;

  const weight = opts.weight ?? 900;
  const italic = opts.italic ?? false;
  const align = opts.align ?? 'center';
  const baseline = opts.baseline ?? 'middle';
  const skew = opts.skew ?? 0;
  const stack = opts.ui ? UI_STACK : DISPLAY_STACK;
  let size = opts.size ?? 64;
  let tracking = opts.tracking ?? 0;

  g.save();
  g.textAlign = align;
  g.textBaseline = baseline;
  g.font = `${italic ? 'italic ' : ''}${weight} ${Math.round(size)}px ${stack}`;

  // Graceful proportional shrink if text exceeds maxW (never horizontally squishes glyphs!)
  if (opts.maxW && opts.maxW > 10) {
    const w = measureTracked(g, str, tracking);
    if (w > opts.maxW && w > 0) {
      const ratio = opts.maxW / w;
      size = Math.max(12, size * ratio);
      tracking *= ratio;
      g.font = `${italic ? 'italic ' : ''}${weight} ${Math.round(size)}px ${stack}`;
    }
  }

  g.translate(x, y);
  if (skew) g.transform(1, 0, skew, 1, 0, 0);

  const halfH = size * 0.56;
  const extrude = opts.extrude ?? Math.max(2, size * 0.055);
  const glow = opts.glow ?? null;
  const glowBlur = opts.glowBlur ?? Math.max(10, size * 0.24);

  // Pass 1: Clean deep obsidian drop depth (keeps letters crisp over sunlit rooms without muddy outlines)
  g.lineJoin = 'round';
  g.shadowColor = 'rgba(4, 3, 14, 0.88)';
  g.shadowBlur = Math.max(6, size * 0.16);
  g.shadowOffsetX = 0;
  g.shadowOffsetY = extrude;
  g.fillStyle = 'rgba(7, 5, 22, 0.82)';
  drawTracked(g, str, 0, 0, tracking, 'fill');

  // Subtle razor-thin dark keyline (clean separation, never chunky cartoon borders)
  g.shadowBlur = 0;
  g.shadowOffsetY = 0;
  if ((opts.strokeAlpha ?? 0.62) > 0.01) {
    g.lineWidth = Math.max(2.2, size * 0.055);
    g.strokeStyle = `rgba(6, 5, 20, ${opts.strokeAlpha ?? 0.62})`;
    drawTracked(g, str, 0, 0, tracking, 'stroke');
  }

  // Pass 2: Rich vertical pearlescent / metallic fill gradient + restrained neon halo
  let fill;
  const cols = opts.colors;
  if (Array.isArray(cols) && cols.length >= 2) {
    const gr = g.createLinearGradient(0, -halfH, 0, halfH);
    if (cols.length === 2) {
      gr.addColorStop(0, cols[0]);
      gr.addColorStop(1, cols[1]);
    } else {
      gr.addColorStop(0, cols[0]);
      gr.addColorStop(0.52, cols[1]);
      gr.addColorStop(1, cols[2]);
    }
    fill = gr;
  } else {
    fill = (Array.isArray(cols) ? cols[0] : cols) || '#ffffff';
  }

  if (glow) {
    g.shadowColor = glow;
    g.shadowBlur = glowBlur;
  }
  g.fillStyle = fill;
  drawTracked(g, str, 0, 0, tracking, 'fill');

  // Pass 3: Delicate crisp top specular sheen for luxury enamel / glass depth
  if (opts.sheen !== false && size >= 28) {
    g.shadowBlur = 0;
    const sheen = g.createLinearGradient(0, -halfH, 0, -halfH * 0.05);
    sheen.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
    sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
    g.fillStyle = sheen;
    drawTracked(g, str, 0, -Math.max(0.8, size * 0.016), tracking, 'fill');
  }

  g.restore();
}

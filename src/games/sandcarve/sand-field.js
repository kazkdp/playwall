// Sand Carve: adaptive occupancy grid + dynamic up-to-1024px realistic kinetic-sand CanvasTexture.
// - Grid values: 0 = open air, 1 = carveable sand, 2 = indestructible rock / perimeter border.
// - Dynamically scales grid (up to 224x224) and texture (up to 1024x1024 total with feathered
//   dissolve margins) to match the adult's wall aspect ratio up to 1.20m x 1.15m with zero stretching.
// - Smooth capsule carving sculpts a 3D lit+shadowed kinetic-sand relief edge with organic grain
//   dither and flags texture.needsUpdate = true ONLY on frames where sand was carved.
// - Exposes sampleColorUV(u, v) so falling 3D sand clumps & dust puffs match the exact stripe dug!

import { barTilt } from './levels.js';

export const GRID_W = 160;
export const GRID_H = 200;
export const TEX_W = 512;
export const TEX_H = 640;
export const MAX_CANVAS_DIM = 1024;

export const CELL_AIR = 0;
export const CELL_SAND = 1;
export const CELL_ROCK = 2;

// Default normalized ratios (on a standard 4:5 board); scaled automatically by boardW on wide walls
export const MARBLE_R_U = 0.028;
export const CARVE_R_U = MARBLE_R_U * 2.05; // >= 1.9x marble radius so tunnels never snag

// Chute exit opening at bottom center (normalized u in [0, 1])
export const EXIT_U_MIN = 0.39;
export const EXIT_U_MAX = 0.61;
export const EXIT_V_START = 0.935;

// Minimum squared distance from point (px, py) to segment (ax, ay)-(bx, by).
export function distSqToSegment(px, py, ax, ay, bx, by) {
  const vx = bx - ax, vy = by - ay;
  const lenSq = vx * vx + vy * vy;
  if (lenSq < 1e-10) {
    const dx = px - ax, dy = py - ay;
    return dx * dx + dy * dy;
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / lenSq));
  const cx = ax + vx * t, cy = ay + vy * t;
  const dx = px - cx, dy = py - cy;
  return dx * dx + dy * dy;
}

function parseHex(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// Deterministic fast hash for sand grain & mica flecks
function grainHash(x, y) {
  let n = (x * 374761393 + y * 668265263) ^ 0x5bf03635;
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) & 255) / 255;
}

// Seamless tiling procedural normal + roughness maps for realistic kinetic-sand PBR lighting
export function createSandMicroMaps(CanvasTextureCtor, repeatWrap) {
  if (typeof document === 'undefined' || !CanvasTextureCtor) return { normalMap: null, roughnessMap: null };
  const S = 256;
  const h = new Float32Array(S * S);

  // Multi-scale silica grain heightfield (wrapped seamlessly modulo S)
  for (let y = 0; y < S; y++) {
    const wy = Math.sin((y / S) * Math.PI * 16) * 0.14 + Math.cos((y / S) * Math.PI * 32) * 0.06;
    for (let x = 0; x < S; x++) {
      const fine = grainHash(x, y);
      const med = grainHash(x >> 1, y >> 1);
      const coarse = grainHash(x >> 2, y >> 2);
      h[y * S + x] = fine * 0.56 + med * 0.28 + coarse * 0.16 + wy;
    }
  }

  // Normal map (tangent-space RGB)
  const nCanvas = document.createElement('canvas');
  nCanvas.width = S; nCanvas.height = S;
  const nCtx = nCanvas.getContext('2d');
  const nImg = nCtx.createImageData(S, S);
  const nd = nImg.data;

  // Roughness map (matte sand 0.80..0.96 with tiny specular quartz/mica flecks down to 0.32)
  const rCanvas = document.createElement('canvas');
  rCanvas.width = S; rCanvas.height = S;
  const rCtx = rCanvas.getContext('2d');
  const rImg = rCtx.createImageData(S, S);
  const rd = rImg.data;

  const strength = 2.6;
  for (let y = 0; y < S; y++) {
    const ym = (y - 1 + S) & (S - 1);
    const yp = (y + 1) & (S - 1);
    for (let x = 0; x < S; x++) {
      const xm = (x - 1 + S) & (S - 1);
      const xp = (x + 1) & (S - 1);
      const dx = (h[y * S + xp] - h[y * S + xm]) * strength;
      const dy = (h[yp * S + x] - h[ym * S + x]) * strength;
      const len = Math.hypot(dx, dy, 1);
      const nx = -dx / len, ny = -dy / len, nz = 1 / len;
      const i = (y * S + x) * 4;
      nd[i]     = Math.round((nx * 0.5 + 0.5) * 255);
      nd[i + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      nd[i + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      nd[i + 3] = 255;

      // Occasional tiny mineral quartz sparkle fleck (~2.5% of grains)
      const sparkle = grainHash(x + 911, y + 353);
      const roughVal = sparkle > 0.976 ? 0.34 : (0.78 + h[y * S + x] * 0.18);
      const rv = Math.max(60, Math.min(250, Math.round(roughVal * 255)));
      rd[i] = rd[i + 1] = rd[i + 2] = rv;
      rd[i + 3] = 255;
    }
  }
  nCtx.putImageData(nImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const normalMap = new CanvasTextureCtor(nCanvas);
  const roughnessMap = new CanvasTextureCtor(rCanvas);
  if (repeatWrap !== undefined) {
    normalMap.wrapS = normalMap.wrapT = repeatWrap;
    roughnessMap.wrapS = roughnessMap.wrapT = repeatWrap;
  }
  normalMap.anisotropy = 4;
  roughnessMap.anisotropy = 4;
  return { normalMap, roughnessMap };
}

export class SandField {
  constructor({ CanvasTextureCtor = null, srgbSpace = null, margins = null } = {}) {
    const m = margins || {};
    this.boardW = m.boardW || 0.65;
    this.boardH = m.boardH || 0.8125;
    this.aspect = this.boardH / this.boardW;

    // Adaptive physics grid (keeps ~5mm physical cell density, capped cleanly for Quest 3 90 FPS)
    const hasCustomLayout = Boolean(m.boardW && m.boardH);
    this.w = hasCustomLayout ? Math.max(144, Math.min(224, Math.round(this.boardW * 200))) : GRID_W;
    this.h = hasCustomLayout ? Math.max(144, Math.min(224, Math.round(this.boardH * 200))) : GRID_H;
    this.grid = new Uint8Array(this.w * this.h);
    this.dirty = false;
    this.palette = null;
    this._parsedStops = null;
    this._phase = 0;
    this.rocks = [];
    this.canvas = null;
    this.ctx = null;
    this.texture = null;

    // Visual fade-out margins as fractions of playable boardW / boardH (0 = flush wall edge)
    this.padL = Math.max(0, m.padFracL || 0);
    this.padR = Math.max(0, m.padFracR || 0);
    this.padT = Math.max(0, m.padFracT || 0);
    this.padB = Math.max(0, m.padFracB || 0);

    // Dynamic canvas resolution targeting ~1.2mm/texel, capped strictly at 1024x1024 total!
    const totalWFrac = 1 + this.padL + this.padR;
    const totalHFrac = 1 + this.padT + this.padB;
    const desiredPxPerM = hasCustomLayout ? 780 : (TEX_W / 0.65);
    let playTexW = hasCustomLayout ? Math.round(this.boardW * desiredPxPerM) : TEX_W;
    let playTexH = hasCustomLayout ? Math.round(this.boardH * desiredPxPerM) : TEX_H;
    const scaleCap = Math.min(
      1,
      MAX_CANVAS_DIM / Math.max(1, playTexW * totalWFrac),
      MAX_CANVAS_DIM / Math.max(1, playTexH * totalHFrac),
    );
    this.texW = Math.max(384, Math.round(playTexW * scaleCap));
    this.texH = Math.max(384, Math.round(playTexH * scaleCap));

    this.padPxL = Math.round(this.padL * this.texW);
    this.padPxR = Math.round(this.padR * this.texW);
    this.padPxT = Math.round(this.padT * this.texH);
    this.padPxB = Math.round(this.padB * this.texH);
    this.canvasW = this.texW + this.padPxL + this.padPxR;
    this.canvasH = this.texH + this.padPxT + this.padPxB;

    if (typeof document !== 'undefined') {
      this.canvas = document.createElement('canvas');
      this.canvas.width = this.canvasW;
      this.canvas.height = this.canvasH;
      this.ctx = this.canvas.getContext('2d');
      if (CanvasTextureCtor) {
        this.texture = new CanvasTextureCtor(this.canvas);
        if (srgbSpace) this.texture.colorSpace = srgbSpace;
        this.texture.anisotropy = 4;
      }
    }
  }

  cellAt(gx, gy) {
    if (gx < 0 || gx >= this.w || gy < 0) return CELL_ROCK;
    if (gy >= this.h) {
      const u = (gx + 0.5) / this.w;
      return (u >= EXIT_U_MIN && u <= EXIT_U_MAX) ? CELL_AIR : CELL_ROCK;
    }
    return this.grid[gy * this.w + gx];
  }

  cellAtUV(u, v) {
    return this.cellAt(Math.floor(u * this.w), Math.floor(v * this.h));
  }

  // Sample exact strata color at normalized (u, v) for matching 3D sand clumps & dust puffs!
  sampleColorUV(u, v) {
    const colors = this._parsedStops;
    if (!colors || !colors.length) return this.palette?.crumb ?? 0xd58a4c;
    const un = Math.max(0, Math.min(1, u));
    const vn = Math.max(0, Math.min(1, v));
    const phase = this._phase;
    const wave =
      Math.sin(un * Math.PI * 2.4 + phase) * 0.036 +
      Math.sin(un * Math.PI * 5.7 - vn * 3.1 + phase * 1.7) * 0.014 +
      Math.cos(un * Math.PI * 11.2 + vn * 7.5) * 0.005;
    const bandCount = colors.length;
    const rawT = Math.max(0, Math.min(0.9999, vn + wave)) * (bandCount * 2.2);
    const bi = Math.floor(rawT) % bandCount;
    const ni = (bi + 1) % bandCount;
    const frac = rawT - Math.floor(rawT);
    const blend = frac * frac * (3 - 2 * frac);
    const c0 = colors[bi], c1 = colors[ni];
    const r = Math.round(c0[0] + (c1[0] - c0[0]) * blend);
    const g = Math.round(c0[1] + (c1[1] - c0[1]) * blend);
    const b = Math.round(c0[2] + (c1[2] - c0[2]) * blend);
    return (r << 16) | (g << 8) | b;
  }

  // Load a level: fill grid with sand, seal borders, stamp rock barriers, and pre-carve chambers.
  loadLevel(level, palette, marbleRU = MARBLE_R_U) {
    this.palette = palette;
    this._parsedStops = palette.stops.map(parseHex);
    this._phase = (palette.stops[0].charCodeAt(1) % 7) * 0.85;
    this.rocks = level.rocks || [];
    this.grid.fill(CELL_SAND);

    // 1. Indestructible perimeter walls (3 cells thick), leaving bottom chute opening clear.
    const border = 3;
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const atSide = x < border || x >= this.w - border;
        const atTop = y < border;
        const u = (x + 0.5) / this.w;
        const atBottom = y >= this.h - border && (u < EXIT_U_MIN || u > EXIT_U_MAX);
        if (atSide || atTop || atBottom) this.grid[y * this.w + x] = CELL_ROCK;
      }
    }

    // 2. Indestructible rock capsule barriers (CELL_ROCK = 2)
    for (const rock of this.rocks) {
      this._stampRockGrid(rock);
    }

    // 3. Draw realistic kinetic sand strata on unified canvas (core + seamless faded margins)
    if (this.ctx) {
      this._drawStrataCanvas(palette);
    }

    // 4. Pre-carve clean initial pockets & chambers (scaled cleanly with marbleRU across all wall widths)
    const rScale = marbleRU / MARBLE_R_U;
    for (const s of level.spawns) {
      this.carveCircle(s.u, s.v, Math.max(marbleRU * 3.25, s.r * rScale), { bevel: true });
    }
    for (const p of level.pockets) {
      this.carveCircle(p.u, p.v, Math.max(marbleRU * 3.0, p.r * rScale), { bevel: true });
    }
    for (const pw of level.pinwheels) {
      this.carveCircle(pw.u, pw.v, pw.radius + marbleRU * 1.15, { bevel: true });
    }
    for (const gate of level.gates) {
      { const hw = gate.width * 0.42, dv = barTilt(gate) * hw; this.carveCapsule(gate.u - hw, gate.v - dv, gate.u + hw, gate.v + dv, marbleRU * 2.1, { bevel: true }); }
    }
    for (const bp of level.bumpers || []) {
      this.carveCircle(bp.u, bp.v, bp.r + marbleRU * 2.4, { bevel: true });
    }
    for (const pt of level.paints || []) {
      { const hw = pt.width * 0.42, dv = barTilt(pt) * hw; this.carveCapsule(pt.u - hw, pt.v - dv, pt.u + hw, pt.v + dv, marbleRU * 2.1, { bevel: true }); }
    }
    for (const vd of level.voids) {
      this.carveCircle(vd.u, vd.v, vd.r * 1.15, { bevel: true });
    }
    // Pre-carve welcoming V-funnel at the bottom chute mouth so marbles glide straight out
    this.carveCapsule(0.45, 0.96, 0.55, 0.96, 0.055, { bevel: true });
    this.carveCapsule(0.50, 0.92, 0.50, 1.02, 0.072, { bevel: true });

    // Re-assert rock cells so pre-carving never accidentally chips a rock barrier
    for (const rock of this.rocks) {
      this._stampRockGrid(rock);
    }

    this.dirty = true;
    this.flushTexture();
  }

  _stampRockGrid(rock) {
    const aspect = this.aspect;
    const ax = rock.u0, ay = rock.v0 * aspect;
    const bx = rock.u1, by = rock.v1 * aspect;
    const r = rock.r;
    const rSq = r * r;
    const minX = Math.max(0, Math.floor((Math.min(rock.u0, rock.u1) - r - 0.01) * this.w));
    const maxX = Math.min(this.w - 1, Math.ceil((Math.max(rock.u0, rock.u1) + r + 0.01) * this.w));
    const minY = Math.max(0, Math.floor((Math.min(rock.v0, rock.v1) - r / aspect - 0.01) * this.h));
    const maxY = Math.min(this.h - 1, Math.ceil((Math.max(rock.v0, rock.v1) + r / aspect + 0.01) * this.h));
    for (let y = minY; y <= maxY; y++) {
      const py = ((y + 0.5) / this.h) * aspect;
      const row = y * this.w;
      for (let x = minX; x <= maxX; x++) {
        const px = (x + 0.5) / this.w;
        if (distSqToSegment(px, py, ax, ay, bx, by) <= rSq) {
          this.grid[row + x] = CELL_ROCK;
        }
      }
    }
  }

  _drawStrataCanvas(palette) {
    const ctx = this.ctx;
    const cw = this.canvasW, ch = this.canvasH;
    const tw = this.texW, th = this.texH;
    const img = ctx.createImageData(cw, ch);
    const data = img.data;
    const colors = this._parsedStops || palette.stops.map(parseHex);
    const bandCount = colors.length;
    const phase = this._phase;
    const pL = this.padPxL, pT = this.padPxT;
    const padL = this.padL, padR = this.padR, padT = this.padT, padB = this.padB;

    const smoothstep = v => {
      const c = Math.max(0, Math.min(1, v));
      return c * c * (3 - 2 * c);
    };

    for (let y = 0; y < ch; y++) {
      const vn = (y - pT) / th;
      for (let x = 0; x < cw; x++) {
        const un = (x - pL) / tw;

        // Continuous geological wave distortion across both playable core and feathered fade skirt
        const wave =
          Math.sin(un * Math.PI * 2.4 + phase) * 0.036 +
          Math.sin(un * Math.PI * 5.7 - vn * 3.1 + phase * 1.7) * 0.014 +
          Math.cos(un * Math.PI * 11.2 + vn * 7.5) * 0.005;
        const rawT = Math.max(0, Math.min(0.9999, vn + wave)) * (bandCount * 2.2);
        const bi = Math.floor(rawT) % bandCount;
        const ni = (bi + 1) % bandCount;
        const frac = rawT - Math.floor(rawT);
        const blend = frac * frac * (3 - 2 * frac);
        const c0 = colors[bi], c1 = colors[ni];

        // Multi-scale kinetic sand mineral grain + dark mineral specks + delicate sediment striation
        const gFine = grainHash(x, y);
        const gMed = grainHash(x >> 1, y >> 1);
        const gFleck = grainHash(x + 733, y + 199);
        const grainShift = (gFine - 0.5) * 24 + (gMed - 0.5) * 14;
        // Occasional dark iron/basalt speck or bright quartz grain for real tactile sand depth
        const mineral = gFleck < 0.045 ? -26 : (gFleck > 0.965 ? 20 : 0);
        const stria = Math.sin((vn + wave) * 210) * 6.5;

        // Organic sand-grain alpha fade ONLY on edges where the wall extends beyond the play limit
        let alpha = 1;
        if (padL > 0 && un < 0.025) {
          const wob = Math.sin(vn * 15.0 + phase) * 0.12 + Math.cos(vn * 31.0) * 0.06 + (gFine - 0.5) * 0.24;
          const d = (0.025 - un) / (padL + 0.025);
          alpha *= 1 - smoothstep((d + wob * d) * 1.06);
        }
        if (padR > 0 && un > 0.975) {
          const wob = Math.sin(vn * 16.5 - phase) * 0.12 + Math.cos(vn * 29.0) * 0.06 + (gFine - 0.5) * 0.24;
          const d = (un - 0.975) / (padR + 0.025);
          alpha *= 1 - smoothstep((d + wob * d) * 1.06);
        }
        if (padT > 0 && vn < 0.025) {
          const wob = Math.sin(un * 14.0 + phase) * 0.12 + Math.cos(un * 27.0) * 0.06 + (gFine - 0.5) * 0.24;
          const d = (0.025 - vn) / (padT + 0.025);
          alpha *= 1 - smoothstep((d + wob * d) * 1.06);
        }
        if (padB > 0 && vn > 0.975) {
          const wob = Math.sin(un * 14.5 - phase) * 0.10 + (gFine - 0.5) * 0.22;
          const d = (vn - 0.975) / (padB + 0.025);
          alpha *= 1 - smoothstep((d + wob * d) * 1.06);
        }

        const shade = 0.88 + 0.12 * alpha;
        const delta = grainShift + mineral + stria;
        const idx = (y * cw + x) * 4;
        data[idx]     = Math.max(0, Math.min(255, (c0[0] + (c1[0] - c0[0]) * blend + delta) * shade));
        data[idx + 1] = Math.max(0, Math.min(255, (c0[1] + (c1[1] - c0[1]) * blend + delta) * shade));
        data[idx + 2] = Math.max(0, Math.min(255, (c0[2] + (c1[2] - c0[2]) * blend + delta) * shade));
        data[idx + 3] = Math.round(Math.max(0, Math.min(1, alpha)) * 255);
      }
    }
    ctx.putImageData(img, 0, 0);

    // Subtle dark recessed trim around rock zones so the 3D rock meshes sit snugly in sand
    if (this.rocks.length) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(20, 18, 22, 0.58)';
      for (const rock of this.rocks) {
        ctx.lineWidth = rock.r * 2 * tw + 6;
        ctx.beginPath();
        ctx.moveTo(pL + rock.u0 * tw, pT + rock.v0 * th);
        ctx.lineTo(pL + rock.u1 * tw, pT + rock.v1 * th);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  carveCircle(u, v, rU = CARVE_R_U, opts) {
    return this.carveCapsule(u, v, u, v, rU, opts);
  }

  // Carve a smooth capsule from (u0, v0) to (u1, v1) with radius rU (fraction of board width).
  // Returns { carvedCells, hitRock, rockU, rockV, color }.
  carveCapsule(u0, v0, u1, v1, rU = CARVE_R_U, { bevel = true } = {}) {
    const aspect = this.aspect;
    const ax = u0, ay = v0 * aspect;
    const bx = u1, by = v1 * aspect;
    const rSq = rU * rU;

    const minX = Math.max(0, Math.floor((Math.min(u0, u1) - rU) * this.w));
    const maxX = Math.min(this.w - 1, Math.ceil((Math.max(u0, u1) + rU) * this.w));
    const minY = Math.max(0, Math.floor((Math.min(v0, v1) - rU / aspect) * this.h));
    const maxY = Math.min(this.h - 1, Math.ceil((Math.max(v0, v1) + rU / aspect) * this.h));

    let carvedCells = 0;
    let hitRock = false;
    let rockU = u1, rockV = v1;

    for (let y = minY; y <= maxY; y++) {
      const py = ((y + 0.5) / this.h) * aspect;
      const row = y * this.w;
      for (let x = minX; x <= maxX; x++) {
        const px = (x + 0.5) / this.w;
        if (distSqToSegment(px, py, ax, ay, bx, by) <= rSq) {
          const val = this.grid[row + x];
          if (val === CELL_SAND) {
            this.grid[row + x] = CELL_AIR;
            carvedCells++;
          } else if (val === CELL_ROCK && x >= 4 && x < this.w - 4 && y >= 4 && y < this.h - 4) {
            hitRock = true;
            rockU = px;
            rockV = (y + 0.5) / this.h;
          }
        }
      }
    }

    const color = this.sampleColorUV(u1, v1);

    if (carvedCells > 0) {
      this.dirty = true;
      if (this.ctx) {
        this._carveCanvasCapsule(u0, v0, u1, v1, rU, bevel);
      }
    }

    return { carvedCells, hitRock, rockU, rockV, color };
  }

  // Smoothly subdivide a quadratic Bezier curve (u0,v0) -> control (cu,cv) -> (u1,v1)
  // so brisk bare-hand arcs feel hand-scooped with zero sharp polygonal corners.
  carveCurve(u0, v0, cu, cv, u1, v1, rU = CARVE_R_U, opts = {}) {
    const chord = Math.hypot(u1 - u0, (v1 - v0) * this.aspect);
    const bend = Math.hypot(cu - (u0 + u1) * 0.5, (cv - (v0 + v1) * 0.5) * this.aspect);
    const steps = Math.max(1, Math.min(7, Math.ceil((chord + bend * 2.2) / Math.max(0.015, rU * 0.48))));
    if (steps === 1) return this.carveCapsule(u0, v0, u1, v1, rU, opts);

    let totalCells = 0;
    let hitRock = false;
    let rockU = u1, rockV = v1;
    let color = this.sampleColorUV(u1, v1);

    let px = u0, py = v0;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const omt = 1 - t;
      const nx = omt * omt * u0 + 2 * omt * t * cu + t * t * u1;
      const ny = omt * omt * v0 + 2 * omt * t * cv + t * t * v1;
      const res = this.carveCapsule(px, py, nx, ny, rU, opts);
      totalCells += res.carvedCells;
      if (res.hitRock) {
        hitRock = true;
        rockU = res.rockU;
        rockV = res.rockV;
      }
      if (i === steps) color = res.color;
      px = nx;
      py = ny;
    }
    return { carvedCells: totalCells, hitRock, rockU, rockV, color };
  }

  _carveCanvasCapsule(u0, v0, u1, v1, rU, bevel) {
    const ctx = this.ctx;
    const tw = this.texW, th = this.texH;
    const x0 = this.padPxL + u0 * tw, y0 = this.padPxT + v0 * th;
    const x1 = this.padPxL + u1 * tw, y1 = this.padPxT + v1 * th;
    const rPx = rU * tw;
    const pxScale = tw / TEX_W;

    ctx.save();
    // Clip carving neatly inside the playable core (leaving bottom chute opening unclipped)
    const inset = Math.round(6 * pxScale);
    ctx.beginPath();
    ctx.rect(this.padPxL + inset, this.padPxT + inset, tw - inset * 2, th - inset + this.padPxB + 4);
    ctx.clip();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const drawStroke = (ox, oy) => {
      ctx.beginPath();
      ctx.moveTo(x0 + ox, y0 + oy);
      if (Math.abs(x1 - x0) < 0.01 && Math.abs(y1 - y0) < 0.01) {
        ctx.lineTo(x1 + ox + 0.05, y1 + oy);
      } else {
        ctx.lineTo(x1 + ox, y1 + oy);
      }
      ctx.stroke();
    };

    // 1. Two-sided 3D sculpted kinetic-sand relief (lit bottom-right lip + deep top-left overhang shadow)
    if (bevel) {
      ctx.globalCompositeOperation = 'source-atop';

      // Warm overhead-key-lit ridge along the lower/right carved sand lip
      ctx.strokeStyle = 'rgba(255, 245, 224, 0.28)';
      ctx.lineWidth = rPx * 2 + 10 * pxScale;
      drawStroke(-1.4 * pxScale, -3.0 * pxScale);

      // Soft outer compacted-sand mound darkening
      ctx.strokeStyle = 'rgba(30, 18, 12, 0.26)';
      ctx.lineWidth = rPx * 2 + 16 * pxScale;
      drawStroke(1.8 * pxScale, 4.2 * pxScale);

      // Deep ambient-occlusion overhang shadow right on the carved cut face
      ctx.strokeStyle = 'rgba(16, 10, 10, 0.58)';
      ctx.lineWidth = rPx * 2 + 6 * pxScale;
      drawStroke(0.8 * pxScale, 1.8 * pxScale);
    }

    // 2. Punch smooth open tunnel through sand to reveal textured dark-slate cavern backing
    ctx.globalCompositeOperation = 'destination-out';
    ctx.strokeStyle = '#000';
    ctx.lineWidth = rPx * 2;
    drawStroke(0, 0);

    // 3. Subtle organic sandy micro-dither flecks along the freshly cut rim (breaks vector smoothness)
    const segLen = Math.hypot(x1 - x0, y1 - y0);
    const nNicks = Math.min(18, Math.max(4, Math.ceil(segLen / (9 * pxScale))));
    ctx.fillStyle = '#000';
    for (let i = 0; i < nNicks; i++) {
      const t = nNicks === 1 ? 0.5 : i / (nNicks - 1);
      const cx = x0 + (x1 - x0) * t;
      const cy = y0 + (y1 - y0) * t;
      const h1 = grainHash(Math.round(cx * 3) + i * 17, Math.round(cy * 3));
      const h2 = grainHash(Math.round(cx * 5) + 41, Math.round(cy * 5) + i * 29);
      const ang = h1 * Math.PI * 2;
      const nr = (1.6 + h2 * 2.4) * pxScale;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(ang) * (rPx - nr * 0.2), cy + Math.sin(ang) * (rPx - nr * 0.2), nr, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  // Flag GPU texture upload ONLY on frames where carving actually modified sand.
  flushTexture() {
    if (!this.dirty) return false;
    this.dirty = false;
    if (this.texture) this.texture.needsUpdate = true;
    return true;
  }

  dispose() {
    if (this.texture) {
      this.texture.dispose();
      this.texture = null;
    }
    this.canvas = null;
    this.ctx = null;
  }
}

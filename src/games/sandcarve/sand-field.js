// Sand Carve: the sand. Two layers that are carved together:
// - the physics grid (Uint8, ~5 mm cells): 0 = open air, 1 = carvable sand, 2 = rock / border;
//   the marbles roll on it (physics.js).
// - the look: a single-channel carve mask (Uint8, RedFormat DataTexture, ~2.4 mm texels). 255 is
//   untouched sand, 0 is dug out, and the values in between are the soft slope of a channel's lip
//   (the GPU sand shader in sand-shader.js turns that slope into a lit 3D bevel). Carving only
//   ever lowers values and remembers the dirty rectangle, so a frame of digging uploads just that
//   rectangle (renderer.copyTextureToTexture) instead of a whole RGBA canvas.
// Deep Dig (Kas 2026-12-08, part 2): the mask holds two stacked blocks, one per stage of a
// level; the grid holds the stage being played, and the shader's uScrollOffset pans from the
// first block to the second when the funnel's plug pops.
// Zero allocations while carving: carve calls return one shared result object.

export const GRID_W = 160;
export const GRID_H = 200;

export const CELL_AIR = 0;
export const CELL_SAND = 1;
export const CELL_ROCK = 2;

// Default normalized ratios (on a standard 4:5 board); scaled automatically by boardW on wide walls
// Marbles are 22% smaller than before the studio pass (Kas 2026-12-08); the carve brush keeps
// its old, generous size.
export const MARBLE_R_U = 0.028 * 0.78;
export const CARVE_R_U = 0.0574;

// Chute exit opening at bottom center (normalized u in [0, 1])
export const EXIT_U_MIN = 0.39;
export const EXIT_U_MAX = 0.61;
export const EXIT_V_START = 0.935;

const MASK_PX_PER_M = 420;     // ~2.4 mm mask texels
const MASK_MIN_W = 256, MASK_MAX_W = 768;
const BEVEL_M = 0.014;         // how wide the soft lip of a channel is
const BORDER_CELLS = 3;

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

export function parseHex(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// ---- Strata: shared with the GPU shader (sand-shader.js has the same maths in GLSL) ----
// x, y: metres across / down the sand from its top-left corner. Returns the band index
// (0..4, two of them) and the blend between them.
export const STRATA_BAND_M = 0.046;
// deep: the second stage of a Deep Dig, a darker stratum whose bands start two stops further on.
export const DEEP_TINT = 0.86;
export function strataAt(x, y, phase, out, deep = false) {
  const wave = Math.sin(x * 2.6 + phase) * 0.03 + Math.sin(x * 6.3 - y * 2.2 + phase * 1.7) * 0.014
    + Math.cos(x * 15.0 + y * 9.0) * 0.004;
  const t = (y + wave) / STRATA_BAND_M + phase * 0.37;
  const i = Math.floor(t), f = t - i;
  const shift = deep ? 2 : 0;
  out.i0 = (((i + shift) % 5) + 5) % 5;
  out.i1 = (out.i0 + 1) % 5;
  const s = Math.max(0, Math.min(1, (f - 0.80) / 0.2));
  out.blend = s * s * (3 - 2 * s);
  return out;
}

export class SandField {
  // textures: { DataTexture, RedFormat, UnsignedByteType, LinearFilter } from @iwsdk/core (left out in tests)
  constructor({ margins = null, textures = null, stages = 2 } = {}) {
    const m = margins || {};
    this.boardW = m.boardW || 0.65;
    this.boardH = m.boardH || 0.8125;
    this.stages = Math.max(1, stages | 0);
    this.aspect = this.boardH / this.boardW;

    // Physics grid (~5 mm cells, capped for Quest 3 frame time)
    const hasCustomLayout = Boolean(m.boardW && m.boardH);
    this.w = hasCustomLayout ? Math.max(144, Math.min(320, Math.round(this.boardW * 200))) : GRID_W;
    this.h = hasCustomLayout ? Math.max(144, Math.min(240, Math.round(this.boardH * 200))) : GRID_H;
    this.grid = new Uint8Array(this.w * this.h);
    this.palette = null;
    this._parsedStops = null;
    this._phase = 0;
    this.rocks = [];
    this.stage = 0;             // which stage of a Deep Dig the grid holds (mask block)

    // Carve mask (the look)
    this.maskW = Math.max(MASK_MIN_W, Math.min(MASK_MAX_W, Math.round((this.boardW * MASK_PX_PER_M) / 4) * 4));
    this.maskH = Math.max(64, Math.round(this.maskW * this.aspect)) * this.stages;
    this.mask = new Uint8Array(this.maskW * this.maskH);
    this.mask.fill(255);
    this.bevelU = BEVEL_M / this.boardW;
    this.dirty = false;
    this._full = true;          // next upload sends the whole mask (new level)
    this._dx0 = 0; this._dy0 = 0; this._dx1 = 0; this._dy1 = 0;
    this._region = { isBox3: false, min: { x: 0, y: 0 }, max: { x: 0, y: 0 } };
    this._dst = { x: 0, y: 0, z: 0 };
    this._strata = { i0: 0, i1: 1, blend: 0 };
    this._res = { carvedCells: 0, hitRock: false, rockU: 0, rockV: 0, color: 0 };
    this.uploads = { full: 0, partial: 0, texels: 0 };

    this.texture = null;
    this._srcTexture = null;
    if (textures?.DataTexture) {
      const T = textures;
      const make = () => {
        const t = new T.DataTexture(this.mask, this.maskW, this.maskH, T.RedFormat, T.UnsignedByteType);
        t.magFilter = T.LinearFilter; t.minFilter = T.LinearFilter;
        t.generateMipmaps = false; t.unpackAlignment = 1; t.flipY = false;
        return t;
      };
      this.texture = make();
      this.texture.needsUpdate = true;
      // never uploaded itself: the CPU source for partial uploads into this.texture
      this._srcTexture = make();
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

  // The strata colour at (u, v), for 3D sand clumps that match the stripe being dug.
  sampleColorUV(u, v) {
    const colors = this._parsedStops;
    if (!colors || !colors.length) return this.palette?.crumb ?? 0xd58a4c;
    const x = Math.max(0, Math.min(1, u)) * this.boardW;
    const y = (this.stage + Math.max(0, Math.min(1, v))) * this.boardH;
    const deep = this.stage > 0;
    const s = strataAt(x, y, this._phase, this._strata, deep);
    const c0 = colors[s.i0], c1 = colors[s.i1], b = s.blend, k = deep ? DEEP_TINT : 1;
    const r = Math.round((c0[0] + (c1[0] - c0[0]) * b) * k);
    const g = Math.round((c0[1] + (c1[1] - c0[1]) * b) * k);
    const bl = Math.round((c0[2] + (c1[2] - c0[2]) * b) * k);
    return (r << 16) | (g << 8) | bl;
  }

  get phase() { return this._phase; }

  // Load a stage of a level: fill the grid with sand, seal the borders, stamp the ledges and
  // pre-carve the marble pockets, the toys' chambers, the funnel's entry and the exit funnel.
  // opts.stageIndex picks the block of the carve mask (Deep Dig); opts.fresh (a new level)
  // resets the whole mask, a second stage keeps the first one's carving above it.
  loadLevel(level, palette, marbleRU = MARBLE_R_U, { levelId = level.id ?? 0, stageIndex = 0, fresh = true } = {}) {
    this.palette = palette;
    this._parsedStops = palette.stops.map(parseHex);
    this._phase = (palette.stops[0].charCodeAt(1) % 7) * 0.85 + levelId * 0.61;
    this.stage = Math.min(this.stages - 1, Math.max(0, stageIndex));
    this.rocks = level.rocks || [];
    this.grid.fill(CELL_SAND);
    if (fresh) this.mask.fill(255);

    // 1. Indestructible perimeter walls (3 cells thick), leaving bottom chute opening clear.
    const border = BORDER_CELLS;
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const atSide = x < border || x >= this.w - border;
        const atTop = y < border;
        const u = (x + 0.5) / this.w;
        const atBottom = y >= this.h - border && (u < EXIT_U_MIN || u > EXIT_U_MAX);
        if (atSide || atTop || atBottom) this.grid[y * this.w + x] = CELL_ROCK;
      }
    }

    // 2. Ledges (rock capsules, never dug)
    for (const rock of this.rocks) this._stampRockGrid(rock);

    // 3. Pre-carve the pockets and chambers (scaled with marbleRU across all wall widths)
    const rScale = marbleRU / MARBLE_R_U;
    for (const s of level.spawns || []) this.carveCircle(s.u, s.v, Math.max(marbleRU * 3.25, s.r * rScale));
    for (const p of level.pockets || []) this.carveCircle(p.u, p.v - (p.lift || 0) / this.aspect, Math.max(marbleRU * 3.0, p.r * rScale));
    if (level.entry) this.carveCircle(level.entry.u, level.entry.v, Math.max(marbleRU * 3.6, 0.08 * rScale));
    // a spring sits in a little chamber with room above it, open towards where it bounces
    // (metric offsets: v distances are divided by the board's aspect)
    for (const sp of level.springs || []) {
      const up = d => d / this.aspect;
      this.carveCircle(sp.u, sp.v - up(sp.r * 0.3), sp.r + marbleRU * 1.7);
      this.carveCapsule(sp.u, sp.v - up(sp.r + 0.02), sp.u + sp.dir * 0.13, sp.v - up(0.05), marbleRU * 2.3);
    }
    for (const f of level.fans || []) this.carveCircle(f.u, f.v, 0.05);
    // Pre-carve welcoming V-funnel at the bottom exit so marbles glide straight out
    this.carveCapsule(0.45, 0.96, 0.55, 0.96, 0.055);
    this.carveCapsule(0.50, 0.92, 0.50, 1.02, 0.072);

    // Re-assert rock cells so pre-carving never accidentally chips a ledge
    for (const rock of this.rocks) this._stampRockGrid(rock);

    this.dirty = true;
    this._full = true;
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
        if (distSqToSegment(px, py, ax, ay, bx, by) <= rSq) this.grid[row + x] = CELL_ROCK;
      }
    }
  }

  // Is this mask texel part of a rock or the frame border (never carved, even in the look)?
  _maskProtected(u, v) {
    const bu = BORDER_CELLS / this.w, bv = BORDER_CELLS / this.h;
    if (u < bu || u > 1 - bu || v < bv) return true;
    if (v > 1 - bv && (u < EXIT_U_MIN || u > EXIT_U_MAX)) return true;
    const rocks = this.rocks, aspect = this.aspect;
    for (let k = 0; k < rocks.length; k++) {
      const r = rocks[k];
      if (distSqToSegment(u, v * aspect, r.u0, r.v0 * aspect, r.u1, r.v1 * aspect) <= r.r * r.r) return true;
    }
    return false;
  }

  carveCircle(u, v, rU = CARVE_R_U, opts) {
    return this.carveCapsule(u, v, u, v, rU, opts);
  }

  // Carve a smooth capsule from (u0, v0) to (u1, v1) with radius rU (fraction of board width).
  // Returns the shared result { carvedCells, hitRock, rockU, rockV, color } (read it straight away).
  carveCapsule(u0, v0, u1, v1, rU = CARVE_R_U) {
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

    if (carvedCells > 0) this._carveMask(u0, v0, u1, v1, rU);

    const res = this._res;
    res.carvedCells = carvedCells;
    res.hitRock = hitRock;
    res.rockU = rockU;
    res.rockV = rockV;
    res.color = this.sampleColorUV(u1, v1);
    return res;
  }

  // Lower the carve mask along the capsule: 0 inside, rising to 255 across the soft lip.
  _carveMask(u0, v0, u1, v1, rU) {
    const W = this.maskW, H = this.maskH / this.stages, aspect = this.aspect, off = this.stage * H;
    const band = this.bevelU, outer = rU + band;
    const ax = u0, ay = v0 * aspect, bx = u1, by = v1 * aspect;
    const x0 = Math.max(0, Math.floor((Math.min(u0, u1) - outer) * W));
    const x1 = Math.min(W - 1, Math.ceil((Math.max(u0, u1) + outer) * W));
    let y0 = Math.max(0, Math.floor((Math.min(v0, v1) - outer / aspect) * H));
    let y1 = Math.min(H - 1, Math.ceil((Math.max(v0, v1) + outer / aspect) * H));
    if (x1 < x0 || y1 < y0) return;
    const outerSq = outer * outer, mask = this.mask, inv = 255 / band;
    let changed = false;
    for (let y = y0; y <= y1; y++) {
      const v = (y + 0.5) / H, py = v * aspect, row = (y + off) * W;
      for (let x = x0; x <= x1; x++) {
        const u = (x + 0.5) / W;
        const dSq = distSqToSegment(u, py, ax, ay, bx, by);
        if (dSq >= outerSq) continue;
        const d = Math.sqrt(dSq);
        const val = d <= rU ? 0 : Math.round((d - rU) * inv);
        const i = row + x;
        if (val >= mask[i] || this._maskProtected(u, v)) continue;
        mask[i] = val;
        changed = true;
      }
    }
    if (!changed) return;
    y0 += off; y1 += off;
    if (!this.dirty || this._full) {
      if (!this._full) { this._dx0 = x0; this._dy0 = y0; this._dx1 = x1; this._dy1 = y1; }
    } else {
      if (x0 < this._dx0) this._dx0 = x0;
      if (y0 < this._dy0) this._dy0 = y0;
      if (x1 > this._dx1) this._dx1 = x1;
      if (y1 > this._dy1) this._dy1 = y1;
    }
    this.dirty = true;
  }

  // How much sand is left over (u, v) in the look: 0 = dug out .. 1 = untouched.
  maskAt(u, v) {
    const H = this.maskH / this.stages;
    const x = Math.max(0, Math.min(this.maskW - 1, Math.floor(u * this.maskW)));
    const y = Math.max(0, Math.min(H - 1, Math.floor(v * H))) + this.stage * H;
    return this.mask[y * this.maskW + x] / 255;
  }

  // Smoothly subdivide a quadratic Bezier curve (u0,v0) -> control (cu,cv) -> (u1,v1)
  // so brisk bare-hand arcs feel hand-scooped with zero sharp polygonal corners.
  carveCurve(u0, v0, cu, cv, u1, v1, rU = CARVE_R_U) {
    const chord = Math.hypot(u1 - u0, (v1 - v0) * this.aspect);
    const bend = Math.hypot(cu - (u0 + u1) * 0.5, (cv - (v0 + v1) * 0.5) * this.aspect);
    const steps = Math.max(1, Math.min(7, Math.ceil((chord + bend * 2.2) / Math.max(0.015, rU * 0.48))));
    if (steps === 1) return this.carveCapsule(u0, v0, u1, v1, rU);

    let totalCells = 0;
    let hitRock = false;
    let rockU = u1, rockV = v1;
    let px = u0, py = v0;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const omt = 1 - t;
      const nx = omt * omt * u0 + 2 * omt * t * cu + t * t * u1;
      const ny = omt * omt * v0 + 2 * omt * t * cv + t * t * v1;
      const res = this.carveCapsule(px, py, nx, ny, rU);
      totalCells += res.carvedCells;
      if (res.hitRock) { hitRock = true; rockU = res.rockU; rockV = res.rockV; }
      px = nx;
      py = ny;
    }
    const res = this._res;
    res.carvedCells = totalCells;
    res.hitRock = hitRock;
    res.rockU = rockU;
    res.rockV = rockV;
    return res;
  }

  // Send the carved part of the mask to the GPU. With a renderer only the dirty rectangle goes
  // (one texSubImage2D); without one (tests, first frame) the texture is flagged for upload.
  flushTexture(renderer = null) {
    if (!this.dirty) return false;
    this.dirty = false;
    if (!this.texture) { this._full = false; return true; }
    if (this._full || !renderer?.copyTextureToTexture) {
      this.texture.needsUpdate = true;
      this._full = false;
      this.uploads.full++;
      return true;
    }
    const r = this._region;
    r.min.x = this._dx0; r.min.y = this._dy0;
    r.max.x = this._dx1 + 1; r.max.y = this._dy1 + 1;
    this._dst.x = this._dx0; this._dst.y = this._dy0;
    try {
      renderer.copyTextureToTexture(this._srcTexture, this.texture, r, this._dst);
      this.uploads.partial++;
      this.uploads.texels += (r.max.x - r.min.x) * (r.max.y - r.min.y);
    } catch {
      this.texture.needsUpdate = true;
      this.uploads.full++;
    }
    return true;
  }

  dispose() {
    this.texture?.dispose();
    this._srcTexture?.dispose();
    this.texture = null;
    this._srcTexture = null;
  }
}

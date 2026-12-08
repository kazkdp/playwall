// Sand Carve: a tiny builder for merged, vertex-coloured static geometry (the depth world, the basin, the toys).
// Everything added ends up in ONE BufferGeometry, so a whole cavern full of crystals
// is one draw call. Flat normals per face, colours per vertex. Build-time only (it allocates).
import { BufferGeometry, Float32BufferAttribute, Color } from '@iwsdk/core';

export function seeded(seed) {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class GeoBuilder {
  constructor() {
    this.pos = [];
    this.nor = [];
    this.col = [];
    this._c = new Color();
  }

  get triangles() { return this.pos.length / 9; }

  // colour: hex (sRGB, as written) or [r, g, b] 0..1 linear; shade multiplies it
  _rgb(color, shade = 1) {
    const c = this._c;
    if (Array.isArray(color)) c.setRGB(color[0], color[1], color[2]);
    else c.setHex(color);
    return [c.r * shade, c.g * shade, c.b * shade];
  }

  tri(a, b, c, color, shade = 1) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    const rgb = Array.isArray(shade) ? null : this._rgb(color, shade);
    for (let k = 0; k < 3; k++) {
      const p = k === 0 ? a : (k === 1 ? b : c);
      this.pos.push(p[0], p[1], p[2]);
      this.nor.push(nx, ny, nz);
      const cc = rgb ?? this._rgb(color, shade[k]);
      this.col.push(cc[0], cc[1], cc[2]);
    }
  }

  // quad a-b-c-d counter-clockwise as seen from the front
  quad(a, b, c, d, color, shade = 1) {
    this.tri(a, b, c, color, shade);
    this.tri(a, c, d, color, shade);
  }

  // Axis-aligned box from (x0,y0,z0) to (x1,y1,z1). faces: which faces to emit.
  box(x0, y0, z0, x1, y1, z1, color, { shade = 1, faces = 'all' } = {}) {
    const all = faces === 'all';
    const want = f => all || faces.includes(f);
    if (want('front')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], color, shade);
    if (want('back')) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], color, shade * 0.7);
    if (want('left')) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], color, shade * 0.82);
    if (want('right')) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], color, shade * 0.82);
    if (want('top')) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], color, shade * 1.05);
    if (want('bottom')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], color, shade * 0.6);
  }

  // A carved block: a box whose front edges are chamfered (c metres), so it catches light like
  // dressed stone or a planed beam. Back face left out (nobody sees it).
  block(x0, y0, z0, x1, y1, z1, color, c = 0.004, shade = 1) {
    c = Math.min(c, (x1 - x0) * 0.3, (y1 - y0) * 0.3);
    const zf = z1, zc = z1 - c;
    const fx0 = x0 + c, fx1 = x1 - c, fy0 = y0 + c, fy1 = y1 - c;
    this.quad([fx0, fy0, zf], [fx1, fy0, zf], [fx1, fy1, zf], [fx0, fy1, zf], color, shade);
    this.quad([x0, y1, zc], [fx0, fy1, zf], [fx1, fy1, zf], [x1, y1, zc], color, shade * 1.12);  // top bevel
    this.quad([x0, y0, zc], [x1, y0, zc], [fx1, fy0, zf], [fx0, fy0, zf], color, shade * 0.7);   // bottom bevel
    this.quad([x0, y0, zc], [fx0, fy0, zf], [fx0, fy1, zf], [x0, y1, zc], color, shade * 0.95);  // left bevel
    this.quad([x1, y0, zc], [x1, y1, zc], [fx1, fy1, zf], [fx1, fy0, zf], color, shade * 0.85);  // right bevel
    this.box(x0, y0, z0, x1, y1, zc, color, { shade, faces: ['left', 'right', 'top', 'bottom'] });
  }

  // A cone pointing along -y (stalactite) or +y (stalagmite), n sides, flat shaded.
  cone(cx, cy, cz, r, h, color, n = 5, dir = -1, shade = 1, rot = 0) {
    const tip = [cx, cy + h * dir, cz];
    for (let i = 0; i < n; i++) {
      const a0 = rot + (i / n) * Math.PI * 2, a1 = rot + ((i + 1) / n) * Math.PI * 2;
      const p0 = [cx + Math.cos(a0) * r, cy, cz + Math.sin(a0) * r];
      const p1 = [cx + Math.cos(a1) * r, cy, cz + Math.sin(a1) * r];
      if (dir < 0) this.tri(p0, p1, tip, color, [shade * 0.9, shade * 0.9, shade * 0.55]);
      else this.tri(p1, p0, tip, color, [shade * 0.75, shade * 0.75, shade * 1.1]);
    }
  }

  // A crystal: an n-sided prism with a pointed tip, leaning along (dx, dy, dz).
  crystal(cx, cy, cz, r, h, dx, dy, dz, color, n = 6) {
    const l = Math.hypot(dx, dy, dz) || 1;
    dx /= l; dy /= l; dz /= l;
    // build a frame around the axis
    let ax = 1, ay = 0, az = 0;
    if (Math.abs(dx) > 0.9) { ax = 0; ay = 1; }
    let bx = dy * az - dz * ay, by = dz * ax - dx * az, bz = dx * ay - dy * ax;
    const bl = Math.hypot(bx, by, bz) || 1; bx /= bl; by /= bl; bz /= bl;
    const cxv = dy * bz - dz * by, cyv = dz * bx - dx * bz, czv = dx * by - dy * bx;
    const ring = (t, rr) => Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2;
      const ox = (Math.cos(a) * bx + Math.sin(a) * cxv) * rr, oy = (Math.cos(a) * by + Math.sin(a) * cyv) * rr, oz = (Math.cos(a) * bz + Math.sin(a) * czv) * rr;
      return [cx + dx * t + ox, cy + dy * t + oy, cz + dz * t + oz];
    });
    const base = ring(0, r), top = ring(h * 0.72, r * 0.92);
    const tip = [cx + dx * h, cy + dy * h, cz + dz * h];
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      this.quad(base[i], base[j], top[j], top[i], color, 0.85 + 0.25 * ((i % 3) / 2));
      this.tri(top[i], top[j], tip, color, 1.15);
    }
  }

  build() {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new Float32BufferAttribute(this.col, 3));
    g.computeBoundingSphere();
    return g;
  }
}

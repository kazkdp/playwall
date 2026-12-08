// Sand Carve: the treasure basin on the real floor (Kas 2026-12-08, part 2).
// Every marble that leaves the chute arcs into it and clinks to rest; a hand swipe splashes them
// up; the full crown launches the lot as the marble rain. A round wooden tub with brass bands, a
// dark bowl inside and a ring of glowing crystals on the rim: two draw calls (the tub, the
// crystals), plus a soft floor shadow from the props' shadow pool. physics.js has its shape.
import {
  Group, Mesh, LatheGeometry, TorusGeometry, Vector2, Float32BufferAttribute, Color,
  MeshStandardMaterial, MeshBasicMaterial, DoubleSide,
} from '@iwsdk/core';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GeoBuilder } from './geo-builder.js';
import { BASIN_R, BASIN_WALL, BASIN_H } from './physics.js';

const FLOOR = 0.016, CURVE = 0.6;

function tubGeometry() {
  const R = BASIN_R, W = BASIN_WALL, H = BASIN_H;
  const pts = [];
  // inside bowl from the centre out, up the inner wall, over the rim, down the outside
  for (let k = 0; k <= 6; k++) { const r = (k / 6) * R; pts.push(new Vector2(Math.max(0.0005, r), FLOOR + CURVE * r * r)); }
  pts.push(new Vector2(R, H - 0.006), new Vector2(R + 0.003, H + 0.004), new Vector2(R + W * 0.5, H + 0.009));
  pts.push(new Vector2(R + W - 0.003, H + 0.004), new Vector2(R + W, H - 0.006), new Vector2(R + W + 0.006, 0.01), new Vector2(R + W, 0));
  // LatheGeometry draws the outside of a profile that goes up; ours goes out and down, so reverse
  const geo = new LatheGeometry(pts.reverse(), 40).toNonIndexed();
  const pos = geo.attributes.position, n = pos.count, col = new Float32Array(n * 3), c = new Color();
  for (let i = 0; i < n; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), r = Math.hypot(x, z);
    const ang = Math.atan2(z, x);
    if (r < R - 0.001) c.setHex(0x3b2b45).multiplyScalar(0.75 + 0.5 * (r / R));          // the dark bowl
    else if (y > H - 0.004) c.setHex(0xe8c08a);                                            // the rim
    else {
      const stave = Math.abs(Math.sin(ang * 20)) < 0.08 ? 0.72 : 1;                       // wooden staves
      c.setHex(0x8a5530).multiplyScalar(stave * (0.8 + 0.25 * (y / H)));
    }
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new Float32BufferAttribute(col, 3));
  geo.deleteAttribute('uv');
  const bands = [0.025, 0.07].map(y => {
    const t = new TorusGeometry(R + W + 0.004, 0.0045, 6, 40).rotateX(Math.PI / 2).translate(0, y, 0).toNonIndexed();
    const m = t.attributes.position.count, a = new Float32Array(m * 3), b = new Color(0xd9a441);
    for (let i = 0; i < m; i++) { a[i * 3] = b.r; a[i * 3 + 1] = b.g; a[i * 3 + 2] = b.b; }
    t.setAttribute('color', new Float32BufferAttribute(a, 3));
    t.deleteAttribute('uv');
    return t;
  });
  const merged = mergeGeometries([geo, ...bands]);
  geo.dispose(); bands.forEach(b => b.dispose());
  return merged;
}

function crystalGeometry() {
  const gb = new GeoBuilder();
  const R = BASIN_R + BASIN_WALL * 0.5, H = BASIN_H + 0.006;
  const cols = [0x7cf7ff, 0xff8ad8, 0xffe066, 0x9cff8a, 0xb69cff, 0x7cf7ff];
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + 0.3;
    const x = Math.cos(a) * R, z = Math.sin(a) * R;
    gb.crystal(x, H, z, 0.011, 0.04, Math.cos(a) * 0.25, 1, Math.sin(a) * 0.25, cols[k], 5);
    gb.crystal(x + Math.cos(a + 1.6) * 0.012, H, z + Math.sin(a + 1.6) * 0.012, 0.007, 0.025, Math.cos(a) * 0.4, 1, Math.sin(a) * 0.4, cols[(k + 2) % 6], 5);
  }
  return { geo: gb.build(), triangles: gb.triangles };
}

export function createBasin({ parent }) {
  const root = new Group();
  parent.add(root);
  const tubGeo = tubGeometry();
  const tubMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.08, side: DoubleSide });
  const tub = new Mesh(tubGeo, tubMat);
  const cr = crystalGeometry();
  const crystalMat = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const crystals = new Mesh(cr.geo, crystalMat);
  root.add(tub, crystals);
  root.visible = false;
  let pulse = 0;

  return {
    root,
    triangles: tubGeo.attributes.position.count / 3 + cr.triangles,
    // a marble landed: the crystals flash
    flash(k = 1) { pulse = Math.min(1.6, pulse + 0.35 * k); },
    update(dt, time, basin) {
      if (!basin) { root.visible = false; return; }
      root.visible = true;
      root.position.set(basin.x, basin.y, basin.z);
      pulse = Math.max(0, pulse - dt * 2.5);
      const k = 0.85 + 0.15 * Math.sin(time * 2.2) + pulse * 0.6;
      crystalMat.color.setScalar(k);
    },
    dispose() {
      root.removeFromParent();
      tubGeo.dispose(); tubMat.dispose(); cr.geo.dispose(); crystalMat.dispose();
    },
  };
}

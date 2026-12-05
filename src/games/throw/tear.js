// Tears in Throw!'s paper wall (round 3B, Kas 2026-12-05: things can come
// from behind the wall; "the origami ... tear out from the white paper").
// A tear: the paper bulges, rips open in a ring of jagged flaps that fold
// back onto the wall, and shows the dark world behind it (a few sparks). The
// toy then climbs out through it (game.js). Then the flaps fold back and
// the paper closes, leaving a faint torn scar drawn on the wall (`scar`), so
// the paint that lands there later stays visible.
// Coordinates: the wall frame (x right, y up, z out), metres. Each tear is
// two meshes: the hole (a jagged dark disc) and its flaps (one geometry
// whose fold is animated by moving the flap tips).
import {
  Group, Mesh, BufferGeometry, BufferAttribute, MeshBasicMaterial, MeshStandardMaterial, DoubleSide,
} from '@iwsdk/core';
import { rand, clamp01, sfx } from '../kit.js';

const PAPER_COL = 0xfbf4e6;
const MAX_HOLES = 16;

// scar(x, y, rim): draw the mended tear on the wall (rim: points round x, y).
export function createTears(parent, scar = () => {}) {
  const group = new Group(); parent.add(group);
  const holeMat = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const flapMat = new MeshStandardMaterial({ color: PAPER_COL, roughness: .92, side: DoubleSide, flatShading: true });
  const tears = [];

  // r: size of the hole (m). Returns the tear; .open (0..1) says how far it has opened.
  // hold: seconds the tear stays open before it closes
  function tear(x, y, r = .085, hold = 1.1) {
    const n = 11 + Math.floor(rand(0, 4));
    const rim = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rand(-.12, .12), k = rand(.72, 1.08);
      rim.push([Math.cos(a) * r * k * 1.05, Math.sin(a) * r * k * .92]);
    }
    // the hole: a fan, dark at the centre, a little lighter at the rim
    const hp = [0, 0, 0], hc = [.01, .015, .05];
    for (const [px, py] of rim) { hp.push(px, py, 0); hc.push(.04, .06, .16); }
    const hidx = [];
    for (let i = 0; i < n; i++) hidx.push(0, 1 + i, 1 + (i + 1) % n);
    const hg = new BufferGeometry();
    hg.setAttribute('position', new BufferAttribute(new Float32Array(hp), 3));
    hg.setAttribute('color', new BufferAttribute(new Float32Array(hc), 3));
    hg.setIndex(hidx);
    const hole = new Mesh(hg, holeMat); hole.renderOrder = 2;
    hole.position.set(x, y, .0016); hole.scale.setScalar(.001); group.add(hole);
    // flaps: one triangle per rim edge; the tip starts at the centre (closed)
    // and ends folded back past the rim
    const fp = new Float32Array(n * 9);
    const flaps = new Mesh(new BufferGeometry(), flapMat);
    flaps.geometry.setAttribute('position', new BufferAttribute(fp, 3));
    flaps.position.set(x, y, .0022); flaps.renderOrder = 3; group.add(flaps);
    const tips = rim.map(([ax, ay], i) => {
      const [bx, by] = rim[(i + 1) % n];
      const mx = (ax + bx) / 2, my = (ay + by) / 2, back = rand(.35, .7);
      return { a: [ax, ay], b: [bx, by], inner: [mx * .04, my * .04], outer: [mx * (1 + back), my * (1 + back)], lift: rand(.02, .04), delay: rand(0, .08) };
    });
    const t = { x, y, r, rim, hole, flaps, tips, fp, t: 0, open: 0, hold };
    setFlaps(t, 0); tears.push(t);
    while (tears.length > MAX_HOLES) heal(tears[0]);
    // a paper rip: two crackly bursts
    sfx.noise({ type: 'bandpass', f: 2600, f2: 5200, q: 1.4, a: .004, d: .09, peak: .1 });
    sfx.noise({ type: 'bandpass', f: 1800, f2: 4200, q: 1.2, a: .004, d: .16, peak: .13, at: .07 });
    sfx.noise({ type: 'highpass', f: 5000, q: .7, a: .002, d: .05, peak: .05, at: .16 });
    return t;
  }
  function setFlaps(t, time) {
    const p = t.fp;
    t.tips.forEach((f, i) => {
      const k = clamp01((time - f.delay) / .28), e = 1 - Math.pow(1 - k, 3);
      const tx = f.inner[0] + (f.outer[0] - f.inner[0]) * e, ty = f.inner[1] + (f.outer[1] - f.inner[1]) * e;
      const tz = Math.sin(e * Math.PI) * f.lift + (time < .12 ? Math.sin(time / .12 * Math.PI) * .01 : 0); // the bulge before the rip
      p.set([f.a[0], f.a[1], 0, f.b[0], f.b[1], 0, tx, ty, tz + .0004 * e], i * 9);
    });
    t.flaps.geometry.attributes.position.needsUpdate = true;
    t.flaps.geometry.computeVertexNormals();
  }
  function heal(t) { if (!t.healing) t.healing = .001; }
  function remove(t) {
    const i = tears.indexOf(t); if (i >= 0) tears.splice(i, 1);
    t.hole.removeFromParent(); t.hole.geometry.dispose();
    t.flaps.removeFromParent(); t.flaps.geometry.dispose();
  }
  function update(dt) {
    for (const t of tears.slice()) {
      t.t += dt;
      if (t.t < .5) {
        t.hole.scale.setScalar(Math.max(.001, clamp01((t.t - .04) / .2)));
        setFlaps(t, t.t);
        t.open = clamp01((t.t - .05) / .25);
      } else if (t.t > t.hold && !t.healing) {
        // the flaps fold back in and the paper closes
        const u = t.t - t.hold;
        setFlaps(t, Math.max(0, .36 - u));
        t.hole.scale.setScalar(Math.max(.001, 1 - u / .3));
        if (u > .36) { scar(t.x, t.y, t.rim); remove(t); }
      }
      if (t.healing) {
        t.healing += dt;
        const k = Math.max(.001, 1 - t.healing / .4);
        t.hole.scale.setScalar(k); t.flaps.scale.setScalar(k);
        if (t.healing > .4) remove(t);
      }
    }
  }
  function clear() { for (const t of tears.slice()) heal(t); }
  function dispose() {
    for (const t of tears.slice()) remove(t);
    group.removeFromParent(); holeMat.dispose(); flapMat.dispose();
  }
  return { tear, update, clear, dispose, get list() { return tears; } };
}

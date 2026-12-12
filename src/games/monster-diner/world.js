import { T, mesh, group, Bake, lacquer, sin, clamp, red, ink, milk, gold } from './art.js';
import { harbour, windowCase } from './harbour.js';
export function street(root, w, h, y) {
  const bit = 0x80,
    night = { value: 0 },
    mat = lacquer(night, true);
  const s = new T.Shape(),
    a = w / 2 - 0.006,
    b = h / 2 - 0.006,
    r = Math.min(a, b, 0.053);
  s.moveTo(-a + r, -b);
  s.lineTo(a - r, -b);
  s.quadraticCurveTo(a, -b, a, -b + r);
  s.lineTo(a, b - r);
  s.quadraticCurveTo(a, b, a - r, b);
  s.lineTo(-a + r, b);
  s.quadraticCurveTo(-a, b, -a, b - r);
  s.lineTo(-a, -b + r);
  s.quadraticCurveTo(-a, -b, -a + r, -b);
  const mask = mesh(
    root,
    new T.ShapeGeometry(s),
    new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false }),
    0,
    0,
    -0.014,
  );
  mask.renderOrder = -90;
  const avenue = group(root, 0, y, 0);
  const paint = harbour(avenue, night, mat),
    frame = windowCase(root, w, h, mat);
  const crowd = Array.from({ length: 3 }, (_, i) => {
    const p = new Bake()
      .ball([0x5d3569, 0x163854, 0x325273][i % 3], 0, 0.37, 0, 0.212, 0.31, 0.17)
      .ball(ink, 0, 0.43, 0.12, 0.14, 0.09, 0.065);
    for (const j of [-1, 1])
      p.ball(milk, j * 0.055, 0.44, 0.185, 0.024, 0.034, 0.018, -1)
        .drum(gold, 0.113 * j, 0.67, 0, 0, 0.18, 0.057)
        .ball(ink, j * 0.082, 0.07, 0, 0.086, 0.071, 0.123);
    const walker = p.finish(avenue, mat);
    walker.scale.setScalar(0.67);
    return walker;
  });
  const blind = new Bake();
  for (let i = 0; i < 16; i++)
    blind.box(i % 2 ? 0xa8c5d3 : 0x839fb5, 0, (i * h) / 16 + h / 32, 0, w - 0.02, h / 16, 0.034, 0.009, 2);
  blind.box(red, 0, 0.024, 0, w - 0.02, 0.052, 0.048, 0.012);
  const shutter = blind.finish(root, mat, 0, -h / 2, -0.036);
  // PlaySystem may reset the game clip on transition. Restore only our bit.
  const materials = new Set();
  function seal() {
    root.traverse((o) => {
      if (o.material) materials.add(o.material);
    });
    apply();
  }
  function apply() {
    for (const m of materials) {
      if (m.stencilWrite && m.stencilRef === bit) continue;
      const write = m === mask.material;
      m.stencilWrite = true;
      m.stencilRef = m.stencilFuncMask = bit;
      m.stencilWriteMask = write ? bit : 0;
      m.stencilFunc = write ? T.AlwaysStencilFunc : T.EqualStencilFunc;
      m.stencilFail = m.stencilZFail = T.KeepStencilOp;
      m.stencilZPass = write ? T.ReplaceStencilOp : T.KeepStencilOp;
      m.userData.pwClip = true;
    }
  }
  return {
    seal,
    update(t, n, dt) {
      apply();
      const cycle = Math.max(0, n - 2) % 14;
      night.value += (clamp(Math.min(cycle, 14 - cycle) / 6) - night.value) * dt * 0.58;
      paint(t);
      frame(t, night.value);
      shutter.visible = t < 1.14;
      shutter.position.y = h * (0.52 - 1.02 * (1 - clamp(t / 1.14)) ** 2) + 0.003 * sin(t * 56);
      crowd.forEach((o, i) => {
        o.position.set(
          (((i * 3.73 + t * 0.58) % 9) - 4.5) * (i % 2 ? 1 : -1),
          -0.49 + 0.035 * Math.abs(sin(6 * t + i)),
          -1.9 - i * 0.49,
        );
        o.rotation.z = 0.13 * sin(6 * t + i);
      });
    },
  };
}

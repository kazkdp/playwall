// Portal Unfold (0.19, Kas's hub redesign): when a wall game opens, a neon
// loop round the tapped portal's hex morphs out to the wall's rectangle
// border, and the game is revealed inside it (a stencil window that grows
// with the loop). Going home it collapses back into the hex (Vacuum Collapse).
// The loop is N points on rays from the portal's centre; every point has its
// distance to the hex and to the rectangle on its ray, worked out once per
// launch (begin), so set(k) only blends two numbers per point. All buffers
// are made once; a frame allocates nothing. Wall-local coordinates, z = 0
// is the glass. The rays include the hex's 6 and the rectangle's 4 corners,
// so both shapes are exact; both are convex round the centre, so the window
// is a simple fan.
import {
  Group, Mesh, BufferGeometry, BufferAttribute, MeshBasicMaterial, Color,
  AdditiveBlending, NormalBlending, DoubleSide, LessStencilFunc, KeepStencilOp, ReplaceStencilOp,
} from '@iwsdk/core';
import { WINDOW_REF, BEHIND } from './glass-wall.js';

const N = 36;                 // points round the loop
const CORE = .0035, GLOW = .022;

export function createUnfold(parent) {
  const ang = new Float32Array(N), cs = new Float32Array(N), sn = new Float32Array(N);
  const rHex = new Float32Array(N), rRect = new Float32Array(N);
  const px = new Float32Array(N), py = new Float32Array(N);
  let cx = 0, cy = 0;

  // the line: a bright core (2 vertices per point) and a soft glow (3)
  const ribbon = (across, alphas) => {
    const g = new BufferGeometry(), pos = new Float32Array(N * across * 3), col = new Float32Array(N * across * 4), idx = [];
    for (let i = 0; i < N; i++) for (let j = 0; j < across; j++) col.set([1, 1, 1, alphas[j]], (i * across + j) * 4);
    for (let i = 0; i < N; i++) {
      const a = i * across, b = ((i + 1) % N) * across;
      for (let j = 0; j < across - 1; j++) idx.push(a + j, b + j, b + j + 1, a + j, b + j + 1, a + j + 1);
    }
    g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('color', new BufferAttribute(col, 4)); g.setIndex(idx);
    return g;
  };
  const lineMat = additive => new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, toneMapped: false, side: DoubleSide, blending: additive ? AdditiveBlending : NormalBlending });
  const coreGeo = ribbon(2, [1, 1]), glowGeo = ribbon(3, [0, 1, 0]);
  const core = new Mesh(coreGeo, lineMat(false)), glow = new Mesh(glowGeo, lineMat(true));
  core.renderOrder = 12; glow.renderOrder = 11;
  const loop = new Group(); loop.position.z = .004; loop.add(glow, core);
  core.frustumCulled = glow.frustumCulled = false;

  // the window: a fan from the centre, writing WINDOW_REF on the glass (the
  // game is drawn only there while it unfolds; see PlaySystem.clipToWindow)
  const fanGeo = new BufferGeometry(), fanPos = new Float32Array((N + 1) * 3), fanIdx = [];
  for (let i = 0; i < N; i++) fanIdx.push(0, 1 + i, 1 + (i + 1) % N);
  fanGeo.setAttribute('position', new BufferAttribute(fanPos, 3)); fanGeo.setIndex(fanIdx);
  const fan = new Mesh(fanGeo, new MeshBasicMaterial({
    colorWrite: false, depthWrite: false, depthTest: false,
    stencilWrite: true, stencilRef: WINDOW_REF, stencilFunc: LessStencilFunc, stencilFuncMask: BEHIND,
    stencilFail: KeepStencilOp, stencilZFail: ReplaceStencilOp, stencilZPass: ReplaceStencilOp,
  }));
  fan.renderOrder = -90; fan.frustumCulled = false;

  const group = new Group(); group.add(fan, loop); group.visible = false;
  parent.add(group);
  const color = new Color();

  return {
    group,
    // A new launch from cell {x, y, r} on a width x height wall.
    begin(cell, width, height) {
      cx = cell.x; cy = cell.y;
      const W = width / 2 - .003, H = height / 2 - .003, list = []; // on the outline's line
      for (let k = 0; k < 6; k++) list.push(k * Math.PI / 3);
      for (const [x, y] of [[W, H], [-W, H], [-W, -H], [W, -H]]) list.push(Math.atan2(y - cy, x - cx));
      const fill = N - list.length;
      for (let k = 0; k < fill; k++) list.push((k + .5) / fill * Math.PI * 2);
      list.forEach((a, i) => { list[i] = ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI); });
      list.sort((a, b) => a - b);
      const ap = cell.r * Math.sqrt(3) / 2, sixty = Math.PI / 3;
      for (let i = 0; i < N; i++) {
        const a = list[i]; ang[i] = a; cs[i] = Math.cos(a); sn[i] = Math.sin(a);
        // flat-top hex (corners at 0, 60, ... degrees): apothem / cos(off the edge's middle)
        rHex[i] = ap / Math.cos(a - (Math.floor(a / sixty) + .5) * sixty);
        const tx = cs[i] > 1e-6 ? (W - cx) / cs[i] : cs[i] < -1e-6 ? (-W - cx) / cs[i] : Infinity;
        const ty = sn[i] > 1e-6 ? (H - cy) / sn[i] : sn[i] < -1e-6 ? (-H - cy) / sn[i] : Infinity;
        rRect[i] = Math.min(tx, ty);
      }
      fanPos[0] = cx; fanPos[1] = cy; fanPos[2] = 0;
    },
    // k: 0 the hex .. 1 the wall's border. a: the line's brightness
    // (0 hides it). col: its colour. win: whether the window mask is drawn.
    set(k, a, col, win = true) {
      group.visible = a > .005 || win;
      fan.visible = win;
      for (let i = 0; i < N; i++) {
        const r = rHex[i] + (rRect[i] - rHex[i]) * k;
        px[i] = cx + cs[i] * r; py[i] = cy + sn[i] * r;
        fanPos[3 + i * 3] = px[i]; fanPos[4 + i * 3] = py[i]; fanPos[5 + i * 3] = 0;
      }
      fanGeo.attributes.position.needsUpdate = true;
      loop.visible = a > .005;
      if (!loop.visible) return;
      const cp = coreGeo.attributes.position.array, gp = glowGeo.attributes.position.array;
      for (let i = 0; i < N; i++) {
        const p = (i + N - 1) % N, n = (i + 1) % N;
        let nx = py[n] - py[p], ny = -(px[n] - px[p]);
        const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;     // outward normal (the points go anticlockwise)
        cp[i * 6] = px[i] - nx * CORE / 2; cp[i * 6 + 1] = py[i] - ny * CORE / 2; cp[i * 6 + 2] = 0;
        cp[i * 6 + 3] = px[i] + nx * CORE / 2; cp[i * 6 + 4] = py[i] + ny * CORE / 2; cp[i * 6 + 5] = 0;
        for (let j = 0; j < 3; j++) { const o = (j - 1) * GLOW; gp[i * 9 + j * 3] = px[i] + nx * o; gp[i * 9 + j * 3 + 1] = py[i] + ny * o; gp[i * 9 + j * 3 + 2] = -.0005; }
      }
      coreGeo.attributes.position.needsUpdate = true; glowGeo.attributes.position.needsUpdate = true;
      color.set(col);
      core.material.color.copy(color).lerp(WHITE, .35); glow.material.color.copy(color);
      core.material.opacity = Math.min(1, a); glow.material.opacity = Math.min(1, .7 * a);
    },
    hide() { group.visible = false; },
    dispose() { parent.remove(group); coreGeo.dispose(); glowGeo.dispose(); fanGeo.dispose(); core.material.dispose(); glow.material.dispose(); fan.material.dispose(); },
  };
}
const WHITE = new Color(0xffffff);

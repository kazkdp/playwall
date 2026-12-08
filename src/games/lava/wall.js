// Floor is Lava: the wall. All in the game's wall group (wall coordinates: x
// across, y up from the wall's centre, z out of the glass).
//   A chunky 3D arch round the wall's edges (z +0.02) in the world's tint.
//   Inside it, a window into the current world: 3-4 layers from just behind
//   the glass to about 4 m back (each world builds its own, worlds/*.js).
//   The window is a stencil trick like the wall's own portals: an invisible
//   mask the size of the opening writes 0x80 (replacing the wall's own
//   value, so the reactor never draws there), and every window material
//   draws only where the stencil holds 0x80. The brief suggested 0x04, but
//   the wall's own masks use the low five bits (glass 1, reactor 2, portals
//   3..31, src/play/glass-wall.js); 0x80 is what the other games' windows
//   use (Flumpkin's Soot World, Sand Carve's cave) and the pit uses 0x20.
//   While the wall's portal unfold or collapse is clipping this group
//   (material.userData.pwClip, PlaySystem.clipToWindow) the window hides,
//   and its own stencil comes back once the clip is gone.
//   The Core sticks out of the window (centre z +0.15) at the player's chest
//   height, in the world's colours.
//   Top left: three big 3D hearts that shatter when lost and reform when
//   healed. Top centre: one socket per gem in the level, filling as gems go
//   in. Top right: stone-carved badges: LVL, BEST LVL, SCORE and STREAK.
//   Game over: a big tablet over the core with the level reached and the best.
import {
  Group, Mesh, InstancedMesh, PlaneGeometry, SphereGeometry, OctahedronGeometry, ExtrudeGeometry, Shape, Path, ShapeGeometry,
  MeshBasicMaterial, MeshStandardMaterial, AdditiveBlending, Matrix4, Vector3, Quaternion, Color, FrontSide,
  AlwaysStencilFunc, EqualStencilFunc, ReplaceStencilOp, KeepStencilOp,
} from '@iwsdk/core';
import { canvasTex, textures } from '../kit.js';

export const WINDOW_BIT = 0x80;
const MAX_SOCKETS = 8;
const HEART_ON = new Color(0xff2f55), HEART_OFF = new Color(0x3a2a2e), SOCKET_OFF = new Color(0x2a2a30);

// a rounded-rectangle path with a taller arch on top
function archPath(p, w, h, r, rt) {
  const x0 = -w / 2, x1 = w / 2, y0 = -h / 2, y1 = h / 2;
  p.moveTo(x0 + r, y0); p.lineTo(x1 - r, y0); p.quadraticCurveTo(x1, y0, x1, y0 + r);
  p.lineTo(x1, y1 - rt); p.quadraticCurveTo(x1, y1, x1 - rt, y1);
  p.lineTo(x0 + rt, y1); p.quadraticCurveTo(x0, y1, x0, y1 - rt);
  p.lineTo(x0, y0 + r); p.quadraticCurveTo(x0, y0, x0 + r, y0);
  return p;
}

function tablet(g, x, y, w, h, label, value, hot) {
  const gr = g.createLinearGradient(0, y, 0, y + h);
  gr.addColorStop(0, '#77716c'); gr.addColorStop(1, '#46413d');
  g.fillStyle = gr; g.beginPath(); g.roundRect(x, y, w, h, h * 0.22); g.fill();
  g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 5; g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 2; g.beginPath(); g.roundRect(x + 5, y + 5, w - 10, h - 10, h * 0.18); g.stroke();
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const carve = (text, cy, px, color) => {
    g.font = `800 ${px}px system-ui, sans-serif`;
    g.fillStyle = 'rgba(0,0,0,.55)'; g.fillText(text, x + w / 2 + 2, cy + 2);
    g.fillStyle = 'rgba(255,255,255,.25)'; g.fillText(text, x + w / 2 - 1, cy - 1);
    g.fillStyle = color; g.fillText(text, x + w / 2, cy);
  };
  carve(label, y + h * 0.3, Math.round(h * 0.22), '#e8e0d8');
  carve(String(value), y + h * 0.68, Math.round(h * 0.42), hot ? '#ffd24a' : '#fff6ea');
}

export function createWall({ group, PW, PH, worlds }) {
  const root = new Group(); group.add(root);
  const disp = [];
  const keep = x => { disp.push(x); return x; };
  const B = Math.max(0.045, Math.min(0.09, Math.min(PW, PH) * 0.07));   // the arch's width
  const IW = PW - 2 * B, IH = PH - 2 * B;
  const rt = Math.min(IW, IH) * 0.22;

  // ---- the arch ----
  const outer = archPath(new Shape(), PW + 0.02, PH + 0.02, 0.04, rt + B);
  outer.holes.push(archPath(new Path(), IW, IH, 0.02, rt));
  const archGeo = keep(new ExtrudeGeometry(outer, { depth: 0.035, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.018, bevelSegments: 2, curveSegments: 10 }));
  const archMat = keep(new MeshStandardMaterial({ color: 0x2a2022, roughness: 0.85, metalness: 0.05, emissive: 0x000000 }));
  const arch = new Mesh(archGeo, archMat); arch.position.z = 0.02; root.add(arch);

  // ---- the window ----
  const maskMat = keep(new MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false, side: FrontSide }));
  const mask = new Mesh(keep(new ShapeGeometry(archPath(new Shape(), IW + 0.01, IH + 0.01, 0.02, rt))), maskMat);
  mask.position.z = 0.001; mask.renderOrder = -90;   // after the wall's own masks (-110 glass, -100 portals)
  root.add(mask);
  const winMats = [];
  const inWindow = m => { winMats.push(m); return m; };
  const container = new Group(); root.add(container);
  const windows = worlds.map(w => {
    const W = w.buildWallWindow(container, { PW: IW, PH: IH, inWindow });
    W.group.visible = false;
    W.group.traverse(o => { o.frustumCulled = false; });
    return W;
  });
  function applyStencil() {
    maskMat.stencilWrite = true; maskMat.stencilRef = WINDOW_BIT; maskMat.stencilFunc = AlwaysStencilFunc;
    maskMat.stencilWriteMask = 0xff; maskMat.stencilFuncMask = 0xff;
    maskMat.stencilFail = maskMat.stencilZFail = maskMat.stencilZPass = ReplaceStencilOp;
    for (const m of winMats) {
      m.stencilWrite = true; m.stencilRef = WINDOW_BIT; m.stencilFunc = EqualStencilFunc;
      m.stencilFuncMask = 0xff; m.stencilWriteMask = 0;
      m.stencilFail = m.stencilZFail = m.stencilZPass = KeepStencilOp;
    }
  }
  applyStencil();
  let stencilOk = true;

  // ---- the core ----
  const R = Math.max(0.13, Math.min(0.24, Math.min(IW, IH) * 0.2));
  const core = new Group(); root.add(core);
  const coreTex = worlds.map(w => keep(canvasTex(512, 256, (g, cw, ch) => w.drawCore(g, cw, ch))));
  const coreMat = keep(new MeshStandardMaterial({ map: coreTex[0], emissiveMap: coreTex[0], emissive: 0xffffff, emissiveIntensity: 1.1, roughness: 0.55 }));
  const ball = new Mesh(keep(new SphereGeometry(R, 32, 20)), coreMat); core.add(ball);
  const haloMat = keep(new MeshBasicMaterial({ map: textures().glow, color: 0xff6a1a, transparent: true, opacity: 0.6, blending: AdditiveBlending, depthWrite: false, toneMapped: false }));
  const halo = new Mesh(keep(new PlaneGeometry(R * 5, R * 5)), haloMat); halo.position.z = -0.02; halo.renderOrder = 2; core.add(halo);
  const shockMat = keep(new MeshBasicMaterial({ map: textures().ring, color: 0xffffff, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, toneMapped: false }));
  const shock = new Mesh(keep(new PlaneGeometry(1, 1)), shockMat); shock.renderOrder = 4; shock.visible = false; root.add(shock);

  // ---- hearts, top left on the arch ----
  const hs = new Shape(); hs.moveTo(0, -0.5);
  hs.bezierCurveTo(-1.1, 0.2, -0.6, 1.1, 0, 0.5); hs.bezierCurveTo(0.6, 1.1, 1.1, 0.2, 0, -0.5);
  const heartGeo = keep(new ExtrudeGeometry(hs, { depth: 0.35, bevelEnabled: true, bevelThickness: 0.15, bevelSize: 0.12, bevelSegments: 3, curveSegments: 10 }));
  heartGeo.center();
  const heartMat = keep(new MeshStandardMaterial({ color: 0xffffff, emissive: 0xff1040, emissiveIntensity: 0.45, roughness: 0.3 }));
  const hearts = new InstancedMesh(heartGeo, heartMat, 3); hearts.frustumCulled = false; root.add(hearts);
  const HS = Math.max(0.045, Math.min(0.075, B * 1.0)), topY = PH / 2 - B / 2, frontZ = 0.09;
  const heartX0 = -PW / 2 + B + HS * 1.2;
  for (let i = 0; i < 3; i++) hearts.setColorAt(i, HEART_ON);

  // ---- gem sockets, top centre ----
  const sockGeo = keep(new OctahedronGeometry(1, 0)); sockGeo.scale(0.75, 1.1, 0.75);
  const sockMat = keep(new MeshBasicMaterial({ color: 0xffffff, toneMapped: false }));
  const sockets = new InstancedMesh(sockGeo, sockMat, MAX_SOCKETS); sockets.frustumCulled = false; sockets.count = 0; root.add(sockets);
  for (let i = 0; i < MAX_SOCKETS; i++) sockets.setColorAt(i, SOCKET_OFF);
  const SS = Math.max(0.022, Math.min(0.036, B * 0.45)), sockGap = SS * 2.6;

  // ---- badges, top right ----
  const bw = Math.min(0.54, PW * 0.42), bh = bw * 128 / 640;
  const badgeTex = keep(canvasTex(640, 128, () => {}));
  const badge = new Mesh(keep(new PlaneGeometry(bw, bh)), keep(new MeshBasicMaterial({ map: badgeTex, transparent: true, depthWrite: false, toneMapped: false })));
  badge.position.set(PW / 2 - B - bw / 2 + 0.01, PH / 2 - B - bh / 2 + 0.005, frontZ); badge.renderOrder = 3; root.add(badge);
  const bLast = [-1, -1, -1, -1];
  // the game-over tablet
  const ow = Math.min(0.7, IW * 0.7), oh = ow * 0.42;
  const overTex = keep(canvasTex(640, 270, () => {}));
  const over = new Mesh(keep(new PlaneGeometry(ow, oh)), keep(new MeshBasicMaterial({ map: overTex, transparent: true, depthWrite: false, toneMapped: false })));
  over.visible = false; over.renderOrder = 3; root.add(over);

  const corePos = new Vector3(0, 0, 0.15);
  const coreCol = new Color(), coldCol = new Color(), glowCol = new Color(), accent = new Color();
  let cur = 0, coreEm = 1.1, shockT = 9, rumble = 0, cold = 0, warm = 3, showOver = 0;
  const heartT = [9, 9, 9], heartGone = [false, false, false];
  let nSock = 0, filled = 0;
  const sockT = new Float32Array(MAX_SOCKETS).fill(9);
  const _m = new Matrix4(), _q = new Quaternion(), _p = new Vector3(), _s = new Vector3(), _e = new Vector3(0, 1, 0), _c = new Color();

  const socketPos = (i, out) => out.set((i - (nSock - 1) / 2) * sockGap, topY, frontZ);
  function setWorld(i) {
    cur = i;
    const w = worlds[i], pal = w.palette;
    windows.forEach((W, k) => { W.group.visible = k === i && stencilOk; W.group.scale.setScalar(1); });
    archMat.color.set(pal.archTint); accent.set(pal.accentColor); archMat.emissive.copy(accent).multiplyScalar(0.08);
    coreMat.map = coreTex[i]; coreMat.emissiveMap = coreTex[i]; coreEm = w.coreEmissive ?? 1.1;
    glowCol.set(pal.coreGlow); coldCol.set(pal.coreCold); haloMat.color.copy(glowCol);
  }
  setWorld(0);

  return {
    R, corePos,
    setWorld,
    // y: where the core should sit (chest height), clamped into the window
    place(y) {
      const lo = -IH / 2 + R * 1.1, hi = IH / 2 - R * 1.2;
      core.position.set(0, Math.max(lo, Math.min(hi > lo ? hi : lo, y)), 0.15);
      corePos.copy(core.position);
    },
    blast() { shockT = 0; cold = 1; },
    rumble(k) { rumble = Math.max(rumble, k); },
    setLives(n) {
      for (let i = 0; i < 3; i++) { const gone = i >= n; if (gone !== heartGone[i]) heartT[i] = 0; heartGone[i] = gone; }
    },
    heartPos(i, out) { return out.set(heartX0 + i * HS * 2.5, topY, frontZ); },
    // sockets: n in this level, f filled
    sockets(n, f) {
      n = Math.min(MAX_SOCKETS, n);
      if (f > filled) for (let i = filled; i < f && i < n; i++) sockT[i] = 0;
      nSock = n; filled = f;
    },
    socketPos,
    // the badges (redrawn only when a number changes)
    badges(lvl, best, score, streak) {
      if (lvl === bLast[0] && best === bLast[1] && score === bLast[2] && streak === bLast[3]) return;
      bLast[0] = lvl; bLast[1] = best; bLast[2] = score; bLast[3] = streak;
      const c = badgeTex.image, g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height);
      tablet(g, 6, 8, 150, 112, 'LVL', lvl, false);
      tablet(g, 164, 8, 190, 112, 'BEST LVL', best, lvl >= best && lvl > 1);
      tablet(g, 362, 8, 272, 112, streak > 1 ? `SCORE · STREAK x${streak}` : 'SCORE', score, false);
      badgeTex.needsUpdate = true;
    },
    // the big game-over tablet (null hides it)
    over(s) {
      if (!s) { showOver = 0; over.visible = false; return; }
      const c = overTex.image, g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height);
      tablet(g, 10, 10, 300, 250, 'LVL REACHED', s.lvl, false);
      tablet(g, 330, 10, 300, 250, s.newBest ? 'NEW BEST LVL' : 'BEST LVL', s.best, s.newBest);
      overTex.needsUpdate = true; showOver = 0.001; over.visible = true;
    },
    update(dt, t) {
      // the wall's unfold/collapse clips this group: hide the window meanwhile
      const clip = !!archMat.userData.pwClip;
      if (clip) { if (stencilOk) { stencilOk = false; mask.visible = false; for (const W of windows) W.group.visible = false; } }
      else if (!stencilOk) { stencilOk = true; applyStencil(); mask.visible = true; warm = 3; setWorld(cur); }
      if (stencilOk) {
        // warm-up: every world's window draws once (tiny) so its shaders compile now
        if (warm > 0) {
          warm--;
          windows.forEach((W, k) => { if (k !== cur) { W.group.visible = warm > 0; W.group.scale.setScalar(1e-4); } });
        }
        windows[cur].update(dt, t);
      }
      rumble = Math.max(0, rumble - dt * 0.8); cold = Math.max(0, cold - dt * 0.6);
      shockT += dt;
      const sh = rumble * 0.012;
      ball.position.set(Math.sin(t * 53) * sh, Math.cos(t * 47) * sh, 0);
      ball.rotation.y = t * 0.15; ball.rotation.x = Math.sin(t * 0.3) * 0.2;
      const pulse = 0.9 + 0.2 * Math.sin(t * 2.2) + rumble * 0.6;
      coreMat.emissiveIntensity = coreEm * pulse * (1 - cold * 0.5);
      coreMat.color.setRGB(1, 1, 1).lerp(coldCol, cold * 0.6);
      haloMat.color.copy(glowCol).lerp(coldCol, cold); haloMat.opacity = 0.45 + 0.2 * Math.sin(t * 2.2) + rumble * 0.3;
      // hearts: bob; a lost one pops and shrinks away, a healed one grows back
      for (let i = 0; i < 3; i++) {
        heartT[i] += dt;
        const gone = heartGone[i], k = heartT[i];
        let s = HS * (1 + 0.06 * Math.sin(t * 3 + i));
        if (gone) s *= k < 0.12 ? 1 + k / 0.12 * 0.4 : Math.max(0.35, 1.4 - (k - 0.12) * 4);
        else if (k < 0.6) { const u = k / 0.6; s *= u < 0.7 ? u / 0.7 * 1.25 : 1.25 - (u - 0.7) / 0.3 * 0.25; }
        _p.set(heartX0 + i * HS * 2.5, topY + Math.sin(t * 2 + i) * 0.004, frontZ);
        _q.setFromAxisAngle(_e, gone ? 0 : Math.sin(t * 1.5 + i) * 0.35);
        _s.setScalar(Math.max(1e-4, s)); hearts.setMatrixAt(i, _m.compose(_p, _q, _s));
        hearts.setColorAt(i, gone && k > 0.12 ? HEART_OFF : HEART_ON);
      }
      hearts.instanceMatrix.needsUpdate = true; hearts.instanceColor.needsUpdate = true;
      // sockets
      const gem = worlds[cur].palette.crystalColor;
      for (let i = 0; i < nSock; i++) {
        sockT[i] += dt;
        const on = i < filled, k = sockT[i];
        let s = SS * (on ? 1 : 0.8);
        if (on && k < 0.4) s *= 1 + Math.sin(k / 0.4 * Math.PI) * 0.6;
        socketPos(i, _p); _q.setFromAxisAngle(_e, t * (on ? 1.2 : 0.3) + i);
        _s.setScalar(s); sockets.setMatrixAt(i, _m.compose(_p, _q, _s));
        sockets.setColorAt(i, on ? _c.set(gem).multiplyScalar(0.9 + 0.3 * Math.sin(t * 4 + i)) : SOCKET_OFF);
      }
      sockets.count = nSock; sockets.visible = nSock > 0;
      sockets.instanceMatrix.needsUpdate = true; if (sockets.instanceColor) sockets.instanceColor.needsUpdate = true;
      // the shockwave round the core after a hit
      const sw = Math.min(1, shockT / 0.8);
      shockMat.opacity = shockT < 0.8 ? (1 - sw) * 0.9 : 0; shock.visible = shockMat.opacity > 0.01;
      if (shock.visible) { shock.position.set(corePos.x, corePos.y, 0.05); shock.scale.setScalar(R * 2 + sw * Math.max(IW, IH) * 1.2); shockMat.color.copy(coldCol); }
      // the game-over tablet floats in over the core
      if (over.visible) {
        showOver = Math.min(1, showOver + dt * 1.5);
        const u = 1 - Math.pow(1 - showOver, 3);
        over.position.set(0, Math.min(IH / 2 - oh / 2 - 0.02, corePos.y + R + oh / 2 + 0.05) + (1 - u) * 0.1, 0.2);
        over.scale.setScalar(0.6 + 0.4 * u);
      }
    },
    dispose() {
      for (const W of windows) W.dispose();
      root.removeFromParent(); hearts.dispose(); sockets.dispose();
      for (const d of disp) d.dispose?.();
    },
  };
}

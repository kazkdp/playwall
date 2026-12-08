// Floor is Lava: the wall (Kas, 2026-12-08 14:30: no fake layer on top of
// the wall; use the wall and real depth, like Flumpkin Catch's Soot World).
// The wall's own glass and outline stay the only frame. Behind the glass the
// whole pane is a window into the world (the lava valley, worlds/lava.js):
// an invisible mask on the glass writes 0x80 (replacing the wall's value, so
// the reactor never draws there) and everything behind the glass draws only
// where the stencil holds 0x80, so it is only ever seen through the glass.
// The pit uses 0x20 (chasm.js); the wall's own masks use the low five bits
// and 64. While the wall's portal unfold/collapse clips this group
// (material.userData.pwClip, PlaySystem.clipToWindow) the window hides, and
// its stencil comes back once the clip is gone.
// Built into that world, not stuck on top of it:
//   the Volcano Core, a magma orb hanging over the river just behind the
//   glass at the player's chest height, pouring a lava fall into the river;
//   three magma hearts on a rock shelf out of the left cliff (a lost one cools to
//   dark rock, a healed one glows again);
//   the level carved into a basalt slab on a shelf out of the right cliff.
import {
  Group, Mesh, PlaneGeometry, SphereGeometry, BoxGeometry, ExtrudeGeometry, Shape,
  MeshBasicMaterial, MeshStandardMaterial, ShaderMaterial, BufferAttribute, Vector3, Color, FrontSide, DoubleSide,
  AlwaysStencilFunc, EqualStencilFunc, ReplaceStencilOp, KeepStencilOp,
} from '@iwsdk/core';
import { canvasTex } from '../kit.js';
import { NOISE } from './worlds/common.js';

export const WINDOW_BIT = 0x80;

function carve(tex, lines) {
  const c = tex.image, g = c.getContext('2d'), w = c.width, h = c.height;
  g.fillStyle = '#2a2322'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 500; i++) { const v = 30 + Math.random() * 30 | 0; g.fillStyle = `rgba(${v},${v - 4},${v - 6},.6)`; g.fillRect(Math.random() * w, Math.random() * h, 3, 3); }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const [text, y, px] of lines) {
    if (!text) continue;
    g.font = `900 ${px}px system-ui, sans-serif`;
    g.fillStyle = 'rgba(0,0,0,.7)'; g.fillText(text, w / 2 + 3, y + 3);
    g.shadowColor = '#ff6a12'; g.shadowBlur = 18; g.fillStyle = '#ffb347'; g.fillText(text, w / 2, y); g.shadowBlur = 0;
  }
  tex.needsUpdate = true;
}

// floorY: the real floor in wall coordinates; riverX0: the pit's middle (x)
export function createWall({ group, PW, PH, worlds, floorY, riverX0 = 0 }) {
  const root = new Group(); group.add(root);
  const disp = [];
  const keep = x => { disp.push(x); return x; };
  const mats = [];
  const inWindow = m => { mats.push(m); return m; };

  // ---- the window: a mask on the glass, the world behind it ----
  const maskMat = keep(new MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false, side: FrontSide }));
  const mask = new Mesh(keep(new PlaneGeometry(PW - 0.008, PH - 0.008)), maskMat);
  mask.position.z = 0.001; mask.renderOrder = -90;   // after the wall's own masks (-110 glass, -100 portals)
  root.add(mask);
  const container = new Group(); root.add(container);
  const windows = worlds.map(w => {
    const W = w.buildWallWindow(container, { PW, PH, inWindow, floorY, riverX0 });
    W.group.visible = false;
    return W;
  });
  const props = new Group(); container.add(props);

  // ---- the core: a magma orb over the river, pouring a lava fall ----
  const R = Math.max(0.14, Math.min(0.2, Math.min(PW, PH) * 0.17));
  const core = new Group(); props.add(core);
  const coreTex = keep(canvasTex(512, 256, (g, cw, ch) => worlds[0].drawCore(g, cw, ch)));
  const coreMat = inWindow(keep(new MeshStandardMaterial({ map: coreTex, emissiveMap: coreTex, emissive: 0xffffff, emissiveIntensity: 1.1, roughness: 0.55 })));
  const ball = new Mesh(keep(new SphereGeometry(R, 32, 20)), coreMat); core.add(ball);
  const fallU = { uT: { value: 0 }, uCold: { value: 0 } };
  const fallMat = inWindow(keep(new ShaderMaterial({
    uniforms: fallU, side: DoubleSide,
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uT, uCold; varying vec2 vUv;
      ${NOISE}
      void main() {
        float x = abs(vUv.x - 0.5) * 2.0;
        float f = fbm(vec2(vUv.x * 4.0, vUv.y * 6.0 + uT * 1.6));
        float edge = smoothstep(1.0, 0.55 + 0.25 * f, x);
        if (edge < 0.02) discard;
        vec3 c = mix(vec3(0.8, 0.12, 0.0), vec3(1.0, 0.7, 0.15), f) * (1.2 + 0.6 * (1.0 - x));
        c = mix(c, vec3(0.12, 0.1, 0.12), uCold * 0.6);
        gl_FragColor = vec4(c, 1.0);
      }`,
  })));
  const fallGeo = keep(new PlaneGeometry(1, 1)); fallGeo.translate(0, -0.5, 0);
  const fall = new Mesh(fallGeo, fallMat); props.add(fall);

  // ---- hearts on a basalt ledge, top left ----
  // Lambert: no specular sheen (a rough Standard rock still went pale grey at
  // the grazing angle a shelf is seen at)
  // Unlit with baked shading: any lit material went pale grey here (the
  // app's lights are set for the bright wall); tops dark basalt, sides
  // darker, undersides warm from the lava below.
  const rockMat = inWindow(keep(new MeshBasicMaterial({ vertexColors: true, toneMapped: false })));
  const shadeRock = g => {
    const N = g.attributes.normal, P = g.attributes.position, C = new Float32Array(P.count * 3);
    for (let i = 0; i < P.count; i++) {
      const ny = N.getY(i), n = 0.85 + 0.3 * Math.sin(P.getX(i) * 53 + P.getZ(i) * 29);
      // linear values (vertex colours skip the sRGB decode): 0.02 is dark basalt
      const c = ny > 0.5 ? [0.022, 0.014, 0.012] : ny < -0.5 ? [0.3, 0.045, 0.006] : [0.009, 0.006, 0.006];
      C[i * 3] = c[0] * n; C[i * 3 + 1] = c[1] * n; C[i * 3 + 2] = c[2] * n;
    }
    g.setAttribute('color', new BufferAttribute(C, 3));
    return g;
  };
  // hearts and slab sit either side of the core, never behind it, so on a
  // narrow wall they shrink to fit
  const coreX = Math.max(-PW / 2 + R * 2, Math.min(PW / 2 - R * 2, riverX0));
  const roomL = coreX - R * 1.6 - (-PW / 2 + 0.08), roomR = PW / 2 - 0.08 - (coreX + R * 1.6);
  const HS = Math.max(0.025, Math.min(0.055, PW * 0.04, roomL / 7.6)), Z = -0.45;
  const lx = -PW / 2 + 0.08 + HS * 3.75, ly = PH / 2 - 0.08 - HS;
  const ledgeW = HS * 7.5, ledgeY = ly - HS * 1.1;
  // a rock shelf jutting out of the valley's left cliff (it runs on past the
  // glass's edge, so it reads as part of the cliff, not a stand)
  const shelf = (x0, x1, y, depth) => {
    const g = keep(new BoxGeometry(x1 - x0, 0.06, depth, 6, 1, 2));
    const P = g.attributes.position;
    for (let i = 0; i < P.count; i++) P.setY(i, P.getY(i) + Math.sin(P.getX(i) * 31 + P.getZ(i) * 17) * 0.012);
    g.computeVertexNormals(); shadeRock(g);
    const m = new Mesh(g, rockMat); m.position.set((x0 + x1) / 2, y, Z); props.add(m);
    return m;
  };
  shelf(-PW / 2 - 0.3, lx + ledgeW / 2, ledgeY, 0.18);
  const hs = new Shape(); hs.moveTo(0, -0.5);
  hs.bezierCurveTo(-1.1, 0.2, -0.6, 1.1, 0, 0.5); hs.bezierCurveTo(0.6, 1.1, 1.1, 0.2, 0, -0.5);
  const heartGeo = keep(new ExtrudeGeometry(hs, { depth: 0.35, bevelEnabled: true, bevelThickness: 0.15, bevelSize: 0.12, bevelSegments: 3, curveSegments: 10 }));
  heartGeo.center();
  // one material each: a lost heart loses its glow too
  const hearts = [0, 1, 2].map(i => {
    const m = new Mesh(heartGeo, inWindow(keep(new MeshStandardMaterial({ color: 0xff3a1a, emissive: 0xff3010, emissiveIntensity: 0.9, roughness: 0.4 }))));
    m.position.set(lx + (i - 1) * HS * 2.5, ly, Z); m.scale.setScalar(HS); props.add(m);
    return m;
  });

  // ---- the level slab, top right ----
  const sw = Math.max(0.13, Math.min(0.32, PW * 0.24, roomR)), sh = sw * 0.55;
  const slabTex = keep(canvasTex(512, 280, () => {}));
  const slabMat = inWindow(keep(new MeshBasicMaterial({ map: slabTex, toneMapped: false })));
  const sx = PW / 2 - 0.08 - sw / 2, sy = PH / 2 - 0.08 - sh / 2;
  const slab = new Mesh(keep(shadeRock(new BoxGeometry(sw, sh, 0.06))), [rockMat, rockMat, rockMat, rockMat, slabMat, rockMat]);
  slab.position.set(sx, sy, Z); slab.rotation.y = -0.12; props.add(slab);
  shelf(sx - sw / 2 - 0.04, PW / 2 + 0.3, sy - sh / 2 - 0.03, 0.18);
  let slab0 = '';

  container.traverse(o => { o.frustumCulled = false; });

  function applyStencil() {
    maskMat.stencilWrite = true; maskMat.stencilRef = WINDOW_BIT; maskMat.stencilFunc = AlwaysStencilFunc;
    maskMat.stencilWriteMask = 0xff; maskMat.stencilFuncMask = 0xff;
    maskMat.stencilFail = maskMat.stencilZFail = maskMat.stencilZPass = ReplaceStencilOp;
    for (const m of mats) {
      m.stencilWrite = true; m.stencilRef = WINDOW_BIT; m.stencilFunc = EqualStencilFunc;
      m.stencilFuncMask = 0xff; m.stencilWriteMask = 0;
      m.stencilFail = m.stencilZFail = m.stencilZPass = KeepStencilOp;
    }
  }
  applyStencil();
  let open = true, cur = 0;

  const corePos = new Vector3(riverX0, 0, -0.1);
  const coldCol = new Color(0x9fe8ff), white = new Color(1, 1, 1), dark = new Color(0x2a2224), hot = new Color(0xff3a1a);
  let rumble = 0, cold = 0;
  const heartT = [9, 9, 9], heartGone = [false, false, false];

  function setWorld(i) { cur = i; windows.forEach((W, k) => { W.group.visible = k === i && open; }); }
  setWorld(0);

  return {
    R, corePos,
    setWorld,
    // y: where the core should hang (chest height), kept inside the glass
    place(y) {
      const lo = -PH / 2 + R * 1.3, hi = PH / 2 - R * 1.3;
      const cx = Math.max(-PW / 2 + R * 2, Math.min(PW / 2 - R * 2, riverX0));
      core.position.set(cx, Math.max(lo, Math.min(hi > lo ? hi : lo, y)), corePos.z);
      corePos.copy(core.position);
      const top = core.position.y - R * 0.7, len = Math.max(0.05, top - floorY);
      fall.position.set(cx, top, corePos.z - 0.02); fall.scale.set(R * 0.9, len, 1);
    },
    blast() { cold = 1; },
    rumble(k) { rumble = Math.max(rumble, k); },
    setLives(n) { for (let i = 0; i < 3; i++) { const gone = i >= n; if (gone !== heartGone[i]) heartT[i] = 0; heartGone[i] = gone; } },
    heartPos(i, out) { return out.copy(hearts[i].position); },
    // the slab: the level, and at game over the level reached and the best
    slab(lvl, best, over) {
      const k = `${lvl}|${best}|${over}`;
      if (k === slab0) return;
      slab0 = k;
      if (over) carve(slabTex, [[`LEVEL ${lvl}`, 95, 92], [`BEST ${best}`, 205, 70]]);
      else carve(slabTex, [[`LEVEL ${lvl}`, 120, 110], [best > 1 ? `BEST ${best}` : '', 225, 50]]);
    },
    update(dt, t) {
      // the wall's unfold/collapse clips this group: hide the window meanwhile
      const clip = !!maskMat.userData.pwClip;
      if (clip && open) { open = false; mask.visible = false; props.visible = false; for (const W of windows) W.group.visible = false; }
      else if (!clip && !open) { open = true; applyStencil(); mask.visible = true; props.visible = true; setWorld(cur); }
      if (open) windows[cur].update(dt, t);
      rumble = Math.max(0, rumble - dt * 0.8); cold = Math.max(0, cold - dt * 0.5);
      fallU.uT.value = t; fallU.uCold.value = cold;
      const shk = rumble * 0.012;
      ball.position.set(Math.sin(t * 53) * shk, Math.cos(t * 47) * shk, 0);
      ball.rotation.y = t * 0.15; ball.rotation.x = Math.sin(t * 0.3) * 0.2;
      coreMat.emissiveIntensity = (0.9 + 0.2 * Math.sin(t * 2.2) + rumble * 0.6) * (1 - cold * 0.6);
      coreMat.color.copy(white).lerp(coldCol, cold * 0.6);
      // hearts: a lost one pops, then cools to dark rock; a healed one glows back
      for (let i = 0; i < 3; i++) {
        heartT[i] += dt;
        const gone = heartGone[i], k = heartT[i], h = hearts[i], m = h.material;
        let s = HS * (1 + 0.05 * Math.sin(t * 3 + i));
        if (gone && k < 0.25) s *= 1 + Math.sin(k / 0.25 * Math.PI) * 0.4;
        if (!gone && k < 0.6) s *= 0.7 + 0.3 * (k / 0.6) + Math.sin(k / 0.6 * Math.PI) * 0.3;
        h.scale.setScalar(s);
        h.rotation.y = gone ? 0.3 : Math.sin(t * 1.5 + i) * 0.3;
        const cool = gone ? Math.min(1, k / 0.5) : Math.max(0, 1 - k / 0.4);
        m.color.copy(hot).lerp(dark, cool); m.emissiveIntensity = 0.9 * (1 - cool);
      }
    },
    dispose() {
      for (const W of windows) W.dispose();
      root.removeFromParent();
      for (const d of disp) d.dispose?.();
    },
  };
}

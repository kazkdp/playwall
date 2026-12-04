// Hex Power (ported from vrtest hex-wall.html, the original Hex Power Wall
// game and the look the PlayWall wall grew from). Tap the glowing hexes of the
// reactor's colour; their energy races along a conduit into the reactor and
// fills it. A full reactor bursts with confetti, takes the next colour and
// starts again. Star hexes count double; from the third round the targets hop
// about. Other colours just wobble. No timer (the vrtest timer switch is
// gone), no numbers on the reactor: the liquid and the ring show the fill.
import * as THREE from '@iwsdk/core';
import { legacyStage, hexPieces, V, HEX_R, CORE_R, sndTile, sndDock, sndFanfare, sndWrong } from './hexkit.js';

const PALETTE = [
  { name: 'Purple', css: '#d500f9', cssLight: '#ea80fc', cssDark: '#4a0072', hex: 0xd500f9, emissive: 0xaa00ff, rim: 0xf3e5f5, halo: 0xea80fc },
  { name: 'Blue', css: '#00b0ff', cssLight: '#80d8ff', cssDark: '#004c8c', hex: 0x00b0ff, emissive: 0x0091ea, rim: 0xb3e5fc, halo: 0x40c4ff },
  { name: 'Pink', css: '#ff4081', cssLight: '#ff80ab', cssDark: '#880e4f', hex: 0xff4081, emissive: 0xf50057, rim: 0xffcce0, halo: 0xff80ab },
  { name: 'Gold', css: '#ffc400', cssLight: '#ffe57f', cssDark: '#8d6e00', hex: 0xffc400, emissive: 0xffab00, rim: 0xfff8e1, halo: 0xffd740 },
  { name: 'Green', css: '#00e676', cssLight: '#b9f6ca', cssDark: '#005005', hex: 0x00e676, emissive: 0x00c853, rim: 0xd0f8ce, halo: 0x69f0ae },
];
const STAGE_TARGETS = [10, 12, 9, 14, 11, 16, 13, 18];

const preview = {
  back(g, w, h) {
    const gr = g.createRadialGradient(w / 2, h / 2, 6, w / 2, h / 2, w * .62);
    gr.addColorStop(0, '#0f2530'); gr.addColorStop(1, '#060d12'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(64,196,255,0.25)'; g.lineWidth = 3;
    for (let i = 0; i < 14; i++) { let x = (i * 71) % w, y = (i * 43) % h; g.beginPath(); g.moveTo(x, y); x += 40; g.lineTo(x, y); y += 30; g.lineTo(x, y); g.stroke(); }
  },
  build(group, { r, depth }) {
    const cols = [0xd500f9, 0x00b0ff, 0xd500f9, 0xffc400, 0xd500f9, 0x00e676];
    const geo = new THREE.CylinderGeometry(r * .17, r * .17, r * .06, 6).rotateX(Math.PI / 2);
    const tiles = cols.map((c, i) => {
      const a = i / cols.length * Math.PI * 2;
      const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: .8, roughness: .2 }));
      m.position.set(Math.cos(a) * r * .58, Math.sin(a) * r * .58, depth * .35); group.add(m);
      return m;
    });
    const core = new THREE.Mesh(new THREE.CylinderGeometry(r * .26, r * .26, r * .08, 6).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x0a161c, emissive: 0xd500f9, emissiveIntensity: .3 }));
    core.position.z = depth * .3; group.add(core);
    return { update(dt, t) {
      tiles.forEach((m, i) => { const on = (Math.floor(t * 1.5) + i) % 3 === 0; m.scale.setScalar(on ? 1.15 + Math.sin(t * 8) * .05 : .9); m.material.emissiveIntensity = on ? 1.4 : .4; });
      core.material.emissiveIntensity = .3 + .3 * Math.sin(t * 3);
    } };
  },
};

export default {
  id: 'hexpower', title: 'Hex Power', color: 0x00e5ff, preview,
  icon(g, w, h) {
    g.fillStyle = '#0f2530'; g.fillRect(0, 0, w, h);
    const hx = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.fill(); };
    hx(w / 2, h / 2, w * .18, '#d500f9');
    [[.22, .3, '#d500f9'], [.78, .3, '#00b0ff'], [.22, .7, '#ffc400'], [.78, .7, '#d500f9']].forEach(([x, y, c]) => hx(w * x, h * y, w * .1, c));
  },
  create({ PW, PH, group, fx }) {
    const L = legacyStage(group, fx, PW, PH);
    const K = hexPieces(L);
    const stage = L.stage, W = L.PWu, H = L.PHu;
    stage.add(K.circuitBackdrop());
    const R = HEX_R, HIT_R = R * 1.18;
    const state = { stage: 1, colorIdx: 0, required: 10, collected: 0, docked: 0, fill: 0, clearPause: 0, swapT: 0, combo: 0, lastHit: -10, flash: 0, hits: 0, time: 0 };

    // sockets: the whole honeycomb, with a hole for the reactor
    const B = K.hexBoard(W, H, { hole: CORE_R + R * 1.05 });
    const tiles = B.tiles.map(t => Object.assign(t, { lit: false, color: 0, sup: false, vis: null, nudge: 0, pop: 1, wave: 0 }));
    K.addSockets(stage, tiles);
    const frameMat = K.neonFrame(stage, W, H, 0x00e5ff);

    // lit tile visuals, pooled
    const pool = [];
    for (let i = 0; i < 18; i++) { const p = K.makeHexPiece(stage, R); p.g.visible = false; pool.push(p); }
    function lightTile(t, colorIdx, sup = false) {
      const pal = PALETTE[colorIdx];
      if (!t.vis) { t.vis = pool.find(p => !p.used); if (!t.vis) return; t.vis.used = true; }
      t.lit = true; t.color = colorIdx; t.sup = sup; t.pop = 0;
      t.vis.g.visible = true; t.vis.g.position.set(t.x, 0, t.z);
      t.vis.paint(pal, { rim: sup ? 0xffffff : pal.rim, sigil: sup });
    }
    function idleTile(t) { t.lit = false; t.sup = false; if (t.vis) { t.vis.g.visible = false; t.vis.used = false; t.vis = null; } }

    const reactor = K.makeReactor(stage, () => ({ pal: PALETTE[state.colorIdx], fill: state.fill, segs: state.required, done: state.docked }));
    const ripples = K.makeHexRipples(stage);
    const packets = K.makePackets(stage, p => {
      state.docked = Math.min(state.required, state.docked + p.units);
      state.fill = Math.min(1, state.docked / state.required);
      reactor.pulse(); ripples.add(0, 0, p.pal.halo, 1.5, .032);
      sndDock(state.fill);
    });

    const lastHitLocal = V();
    const activeTargetUnits = () => { let n = 0; for (const t of tiles) if (t.lit && t.color === state.colorIdx) n += t.sup ? 2 : 1; return n; };
    function topUp(exclude = null) {
      const remaining = Math.max(0, state.required - state.collected);
      let deficit = Math.min(remaining, Math.max(3, Math.min(5, Math.floor(tiles.length * .34)))) - activeTargetUnits();
      if (deficit <= 0) return;
      let cands = tiles.filter(t => !t.lit && t !== exclude);
      if (!cands.length) cands = tiles.filter(t => t.lit && t.color !== state.colorIdx && t !== exclude);
      for (const t of cands) t.score = Math.random() + Math.min(.12, Math.hypot(t.x - lastHitLocal.x, t.z - lastHitLocal.z)) * 4;
      cands.sort((a, b) => b.score - a.score);
      const hasSuper = tiles.some(t => t.lit && t.color === state.colorIdx && t.sup);
      for (let i = 0; deficit > 0 && i < cands.length; i++) {
        const sup = state.stage >= 2 && !hasSuper && deficit >= 2 && Math.random() < .25;
        lightTile(cands[i], state.colorIdx, sup);
        deficit -= sup ? 2 : 1;
      }
    }
    function startStage(advance) {
      if (advance) { state.stage++; state.colorIdx = (state.colorIdx + 1) % PALETTE.length; }
      const i = (state.stage - 1) % STAGE_TARGETS.length, cycle = Math.floor((state.stage - 1) / STAGE_TARGETS.length);
      state.required = Math.min(STAGE_TARGETS[i] + cycle * 2, 20);
      state.collected = state.docked = 0; state.fill = 0; state.clearPause = 0; state.swapT = 0; state.combo = 0;
      packets.clear(); reactor.reset();
      for (const t of tiles) idleTile(t);
      topUp(null);
      const idle = tiles.filter(t => !t.lit).sort(() => Math.random() - .5);
      const distractors = Math.min(idle.length - 1, Math.min(7, 4 + Math.floor(state.stage / 2)));
      for (let k = 0; k < distractors; k++) { let c = Math.floor(Math.random() * PALETTE.length); if (c === state.colorIdx) c = (c + 1) % PALETTE.length; lightTile(idle[k], c); }
      ripples.add(0, 0, PALETTE[state.colorIdx].halo, 2.2, .032);
    }
    function shiftOneTarget() {
      const act = tiles.filter(t => t.lit && t.color === state.colorIdx), idle = tiles.filter(t => !t.lit);
      if (!act.length || !idle.length) return;
      const src = act[Math.floor(Math.random() * act.length)], dst = idle[Math.floor(Math.random() * idle.length)];
      const sup = src.sup;
      idleTile(src); lightTile(dst, state.colorIdx, sup);
      ripples.add(dst.x, dst.z, PALETTE[state.colorIdx].halo, .9);
    }
    function hit(t) {
      const pal = PALETTE[t.color];
      const wp = V(t.x, .02, t.z);
      if (t.color === state.colorIdx) {
        const units = t.sup ? 2 : 1;
        state.combo = state.time - state.lastHit < 2.2 ? state.combo + 1 : 0;
        state.lastHit = state.time;
        lastHitLocal.set(t.x, 0, t.z);
        ripples.add(t.x, t.z, pal.halo, t.sup ? 1.4 : 1.15);
        L.fx.burst(wp, { n: t.sup ? 22 : 14, colors: [pal.hex, pal.halo, 0xffffff], tex: 'star', speed: .45, up: .5, grav: .6, life: .6, size: .012, spin: 5 });
        L.fx.ring(wp, pal.halo, .12);
        sndTile(state.combo, t.sup);
        idleTile(t);
        state.collected = Math.min(state.required, state.collected + units);
        state.hits++;
        packets.send(t.x, t.z, pal, units);
        topUp(t);
      } else if (t.nudge <= 0) { t.nudge = .25; state.combo = 0; sndWrong(); }
    }
    const touch = K.hexTouch(t => { if (t.lit) hit(t); });
    startStage(false);

    const api = { tiles, hit, PALETTE, legacy: L };
    if (import.meta.env?.DEV) window.__gameApi = api;
    return {
      state,
      api,
      update(dt, t, touches) {
        state.time = t;
        const pal = PALETTE[state.colorIdx];
        frameMat.color.setHex(pal.hex); frameMat.opacity = .65 + Math.sin(t * 3) * .2;
        touch(tiles.filter(x => x.lit), state.clearPause <= 0, L.tips(touches));
        if (state.clearPause > 0) { state.clearPause -= dt; if (state.clearPause <= 0) startStage(true); }
        else if (state.stage >= 3) { state.swapT += dt; if (state.swapT >= Math.max(3, 5.5 - (state.stage - 3) * .4) * 1.6) { state.swapT = 0; shiftOneTarget(); } }
        if (state.clearPause <= 0 && state.docked >= state.required) {
          state.clearPause = 1.6; state.flash = 1.8;
          ripples.add(0, 0, pal.halo, 2.5, .032);
          L.fx.confetti(V(0, .1, 0)); sndFanfare();
          for (const tl of tiles) tl.wave = -Math.hypot(tl.x, tl.z) * 2.4;
        }
        reactor.update(dt, t, state.clearPause > 0 ? 5 : 0);
        for (const tl of tiles) {
          tl.nudge = Math.max(0, tl.nudge - dt);
          if (tl.wave < 0) { tl.wave += dt; if (tl.wave >= 0) { tl.wave = 0; ripples.add(tl.x, tl.z, pal.halo, .6, .004); } }
          if (!tl.vis) continue;
          tl.pop = Math.min(1, tl.pop + dt * 6.5);
          const match = tl.color === state.colorIdx, breathe = Math.sin(t * 5 + tl.i * .7), v = tl.vis;
          const popS = .55 + .45 * tl.pop + Math.sin(tl.pop * Math.PI) * .12;
          v.g.scale.setScalar(popS * (match ? 1 + breathe * (tl.sup ? .045 : .028) : .92));
          const dip = tl.nudge > 0 ? -Math.sin((tl.nudge / .25) * Math.PI) * .012 : 0;
          v.g.position.y = .008 + (match ? .004 + breathe * .002 : 0) + dip;
          v.mat.emissiveIntensity = match ? (tl.sup ? 1.6 : 1.25) + breathe * .3 : .55;
          v.haloMat.opacity = match ? .65 + breathe * .18 : .25;
          if (tl.sup) v.sigil.rotation.y = t * 1.8;
        }
        packets.update(dt);
        ripples.update(dt);
      },
    };
  },
};

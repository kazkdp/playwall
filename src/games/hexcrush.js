// Hex Crush (ported from vrtest hex-wall.html). Match-three on the honeycomb:
// swap two hexes that touch (slide from one to the other, or tap one then the
// other) to line up 3 or more of one colour, up and down or along either
// slant. They pop with their colour's note, the hexes above drop, new ones
// fall in from the top and can set off more lines, each combo higher up the
// scale. Line up 4 for a star hex that clears its column; line up 5 for a
// rainbow hex that clears a whole colour. A hint wiggles after a while; if no
// swap is possible the hexes shuffle. Endless: the vrtest levels, goal bar,
// swap count, stars, banners and music button are gone.
import * as THREE from '@iwsdk/core';
import { legacyStage, hexPieces, V, VIBE, HEX_R, noteAt, pick, shuffle, clamp01, mergeGeometries, sndNote, sndChord, sndFlip, sndWrong, sndBoom } from './hexkit.js';
import { canvasTex, sfx } from './kit.js';

const COLOURS = [0, 2, 3, 5, 6];   // 5 colours keeps cascades lively without the board playing itself

const preview = {
  back(g, w, h) { const gr = g.createRadialGradient(w / 2, h * .45, 6, w / 2, h / 2, w * .7); gr.addColorStop(0, '#1d1236'); gr.addColorStop(1, '#07050f'); g.fillStyle = gr; g.fillRect(0, 0, w, h); },
  build(group, { r, depth }) {
    const geo = new THREE.CylinderGeometry(r * .15, r * .15, r * .06, 6).rotateX(Math.PI / 2);
    const cols = [0xff1744, 0xffea00, 0x00e676, 0x2979ff, 0xd500f9];
    const cells = [];
    for (let c = -2; c <= 2; c++) for (let k = -1; k <= 1; k++) {
      const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: pick(cols), emissive: 0x000000, roughness: .2 }));
      m.material.emissive.copy(m.material.color).multiplyScalar(.6);
      m.position.set(c * r * .29, (k + (c & 1 ? .5 : 0)) * r * .33, depth * .35); group.add(m); cells.push(m);
    }
    const row = cells.filter(m => Math.abs(m.position.y) < r * .05);
    return { update(dt, t) {
      const k = (t % 2.4) / 2.4;
      for (const m of row) { m.material.color.setHex(0xffea00); m.material.emissive.setHex(0xb08000); m.scale.setScalar(k > .6 && k < .8 ? 1.3 - (k - .6) * 5 : 1); }
    } };
  },
};

export default {
  id: 'crush', title: 'Hex Crush', color: 0xff1744, preview,
  icon(g, w, h) {
    g.fillStyle = '#1d1236'; g.fillRect(0, 0, w, h);
    const hx = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.fill(); };
    ['#ff1744', '#ff1744', '#ff1744'].forEach((c, i) => hx(w * (.28 + i * .22), h * .5, w * .1, c));
    hx(w * .5, h * .25, w * .1, '#2979ff'); hx(w * .5, h * .75, w * .1, '#00e676');
  },
  create({ PW, PH, group, fx }) {
    const L = legacyStage(group, fx, PW, PH);
    const K = hexPieces(L);
    const stage = L.stage, W = L.PWu, H = L.PHu;
    stage.add(K.neonBackdrop('#1d1236', '#07050f', 'rgba(200,150,255,0.05)'));
    const B = K.hexBoard(W, H), cells = B.tiles;
    K.addSockets(stage, cells, () => [0x3a2a5c, 0x120c1f]);
    const frameMat = K.neonFrame(stage, W, H, 0xd500f9);
    const ripples = K.makeHexRipples(stage);
    const inst = K.hexInstances(stage, cells.length);
    const state = { phase: 'idle', t: 0, combo: 0, sel: null, swap: null, idle: 0, hint: null, total: 0, swaps: 0, time: 0 };
    const TMPC = new THREE.Color(), WHITE_C = new THREE.Color(0xffffff);

    const dirs = [[0, -B.dz], [B.dx, -B.dz / 2], [B.dx, B.dz / 2]];
    for (const c of cells) { c.fwd = [null, null, null]; c.back = [null, null, null]; c.gem = null; }
    for (const c of cells) for (let k = 0; k < 3; k++) {
      const n = c.nb.find(m => Math.abs(m.x - c.x - dirs[k][0]) < B.r * .3 && Math.abs(m.z - c.z - dirs[k][1]) < B.r * .3);
      if (n) { c.fwd[k] = n; n.back[k] = c; }
    }
    const newGem = (c, sp = null) => ({ c, sp, ox: 0, oz: 0, vel: 0, pop: 0, dying: -1, land: 0, flash: 0, wob: 0 });
    const colourOf = cell => (cell && cell.gem && cell.gem.dying < 0 ? cell.gem.c : -9);
    function runAt(cell) {
      const c = colourOf(cell);
      if (c < 0) return 0;
      let best = 0;
      for (let k = 0; k < 3; k++) {
        let n = 1;
        for (let t = cell.fwd[k]; colourOf(t) === c; t = t.fwd[k]) n++;
        for (let t = cell.back[k]; colourOf(t) === c; t = t.back[k]) n++;
        best = Math.max(best, n);
      }
      return best;
    }
    function findRuns() {
      const runs = [];
      for (let k = 0; k < 3; k++) for (const cell of cells) {
        const c = colourOf(cell);
        if (c < 0 || colourOf(cell.back[k]) === c) continue;
        const run = [cell];
        for (let t = cell.fwd[k]; colourOf(t) === c; t = t.fwd[k]) run.push(t);
        if (run.length >= 3) runs.push({ cells: run, c, k });
      }
      return runs;
    }
    function findMove() {
      for (const a of shuffle(cells)) for (const b of a.fwd) {
        if (!b || !a.gem || !b.gem) continue;
        if (a.gem.sp === 'rainbow' || b.gem.sp === 'rainbow') return [a, b];
        [a.gem, b.gem] = [b.gem, a.gem];
        const ok = runAt(a) >= 3 || runAt(b) >= 3;
        [a.gem, b.gem] = [b.gem, a.gem];
        if (ok) return [a, b];
      }
      return null;
    }
    function recolourAll() {
      for (let tries = 0; tries < 30; tries++) {
        for (const cell of cells) if (cell.gem && cell.gem.sp !== 'rainbow') cell.gem.c = -9;
        for (const cell of cells) {
          if (!cell.gem || cell.gem.sp === 'rainbow') continue;
          for (const c of shuffle(COLOURS)) { cell.gem.c = c; if (runAt(cell) < 3) break; }
        }
        if (findMove()) return;
      }
    }
    function compact(fresh = false) {
      for (const col of B.byCol) {
        if (!col) continue;
        const alive = col.filter(c => c.gem).map(c => [c.gem, c.z]);
        const topZ = col[col.length - 1].z;
        col.forEach((cell, j) => {
          if (j < alive.length) { const [gem, z] = alive[j]; gem.oz += z - cell.z; cell.gem = gem; }
          else {
            const k = j - alive.length, gem = newGem(pick(COLOURS));
            gem.oz = topZ - B.dz * (1.4 + k) - cell.z - (fresh ? cell.col * .015 : 0);
            gem.pop = 1; cell.gem = gem;
          }
        });
      }
    }
    function clearCells(kill, makes = []) {
      const done = new Set();
      let grew = true;
      while (grew) {
        grew = false;
        for (const cell of [...kill]) {
          if (done.has(cell) || !cell.gem || !cell.gem.sp) continue;
          done.add(cell);
          if (cell.gem.sp === 'line') { for (const c of B.byCol[cell.col]) if (!kill.has(c)) { kill.add(c); grew = true; } beam(cell); }
          if (cell.gem.sp === 'rainbow') {
            const counts = new Map();
            for (const c of cells) if (c.gem && c.gem.c >= 0) counts.set(c.gem.c, (counts.get(c.gem.c) || 0) + 1);
            const top = [...counts].sort((a, b) => b[1] - a[1])[0];
            if (top) for (const c of cells) if (colourOf(c) === top[0] && !kill.has(c)) { kill.add(c); grew = true; }
            rainbowFx(cell);
          }
        }
      }
      for (const m of makes) kill.delete(m.at);
      const byColour = new Map();
      for (const cell of kill) {
        const gem = cell.gem;
        if (!gem || gem.dying >= 0) continue;
        gem.dying = 0; state.total++;
        byColour.set(gem.c, cell);
        const pal = gem.c >= 0 ? VIBE[gem.c] : VIBE[(state.total + cell.i) % VIBE.length];
        ripples.add(cell.x, cell.z, pal.halo, 1.1);
        L.fx.burst(V(cell.x, .025, cell.z), { n: 8, colors: [pal.hex, pal.halo, 0xffffff], tex: 'star', speed: .4, up: .5, grav: .6, life: .5, size: .011, spin: 5 });
      }
      let i = 0;
      for (const [c] of byColour) sndNote(noteAt(5 + Math.max(0, COLOURS.indexOf(c)) + (state.combo - 1) * 2), i++ ? .7 : 1);
      for (const m of makes) {
        m.at.gem = newGem(m.sp === 'rainbow' ? -1 : m.c, m.sp);
        m.at.gem.pop = 1; m.at.gem.flash = 1;
        ripples.add(m.at.x, m.at.z, 0xffffff, 2.2, .03, .6);
        sndChord(noteAt(7));
      }
      if (state.combo >= 3) L.fx.confetti(V(0, .06, 0), 24);
      state.phase = 'clear'; state.t = 0;
    }
    function matchesAfter(swapped) {
      const runs = findRuns();
      if (!runs.length) return false;
      const kill = new Set(), makes = [];
      for (const r of runs) {
        for (const c of r.cells) kill.add(c);
        if (r.cells.length >= 4) {
          const at = r.cells.find(c => swapped.includes(c)) || r.cells[Math.floor(r.cells.length / 2)];
          if (!makes.some(m => m.at === at)) makes.push({ at, sp: r.cells.length >= 5 ? 'rainbow' : 'line', c: r.c });
        }
      }
      clearCells(kill, makes);
      return true;
    }
    const beams = [];
    const beamTex = canvasTex(64, 8, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.5, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
    function beam(cell) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(B.dx * 1.4, H).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: beamTex, color: cell.gem.c >= 0 ? VIBE[cell.gem.c].halo : 0xffffff, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
      m.position.set(cell.x, .03, 0); m.renderOrder = 4;
      stage.add(m); beams.push({ m, t: 0 });
      sndBoom();
    }
    function rainbowFx(cell) {
      for (let k = 0; k < 6; k++) ripples.add(cell.x, cell.z, VIBE[k].halo, 1.5 + k * .8, .03, .5 + k * .08);
      L.fx.confetti(V(cell.x, .05, cell.z));
      [0, 2, 4, 5, 7, 9, 10].forEach((s, i) => sfx.tone({ type: 'triangle', f: noteAt(5 + s), at: i * .05, a: .01, d: .4, peak: .1 }));
    }
    function trySwap(a, b) {
      if (!a.gem || !b.gem || state.phase !== 'idle') return;
      [a.gem, b.gem] = [b.gem, a.gem];
      a.gem.ox += b.x - a.x; a.gem.oz += b.z - a.z;
      b.gem.ox += a.x - b.x; b.gem.oz += a.z - b.z;
      state.swap = [a, b]; state.phase = 'swap'; state.t = 0;
      state.sel = null; state.hint = null; state.idle = 0;
      sndFlip(true);
    }
    function afterSwap() {
      const [a, b] = state.swap;
      const ra = a.gem.sp === 'rainbow', rb = b.gem.sp === 'rainbow';
      if (ra || rb) {
        state.swaps++; state.combo = 1;
        const kill = new Set([a, b]);
        if (ra && rb) for (const c of cells) kill.add(c);
        else { const c = (ra ? b : a).gem.c; for (const cell of cells) if (colourOf(cell) === c) kill.add(cell); }
        const rcell = ra ? a : b;
        rcell.gem.sp = null; rcell.gem.c = -1;
        rainbowFx(rcell); clearCells(kill);
        return;
      }
      state.combo = 1;
      if (matchesAfter([a, b])) { state.swaps++; return; }
      [a.gem, b.gem] = [b.gem, a.gem];
      a.gem.ox += b.x - a.x; a.gem.oz += b.z - a.z;
      b.gem.ox += a.x - b.x; b.gem.oz += a.z - b.z;
      for (const c of [a, b]) c.gem.wob = .35;
      sndWrong();
      state.phase = 'unswap'; state.t = 0;
    }
    const strokes = new Map();
    const touch = K.hexTouch((t, w, fresh) => {
      if (!t.gem) return;
      if (fresh) {
        if (state.sel && state.sel !== t && state.sel.nb.includes(t)) { strokes.delete(w.id); trySwap(state.sel, t); return; }
        state.sel = t; strokes.set(w.id, t);
        sndNote(noteAt(5 + Math.max(0, COLOURS.indexOf(t.gem.c))), .35);
        return;
      }
      const s = strokes.get(w.id);
      if (s && s !== t && s.nb.includes(t)) { strokes.delete(w.id); trySwap(s, t); }
    });
    // specials: a line hex wears two white stripes; a rainbow hex has a spinning rainbow ring
    const stripeGeo = (() => { const parts = [-1, 1].map(k => { const g = new THREE.PlaneGeometry(HEX_R * .16, HEX_R * 1.15).rotateX(-Math.PI / 2); g.translate(k * HEX_R * .2, .0175, 0); return g; }); const g = mergeGeometries(parts); parts.forEach(q => q.dispose()); return g; })();
    const stripeMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    const rainbowGeo = (() => {
      const g = new THREE.RingGeometry(HEX_R * .36, HEX_R * .66, 36, 1).rotateX(-Math.PI / 2);
      g.translate(0, .0178, 0);
      const pos = g.attributes.position, col = new Float32Array(pos.count * 3), c = new THREE.Color();
      for (let i = 0; i < pos.count; i++) { c.setHSL((Math.atan2(pos.getZ(i), pos.getX(i)) / (Math.PI * 2) + 1) % 1, 1, .55); col.set([c.r, c.g, c.b], i * 3); }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      return g;
    })();
    const rainbowMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
    const overlays = { line: [], rainbow: [] };
    function overlay(kind, i) {
      const list = overlays[kind];
      if (!list[i]) { const m = new THREE.Mesh(kind === 'line' ? stripeGeo : rainbowGeo, kind === 'line' ? stripeMat : rainbowMat); m.renderOrder = 2; stage.add(m); list[i] = m; }
      list[i].visible = true;
      return list[i];
    }
    const selRing = new THREE.Mesh(ripples.geo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    selRing.renderOrder = 3; stage.add(selRing);

    // first board: everything falls in
    compact(true); recolourAll(); state.phase = 'fall';

    const api = { cells, trySwap, findMove, findRuns, legacy: L };
    if (import.meta.env?.DEV) window.__gameApi = api;
    return {
      state: { get phase() { return state.phase; }, get total() { return state.total; }, get swaps() { return state.swaps; } },
      api,
      update(dt, t, touches) {
        state.time = t;
        K.rainbowFrame(frameMat, t, 0);
        touch(cells, state.phase === 'idle', L.tips(touches));
        state.t += dt;
        let moving = false;
        for (const cell of cells) {
          const g = cell.gem;
          if (!g) continue;
          if (g.ox || (g.oz && state.phase !== 'fall')) {
            const k = Math.min(1, dt / Math.max(.001, .17 - Math.min(.17, state.t)));
            g.ox -= g.ox * k; g.oz -= g.oz * k;
            if (Math.abs(g.ox) < 1e-4) g.ox = 0;
            if (Math.abs(g.oz) < 1e-4) g.oz = 0;
            if (g.ox || g.oz) moving = true;
          }
          if (state.phase === 'fall' && g.oz < 0) {
            g.vel += 3.2 * dt;
            g.oz = Math.min(0, g.oz + g.vel * dt);
            if (g.oz === 0) { g.vel = 0; g.land = 1; } else moving = true;
          }
          if (g.dying >= 0) { g.dying += dt / .24; if (g.dying >= 1) cell.gem = null; else moving = true; }
          g.pop = Math.max(0, g.pop - dt * 5); g.land = Math.max(0, g.land - dt * 5);
          g.flash = Math.max(0, g.flash - dt * 2); g.wob = Math.max(0, g.wob - dt);
        }
        if (state.phase === 'swap' && state.t > .18) afterSwap();
        else if (state.phase === 'unswap' && state.t > .2) state.phase = 'idle';
        else if (state.phase === 'clear' && !moving && state.t > .24) { compact(); state.phase = 'fall'; state.t = 0; }
        else if (state.phase === 'fall' && !moving) {
          sfx.noise({ type: 'lowpass', f: 700, q: .7, a: .002, d: .06, peak: .06 });
          state.combo++;
          if (!matchesAfter([])) {
            state.combo = 0; state.phase = 'idle';
            if (!findMove()) {
              recolourAll(); state.hint = null; state.idle = 0;
              for (const c of cells) if (c.gem) { c.gem.pop = 1; ripples.add(c.x, c.z, 0xffffff, .7); }
            }
          }
        }
        if (state.phase === 'idle') { state.idle += dt; if (state.idle > 6 && !state.hint) state.hint = findMove(); }
        for (let i = beams.length - 1; i >= 0; i--) { const b = beams[i]; b.t += dt / .45; b.m.material.opacity = 1 - b.t; b.m.scale.x = 1 + b.t; if (b.t >= 1) { stage.remove(b.m); b.m.geometry.dispose(); b.m.material.dispose(); beams.splice(i, 1); } }

        const topLimit = B.zMin - B.dz * .6;
        const used = { line: 0, rainbow: 0 };
        for (const cell of cells) {
          const g = cell.gem;
          if (!g) { inst.hide(cell.i); continue; }
          let x = cell.x + g.ox;
          const z = cell.z + g.oz;
          const hinted = state.hint && state.hint.includes(cell);
          if (hinted) x += Math.sin(t * 14) * .004;
          if (g.wob > 0) x += Math.sin(g.wob * 60) * .004;
          const inView = clamp01((z - topLimit) / (B.dz * .6));
          if (inView <= 0) { inst.hide(cell.i); continue; }
          const sel = state.sel === cell;
          let s = (1 - g.pop * .45) * (1 + g.land * .1 + (sel ? .12 + Math.sin(t * 8) * .04 : 0) + (hinted ? Math.sin(t * 6) * .06 : 0)) * inView;
          let body, glow = .3 + g.flash * .6;
          const pal = g.c >= 0 ? VIBE[g.c] : null;
          if (g.sp === 'rainbow' || g.c < 0) { body = TMPC.setHex(0xf4f0ff); glow = .8; } else body = TMPC.setHex(pal.hex);
          if (g.dying >= 0) { body.lerp(WHITE_C, Math.min(1, g.dying * 1.5)); s *= g.dying < .6 ? 1 + g.dying * .5 : 1.3 * (1 - g.dying) / .4; glow = .9; }
          const halo = pal && g.sp !== 'rainbow' ? pal.halo : new THREE.Color().setHSL((t * .4) % 1, 1, .6).getHex();
          const y = .006 + (sel ? .012 : 0) + g.land * .004;
          inst.set(cell.i, { x, y, z, s, body, rim: g.sp ? 0xffffff : pal ? pal.rim : 0xffffff, halo, glow, sigil: false });
          if (g.sp && g.dying < 0) {
            const m = overlay(g.sp, used[g.sp]++);
            m.position.set(x, y, z);
            m.scale.setScalar(s * (g.sp === 'line' ? 1 : 1 + Math.sin(t * 6) * .06));
            m.rotation.y = g.sp === 'rainbow' ? t * 3 : 0;
          }
        }
        for (const k of ['line', 'rainbow']) for (let i = used[k]; i < overlays[k].length; i++) overlays[k][i].visible = false;
        inst.commit();
        selRing.visible = !!state.sel && state.phase === 'idle';
        if (state.sel) { selRing.position.set(state.sel.x, .026, state.sel.z); selRing.scale.setScalar(HEX_R * (1.02 + Math.sin(t * 8) * .05)); }
        ripples.update(dt);
      },
    };
  },
};

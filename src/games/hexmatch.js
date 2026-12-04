// Hex Match (ported from vrtest hex-wall.html). Memory pairs on hex cards
// round the reactor. They all flip up for a look, then back. Touch two: a
// pair lights up and sends its energy to the reactor; two that don't match
// flip back after a moment. Every picture has its own colour and note and
// plays it when it turns over, so a pair also sounds the same. Find them all
// and the reactor bursts; the next round has one more pair (up to 8). The
// vrtest goal bar, miss count, stars, banners and music button are gone.
import * as THREE from '@iwsdk/core';
import { legacyStage, hexPieces, V, VIBE, HEX_R, CORE_R, noteAt, shuffle, clamp01, sndNote, sndChord, sndFlip, sndWrong, sndDock, sndFanfare } from './hexkit.js';
import { canvasTex } from './kit.js';

const SYMBOLS = [
  { id: 'heart', v: 0 }, { id: 'sun', v: 1 }, { id: 'star', v: 2 }, { id: 'tri', v: 3 }, { id: 'drop', v: 4 }, { id: 'circle', v: 5 },
  { id: 'moon', v: 6 }, { id: 'flower', v: 7 }, { id: 'square', v: 1 }, { id: 'bolt', v: 2 }, { id: 'diamond', v: 4 }, { id: 'cross', v: 6 },
].map((s, i) => Object.assign(s, { note: noteAt(5 + i) }));
const PAIRS = [3, 4, 5, 6, 7, 8];
const BACK = { hex: 0x2b1d52, emissive: 0x160c33, rim: 0xb388ff, halo: 0x7c4dff };
const LEVEL_PAL = [2, 7, 4, 3, 6, 1];

// symbol pictures are shared by every round (and never freed by the play system)
const texCache = new Map();
function drawSymbol(id) {
  if (texCache.has(id)) return texCache.get(id);
  const tex = canvasTex(128, 128, (g, w) => {
    const c = w / 2;
    g.fillStyle = '#ffffff'; g.strokeStyle = '#ffffff'; g.lineJoin = 'round'; g.lineCap = 'round';
    g.beginPath();
    const poly = (n, r, rot = -Math.PI / 2, cy = c) => { for (let i = 0; i < n; i++) { const a = rot + (i / n) * Math.PI * 2; g[i ? 'lineTo' : 'moveTo'](c + Math.cos(a) * r, cy + Math.sin(a) * r); } g.closePath(); };
    switch (id) {
      case 'heart': g.moveTo(c, 104); g.bezierCurveTo(8, 66, 22, 14, c, 40); g.bezierCurveTo(106, 14, 120, 66, c, 104); break;
      case 'star': for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i / 10) * Math.PI * 2, r = i % 2 ? 22 : 52; g[i ? 'lineTo' : 'moveTo'](c + Math.cos(a) * r, c + 4 + Math.sin(a) * r); } g.closePath(); break;
      case 'circle': g.arc(c, c, 44, 0, Math.PI * 2); break;
      case 'tri': poly(3, 52, -Math.PI / 2, c + 10); break;
      case 'square': g.rect(c - 38, c - 38, 76, 76); break;
      case 'diamond': poly(4, 52); break;
      case 'moon': g.arc(c, c, 46, 0, Math.PI * 2); g.arc(c + 24, c - 16, 38, 0, Math.PI * 2, true); break;
      case 'flower': for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; g.moveTo(c + Math.cos(a) * 28 + 22, c + Math.sin(a) * 28); g.arc(c + Math.cos(a) * 28, c + Math.sin(a) * 28, 22, 0, Math.PI * 2); } break;
      case 'drop': g.moveTo(c, 12); g.bezierCurveTo(c + 10, 40, c + 42, 62, c + 40, 82); g.arc(c, 80, 40, 0, Math.PI); g.bezierCurveTo(c - 42, 62, c - 10, 40, c, 12); break;
      case 'bolt': [[74, 8], [30, 70], [60, 70], [46, 120], [98, 52], [66, 52], [84, 8]].forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.closePath(); break;
      case 'sun': g.arc(c, c, 26, 0, Math.PI * 2); g.fill(); g.beginPath(); g.lineWidth = 11; for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; g.moveTo(c + Math.cos(a) * 38, c + Math.sin(a) * 38); g.lineTo(c + Math.cos(a) * 56, c + Math.sin(a) * 56); } g.stroke(); return;
      case 'cross': g.rect(c - 14, 16, 28, 96); g.rect(16, c - 14, 96, 28); break;
      case 'back': g.lineWidth = 6; g.strokeStyle = 'rgba(209,196,255,0.55)'; poly(6, 34, 0); g.stroke(); g.beginPath(); g.fillStyle = 'rgba(209,196,255,0.85)'; g.arc(c, c, 9, 0, Math.PI * 2); g.fill(); return;
    }
    g.fill('evenodd');
  });
  tex.userData.shared = true;
  texCache.set(id, tex);
  return tex;
}

const preview = {
  back(g, w, h) { const gr = g.createRadialGradient(w / 2, h * .45, 6, w / 2, h / 2, w * .7); gr.addColorStop(0, '#14183a'); gr.addColorStop(1, '#05060f'); g.fillStyle = gr; g.fillRect(0, 0, w, h); },
  build(group, { r, depth }) {
    const geo = new THREE.CylinderGeometry(r * .2, r * .2, r * .05, 6).rotateX(Math.PI / 2);
    const cards = [-1, 1].map(s => {
      const g = new THREE.Group(); g.position.set(s * r * .3, 0, depth * .35); group.add(g);
      const back = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x2b1d52, emissive: 0x160c33 }));
      const icon = new THREE.Mesh(new THREE.PlaneGeometry(r * .26, r * .26), new THREE.MeshBasicMaterial({ map: drawSymbol('heart'), transparent: true, toneMapped: false }));
      icon.position.z = r * .03; g.add(back, icon); return { g, back, icon };
    });
    return { update(dt, t) {
      const k = (t % 3) / 3, up = k > .2 && k < .8;
      for (const c of cards) { c.g.rotation.y = up ? 0 : Math.PI; c.back.material.color.setHex(up ? 0xff1744 : 0x2b1d52); c.back.material.emissive.setHex(up ? 0xd50000 : 0x160c33); c.icon.visible = up; }
    } };
  },
};

export default {
  id: 'match', title: 'Hex Match', color: 0xffc400, preview,
  icon(g, w, h) {
    g.fillStyle = '#14183a'; g.fillRect(0, 0, w, h);
    const hx = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.fill(); };
    hx(w * .32, h * .5, w * .17, '#ff1744'); hx(w * .68, h * .5, w * .17, '#ff1744');
  },
  create({ PW, PH, group, fx }) {
    const L = legacyStage(group, fx, PW, PH);
    const K = hexPieces(L);
    const stage = L.stage, W = L.PWu, H = L.PHu;
    stage.add(K.neonBackdrop('#14183a', '#05060f', 'rgba(130,177,255,0.05)'));
    const B = K.hexBoard(W, H, { hole: CORE_R + HEX_R * 1.05 }), tiles = B.tiles;
    K.addSockets(stage, tiles, () => [0x2e3566, 0x0e1024]);
    const frameMat = K.neonFrame(stage, W, H, 0xffc400);
    const ripples = K.makeHexRipples(stage);
    const state = { stage: 0, pairs: 3, done: 0, phase: 'intro', t: 0, open: [], resolveAt: -1, match: false, cheered: false, time: 0 };
    const pal = () => VIBE[LEVEL_PAL[(Math.max(1, state.stage) - 1) % LEVEL_PAL.length]];
    const reactor = K.makeReactor(stage, () => ({ pal: pal(), fill: state.pairs ? state.done / state.pairs : 0, segs: state.pairs, done: state.done }));
    const packets = K.makePackets(stage, p => { if (p.units) { reactor.pulse(); sndDock(state.done / state.pairs); } });
    const iconGeo = (() => { const g = new THREE.PlaneGeometry(HEX_R * 1.1, HEX_R * 1.1).rotateX(-Math.PI / 2); g.translate(0, .0172, 0); return g; })();

    let cards = [];
    function makeCard(t, sym, k) {
      const root = new THREE.Group(); root.position.set(t.x, 0, t.z); stage.add(root);
      const piece = K.makeHexPiece(root); piece.paint(BACK);
      const icon = new THREE.Mesh(iconGeo, new THREE.MeshBasicMaterial({ map: drawSymbol('back'), transparent: true, depthWrite: false, toneMapped: false }));
      root.add(icon);
      const c = { t, sym, root, piece, icon, up: false, want: false, flip: 1, matched: false, pop: -.08 * k, bump: 0, wob: 0, quiet: false };
      t.card = c;
      return c;
    }
    function faceUp(c, up, quiet = false) { if (c.want === up) return; c.want = up; c.flip = 0; c.quiet = quiet; if (!up || quiet) sndFlip(up); }
    function showFace(c) {
      if (c.want) {
        const v = VIBE[c.sym.v];
        c.piece.paint({ hex: v.hex, emissive: v.emissive, rim: 0xffffff, halo: v.halo });
        c.icon.material.map = drawSymbol(c.sym.id);
        if (!c.quiet) sndNote(c.sym.note, 1);
      } else { c.piece.paint(BACK); c.icon.material.map = drawSymbol('back'); }
      c.icon.material.needsUpdate = true;
      c.up = c.want;
    }
    function clearCards() {
      for (const c of cards) { stage.remove(c.root); c.root.traverse(o => { for (const m of [].concat(o.material || [])) m.dispose(); }); c.t.card = null; }
      cards = [];
    }
    function layout(n) {
      const free = tiles.slice().sort((a, b) => Math.hypot(a.x * .8, a.z) - Math.hypot(b.x * .8, b.z));
      for (const gap of [HEX_R * 2.9, HEX_R * 1.9]) {
        const picked = [];
        for (const t of free) { if (picked.length >= n) break; if (picked.every(p => Math.hypot(p.x - t.x, p.z - t.z) > gap)) picked.push(t); }
        if (picked.length >= n) return picked;
      }
      return free.slice(0, n);
    }
    function startStage(n) {
      clearCards();
      state.stage = n;
      state.pairs = Math.min(PAIRS[Math.min(PAIRS.length - 1, n - 1)], Math.floor(tiles.length / 2));
      state.done = 0; state.open = []; state.resolveAt = -1; state.cheered = false;
      const syms = shuffle(SYMBOLS).slice(0, state.pairs);
      const deck = shuffle(syms.concat(syms));
      const spots = shuffle(layout(deck.length));
      cards = deck.map((s, i) => makeCard(spots[i], s, i));
      state.phase = 'intro'; state.t = 0;
      reactor.reset();
    }
    function touchCard(c) {
      if (state.phase !== 'play' || c.matched || c.want) return;
      if (state.open.length >= 2) { for (const o of state.open) faceUp(o, false); state.open = []; state.resolveAt = -1; }
      faceUp(c, true);
      c.bump = 1;
      ripples.add(c.t.x, c.t.z, VIBE[c.sym.v].halo, 1.1);
      state.open.push(c);
      if (state.open.length === 2) { state.match = state.open[0].sym === state.open[1].sym; state.resolveAt = state.time + (state.match ? .45 : 1.25); }
    }
    const touch = K.hexTouch(t => { if (t.card) touchCard(t.card); });
    function resolve() {
      const [a, b] = state.open;
      state.open = []; state.resolveAt = -1;
      if (state.match) {
        a.matched = b.matched = true;
        state.done++;
        sndChord(a.sym.note / 2);
        for (const c of [a, b]) {
          const v = VIBE[c.sym.v];
          L.fx.burst(V(c.t.x, .03, c.t.z), { n: 18, colors: [v.hex, v.halo, 0xffffff], tex: 'star', speed: .5, up: .5, grav: .5, life: .6, size: .013, spin: 5 });
          ripples.add(c.t.x, c.t.z, v.halo, 1.6);
          c.bump = 1;
        }
        packets.send(a.t.x, a.t.z, VIBE[a.sym.v], 1, 0, 0, .4);
        packets.send(b.t.x, b.t.z, VIBE[b.sym.v], 0, 0, 0, .4);
        if (state.done >= state.pairs) { state.phase = 'clear'; state.t = 0; }
      } else {
        for (const c of [a, b]) { faceUp(c, false); c.wob = .4; }
        sndWrong();
      }
    }
    startStage(1);

    const api = { get cards() { return cards; }, touchCard, startStage, legacy: L };
    if (import.meta.env?.DEV) window.__gameApi = api;
    return {
      state: { get stage() { return state.stage; }, get pairs() { return state.pairs; }, get done() { return state.done; }, get phase() { return state.phase; } },
      api,
      update(dt, t, touches) {
        state.time = t;
        K.rainbowFrame(frameMat, t, 0);
        state.t += dt;
        const peek = state.stage <= 2 ? 2.8 : 1.6 + state.pairs * .15;
        if (state.phase === 'intro' && state.t > .7) { for (const c of cards) faceUp(c, true, true); state.phase = 'peek'; state.t = 0; }
        else if (state.phase === 'peek' && state.t > peek) { for (const c of cards) faceUp(c, false); state.phase = 'play'; state.t = 0; }
        else if (state.phase === 'clear' && state.t > .6 && !state.cheered) { state.cheered = true; L.fx.confetti(V(0, .1, 0)); sndFanfare(); }
        else if (state.phase === 'clear' && state.t > 3.2) startStage(state.stage + 1);
        if (state.resolveAt > 0 && t >= state.resolveAt) resolve();
        touch(cards.map(c => c.t), state.phase === 'play', L.tips(touches));
        packets.update(dt);
        reactor.update(dt, t, state.phase === 'clear' ? 5 : 0);
        for (const c of cards) {
          c.pop = Math.min(1, c.pop + dt * 5);
          c.bump = Math.max(0, c.bump - dt * 3);
          c.wob = Math.max(0, c.wob - dt);
          if (c.flip < 1) { c.flip = Math.min(1, c.flip + dt / .3); if (c.flip >= .5 && c.up !== c.want) showFace(c); }
          const squash = Math.max(.04, Math.abs(Math.cos(c.flip * Math.PI)));
          const p = clamp01(c.pop);
          const s = (.55 + .45 * p + Math.sin(p * Math.PI) * .12) * (1 + c.bump * .15) * (c.matched ? 1.04 + Math.sin(t * 4 + c.t.i) * .03 : 1);
          c.root.visible = c.pop > 0;
          c.root.scale.set(s * squash, s, s);
          c.root.position.y = (c.flip < 1 ? Math.sin(c.flip * Math.PI) * .025 : 0) + (c.matched ? .006 : 0);
          c.root.position.x = c.t.x + (c.wob > 0 ? Math.sin(c.wob * 50) * .004 : 0);
          c.piece.mat.emissiveIntensity = c.up ? (c.matched ? 1.4 + Math.sin(t * 4 + c.t.i) * .3 : 1.0) : .6 + Math.sin(t * 2 + c.t.i) * .15;
          c.piece.haloMat.opacity = c.up ? (c.matched ? .8 : .55) : .25;
        }
        ripples.update(dt);
      },
    };
  },
};

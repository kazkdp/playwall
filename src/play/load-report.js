// The loading report (Kas 2026-12-15: games still freeze as they open, on
// the Quest, not only in the big ones). Switched on with ?perf=1 (it stays on
// until ?perf=0), it watches every frame from the press until a few seconds
// after the game has opened, then shows the three longest frames on the wall
// with what each one was spent on, so Kas can read them back from the Quest.
// The emulator's numbers are no use for this: only the Quest's are real.
//
// A long frame is split into:
// - our own work, noted by the wall as it does it (building the game, a
//   prewarm step and its slowest single piece, the game's first updates);
// - drawing, timed around renderer.render, with the shaders built and the
//   pictures sent to the GPU while drawing (renderer.info);
// - the rest of the frame before drawing: other code that runs each frame
//   (the SDK's systems, other games' systems);
// - after drawing until the next frame: the page busy outside the frame (a
//   game's models and pictures arriving and being unpacked) or waiting for
//   the GPU to catch up with what it was given. The headset can't tell those
//   two apart from inside the page.
// Off, it costs nothing: nothing is wrapped and every call is skipped.

import { Mesh, PlaneGeometry, MeshBasicMaterial, CanvasTexture, SRGBColorSpace } from '@iwsdk/core';

export const LONG_MS = 50;        // a frame this long is a freeze you can see
export const AFTER_OPEN = 3;      // s to keep watching once the game is open
const KEY = 'playwall.perf';

// Is the report on? ?perf=1 switches it on for good, ?perf=0 off.
export function reportWanted(win = globalThis.window) {
  try {
    const q = new URLSearchParams(win.location.search).get('perf');
    if (q === '1') win.localStorage.setItem(KEY, '1');
    if (q === '0') win.localStorage.removeItem(KEY);
    return win.localStorage.getItem(KEY) === '1';
  } catch { return false; }
}

// One long frame in words: its length and its biggest causes.
export function describe(f) {
  const parts = [...f.work];
  if (f.draw > 0) {
    const what = [];
    if (f.programs > 0) what.push(`${f.programs} new shader${f.programs > 1 ? 's' : ''}`);
    if (f.textures > 0) what.push(`${f.textures} picture${f.textures > 1 ? 's' : ''} sent`);
    parts.push({ label: what.length ? `drawing (${what.join(', ')})` : 'drawing', ms: f.draw });
  }
  const mine = f.work.reduce((s, p) => s + p.ms, 0);
  // before drawing (when the draw was seen), and after it
  const before = f.drawAt ? Math.max(0, f.drawAt - f.t - mine) : 0;
  let after = f.gap - f.usual - mine - f.draw - before;
  if (before > 10) parts.push({ label: 'other code each frame', ms: before });
  // f.scripts (when the browser reports them): code that ran between frames,
  // so what is left after it is the GPU (or the browser) catching up
  if (f.scripts) {
    const code = f.scripts.reduce((s, x) => s + x.ms, 0);
    if (code > 10) {
      const top = [...f.scripts].sort((a, b) => b.ms - a.ms)[0];
      parts.push({ label: `code between frames (${top.label})`, ms: code });
    }
    after -= code;
    if (after > 10) parts.push({ label: 'GPU or browser catching up', ms: after });
  } else if (after > 10) parts.push({ label: 'downloads unpacking or GPU catching up', ms: after });
  parts.sort((a, b) => b.ms - a.ms);
  const main = parts.filter((p, i) => i === 0 || p.ms > f.gap * .25).slice(0, 2);
  const where = f.shut >= .99 ? ' [under the hex]' : f.shut > 0 ? ' [hex half up]' : ' [seen]';
  return `${Math.round(f.gap)} ms${where}: ` + (main.map(p => `${p.label} ${Math.round(p.ms)}`).join(' + ') || 'unknown');
}

// renderer: the SDK's WebGLRenderer (its render is wrapped while recording).
export function createLoadReport(renderer, now = () => performance.now()) {
  let rec = null;        // the launch being watched
  let cur = null;        // this frame: {t, work, draw, programs, textures}
  const progs = () => renderer?.info?.programs?.length ?? 0;
  const texs = () => renderer?.info?.memory?.textures ?? 0;
  if (renderer && !renderer.__loadReport) {
    const render = renderer.render.bind(renderer);
    renderer.__loadReport = true;
    renderer.render = (...args) => {
      if (!cur) return render(...args);
      const p0 = progs(), x0 = texs(), t0 = now();
      if (!cur.drawAt) cur.drawAt = t0;
      try { return render(...args); }
      finally { cur.drawEnd = now(); cur.draw += cur.drawEnd - t0; cur.programs += progs() - p0; cur.textures += Math.max(0, texs() - x0); }
    };
  }
  // The browser's long-animation-frame entries name the code that ran
  // between our frames (a game's files being unpacked, say): file + function.
  let scripts = null;
  try {
    if (globalThis.PerformanceObserver?.supportedEntryTypes?.includes('long-animation-frame')) {
      scripts = [];
      new PerformanceObserver(list => {
        if (!rec) return;
        for (const e of list.getEntries()) for (const x of e.scripts ?? []) {
          if (x.duration < 5) continue;
          const file = (x.sourceURL || '').split('/').pop().split('?')[0] || x.invokerType || 'page';
          const fn = x.sourceFunctionName || x.invoker || '';
          scripts.push({ start: x.startTime, ms: x.duration, label: `${fn ? fn.slice(0, 28) + ' in ' : ''}${file.slice(0, 32)}` });
        }
      }).observe({ type: 'long-animation-frame' });
    }
  } catch { scripts = null; }
  // the scripts that ran in frame f after our drawing (or our update, if it drew nothing)
  const between = f => {
    if (!scripts) return null;
    const from = f.drawEnd || f.t, to = f.t + f.gap;
    return scripts.filter(x => x.start >= from && x.start < to);
  };
  const frameAt = t => ({ t, work: [], draw: 0, drawAt: 0, drawEnd: 0, shut: 0, programs: 0, textures: 0 });
  return {
    get recording() { return !!rec; },
    // A game was picked. usual: the hub's usual ms between frames.
    start(id, usual = 0) { rec = { id, usual, t0: now(), long: [], frames: 0, open: null }; cur = frameAt(now()); if (scripts) scripts.length = 0; },
    // Start of a frame (the wall's update): closes the previous one.
    frame() {
      if (!rec) return null;
      const t = now();
      if (cur) {
        const gap = t - cur.t;
        rec.frames++;
        if (gap > Math.max(LONG_MS, rec.usual * 2)) rec.long.push({ ...cur, gap, usual: rec.usual, at: (cur.t - rec.t0) / 1000 });
      }
      cur = frameAt(t);
      if (rec.open !== null && (t - rec.open) / 1000 > AFTER_OPEN) return this.finish();
      return null;
    },
    // How far the wall's eye is shut this frame (0 seen .. 1 under the hex).
    shut(k) { if (cur && rec) cur.shut = Math.max(cur.shut, k); },
    // ms of our own work in this frame, with what it was.
    work(label, ms) { if (cur && rec && ms > .5) cur.work.push({ label, ms }); },
    // Time fn and note it as work.
    time(label, fn) {
      if (!rec) return fn();
      const t0 = now();
      try { return fn(); } finally { this.work(typeof label === 'function' ? label() : label, now() - t0); }
    },
    // A tool game: the tool is on (the wait for it is not loading time).
    toolOn() { if (rec) rec.tool = now(); },
    // The game is open (the launch is over).
    opened() { if (rec && rec.open === null) rec.open = now(); },
    // Left early (home, unlocked): drop it.
    cancel() { rec = null; cur = null; },
    // Done watching: the report, as lines of text (longest frames first).
    finish() {
      const r = rec; rec = null; cur = null;
      if (!r) return null;
      const top = [...r.long].sort((a, b) => b.gap - a.gap).slice(0, 3);
      for (const f of top) { const x = between(f); if (x) f.scripts = x; }
      if (scripts) scripts.length = 0;
      const from = r.tool ?? r.t0, toolS = r.tool ? (r.tool - r.t0) / 1000 : 0;
      const openS = r.open === null ? null : (r.open - from) / 1000;
      return {
        id: r.id, openS, frames: r.frames, longCount: r.long.length, top,
        worstMs: top[0] ? Math.round(top[0].gap) : 0,
        lines: [
          `${r.id}: open in ${openS?.toFixed(1) ?? '?'} s${toolS ? ' after the tool' : ''}, ${r.long.length} long frame${r.long.length === 1 ? '' : 's'} (usual ${Math.round(r.usual)} ms)`,
          ...top.map((f, i) => `${i + 1}. at ${f.at.toFixed(1)} s, ${describe(f)}`),
        ],
      };
    },
  };
}

// The report on the wall: a dark card above its top edge, for SHOW_S seconds.
export const SHOW_S = 20;
export function createReportPanel(parent) {
  let mesh = null, ctx = null, tex = null, left = 0;
  const W = 1024, H = 288;
  function make() {
    const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
    ctx = canvas.getContext('2d');
    tex = new CanvasTexture(canvas); tex.colorSpace = SRGBColorSpace;
    mesh = new Mesh(new PlaneGeometry(1.3, 1.3 * H / W), new MeshBasicMaterial({ map: tex, transparent: true, depthTest: false }));
    mesh.renderOrder = 999; mesh.name = 'load-report';
    parent.add(mesh);
  }
  return {
    // report: createLoadReport().finish(); y: just above the wall (m, wall coordinates)
    show(report, y) {
      if (!report || typeof document === 'undefined') return;
      if (!mesh) make();
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(8,12,18,.88)'; ctx.beginPath(); ctx.roundRect(0, 0, W, H, 28); ctx.fill();
      report.lines.forEach((line, i) => {
        let size = i ? 34 : 38;
        ctx.font = `${i ? '' : 'bold '}${size}px sans-serif`;
        while (size > 18 && ctx.measureText(line).width > W - 56) { size -= 2; ctx.font = `${i ? '' : 'bold '}${size}px sans-serif`; }
        ctx.fillStyle = i ? '#e8f4ff' : '#7ff6e6';
        ctx.fillText(line, 28, 58 + i * 66);
      });
      tex.needsUpdate = true;
      mesh.position.set(0, y + .22, .05); mesh.visible = true; left = SHOW_S;
    },
    hide() { if (mesh) mesh.visible = false; left = 0; },
    tick(dt) { if (mesh?.visible && (left -= dt) <= 0) mesh.visible = false; },
  };
}

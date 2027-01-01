// The readout above the play area while PlayWall is being made (testing.js
// switches it on and off). Kas (2027-01-01): always there, in every game, so a
// Quest screenshot of any problem shows the frame rate and what held it up.
//
// What the headset does when a frame is late: it shows the last one again,
// shifted to follow the head. That reads as blur or doubling when you move, so
// the numbers are also kept apart for a moving and a still head.
//
// It must not slow down what it measures: the letters are one picture made
// once, and a refresh (once a second) only moves texture coordinates. One draw.
//
// A game can add its own words: an optional debug() on what create() returns,
// giving {place, note}. `place` names where the player is (a world, a level);
// the average speed of the last few places stays on the last line, so one
// screenshot covers a whole round.
import { Mesh, BufferGeometry, BufferAttribute, MeshBasicMaterial, CanvasTexture, SRGBColorSpace, Quaternion, Vector3, Color } from '@iwsdk/core';

export const WINDOW_MS = 5000;   // the numbers cover this much time
const TURNING = .45, WALKING = .18; // rad/s and m/s that count as a moving head
const PLACES = 6;                // how many places the last line remembers
const avg = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0;
const fpsOf = f => f.length ? 1000 / avg(f.map(x => x.gap)) : null;

// Frames in, numbers out. No three.js here, so tests can run it.
export function createMeter() {
  let frames = [], last = null, span = 0;
  const places = new Map();
  return {
    clear() { frames = []; span = 0; last = null; },
    // now: ms; hz: what the headset asks for; f: {js, draw, gpu, moving}
    frame(now, hz, f, place = '') {
      const gap = last === null ? 0 : now - last;
      last = now;
      if (!(gap > 0) || gap > 1000) return; // first frame, or the headset was off
      frames.push({ ...f, gap, hz }); span += gap;
      while (span > WINDOW_MS && frames.length > 1) span -= frames.shift().gap;
      if (!place) return;
      const p = places.get(place) ?? { ms: 0, n: 0 };
      p.ms += gap; p.n++;
      if (!places.has(place) && places.size >= PLACES) places.delete(places.keys().next().value);
      places.set(place, p);
    },
    read() {
      if (!frames.length) return null;
      const hz = frames[frames.length - 1].hz || 72, slot = 1000 / hz;
      // Count over the whole window, so that jitter in the callback is no miss.
      const wanted = Math.max(frames.length, Math.round(span / slot));
      const timed = frames.filter(f => f.gpu > 0), fps = fpsOf(frames);
      const js = avg(frames.map(f => f.js)), draw = avg(frames.map(f => f.draw));
      const gpu = timed.length ? avg(timed.map(f => f.gpu)) : null;
      let why = 'on time';
      if (fps < hz * .95) why = js > slot * .8 ? 'game code' : js + draw > slot * .8 ? 'sending to chip'
        : gpu === null || gpu > slot * .75 ? 'drawing' : 'something outside the game';
      return {
        fps, hz, why, js, draw, gpu, missed: 1 - frames.length / wanted,
        worst: Math.max(...frames.map(f => f.gap)), jsWorst: Math.max(...frames.map(f => f.js)),
        moving: fpsOf(frames.filter(f => f.moving)), still: fpsOf(frames.filter(f => !f.moving)),
        places: [...places].map(([name, p]) => ({ name, fps: 1000 * p.n / p.ms })),
      };
    },
  };
}

const n0 = x => x === null ? '-' : String(Math.round(x));
const big = x => x >= 1e5 ? `${Math.round(x / 1e3)}k` : x >= 1e3 ? `${(x / 1e3).toFixed(1)}k` : String(x);
export const COLS = 54, ROWS = 7;
// The numbers as lines of text. x: what the page knows besides the meter.
export function lines(r, x) {
  const out = [
    `${x.place || x.game}  ${x.note ?? ''}`.trim(),
    `${n0(r.fps)} of ${n0(r.hz)} frames/s, ${Math.round(r.missed * 100)}% late, worst ${n0(r.worst)} ms`,
    `head moving ${n0(r.moving)}, still ${n0(r.still)}${r.why === 'on time' ? '' : `. Slowed by: ${r.why}`}`,
    `code ${r.js.toFixed(1)} (worst ${n0(r.jsWorst)})  send ${r.draw.toFixed(1)}  chip ${r.gpu === null ? 'not shown' : r.gpu.toFixed(1)} ms`,
    `${x.calls} draws  ${big(x.triangles)} tris  ${x.width}x${x.height} sharp ${x.sharp} edges ${x.edges}`,
    `pics ${x.textures} shapes ${x.geometries} shaders ${x.programs}  build ${x.build}`,
    x.error ? `ERROR ${x.error}` : r.places.length > 1 ? r.places.map(p => `${p.name.split(' ').pop().slice(0, 7)} ${n0(p.fps)}`).join(' ') : '',
  ];
  return out.map(l => l.slice(0, COLS));
}

// A text panel whose letters are cells of one picture.
const GRID = 16, CW = 32, CH = 56, WIDE = .66;
export function createPanel() {
  const canvas = document.createElement('canvas');
  canvas.width = GRID * CW; canvas.height = 6 * CH;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'rgba(8,12,18,.86)'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#fff'; ctx.font = '600 46px monospace'; ctx.textAlign = 'center';
  for (let i = 1; i < 96; i++) ctx.fillText(String.fromCharCode(32 + i), (i % GRID + .5) * CW, Math.floor(i / GRID) * CH + 42, CW);
  const map = new CanvasTexture(canvas); map.colorSpace = SRGBColorSpace;
  const cells = COLS * ROWS, pos = new Float32Array(cells * 12), uv = new Float32Array(cells * 8), col = new Float32Array(cells * 12), index = [];
  const w = WIDE / COLS, h = w * CH / CW;
  for (let i = 0; i < cells; i++) {
    const x = (i % COLS - COLS / 2) * w, y = (ROWS / 2 - Math.floor(i / COLS)) * h;
    pos.set([x, y, 0, x + w, y, 0, x, y - h, 0, x + w, y - h, 0], i * 12);
    index.push(i * 4, i * 4 + 2, i * 4 + 1, i * 4 + 1, i * 4 + 2, i * 4 + 3);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('uv', new BufferAttribute(uv, 2)); g.setAttribute('color', new BufferAttribute(col, 3));
  g.setIndex(index); g.computeBoundingSphere();
  const mesh = new Mesh(g, new MeshBasicMaterial({ map, vertexColors: true, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
  mesh.name = 'readout'; mesh.renderOrder = 999; mesh.visible = false;
  const c = new Color();
  return {
    mesh,
    // text: lines; tints: a colour for each
    write(text, tints) {
      for (let i = 0; i < cells; i++) {
        const row = Math.floor(i / COLS), code = (text[row] ?? '').charCodeAt(i % COLS) - 32;
        const k = code > 0 && code < 96 ? code : 0, u = k % GRID / GRID, v = 1 - Math.floor(k / GRID) / 6;
        uv.set([u, v, u + 1 / GRID, v, u, v - 1 / 6, u + 1 / GRID, v - 1 / 6], i * 8);
        c.set(tints[row] ?? 0xe8f4ff);
        for (let j = 0; j < 4; j++) col.set([c.r, c.g, c.b], i * 12 + j * 3);
      }
      g.attributes.uv.needsUpdate = g.attributes.color.needsUpdate = true;
    },
  };
}

// How long the graphics chip works on a frame, now and then, where the browser
// says so. Only one such timer may run at a time, and a game may have its own.
export function gpuTimer(gl) {
  const ext = gl?.getExtension?.('EXT_disjoint_timer_query_webgl2');
  let query = null, open = false, wait = 0;
  return {
    begin() {
      if (!ext || query || ++wait < 15 || gl.getQuery(ext.TIME_ELAPSED_EXT, gl.CURRENT_QUERY)) return;
      wait = 0; query = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, query); open = true;
    },
    end() { if (open) { gl.endQuery(ext.TIME_ELAPSED_EXT); open = false; } },
    // ms, once, when an answer has come in
    take() {
      if (!query || open || !gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) return 0;
      const ms = gl.getParameter(ext.GPU_DISJOINT_EXT) ? 0 : gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6;
      gl.deleteQuery(query); query = null;
      return ms;
    },
  };
}

// Wraps the SDK's frame (world.update, then renderer.render) from outside, so
// neither the wall nor any game has to know about it.
// play: the PlaySystem; build, sharp, edges: shown as they are; errors(): the frame guard's.
export function startReadout(world, play, { build = '', sharp = 1, edges = 0, errors = () => [], now = () => performance.now() } = {}) {
  const { renderer } = world, meter = createMeter(), timer = gpuTimer(renderer.getContext());
  const panel = createPanel(), { mesh } = panel;
  play.root.add(mesh);
  const update = world.update.bind(world), render = renderer.render.bind(renderer);
  const q = new Quaternion(), q0 = new Quaternion(), p = new Vector3(), p0 = new Vector3();
  const eye = new Vector3(), ahead = new Vector3(), spot = new Vector3();
  let t0 = 0, js = 0, draw = 0, calls = 0, triangles = 0, shown = 0, id = '', words = {}, side = 0;
  const buffer = { set(x, y) { this.x = x; this.y = y; return this; }, x: 0, y: 0 }, last = { calls: 0, triangles: 0 };
  function moved(dt) {
    const head = play.player?.head;
    if (!head || !(dt > 0)) return false;
    head.getWorldQuaternion(q); head.getWorldPosition(p);
    const moving = q.angleTo(q0) > TURNING * dt || p.distanceTo(p0) > WALKING * dt;
    q0.copy(q); p0.copy(p);
    return moving;
  }
  // Above where the player looks straight ahead, clear of the game. It hangs
  // still, and only moves when they have walked on or turned to the other side.
  function place() {
    const head = play.player?.head; if (!head) return;
    play.root.worldToLocal(head.getWorldPosition(eye));
    play.root.worldToLocal(head.getWorldDirection(ahead).add(head.getWorldPosition(p)));
    ahead.sub(eye);
    // getWorldDirection is +z of the head: the player looks the other way.
    const facing = ahead.z > .35 ? 1 : ahead.z < -.35 ? -1 : side || 1;
    if (facing === side && spot.distanceTo(eye) < .45) return;
    side = facing; spot.copy(eye);
    mesh.position.set(eye.x, eye.y + .72, eye.z - facing * 1.05);
    mesh.rotation.set(0, 0, 0); mesh.rotation.y = facing > 0 ? 0 : Math.PI;
    mesh.rotateX(.5);
  }
  world.update = function (delta, time) {
    const t = now(), dt = (t - t0) / 1000;
    const cur = play.current, name = cur?.def.id ?? 'wall';
    if (!renderer.xr.isPresenting) { meter.clear(); mesh.visible = false; t0 = t; update(delta, time); return; }
    // The frame that just ended.
    meter.frame(t, renderer.xr.getSession()?.frameRate ?? 72, { js, draw, gpu: timer.take(), moving: moved(dt) }, play.phase === 'playing' ? words.place || name : '');
    if (name !== id) { id = name; words = {}; meter.clear(); }
    t0 = t; draw = calls = triangles = 0;
    update(delta, time);
    js = now() - t;
    if (t - shown < 1000) return;
    shown = t;
    const r = meter.read(); if (!r) return;
    try { words = cur?.inst.debug?.() ?? {}; } catch { words = {}; }
    const { memory, programs } = renderer.info; renderer.getSize(buffer);
    const x = { ...words, game: name, ...last, width: buffer.x, height: buffer.y, sharp, edges, build: build.slice(0, 7),
      textures: memory.textures, geometries: memory.geometries, programs: programs?.length ?? 0, error: errors().at(-1) };
    const ok = r.fps > r.hz * .95 ? 0x8dffa8 : r.fps > r.hz * .75 ? 0xffd66b : 0xff8a7a;
    window.__readout = { ...r, ...x };
    panel.write(lines(r, x), [0x7ff6e6, ok, ok, , , 0x9fb4c4, x.error ? 0xff8a7a : 0x9fb4c4]);
    place(); mesh.visible = true;
  };
  renderer.render = (...args) => {
    const t = now(); timer.begin();
    try { return render(...args); }
    finally {
      timer.end(); draw += now() - t;
      calls += renderer.info.render.calls; triangles += renderer.info.render.triangles;
      last.calls = calls; last.triangles = triangles;
    }
  };
}

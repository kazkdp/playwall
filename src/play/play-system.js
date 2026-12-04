// What the locked wall does: the glass wall (Kas, 2026-12-04). The wall the
// adult set is a pane of glass with a dark dimension behind it (or light
// smoked / clear glass, see TONES in glass-wall.js). A large hex reactor sits
// in the middle; each game is a neon hex portal in the glass that looks into
// that game's little world behind the glass; continuous neon conduits wire
// every portal into the reactor. Visuals: glass-wall.js.
// Opening a game (about 2.3 s, Kas asked for a slower, readable launch): the
// reactor charges (a band of light rises from its core to its opening), an
// energy wave runs along the conduits to the chosen portal and wraps round
// its tube, the portal flares, its world rushes up to the glass, the other
// portals close like irises, and the game blooms out of the portal through a
// hex window that grows until it fills the wall. Going home reverses it: the
// game shrinks into its portal, the energy drains back along the conduits
// into the reactor's core, and the other portals open again.
// Room games (a game with room: true) do not use the wall window: the glass
// fades away, only their portal stays open, and the game builds whatever it
// needs in the room (creatures coming out of the portal, a jar). See
// createGame for what such a game is given.
// Eye level: what is behind the glass (the portal worlds and the reactor
// tunnel) leans towards your eyes, so you can see into a portal far below or
// above you without crouching or stretching; small head moves keep their
// full depth (see lean()).
// Home during a game is a pull-ring docked outside the wall's right edge:
// pinch or grab it and pull it out about 24 cm; let go early and it snaps back.
// Ownership: WallSystem owns placement and lock state (Wall component). This
// system owns the glass hub and the running game, and the running game owns
// everything inside its own group, which is freed when it ends.
// Input: portal presses use IWSDK PokeInteractable/RayInteractable; the ring
// is an IWSDK OneHandGrabbable proxy. Games read fingertips from the SDK's
// own XROrigin.indexTipSpaces, converted into wall coordinates here; the eye
// is the SDK's XROrigin.head.
// Custom on purpose: the portals and the growing window are stencil masks
// (three.js material stencil settings, enabled by world.render.stencil in
// iwsdk.config.json); the SDK has no reveal or portal component.
import {
  createSystem, PokeInteractable, RayInteractable, OneHandGrabbable, Grabbed, Hovered, Pressed,
  Group, Mesh, Shape, Path, ShapeGeometry, SphereGeometry, MeshBasicMaterial, Matrix4, Vector3,
  AdditiveBlending, AlwaysStencilFunc, EqualStencilFunc, ReplaceStencilOp, KeepStencilOp,
} from '@iwsdk/core';
import { glassPane, reactor, portal, emptySlot, conduit, chargePath, neonHex, wallOutline, pullRing, NEON, NEON_GLOW, SPARK, PORTAL_REF, WINDOW_REF, TONES } from './glass-wall.js';
import { createLeaks, LEAK_OF } from './leaks.js';
import { Wall } from '../wall/wall-state.js';
import { glassLayout, ringSocket } from '../wall/hex-layout.js';
import { createFx, disposeTree, sfx, clamp01, easeOutBack, PENTA, hexPlate, roundHex } from '../games/kit.js';
import { GAMES } from '../games/index.js';

const FACE_Z = .018;          // where games are drawn, just in front of the glass
const H = Math.sqrt(3) / 2;
const RING_REST = .055;       // ring sits this far in front of its socket
const PULL_GO = .24;          // pull this far (m) to go home (doubled after the Quest test)
const PULL_MAX = .30;         // the cord stretches no further
const PULL_TICK = .04;        // a click and a buzz every 4 cm of pull
const GRAB_R = .15;           // invisible grab sphere around the ring: the SDK's grab
                              // sphere (7 cm round the hand) only has to touch it
const RING_KEEP = .22;        // hands this close to the ring belong to it, not the game
// Glass tone: 'smoke' (Kas picked it, 2026-12-04), 'dark' (0.11) or 'clear'. Try others on the headset
// with ?glass=smoke or ?glass=clear in the address.
const GLASS_TONE = 'smoke';
const SHADE = { dark: 0, smoke: .55, clear: .65 }; // dark band under the tubes on light glass
// Launch timing (s): the reactor charges, then the wave runs CONDUIT_T per
// conduit and wraps round the portal in WRAP_T.
const CHARGE_T = .7, CONDUIT_T = .35, WRAP_T = .4;
// Eye level: how far content behind the glass may stay off your line of
// sight, as a slope (shift per metre of depth). Small head moves keep nearly
// all their parallax; steep looks (a low portal on a big wall) are mostly
// straightened out.
const LEAN_KEEP = .4;
// The living wall: a heartbeat runs from the reactor down every conduit
// (faster when a hand is near it), and now and then a leak slips out of a
// portal into the room (leaks.js).
const BEAT = 4.5, BEAT_NEAR = 1.6;
const LEAK_FIRST = 6, LEAK_GAP = [18, 35]; // seconds before the first leak, and between leaks
const smooth = x => { x = clamp01(x); return x * x * x * (x * (x * 6 - 15) + 10); };
const bump = (t, at, w) => Math.max(0, 1 - Math.abs(t - at) / w);
// Where the wave's front is, t s after it left the reactor: it speeds up
// along the conduits, then runs round the portal's tube.
const waveFront = (P, t, lineT, wrapT) => t < lineT ? P.wrapAt * Math.pow(clamp01(t / lineT), 1.5)
  : P.wrapAt + (P.length - P.wrapAt) * clamp01((t - lineT) / wrapT);

export class PlaySystem extends createSystem({
  wall: { required: [Wall] },
}) {
  init() {
    const world = this.world;
    this.root = new Group();                       // follows the wall
    this.rootEntity = world.createTransformEntity(this.root, { persistent: true });
    this.honey = new Group();                      // the hub: glass, reactor, portals
    this.honeyEntity = world.createTransformEntity(this.honey, { parent: this.rootEntity, persistent: true });
    this.stage = new Group(); this.stage.position.z = FACE_Z; this.root.add(this.stage);
    this.fx = createFx(this.root);                 // sparks for opening and closing
    this.layoutKey = '';
    this.art = null;          // everything of the hub that is not an SDK target
    this.glass = null; this.reactor = null;
    this.portals = [];        // game portals: {entity, volume, mask, world, neon, live, game, cell, ...}
    this.conduits = [];       // the neon wiring, one per portal (see glassLayout wires)
    this.paths = [];          // per portal: the energy wave's way from the reactor
    this.wave = null;         // the launch/return wave {P, lineT, wrapT, end, room}
    this.empties = [];        // empty glass-wire slots
    this.frame = null;        // outline of the wall the adult set
    this.touching = new Set(); // empties (and the reactor) a fingertip is in, for the boop
    this.inv = new Matrix4(); this.tip = new Vector3(); this.tmp = new Vector3();
    this.rootInv = new Matrix4(); this.eye = new Vector3(0, 0, 1);
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('glass') : null;
    this.toneParam = TONES.includes(q) ? q : null;
    this.idleT = 0; this.idleNext = 0;
    // Things slipping out into the room, heard through the SDK's AudioListener on the head.
    this.leaks = createLeaks(this.root, () => this.player?.head?.children.find(c => c.type === 'AudioListener') ?? null);
    this.leakT = LEAK_FIRST; this.leakPending = null; this.lastLeak = -1;
    this.ripples = [];                     // neon hex ripples on the glass
    this.onGlass = new Set();              // fingertips touching bare glass
    if (import.meta.env.DEV) window.__leak = id => { const i = this.portals.findIndex(p => p.game.id === id); this.leakT = 0; this.forceLeak = i >= 0 ? i : null; };
    this.win = this.makeWindow();
    this.ring = this.makeRing();
    this.current = null;      // running game {def, group, fx, inst}
    this.phase = 'menu';      // menu | launch | playing | return
    this.phaseT = 0; this.launch = null;
    this.last = { left: null, right: null };
    this.touches = []; this.hands = []; this.lastGrip = { left: null, right: null };
    this.time = 0; this.boops = 0;
    if (import.meta.env.DEV) window.__play = () => ({
      phase: this.phase, game: this.current?.def.id ?? null, tone: this.tone, t: this.time,
      wave: this.wave ? { game: this.launch?.game.id, front: this.wave.front ?? -1, length: this.wave.P.length } : null,
      eye: this.eye.toArray(), lean: this.portals.map(p => [p.sx, p.sy]), leak: this.leaks.active, ripples: this.ripples.length,
      hexes: this.portals.map(h => ({ id: h.game.id, position: h.volume.getWorldPosition(new Vector3()).toArray(), r: h.cell.r, visible: h.volume.visible })),
      outlines: this.empties.map(o => o.root.getWorldPosition(new Vector3()).toArray()),
      reactor: this.reactor ? { position: this.reactor.group.getWorldPosition(new Vector3()).toArray(), r: this.reactor.cell.r, k: this.reactor.k } : null,
      ring: { position: this.ring.proxy.position.toArray(), visible: this.ring.parts.group.visible, pull: this.ring.pull, grabbed: this.ring.entity.hasComponent(Grabbed) },
      window: { visible: this.win.mask.visible, r: this.win.r },
      boops: this.boops, state: this.current?.inst?.state ?? null, touches: this.touches, hands: this.hands,
    });
    // Dev only: world position of the first thing to hit in the running game.
    if (import.meta.env.DEV) window.__playTarget = () => {
      const i = this.current?.inst; if (!i) return null;
      const t = i.balloons?.find(b => b.state === 'float') ?? i.bugs?.[0] ?? i.meteors?.[0] ?? i.pads?.find(p => !p.dead)?.s
        ?? i.targets?.[0] ?? (i.state.x !== undefined ? i.state : null);
      return t ? this.stage.localToWorld(new Vector3(t.x, t.y, .01)).toArray() : null;
    };
    if (import.meta.env.DEV) window.__playLocal = (x, y, z) => this.stage.localToWorld(new Vector3(x, y, z)).toArray();
  }

  // Rebuild the hub when the wall size or the glass tone changes (never
  // under a running game).
  buildHub(width, height, tone) {
    const key = width.toFixed(3) + 'x' + height.toFixed(3) + ':' + tone;
    if (key === this.layoutKey || (this.art && this.phase !== 'menu')) return;
    this.layoutKey = key; this.tone = tone;
    for (const p of this.portals) { disposeTree(p.volume); p.entity.dispose(); }
    if (this.art) { this.honey.remove(this.art); disposeTree(this.art); }
    if (this.frame) { this.root.remove(this.frame.group); disposeTree(this.frame.group); }
    this.frame = wallOutline(width, height); this.root.add(this.frame.group);
    const L = glassLayout(width, height, GAMES.length), shade = SHADE[tone] ?? 0;
    this.art = new Group(); this.honey.add(this.art);
    this.glass = glassPane(width, height, tone, [L.reactor, ...L.games]); this.art.add(this.glass.group);
    this.reactor = Object.assign(reactor(L.reactor.r, { shade }), { cell: L.reactor, k: 1, flare: 0, near: 0, rise: null, sx: 0, sy: 0 });
    this.reactor.group.position.set(L.reactor.x, L.reactor.y, 0); this.art.add(this.reactor.group);
    this.reactor.inner.matrixAutoUpdate = false;
    this.conduits = L.wires.map(w => { const q = conduit(w, { shade }); this.art.add(q.group); return { ...q, k: 1 }; });
    this.portals = L.games.map((slot, i) => {
      const p = portal(slot, GAMES[i], PORTAL_REF(i), { shade });
      p.world.matrixAutoUpdate = false;
      const entity = this.world.createTransformEntity(p.volume, { parent: this.honeyEntity, persistent: true }).addComponent(PokeInteractable).addComponent(RayInteractable);
      return { ...p, i, entity, cell: slot, wasPressed: true, k: 1, delay: 0, hover: 0, flare: 0, glint: 0, zoom: 0, sx: 0, sy: 0 };
    });
    // Each portal's energy path: along its chain of conduits from the
    // reactor (round the tube of any portal it passes), then round its own tube.
    this.paths = L.games.map((g, i) => {
      const chain = [];
      for (let j = i; j >= 0 && chain.length <= L.games.length; j = L.wires[j].from) chain.unshift(j);
      const steps = [];
      chain.forEach((j, k) => {
        if (k > 0) { const w0 = L.wires[chain[k - 1]]; steps.push({ arc: L.games[chain[k - 1]], from: { x: w0.x1, y: w0.y1 }, to: { x: L.wires[j].x0, y: L.wires[j].y0 } }); }
        steps.push({ line: L.wires[j] });
      });
      steps.push({ wrap: g, from: { x: L.wires[i].x1, y: L.wires[i].y1 } });
      const path = chargePath(steps, { tint: GAMES[i].color }); path.group.visible = false; this.art.add(path.group);
      return Object.assign(path, { chain, hops: chain.length, run: -1 });
    });
    this.empties = L.empties.map(slot => { const o = emptySlot(slot, { shade }); this.art.add(o.root); return { ...o, cell: slot, k: 1, delay: 0, wobble: 0, wobbleT: 0 }; });
    this.idleT = 0; this.idleNext = 0;
    this.leaks.stop(); this.leakPending = null; this.leakT = LEAK_FIRST;
    for (const r of this.ripples) { this.root.remove(r.group); disposeTree(r.group); }
    this.ripples.length = 0;
  }

  // Glass tone: ?glass= in the address, or window.__glassTone in dev builds.
  glassTone() {
    const dev = import.meta.env.DEV ? window.__glassTone : null;
    return TONES.includes(dev) ? dev : this.toneParam ?? GLASS_TONE;
  }

  // The growing window: a hex stencil mask the running game is drawn through,
  // plus a glowing rim on its edge.
  makeWindow() {
    const mask = hexPlate(1, new MeshBasicMaterial({
      colorWrite: false, depthWrite: false, depthTest: false,
      stencilWrite: true, stencilRef: WINDOW_REF, stencilFunc: AlwaysStencilFunc,
      stencilFail: ReplaceStencilOp, stencilZFail: ReplaceStencilOp, stencilZPass: ReplaceStencilOp,
    }));
    mask.renderOrder = -90; mask.visible = false; mask.position.z = -.003; this.stage.add(mask);
    const rim = new Mesh(new ShapeGeometry(new Shape()), new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, toneMapped: false }));
    rim.position.z = .03; rim.visible = false; this.stage.add(rim);
    return { mask, rim, r: 0, rimR: -1 };
  }
  // Window of radius r centred at (x, y); the rim keeps a fixed thickness.
  setWindow(x, y, r, rimOpacity, color = 0xffffff) {
    const w = this.win;
    // The rim fades as the window reaches the wall's edges, so it never floats outside the wall.
    const edge = Math.min(this.wallW ?? 1, this.wallH ?? 1) / 2;
    rimOpacity *= 1 - clamp01((r - edge * .8) / (edge * .5));
    w.mask.visible = r > .001; w.r = r;
    w.mask.position.x = x; w.mask.position.y = y; w.mask.scale.set(Math.max(.001, r), Math.max(.001, r), 1);
    w.rim.visible = r > .001 && rimOpacity > .01;
    if (w.rim.visible && Math.abs(w.rimR - r) > .002) {
      const sh = roundHex(new Shape(), r + .007); sh.holes.push(roundHex(new Path(), Math.max(.001, r - .005)));
      w.rim.geometry.dispose(); w.rim.geometry = new ShapeGeometry(sh, 6); w.rimR = r;
    }
    w.rim.position.x = x; w.rim.position.y = y; w.rim.material.opacity = rimOpacity; w.rim.material.color.set(color);
  }
  // Draw (or stop drawing) everything in a game only inside the window.
  clipToWindow(group, on) {
    group.traverse(o => {
      for (const m of [].concat(o.material || [])) {
        if (m.userData.pwClip === on) continue;
        m.userData.pwClip = on;
        m.stencilWrite = on; m.stencilRef = WINDOW_REF; m.stencilFunc = EqualStencilFunc;
        m.stencilFail = m.stencilZFail = m.stencilZPass = KeepStencilOp;
      }
    });
  }
  // Radius of a flat-top hex at (cx, cy) that covers the whole wall.
  coverRadius(cx, cy, w, h) {
    let r = 0;
    for (const [x, y] of [[-w / 2, -h / 2], [w / 2, -h / 2], [-w / 2, h / 2], [w / 2, h / 2]]) {
      const dx = Math.abs(x - cx), dy = Math.abs(y - cy);
      r = Math.max(r, dy / H, (dx * H + dy * .5) / H);
    }
    return r * 1.08; // rounded corners
  }

  // The pull-ring: visible parts in wall space, and an invisible, top-level
  // grab proxy (world space) that the SDK moves while it is held.
  makeRing() {
    const parts = pullRing(); parts.group.visible = false; this.root.add(parts.group);
    const proxy = new Mesh(new SphereGeometry(GRAB_R, 16, 12), new MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    const entity = this.world.createTransformEntity(proxy, { persistent: true })
      .addComponent(OneHandGrabbable, { translate: true, rotate: false }).addComponent(RayInteractable);
    proxy.position.set(0, -100, 0);
    return { parts, proxy, entity, ready: false, pull: 0, shown: 0, near: 0, tick: 0, pos: new Vector3(0, 0, RING_REST), vel: new Vector3(), fired: false };
  }

  // Fingertips (touches) and hands (grip point + pinch/trigger state from the
  // SDK's select state) in wall coordinates, relative to the wall face.
  readTouches(width, height, dt) {
    this.touches.length = 0; this.hands.length = 0;
    this.inv.copy(this.stage.matrixWorld).invert();
    for (const side of ['left', 'right']) {
      const source = this.input?.xr?.getPrimaryInputSource?.(side);
      const adapter = this.input?.xr?.visualAdapters?.[side]?.value;
      const tracked = source && (!adapter?.visual || adapter.visual.model?.visible !== false);
      if (!tracked) { this.last[side] = null; this.lastGrip[side] = null; continue; }
      this.player.indexTipSpaces[side].getWorldPosition(this.tip).applyMatrix4(this.inv);
      const prev = this.last[side];
      const speed = prev && dt > 0 ? Math.hypot(this.tip.x - prev.x, this.tip.y - prev.y, this.tip.z - prev.z) / dt : 0;
      this.last[side] = this.tip.clone();
      this.touches.push({ id: side, x: this.tip.x, y: this.tip.y, d: this.tip.z, speed,
        inArea: Math.abs(this.tip.x) < width / 2 + .02 && Math.abs(this.tip.y) < height / 2 + .02 && this.tip.z > -.08 });
      this.player.gripSpaces[side].getWorldPosition(this.tip).applyMatrix4(this.inv);
      const gp = this.lastGrip[side];
      const gs = gp && dt > 0 ? Math.hypot(this.tip.x - gp.x, this.tip.y - gp.y, this.tip.z - gp.z) / dt : 0;
      this.lastGrip[side] = this.tip.clone();
      const sel = this.input?.xr?.getSelectState?.(side) ?? {};
      // hand: hand tracking (true) or a controller; dir: the SDK's pointing ray, in wall coordinates
      const ray = this.player.raySpaces?.[side], dir = ray ? ray.getWorldDirection(this.tmp).negate().transformDirection(this.inv) : null;
      this.hands.push({ id: side, x: this.tip.x, y: this.tip.y, z: this.tip.z, speed: gs, start: !!sel.start, active: !!sel.active, end: !!sel.end,
        hand: !!source.hand, dir: dir ? { x: dir.x, y: dir.y, z: dir.z } : null });
    }
  }

  startGame(p) {
    const P = this.paths[p.i], room = !!p.game.room;
    const lineT = CONDUIT_T * P.hops, end = CHARGE_T + lineT + WRAP_T;
    this.wave = { P, lineT, wrapT: WRAP_T, end, room, front: -1 };
    P.run = -1;
    // A tick for the touch, a hum rising while the reactor charges, a rush
    // while the wave runs, a chime when it wraps round the portal.
    sfx.tone({ type: 'triangle', f: 880, d: .05, peak: .06 });
    sfx.tone({ type: 'sine', f: 98, f2: 392, a: .08, d: CHARGE_T, peak: .06 });
    sfx.noise({ type: 'bandpass', f: 300, f2: 1600, a: .35, d: .4, peak: .025, q: 2 });
    sfx.noise({ type: 'bandpass', at: CHARGE_T, f: 900, f2: 3600, a: .04, d: lineT + .1, peak: .045, q: 3 });
    sfx.tone({ type: 'sine', at: CHARGE_T, f: 392, f2: 784, d: lineT, peak: .035 });
    sfx.tone({ type: 'triangle', at: end - .05, f: 523.25, d: .14, peak: .11 }); sfx.tone({ type: 'triangle', at: end + .03, f: 783.99, d: .26, peak: .11 });
    this.launch = p; this.phase = 'launch'; this.phaseT = 0; this.burstDone = false;
    this.leaks.recall(); this.leakPending = null;
    this.setDelays(p.cell);
  }
  // A game gets {PW, PH, group, fx}; a room game (def.room) also gets room:
  // {portal: {x, y, r}, glassZ}: its portal in the game group's coordinates
  // (the glass plane is at z = glassZ; +z is out into the room). A room game
  // is not clipped to the wall, so it can bring things out of its portal.
  createGame(def, width, height) {
    const group = new Group(); this.stage.add(group);
    const fx = createFx(group), c = this.launch?.cell;
    const room = def.room && c ? { portal: { x: c.x, y: c.y, r: c.r }, glassZ: -FACE_Z } : undefined;
    const inst = def.create({ PW: width, PH: height, group, fx, room });
    this.current = { def, group, fx, inst, w: width, h: height, room: !!room };
  }
  endGame() {
    if (!this.current) return;
    this.current.inst.dispose?.();
    this.stage.remove(this.current.group); disposeTree(this.current.group);
    this.current = null;
  }
  goHome() {
    sfx.noise({ type: 'bandpass', f: 2600, f2: 300, a: .02, d: .45, peak: .06, q: 1.4 });
    const W = this.wave;
    if (W) {
      W.back = { lineT: .3 * W.P.hops, wrapT: .3 }; W.back.end = .45 + W.back.wrapT + W.back.lineT;
      sfx.noise({ type: 'bandpass', at: .45, f: 3200, f2: 600, a: .04, d: W.back.wrapT + W.back.lineT, peak: .04, q: 3 });
      sfx.tone({ type: 'sine', at: W.back.end, f: 392, f2: 98, d: .55, peak: .06 });
    }
    this.phase = 'return'; this.phaseT = 0; this.popDone = false;
    if (this.launch) this.launch.k = 1;
    this.setDelays(this.launch?.cell ?? { x: 0, y: 0 });
  }
  // Ripple: each portal and empty slot waits by its distance from the opened one.
  setDelays(from) {
    let max = 0;
    for (const p of [...this.portals, ...this.empties]) { p.delay = Math.hypot(p.cell.x - from.x, p.cell.y - from.y) * .35; max = Math.max(max, p.delay); }
    this.maxDelay = max;
  }

  animate(dt, width, height) {
    const t = this.phaseT, L = this.launch, md = this.maxDelay ?? 0, R = this.reactor, W = this.wave, P = W?.P;
    const others = [...this.portals, ...this.empties].filter(p => p !== L);
    const cx = L?.cell.x ?? 0, cy = L?.cell.y ?? 0, r0 = (L?.cell.r ?? .1) * .5, r1 = this.coverRadius(cx, cy, width, height);
    for (const p of this.portals) p.flare = 0;
    R.rise = null;
    if (this.phase === 'launch') {
      const A = W.end, lineEnd = CHARGE_T + W.lineT;
      // 1. The reactor charges: a band of light rises from the core to the opening.
      if (t < CHARGE_T + .05) R.rise = 1 - smooth((t - .05) / (CHARGE_T - .1));
      R.flare = (t < CHARGE_T ? .35 * smooth(t / CHARGE_T) : 0) + bump(t, CHARGE_T, .22);
      // 2. The wave runs along the conduits and wraps round the portal's tube.
      W.front = t < CHARGE_T ? -1 : waveFront(P, t - CHARGE_T, W.lineT, W.wrapT);
      const pk = 1 - smooth((t - A - .3) / .35);
      P.update(W.front, 'fill', pk, t < lineEnd ? 1 : 0);
      // 3. The portal flares, its world rushes up to the glass, everything else closes.
      L.flare = .5 * bump(t, .06, .12) + 1.3 * bump(t, A, .25);
      if (!this.burstDone && t > A) { this.burstDone = true; L.glint = 1; this.fx.burst(new Vector3(cx, cy, .03), { n: 18, colors: [NEON_GLOW, 0xffffff, SPARK], tex: 'dot', speed: .3, grav: .05, life: .7, size: .009 }); }
      L.zoom = smooth((t - A + .05) / .4);
      for (const p of others) p.k = 1 - smooth((t - CHARGE_T - p.delay * .4) / .35);
      this.conduits.forEach((c, j) => { c.k = P.chain.includes(j) ? pk : 1 - smooth((t - CHARGE_T) / .3); });
      R.k = 1 - smooth((t - A - .1) / .35);
      const done = t > CHARGE_T + md * .4 + .5;
      if (W.room) {
        // 4a. Room game: the glass clears away and the game comes out of the portal.
        this.glass.setFade(1 - smooth((t - A) / .6));
        // Its preview toys leave the portal: the game's own creatures take over
        // (Kas saw the preview Fluffkin stay behind in the portal).
        if (!this.current && t > A + .1) { this.createGame(L.game, width, height); if (L.inside) L.inside.visible = false; }
        if (this.current) { this.current.fx.update(dt); this.current.inst.update(dt, this.time, [], []); }
        if (t > A + .7 && done) { this.phase = 'playing'; this.phaseT = 0; this.ring.ready = false; }
      } else {
        // 4b. Wall game: it blooms out of the portal through a growing window.
        if (!this.current && t > A + .15) this.createGame(L.game, width, height);
        const g = smooth((t - A - .2) / .8);
        if (this.current) { this.clipToWindow(this.current.group, true); this.current.fx.update(dt); this.current.inst.update(dt, this.time, [], []); }
        this.setWindow(cx, cy, this.current ? r0 + (r1 - r0) * g : 0, .9 * (1 - g * g), NEON);
        if (t > A + 1.05 && done) {
          this.clipToWindow(this.current.group, false); this.setWindow(0, 0, 0, 0);
          this.phase = 'playing'; this.phaseT = 0; this.ring.ready = false;
        }
      }
    } else if (this.phase === 'return') {
      // The game goes back into its portal, the energy drains back along the
      // conduits into the reactor's core, and the other portals open again.
      const B = W?.back ?? { lineT: .3, wrapT: .3, end: 1.05 }, D0 = .45;
      if (this.current?.room) {
        if (!this.popDone) { this.popDone = true; this.endGame(); if (L?.inside) L.inside.visible = true; this.fx.burst(new Vector3(cx, cy, .05), { n: 16, colors: [NEON_GLOW, 0xffffff, SPARK], tex: 'dot', speed: .25, grav: .02, life: .6, size: .009 }); }
      } else if (this.current) {
        const g = 1 - smooth(t / D0);
        this.clipToWindow(this.current.group, true); this.current.fx.update(dt);
        this.setWindow(cx, cy, r0 + (r1 - r0) * g, .9 * (1 - g * g), NEON);
        if (t > D0) { this.endGame(); this.setWindow(0, 0, 0, 0); }
      }
      if (W?.room) this.glass.setFade(smooth(t / .6));
      if (!this.popDone && t > D0) {
        this.popDone = true;
        sfx.tone({ type: 'triangle', f: 783.99, d: .1, peak: .1 });
        this.fx.burst(new Vector3(cx, cy, .03), { n: 12, colors: [NEON_GLOW, 0xffffff], tex: 'dot', speed: .22, grav: .05, life: .55, size: .008 });
      }
      if (L) { L.k = 1; L.zoom = 1 - smooth((t - .3) / .45); L.flare = bump(t, D0, .2); }
      if (P) {
        const back = t - D0;
        W.front = back < 0 ? P.length : back < B.wrapT ? P.wrapAt + (P.length - P.wrapAt) * (1 - back / B.wrapT)
          : P.wrapAt * (1 - Math.pow(clamp01((back - B.wrapT) / B.lineT), .7));
        P.update(W.front, 'drain', t < B.end + .05 ? 1 : 0, back > B.wrapT ? 1 : 0);
      }
      R.k = smooth((t - .3) / .35);
      if (t >= B.end && t < B.end + .55) R.rise = clamp01((t - B.end) / .5);
      R.flare = .9 * bump(t, B.end + .5, .25);
      this.conduits.forEach((c, j) => { c.k = P?.chain.includes(j) ? 1 : smooth((t - B.end) / .4); });
      for (const p of others) p.k = easeOutBack((t - B.end - .1 - p.delay * .4) / .4);
      if (t > B.end + 1 + md * .4) { this.phase = 'menu'; this.phaseT = 0; if (P) P.group.visible = false; this.wave = null; }
    } else if (this.phase === 'playing') {
      for (const p of [...this.portals, ...this.empties, ...this.conduits]) p.k = 0;
      R.k = 0;
      if (W?.room && L) { L.k = 1; L.zoom = 1; }
    } else {
      for (const p of [...this.portals, ...this.empties, ...this.conduits]) p.k = 1;
      for (const p of this.portals) p.zoom = 0;
      R.k = 1; R.flare = Math.max(0, R.flare - dt * 1.5);
    }
    this.drawHub(dt);
    this.fx.update(dt);
  }

  // Eye level: lean what is behind the glass at (px, py) towards the eye, as
  // a shear about the glass plane (x += sx * z, y += sy * z; z < 0 is behind).
  // The real slope of the line of sight is s; we keep s / (1 + |s| / LEAN_KEEP)
  // of it (nearly all for small head moves, at most LEAN_KEEP), and lean the
  // rest away. st keeps the shear {sx, sy}.
  lean(px, py, st) {
    const e = this.eye, ez = Math.max(.25, e.z);
    let sx = (e.x - px) / ez, sy = (e.y - py) / ez;
    const m = Math.hypot(sx, sy), cap = m > 3 ? 3 / m : 1; sx *= cap; sy *= cap;
    const lk = import.meta.env.DEV ? (window.__leanKeep ?? LEAN_KEEP) : LEAN_KEEP; // dev: compare
    const keep = 1 / (1 + Math.min(3, m) / lk);
    st.sx = sx * (1 - keep); st.sy = sy * (1 - keep);
  }
  // A matrix that shears (sx, sy) about the glass, then moves by z and scales.
  shearMatrix(obj, st, z = 0, scale = 1) {
    obj.matrix.set(scale, 0, st.sx * scale, st.sx * z, 0, scale, st.sy * scale, st.sy * z, 0, 0, scale, z, 0, 0, 0, 1);
    obj.matrixWorldNeedsUpdate = true;
  }

  // Pose and light everything in the hub from its k (0 closed .. 1 open).
  drawHub(dt) {
    const T = this.time, room = this.phase === 'playing' && this.wave?.room, shown = this.phase !== 'playing' || room, R = this.reactor;
    this.art.visible = shown;
    if (!shown) { for (const p of this.portals) p.volume.visible = false; return; }
    this.glass.update(dt, T);
    this.rootInv.copy(this.root.matrixWorld).invert();
    if (this.player?.head) this.player.head.getWorldPosition(this.eye).applyMatrix4(this.rootInv);
    // Reactor: its opening closes like an iris; it glows brighter when a hand
    // is near; its tunnel leans towards your eyes.
    const rk = Math.max(0, R.k);
    R.mask.scale.setScalar(Math.max(.001, Math.min(1.08, rk)));
    R.inner.visible = R.rim.group.visible = rk > .01;
    R.rim.group.scale.setScalar(.9 + .1 * Math.min(1, rk));
    if (R.inner.visible) { this.lean(R.cell.x, R.cell.y, R); this.shearMatrix(R.inner, R); }
    const heart = this.phase === 'menu' && R.beat !== undefined ? .45 * bump(R.beat, .06, .12) + .3 * bump(R.beat, .32, .12) : 0;
    R.update(dt, T, Math.min(1, rk) * (.85 + .3 * R.near) + R.flare + heart, R.rise);
    // Conduits: steady neon wiring.
    for (const c of this.conduits) {
      const k = clamp01(c.k);
      c.group.visible = k > .01;
      c.core.material.opacity = .55 * k; c.glow.material.opacity = .3 * k;
      if (c.shade) c.shade.material.opacity = k;
    }
    // Heartbeat: the reactor beats (a double glow) and a pulse runs down
    // every conduit at once, taking on each world's colour, and glints its
    // portal. Faster while a hand is near the reactor.
    if (this.phase === 'menu' && this.paths.length) {
      this.idleT += dt;
      if (this.idleT > (R.near > .5 ? BEAT_NEAR : BEAT)) { this.idleT = 0; R.beat = 0; for (const P of this.paths) if (P.run < 0) { P.run = 0; P.pk = .75; } }
    }
    if (R.beat !== undefined) R.beat += dt;
    this.paths.forEach((P, i) => {
      if (this.wave?.P === P && this.phase !== 'menu') return; // the launch wave, posed in animate
      if (P.run < 0 || this.phase !== 'menu') { P.group.visible = false; P.run = -1; return; }
      const lineT = .6 * P.hops, wrapT = .55, before = P.run;
      P.run += dt;
      if (before < lineT && P.run >= lineT && this.portals[i]) this.portals[i].glint = .6;
      if (P.run > lineT + wrapT + .3) { P.group.visible = false; P.run = -1; return; }
      P.update(waveFront(P, P.run, lineT, wrapT), 'pulse', P.pk ?? .9, .7);
    });
    // Portals: open/close like an iris; the neon breathes, brightens when a
    // hand comes near, glints when a pulse arrives and flares when opened.
    // The world inside leans towards your eyes.
    for (const p of this.portals) {
      const k = Math.max(0, p.k);
      p.volume.visible = k > .002;
      p.mask.scale.setScalar(Math.max(.001, Math.min(1.1, k)));
      p.world.visible = k > .002;
      if (p.world.visible) { this.lean(p.cell.x, p.cell.y, p); this.shearMatrix(p.world, p, -p.depth * (1 - .85 * p.zoom), 1 + .9 * p.zoom); }
      p.glint = Math.max(0, p.glint - dt * 1.8);
      const breathe = .5 + .5 * Math.sin(T * 1.8 + p.i * 1.3);
      const lit = Math.min(1, k) * (.75 + .1 * breathe + .25 * p.hover + .25 * p.glint) + p.flare;
      p.neon.group.visible = k > .01;
      p.neon.group.scale.setScalar(Math.max(.001, .8 + .2 * Math.min(1.05, k)));
      p.neon.core.material.opacity = Math.min(1, lit);
      p.neon.glow.material.opacity = Math.min(1.5, .32 * lit + .3 * p.hover + .5 * p.flare + .25 * p.glint);
      p.neon.cut.material.opacity = .25 * Math.min(1, k);
      if (p.neon.shade) p.neon.shade.material.opacity = Math.min(1, k);
      if (p.world.visible) p.live?.update(dt, T);
    }
    // Empty slots: faint glass wire; a touch makes it wobble and light up.
    for (const o of this.empties) {
      if (o.wobble > 0) { o.wobbleT += dt; o.wobble = Math.max(0, o.wobble - dt * 1.5); }
      const w = o.wobble * Math.sin(o.wobbleT * 20), k = Math.max(0, o.k);
      o.root.visible = k > .002;
      o.root.scale.setScalar(Math.max(.001, (.5 + .5 * Math.min(1.1, k)) * (1 + w * .06))); o.root.rotation.z = w * .1;
      o.ring.material.opacity = (.3 + .6 * o.wobble) * Math.min(1, k);
      o.halo.material.opacity = (.12 + .05 * Math.sin(T * 1.7 + o.cell.x * 5) + o.wobble * .5) * Math.min(1, k);
    }
    if (this.frame) this.frame.line.material.opacity = this.phase === 'menu' ? .55 : .3;
  }

  // A crisp neon hex ripple on the glass at (x, y), growing from r0 to r1.
  ripple(x, y, r0, r1, color = NEON_GLOW, life = .6) {
    const n = neonHex(1, { core: .0025, glow: .012, cut: false, glowColor: color });
    n.group.position.set(x, y, .0015); this.root.add(n.group);
    this.ripples.push({ group: n.group, n, t: 0, r0, r1, life });
  }
  drawRipples(dt) {
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i]; r.t += dt / r.life;
      if (r.t >= 1) { this.root.remove(r.group); disposeTree(r.group); this.ripples.splice(i, 1); continue; }
      const k = 1 - Math.pow(1 - r.t, 2);
      r.group.scale.setScalar(r.r0 + (r.r1 - r.r0) * k);
      r.n.core.material.opacity = .9 * (1 - r.t); r.n.glow.material.opacity = .7 * (1 - r.t);
    }
  }

  // Leaks: in the hub, every LEAK_GAP seconds a brighter pulse runs to one
  // portal and, as it arrives, something slips out through the glass into
  // the room (leaks.js). When a game starts, it hurries home.
  updateLeaks(dt, width, height, centreY) {
    const menu = this.phase === 'menu';
    if (menu && !this.leaks.active && !this.leakPending && this.portals.length) {
      this.leakT -= dt;
      if (this.leakT <= 0) {
        let i = this.forceLeak ?? Math.floor(Math.random() * this.portals.length);
        if (this.forceLeak == null && i === this.lastLeak) i = (i + 1) % this.portals.length;
        this.forceLeak = null; this.lastLeak = i;
        const P = this.paths[i]; P.run = 0; P.pk = 1.2;
        this.leakPending = { i, wait: .6 * P.hops };
      }
    }
    if (this.leakPending) {
      const lp = this.leakPending; lp.wait -= dt;
      if (!menu) this.leakPending = null;
      else if (lp.wait <= 0) {
        const p = this.portals[lp.i]; this.leakPending = null;
        p.glint = 1;
        this.ripple(p.cell.x, p.cell.y, p.cell.r, p.cell.r * 1.7, p.game.color, .7);
        this.leaks.spawn(LEAK_OF[p.game.id], { x: p.cell.x, y: p.cell.y, r: p.cell.r }, p.game.color);
        this.leakT = LEAK_GAP[0] + Math.random() * (LEAK_GAP[1] - LEAK_GAP[0]);
      }
    }
    // The room the leak may fly in, in wall coordinates (the wall is upright,
    // so the floor is straight down at -centreY).
    const floorY = -centreY, eye = this.eye;
    const box = {
      x0: -(width / 2 + .7), x1: width / 2 + .7,
      y0: Math.max(floorY + .4, -height / 2 - .3), y1: Math.min(floorY + 2.2, height / 2 + .45),
      z0: .15, z1: Math.min(1.4, Math.max(.35, eye.z - .45)),
    };
    const touches = this.touches.map(t => ({ id: t.id, x: t.x, y: t.y, z: t.d + FACE_Z }));
    const ev = this.leaks.update(dt, this.time, { eye, touches, box });
    const L = this.leaks.active;
    if (ev === 'gone' && this.lastLeak >= 0) {
      const p = this.portals[this.lastLeak];
      if (p) { p.glint = 1; this.ripple(p.cell.x, p.cell.y, p.cell.r, p.cell.r * 1.5, p.game.color, .5); }
    }
    if (ev === 'burst' && L) this.fx.burst(new Vector3(...L.position), { n: 14, colors: [0xffb45c, 0xffffff], tex: 'dot', speed: .25, grav: .1, life: .6, size: .008 });
    // A leak still out when a wall game covers the wall just stops.
    if (this.phase === 'playing' && L) this.leaks.stop();
    this.drawRipples(dt);
  }

  // Touching an empty slot gives a soft boop and a wobble; touching the
  // reactor makes it hum and glow. Nothing starts.
  boop() {
    if (this.phase !== 'menu') { this.touching.clear(); return; }
    const now = new Set(), R = this.reactor;
    // Touching bare glass sends a small neon ripple out from the fingertip.
    const glass = new Set();
    for (const t of this.touches) {
      if (t.d > .03 || t.d < -.05 || Math.abs(t.x) > (this.wallW ?? 0) / 2 || Math.abs(t.y) > (this.wallH ?? 0) / 2) continue;
      if ([R, ...this.portals, ...this.empties].some(h => Math.hypot(t.x - h.cell.x, t.y - h.cell.y) < h.cell.r)) continue;
      glass.add(t.id);
      if (!this.onGlass.has(t.id)) { this.ripple(t.x, t.y, .01, .09, NEON_GLOW, .55); sfx.tone({ type: 'sine', f: 880, f2: 1320, d: .12, peak: .025 }); }
    }
    this.onGlass = glass;
    for (const t of this.touches) {
      if (t.d > .06 || t.d < -.04) continue;
      for (const o of this.empties) {
        if (Math.hypot(t.x - o.cell.x, t.y - o.cell.y) > o.cell.r) continue;
        now.add(o);
        if (!this.touching.has(o)) {
          o.wobble = 1; o.wobbleT = 0; this.boops++;
          const f = PENTA[(this.empties.indexOf(o) * 2) % 7] / 2;
          sfx.tone({ type: 'sine', f, f2: f * 1.06, d: .18, peak: .07 });
        }
      }
      if (Math.hypot(t.x - R.cell.x, t.y - R.cell.y) < R.cell.r * .9) {
        now.add(R);
        if (!this.touching.has(R)) {
          R.flare = .9; this.boops++;
          sfx.tone({ type: 'sine', f: 130.81, f2: 196, d: .5, peak: .08 }); sfx.tone({ type: 'sine', f: 523.25, at: .05, d: .35, peak: .03 });
        }
      }
    }
    this.touching = now;
  }

  // A short buzz in the controller nearest a point (hands have no motor).
  buzz(intensity, ms, near) {
    let best = null, bd = Infinity;
    for (const h of this.hands) { const d = Math.hypot(h.x - near.x, h.y - near.y, h.z + FACE_Z - near.z); if (d < bd) { bd = d; best = h.id; } }
    if (!best) return;
    try { this.input?.xr?.getPrimaryInputSource?.(best)?.gamepad?.hapticActuators?.[0]?.pulse?.(intensity, ms); } catch { /* optional */ }
  }

  // Pull-ring: shown during a game; dim until a hand comes near. Pull the
  // ring out PULL_GO to go home; let go early and it springs back.
  updateRing(dt, width, height, centreY) {
    const R = this.ring, P = R.parts, playing = this.phase === 'playing';
    const sock = ringSocket(width, height, centreY);
    P.group.position.set(sock.x, sock.y, FACE_Z);
    R.shown += ((playing ? 1 : 0) - R.shown) * Math.min(1, dt * 6);
    P.group.visible = R.shown > .02;
    const grabbed = R.entity.hasComponent(Grabbed);
    if (!grabbed) { R.ready = true; R.fired = false; }
    const rest = new Vector3(sock.x, sock.y, FACE_Z + RING_REST);
    let pull = 0;
    if (playing && grabbed && R.ready && !R.fired) {
      // Where the hand has pulled the proxy to, in wall space.
      const held = R.proxy.position.clone().applyMatrix4(new Matrix4().copy(this.root.matrixWorld).invert());
      const v = held.sub(rest); pull = Math.min(PULL_MAX, v.length());
      if (v.lengthSq() > 1e-8) v.setLength(pull);
      R.pos.set(0, 0, RING_REST).add(v); R.vel.set(0, 0, 0);
      const ticks = Math.floor(pull / PULL_TICK);
      if (ticks > R.tick) { sfx.tone({ type: 'square', f: 300 + ticks * 90, d: .025, peak: .03 }); this.buzz(.15 + ticks * .06, 14, rest); }
      R.tick = ticks;
      if (pull >= PULL_GO) {
        R.fired = true; R.tick = 0;
        sfx.tone({ type: 'triangle', f: 1046.5, d: .08, peak: .14 }); sfx.noise({ type: 'highpass', f: 2500, d: .06, peak: .08 });
        this.buzz(.9, 60, rest);
        this.goHome();
      }
    } else {
      // Spring back to the socket.
      R.tick = 0;
      R.vel.addScaledVector(new Vector3(0, 0, RING_REST).sub(R.pos), 260 * dt).multiplyScalar(Math.exp(-16 * dt));
      R.pos.addScaledVector(R.vel, dt);
    }
    if (!grabbed) {
      // Keep the grab proxy on the ring while nobody holds it (far away when hidden).
      if (playing) this.root.localToWorld(R.proxy.position.copy(rest)); else R.proxy.position.set(0, -100, 0);
    }
    R.pull = pull;
    // Dim until a hand is near; glow brighter as the cord stretches.
    const ringLocal = new Vector3(sock.x, sock.y, FACE_Z).add(R.pos);
    const near = grabbed || this.hands.some(h => Math.hypot(h.x - ringLocal.x, h.y - ringLocal.y, h.z + FACE_Z - ringLocal.z) < .26)
      || this.touches.some(t => Math.hypot(t.x - ringLocal.x, t.y - ringLocal.y, t.d + FACE_Z - ringLocal.z) < .26);
    R.near += ((near ? 1 : 0) - R.near) * Math.min(1, dt * 8);
    const stretch = clamp01(pull / PULL_GO);
    P.ring.position.copy(R.pos);
    P.ring.scale.setScalar(Math.max(.001, R.shown * (.8 + .2 * R.near)));
    P.socket.scale.setScalar(Math.max(.001, R.shown));
    P.ringMat.emissiveIntensity = .05 + .25 * R.near + 1.6 * stretch;
    P.glow.material.opacity = (.1 * R.near + .5 * stretch) * R.shown;
    // Cord from the socket face to the ring.
    const len = Math.max(.001, R.pos.length());
    P.cord.scale.set(1, 1, len); P.cord.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), R.pos.clone().divideScalar(len));
    P.cord.material.emissiveIntensity = 1.4 * stretch;
  }

  update(delta, time) {
    const wallEntity = this.queries.wall.entities.values().next().value;
    if (!wallEntity) return;
    const width = wallEntity.getValue(Wall, 'width'), height = wallEntity.getValue(Wall, 'height');
    const locked = wallEntity.getValue(Wall, 'locked'), active = wallEntity.getValue(Wall, 'active');
    const panel = wallEntity.object3D;
    this.root.position.copy(panel.position); this.root.quaternion.copy(panel.quaternion);
    this.root.visible = locked && active;
    wallEntity.setValue(Wall, 'playing', locked && this.phase !== 'menu');
    if (!locked) {
      // Unlocking for setup ends any game and resets to the hub.
      if (this.current || this.phase !== 'menu') {
        this.endGame(); this.setWindow(0, 0, 0, 0); this.phase = 'menu'; this.phaseT = 0;
        if (this.wave) this.wave.P.group.visible = false;
        this.wave = null; this.glass?.setFade(1);
        for (const p of this.portals) if (p.inside) p.inside.visible = true;
        this.leaks.stop(); this.leakPending = null;
      }
      for (const p of this.portals) p.volume.visible = false;
      if (this.frame) this.frame.group.visible = false;
      this.ring.parts.group.visible = false; this.ring.proxy.position.set(0, -100, 0);
      return;
    }
    this.buildHub(width, height, this.glassTone());
    this.frame.group.visible = true;
    this.wallW = width; this.wallH = height;
    if (!active) return; // tracking lost: freeze, show nothing
    // A game built for another wall size restarts at the new size.
    if (this.phase === 'playing' && this.current && (Math.abs(this.current.w - width) > 1e-3 || Math.abs(this.current.h - height) > 1e-3)) { const def = this.current.def; this.endGame(); this.createGame(def, width, height); }
    this.root.updateMatrixWorld(true);
    // Dev builds can slow time down to record the animations (window.__timeScale).
    const dt = Math.min(delta || .016, .05) * (import.meta.env.DEV ? (window.__timeScale ?? 1) : 1);
    this.time += dt;
    this.readTouches(width, height, dt);
    this.phaseT += dt;
    this.animate(dt, width, height);
    this.boop();
    this.updateLeaks(dt, width, height, panel.position.y);

    // Portals: press to play. They brighten when a fingertip or ray is on them.
    const R = this.reactor;
    const nearR = this.touches.some(t => t.d < .25 && Math.hypot(t.x - R.cell.x, t.y - R.cell.y) < R.cell.r * 1.5);
    R.near += ((nearR ? 1 : 0) - R.near) * Math.min(1, dt * 4);
    for (const p of this.portals) {
      const down = p.entity.hasComponent(Pressed);
      if (this.phase === 'menu' && down && !p.wasPressed) this.startGame(p);
      p.wasPressed = down;
      const near = p.entity.hasComponent(Hovered) || this.touches.some(t => t.d < .1 && t.d > -.05 && Math.hypot(t.x - p.cell.x, t.y - p.cell.y) < p.cell.r * 1.05);
      p.hover += ((near ? 1 : 0) - p.hover) * Math.min(1, dt * 10);
    }

    this.updateRing(dt, width, height, panel.position.y);
    if (this.phase === 'playing' && this.current) {
      // Hands at the ring belong to the ring, never to the game.
      const s = this.ring.parts.group.position, away = (x, y) => Math.hypot(x - s.x, y - s.y) > RING_KEEP;
      this.current.inst.update(dt, this.time, this.touches.filter(t => away(t.x, t.y)), this.hands.filter(h => away(h.x, h.y)));
      this.current.fx.update(dt);
    }
  }
}

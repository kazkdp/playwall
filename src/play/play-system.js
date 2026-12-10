// What the locked wall does: the glass wall (Kas, 2026-12-04). The wall the
// adult set is a pane of clear glass holding back a storm of worlds
// (glass-wall.js, storm.js). A large hex reactor sits in the middle; each
// game is a neon hex portal in the glass, stepping back in rings of its
// accent colour, that looks into that game's little world behind the glass.
// Visuals: glass-wall.js.
// Choosing: a portal you reach for glows in its game's colour and its world
// rises to meet your finger.
// Opening a game (0.14, one motion of about 2 s; Kas found the 0.12 launch
// "layered and fake" and wants the wall to feel alive and the games
// connected): the portal dips under your finger and takes its game's
// colour; the reactor beats; every other world is pulled across the glass into it (each lands with a
// spark and a note); the portal lifts out of the glass towards you as a
// glowing hex box, its world surging up to the front; then it pops and the
// game unfolds across the wall from it (0.19 Portal Unfold: a neon loop
// morphs from the hex out to the wall's border, its pieces spilling out of
// the portal). Going home (Vacuum Collapse) sucks every piece back into the
// portal as the loop shrinks back into the hex; the other worlds spring
// back out to their places and the reactor beats again. Tool games (an
// item-launch) wait between the lift and the pop for the tool, with a
// stream of orbs feeding the core (orb-stream.js).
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
// Input: portal presses use IWSDK PokeInteractable only (touch-only, Kas
// 2026-12-08: a far ray pinch started games by accident); the ring
// is an IWSDK OneHandGrabbable proxy. Games read fingertips from the SDK's
// own XROrigin.indexTipSpaces, converted into wall coordinates here; the eye
// is the SDK's XROrigin.head.
// Custom on purpose: the portals and the unfold window are stencil masks
// (three.js material stencil settings, enabled by world.render.stencil in
// iwsdk.config.json); the SDK has no reveal or portal component.
import {
  createSystem, PokeInteractable, RayInteractable, OneHandGrabbable, Grabbed, Hovered, Pressed,
  Group, Mesh, SphereGeometry, BoxGeometry, MeshBasicMaterial, Matrix4, Vector3, Color,
  EqualStencilFunc, KeepStencilOp,
  SceneUnderstandingSystem, XRMesh, Box3, ContactShadow,
} from '@iwsdk/core';
import { glassPane, reactor, portal, emptySlot, chargePath, neonHex, liftFrame, wallOutline, pullRing, stencil, NEON, NEON_GLOW, PORTAL_REF, REACTOR_REF, WINDOW_REF } from './glass-wall.js';
import { toolModel, wearGlove, isGloveTool } from './tools.js';
import { createLeaks, leakFor, WHIZ } from './leaks.js';
import { createUnrest } from './unrest.js';
import { createUnfold } from './portal-unfold.js';
import { createStorm } from './storm.js';
import { createOrbStream } from './orb-stream.js';
import { createPrewarm } from './prewarm.js';
import { createEncounters } from './encounters/index.js';
import { handShape } from './hand-shape.js';
import { Wall } from '../wall/wall-state.js';
import { playSpace, readPlanes } from '../wall/play-space.js';
import { glassLayout, ringSocket } from '../wall/hex-layout.js';
import { createFx, disposeTree, sfx, clamp01, easeOutBack, PENTA, rand, animateVacuumOut, tickSpills, clearSpills } from '../games/kit.js';
import { GAMES } from '../games/index.js';

const FACE_Z = .018;          // where games are drawn, just in front of the glass
const RING_REST = .055;       // ring sits this far in front of its socket
const PULL_GO = .24;          // pull this far (m) to go home (doubled after the Quest test)
const PULL_MAX = .30;         // the cord stretches no further
const PULL_TICK = .04;        // a click and a buzz every 4 cm of pull
const GRAB_R = .15;           // invisible grab sphere around the ring: the SDK's grab
                              // sphere (7 cm round the hand) only has to touch it
const RING_KEEP = .22;        // hands this close to the ring belong to it, not the game
const SHADE = .55; // dark band under the tubes on the smoked glass
// Launch timing (s), see the top of the file.
const LIFT = .09;                 // how far the chosen portal comes out of the glass (m)
const LIFT_AT = .5, LIFT_T = .45; // when it starts to come out, and for how long
const POP = 1.0;                  // it pops and the game starts to unfold
// Portal Unfold (0.19, portal-unfold.js): at the pop a neon loop morphs from
// the portal's hex out to the wall's border in UNFOLD_T s and the wall game
// is revealed inside it, its pieces spilling out of the portal (kit.js
// animateSpillIn, in games that use it).
const UNFOLD_T = .48;
// Going home, the Vacuum Collapse: every piece of the game is sucked back
// into its portal and the loop shrinks back into the hex in COLLAPSE s; then
// the other worlds spring back. FOLDED: the return clock at that moment.
const COLLAPSE = .5, FOLDED = .62;
const NEON_C = new Color(NEON), GLOW_C = new Color(NEON_GLOW);
// 0.19 hub redesign: every portal's neon always carries a little of its
// game's accent colour (BASE_TINT); the frame and the core take the chosen
// game's accent over about ACCENT_T s when it opens.
const BASE_TINT = .45, ACCENT_T = .35;
const FRAME_C = new Color(0xe9f4ff), FRAME_GLOW_C = new Color(0x9fd0ff);
// Eye level: how far content behind the glass may stay off your line of
// sight, as a slope (shift per metre of depth). Small head moves keep nearly
// all their parallax; steep looks (a low portal on a big wall) are mostly
// straightened out.
const LEAN_KEEP = .4;
// The living wall: a heartbeat runs from the reactor down every conduit
// (faster when a hand is near it), and every few seconds something slips
// out of a portal into the room (leaks.js; 0.15: Kas found one every half
// minute far too rare, as nobody watches an empty wall for long).
const BEAT = 4.5, BEAT_NEAR = 1.6;
// 0.22 (Kas: "only seeing so many paper planes"): fewer, one at a time, and
// none while an Easter Egg encounter is out (encounters/).
const LEAK_FIRST = 1.2, LEAK_GAP = [6, 11]; // seconds before the first leak, and between leaks
const LEAK_MAX = 3;                         // most out at once (and only one floater)
// The wall under pressure (0.17): the next leak's portal trembles for
// TENSE s before it bursts out (glass shards, unrest.js); the heart beats
// unevenly (BEAT_GAP), fast while a world is about to break out. Opening a
// game: a few toys burst out of its portal (STAMPEDE_PRE at the press,
// STAMPEDE at the pop). (The knocking faces and cracks went in 0.22.)
// The contained storm (storm.js) surges every SURGE_GAP s: pressure builds
// over SURGE_UP s and ebbs over SURGE_DOWN s, a wave runs across the glass.
const SURGE_GAP = [4.5, 8.5], SURGE_UP = .6, SURGE_DOWN = 1.8;
const TENSE = 1.3, BEAT_GAP = [2.2, 3.8], BEAT_TENSE = .85;
const STAMPEDE_PRE = 2, STAMPEDE = 6;
// The tool well (Kas, 2026-12-04): a game with `tool` waits after its box
// has lifted (TOOL_AT) until the tool is on a hand. If nobody reaches into
// the core for TOOL_WAIT s the tool floats out to meet you; after TOOL_GIVE
// s it goes onto a hand by itself, so the game always starts.
const TOOL_AT = .95, TOOL_WAIT = 7, TOOL_GIVE = 16;
const smooth = x => { x = clamp01(x); return x * x * x * (x * (x * 6 - 15) + 10); };
const easeInBack = x => { x = clamp01(x); return x * x * (2.70158 * x - 1.70158); }; // a little back first, then faster and faster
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
    this.wave = null;         // the launch's energy wave {P, lineT, wrapT, room}
    this.unfoldFx = createUnfold(this.root); // the neon loop and window a wall game unfolds through
    this.lift = null;         // the glowing box edges of the lifted portal
    this.others = []; this.dmax = 1; // what gets pulled into the opened portal
    this.empties = [];        // empty glass-wire slots
    this.frame = null;        // outline of the wall the adult set
    this.touching = new Set(); // empties (and the reactor) a fingertip is in, for the boop
    this.inv = new Matrix4(); this.tip = new Vector3(); this.tmp = new Vector3();
    this.rootInv = new Matrix4(); this.eye = new Vector3(0, 0, 1);
    this.idleT = 0; this.idleNext = 0;
    // Things slipping out into the room, heard through the SDK's AudioListener on the head.
    this.leaks = createLeaks(this.root, () => this.player?.head?.children.find(c => c.type === 'AudioListener') ?? null, { make: () => this.makeShadow() });
    this.unrest = createUnrest(this.root); // glass shards
    this.tense = null; this.nextLeak = null; this.beatGap = BEAT;
    this.shakeA = 0; this.burstQ = []; this.burstT = 0;
    this.orbs = createOrbStream(this.root);  // tapped portal -> core while a tool game waits
    this.accentK = 0; this.accentC = new Color(NEON_GLOW); // the frame and core's turn to the game's colour
    this.leakT = LEAK_FIRST; this.leakPending = null; this.lastLeak = -1;
    this.ripples = [];                     // neon hex ripples on the glass
    this.onGlass = new Set();              // fingertips touching bare glass
    // Easter Egg encounters: one special visitor per hub visit (encounters/).
    // ?egg=<id> in the URL makes every visit that one, for testing on Quest.
    const egg = new URLSearchParams(globalThis.location?.search ?? '').get('egg');
    this.eggs = createEncounters(this.root, {
      shadows: { make: () => this.makeShadow() }, force: egg,
      onEvent: e => { const p = this.portals.find(q => Math.hypot(q.cell.x - e.x, q.cell.y - e.y) < .01); if (p) p.glint = 1; this.ripple(e.x, e.y, .04, .18, 0xfff1c9, .6); },
    });
    this.eggCells = [];
    if (import.meta.env.DEV) window.__egg = id => this.eggs.force(id ?? null);
    if (import.meta.env.DEV) window.__leak = (id, kind) => { const i = this.portals.findIndex(p => p.game.id === id); this.leakT = 0; this.forceLeak = i >= 0 ? i : null; this.forceKind = kind ?? null; };
    this.ring = this.makeRing();
    this.current = null;      // running game {def, group, fx, inst}
    this.phase = 'menu';      // menu | launch | playing | return
    this.phaseT = 0; this.launch = null;
    this.last = { left: null, right: null };
    this.touches = []; this.hands = []; this.lastGrip = { left: null, right: null };
    this.time = 0; this.boops = 0;
    if (import.meta.env.DEV) window.__play = () => ({
      phase: this.phase, game: this.current?.def.id ?? null, t: this.time,
      wave: this.wave ? { game: this.launch?.game.id, front: this.wave.front ?? -1, length: this.wave.P.length } : null,
      eye: this.eye.toArray(), lean: this.portals.map(p => [p.sx, p.sy]), leak: this.leaks.list[0] ?? null, leaks: this.leaks.list, ripples: this.ripples.length,
      hexes: this.portals.map(h => ({ id: h.game.id, position: h.volume.getWorldPosition(new Vector3()).toArray(), r: h.cell.r, visible: h.volume.visible })),
      outlines: this.empties.map(o => o.root.getWorldPosition(new Vector3()).toArray()),
      reactor: this.reactor ? { position: this.reactor.group.getWorldPosition(new Vector3()).toArray(), r: this.reactor.cell.r, k: this.reactor.k } : null,
      ring: { position: this.ring.proxy.position.toArray(), visible: this.ring.parts.group.visible, pull: this.ring.pull, grabbed: this.ring.entity.hasComponent(Grabbed) },
      unfold: this.unfoldFx.group.visible ? +(this.unfoldK ?? 0).toFixed(2) : null,
      lifted: this.launch && this.phase !== 'menu' ? this.launch.lz ?? 0 : 0,
      egg: this.eggs.state, orbs: this.orbs?.points.visible ?? false, accent: this.accentK ?? 0,
      tool: this.toolSt ? { phase: this.toolSt.phase, t: this.toolSt.T, position: this.toolSt.m?.group.getWorldPosition(new Vector3()).toArray() ?? null } : null,
      worn: this.worn ? { kind: this.worn.kind, side: this.worn.side, glove: !!this.worn.glove, glove2: !!this.worn.glove2, k: this.worn.k } : null,
      boops: this.boops, state: this.current?.inst?.state ?? null, touches: this.touches, hands: this.hands,
      unrest: { shards: this.unrest.shards, tense: this.tense ? this.portals[this.tense.i]?.game.id : null, shake: this.shakeA },
    });
    // Dev only: world position of the first thing to hit in the running game.
    if (import.meta.env.DEV) window.__playTarget = () => {
      const i = this.current?.inst; if (!i) return null;
      const t = i.balloons?.find(b => b.state === 'float') ?? i.bugs?.[0] ?? i.meteors?.[0] ?? i.pads?.find(p => !p.dead)?.s
        ?? i.targets?.[0] ?? (i.state.x !== undefined ? i.state : null);
      return t ? this.stage.localToWorld(new Vector3(t.x, t.y, .01)).toArray() : null;
    };
    this.toolSt = null;       // the tool shown in the reactor while a game waits for it
    this.worn = null;         // the tool on a hand {kind, side, glove, k, off}
    this.toolGo = true;       // false while a launch waits for its tool
    // Dev: open a game by id from the hub, or go home, without poking.
    if (import.meta.env.DEV) window.__open = id => { const p = this.portals?.find(q => q.game.id === id); if (p && this.phase === 'menu') this.startGame(p); return !!p; };
    if (import.meta.env.DEV) window.__home = () => { if (this.phase === 'playing') this.goHome(); };
    if (import.meta.env.DEV) window.__playLocal = (x, y, z) => this.stage.localToWorld(new Vector3(x, y, z)).toArray();
  }

  // Rebuild the hub when the wall size changes (never under a running game).
  buildHub(width, height, centreY = 1.4) {
    const key = width.toFixed(3) + 'x' + height.toFixed(3);
    if (key === this.layoutKey || (this.art && this.phase !== 'menu')) return;
    this.layoutKey = key;
    for (const p of this.portals) { disposeTree(p.volume); p.entity.dispose(); }
    if (this.storm) { this.storm.dispose(); this.storm = null; }
    if (this.art) { this.honey.remove(this.art); disposeTree(this.art); }
    if (this.frame) { this.root.remove(this.frame.group); disposeTree(this.frame.group); }
    this.frame = wallOutline(width, height); this.root.add(this.frame.group);
    const L = glassLayout(width, height, GAMES.length), shade = SHADE;
    this.art = new Group(); this.honey.add(this.art);
    this.glass = glassPane(width, height); this.art.add(this.glass.group);
    this.reactor = Object.assign(reactor(L.reactor.r, { shade }), { cell: L.reactor, k: 1, flare: 0, near: 0, rise: null, sx: 0, sy: 0 });
    this.reactor.group.position.set(L.reactor.x, L.reactor.y, 0); this.art.add(this.reactor.group);
    this.reactor.inner.matrixAutoUpdate = false;
    // 0.19: no conduit lines on the glass (Kas's hub redesign). The wiring
    // layout still times the heartbeat and the leaks (paths, hidden).
    this.conduits = [];
    const unseen = new Group(); unseen.visible = false; this.art.add(unseen);
    this.portals = L.games.map((slot, i) => {
      const p = portal(slot, GAMES[i], PORTAL_REF(i), { shade });
      p.world.matrixAutoUpdate = false;
      const entity = this.world.createTransformEntity(p.volume, { parent: this.honeyEntity, persistent: true }).addComponent(PokeInteractable); // touch only: no ray (far pinch) launches
      const color = p.accent;
      return { ...p, i, entity, cell: slot, wasPressed: true, k: 1, hover: 0, flare: 0, glint: 0, zoom: 0, sx: 0, sy: 0,
        px: slot.x, py: slot.y, lz: 0, rs: 1, tint: 0, color, tintC: color };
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
      const path = chargePath(steps, { tint: GAMES[i].color }); unseen.add(path.group);
      return Object.assign(path, { chain, hops: chain.length, run: -1 });
    });
    this.storm = createStorm(this.art, width, height, [{ ...L.reactor, color: NEON_GLOW }, ...L.games.map((g, i) => ({ ...g, color: GAMES[i].color }))], -centreY);
    this.eggCells = [];
    this.surge = 0; this.surgeT = 2; this.surgeAge = 99; this.pwave = null; this.stormLevel = 1;
    this.empties = L.empties.map(slot => { const o = emptySlot(slot, { shade }); this.art.add(o.root); return { ...o, cell: slot, k: 1, wobble: 0, wobbleT: 0, px: slot.x, py: slot.y }; });
    this.idleT = 0; this.idleNext = 0;
    this.leaks.stop(); this.leakPending = null; this.leakT = LEAK_FIRST;
    this.unrest.clear(); this.tense = null; this.nextLeak = null;
    for (const r of this.ripples) { this.root.remove(r.group); disposeTree(r.group); }
    this.ripples.length = 0;
    this.accentK = 0;
  }


  // Draw (or stop drawing) everything in a game only inside the unfold window.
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

  // Two soft SDK ContactShadow blobs for an escaping toy (leaks.js shade()):
  // one lying on the floor, one standing on the glass (its node turned up a
  // quarter turn). Plain entities under the wall; leaks.js moves them.
  makeShadow() {
    const mk = rot => {
      const o = new Group(); o.rotation.x = rot;
      const e = this.world.createTransformEntity(o, { parent: this.rootEntity });
      e.addComponent(ContactShadow, { size: [.05, .05], opacity: 0, color: [.03, .02, .06, 1], height: 0 });
      return { o, e, fixed: false };
    };
    const F = mk(0), W = mk(Math.PI / 2);
    return {
      floor: F.o, wall: W.o,
      set(which, size, op) {
        const X = which === 'floor' ? F : W;
        X.o.visible = op > .005;
        if (!X.o.visible) return;
        const v = X.e.getVectorView(ContactShadow, 'size'); v[0] = size; v[1] = size;
        X.e.setValue(ContactShadow, 'opacity', op);
        // on the glass: drawn after the glass tint, over the portals
        if (!X.fixed && X.o.children[0]) { X.o.children[0].renderOrder = 8; X.fixed = true; }
      },
      dispose() { F.e.dispose({ disposeResources: false }); W.e.dispose({ disposeResources: false }); },
    };
  }
  // Something hit the glass from inside at (x, y): it rings (two neon
  // ripples), the glass jolts and nearby portals shake.
  thump(x, y, k = 1) {
    this.ripple(x, y, .02, .09 + .08 * k, NEON_GLOW, .5);
    this.ripple(x, y, .01, .05 + .05 * k, 0xffffff, .35);
    this.shakeA = Math.max(this.shakeA, .0022 * k);
    for (const p of this.portals) { const d = Math.hypot(p.cell.x - x, p.cell.y - y); if (d < .35) p.shake = Math.max(p.shake ?? 0, k * (1 - d / .35)); }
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
      // A game can draw its own tool in place of the controllers (Flumpkin's
      // bubble gun): it sets `hidesControllers` and the SDK controller model's
      // meshes are hidden (the model itself stays visible, so tracking still reads).
      if (!source.hand) this.skinController(adapter, !!this.current?.inst?.hidesControllers);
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
        hand: !!source.hand, dir: dir ? { x: dir.x, y: dir.y, z: dir.z } : null,
        // shape (tracked hands only): { curl 0 open..1 fist, palm centre, palm normal }, wall coordinates
        shape: source.hand ? handShape(this.input?.xr?.visualAdapters?.hand?.[side] ?? adapter, this.player.gripSpaces[side], this.inv) : null,
        // buzz(intensity 0..1, ms): a controller rumble (hands have no motor; does nothing then)
        buzz: (k, ms) => { try { source.gamepad?.hapticActuators?.[0]?.pulse?.(k, ms); } catch { /* optional */ } },
        // tool: the tool this hand took from the reactor ('glove'), or null
        // (glove tools go on both hands, so both hands carry it)
        tool: this.worn && !this.worn.off && (this.worn.side === side || isGloveTool(this.worn.kind)) ? this.worn.kind : null });
    }
  }

  // Opening a game: see the top of the file.
  startGame(p) {
    const P = this.paths[p.i], room = !!p.game.room, R = this.reactor;
    this.clearLaunch();
    this.wave = { P, lineT: .13 * P.hops, wrapT: .22, room, front: -1 };
    P.run = -1;
    // The game's code loads now (if reaching for the portal has not already
    // started it); the launch waits for it at the pop. If it cannot load
    // (offline), the wall goes home and the portal can be pressed again.
    p.game.fetch().then(m => { if (!m && this.launch === p && this.phase === 'launch') this.goHome(); });
    this.launch = p; this.phase = 'launch'; this.phaseT = 0; this.popDone = false; this.arrived = 0;
    this.dropToolShow(); this.toolGo = !p.game.tool;
    this.leaks.recall(); this.leakPending = null;
    this.endTension();
    // The world inside pushes out (no cracks since 0.19): a thump, a few
    // shards, and the first few toys already squeeze out.
    this.thump(p.cell.x, p.cell.y, 1.3);
    this.unrest.shatter(p.cell.x, p.cell.y, p.game.color, { n: 8, power: .8, r: p.cell.r * .5 });
    this.burstQ = []; this.burstT = 0; this.burstHeroes = 0;
    this.queueStampede(p, STAMPEDE_PRE, .08, .5);
    R.beat = 0; R.flare = .5;
    // Everything else is pulled into the chosen portal: a little at random,
    // the far ones taking longer.
    this.setPull(p);
    for (const o of this.others) { o.go = .06 + .14 * Math.random(); o.dur = .3 + .28 * o.d / this.dmax; o.u = 0; }
    p.mask.renderOrder = -85; // drawn over the unfold window while it is lifted
    this.lift = liftFrame(p.cell.r); this.lift.group.position.set(p.cell.x, p.cell.y, 0); this.root.add(this.lift.group);
    // A tick and a soft double thump for the press and the heartbeat, a rush
    // as the worlds pull in (each lands with a note, see arrive), a swell as
    // the box comes out, a pop and a chord, then a shimmer as it unfolds.
    sfx.tone({ type: 'triangle', f: 880, d: .05, peak: .06 });
    sfx.tone({ type: 'sine', f: 110, f2: 55, d: .3, peak: .09 }); sfx.tone({ type: 'sine', at: .26, f: 98, f2: 49, d: .25, peak: .05 });
    sfx.noise({ type: 'bandpass', at: .08, f: 2400, f2: 500, a: .2, d: .45, peak: .03, q: 2 });
    sfx.tone({ type: 'sine', at: LIFT_AT, f: 196, f2: 392, a: .3, d: LIFT_T + .05, peak: .05 });
    sfx.noise({ type: 'bandpass', at: LIFT_AT, f: 500, f2: 2600, a: .35, d: LIFT_T, peak: .03, q: 3 });
    sfx.tone({ type: 'sine', at: POP, f: 330, f2: 82, d: .3, peak: .1 });
    [523.25, 659.25, 783.99].forEach((f, k) => sfx.tone({ type: 'triangle', at: POP + k * .05, f, d: .35, peak: .07 }));
    if (!room) sfx.noise({ type: 'highpass', at: POP + .05, f: 3000, f2: 7000, a: .1, d: UNFOLD_T + .2, peak: .018 });
  }
  // A stampede: n toys out of portal p between `from` and `to` s from now,
  // mostly paper planes and the world's own toys, at most two big ones.
  queueStampede(p, n, from, to) {
    const own = p.game.leak ?? ['paper'];
    for (let k = 0; k < n; k++) {
      let kind = Math.random() < .3 ? 'paper' : own[Math.floor(Math.random() * own.length)];
      if (kind === 'plane' || kind === 'hotair') { if (this.burstHeroes >= 2) kind = 'paper'; else this.burstHeroes++; }
      this.burstQ.push({ at: this.burstT + from + (to - from) * Math.pow(k / Math.max(1, n - 1), 1.3) + rand(0, .04), kind, p });
    }
    this.burstQ.sort((a, b) => a.at - b.at);
  }
  // The next leak's portal stops shaking; its cracks heal.
  endTension() {
    if (!this.tense) return;
    const p = this.portals[this.tense.i]; if (p) p.tense = 0;
    this.tense = null;
  }
  // Everything that is pulled into (and later springs back out of) portal p.
  setPull(p) {
    this.others = [...this.portals.filter(q => q !== p), ...this.empties];
    this.dmax = 1e-3;
    for (const o of this.others) { o.d = Math.hypot(o.cell.x - p.cell.x, o.cell.y - p.cell.y); this.dmax = Math.max(this.dmax, o.d); }
  }
  // A world landing in the opened portal: a flash, a spark in its colour and a note.
  arrive(o) {
    const L = this.launch;
    L.glint = Math.min(1.2, L.glint + .35);
    if (!o.game) return;
    this.arrived++;
    this.fx.burst(new Vector3(L.cell.x, L.cell.y, .02), { n: 5, colors: [o.game.color, 0xffffff], tex: 'dot', speed: .12, grav: 0, life: .4, size: .007 });
    sfx.tone({ type: 'triangle', f: PENTA[Math.min(PENTA.length - 1, this.arrived - 1)], d: .1, peak: .022 });
  }
  // Remove the launch's own pieces: the unfold loop and the box edges.
  clearLaunch() {
    this.unfoldFx.hide();
    if (this.lift) { this.root.remove(this.lift.group); disposeTree(this.lift.group); this.lift = null; }
  }
  // The loop and window at k (0 hex .. 1 the wall's border); a: line brightness.
  setUnfold(k, a, win = true) {
    this.unfoldK = k;
    this.unfoldFx.set(k, a, this.launch?.accent ?? NEON_GLOW, win);
  }
  // The launch is over: the game has the wall (or the room).
  toPlaying() {
    if (this.current && !this.current.room) this.clipToWindow(this.current.group, false);
    this.clearLaunch();
    const L = this.launch; L.mask.renderOrder = -100; L.lz = 0; L.rs = 1;
    if (this.wave) this.wave.P.group.visible = false;
    this.phase = 'playing'; this.phaseT = 0; this.ring.ready = false;
  }
  // Back in the hub; the wall's heart beats at once.
  toMenu() {
    this.clearLaunch(); this.dropToolShow(); clearSpills();
    for (const p of this.portals) p.mask.renderOrder = -100;
    if (this.wave) this.wave.P.group.visible = false;
    this.wave = null; this.phase = 'menu'; this.phaseT = 0; this.idleT = 1e3; this.leakT = LEAK_FIRST;
    this.eggs.newVisit(); // a new hub visit rolls its own encounter
    this.glass?.setFade(1);
  }
  // A game gets {PW, PH, group, fx}; a room game (def.room) also gets room:
  // {portal: {x, y, r}, glassZ}: its portal in the game group's coordinates
  // (the glass plane is at z = glassZ; +z is out into the room). A room game
  // is not clipped to the wall, so it can bring things out of its portal.
  createGame(def, width, height) {
    const group = new Group(); this.stage.add(group);
    const fx = createFx(group), c = this.launch?.cell;
    const room = def.room && c ? { portal: { x: c.x, y: c.y, r: c.r }, glassZ: -FACE_Z } : undefined;
    // origin: the portal it opened from, in the group's coordinates (just in
    // front of the glass), for kit.animateSpillIn
    const origin = c ? { x: c.x, y: c.y, z: 0 } : { x: 0, y: 0, z: 0 };
    // head: the SDK's player head (an Object3D); listener(): the SDK's AudioListener on it, or null
    const head = this.player?.head ?? null, listener = () => this.player?.head?.children.find(o => o.type === 'AudioListener') ?? null;
    if (room) room.furniture = () => this.furniture();
    // setPortal(false): the game's portal irises shut while it plays (Flumpkin
    // Catch, Kas 2026-12-08: an open hole looked like the only way home);
    // true opens it again. Leaving the game always reopens it for the collapse.
    this.roomShut = false; if (this.launch) this.launch.roomK = 1;
    if (room) room.setPortal = open => { this.roomShut = !open; };
    // tool: {kind, side} when the player took this game's tool from the reactor
    const tool = this.worn && !this.worn.off ? { kind: this.worn.kind, side: this.worn.side } : undefined;
    // world: the SDK world, for games that make their own ECS entities (Throw!'s physics balls; the game disposes them)
    // space(): where the game may put things (src/wall/play-space.js): 'front' of
    // the wall, or 'around' the player when the wall stands free in the room.
    const space = () => this.playSpace();
    const inst = def.module.create({ PW: width, PH: height, group, fx, room, head, listener, tool, world: this.world, origin, space });
    this.current = { def, group, fx, inst, w: width, h: height, room: !!room };
  }
  // Build the game hidden and start sending it to the GPU (prewarm.js).
  // Some games also put things straight into the room (their own SDK
  // entities, e.g. Slingshot Smash's physics world): those are found by
  // comparing the scene before and after, and are hidden while warming too.
  createHidden(def, width, height) {
    const W = this.world, scene = W.scene, before = new Set();
    scene?.traverse(o => before.add(o));
    this.createGame(def, width, height);
    const group = this.current.group, extras = [];
    scene?.traverse(o => { if (!before.has(o) && o !== group && before.has(o.parent) && !group.getObjectById(o.id)) extras.push(o); });
    const shown = extras.map(o => o.visible);
    group.visible = false; for (const o of extras) o.visible = false;
    this.warm = W.renderer && scene && W.camera ? createPrewarm(W.renderer, scene, W.camera, [group, ...extras], {
      loaded: () => this.current?.inst?.ready !== false, // a game's optional `ready` getter
      spare: () => this.current?.inst?.warmMaterials,    // a game's optional `warmMaterials`
      standIn: m => new Mesh(this.standInBox ??= new BoxGeometry(.01, .01, .01), m), // one tiny box, kept
    }) : { done: true, step: () => true };
    this.warm.game = this.current;
    this.warm.show = () => { group.visible = true; extras.forEach((o, i) => { o.visible = shown[i]; }); };
  }
  // One frame of prewarm; the game is shown once it is warm and show is true.
  // Returns true when warm, false while still warming, undefined with no game.
  warmGame(dt, show) {
    const w = this.warm, cur = this.current;
    if (!cur) return undefined;
    if (!w || w.game !== cur) return true;
    if (!w.done) w.step(dt);
    if (w.done && show && !w.shown) { w.shown = true; w.show(); }
    return w.done;
  }
  // The play space from the SDK's room scan, in the stage's (games') wall
  // coordinates; worked out again at most once a second, since planes arrive
  // a little after the session starts. ?space=around|front forces a mode
  // (emulator checks, Quest tests).
  playSpace() {
    const now = this.time ?? 0, w = this.wallW ?? 1.1, h = this.wallH ?? .66;
    if (this.spaceCache && now - this.spaceT < 1 && this.spaceCache.width === w && this.spaceCache.height === h) return this.spaceCache;
    let force = null;
    try { force = new URLSearchParams(location.search).get('space'); } catch { /* no location in tests */ }
    this.stage.updateWorldMatrix(true, false);
    const toWall = new Matrix4().copy(this.stage.matrixWorld).invert();
    this.spaceCache = playSpace(readPlanes(this.world, toWall), { width: w, height: h, floorY: -(this.centreY ?? 1.4) }, force);
    this.spaceT = now;
    return this.spaceCache;
  }
  // Real furniture from the SDK's scene understanding (Quest's room setup), as
  // world-space boxes {label, min, max}: tables, couches, beds and so on. Empty
  // when the room has no setup, the person said no to spatial data, or the
  // browser has no mesh detection. Room games use it to play on real things.
  furniture() {
    const out = [], sys = this.world.getSystem?.(SceneUnderstandingSystem);
    for (const e of sys?.queries?.meshEntities?.entities ?? []) {
      try {
        if (!e.getValue(XRMesh, 'isBounded3D') || !e.object3D) continue;
        const min = e.getValue(XRMesh, 'min'), max = e.getValue(XRMesh, 'max');
        e.object3D.updateWorldMatrix(true, false);
        const box = new Box3(new Vector3(...min), new Vector3(...max)).applyMatrix4(e.object3D.matrixWorld);
        out.push({ label: e.getValue(XRMesh, 'semanticLabel') || '', min: box.min.toArray(), max: box.max.toArray() });
      } catch { /* a mesh that went away */ }
    }
    return out;
  }
  skinController(adapter, hide) {
    const model = adapter?.visual?.model;
    if (!model || !!model.userData.pwHidden === hide) return;
    model.userData.pwHidden = hide;
    for (const ch of model.children) ch.visible = !hide;
  }
  endGame() {
    if (!this.current) return;
    for (const side of ['left', 'right']) this.skinController(this.input?.xr?.visualAdapters?.controller?.[side], false);
    this.current.inst.dispose?.();
    this.stage.remove(this.current.group); disposeTree(this.current.group);
    this.current = null;
  }
  // Going home: the reverse of the launch (the Vacuum Collapse).
  goHome() {
    const L = this.launch, cur = this.current, room = !!cur?.room;
    this.phase = 'return'; this.phaseT = -COLLAPSE; this.popDone = false; this.outN = 0;
    // The Vacuum Collapse: every piece the game drew is sucked into the
    // portal it came out of (the game no longer runs); a wall game's loop
    // shrinks back into the hex at the same time.
    if (L && cur) {
      clearSpills();
      animateVacuumOut(cur.group.children.slice(), { x: L.cell.x, y: L.cell.y, z: room ? -FACE_Z : 0 });
      if (!room) { this.unfoldFx.begin(L.cell, this.wallW, this.wallH); this.setUnfold(1, 1); }
    }
    if (this.worn) this.worn.off = true; // the glove rolls off
    if (this.wave) this.wave.P.group.visible = false;
    if (L) {
      this.setPull(L);
      for (const o of this.others) { o.back = .85 + .3 * o.d / this.dmax + .05 * Math.random(); o.out = false; }
      L.mask.renderOrder = -85;
      if (this.lift) { this.root.remove(this.lift.group); disposeTree(this.lift.group); this.lift = null; }
    }
    const at = x => Math.max(0, x - FOLDED) + COLLAPSE;
    // a falling suck as it all goes in, then a soft thump as the portal shuts
    sfx.noise({ type: 'bandpass', f: 2600, f2: 220, a: .3, d: COLLAPSE, peak: .06, q: 1.4 });
    sfx.tone({ type: 'sine', f: 520, f2: 90, a: .35, d: COLLAPSE, peak: .05 });
    sfx.tone({ type: 'sine', at: COLLAPSE - .02, f: 150, f2: 55, d: .22, peak: .12 });
    sfx.tone({ type: 'triangle', at: COLLAPSE, f: 783.99, d: .1, peak: .07 });
    sfx.tone({ type: 'sine', at: at(.7), f: 392, f2: 196, d: .45, peak: .05 });
    sfx.tone({ type: 'sine', at: at(1.45), f: 110, f2: 55, d: .3, peak: .08 });
  }

  animate(dt, width, height) {
    const L = this.launch, R = this.reactor, W = this.wave;
    for (const p of this.portals) p.flare = 0;
    R.rise = null;
    if (this.phase === 'launch') this.animateLaunch(this.phaseT, dt, width, height);
    else if (this.phase === 'return') this.animateReturn(this.phaseT, dt);
    else if (this.phase === 'playing') {
      for (const p of [...this.portals, ...this.empties, ...this.conduits]) p.k = 0;
      R.k = 0;
      // A room game keeps its portal open in its game's colour.
      if (W?.room && L) { L.roomK = (L.roomK ?? 1) + ((this.roomShut ? 0 : 1) - (L.roomK ?? 1)) * Math.min(1, dt * 3); L.k = L.roomK; L.zoom = 1; L.tint = 1; L.tintC = L.color; L.lz = 0; L.rs = 1; L.px = L.cell.x; L.py = L.cell.y; }
    } else {
      // The hub: a portal you reach for glows in its colour and its world
      // rises to meet your finger.
      for (const p of [...this.portals, ...this.empties, ...this.conduits]) p.k = 1;
      for (const p of this.portals) {
        p.px = p.cell.x; p.py = p.cell.y; p.lz = 0; p.rs = 1 + .04 * p.hover;
        p.zoom = .22 * p.hover; p.tint = .55 * p.hover; p.tintC = p.color;
      }
      for (const o of this.empties) { o.px = o.cell.x; o.py = o.cell.y; }
      R.k = 1; R.flare = Math.max(0, R.flare - dt * 1.5);
    }
    // The orb stream feeds the core while an item-launch game waits for its tool.
    const feeding = this.phase === 'launch' && L?.game.tool && !this.toolGo && this.phaseT > .25 && this.toolSt?.phase !== 'worn';
    this.orbs.update(dt, !!feeding, L?.cell ?? R.cell, R.cell, L?.accent ?? NEON_GLOW);
    tickSpills(dt);           // pieces spilling out of / sucked into a portal
    this.drawHub(dt);
    this.fx.update(dt);
  }
  animateLaunch(t, dt, width, height) {
    const L = this.launch, R = this.reactor, W = this.wave, P = W.P, cx = L.cell.x, cy = L.cell.y;
    // A game with a tool holds here, box out, until the tool is on a hand.
    const waiting = !this.toolGo && t >= TOOL_AT;
    if (waiting) t = this.phaseT = TOOL_AT;
    // A wall game is built hidden while the box lifts, and the launch holds
    // just before the pop until its shaders and textures are on the GPU
    // (prewarm.js), so showing it never freezes a frame.
    if (!W.room && !this.current && t > LIFT_AT && L.game.module && this.toolGo) this.createHidden(L.game, width, height);
    // (A wall game appears at the pop, a room game as soon as it is warm.)
    if (this.warmGame(dt, W.room || t >= POP - .05) === false && !W.room && t >= POP - .05) t = this.phaseT = POP - .05;
    // 1. The press: the portal dips under the finger, springs back and takes
    // its game's colour; the reactor beats (R.beat) and the energy runs down
    // the conduits to it, in the game's colour.
    W.front = waveFront(P, t, W.lineT, W.wrapT);
    const pk = 1 - smooth((t - POP) / .3);
    P.update(W.front, 'fill', pk, t < W.lineT ? 1 : 0);
    R.k = L.game.tool ? 1 - smooth((t - POP - .05) / .4) : 1 - smooth((t - .35) / .4); // a tool game keeps the core open
    this.conduits.forEach((c, j) => { c.k = P.chain.includes(j) ? pk : 1 - smooth((t - .1) / .3); });
    if (waiting) { this.toolWell(dt); return; }
    // 2. The gather: everything else is pulled across the glass into it.
    for (const o of this.others) {
      const u = clamp01((t - o.go) / o.dur), f = easeInBack(u);
      o.px = o.cell.x + (cx - o.cell.x) * f; o.py = o.cell.y + (cy - o.cell.y) * f;
      o.k = 1 - u * u;
      if (o.game) { o.tintC = L.color; o.tint = .9 * u; o.zoom = 0; o.lz = 0; o.rs = 1; }
      if (u >= 1 && o.u < 1) this.arrive(o);
      o.u = u;
    }
    // 3. The push out: the portal lifts out of the glass as a glowing hex
    // box, its world surging up to the front. Then it pops: a wall game's
    // box sinks as the loop unfolds; a room game's settles back into
    // the glass as the room portal while the glass clears away.
    const up = easeOutBack((t - LIFT_AT) / LIFT_T);
    const lift = t < POP ? (t < LIFT_AT ? 0 : up) : 1 - smooth((t - POP) / (W.room ? .4 : .25));
    L.px = cx; L.py = cy;
    L.lz = LIFT * lift - .012 * Math.exp(-8 * t) * Math.cos(16 * t);
    L.rs = 1 + .04 * L.hover + .12 * lift;
    L.k = W.room ? 1 : 1 - smooth((t - POP - .05) / .3);
    L.tint = Math.max(.55 * L.hover, smooth(t / .25)); L.tintC = L.color;
    L.zoom = .22 + .78 * smooth((t - LIFT_AT) / (LIFT_T + .1));
    L.flare = .6 * bump(t, .05, .15) + 1.2 * bump(t, POP, .2);
    const frameA = smooth((t - LIFT_AT) / .2) * (1 - smooth((t - POP) / (W.room ? .4 : .25)));
    this.lift?.set(Math.max(0, L.lz), L.cell.r * L.rs, L.color, frameA);
    if (!this.popDone && t >= POP) {
      this.popDone = true; L.glint = 1;
      this.fx.burst(new Vector3(cx, cy, LIFT + .01), { n: 26, colors: [L.game.color, 0xffffff, L.game.color], tex: 'dot', speed: .45, grav: .05, life: .8, size: .01 });
      // It breaks out: the cracks flash and heal, a shockwave rings across
      // the glass, and the stampede pours out into the room.
      for (const [r1, life, col] of [[.35, .55, L.game.color], [.6, .75, NEON_GLOW], [.9, .95, 0xffffff]]) this.ripple(cx, cy, L.cell.r, r1 + L.cell.r, col, life);
      this.shakeA = Math.max(this.shakeA, .004);
      this.queueStampede(L, STAMPEDE, 0, .7);
      this.unrest.shatter(cx, cy, L.game.color, { n: 28, power: 1.4, r: L.cell.r * .7 });
      sfx.noise({ type: 'bandpass', f: 300, f2: 2800, a: .05, d: .9, peak: .07, q: .8 });
      sfx.noise({ type: 'highpass', at: .15, f: 2000, f2: 6000, a: .1, d: .6, peak: .03 });
      if (!W.room) { this.unfoldFx.begin(L.cell, width, height); this.setUnfold(0, 1.2); }
    }
    if (W.room) {
      this.glass.setFade(1 - smooth((t - POP) / .6));
      // Its preview toys leave the portal: the game's own creatures take over
      // (Kas saw the preview Flumpkin stay behind in the portal).
      if (!this.current && t > POP + .05 && L.game.module) { this.createHidden(L.game, width, height); if (L.inside) L.inside.visible = false; }
      if (this.current && this.warm?.shown) { this.current.fx.update(dt); this.current.inst.update(dt, this.time, [], []); }
      if (t > POP + .7 && this.current && this.warm?.shown) this.toPlaying();
    } else {
      // 4. The unfold: the game is drawn only inside the growing loop.
      if (!this.current && t > POP - .05 && L.game.module) this.createHidden(L.game, width, height);
      if (this.current && this.warm?.shown) { this.clipToWindow(this.current.group, true); this.current.fx.update(dt); this.current.inst.update(dt, this.time, [], []); }
      // the loop races out to the border (ease-out), brightest as it lands
      const u = clamp01((t - POP) / UNFOLD_T);
      if (this.popDone) this.setUnfold(1 - Math.pow(1 - u, 3), 1.2 + .6 * bump(u, 1, .25));
      if (this.popDone && u >= 1 && t > POP + UNFOLD_T + .05 && this.current && this.warm?.shown) this.toPlaying();
    }
  }
  // The tool well: the chosen game's tool floats up in the reactor's core,
  // rising to meet a hand that comes near. Reach through the glass into the
  // core and it goes on that hand; pull the hand back out and the launch
  // goes on. If nobody reaches in, it floats out to meet you: touch it to
  // put it on. Called every frame while the launch waits (see animateLaunch).
  toolWell(dt) {
    const L = this.launch, R = this.reactor, P = this.wave.P;
    let S = this.toolSt;
    if (!S) {
      const m = toolModel(L.game.tool, L.game.color);
      stencil(m.group, REACTOR_REF); m.group.scale.setScalar(.001); R.screen.add(m.group);
      // The toy is ~17 cm tall; on a small wall it shrinks to fit the core.
      S = this.toolSt = { phase: 'show', t: 0, T: 0, m, near: 0, beat: 0, pos: new Vector3(), fit: Math.min(1.15, Math.max(.9, R.cell.r / .12)) };
      [0, 2, 4, 7].forEach((i, k) => sfx.tone({ type: 'sine', f: PENTA[i], at: k * .08, d: .3, peak: .04 }));
    }
    S.t += dt; S.T += dt;
    // The chosen world feeds the core: pulses in its colour run down the
    // conduits from the portal to the reactor, and the core beckons.
    P.update(P.length * (1 - (S.T * .8) % 1), 'pulse', 1, 0);
    const beat = Math.floor(S.T / 1.6);
    R.flare = .25 + .5 * bump(S.T % 1.6, .08, .14);
    if (beat !== S.beat) { S.beat = beat; if (beat % 2 === 0 && S.phase !== 'worn') sfx.tone({ type: 'sine', f: PENTA[4], d: .25, peak: .02 }); }
    if (S.phase === 'show') {
      const near = this.touches.some(q => q.d < .2 && Math.hypot(q.x - R.cell.x, q.y - R.cell.y) < R.cell.r * 1.3) ? 1 : 0;
      S.near += (near - S.near) * Math.min(1, dt * 5);
      S.m.group.scale.setScalar(Math.max(.001, easeOutBack(S.t / .6) * (1 + .1 * S.near) * S.fit));
      S.m.group.position.set(0, .006 * Math.sin(S.T * 2.2), R.depth * .32 * S.near);
      S.m.toy.rotation.set(0, Math.sin(S.T * .9) * .7, Math.sin(S.T * 1.3) * .08); S.m.tick(S.T);
      // In: a fingertip (or a controller) through the glass inside the core.
      const inside = q => Math.hypot(q.x - R.cell.x, q.y - R.cell.y) < R.cell.r * .85;
      const tip = this.touches.find(q => inside(q) && q.d < -FACE_Z - .015) ?? this.hands.find(h => inside(h) && h.z < -FACE_Z - .015);
      if (tip) this.equip(tip.id, new Vector3(tip.x, tip.y, 0));
      else if (S.T > TOOL_WAIT) this.toolOut();
    } else if (S.phase === 'out') {
      // Floating out to meet you; touch it to put it on.
      const k = smooth(S.t / 1.1);
      S.pos.lerpVectors(S.from, S.to, k); S.pos.y += .012 * Math.sin(S.T * 2.2) * k;
      S.m.group.position.copy(S.pos); S.m.group.scale.setScalar(1.1);
      S.m.toy.rotation.set(0, Math.sin(S.T * .9) * .7, 0); S.m.group.quaternion.identity(); S.m.tick(S.T);
      const hit = this.touches.find(q => Math.hypot(q.x - S.pos.x, q.y - S.pos.y, q.d + FACE_Z - S.pos.z) < .09)
        ?? this.hands.find(h => Math.hypot(h.x - S.pos.x, h.y - S.pos.y, h.z + FACE_Z - S.pos.z) < .11);
      if (hit && S.t > .4) this.equip(hit.id, S.pos.clone());
      else if (S.T > TOOL_GIVE) this.equip(this.hands[0]?.id ?? null, S.pos.clone());
    } else if (S.phase === 'worn') {
      // Wait for the gloved hand to come back out of the glass.
      const tip = this.touches.find(q => q.id === this.worn?.side);
      if (S.t > .5 && (!tip || tip.d > -FACE_Z + .01 || S.t > 4)) { this.toolGo = true; this.dropToolShow(); }
    }
  }
  // The tool goes onto the hand on `side` (null: no hand tracked; the game
  // starts without it). at: where it happened, wall coordinates.
  equip(side, at) {
    const S = this.toolSt, L = this.launch;
    const src = side ? this.input?.xr?.getPrimaryInputSource?.(side) : null;
    const model = src?.hand ? this.input?.xr?.visualAdapters?.hand?.[side]?.visual?.model : null;
    if (this.worn) this.dropGloves();
    const kind = L.game.tool, glove = isGloveTool(kind);
    this.worn = side ? { kind, side, color: L.game.color, glove: model && glove ? wearGlove(model, L.game.color, { paw: kind === 'paw' }) : null, glove2: null, k: 0, k2: 0, off: false } : null;
    if (S?.m) { S.m.group.parent?.remove(S.m.group); disposeTree(S.m.group); S.m = null; }
    this.fx.burst(at.setZ(Math.max(at.z, .01)), { n: 22, colors: [L.game.color, 0xffffff], tex: 'dot', speed: .3, grav: .02, life: .7, size: .009 });
    sfx.noise({ type: 'highpass', f: 2000, f2: 8000, a: .05, d: .5, peak: .04 });
    [2, 4, 7].forEach((i, k) => sfx.tone({ type: 'triangle', f: PENTA[i], at: .05 + k * .06, d: .3, peak: .06 }));
    this.hands.find(h => h.id === side)?.buzz?.(.6, 60);
    if (S) { S.phase = 'worn'; S.t = 0; }
  }
  // The tool floats out of the core, through the glass, to just in front of you.
  toolOut() {
    const S = this.toolSt, g = S.m.group, e = this.eye, R = this.reactor;
    S.from = this.root.worldToLocal(g.getWorldPosition(new Vector3()));
    g.parent.remove(g); this.root.add(g);
    g.traverse(o => { for (const m of [].concat(o.material || [])) m.stencilWrite = false; });
    S.to = new Vector3(e.x * .7 + R.cell.x * .3, e.y - .14, Math.max(.25, e.z - .4));
    S.phase = 'out'; S.t = 0;
    sfx.noise({ type: 'bandpass', f: 500, f2: 2200, a: .2, d: .6, peak: .03, q: 2 });
  }
  dropToolShow() {
    const S = this.toolSt;
    if (S?.m) { S.m.group.parent?.remove(S.m.group); disposeTree(S.m.group); }
    this.toolSt = null;
  }
  // The glove rolls on (fingertips first) and, when the game ends, off.
  updateWorn(dt) {
    const W = this.worn;
    if (!W) return;
    W.k = W.off ? Math.max(0, W.k - dt / .5) : Math.min(1, W.k + dt / .6);
    W.glove?.set(W.k); W.glove?.update(dt);
    // Glove tools go on BOTH hands: the other hand's glove rolls on as soon
    // as that hand is tracked (a moment after the first).
    if (isGloveTool(W.kind) && !W.off) {
      const other = W.side === 'left' ? 'right' : 'left';
      if (!W.glove) W.glove = this.gloveFor(W.side, W);
      if (!W.glove2) W.glove2 = this.gloveFor(other, W);
    }
    if (W.glove2) {
      W.k2 = W.off ? Math.max(0, W.k2 - dt / .5) : Math.min(1, W.k2 + dt / .6);
      W.glove2.set(W.k2); W.glove2.update(dt);
    }
    if (W.off && W.k <= 0 && W.k2 <= 0) { this.dropGloves(); this.worn = null; }
  }
  gloveFor(side, W) {
    const src = this.input?.xr?.getPrimaryInputSource?.(side);
    const model = src?.hand ? this.input?.xr?.visualAdapters?.hand?.[side]?.visual?.model : null;
    return model ? wearGlove(model, W.color, { paw: W.kind === 'paw' }) : null;
  }
  dropGloves() {
    const W = this.worn;
    if (!W) return;
    W.glove?.remove(); W.glove2?.remove(); W.glove = W.glove2 = null;
  }
  animateReturn(t, dt) {
    const L = this.launch, R = this.reactor, room = !!this.wave?.room;
    if (!L) { this.toMenu(); return; }
    const cx = L.cell.x, cy = L.cell.y;
    // 1. The collapse (t < 0): the pieces fly in (kit tickSpills), the loop
    // shrinks from the border back to the hex, faster and faster.
    if (t < 0) {
      const u = clamp01((t + COLLAPSE) / COLLAPSE);
      if (this.current) { if (!this.current.room) this.clipToWindow(this.current.group, true); this.current.fx.update(dt); }
      if (!room) this.setUnfold(1 - u * u * (3 - 2 * u), 1 + .5 * u);
      else this.glass.setFade(0);
      L.px = cx; L.py = cy; L.k = room ? 1 : 0; L.lz = 0; L.rs = 1; L.tint = 1; L.tintC = L.color; L.zoom = 1;
      L.flare = .8 * u * u;
      return;
    }
    if (!this.popDone) {
      // It shuts: the game is gone, the portal flashes and rings.
      this.popDone = true; this.endGame(); clearSpills(); this.unfoldFx.hide();
      if (L.inside) L.inside.visible = true;
      this.phaseT = t = FOLDED;
      this.fx.burst(new Vector3(cx, cy, .04), { n: 14, colors: [L.game.color, 0xffffff], tex: 'dot', speed: .22, grav: .03, life: .55, size: .008 });
      this.thump(cx, cy, 1); this.jelly = .6; this.jellyT = 0;
      for (const [r1, life, col] of [[.2, .45, 0xffffff], [.45, .6, L.accent]]) this.ripple(cx, cy, L.cell.r, r1 + L.cell.r, col, life);
    }
    // 2. The portal is back in the glass; its colour fades back to neon.
    L.px = cx; L.py = cy; L.k = 1; L.lz = 0; L.rs = 1;
    L.zoom = 1 - smooth((t - .7) / .45);
    L.tint = 1 - smooth((t - 1.2) / .5); L.tintC = L.color;
    L.flare = .8 * bump(t, FOLDED, .2);
    if (room) this.glass.setFade(smooth((t - FOLDED) / .6));
    // 3. The other worlds spring back out to their places.
    let end = 1.5;
    for (const o of this.others) {
      const v = clamp01((t - o.back) / .5), f = v <= 0 ? 0 : easeOutBack(v);
      o.px = cx + (o.cell.x - cx) * f; o.py = cy + (o.cell.y - cy) * f;
      o.k = Math.max(0, f);
      if (o.game) { o.tintC = L.color; o.tint = .9 * (1 - v); o.zoom = 0; o.lz = 0; o.rs = 1; }
      if (v > 0 && !o.out) { o.out = true; if (o.game) sfx.tone({ type: 'triangle', f: PENTA[Math.max(0, PENTA.length - 1 - this.outN++)], d: .08, peak: .018 }); }
      end = Math.max(end, o.back + .55);
    }
    // 4. The reactor comes back; the heart beats as the hub opens.
    R.k = smooth((t - .85) / .4);
    if (t > end) this.toMenu();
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
    const keep = 1 / (1 + Math.min(3, m) / LEAN_KEEP);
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
    if (!shown) { for (const p of this.portals) p.volume.visible = false; this.storm?.silence(); return; }
    this.glass.update(dt, T);
    // A thump jolts everything behind and on the glass a few millimetres
    // (the wall's own outline never moves).
    this.shakeA = Math.max(0, this.shakeA - dt * .012);
    const sa = this.shakeA;
    this.art.position.set(sa * (Math.random() * 2 - 1), sa * (Math.random() * 2 - 1), -sa * Math.random());
    // jelly: after the portal shuts on the way home the glass wobbles and settles
    this.jelly = Math.max(0, (this.jelly ?? 0) - dt * 1.3); this.jellyT = (this.jellyT ?? 0) + dt;
    const jw = .018 * this.jelly * this.jelly * Math.sin(this.jellyT * 22);
    this.art.scale.set(1 + jw, 1 - jw, 1);
    // The contained storm: always straining, surging every few seconds (a
    // creak, a pressure wave across the glass, everything flares), quiet
    // while a game has the wall.
    const menu = this.phase === 'menu';
    this.stormLevel += ((menu ? 1 : 0) - this.stormLevel) * Math.min(1, dt * (menu ? 1.5 : 4));
    if (menu) {
      this.surgeT -= dt;
      if (this.surgeT <= 0) {
        this.surgeT = rand(...SURGE_GAP); this.surgeAge = 0;
        const cells = [R.cell, ...this.portals.map(p => p.cell)], c = cells[Math.floor(Math.random() * cells.length)];
        this.pwave = { x: c.x, y: c.y, t: 0, k: 1 };
        this.shakeA = Math.max(this.shakeA, .0012);
        sfx.noise({ type: 'bandpass', f: 170, f2: 110, a: .25, d: .7, peak: .035, q: 6 });
        sfx.noise({ type: 'highpass', at: .35, f: 5200, d: .04, peak: .012 });
      }
    }
    this.surgeAge += dt;
    this.surge = this.surgeAge < SURGE_UP ? smooth(this.surgeAge / SURGE_UP) : Math.max(0, 1 - (this.surgeAge - SURGE_UP) / SURGE_DOWN);
    if (this.pwave) this.pwave.t += dt;
    this.storm?.update(dt, T, { surge: this.surge, tense: [this.surge * .3, ...this.portals.map(p => p.tense ?? 0)], wave: this.pwave, level: this.stormLevel });
    this.glass.setSurge(this.surge);
    this.rootInv.copy(this.root.matrixWorld).invert();
    if (this.player?.head) this.player.head.getWorldPosition(this.eye).applyMatrix4(this.rootInv);
    // Reactor: its opening closes like an iris; it glows brighter when a hand
    // is near; its tunnel leans towards your eyes.
    const rk = Math.max(0, R.k);
    R.mask.scale.setScalar(Math.max(.001, Math.min(1.08, rk)));
    R.inner.visible = R.rim.group.visible = rk > .01;
    R.rim.group.scale.setScalar(.9 + .1 * Math.min(1, rk));
    if (R.inner.visible) { this.lean(R.cell.x, R.cell.y, R); this.shearMatrix(R.inner, R); }
    const heart = R.beat !== undefined ? .45 * bump(R.beat, .06, .12) + .3 * bump(R.beat, .32, .12) : 0;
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
      if (this.idleT > (this.tense ? BEAT_TENSE : R.near > .5 ? BEAT_NEAR : this.beatGap)) { this.idleT = 0; R.beat = 0; this.beatGap = rand(...BEAT_GAP); for (const P of this.paths) if (P.run < 0) { P.run = 0; P.pk = .75; P.fast = false; } }
    }
    if (R.beat !== undefined) R.beat += dt;
    this.paths.forEach((P, i) => {
      if (this.wave?.P === P && this.phase !== 'menu') return; // the launch wave, posed in animate
      if (P.run < 0 || this.phase !== 'menu') { P.group.visible = false; P.run = -1; return; }
      const lineT = (P.fast ? .3 : .6) * P.hops, wrapT = P.fast ? .35 : .55, before = P.run; // fast: a leak's pulse
      P.run += dt;
      if (before < lineT && P.run >= lineT && this.portals[i]) this.portals[i].glint = .6;
      if (P.run > lineT + wrapT + .3) { P.group.visible = false; P.run = -1; return; }
      P.update(waveFront(P, P.run, lineT, wrapT), 'pulse', P.pk ?? .9, .7);
    });
    // Portals: open/close like an iris; the neon breathes, brightens and
    // takes its game's colour when a hand comes near, glints when a pulse
    // arrives and flares when opened. The world inside leans towards your
    // eyes. During a launch they move (px, py), and the opened one lifts out
    // of the glass (lz) and grows (rs).
    for (const p of this.portals) {
      const k = Math.max(0, p.k);
      p.volume.visible = k > .002;
      // About to break out (tense) or knocked (shake): it trembles and its neon flickers.
      p.shake = Math.max(0, (p.shake ?? 0) - dt * 2.5);
      const tr = .0012 * (p.tense ?? 0) + .003 * p.shake, flick = 1 - (tr > 0 ? Math.random() * Math.min(.6, tr * 260) : 0);
      p.volume.position.set(p.px + tr * (Math.random() * 2 - 1), p.py + tr * (Math.random() * 2 - 1), .008);
      p.root.position.z = -.008 + p.lz; p.root.scale.setScalar(p.rs);
      p.mask.scale.setScalar(Math.max(.001, Math.min(1.1, k)));
      p.world.visible = k > .002;
      if (p.world.visible) { this.lean(p.px, p.py, p); this.shearMatrix(p.world, p, -p.depth * (1 - .85 * p.zoom), 1 + .9 * p.zoom); }
      const tint = clamp01(Math.max(p.tint, BASE_TINT));
      p.neon.glow.material.color.copy(GLOW_C).lerp(p.tintC, tint);
      p.neon.core.material.color.copy(NEON_C).lerp(p.tintC, .35 * tint);
      p.glint = Math.max(0, p.glint - dt * 1.8);
      const breathe = .5 + .5 * Math.sin(T * 1.8 + p.i * 1.3);
      const lit = (Math.min(1, k) * (.75 + .1 * breathe + .25 * p.hover + .25 * p.glint + .4 * (p.tense ?? 0)) + p.flare) * flick;
      p.neon.group.visible = k > .01;
      p.neon.group.scale.setScalar(Math.max(.001, .8 + .2 * Math.min(1.05, k)));
      p.neon.core.material.opacity = Math.min(1, lit);
      p.neon.glow.material.opacity = Math.min(1.5, .32 * lit + .3 * p.hover + .5 * p.flare + .25 * p.glint + .3 * tint);
      p.neon.cut.material.opacity = .25 * Math.min(1, k);
      if (p.neon.shade) p.neon.shade.material.opacity = Math.min(1, k);
      // the stepped rings going back into it, fainter with depth
      p.steps.visible = p.world.visible;
      if (p.steps.visible) for (const g of p.rings) {
        g.core.material.opacity = Math.min(1, g.a * (.8 * lit + .15));
        g.glow.material.opacity = Math.min(1, g.a * (.35 * lit + .4 * p.hover + .3 * p.glint));
      }
      if (p.world.visible) p.live?.update(dt, T);
    }
    // Empty slots: faint glass wire; a touch makes it wobble and light up.
    for (const o of this.empties) {
      if (o.wobble > 0) { o.wobbleT += dt; o.wobble = Math.max(0, o.wobble - dt * 1.5); }
      const w = o.wobble * Math.sin(o.wobbleT * 20), k = Math.max(0, o.k);
      o.root.visible = k > .002;
      o.root.position.set(o.px, o.py, .001);
      o.root.scale.setScalar(Math.max(.001, (.5 + .5 * Math.min(1.1, k)) * (1 + w * .06))); o.root.rotation.z = w * .1;
      o.ring.material.opacity = (.3 + .6 * o.wobble) * Math.min(1, k);
      o.halo.material.opacity = (.12 + .05 * Math.sin(T * 1.7 + o.cell.x * 5) + o.wobble * .5) * Math.min(1, k);
    }
    // The frame and the core take the chosen game's colour while it opens
    // and plays (0.19), and go back to their own light in the hub.
    const L = this.launch, on = L && (this.phase === 'launch' || this.phase === 'playing' || (this.phase === 'return' && this.phaseT < .9));
    this.accentK += ((on ? 1 : 0) - this.accentK) * Math.min(1, dt / ACCENT_T * 2.2);
    if (L) this.accentC.copy(L.accent);
    if (this.frame) {
      const a = this.accentK;
      this.frame.line.material.color.copy(FRAME_C).lerp(this.accentC, a);
      this.frame.halo.material.color.copy(FRAME_GLOW_C).lerp(this.accentC, a);
      this.frame.line.material.opacity = .55 + .35 * a;
      this.frame.halo.material.opacity = .12 + .2 * a;
    }
    R.setTint(this.accentC, this.accentK);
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

  // Leaks: in the hub, every LEAK_GAP seconds a quick bright pulse runs to
  // one portal and, as it arrives, something slips out through the glass
  // into the room (paper planes sometimes in a little flock of two or
  // three). When a game starts they hurry home or fade away.
  updateLeaks(dt, width, height, centreY) {
    const menu = this.phase === 'menu';
    if (menu && !this.leakPending && this.portals.length && this.leaks.count < LEAK_MAX && (!this.eggs.out || this.forceLeak != null)) {
      this.leakT -= dt;
      // The next one is chosen early, so its portal can strain and crack first.
      if (!this.nextLeak) {
        let i = Math.floor(Math.random() * this.portals.length);
        if (i === this.lastLeak) i = (i + 1) % this.portals.length;
        this.nextLeak = { i };
      }
      if (this.leakT <= TENSE && !this.tense && this.forceLeak == null) {
        const i = this.nextLeak.i, p = this.portals[i];
        // (the storm shows the strain: its beam swells, embers pour from its seams, the glass round it glows)
        this.tense = { i, t: 0 };
        sfx.noise({ type: 'bandpass', f: 140, f2: 260, a: .4, d: TENSE, peak: .03, q: 4 });
      }
      if (this.leakT <= 0) {
        const i = this.forceLeak ?? this.nextLeak.i;
        this.nextLeak = null;
        let kind = this.forceKind ?? leakFor(this.portals[i].game);
        if (!WHIZ.has(kind) && this.leaks.floaters > 0 && !this.forceKind) kind = 'paper'; // one floater at a time
        this.forceLeak = null; this.forceKind = null; this.lastLeak = i;
        const n = 1;
        const P = this.paths[i]; P.run = 0; P.pk = 1.2; P.fast = true;
        this.leakPending = { i, kind, n, wait: .3 * P.hops, rippled: false };
      }
    }
    if (this.leakPending) {
      const lp = this.leakPending; lp.wait -= dt;
      if (!menu) this.leakPending = null;
      else if (lp.wait <= 0) {
        const p = this.portals[lp.i];
        if (!lp.rippled) {
          lp.rippled = true; p.glint = 1; this.ripple(p.cell.x, p.cell.y, p.cell.r, p.cell.r * 1.7, p.game.color, .7);
          this.endTension(); this.thump(p.cell.x, p.cell.y, .5);
          // Where it gets out (0.18: from everywhere): mostly through its
          // portal (a star crack, glass shards), sometimes through a rift
          // that tears open beside or behind you (it sweeps past you and
          // dives home into the wall), sometimes just off the wall's edge.
          const r = Math.random(), e = this.eye, side = Math.random() < .5 ? -1 : 1;
          if (r < .25) { lp.from = { x: e.x + side * rand(.6, 1), y: e.y + rand(-.25, .3), z: Math.max(.3, e.z + rand(-.3, .3)) }; lp.toWall = WHIZ.has(lp.kind); }
          else if (r < .45) lp.from = { x: side * (width / 2 + .07), y: rand(-height / 2 + .05, height / 2 - .05), z: .06 };
          else {
            this.unrest.shatter(p.cell.x, p.cell.y, p.game.color, { n: 8, power: .8 });
          }
        }
        this.leaks.spawn(lp.kind, { x: p.cell.x, y: p.cell.y, r: p.cell.r, i: lp.i }, p.game.color, { from: lp.from ?? null, toWall: !!lp.toWall });
        if (--lp.n > 0) lp.wait = .3;
        else { this.leakPending = null; this.leakT = LEAK_GAP[0] + Math.random() * (LEAK_GAP[1] - LEAK_GAP[0]); }
      }
    }
    if (this.tense) {
      if (!menu) this.endTension();
      else { this.tense.t += dt; const p = this.portals[this.tense.i]; if (p) p.tense = Math.min(1, this.tense.t / TENSE); }
    }
    // The stampede of an opening game.
    this.burstT += dt;
    while (this.burstQ.length && this.burstQ[0].at <= this.burstT) {
      const b = this.burstQ.shift(), p = b.p;
      this.leaks.spawn(b.kind, { x: p.cell.x, y: p.cell.y, r: p.cell.r, i: p.i }, p.game.color, { burst: true });
    }
    // The room the leak may fly in, in wall coordinates (the wall is upright,
    // so the floor is straight down at -centreY).
    const floorY = -centreY, eye = this.eye;
    // A free-standing wall ('around', play-space.js): toys may also loop
    // round the back of it and out to the sides of the room.
    const around = this.playSpace().mode === 'around', sp = this.spaceCache;
    const box = {
      x0: around ? Math.max(sp.x0, -(width / 2 + 1.6)) : -(width / 2 + .7), x1: around ? Math.min(sp.x1, width / 2 + 1.6) : width / 2 + .7,
      y0: Math.max(floorY + .4, -height / 2 - .3), y1: Math.min(floorY + 2.2, height / 2 + .45),
      z0: around ? Math.max(sp.z0, -1.2) : .15, z1: Math.min(1.4, Math.max(.35, eye.z - .45)),
    };
    const touches = this.touches.map(t => ({ id: t.id, x: t.x, y: t.y, z: t.d + FACE_Z }));
    for (const e of this.leaks.update(dt, this.time, { eye, touches, box, floorY, w: width, h: height })) {
      const p = this.portals[e.i], color = p?.game.color ?? NEON_GLOW;
      // A floater back home: its portal glints and ripples.
      if (e.type === 'home' && p) { p.glint = 1; this.ripple(p.cell.x, p.cell.y, p.cell.r, p.cell.r * 1.5, color, .5); }
      // A touched comet pops; a whizzer fading away behind you leaves a few sparks.
      if (e.type === 'burst') this.fx.burst(new Vector3(...e.position), { n: 14, colors: [color, 0xffffff], tex: 'dot', speed: .25, grav: .1, life: .6, size: .008 });
      if (e.type === 'vanish' && menu) this.fx.burst(new Vector3(...e.position), { n: 12, colors: [color, 0xffffff], tex: 'star', speed: .12, grav: -.02, drag: 1.5, life: .8, size: .007, spin: 3 });
      // A floater dissolving into thin air: glitter drifting up, a soft shimmer.
      if (e.type === 'dissolve') {
        this.fx.burst(new Vector3(...e.position), { n: 26, colors: [color, 0xffffff, color], tex: 'star', speed: .14, grav: -.04, drag: 1.4, life: 1.2, size: .006, spin: 4 });
        [0, 2, 4].forEach((k, j) => sfx.tone({ type: 'sine', at: j * .05, f: PENTA[5 + k % 5], d: .25, peak: .012 }));
      }
    }
    // Anything still out when a game has the wall just stops.
    // (the stampede of the game just opened flies on and away)
    if (this.phase === 'playing' && this.leaks.count) this.leaks.stop(L => L.burst);
    // this visit's Easter Egg encounter (it fades away when a game starts)
    if (this.eggCells.length !== this.portals.length) this.eggCells = this.portals.map(p => p.cell);
    this.eggs.update(dt, this.time, { box, eye, floorY, w: width, h: height, portals: this.eggCells }, menu);
    this.unrest.update(dt);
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
    // Pulling the cord: the wall game's border loop lights up and draws in
    // a little, as if the portal were already pulling the game back.
    const L = this.launch;
    if (playing && L && !this.current?.room) this.setUnfold(1 - .035 * stretch, 1.4 * stretch, false);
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
        this.endGame(); this.toMenu();
        if (this.worn) { this.dropGloves(); this.worn = null; }
        for (const p of this.portals) if (p.inside) p.inside.visible = true;
        this.leaks.stop(); this.leakPending = null;
        this.unrest.clear(); this.tense = null; this.nextLeak = null; this.burstQ = [];
      }
      for (const p of this.portals) p.volume.visible = false;
      this.storm?.silence();
      if (this.frame) this.frame.group.visible = false;
      this.ring.parts.group.visible = false; this.ring.proxy.position.set(0, -100, 0);
      return;
    }
    this.buildHub(width, height, panel.position.y);
    this.centreY = panel.position.y;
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
    this.updateWorn(dt);
    this.phaseT += dt;
    this.animate(dt, width, height);
    this.boop();
    this.updateLeaks(dt, width, height, panel.position.y);

    // Portals: touch to play. They brighten when a fingertip is on them.
    const R = this.reactor;
    const nearR = this.touches.some(t => t.d < .25 && Math.hypot(t.x - R.cell.x, t.y - R.cell.y) < R.cell.r * 1.5);
    R.near += ((nearR ? 1 : 0) - R.near) * Math.min(1, dt * 4);
    for (const p of this.portals) {
      const down = p.entity.hasComponent(Pressed);
      if (this.phase === 'menu' && down && !p.wasPressed) this.startGame(p);
      p.wasPressed = down;
      const near = p.entity.hasComponent(Hovered) || this.touches.some(t => t.d < .1 && t.d > -.05 && Math.hypot(t.x - p.cell.x, t.y - p.cell.y) < p.cell.r * 1.05);
      if (near) p.game.fetch(); // start loading the game as a hand reaches for it
      p.hover += ((near ? 1 : 0) - p.hover) * Math.min(1, dt * 10);
    }

    this.updateRing(dt, width, height, panel.position.y);
    if (this.phase === 'playing' && this.current) {
      // Hands at the ring belong to the ring, never to the game.
      const s = this.ring.parts.group.position, away = (x, y) => Math.hypot(x - s.x, y - s.y) > RING_KEEP;
      // A game that throws goes home instead of stopping the wall.
      try {
        this.current.inst.update(dt, this.time, this.touches.filter(t => away(t.x, t.y)), this.hands.filter(h => away(h.x, h.y)));
        this.current.fx.update(dt);
      } catch (error) {
        console.error('[PlayWall] game error in', this.current.def?.id, error);
        (window.__frameErrors ??= []).push(`${this.current.def?.id}: ${error?.message}`);
        this.goHome();
      }
    }
  }
}

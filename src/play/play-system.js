// What the locked wall does: the glass wall (Kas, 2026-12-04). The wall the
// adult set is a pane of clear glass with little worlds behind it
// (glass-wall.js). A large hex reactor sits in the middle; each
// game is a neon hex portal in the glass, stepping back in rings of its
// accent colour, that looks into that game's little world behind the glass.
// Visuals: glass-wall.js.
// Choosing: a portal you reach for glows in its game's colour. The wall
// itself never moves or wobbles (2026-12-10, Kas: the wall stays static).
// Opening a game (Kas, 2026-12-15: one clean motion, see animateLaunch): the
// portal glows in its game's colour, the others and the reactor iris shut,
// the wall folds into one crisp neon hex (blink.js, loading-hex.js) while the
// game is built and warmed out of sight, then the hex opens and the game
// unfolds across the wall from it (Portal Unfold: a neon loop morphs from the
// hex out to the wall's border). Going home (Vacuum Collapse) sucks every
// piece back into the portal as the loop shrinks back into the hex; the other
// portals open again and the reactor beats again. Tool games (an item-launch)
// first wait for the tool, with a stream of orbs feeding the core
// (orb-stream.js).
// Room games (a game with room: true) do not use the wall window: the glass
// fades away, only their portal stays open, and the game builds whatever it
// needs in the room (creatures coming out of the portal, a jar). See
// createGame for what such a game is given.
// Boards (Kas, 2026-12-23, for Carnival Games): a game with kind: 'board' is a
// second selection wall. It opens from its portal like any room game and gets
// `rides` (the games whose index.js says board: '<its id>') and open(id, cell).
// Opening a ride parks the board (this.parked): it is hidden and gets no
// updates, but stays built. The ride opens and closes through the same launch
// as every other game, and one pull on the ring brings the board back; the
// next pull goes to the hub. Only one ride ever exists at a time.
// What is behind the glass stays put in the room, with true parallax
// (2026-12-10: the old eye-level lean, which tilted it towards your eyes,
// made it swim with your head; Kas saw the wall "come forward with you").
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
  SceneUnderstandingSystem, XRMesh, Box3,
} from '@iwsdk/core';
import { glassPane, reactor, portal, emptySlot, neonHex, wallOutline, pullRing, stencil, NEON, NEON_GLOW, PORTAL_REF, REACTOR_REF, WINDOW_REF } from './glass-wall.js';
import { toolModel, wearGlove, isGloveTool } from './tools.js';
import { createUnfold } from './portal-unfold.js';
import { createOrbStream } from './orb-stream.js';
import { createPrewarm } from './prewarm.js';
import { createBlink, calmCounter, BLINK_SHUT, BLINK_OPEN, BLINK_MAX, CALM_FRAMES } from './blink.js';
import { createLoadingHex, wallPose } from './loading-hex.js';
import { reportWanted, createLoadReport, createReportPanel } from './load-report.js';
import { handShape } from './hand-shape.js';
import { Wall } from '../wall/wall-state.js';
import { playSpace, readPlanes } from '../wall/play-space.js';
import { glassLayout, ringSocket } from '../wall/hex-layout.js';
import { createFx, disposeTree, disposeGame, gameSound, sfx, clamp01, easeOutBack, PENTA, rand, animateVacuumOut, tickSpills, clearSpills } from '../games/kit.js';
import { GAMES, ridesOf } from '../games/index.js';

const FACE_Z = .018;          // where games are drawn, just in front of the glass
const RING_REST = .055;       // ring sits this far in front of its socket
const PULL_GO = .24;          // pull this far (m) to go home (doubled after the Quest test)
const PULL_MAX = .30;         // the cord stretches no further
const PULL_TICK = .04;        // a click and a buzz every 4 cm of pull
const GRAB_R = .15;           // invisible grab sphere around the ring: the SDK's grab
                              // sphere (7 cm round the hand) only has to touch it
const RING_KEEP = .22;        // hands this close to the ring belong to it, not the game
const RING_KEEP_BOARD = .08;  // on a board only right at the ring, so the stalls beside it can be touched
const SHADE = .55; // dark band under the tubes on the smoked glass
// Launch timing (s), see the top of the file.
const POP = .55;                  // earliest the hex opens and the game starts to unfold (s after the press)
const HEX_FILL = .25, HEX_BURST = .45; // the loading hex: its rim fills, then it bursts (s)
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
// The living wall: the reactor beats and the portals glint, near ones first,
// faster when a hand is near it. (2026-12-10, Kas: back to basics. The
// escaping toys, Easter Egg visitors, glass shards and the storm are gone;
// they are in Git history before this change if they are wanted again.)
const BEAT = 4.5, BEAT_NEAR = 1.6, BEAT_GAP = [2.2, 3.8];
// The tool well (Kas, 2026-12-04): a game with `tool` waits after its box
// has lifted (TOOL_AT) until the tool is on a hand. If nobody reaches into
// the core for TOOL_WAIT s the tool floats out to meet you; after TOOL_GIVE
// s it goes onto a hand by itself, so the game always starts.
const TOOL_AT = .3, TOOL_WAIT = 7, TOOL_GIVE = 16;
const smooth = x => { x = clamp01(x); return x * x * x * (x * (x * 6 - 15) + 10); };
const bump = (t, at, w) => Math.max(0, 1 - Math.abs(t - at) / w);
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
    this.wave = null;         // the launch under way {room}
    this.unfoldFx = createUnfold(this.root); // the neon loop and window a wall game unfolds through
    this.blinkSt = null;      // a game opening with the wall's eye shut (blink.js)
    this.blinker = null;      // made once the SDK scene is there
    this.hex = createLoadingHex(world); // the loading hex, an SDK quad layer (loading-hex.js)
    this.usualGap = 0;        // ms between frames on the hub, to tell a calm frame
    // ?perf=1: the loading report (load-report.js), longest frames of each launch
    this.report = reportWanted() ? createLoadReport(world.renderer) : null;
    this.reportPanel = this.report ? createReportPanel(this.root) : null;
    this.others = []; this.dmax = 1; // what gets pulled into the opened portal
    this.empties = [];        // empty glass-wire slots
    this.frame = null;        // outline of the wall the adult set
    this.touching = new Set(); // empties (and the reactor) a fingertip is in, for the boop
    this.inv = new Matrix4(); this.tip = new Vector3(); this.tmp = new Vector3();
    this.rootInv = new Matrix4(); this.eye = new Vector3(0, 0, 1);
    this.idleT = 0; this.beatGap = BEAT;
    this.orbs = createOrbStream(this.root);  // tapped portal -> core while a tool game waits
    this.accentK = 0; this.accentC = new Color(NEON_GLOW); // the frame and core's turn to the game's colour
    this.ripples = [];                     // neon hex ripples on the glass
    this.onGlass = new Set();              // fingertips touching bare glass
    this.ring = this.makeRing();
    this.current = null;      // running game {def, group, fx, inst}
    this.parked = null;       // the board a ride was opened from {current, launch, wave, warm, shut, hidden}
    this.phase = 'menu';      // menu | launch | playing | return
    this.phaseT = 0; this.launch = null;
    this.last = { left: null, right: null };
    this.touches = []; this.hands = []; this.lastGrip = { left: null, right: null };
    this.time = 0; this.boops = 0;
    if (import.meta.env.DEV) window.__play = () => ({
      phase: this.phase, game: this.current?.def.id ?? null, board: this.parked?.current.def.id ?? null, t: this.time,
      wave: this.wave ? { game: this.launch?.game.id, room: this.wave.room } : null,
      eye: this.eye.toArray(), ripples: this.ripples.length,
      hexes: this.portals.map(h => ({ id: h.game.id, position: h.volume.getWorldPosition(new Vector3()).toArray(), r: h.cell.r, visible: h.volume.visible })),
      outlines: this.empties.map(o => o.root.getWorldPosition(new Vector3()).toArray()),
      reactor: this.reactor ? { position: this.reactor.group.getWorldPosition(new Vector3()).toArray(), r: this.reactor.cell.r, k: this.reactor.k } : null,
      ring: { position: this.ring.proxy.position.toArray(), visible: this.ring.parts.group.visible, pull: this.ring.pull, grabbed: this.ring.entity.hasComponent(Grabbed) },
      unfold: this.unfoldFx.group.visible ? +(this.unfoldK ?? 0).toFixed(2) : null,
      lifted: this.launch && this.phase !== 'menu' ? this.launch.lz ?? 0 : 0,
      orbs: this.orbs?.points.visible ?? false, accent: this.accentK ?? 0,
      tool: this.toolSt ? { phase: this.toolSt.phase, t: this.toolSt.T, position: this.toolSt.m?.group.getWorldPosition(new Vector3()).toArray() ?? null } : null,
      worn: this.worn ? { kind: this.worn.kind, side: this.worn.side, glove: !!this.worn.glove, glove2: !!this.worn.glove2, k: this.worn.k } : null,
      boops: this.boops, state: this.current?.inst?.state ?? null, touches: this.touches, hands: this.hands,
      blink: this.blinker?.k ?? 0,
    });
    // Dev only: world position of the first thing to hit in the running game.
    if (import.meta.env.DEV) window.__playTarget = () => {
      const i = this.current?.inst; if (!i) return null;
      const t = i.balloons?.find(b => b.state === 'float') ?? i.pads?.find(p => !p.dead)?.s
        ?? i.targets?.[0] ?? (i.state.x !== undefined ? i.state : null);
      return t ? this.stage.localToWorld(new Vector3(t.x, t.y, .01)).toArray() : null;
    };
    this.toolSt = null;       // the tool shown in the reactor while a game waits for it
    this.worn = null;         // the tool on a hand {kind, side, glove, k, off}
    this.toolGo = true;       // false while a launch waits for its tool
    // Dev: open a game by id from the hub (or a ride by id from its open board), or go home, without poking.
    if (import.meta.env.DEV) window.__open = id => { const p = this.portals?.find(q => q.game.id === id); if (p && this.phase === 'menu') this.startGame(p); return !!p || !!this.current?.inst?.state?.go?.(id); };
    if (import.meta.env.DEV) window.__home = () => { if (this.phase === 'playing') this.goHome(); };
    if (import.meta.env.DEV) window.__playLocal = (x, y, z) => this.stage.localToWorld(new Vector3(x, y, z)).toArray();
  }

  // Rebuild the hub when the wall size changes (never under a running game).
  buildHub(width, height, centreY = 1.4) {
    const key = width.toFixed(3) + 'x' + height.toFixed(3);
    if (key === this.layoutKey || (this.art && this.phase !== 'menu')) return;
    this.layoutKey = key;
    for (const p of this.portals) { disposeTree(p.volume); p.entity.dispose(); }
    if (this.art) { this.honey.remove(this.art); disposeTree(this.art); }
    if (this.frame) { this.root.remove(this.frame.group); disposeTree(this.frame.group); }
    this.frame = wallOutline(width, height); this.root.add(this.frame.group);
    const L = glassLayout(width, height, GAMES.length), shade = SHADE;
    this.art = new Group(); this.honey.add(this.art);
    this.glass = glassPane(width, height); this.art.add(this.glass.group);
    this.reactor = Object.assign(reactor(L.reactor.r, { shade }), { cell: L.reactor, k: 1, flare: 0, near: 0 });
    this.reactor.group.position.set(L.reactor.x, L.reactor.y, 0); this.art.add(this.reactor.group);
    this.portals = L.games.map((slot, i) => {
      const p = portal(slot, GAMES[i], PORTAL_REF(i), { shade });
      const entity = this.world.createTransformEntity(p.volume, { parent: this.honeyEntity, persistent: true }).addComponent(PokeInteractable); // touch only: no ray (far pinch) launches
      const color = p.accent;
      return { ...p, i, entity, cell: slot, wasPressed: true, k: 1, hover: 0, flare: 0, glint: 0, glintAt: -1, zoom: 0,
        px: slot.x, py: slot.y, lz: 0, rs: 1, tint: 0, color, tintC: color };
    });
    this.empties = L.empties.map(slot => { const o = emptySlot(slot, { shade }); this.art.add(o.root); return { ...o, cell: slot, k: 1, wobble: 0, wobbleT: 0, px: slot.x, py: slot.y }; });
    this.idleT = 0;
    for (const r of this.ripples) { this.root.remove(r.group); disposeTree(r.group); }
    this.ripples.length = 0;
    this.accentK = 0;
    this.warmLaunch();
  }
  // Once, with the first hub: build the shaders of what a launch shows before
  // any game is built (the loading hex, the tools in the reactor), so their
  // first show is not a frozen frame (Quest ?perf=1, 2026-12-15: the paw's
  // first show cost 136 ms). The warm tool models are kept (never shown), so
  // their programs stay built for the real ones.
  warmLaunch() {
    const W = this.world, renderer = W.renderer;
    if (this.launchWarm || !renderer || !W.scene || !W.camera) return;
    this.launchWarm = [];
    try {
      this.hex.warm(renderer);
      const kinds = new Set();
      for (const g of GAMES) {
        if (!g.tool || kinds.has(g.tool)) continue;
        kinds.add(g.tool);
        const m = toolModel(g.tool, g.color); stencil(m.group, REACTOR_REF);
        renderer.compile(m.group, W.camera, W.scene);
        m.group.traverse(o => { for (const mat of [].concat(o.material ?? [])) renderer.properties.get(mat)?.currentProgram?.getUniforms(); });
        this.launchWarm.push(m);
      }
    } catch (error) { console.warn('[PlayWall] launch warm-up skipped:', error?.message); }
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

  // A press or a shut at (x, y): the glass rings (two neon ripples). Nothing
  // moves: the wall and the portals stay exactly where they are.
  thump(x, y, k = 1) {
    this.ripple(x, y, .02, .09 + .08 * k, NEON_GLOW, .5);
    this.ripple(x, y, .01, .05 + .05 * k, 0xffffff, .35);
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
    const room = !!p.game.room, R = this.reactor, ride = !!this.parked;
    this.clearLaunch();
    this.wave = { room };
    // The game's code loads now (if reaching for the portal has not already
    // started it); the launch waits for it at the pop. If it cannot load
    // (offline), the wall goes home and the portal can be pressed again.
    p.game.fetch().then(m => { if (!m && this.launch === p && this.phase === 'launch') this.goHome(); });
    this.launch = p; this.phase = 'launch'; this.phaseT = 0; this.popDone = false;
    if (this.report) { this.reportPanel.hide(); this.report.start(p.game.id, this.usualGap); }
    this.dropToolShow(); this.toolGo = ride || !p.game.tool; // (the reactor is not there on a board)
    R.beat = 0; R.flare = .3;
    this.setPull(p);
    this.charge = { shown: 0, age: 0 };
    // A soft tick for the press (the fold has its own breath, see startBlink).
    sfx.tone({ type: 'triangle', f: 880, d: .05, peak: .05 });
    sfx.tone({ type: 'sine', f: 220, f2: 110, d: .25, peak: .05 });
  }
  // Open a ride from the board that is playing. cell {x, y, r}: where on the
  // wall it opens from (and goes back into), in the board group's coordinates.
  openRide(game, cell) {
    if (this.phase !== 'playing' || this.parked || this.current?.def.kind !== 'board' || !game) return false;
    const { current, launch, wave, warm } = this, color = new Color(game.color);
    this.parked = { current, launch, wave, warm, shut: this.roomShut, hidden: null };
    for (const o of [...this.portals, ...this.empties]) o.k = 0; // the board's own portal may still be closing
    this.current = null; this.warm = null;
    try { current.inst.pause?.(); } catch (error) { this.gameError(current.def, error, 'pausing'); }
    // Stands in for a hub portal: the launch only needs its place and colour.
    this.startGame({ game, cell: { ...cell }, color, accent: new Color(game.accent ?? game.color), tintC: color, mask: {}, inside: null, hover: 0, px: cell.x, py: cell.y });
    return true;
  }
  // Out of sight once the wall is dark (what it put straight into the room too).
  hideParked() {
    const P = this.parked;
    if (!P || P.hidden) return;
    P.hidden = [P.current.group, ...(P.warm?.extras ?? [])].map(o => [o, o.visible]);
    for (const [o] of P.hidden) o.visible = false;
  }
  // The ride is over: its board has the wall again.
  unpark() {
    const P = this.parked, id = this.launch?.game.id;
    this.clearLaunch(); this.dropToolShow(); clearSpills();
    this.parked = null;
    this.current = P.current; this.launch = P.launch; this.wave = P.wave; this.warm = P.warm;
    this.roomShut = P.shut; if (this.launch) this.launch.roomK = P.shut ? 0 : 1; // a ride has its own setPortal
    for (const [o, v] of P.hidden ?? []) o.visible = v;
    this.others = []; this.phase = 'playing'; this.phaseT = 0;
    this.ring.ready = false; // a ring still held must be let go before it can pull again
    gameSound(true);
    try { this.current.inst.resume?.(id); } catch (error) { this.gameError(this.current.def, error, 'resuming'); this.goHome(); }
  }
  // Free whatever is open: the game and the board behind it.
  endAll() {
    this.endGame();
    if (this.parked) { this.current = this.parked.current; this.parked = null; this.endGame(); }
  }
  // The glass in front of the hub (0 clear .. 1); on a board it stays clear.
  fadeGlass(v) { this.glass.setFade(this.parked ? 0 : v); }
  // Everything that is pulled into (and later springs back out of) portal p.
  // A ride pulls nothing: the hub is already shut behind its board.
  setPull(p) {
    this.others = this.parked ? [] : [...this.portals.filter(q => q !== p), ...this.empties];
    this.dmax = 1e-3;
    for (const o of this.others) { o.d = Math.hypot(o.cell.x - p.cell.x, o.cell.y - p.cell.y); this.dmax = Math.max(this.dmax, o.d); }
  }
  // Remove the launch's own pieces: the unfold loop and the loading hex.
  clearLaunch() {
    this.unfoldFx.hide();
    this.blinkSt = null; this.blinker?.set(0); this.hex.hide();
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
    this.phase = 'playing'; this.phaseT = 0; this.ring.ready = false;
    this.report?.opened();
    this.current?.inst.opened?.(); // optional: the player can see it from now on
  }
  // Back in the hub; the wall's heart beats at once.
  toMenu() {
    this.clearLaunch(); this.dropToolShow(); clearSpills();
    for (const p of this.portals) p.mask.renderOrder = -100;
    this.wave = null; this.phase = 'menu'; this.phaseT = 0; this.idleT = 1e3;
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
    // (games are built before the tool is taken, so it is read when asked for)
    const worn = () => this.worn && !this.worn.off ? { kind: this.worn.kind, side: this.worn.side } : undefined;
    // world: the SDK world, for games that make their own ECS entities (Throw!'s physics balls; the game disposes them)
    // space(): where the game may put things (src/wall/play-space.js): 'front' of
    // the wall, or 'around' the player when the wall stands free in the room.
    const space = () => this.playSpace();
    gameSound(true);
    let inst;
    try { inst = def.module.create({ PW: width, PH: height, group, fx, room, head, listener, get tool() { return worn(); }, world: this.world, origin, space, ...this.boardKit(def) }); }
    catch (error) { this.stage.remove(group); disposeGame(group); throw error; } // half built: nothing of it stays
    this.current = { def, group, fx, inst, w: width, h: height, room: !!room };
  }
  // What a board gets on top: its rides, and the way to open one.
  boardKit(def) {
    if (def.kind !== 'board') return null;
    const rides = ridesOf(def.id).slice(0, def.places); // no `places`: all of them
    return { rides, open: (id, cell) => this.openRide(rides.find(g => g.id === id), cell) };
  }
  // Build the game hidden and start sending it to the GPU (prewarm.js).
  // Some games also put things straight into the room (their own SDK
  // entities): those are found by
  // comparing the scene before and after, and are hidden while warming too.
  createHidden(def, width, height) {
    const W = this.world, scene = W.scene, before = new Set();
    scene?.traverse(o => before.add(o));
    try {
      if (this.report) this.report.time('building the game', () => this.createGame(def, width, height));
      else this.createGame(def, width, height);
    } catch (error) {
      // what a half-built game had already put straight into the room goes too
      const left = [];
      scene?.traverse(o => { if (!before.has(o) && before.has(o.parent)) left.push(o); });
      for (const o of left) { o.removeFromParent(); disposeGame(o); }
      throw error;
    }
    const group = this.current.group, extras = [];
    scene?.traverse(o => { if (!before.has(o) && o !== group && before.has(o.parent) && !group.getObjectById(o.id)) extras.push(o); });
    const shown = extras.map(o => o.visible);
    group.visible = false; for (const o of extras) o.visible = false;
    this.warm = W.renderer && scene && W.camera ? createPrewarm(W.renderer, scene, W.camera, [group, ...extras], {
      loaded: () => this.current?.inst?.ready !== false, // a game's optional `ready` getter
      spare: () => this.current?.inst?.warmMaterials,    // a game's optional `warmMaterials`
      standIn: m => new Mesh(this.standInBox ??= new BoxGeometry(.01, .01, .01), m), // one tiny box, kept
    }) : { done: true, step: () => true };
    this.warm.game = this.current; this.warm.extras = extras;
    this.warm.show = () => { group.visible = true; extras.forEach((o, i) => { o.visible = shown[i]; }); };
  }
  // One frame of prewarm; the game is shown once it is warm and show is true.
  // Returns true when warm, false while warming, undefined with no game.
  warmGame(dt, show) {
    const w = this.warm, cur = this.current;
    if (!cur) return undefined;
    if (!w || w.game !== cur) return true;
    if (!w.done) {
      if (this.report) this.report.time(() => 'getting it ready' + (w.slowest ? `, slowest ${w.slowest.label} ${Math.round(w.slowest.ms)}` : ''), () => w.step(dt));
      else w.step(dt);
    }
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
    // Whatever goes wrong in a game's own clean-up, the wall lets go of it:
    // a game left here would open again from the next portal.
    const { def, inst, group } = this.current;
    this.current = null; this.warm = null;
    try { inst?.dispose?.(); } catch (error) { this.gameError(def, error, 'closing'); }
    gameSound(false);
    this.stage.remove(group);
    disposeGame(group);
  }
  // A game failed: say which one. The caller takes the player back.
  gameError(def, error, when) {
    console.error(`[PlayWall] game error in ${def?.id} (${when})`, error);
    (window.__frameErrors ??= []).push(`${def?.id}: ${error?.message}`);
  }
  // Going home: the reverse of the launch (the Vacuum Collapse).
  goHome() {
    const L = this.launch, cur = this.current, room = !!cur?.room;
    if (this.blinkSt) this.clearLaunch(); // called off while opening: light the wall again
    gameSound(false, COLLAPSE);
    if (this.report?.recording) this.showReport(this.report.finish());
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
    if (L) {
      this.setPull(L);
      for (const o of this.others) { o.back = .85 + .3 * o.d / this.dmax + .05 * Math.random(); o.out = false; }
      L.mask.renderOrder = -85;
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
    if (this.phase === 'launch') {
      // A game that fails while it is built or opening takes the player back
      // to the wall (there is no pull-ring yet to leave with).
      try { this.animateLaunch(this.phaseT, dt, width, height); }
      catch (error) { this.gameError(L?.game, error, 'opening'); this.goHome(); }
    }
    else if (this.phase === 'return') this.animateReturn(this.phaseT, dt);
    else if (this.phase === 'playing') {
      for (const p of [...this.portals, ...this.empties]) p.k = 0;
      R.k = 0;
      // A room game keeps its portal open in its game's colour.
      if (W?.room && L) { L.roomK = (L.roomK ?? 1) + ((this.roomShut ? 0 : 1) - (L.roomK ?? 1)) * Math.min(1, dt * 3); L.k = L.roomK; L.zoom = 1; L.tint = 1; L.tintC = L.color; L.lz = 0; L.rs = 1; L.px = L.cell.x; L.py = L.cell.y; }
    } else {
      // The hub: a portal you reach for glows in its colour (it does not
      // move or grow: nothing on the wall moves until a game is picked).
      for (const p of [...this.portals, ...this.empties]) p.k = 1;
      for (const p of this.portals) {
        p.px = p.cell.x; p.py = p.cell.y; p.lz = 0; p.rs = 1;
        p.zoom = 0; p.tint = .55 * p.hover; p.tintC = p.color;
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
  // Opening a game, one motion (Kas, 2026-12-15: the launch ran several old
  // animations and still froze; "clean, premium"): the portal glows in its
  // game's colour, the other portals and the reactor iris shut, and the wall
  // folds into one crisp neon hex (the blink + the loading hex). Everything
  // heavy happens only once the wall is dark: the game is built, warmed
  // (prewarm.js) and drawn for its first frames while the hex's rim fills.
  // Then the hex opens and the game unfolds from it (a wall game through the
  // growing window; a room game as the glass clears). A tool game first waits,
  // wall still lit, for its tool from the reactor (toolWell).
  animateLaunch(t, dt, width, height) {
    const L = this.launch, R = this.reactor, W = this.wave, cx = L.cell.x, cy = L.cell.y;
    const waiting = !this.toolGo && t >= TOOL_AT;
    if (waiting) t = this.phaseT = TOOL_AT;
    // The fold starts at the press (for a tool game, once the tool is on).
    if (this.toolGo && !this.blinkSt && !this.popDone) this.blinkSt = this.startBlink(L);
    const dark = !this.blinker || (this.blinkSt && this.blinker.k >= 1);
    if (dark) this.hideParked();
    else this.parked?.current.inst.update(dt, this.time, [], []);
    if (!this.current && L.game.module && dark && (this.toolGo || !this.blinker)) this.createHidden(L.game, width, height);
    const showAt = W.room ? POP + .05 : POP - .05;
    // in the dark a room game is shown before the pop, so its first frames happen unseen too
    this.warmGame(dt, t >= showAt || (this.blinkSt && this.blinker.k >= .99));
    // The charge (C.shown, 0..1) follows the game's real warm-up, smoothed so it
    // only climbs, and creeps on while a game loads pieces we can't measure.
    const C = this.charge ?? (this.charge = { shown: 0, age: 0 });
    C.age = (C.age ?? 0) + dt;
    const warmDone = !this.current ? false : !this.warm || this.warm.game !== this.current || this.warm.done;
    const raw = warmDone ? 1 : this.current ? this.warm?.progress ?? 0 : 0;
    const creep = .85 * (1 - Math.exp(-C.age / 1.6));
    C.shown = Math.min(warmDone ? 1 : Math.max(raw * .95, creep, C.shown), C.shown + dt * (warmDone ? 3.5 : 1.1));
    // It holds just before the pop until the hex opens (blink).
    let holding = t >= POP - .05 && !this.popDone && this.toolGo && C.shown < 1;
    if (this.blinkSt) { const keep = this.blink(dt, L, holding); holding = keep && !this.popDone && t >= POP - .05; }
    if (holding) t = this.phaseT = POP - .05;
    // The reactor shuts (a tool game keeps it open until the tool is on).
    R.k = L.game.tool && !this.toolGo ? 1 : 1 - smooth((t - (L.game.tool ? TOOL_AT : 0)) / .3);
    if (this.parked) R.k = 0;
    if (waiting) { this.toolWell(dt); return; }
    // The other portals iris shut where they are.
    const t0 = L.game.tool ? TOOL_AT : 0;
    for (const o of this.others) {
      o.px = o.cell.x; o.py = o.cell.y;
      o.k = 1 - smooth((t - t0) / .3);
      if (o.game) { o.tint = 0; o.zoom = 0; o.lz = 0; o.rs = 1; }
    }
    // The chosen portal glows in its game's colour; it stays in the glass.
    L.px = cx; L.py = cy; L.lz = 0; L.rs = 1; L.zoom = 0;
    L.k = W.room ? 1 : 1 - smooth((t - POP - .05) / .3);
    L.tint = Math.max(.55 * L.hover, smooth(t / .25)); L.tintC = L.color;
    L.flare = .6 * bump(t, .05, .15);
    if (!this.popDone && t >= POP) {
      this.popDone = true; L.glint = 1;
      // the hex opens: a low bloom and a bright chord
      sfx.tone({ type: 'sine', f: 110, f2: 55, d: .45, peak: .09 });
      [523.25, 659.25, 783.99].forEach((f, k) => sfx.tone({ type: 'triangle', at: k * .05, f, d: .35, peak: .055 }));
      if (!W.room) { sfx.noise({ type: 'highpass', at: .05, f: 3000, f2: 7000, a: .1, d: UNFOLD_T + .2, peak: .015 }); this.unfoldFx.begin(L.cell, width, height); this.setUnfold(0, 1.2); }
    }
    if (W.room) {
      this.fadeGlass(1 - smooth((t - POP) / .6));
      // Its preview toys leave the portal: the game's own creatures take over.
      if (this.warm?.shown && L.inside) L.inside.visible = false;
      if (this.current && this.warm?.shown) this.firstUpdate(dt);
      if (t > POP + .7 && this.current && this.warm?.shown) this.toPlaying();
    } else {
      // The unfold: the game is drawn only inside the growing loop.
      if (this.current && this.warm?.shown) { this.clipToWindow(this.current.group, true); this.firstUpdate(dt); }
      const u = clamp01((t - POP) / UNFOLD_T);
      if (this.popDone) this.setUnfold(1 - Math.pow(1 - u, 3), 1.2 + .6 * bump(u, 1, .25));
      if (this.popDone && u >= 1 && t > POP + UNFOLD_T + .05 && this.current && this.warm?.shown) this.toPlaying();
    }
  }
  // The game's first updates, while it opens (timed for the loading report).
  firstUpdate(dt) {
    const run = () => { this.current.fx.update(dt); this.current.inst.update(dt, this.time, [], []); };
    if (this.report) this.report.time("the game's first updates", run); else run();
  }
  // The loading report is ready: on the wall, in the console, and for checks.
  showReport(r) {
    if (!r) return;
    console.info('[PlayWall] loading report\n' + r.lines.join('\n'));
    window.__loadReport = r;
    this.reportPanel?.show(r, (this.wallH ?? 1) / 2);
  }
  // The blink (blink.js): the wall's eye shuts while a game loads, builds and
  // draws its first frames, and opens with the pop once frames are calm.
  // Meanwhile the chosen portal shows the loading hex (loading-hex.js): a quad
  // layer the Quest draws itself, so it stays put through a frozen frame. When
  // the game is ready its rim completes and it opens.
  startBlink(L) {
    const W = this.world;
    this.blinker ??= W.scene ? createBlink(W.scene, () => [this.root, ...(this.warm?.extras ?? [])]) : null;
    if (!this.blinker) return null;
    // a soft breath in as the wall folds into the hex
    sfx.tone({ type: 'sine', f: 392, f2: 147, a: .05, d: BLINK_SHUT + .2, peak: .035 });
    sfx.noise({ type: 'bandpass', f: 2400, f2: 600, a: .05, d: BLINK_SHUT + .15, peak: .02, q: 2 });
    const now = performance.now();
    return { t0: now, last: now, t: 0, open: false, sched: 0, burst: 0, fillT: 0, charge: this.charge?.shown ?? 0, calm: calmCounter(this.usualGap) };
  }
  // One frame of the blink; returns whether the launch keeps holding.
  blink(dt, L, holding) {
    const B = this.blinkSt, k0 = this.blinker.k, now = performance.now();
    const calm = B.calm.frame();
    dt = Math.min(.1, (now - B.last) / 1000); B.last = now; // real time: a frozen frame still counts
    B.t = (now - B.t0) / 1000;
    if (!B.open) {
      this.blinker.set(k0 + dt / BLINK_SHUT);
      const cur = this.current, w = this.warm;
      const ready = cur && cur.inst?.ready !== false && w?.game === cur && w.done && w.shown && this.phaseT >= POP - .05;
      if ((this.blinker.k >= 1 && ready && calm >= CALM_FRAMES) || B.t > BLINK_MAX) {
        B.open = true; this.charge.shown = 1;
        // the charge completes and the hex bursts: a rising shimmer into the pop
        sfx.tone({ type: 'sine', f: 330, f2: 880, a: .02, d: HEX_FILL + .05, peak: .03 });
      }
      // Heartbeats while it loads, scheduled a second ahead on the audio clock,
      // so they keep time even while a frame is frozen.
      while (!B.open && B.sched < B.t + 1) {
        const at = Math.max(0, B.sched - B.t);
        sfx.tone({ type: 'sine', at, f: 98, f2: 60, d: .22, peak: .05 });
        sfx.tone({ type: 'sine', at: at + .24, f: 88, f2: 55, d: .2, peak: .03 });
        B.sched += .9;
      }
    }
    // The charge on the hex rim follows the launch charge and fills up fast at the end.
    B.charge += ((B.open ? 1 : this.charge.shown * .97) - B.charge) * Math.min(1, dt * (B.open ? 1 / HEX_FILL * 3 : 4));
    // Opening: the rim fills, then the hex bursts as the wall comes back and the game pops.
    const filling = B.open && B.charge < .995 && B.burst === 0 && B.fillT < HEX_FILL;
    if (B.open) B.fillT += dt;
    if (B.open && !filling) { B.burst = Math.min(1, B.burst + dt / HEX_BURST); this.blinker.set(k0 - dt / BLINK_OPEN); }
    const k = this.blinker.k;
    // heartbeat glow on the same clock as the sound
    const ph = B.t % .9, beat = B.open ? 0 : Math.exp(-ph * 9) + (ph > .24 ? .6 * Math.exp(-(ph - .24) * 9) : 0);
    const pose = wallPose(this.root, L.cell.x, L.cell.y, .006);
    this.hex.set({ ...pose, r: L.cell.r * L.rs, color: L.game.color, fade: B.open ? 1 - smooth((B.burst - .7) / .3) : smooth(k), charge: B.charge, beat: Math.min(1, beat), burst: B.burst, dt });
    if (B.open && B.burst >= 1 && k <= 0) { this.blinkSt = null; this.hex.hide(); }
    // the pop waits for the burst
    return holding || !B.open || filling;
  }
  // The tool well: the chosen game's tool floats up in the reactor's core,
  // rising to meet a hand that comes near. Reach through the glass into the
  // core and it goes on that hand; pull the hand back out and the launch
  // goes on. If nobody reaches in, it floats out to meet you: touch it to
  // put it on. Called every frame while the launch waits (see animateLaunch).
  toolWell(dt) {
    const L = this.launch, R = this.reactor;
    let S = this.toolSt;
    if (!S) {
      const m = toolModel(L.game.tool, L.game.color);
      stencil(m.group, REACTOR_REF); m.group.scale.setScalar(.001); R.screen.add(m.group);
      // The toy is ~17 cm tall; on a small wall it shrinks to fit the core.
      S = this.toolSt = { phase: 'show', t: 0, T: 0, m, near: 0, beat: 0, pos: new Vector3(), fit: Math.min(1.15, Math.max(.9, R.cell.r / .12)) };
      [0, 2, 4, 7].forEach((i, k) => sfx.tone({ type: 'sine', f: PENTA[i], at: k * .08, d: .3, peak: .04 }));
    }
    S.t += dt; S.T += dt;
    // The core beckons.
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
      if (S.t > .5 && (!tip || tip.d > -FACE_Z + .01 || S.t > 4)) { this.toolGo = true; this.dropToolShow(); this.report?.toolOn(); }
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
      this.thump(cx, cy, 1);
      for (const [r1, life, col] of [[.2, .45, 0xffffff], [.45, .6, L.accent]]) this.ripple(cx, cy, L.cell.r, r1 + L.cell.r, col, life);
      if (this.parked) { this.unpark(); return; }
    }
    // 2. The portal is back in the glass; its colour fades back to neon.
    L.px = cx; L.py = cy; L.k = 1; L.lz = 0; L.rs = 1;
    L.zoom = 1 - smooth((t - .7) / .45);
    L.tint = 1 - smooth((t - 1.2) / .5); L.tintC = L.color;
    L.flare = .8 * bump(t, FOLDED, .2);
    if (room) this.fadeGlass(smooth((t - FOLDED) / .6));
    // 3. The other worlds spring back out to their places.
    let end = 1.5;
    for (const o of this.others) {
      const v = clamp01((t - o.back) / .5), f = v <= 0 ? 0 : smooth(v);
      o.px = o.cell.x; o.py = o.cell.y; // they open again where they are
      o.k = f;
      if (o.game) { o.tintC = L.color; o.tint = .9 * (1 - v); o.zoom = 0; o.lz = 0; o.rs = 1; }
      if (v > 0 && !o.out) { o.out = true; if (o.game) sfx.tone({ type: 'triangle', f: PENTA[Math.max(0, PENTA.length - 1 - this.outN++)], d: .08, peak: .018 }); }
      end = Math.max(end, o.back + .55);
    }
    // 4. The reactor comes back; the heart beats as the hub opens.
    R.k = smooth((t - .85) / .4);
    if (t > end) this.toMenu();
  }

  // Pose and light everything in the hub from its k (0 closed .. 1 open).
  drawHub(dt) {
    const T = this.time, room = this.phase === 'playing' && this.wave?.room, shown = this.phase !== 'playing' || room, R = this.reactor;
    this.art.visible = shown;
    if (!shown) { for (const p of this.portals) p.volume.visible = false; return; }
    this.rootInv.copy(this.root.matrixWorld).invert();
    if (this.player?.head) this.player.head.getWorldPosition(this.eye).applyMatrix4(this.rootInv);
    // Reactor: its opening closes like an iris; it glows brighter when a hand
    // is near.
    const rk = Math.max(0, R.k);
    R.mask.scale.setScalar(Math.max(.001, Math.min(1.08, rk)));
    R.inner.visible = R.rim.group.visible = rk > .01;
    R.rim.group.scale.setScalar(.9 + .1 * Math.min(1, rk));
    const heart = R.beat !== undefined ? .45 * bump(R.beat, .06, .12) + .3 * bump(R.beat, .32, .12) : 0;
    R.update(dt, T, Math.min(1, rk) * (.85 + .3 * R.near) + R.flare + heart);
    // Heartbeat: the reactor beats (a double glow) and every portal glints,
    // the near ones first. Faster while a hand is near the reactor.
    if (this.phase === 'menu') {
      this.idleT += dt;
      if (this.idleT > (R.near > .5 ? BEAT_NEAR : this.beatGap)) {
        this.idleT = 0; R.beat = 0; this.beatGap = rand(...BEAT_GAP);
        for (const p of this.portals) p.glintAt = .08 + .5 * Math.hypot(p.cell.x - R.cell.x, p.cell.y - R.cell.y);
      }
    }
    if (R.beat !== undefined) R.beat += dt;
    for (const p of this.portals) if (p.glintAt >= 0 && R.beat >= p.glintAt) { p.glintAt = -1; if (this.phase === 'menu') p.glint = .6; }
    // Portals: open/close like an iris; the neon breathes, brightens and
    // takes its game's colour when a hand comes near, glints when a pulse
    // arrives and flares when opened. During a launch they move (px, py), and the opened one lifts out
    // of the glass (lz) and grows (rs).
    for (const p of this.portals) {
      const k = Math.max(0, p.k);
      p.volume.visible = k > .002;
      p.volume.position.set(p.px, p.py, .008);
      p.root.position.z = -.008 + p.lz; p.root.scale.setScalar(p.rs);
      p.mask.scale.setScalar(Math.max(.001, Math.min(1.1, k)));
      p.world.visible = k > .002;
      if (p.world.visible) { p.world.position.z = -p.depth * (1 - .85 * p.zoom); p.world.scale.setScalar(1 + .9 * p.zoom); }
      const tint = clamp01(Math.max(p.tint, BASE_TINT));
      p.neon.glow.material.color.copy(GLOW_C).lerp(p.tintC, tint);
      p.neon.core.material.color.copy(NEON_C).lerp(p.tintC, .35 * tint);
      p.glint = Math.max(0, p.glint - dt * 1.8);
      const breathe = .5 + .5 * Math.sin(T * 1.8 + p.i * 1.3);
      const lit = (Math.min(1, k) * (.75 + .1 * breathe + .25 * p.hover + .25 * p.glint) + p.flare);
      p.neon.group.visible = k > .01;
      p.neon.group.scale.setScalar(Math.max(.001, .8 + .2 * Math.min(1.05, k)));
      p.neon.core.material.opacity = Math.min(1, lit);
      p.neon.glow.material.opacity = Math.min(1.5, .32 * lit + .3 * p.hover + .5 * p.flare + .25 * p.glint + .3 * tint);
      if (p.neon.cut) p.neon.cut.material.opacity = .25 * Math.min(1, k);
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
      this.report?.cancel();
      if (this.current || this.phase !== 'menu') {
        this.endAll(); this.toMenu();
        if (this.worn) { this.dropGloves(); this.worn = null; }
        for (const p of this.portals) if (p.inside) p.inside.visible = true;
      }
      for (const p of this.portals) p.volume.visible = false;
      if (this.frame) this.frame.group.visible = false;
      this.ring.parts.group.visible = false; this.ring.proxy.position.set(0, -100, 0);
      return;
    }
    this.buildHub(width, height, panel.position.y);
    this.centreY = panel.position.y;
    // A game with its own full surround can replace the trim while open.
    this.frame.group.visible = !(this.phase === 'playing' && this.current?.def.hideWallOutline);
    this.wallW = width; this.wallH = height;
    if (!active) return; // tracking lost: freeze, show nothing
    // the usual time between frames on the hub (for the blink's calm frames)
    const nowMs = performance.now();
    if (this.phase === 'menu' && this.lastMs) { const g = Math.min(200, nowMs - this.lastMs); this.usualGap = this.usualGap ? this.usualGap * .95 + g * .05 : g; }
    this.lastMs = nowMs;
    if (this.report) { const r = this.report.frame(); if (r) this.showReport(r); }
    // A game built for another wall size restarts at the new size.
    if (this.phase === 'playing' && this.current && (Math.abs(this.current.w - width) > 1e-3 || Math.abs(this.current.h - height) > 1e-3)) {
      const def = this.current.def; this.endGame();
      try { this.createGame(def, width, height); } catch (error) { this.gameError(def, error, 'resizing'); this.goHome(); }
    }
    this.root.updateMatrixWorld(true);
    // Dev builds can slow time down to record the animations (window.__timeScale).
    const dt = Math.min(delta || .016, .05) * (import.meta.env.DEV ? (window.__timeScale ?? 1) : 1);
    this.time += dt;
    this.reportPanel?.tick(dt);
    this.readTouches(width, height, dt);
    this.updateWorn(dt);
    this.phaseT += dt;
    this.animate(dt, width, height);
    this.report?.shut(this.blinkSt && this.blinker ? this.blinker.k : 0);
    this.boop();
    this.drawRipples(dt);

    // Portals: touch to play. They brighten when a fingertip is on them.
    const R = this.reactor;
    const nearR = this.touches.some(t => t.d < .25 && Math.hypot(t.x - R.cell.x, t.y - R.cell.y) < R.cell.r * 1.5);
    R.near += ((nearR ? 1 : 0) - R.near) * Math.min(1, dt * 4);
    for (const p of this.portals) {
      const down = p.entity.hasComponent(Pressed);
      if (this.phase === 'menu' && down && !p.wasPressed) this.startGame(p);
      p.wasPressed = down;
      const near = p.entity.hasComponent(Hovered) || this.touches.some(t => t.d < .1 && t.d > -.05 && Math.hypot(t.x - p.cell.x, t.y - p.cell.y) < p.cell.r * 1.05);
      if (near && this.phase === 'menu') p.game.fetch(); // start loading the game as a hand reaches for it
      p.hover += ((near ? 1 : 0) - p.hover) * Math.min(1, dt * 10);
    }

    this.updateRing(dt, width, height, panel.position.y);
    if (this.phase === 'playing' && this.current) {
      // Hands at the ring belong to the ring, never to the game.
      const s = this.ring.parts.group.position, keep = this.current.def.kind === 'board' ? RING_KEEP_BOARD : RING_KEEP, away = (x, y) => Math.hypot(x - s.x, y - s.y) > keep;
      // A game that throws goes home instead of stopping the wall.
      try {
        const cur = this.current; // a board may open a ride in here
        const run = () => { cur.inst.update(dt, this.time, this.touches.filter(t => away(t.x, t.y)), this.hands.filter(h => away(h.x, h.y))); cur.fx.update(dt); };
        if (this.report?.recording) this.report.time("the game's update", run); else run();
      } catch (error) {
        this.gameError(this.current?.def, error, 'playing');
        this.goHome();
      }
    }
  }
}

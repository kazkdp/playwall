// What the locked wall does: a floating cluster of hex pods (Kas's reference
// picture, 2026-12-04). Each game has a deep pastel window pod with a live
// mini preview inside; empty slots are thin glowing outlines; a thin glowing
// line shows the wall the adult set.
// Opening a game: the pod squishes, its little toys burst out, the other pods
// sink back into the wall, and the game appears through a hex window that
// grows out of the pod until it fills the wall. Going home: the game shrinks
// back into its pod, the pod pops out and the others spring back.
// Home during a game is a pull-ring docked outside the wall's right edge:
// pinch or grab it and pull it out about 12 cm; let go early and it snaps back.
// Ownership: WallSystem owns placement and lock state (Wall component). This
// system owns the cluster and the running game, and the running game owns
// everything inside its own group, which is freed when it ends.
// Input: pod presses use IWSDK PokeInteractable/RayInteractable; the ring is
// an IWSDK OneHandGrabbable proxy. Games read fingertips from the SDK's own
// XROrigin.indexTipSpaces, converted into wall coordinates here.
// Custom on purpose: the growing window is a stencil mask (three.js material
// stencil settings, enabled by world.render.stencil in iwsdk.config.json);
// the SDK has no reveal or portal component.
import {
  createSystem, PokeInteractable, RayInteractable, OneHandGrabbable, Grabbed, Hovered, Pressed,
  Group, Mesh, Shape, Path, ShapeGeometry, SphereGeometry, MeshBasicMaterial, Matrix4, Vector3,
  AdditiveBlending, AlwaysStencilFunc, EqualStencilFunc, ReplaceStencilOp, KeepStencilOp,
} from '@iwsdk/core';
import { windowPod, outlinePod, wallOutline, pullRing } from './pods.js';
import { Wall } from '../wall/wall-state.js';
import { clusterLayout, ringSocket } from '../wall/hex-layout.js';
import { createFx, disposeTree, sfx, clamp01, easeOutBack, PENTA, hexPlate, roundHex } from '../games/kit.js';
import { GAMES } from '../games/index.js';

const FACE_Z = .018;          // where games are drawn, just in front of the wall plane
const H = Math.sqrt(3) / 2;
const RING_REST = .055;       // ring sits this far in front of its socket
const PULL_GO = .24;          // pull this far (m) to go home (doubled after the Quest test)
const PULL_MAX = .30;         // the cord stretches no further
const PULL_TICK = .04;        // a click and a buzz every 4 cm of pull
const GRAB_R = .15;           // invisible grab sphere around the ring: the SDK's grab
                              // sphere (7 cm round the hand) only has to touch it
const RING_KEEP = .22;        // hands this close to the ring belong to it, not the game
const LAUNCH_END = .95;       // seconds for a game to open
const smooth = x => { x = clamp01(x); return x * x * x * (x * (x * 6 - 15) + 10); };

export class PlaySystem extends createSystem({
  wall: { required: [Wall] },
}) {
  init() {
    const world = this.world;
    this.root = new Group();                       // follows the wall
    this.rootEntity = world.createTransformEntity(this.root, { persistent: true });
    this.honey = new Group();
    this.honeyEntity = world.createTransformEntity(this.honey, { parent: this.rootEntity, persistent: true });
    this.stage = new Group(); this.stage.position.z = FACE_Z; this.root.add(this.stage);
    this.fx = createFx(this.root);                 // sparkles for opening and closing
    this.layoutKey = '';
    this.pods = [];           // game pods: {entity, volume, art, inside, glow, live, game, cell, ...}
    this.outlines = [];       // empty slots
    this.outlineGroup = null;
    this.frame = null;        // outline of the wall the adult set
    this.touching = new Set(); // outlines a fingertip is in, for the boop
    this.inv = new Matrix4(); this.tip = new Vector3(); this.tmp = new Vector3();
    this.win = this.makeWindow();
    this.ring = this.makeRing();
    this.current = null;      // running game {def, group, fx, inst}
    this.phase = 'menu';      // menu | launch | playing | return
    this.phaseT = 0; this.launch = null;
    this.last = { left: null, right: null };
    this.touches = []; this.hands = []; this.lastGrip = { left: null, right: null };
    this.time = 0; this.boops = 0;
    if (import.meta.env.DEV) window.__play = () => ({
      phase: this.phase, game: this.current?.def.id ?? null,
      hexes: this.pods.map(h => ({ id: h.game.id, position: h.volume.getWorldPosition(new Vector3()).toArray(), visible: h.volume.visible })),
      outlines: this.outlines.map(o => o.root.getWorldPosition(new Vector3()).toArray()),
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

  // Rebuild the cluster when the wall size changes.
  buildCluster(width, height) {
    const key = width.toFixed(3) + 'x' + height.toFixed(3);
    if (key === this.layoutKey) return;
    this.layoutKey = key;
    for (const p of this.pods) p.entity.dispose();
    if (this.outlineGroup) { this.honey.remove(this.outlineGroup); disposeTree(this.outlineGroup); }
    if (this.frame) { this.root.remove(this.frame.group); disposeTree(this.frame.group); }
    this.frame = wallOutline(width, height); this.root.add(this.frame.group);
    const L = clusterLayout(width, height, GAMES.length);
    this.pods = L.games.map((slot, i) => {
      const p = windowPod(slot, GAMES[i]);
      const entity = this.world.createTransformEntity(p.volume, { parent: this.honeyEntity, persistent: true }).addComponent(PokeInteractable).addComponent(RayInteractable);
      return { ...p, entity, cell: slot, wasPressed: true, push: 0, k: 1, squish: 0, delay: 0 };
    });
    this.outlineGroup = new Group(); this.honey.add(this.outlineGroup);
    this.outlines = L.outlines.map(slot => { const o = outlinePod(slot); this.outlineGroup.add(o.root); return { ...o, cell: slot, k: 1, delay: 0, wobble: 0, wobbleT: 0 }; });
  }

  // The growing window: a hex stencil mask the running game is drawn through,
  // plus a glowing rim on its edge.
  makeWindow() {
    const mask = hexPlate(1, new MeshBasicMaterial({
      colorWrite: false, depthWrite: false, depthTest: false,
      stencilWrite: true, stencilRef: 1, stencilFunc: AlwaysStencilFunc,
      stencilFail: ReplaceStencilOp, stencilZFail: ReplaceStencilOp, stencilZPass: ReplaceStencilOp,
    }));
    mask.renderOrder = -100; mask.visible = false; mask.position.z = -.003; this.stage.add(mask);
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
        m.stencilWrite = on; m.stencilRef = 1; m.stencilFunc = EqualStencilFunc;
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
      this.hands.push({ id: side, x: this.tip.x, y: this.tip.y, z: this.tip.z, speed: gs, start: !!sel.start, active: !!sel.active, end: !!sel.end });
    }
  }

  startGame(pod) {
    sfx.tone({ type: 'triangle', f: 523.25, d: .12, peak: .12 }); sfx.tone({ type: 'triangle', f: 783.99, at: .08, d: .2, peak: .12 });
    sfx.noise({ type: 'bandpass', f: 300, f2: 2600, a: .05, d: .6, peak: .06, q: 1.4 });
    this.launch = pod; this.phase = 'launch'; this.phaseT = 0; this.burstDone = false;
    this.setDelays(pod.cell);
  }
  createGame(def, width, height) {
    const group = new Group(); this.stage.add(group);
    const fx = createFx(group);
    const inst = def.create({ PW: width, PH: height, group, fx });
    this.current = { def, group, fx, inst, w: width, h: height };
  }
  endGame() {
    if (!this.current) return;
    this.current.inst.dispose?.();
    this.stage.remove(this.current.group); disposeTree(this.current.group);
    this.current = null;
  }
  goHome() {
    sfx.noise({ type: 'bandpass', f: 2600, f2: 300, a: .02, d: .45, peak: .06, q: 1.4 });
    this.phase = 'return'; this.phaseT = 0; this.popDone = false;
    this.setDelays(this.launch?.cell ?? { x: 0, y: 0 });
  }
  // Ripple: each pod waits by its distance from the opened one.
  setDelays(from) {
    let max = 0;
    for (const p of [...this.pods, ...this.outlines]) { p.delay = Math.hypot(p.cell.x - from.x, p.cell.y - from.y) * .35; max = Math.max(max, p.delay); }
    this.maxDelay = max;
  }

  animate(dt, width, height) {
    const t = this.phaseT, L = this.launch, md = this.maxDelay ?? 0;
    const others = [...this.pods, ...this.outlines].filter(p => p !== L);
    const cx = L?.cell.x ?? 0, cy = L?.cell.y ?? 0, r0 = L?.inner ?? .05, r1 = this.coverRadius(cx, cy, width, height);
    const color = L?.game.color ?? 0xffffff;
    if (L) { L.squish = 0; L.inside.scale.setScalar(1); L.inside.position.z = .006; }
    if (this.phase === 'launch') {
      // Squish, toys burst out, other pods sink back, the window grows.
      L.squish = t < .14 ? Math.sin(Math.PI * t / .14) : 0;
      const b = smooth((t - .04) / .32);
      L.inside.scale.setScalar((1 + 1.4 * b) * (1 - smooth((t - .3) / .16)) + .001);
      L.inside.position.z = .006 + .16 * b;
      if (!this.burstDone && t > .12) { this.burstDone = true; this.fx.burst(new Vector3(cx, cy, L.depth + .02), { n: 22, colors: [color, 0xffffff, 0xffe08a], tex: 'star', speed: .45, grav: .2, life: .8, size: .016 }); }
      for (const p of others) p.k = 1 - smooth((t - .1 - p.delay * .6) / .3);
      L.k = 1 - smooth((t - .3) / .3);
      if (!this.current && t > .2) this.createGame(L.game, width, height);
      const g = smooth((t - .22) / .62);
      if (this.current) { this.clipToWindow(this.current.group, true); this.current.fx.update(dt); this.current.inst.update(dt, this.time, [], []); }
      this.setWindow(cx, cy, this.current ? r0 + (r1 - r0) * g : 0, .9 * (1 - g * g), color);
      if (t > Math.max(LAUNCH_END, .45 + md * .6)) {
        this.clipToWindow(this.current.group, false); this.setWindow(0, 0, 0, 0);
        this.phase = 'playing'; this.phaseT = 0; this.ring.ready = false;
      }
    } else if (this.phase === 'return') {
      // The game shrinks back into its pod; the pod pops out; the others spring back.
      const g = 1 - smooth(t / .45);
      if (this.current) {
        this.clipToWindow(this.current.group, true); this.current.fx.update(dt);
        this.setWindow(cx, cy, r0 + (r1 - r0) * g, .9 * (1 - g * g), color);
        if (t > .45) { this.endGame(); this.setWindow(0, 0, 0, 0); }
      }
      if (!this.popDone && t > .45) {
        this.popDone = true;
        sfx.tone({ type: 'triangle', f: 783.99, d: .1, peak: .1 }); sfx.tone({ type: 'sine', f: 1046.5, at: .05, d: .18, peak: .08 });
        this.fx.burst(new Vector3(cx, cy, (L?.depth ?? .1) + .02), { n: 14, colors: [color, 0xffffff], tex: 'star', speed: .3, grav: .2, life: .6, size: .013 });
      }
      if (L) L.k = easeOutBack((t - .45) / .3);
      for (const p of others) p.k = easeOutBack((t - .55 - p.delay * .6) / .35);
      if (t > .95 + md * .6) { this.phase = 'menu'; this.phaseT = 0; }
    } else if (this.phase === 'playing') {
      for (const p of [...this.pods, ...this.outlines]) p.k = 0;
    } else {
      for (const p of [...this.pods, ...this.outlines]) p.k = 1;
    }
    // Pods sink back into the wall (flatten and shrink) rather than vanish.
    for (const p of this.pods) {
      const k = Math.max(0, p.k), s = .55 + .45 * Math.min(1.2, k);
      p.volume.visible = k > .002;
      p.volume.scale.set(s * (1 + .06 * p.squish), s * (1 + .06 * p.squish), Math.max(.001, k * (1 - .18 * p.squish)));
      if (p.volume.visible) p.live?.update(dt, this.time);
    }
    for (const o of this.outlines) {
      if (o.wobble > 0) { o.wobbleT += dt; o.wobble = Math.max(0, o.wobble - dt * 1.5); }
      const w = o.wobble * Math.sin(o.wobbleT * 20), k = Math.max(0, o.k);
      o.root.visible = k > .002;
      o.root.scale.setScalar(Math.max(.001, (.4 + .6 * Math.min(1.2, k)) * (1 + w * .06))); o.root.rotation.z = w * .1;
      o.halo.material.opacity = (.18 + .08 * Math.sin(this.time * 1.7 + o.cell.x * 5) + o.wobble * .4) * Math.min(1, k);
    }
    if (this.frame) this.frame.line.material.opacity = this.phase === 'menu' ? .55 : .3;
    this.fx.update(dt);
  }

  // Touching an empty outline gives a soft boop and a wobble; nothing starts.
  boop() {
    if (this.phase !== 'menu') { this.touching.clear(); return; }
    const now = new Set();
    for (const t of this.touches) {
      if (t.d > .06 || t.d < -.04) continue;
      for (const o of this.outlines) {
        if (Math.hypot(t.x - o.cell.x, t.y - o.cell.y) > o.cell.r) continue;
        now.add(o);
        if (!this.touching.has(o)) {
          o.wobble = 1; o.wobbleT = 0; this.boops++;
          const f = PENTA[(this.outlines.indexOf(o) * 2) % 7] / 2;
          sfx.tone({ type: 'sine', f, f2: f * 1.06, d: .18, peak: .07 });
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
      // Unlocking for setup ends any game and resets to the cluster.
      if (this.current || this.phase !== 'menu') { this.endGame(); this.setWindow(0, 0, 0, 0); this.phase = 'menu'; this.phaseT = 0; }
      for (const p of this.pods) p.volume.visible = false;
      if (this.frame) this.frame.group.visible = false;
      this.ring.parts.group.visible = false; this.ring.proxy.position.set(0, -100, 0);
      return;
    }
    this.buildCluster(width, height);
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

    // Game pods: press to play. Gentle glow pulse; the pod sinks a little when pressed.
    for (const p of this.pods) {
      const down = p.entity.hasComponent(Pressed), hover = p.entity.hasComponent(Hovered);
      if (this.phase === 'menu' && down && !p.wasPressed) this.startGame(p);
      p.wasPressed = down;
      p.push += ((down ? 1 : 0) - p.push) * Math.min(1, dt * (down ? 28 : 14));
      p.art.position.z = p.artZ - .015 * p.push;
      p.glow.material.opacity = .4 + .18 * Math.sin(this.time * 2.2 + p.cell.x * 4) + (hover ? .35 : 0);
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

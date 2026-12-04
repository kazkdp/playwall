// What the locked wall does: a floating cluster of hex pods (Kas's reference
// picture, 2026-12-04). Each game has a deep pastel window pod with a live
// mini preview inside; empty slots are thin glowing outlines; a thin glowing
// line shows the wall the adult set. Press a game pod: the other pods ripple
// away, the pod's world grows out of it to fill the wall, and the game starts.
// During a game a small home tab is tucked beside the wall's right edge; it
// slides out when a hand comes near, and holding it for a second brings the
// cluster back. Only things that can be pressed stand out.
// Ownership: WallSystem owns placement and lock state (Wall component). This
// system owns the cluster and the running game, and the running game owns
// everything inside its own group, which is freed when it ends.
// Input: pod presses use IWSDK PokeInteractable/RayInteractable. Games read
// fingertips from the SDK's own XROrigin.indexTipSpaces (controllers fall back
// to their ray origin in the SDK), converted into wall coordinates here.
import {
  createSystem, PokeInteractable, RayInteractable, Pressed, Hovered,
  Group, Mesh, MeshBasicMaterial, PlaneGeometry, Matrix4, Vector3,
} from '@iwsdk/core';
import { windowPod, outlinePod, homePod, holdRing, wallOutline } from './pods.js';
import { Wall } from '../wall/wall-state.js';
import { clusterLayout, homeTab } from '../wall/hex-layout.js';
import { canvasTex, createFx, disposeTree, sfx, clamp01, ease, easeOutBack, PENTA } from '../games/kit.js';
import { GAMES } from '../games/index.js';

const FACE_Z = .018;          // where games are drawn, just in front of the wall plane
const HOLD_HOME = 1.0;        // seconds to hold the home tab
const TAB_R = .065;           // home tab radius
const TAB_NEAR = .2;          // a hand this close slides the tab out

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
    this.layoutKey = '';
    this.pods = [];           // game pods: {entity, volume, art, glow, live, game, slot, ...}
    this.outlines = [];       // empty slots: {root, ring, halo, slot, wobble}
    this.outlineGroup = null;
    this.home = null;         // home tab: {entity, volume, art, glow, ring, hold, out}
    this.frame = null;        // outline of the wall the adult set
    this.touching = new Set(); // outlines a fingertip is in, for the boop
    this.portalBg = this.makePortal();
    this.current = null;      // running game {def, group, fx, inst}
    this.phase = 'menu';      // menu | closing | playing | opening
    this.phaseT = 0; this.launch = null;
    this.inv = new Matrix4(); this.tip = new Vector3();
    this.last = { left: null, right: null };
    this.touches = []; this.hands = []; this.lastGrip = { left: null, right: null };
    this.time = 0; this.boops = 0;
    if (import.meta.env.DEV) window.__play = () => ({
      phase: this.phase, game: this.current?.def.id ?? null,
      hexes: this.pods.map(h => ({ id: h.game.id, position: h.volume.getWorldPosition(new Vector3()).toArray(), visible: h.volume.visible })),
      outlines: this.outlines.map(o => o.root.getWorldPosition(new Vector3()).toArray()),
      home: this.home && { position: this.home.volume.getWorldPosition(new Vector3()).toArray(), visible: this.home.volume.visible, hold: this.home.hold, out: this.home.out },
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
      return { ...p, entity, cell: slot, wasPressed: true, push: 0, k: 1, delay: 0 };
    });
    this.outlineGroup = new Group(); this.honey.add(this.outlineGroup);
    this.outlines = L.outlines.map(slot => { const o = outlinePod(slot); this.outlineGroup.add(o.root); return { ...o, cell: slot, k: 1, delay: 0, wobble: 0, wobbleT: 0 }; });
    if (!this.home) {
      const hp = homePod(TAB_R);
      const ring = new Mesh(holdRing(TAB_R, 0), new MeshBasicMaterial({ color: 0xffa040, transparent: true, toneMapped: false }));
      ring.position.z = hp.depth + .002; hp.art.add(ring);
      const entity = this.world.createTransformEntity(hp.volume, { parent: this.rootEntity, persistent: true }).addComponent(PokeInteractable).addComponent(RayInteractable);
      this.home = { ...hp, entity, ring, hold: 0, fill: 0, out: 0, show: 0 };
    }
  }

  // The portal: the opened pod's world grows out of it to fill the wall, then
  // the game's own picture takes over.
  makePortal() {
    const m = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ color: 0x1a1446, toneMapped: false }));
    m.position.z = FACE_Z - .004; m.visible = false; this.root.add(m);
    return m;
  }
  portalPicture(game) {
    const mat = this.portalBg.material;
    mat.map?.dispose();
    mat.map = game.preview?.back ? canvasTex(512, 512, (g, w, h) => game.preview.back(g, w, h)) : null;
    mat.color.set(mat.map ? 0xffffff : 0x1a1446); mat.needsUpdate = true;
  }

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
    this.launch = pod; this.phase = 'closing'; this.phaseT = 0;
    this.portalPicture(pod.game);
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
    sfx.tone({ type: 'triangle', f: 783.99, d: .12, peak: .12 }); sfx.tone({ type: 'triangle', f: 523.25, at: .08, d: .2, peak: .12 });
    this.endGame(); this.phase = 'opening'; this.phaseT = 0;
    this.setDelays(this.launch?.cell ?? { x: 0, y: 0 });
  }
  // Ripple: each pod waits by its distance from the opened one.
  setDelays(from) {
    let max = 0;
    for (const p of [...this.pods, ...this.outlines]) { p.delay = Math.hypot(p.cell.x - from.x, p.cell.y - from.y) * .3; max = Math.max(max, p.delay); }
    this.maxDelay = max;
  }

  // Opening a game: the other pods ripple away, the opened pod's world grows
  // out of it to fill the wall while the pod shrinks into it, and the home pod
  // moves down to the bottom of the play area. Going home plays it in reverse.
  animate(dt, width, height) {
    const t = this.phaseT, L = this.launch, md = this.maxDelay ?? 0;
    const closeEnd = Math.max(.9, .45 + md), openEnd = .55 + md + .35;
    let grow = 0;
    if (this.phase === 'closing') {
      grow = ease((t - .25) / .55);
      for (const p of [...this.pods, ...this.outlines]) p.k = p === L ? 1 - clamp01((t - .55) / .25) : 1 - clamp01((t - .1 - p.delay) / .25);
      if (t > closeEnd) { this.createGame(L.game, width, height); this.phase = 'playing'; this.phaseT = 0; this.home.hold = 0; }
    } else if (this.phase === 'opening') {
      grow = 1 - ease(t / .45);
      for (const p of [...this.pods, ...this.outlines]) p.k = p === L ? easeOutBack((t - .1) / .3) : easeOutBack((t - .3 - p.delay) / .35);
      if (t > openEnd) { this.phase = 'menu'; this.phaseT = 0; }
    } else if (this.phase === 'playing') {
      grow = 1;
      for (const p of [...this.pods, ...this.outlines]) p.k = 0;
    } else {
      for (const p of [...this.pods, ...this.outlines]) p.k = 1;
    }
    for (const p of this.pods) {
      p.volume.visible = p.k > .001;
      p.volume.scale.setScalar(Math.max(.001, p.k));
      if (p.volume.visible) p.live?.update(dt, this.time);
    }
    for (const o of this.outlines) {
      if (o.wobble > 0) { o.wobbleT += dt; o.wobble = Math.max(0, o.wobble - dt * 1.5); }
      const w = o.wobble * Math.sin(o.wobbleT * 20);
      o.root.visible = o.k > .001;
      o.root.scale.setScalar(Math.max(.001, o.k) * (1 + w * .06)); o.root.rotation.z = w * .1;
      o.halo.material.opacity = .18 + .08 * Math.sin(this.time * 1.7 + o.cell.x * 5) + o.wobble * .4;
    }
    // Portal: from the opened pod's size and place to the whole wall.
    const pb = this.portalBg, cx = L?.cell.x ?? 0, cy = L?.cell.y ?? 0, s0 = (L?.inner ?? .05) * 1.8;
    pb.visible = grow > .001 && this.phase !== 'menu';
    pb.position.x = cx * (1 - grow); pb.position.y = cy * (1 - grow);
    pb.scale.set(s0 + (width - s0) * grow, s0 * .87 + (height - s0 * .87) * grow, 1);
    if (this.frame) this.frame.line.material.opacity = this.phase === 'menu' ? .55 : .3;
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
      if (this.current || this.phase !== 'menu') { this.endGame(); this.phase = 'menu'; this.phaseT = 0; }
      for (const p of this.pods) p.volume.visible = false;
      if (this.home) this.home.volume.visible = false;
      if (this.frame) this.frame.group.visible = false;
      return;
    }
    this.buildCluster(width, height);
    this.frame.group.visible = true;
    if (!active) return; // tracking lost: freeze, show nothing
    // A game built for another wall size restarts at the new size.
    if (this.current && (Math.abs(this.current.w - width) > 1e-3 || Math.abs(this.current.h - height) > 1e-3)) { const def = this.current.def; this.endGame(); this.createGame(def, width, height); }
    this.root.updateMatrixWorld(true);
    const dt = Math.min(delta || .016, .05);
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

    // Home tab: beside the wall's right edge during a game. Tucked and dim
    // until a hand comes near, then it slides out; hold it to go back.
    const h = this.home, playing = this.phase === 'playing';
    const tab = homeTab(width, height, panel.position.y, TAB_R);
    const showTarget = playing || (this.phase === 'closing' && this.phaseT > .5) ? 1 : 0;
    h.show += (showTarget - h.show) * Math.min(1, dt * 8);
    h.volume.visible = h.show > .02;
    const tx = tab.x, near = [...this.touches.map(t => [t.x, t.y, t.d]), ...this.hands.map(g => [g.x, g.y, g.z])]
      .some(([x, y, z]) => Math.hypot(x - tx, y - tab.y, z - .05) < TAB_NEAR);
    const down = playing && h.entity.hasComponent(Pressed);
    h.out += (((near || down) && playing ? 1 : 0) - h.out) * Math.min(1, dt * 10);
    const k = h.out;
    h.volume.position.set(tx - TAB_R * .25 * (1 - k), tab.y, FACE_Z + h.depth - .01);
    h.volume.scale.setScalar(Math.max(.001, h.show * (.62 + .38 * k)));
    h.body.material.opacity = .5 + .5 * k; h.face.material.opacity = .35 + .65 * k;
    h.glow.material.opacity = (.12 + .3 * k + (down ? .3 : 0)) * h.show;
    h.hold = down ? h.hold + dt : Math.max(0, h.hold - dt * 3);
    h.art.position.z = h.artZ - (down ? .01 : 0);
    const fill = Math.round(clamp01(h.hold / HOLD_HOME) * 60);
    if (fill !== h.fill) { h.fill = fill; h.ring.geometry.dispose(); h.ring.geometry = holdRing(h.r, fill / 60); h.ring.visible = fill > 0; }
    if (playing && h.hold >= HOLD_HOME) { h.hold = 0; this.goHome(); }
    else if (playing && this.current) {
      // The tab sits outside the play area; a finger on it never plays the game.
      const hp = h.volume.position;
      const touches = this.touches.filter(t => Math.hypot(t.x - hp.x, t.y - hp.y) > h.r * 1.4);
      this.current.inst.update(dt, this.time, touches, this.hands);
      this.current.fx.update(dt);
    }
  }
}

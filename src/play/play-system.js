// What the locked wall does: an off-white honeycomb shelf of cubbies (see
// shelf.js). Game cubbies have clear glass, a toy inside and a rim glow;
// pressing one slides its glass up, dark portal space grows out of it and the
// game fills the wall while the other cubbies ripple away. During a game a
// home hex sits just below the middle of the wall; hold it for a second to
// bring the honeycomb back. Only things that can be pressed stand out.
// Ownership: WallSystem owns placement and lock state (Wall component). This
// system owns the honeycomb and the running game, and the running game owns
// everything inside its own group, which is freed when it ends.
// Input: hex presses use IWSDK PokeInteractable/RayInteractable. Games read
// fingertips from the SDK's own XROrigin.indexTipSpaces (controllers fall back
// to their ray origin in the SDK), converted into wall coordinates here.
import {
  createSystem, PokeInteractable, RayInteractable, Pressed, Hovered,
  Group, Mesh, CylinderGeometry, MeshBasicMaterial, MeshStandardMaterial, CircleGeometry, RingGeometry, PlaneGeometry,
  Matrix4, Vector3, AdditiveBlending,
} from '@iwsdk/core';
import { buildShelf, buildGameCubby, DEPTH } from './shelf.js';
import { Wall } from '../wall/wall-state.js';
import { hexLayout, pickGameCells, homeCell } from '../wall/hex-layout.js';
import { canvasTex, createFx, disposeTree, sfx, clamp01, ease, easeOutBack, PENTA } from '../games/kit.js';
import { GAMES } from '../games/index.js';

const FACE_Z = .018;          // front of the wall panel
const HOLD_HOME = 1.0;        // seconds to hold the home hex

function hexMesh(r, depth, material) {
  const geo = new CylinderGeometry(r, r, depth, 6).rotateX(Math.PI / 2).rotateZ(Math.PI / 6 * 0); // pointy top
  return new Mesh(geo, material);
}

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
    this.shelf = null;        // the honeycomb shelf (not pressable)
    this.gameHexes = [];      // game cubbies: {entity, mesh, toy, glow, shutter, portal, game, cell, ...}
    this.touching = new Set(); // empty cubbies a fingertip is in, for the boop
    this.portalBg = this.makePortal();
    this.current = null;      // running game {def, group, fx, inst}
    this.phase = 'menu';      // menu | closing | playing | opening
    this.phaseT = 0; this.launch = null;
    this.inv = new Matrix4(); this.tip = new Vector3();
    this.last = { left: null, right: null };
    this.touches = []; this.hands = []; this.lastGrip = { left: null, right: null };
    this.home = this.makeHome();
    this.time = 0;
    if (import.meta.env.DEV) window.__play = () => ({
      phase: this.phase, game: this.current?.def.id ?? null, hexes: this.gameHexes.map(h => ({ id: h.game.id, position: h.mesh.getWorldPosition(new Vector3()).toArray(), visible: h.mesh.visible })),
      home: { position: this.home.mesh.getWorldPosition(new Vector3()).toArray(), visible: this.home.mesh.visible, hold: this.home.hold },
      boops: this.boops ?? 0, state: this.current?.inst?.state ?? null, touches: this.touches, hands: this.hands,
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

  makeHome() {
    const mesh = new Group();
    const base = hexMesh(1, .03, new MeshStandardMaterial({ color: 0xf4efe6, roughness: .8 }));
    const icon = new Mesh(new CircleGeometry(.62, 32), new MeshBasicMaterial({ map: canvasTex(128, 128, g => {
      g.fillStyle = '#5b6b78'; g.beginPath(); g.moveTo(64, 22); g.lineTo(108, 62); g.lineTo(96, 62); g.lineTo(96, 104); g.lineTo(32, 104); g.lineTo(32, 62); g.lineTo(20, 62); g.closePath(); g.fill();
    }), transparent: true, toneMapped: false }));
    icon.position.z = .016;
    const ring = new Mesh(new RingGeometry(.78, .95, 6, 1, 0, Math.PI * 2), new MeshBasicMaterial({ color: 0xffb74d, transparent: true, toneMapped: false }));
    ring.position.z = .017; ring.rotation.z = Math.PI / 2;
    const glow = hexMesh(1.14, .004, new MeshBasicMaterial({ color: 0xffb74d, transparent: true, opacity: .45, blending: AdditiveBlending, depthWrite: false, toneMapped: false }));
    glow.position.z = -.014;
    mesh.add(glow, base, icon, ring);
    const entity = this.world.createTransformEntity(mesh, { parent: this.rootEntity, persistent: true }).addComponent(PokeInteractable).addComponent(RayInteractable);
    mesh.visible = false;
    return { mesh, entity, ring, glow, hold: 0 };
  }

  // Rebuild the shelf when the wall size changes.
  buildHoney(width, height) {
    const key = width.toFixed(3) + 'x' + height.toFixed(3);
    if (key === this.layoutKey) return;
    this.layoutKey = key;
    for (const h of this.gameHexes) h.entity.dispose();
    if (this.shelf) { this.honey.remove(this.shelf.group); disposeTree(this.shelf.group); }
    this.gameHexes = [];
    const { cells, radius } = hexLayout(width, height);
    this.radius = radius;
    const picks = pickGameCells(cells, GAMES.length);
    this.shelf = buildShelf(cells, picks, radius);
    this.honey.add(this.shelf.group);
    picks.forEach((cell, i) => this.gameHexes.push(this.gameHex(cell, GAMES[i], radius)));
    const hc = homeCell(width, height, radius);
    this.home.mesh.scale.set(hc.r, hc.r, 1); this.home.mesh.position.set(hc.x, hc.y, FACE_Z + .02);
  }

  gameHex(cell, game, radius) {
    const c = buildGameCubby(cell, game, radius);
    const entity = this.world.createTransformEntity(c.volume, { parent: this.honeyEntity, persistent: true }).addComponent(PokeInteractable).addComponent(RayInteractable);
    return { ...c, entity, mesh: c.volume, game, cell, wasPressed: true, push: 0, open: 0, k: 1, delay: 0 };
  }

  // The portal backdrop: dark space that grows out of the opened cubby and
  // fills the wall behind the game, then shrinks back into it.
  makePortal() {
    const tex = canvasTex(256, 256, (g, w, h) => {
      const gr = g.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w * .7);
      gr.addColorStop(0, '#2a2160'); gr.addColorStop(1, '#0c0a22');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    });
    const m = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: tex, toneMapped: false }));
    m.position.z = FACE_Z - .003; m.visible = false; this.root.add(m);
    return m;
  }

  // Opening a game: glass slides up, the cubby goes dark, portal space grows
  // out of it to fill the wall, and the other cubbies ripple away. Closing
  // plays the same in reverse.
  animateShelf(dt, width, height) {
    const t = this.phaseT, L = this.launch, md = this.maxDelay ?? 0;
    let open = 0, grow = 0;
    const closeEnd = .75 + Math.max(md, .1), openEnd = .55 + md + .3;
    if (this.phase === 'closing') {
      open = clamp01(t / .25); grow = ease((t - .3) / .45);
      for (const p of this.shelf.parts) p.k = 1 - clamp01((t - .2 - p.delay) / .25);
      for (const h of this.gameHexes) h.k = h === L ? 1 : 1 - clamp01((t - .2 - h.delay) / .25);
      if (t > closeEnd) { this.createGame(L.game, width, height); this.phase = 'playing'; this.phaseT = 0; this.home.hold = 0; }
    } else if (this.phase === 'opening') {
      grow = 1 - ease(t / .4); open = 1 - clamp01((t - openEnd + .3) / .3);
      for (const p of this.shelf.parts) p.k = easeOutBack((t - .25 - p.delay) / .3);
      for (const h of this.gameHexes) h.k = h === L ? 1 : easeOutBack((t - .25 - h.delay) / .3);
      if (t > openEnd) { this.phase = 'menu'; this.phaseT = 0; }
    } else if (this.phase === 'playing') {
      grow = 1; open = 1;
      for (const p of this.shelf.parts) p.k = 0;
      for (const h of this.gameHexes) h.k = 0;
    } else {
      for (const p of this.shelf.parts) p.k = 1;
      for (const h of this.gameHexes) h.k = 1;
    }
    this.shelf.update(dt);
    for (const h of this.gameHexes) {
      h.open = h === L ? open : 0;
      h.mesh.visible = h.k > .001;
      h.mesh.scale.setScalar(Math.max(.001, h.k));
      // Glass slides up into the top of the cubby and thins out as it goes.
      const o = ease(h.open);
      h.shutter.position.y = h.inner * .9 * o; h.shutter.scale.y = Math.max(.001, 1 - o);
      h.shutter.visible = o < .999;
      h.portal.material.opacity = .92 * o;
    }
    // Portal space: from the opened cubby's size and place to the whole wall.
    const pb = this.portalBg, cx = L?.cell.x ?? 0, cy = L?.cell.y ?? 0, s0 = (L?.inner ?? .05) * 1.7;
    pb.visible = grow > .001;
    pb.position.x = cx * (1 - grow); pb.position.y = cy * (1 - grow);
    pb.scale.set(s0 + (width - s0) * grow, s0 + (height - s0) * grow, 1);
  }

  // Touching an empty cubby gives a soft boop and a wobble; nothing starts.
  boop() {
    if (this.phase !== 'menu') { this.touching.clear(); return; }
    const now = new Set(), reach = DEPTH - FACE_Z + .015, r = this.shelf.inner;
    for (const t of this.touches) {
      if (t.d > reach || t.d < -.06) continue;
      for (const p of this.shelf.parts) {
        if (p.game || Math.hypot(t.x - p.cell.x, t.y - p.cell.y) > r) continue;
        now.add(p);
        if (!this.touching.has(p)) {
          p.wobble = 1; p.wobbleT = 0; this.boops = (this.boops ?? 0) + 1;
          sfx.tone({ type: 'sine', f: PENTA[(p.cell.row * 2 + p.cell.col) % 7] / 2, f2: PENTA[(p.cell.row * 2 + p.cell.col) % 7] / 2 * 1.06, d: .18, peak: .07 });
        }
      }
    }
    this.touching = now;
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

  startGame(hex) {
    sfx.tone({ type: 'triangle', f: 523.25, d: .12, peak: .12 }); sfx.tone({ type: 'triangle', f: 783.99, at: .08, d: .2, peak: .12 });
    this.launch = hex; this.phase = 'closing'; this.phaseT = 0;
    this.setDelays(hex.cell);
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
  // Ripple: each cubby waits by its distance from the opened one.
  setDelays(from) {
    let max = 0;
    const d = c => Math.hypot(c.x - from.x, c.y - from.y) * .35;
    for (const p of this.shelf.parts) { p.delay = d(p.cell); max = Math.max(max, p.delay); }
    for (const h of this.gameHexes) h.delay = d(h.cell);
    this.maxDelay = max;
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
      // Unlocking for setup ends any game and resets to the honeycomb.
      if (this.current || this.phase !== 'menu') { this.endGame(); this.phase = 'menu'; this.phaseT = 0; }
      for (const h of this.gameHexes) h.mesh.visible = false;
      this.home.mesh.visible = false;
      return;
    }
    this.buildHoney(width, height);
    if (!active) return; // tracking lost: freeze, show nothing
    // A game built for another wall size restarts at the new size.
    if (this.current && (Math.abs(this.current.w - width) > 1e-3 || Math.abs(this.current.h - height) > 1e-3)) { const def = this.current.def; this.endGame(); this.createGame(def, width, height); }
    this.root.updateMatrixWorld(true);
    const dt = Math.min(delta || .016, .05);
    this.time += dt;
    this.readTouches(width, height, dt);
    this.phaseT += dt;

    this.animateShelf(dt, width, height);
    this.boop();

    // Game cubbies: press to play. Gentle rim-glow pulse, toy sinks when pressed.
    for (const h of this.gameHexes) {
      const down = h.entity.hasComponent(Pressed), hover = h.entity.hasComponent(Hovered);
      if (this.phase === 'menu' && down && !h.wasPressed) this.startGame(h);
      h.wasPressed = down;
      h.push += ((down ? 1 : 0) - h.push) * Math.min(1, dt * (down ? 28 : 14));
      h.toy.position.z = .018 - (DEPTH - .01) - .008 * h.push;
      h.glow.material.opacity = (.4 + .2 * Math.sin(this.time * 2.4 + h.cell.x * 4) + (hover ? .35 : 0)) * (1 - h.open);
    }

    // Home hex: hold to go back to the honeycomb.
    const playing = this.phase === 'playing';
    this.home.mesh.visible = playing;
    if (playing) {
      const down = this.home.entity.hasComponent(Pressed);
      this.home.glow.material.opacity = .3 + .15 * Math.sin(this.time * 2.4) + (down ? .3 : 0);
      this.home.hold = down ? this.home.hold + dt : Math.max(0, this.home.hold - dt * 3);
      const fill = Math.round(clamp01(this.home.hold / HOLD_HOME) * 60);
      if (fill !== this.home.fill) {
        this.home.fill = fill;
        this.home.ring.geometry.dispose();
        this.home.ring.geometry = new RingGeometry(.78, .95, 6, 1, 0, Math.max(.001, Math.PI * 2 * fill / 60));
      }
      if (this.home.hold >= HOLD_HOME) { this.home.hold = 0; this.goHome(); }
      else if (this.current) {
        // The home hex sits below the play area; a finger on it never plays the game.
        const hc = this.home.mesh.position, r = this.home.mesh.scale.x;
        const touches = this.touches.filter(t => Math.hypot(t.x - hc.x, t.y - hc.y) > r * 1.1);
        this.current.inst.update(dt, this.time, touches, this.hands);
        this.current.fx.update(dt);
      }
    }
  }
}

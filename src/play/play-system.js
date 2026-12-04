// What the locked wall does: a flat honeycomb pattern with raised, glowing game
// hexes. Pressing one starts its game, which fills the wall. During a game a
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
  Matrix4, Vector3, Color, AdditiveBlending,
} from '@iwsdk/core';
import { Wall } from '../wall/wall-state.js';
import { hexLayout, pickGameCells, homeCell } from '../wall/hex-layout.js';
import { canvasTex, createFx, disposeTree, sfx, clamp01, easeOutBack } from '../games/kit.js';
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
    this.cells = [];          // game hexes, for the ripple animation
    this.pattern = null;      // flat honeycomb drawn on the wall (not pressable)
    this.gameHexes = [];      // {entity, mesh, cap, glow, game, cell, wasPressed, push}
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
      state: this.current?.inst?.state ?? null, touches: this.touches, hands: this.hands,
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

  // Rebuild the honeycomb when the wall size changes.
  buildHoney(width, height) {
    const key = width.toFixed(3) + 'x' + height.toFixed(3);
    if (key === this.layoutKey) return;
    this.layoutKey = key;
    for (const h of this.gameHexes) h.entity.dispose();
    if (this.pattern) { this.honey.remove(this.pattern); disposeTree(this.pattern); }
    this.cells = []; this.gameHexes = [];
    const { cells, radius } = hexLayout(width, height);
    this.radius = radius;
    this.pattern = this.honeyPattern(width, height, cells);
    this.honey.add(this.pattern);
    const picks = pickGameCells(cells, GAMES.length);
    picks.forEach((cell, i) => this.gameHexes.push(this.gameHex(cell, GAMES[i])));
    const hc = homeCell(width, height, radius);
    this.home.mesh.scale.set(hc.r, hc.r, 1); this.home.mesh.position.set(hc.x, hc.y, FACE_Z + .02);
  }

  // The honeycomb as a flat, faint pattern on the wall face, so the hexes that
  // do nothing never look like buttons.
  honeyPattern(width, height, cells) {
    const px = 1024 / width;
    const tex = canvasTex(1024, Math.round(height * px), (g, w, h) => {
      g.lineWidth = 3; g.strokeStyle = 'rgba(214,246,240,.16)'; g.fillStyle = 'rgba(214,246,240,.045)';
      for (const c of cells) {
        g.beginPath();
        for (let k = 0; k < 6; k++) { const a = Math.PI / 2 + k * Math.PI / 3; g.lineTo(w / 2 + (c.x + Math.cos(a) * c.r) * px, h / 2 - (c.y + Math.sin(a) * c.r) * px); }
        g.closePath(); g.fill(); g.stroke();
      }
    });
    const m = new Mesh(new PlaneGeometry(width, height), new MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }));
    m.position.z = FACE_Z + .001;
    return m;
  }

  gameHex(cell, game) {
    // Fixed press volume (the SDK target) with a cap that sinks when pressed.
    const mesh = hexMesh(cell.r, .05, new MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    const glow = hexMesh(cell.r * 1.12, .004, new MeshBasicMaterial({ color: game.color, transparent: true, opacity: .5, blending: AdditiveBlending, depthWrite: false, toneMapped: false }));
    glow.position.z = -.014;
    const cap = hexMesh(cell.r * .94, .03, new MeshStandardMaterial({ color: 0xfbf8f2, roughness: .7 }));
    const face = new Mesh(new CircleGeometry(cell.r * .72, 40), new MeshBasicMaterial({ map: canvasTex(256, 256, (g, w, h) => game.icon(g, w, h)), transparent: true, toneMapped: false }));
    face.position.z = .0155; cap.add(face);
    mesh.add(glow, cap);
    mesh.position.set(cell.x, cell.y, FACE_Z + .025);
    const entity = this.world.createTransformEntity(mesh, { parent: this.honeyEntity, persistent: true }).addComponent(PokeInteractable).addComponent(RayInteractable);
    const hex = { entity, mesh, cap, glow, game, cell, wasPressed: true, push: 0, delay: 0 };
    this.cells.push({ mesh, cell, delay: 0 });
    return hex;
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
    for (const c of this.cells) c.delay = Math.hypot(c.cell.x - hex.cell.x, c.cell.y - hex.cell.y) * .6;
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
    for (const c of this.cells) c.delay = Math.hypot(c.cell.x - (this.launch?.cell.x ?? 0), c.cell.y - (this.launch?.cell.y ?? 0)) * .6;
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

    // Honeycomb: ripple away from the pressed hex, or back again.
    const showMenu = this.phase === 'menu' || this.phase === 'opening' || this.phase === 'closing';
    for (const c of this.cells) {
      let k = 1;
      if (this.phase === 'closing') k = 1 - clamp01((this.phaseT - c.delay * .5) / .25);
      else if (this.phase === 'opening') k = easeOutBack(clamp01((this.phaseT - c.delay * .5) / .3));
      else if (this.phase === 'playing') k = 0;
      c.mesh.visible = k > .001 && showMenu;
      c.mesh.scale.setScalar(Math.max(.001, k));
    }
    if (this.pattern) {
      const k = this.phase === 'menu' ? 1 : this.phase === 'closing' ? 1 - clamp01(this.phaseT / .35) : this.phase === 'opening' ? clamp01(this.phaseT / .45) : 0;
      this.pattern.visible = k > .001; this.pattern.material.opacity = k;
    }
    if (this.phase === 'closing' && this.phaseT > .25 + .6 * .5 * 1.2) {
      this.createGame(this.launch.game, width, height); this.phase = 'playing'; this.phaseT = 0; this.home.hold = 0;
    }
    if (this.phase === 'opening' && this.phaseT > .3 + .6 * .5 * 1.2) { this.phase = 'menu'; this.phaseT = 0; }

    // Game hexes: press to play. Gentle rim-glow pulse, cap sinks when pressed.
    for (const h of this.gameHexes) {
      const down = h.entity.hasComponent(Pressed), hover = h.entity.hasComponent(Hovered);
      if (this.phase === 'menu' && down && !h.wasPressed) this.startGame(h);
      h.wasPressed = down;
      h.push += ((down ? 1 : 0) - h.push) * Math.min(1, dt * (down ? 28 : 14));
      h.cap.position.z = -.018 * h.push;
      h.glow.material.opacity = .35 + .25 * Math.sin(this.time * 2.4 + h.cell.x * 4) + (hover ? .3 : 0);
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

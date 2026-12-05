// Throw! (ported from vrtest power-wall.html; rebuilt on the SDK, rounds 1-2).
// Like the ball walls at play centres, with origami. Reach into the reactor
// for the balls; from then on a ball waits on one open palm (the hand that
// threw last), the other hand stays free to pick balls up off the floor.
// Close your hand round it (or pinch, or hold the controller trigger), swing
// and open your hand to throw. Open slowly and the ball stays in your hand.
// Paper toys sit on the wall: cranes flap, frogs hop, boats rock, planes and
// fish glide. A ball always bursts into paint on the wall (splash.js: flash,
// splat, droplets, drips; the wall keeps the paint) and only bounces on the
// floor. A hit paints the paper, it wobbles and flutters down. Gold ones are worth 3. Paper planes also
// fly out of the wall into the room (3 each). Rounds last two minutes (the
// clock starts at your first throw); a board over the wall shows the count
// and the time; at the end every toy left is painted in a finale and the
// board shows your best. Throw a ball at the wall (or touch the board) to go again.
//
// Hold and throw (round 1, Kas 21:34 "doesn't feel like part of my hand"):
// - The ball sits in front of your palm (SDK hand joints via hands[i].shape)
//   and is drawn where your hand is this frame.
// - Flight, bounces and rolling are the SDK's Havok physics: on release the
//   ball becomes a dynamic PhysicsBody with the hand's velocity, estimated as
//   the SDK PhysicsSystem does for its own grabs (50 ms smoothing, 10 m/s
//   cap); the fastest of the last 0.1 s, because tracking sees a hand open a
//   few frames late. The wall face and the floor are static bodies.
// - Custom on purpose: the SDK grab holds only on pinch/squeeze inside its
//   7 cm sphere and its release path runs only for its own grabs; a ball on
//   the palm that goes on a closing hand is ours. IWSDK 1.2.0 has no contact
//   events, so hits are tested here.
// - Aim help: only a nudge for near misses (within 15 cm, 35 %).
// Coordinates: the game group's (wall) frame, z out of the wall, -y down (the
// wall is always upright). `free` is an unclipped group in the same frame for
// what leaves the wall window (held balls, falling paper, room planes, the
// board). Thrown balls are top-level ECS entities in world space, as bodies are.
import {
  Group, Mesh, PlaneGeometry, SphereGeometry, MeshBasicMaterial, MeshStandardMaterial, CanvasTexture, SRGBColorSpace,
  Vector3, Quaternion, Matrix4, Object3D, Color,
  PhysicsBody, PhysicsShape, PhysicsManipulation, PhysicsState, PhysicsShapeType,
} from '@iwsdk/core';
import { rand, pick, clamp01, easeOutBack, glowPlane, sfx, createFx, textures, PENTA, RAINBOW } from '../kit.js';
import { make as makeOrigami, PAPER, KINDS } from './origami.js';
import { createSplash, splatCanvases } from './splash.js';
import { createTears } from './tear.js';
import { createDragon } from './dragon.js';

const BALL_COLS = [0xff4081, 0x00e5ff, 0xffc400, 0x76ff03, 0xd500f9, 0xff7a1a];
const BALL_R = .034;
const GRAV_FACTOR = .6;
const G = 9.81 * GRAV_FACTOR;
const SMOOTH = .05, PEAK_WINDOW = .1, MAX_SPEED = 10, MIN_THROW = .7;
const FIT_WINDOW = .07, SAMPLE_KEEP = .15, THROW_BOOST = 1.12;
const GRIP_ON = .6, GRIP_OFF = .38;
const NUDGE_R = .15, NUDGE_K = .35;
const REFILL = .45;        // seconds before the next ball appears on a palm
const MAX_FLYING = 14, LIFE = 8, REST = 1.5;
const ROUND_T = 120;
const BEST_KEY = 'playwall.throw.best';
const STREAK_GAP = 4.5;          // seconds between hits that keep a streak going
const DRAGON_AT = [28, 78];      // seconds into a round when the paper dragon comes
const AREA = { giant: .17, bomb: .28 };   // special balls hit every toy this close

// paint splats (white shapes from splash.js), tinted when used
function splatTexture(i) {
  const t = new CanvasTexture(splatCanvases()[i % 4]); t.colorSpace = SRGBColorSpace; return t;
}

export default {
  create({ PW, PH, group, world, head = null }) {
    // ---- frames: wall <-> world ----
    // These follow the wall: when the headset is taken off and put back on (or
    // the room is re-centred) the wall's anchor moves the wall in the world,
    // and syncFrame() moves everything that lives in world space with it.
    // (Round 3A bug: before, they were read once, so after a pause the ball
    // was drawn away from the palm, sometimes near the head.)
    group.updateWorldMatrix(true, false);
    const toWorld = new Matrix4().copy(group.matrixWorld), toWall = toWorld.clone().invert();
    const wallPos = new Vector3(), wallQ = new Quaternion(), wallQInv = new Quaternion();
    let floorY = 0;                      // the real floor, in wall coordinates
    function readFrame() {
      toWall.copy(toWorld).invert();
      toWorld.decompose(wallPos, wallQ, new Vector3());
      wallQInv.copy(wallQ).invert();
      floorY = -wallPos.y;
    }
    readFrame();
    const _v = new Vector3(), _w = new Vector3(), tmp = new Vector3();

    // `free`: unclipped, in wall coordinates
    const free = new Group();
    const freeEntity = world ? world.createTransformEntity(free) : null;
    if (!freeEntity) group.add(free);
    else { free.position.copy(wallPos); free.quaternion.copy(wallQ); }
    const fx = createFx(free);
    // called every frame: has the wall moved in the world?
    function syncFrame() {
      group.updateWorldMatrix(true, false);
      const a = group.matrixWorld.elements, b = toWorld.elements;
      let moved = false;
      for (let i = 0; i < 16; i++) if (Math.abs(a[i] - b[i]) > 1e-4) { moved = true; break; }
      if (!moved) return false;
      toWorld.copy(group.matrixWorld); readFrame();
      if (freeEntity) { free.position.copy(wallPos); free.quaternion.copy(wallQ); }
      makeStatics();
      return true;
    }

    // ---- the wall: a sheet of white paper that keeps the paint (round 3B;
    // was night blue). Toys tear their way out of it (tear.js). ----
    const PX = 1024, PY = Math.round(PX * PH / PW);
    const wallCanvas = document.createElement('canvas'); wallCanvas.width = PX; wallCanvas.height = PY;
    const wg = wallCanvas.getContext('2d');
    const wallTex = new CanvasTexture(wallCanvas); wallTex.colorSpace = SRGBColorSpace;
    const backdrop = new Mesh(new PlaneGeometry(PW, PH), new MeshBasicMaterial({ map: wallTex, toneMapped: false }));
    backdrop.position.z = .001; group.add(backdrop);
    function drawWall() {
      // warm white paper, a touch darker towards the edges
      const gr = wg.createRadialGradient(PX / 2, PY * .45, 40, PX / 2, PY / 2, PX * .75);
      gr.addColorStop(0, '#fffaf0'); gr.addColorStop(1, '#eee3cf'); wg.fillStyle = gr; wg.fillRect(0, 0, PX, PY);
      // paper fibres and grain
      for (let i = 0; i < 1400; i++) {
        const x = rand(0, PX), y = rand(0, PY), a = rand(0, Math.PI), l = rand(3, 14);
        wg.strokeStyle = `rgba(${Math.random() < .5 ? '150,120,80' : '255,255,255'},${rand(.04, .1)})`; wg.lineWidth = rand(.6, 1.4);
        wg.beginPath(); wg.moveTo(x, y); wg.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); wg.stroke();
      }
      for (let i = 0; i < 2500; i++) { wg.fillStyle = `rgba(120,90,50,${rand(.02, .06)})`; wg.fillRect(rand(0, PX), rand(0, PY), 1.5, 1.5); }
      // two soft fold creases, as if the sheet was folded once
      for (const [x0, y0, x1, y1] of [[PX * .5, 0, PX * .5, PY], [0, PY * .5, PX, PY * .5]]) {
        wg.strokeStyle = 'rgba(140,110,70,0.08)'; wg.lineWidth = 3; wg.beginPath(); wg.moveTo(x0, y0); wg.lineTo(x1, y1); wg.stroke();
        wg.strokeStyle = 'rgba(255,255,255,0.5)'; wg.lineWidth = 1.5; wg.beginPath(); wg.moveTo(x0 + 2, y0 + 2); wg.lineTo(x1 + 2, y1 + 2); wg.stroke();
      }
      wallTex.needsUpdate = true;
    }
    drawWall();
    // a mended tear: a faint jagged line where the paper closed
    function paintScar(x, y, rim) {
      const k = PX / PW, cx = (x / PW + .5) * PX, cy = (.5 - y / PH) * PY;
      wg.strokeStyle = 'rgba(120,90,50,0.22)'; wg.lineWidth = 1.6; wg.lineJoin = 'round';
      wg.beginPath(); rim.forEach(([px, py], i) => { const X = cx + px * k * .55, Y = cy - py * k * .55; if (i) wg.lineTo(X, Y); else wg.moveTo(X, Y); }); wg.closePath(); wg.stroke();
      wallTex.needsUpdate = true;
    }
    const tears = createTears(group, paintScar);
    const dragon = createDragon({ group, tears, PW, PH });
    const tint = document.createElement('canvas'); tint.width = tint.height = 128;
    const tg2 = tint.getContext('2d');
    const inWall = (x, y) => Math.abs(x) < PW / 2 && Math.abs(y) < PH / 2;
    const css = c => '#' + new Color(c).getHexString();
    // a splat of paint baked into the wall at (x, y): sx, sy its size in metres, rot its turn, shape 0-3
    function paintSplat(x, y, color, sx, sy, rot, shape) {
      if (!inWall(x, y)) return false;
      tg2.globalCompositeOperation = 'source-over'; tg2.clearRect(0, 0, 128, 128);
      tg2.drawImage(splatCanvases()[shape % 4], 0, 0);
      tg2.globalCompositeOperation = 'source-in'; tg2.fillStyle = css(color); tg2.fillRect(0, 0, 128, 128);
      const px = (x / PW + .5) * PX, py = (.5 - y / PH) * PY, k = PX / PW;
      wg.save(); wg.translate(px, py); wg.rotate(-rot); wg.drawImage(tint, -sx * k / 2, -sy * k / 2, sx * k, sy * k); wg.restore();
      wallTex.needsUpdate = true;
      return true;
    }
    function paintDot(x, y, color, r) {
      const k = PX / PW; wg.fillStyle = css(color);
      wg.beginPath(); wg.arc((x / PW + .5) * PX, (.5 - y / PH) * PY, Math.max(1, r * k), 0, Math.PI * 2); wg.fill();
      wallTex.needsUpdate = true;
    }
    function paintDrip(x, y0, y1, color, w) {
      const k = PX / PW, px = (x / PW + .5) * PX, p0 = (.5 - y0 / PH) * PY, p1 = (.5 - y1 / PH) * PY;
      wg.strokeStyle = css(color); wg.lineCap = 'round'; wg.lineWidth = Math.max(2, w * k * .45);
      wg.beginPath(); wg.moveTo(px, p0); wg.lineTo(px, p1); wg.stroke();
      wg.fillStyle = css(color); wg.beginPath(); wg.arc(px, p1, Math.max(2, w * k * .38), 0, Math.PI * 2); wg.fill();
      wallTex.needsUpdate = true;
    }

    // ---- static colliders: the wall face (bigger than the wall: it is a real wall) and the floor ----
    const statics = [];
    function staticBox(pos, quat, dims, restitution) {
      const o = new Object3D(); o.position.copy(pos); o.quaternion.copy(quat);
      const e = world.createTransformEntity(o);
      e.addComponent(PhysicsShape, { shape: PhysicsShapeType.Box, dimensions: dims, restitution, friction: .6 });
      e.addComponent(PhysicsBody, { state: PhysicsState.Static });
      statics.push(e);
    }
    function makeStatics() {
      if (!world) return;
      for (const e of statics) { try { e.dispose({ disposeResources: false }); } catch { /* gone */ } }
      statics.length = 0;
      const c = new Vector3(0, 0, 1.2).applyMatrix4(toWorld);
      staticBox(new Vector3(c.x, -.05, c.z), new Quaternion(), [8, .1, 8], .5);
    }
    makeStatics();
    const splash = createSplash({ parent: free, paint: paintSplat, dot: paintDot, drip: paintDrip, inside: inWall, floor: () => floorY });

    // ---- the round and the board ----
    const round = { t: ROUND_T, started: false, over: false, overT: 0, count: 0, best: 0, pulse: 0, lastTick: 99, newBest: false, shown: '', finale: [], throws: 0, streak: 0, streakT: 0, mult: 1, dragonI: 0, hideT: 6 };
    try { round.best = +window.localStorage.getItem(BEST_KEY) || 0; } catch { /* no storage */ }
    const progress = () => round.started ? clamp01(1 - round.t / ROUND_T) : 0;
    const boardCanvas = document.createElement('canvas'); boardCanvas.width = 512; boardCanvas.height = 256;
    const boardTex = new CanvasTexture(boardCanvas); boardTex.colorSpace = SRGBColorSpace;
    const BW = .3, BH = .15;
    const board = new Mesh(new PlaneGeometry(BW, BH), new MeshBasicMaterial({ map: boardTex, transparent: true, depthWrite: false, toneMapped: false }));
    const boardPos = new Vector3(0, PH / 2 + BH / 2 + .03, .02);
    board.position.copy(boardPos); board.renderOrder = 9; free.add(board);
    function drawBoard() {
      const left = Math.max(0, Math.ceil(round.t));
      const key = `${round.count}|${left}|${round.over}|${round.best}|${round.started}|${round.newBest}|${round.mult}`;
      if (key === round.shown) return;
      round.shown = key;
      const g = boardCanvas.getContext('2d'), W = 512, H = 256;
      g.clearRect(0, 0, W, H);
      // a folded paper tag
      g.fillStyle = 'rgba(255,248,236,0.94)';
      g.beginPath(); g.moveTo(24, 16); g.lineTo(W - 24, 16); g.lineTo(W - 8, H / 2); g.lineTo(W - 24, H - 16); g.lineTo(24, H - 16); g.lineTo(8, H / 2); g.closePath(); g.fill();
      g.fillStyle = 'rgba(0,0,0,0.05)'; g.fillRect(W / 2, 16, W / 2 - 24, H - 32);
      // time: a bar that runs down (pink for the last 15 s)
      const k = round.over ? 1 : round.t / ROUND_T;
      g.fillStyle = 'rgba(30,40,80,0.12)'; g.fillRect(48, H - 50, W - 96, 16);
      g.fillStyle = round.over ? '#ffb800' : round.t < 15 ? '#ff4f9a' : '#2bb3ff'; g.fillRect(48, H - 50, (W - 96) * k, 16);
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#ff3d00'; g.font = 'bold 128px system-ui, sans-serif'; g.fillText(String(round.count), round.over ? W * .32 : W / 2, 104);
      g.fillStyle = '#26305a'; g.font = 'bold 40px system-ui, sans-serif';
      if (round.over) {
        // the best so far, with a star; a round arrow: hit me to go again
        g.fillStyle = round.newBest ? '#ff3d00' : '#26305a';
        g.fillText(`★ ${round.best}`, W * .7, 64);
        g.strokeStyle = '#2bb3ff'; g.lineWidth = 12; g.lineCap = 'round';
        g.beginPath(); g.arc(W * .7, 142, 30, -Math.PI * .1, Math.PI * 1.5); g.stroke();
        g.fillStyle = '#2bb3ff'; g.beginPath(); g.moveTo(W * .7 + 4, 98); g.lineTo(W * .7 + 30, 112); g.lineTo(W * .7 + 4, 126); g.fill();
      } else {
        g.fillText(round.started ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : '2:00', W * .84, 56);
        // the streak: x2, x3, x4 in a pink burst
        if (round.mult > 1) {
          g.fillStyle = round.mult >= 4 ? '#b14dff' : round.mult >= 3 ? '#ff2f86' : '#ff6fae';
          g.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, r = i % 2 ? 40 : 54; g.lineTo(W * .15 + Math.cos(a) * r, 100 + Math.sin(a) * r); } g.closePath(); g.fill();
          g.fillStyle = '#fff'; g.font = 'bold 46px system-ui, sans-serif'; g.fillText(`x${round.mult}`, W * .15, 102);
        }
      }
      boardTex.needsUpdate = true;
    }

    // score pop-ups ("+1", "+3") rising from a hit
    const pops = [];
    function popup(pos, text, color) {
      const c = document.createElement('canvas'); c.width = 256; c.height = 64;
      const g = c.getContext('2d'); g.font = 'bold 54px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 8; g.strokeStyle = 'rgba(20,20,40,0.7)'; g.strokeText(text, 128, 34); g.fillStyle = '#' + new Color(color).getHexString(); g.fillText(text, 128, 34);
      const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace;
      const m = new Mesh(new PlaneGeometry(.2, .05), new MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false }));
      m.position.copy(pos); m.position.z += .05; m.renderOrder = 10; free.add(m);
      pops.push({ m, t: 0 });
    }
    // Streaks (round 3C): hits less than STREAK_GAP apart build a streak.
    // Each hit plays the next note of a rising tune; from 3 hits points count
    // x2, from 6 x3, from 10 x4; from 5 the balls come out rainbow. A pause
    // ends it with a soft falling note (misses don't).
    function streakHit(pos) {
      round.streak++; round.streakT = 0;
      const s = round.streak, m = s >= 10 ? 4 : s >= 6 ? 3 : s >= 3 ? 2 : 1;
      const f = PENTA[(s - 1) % PENTA.length] * (s > PENTA.length ? 2 : 1);
      sfx.tone({ type: 'triangle', f, at: .04, a: .005, d: .34, peak: .1 });
      sfx.tone({ type: 'sine', f: f * 2, at: .08, a: .005, d: .22, peak: .035 });
      if (m > round.mult) {
        // a new multiplier: a chord, confetti, a pop on the board
        [0, 2, 4].forEach((i, k) => sfx.tone({ type: 'triangle', f: f * [1, 1.25, 1.5][i / 2], at: .2 + k * .06, d: .4, peak: .07 }));
        fx.confetti(pos.clone(), 20 + 10 * m); fx.confetti(boardPos.clone(), 16);
      }
      round.mult = m;
      return m;
    }
    function score(n, pos, color) {
      if (round.over) return;
      const m = streakHit(pos), pts = n * m;
      round.count += pts; round.pulse = 1;
      popup(pos, m > 1 ? `+${pts}  x${m}` : `+${pts}`, n > 1 || m > 1 ? 0xffc400 : color);
    }

    // ---- paper toys on the wall ----
    const targets = [];
    function freeSpot() {
      const m = .1;
      for (let k = 0; k < 40; k++) {
        const x = rand(-PW / 2 + m, PW / 2 - m), y = rand(-PH / 2 + m, PH / 2 - m);
        if (targets.every(o => o.state === 'fall' || Math.hypot(o.x - x, o.y - y) > .24)) return [x, y];
      }
      return [rand(-PW / 2 + m, PW / 2 - m), rand(-PH / 2 + m, PH / 2 - m)];
    }
    let lastKind = null;
    function spawnTarget(force) {
      let kind = force ?? pick(KINDS); if (!force && kind === lastKind) kind = pick(KINDS); lastKind = kind;
      const p = progress(), gold = round.started && !round.over && Math.random() < .06 + .12 * p;
      const toy = makeOrigami(kind, pick(PAPER), gold);
      const holder = new Group(); holder.add(toy.root); group.add(holder);
      // a soft shadow on the paper, so the toy stands off the wall
      const shadow = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: textures().glow, color: 0x3a2a10, transparent: true, opacity: .28, depthWrite: false, toneMapped: false }));
      shadow.scale.setScalar(toy.r * 2.6); shadow.position.set(.008, -.012, -.001); shadow.renderOrder = 4; holder.add(shadow);
      const [x, y] = freeSpot();
      tears.tear(x, y, toy.r * .8, 1.1);
      const dir = Math.random() < .5 ? -1 : 1;
      const tg = { toy, holder, shadow, kind, gold, x, y, z: 0, state: 'in', t: 0, dir, vx: 0, hopT: rand(1, 2.5), hop: null, phase: rand(0, 6), splat: null, fall: null, spin: new Vector3() };
      if (kind === 'plane' || kind === 'fish') tg.vx = dir * rand(.05, .09);
      toy.root.scale.x = dir;   // facing its way
      targets.push(tg);
      holder.position.set(x, y, .002); holder.scale.setScalar(.001);
      return tg;
    }
    const wanted = () => (PW > 1.4 ? 4 : 3) + (round.started && !round.over ? Math.floor(2 * progress()) + (round.t < 20 ? 1 : 0) : 0);
    let respawn = 0;
    for (let i = 0; i < wanted(); i++) spawnTarget();

    // paint lands on a toy: the paper takes the colour, a splat sits on it
    function paintToy(tg, x, y, color) {
      const toy = tg.toy;
      toy.mat.color.copy(toy.paper).lerp(new Color(color), .72);
      toy.mat.emissive?.set(color).multiplyScalar(tg.gold ? .3 : .12);
      toy.edge.color.set(color).multiplyScalar(.5);
      const s = new Mesh(new PlaneGeometry(.075, .075), new MeshBasicMaterial({ map: splatTexture(Math.floor(rand(0, 4))), color, transparent: true, depthWrite: false, toneMapped: false }));
      const lx = (x - tg.x) * toy.root.scale.x;
      s.position.set(Math.max(-.05, Math.min(.05, lx)), Math.max(-.04, Math.min(.04, y - tg.y)), toy.top + .003);
      s.rotation.z = rand(0, Math.PI * 2); s.renderOrder = 6; s.scale.setScalar(.001);
      toy.root.add(s); tg.splat = s;
    }
    // speed: how fast the ball arrived; dx, dy: its way along the wall
    function hitTarget(tg, x, y, color, speed = 2, dx = 0, dy = 0) {
      tg.state = 'hit'; tg.t = 0; tg.react = null; tg.holder.rotation.x = 0;
      paintToy(tg, x, y, color);
      splash.splash(x, y, color, speed + .8, { dx, dy, big: 1.15 });
      const pos = new Vector3(tg.x, tg.y, .05);
      fx.burst(pos, { n: 12, colors: [0xfff4e2, 0xffffff, color], tex: 'square', speed: .6, up: .4, grav: 1.2, life: .9, size: .013, spin: 7 }); // paper bits
      fx.ripple(x, y, color, .26);
      score(tg.gold ? 3 : 1, pos, color);
      // a paper crunch and a rising chime (the splash brings the wet slap)
      sfx.noise({ type: 'bandpass', f: 3000, f2: 1200, q: 1.5, a: .002, d: .1, peak: .14, at: .02 });
      if (tg.gold) { fx.confetti(pos, 30); [7, 9].forEach((i, k) => sfx.tone({ type: 'triangle', f: PENTA[i], at: .25 + k * .06, d: .3, peak: .07 })); }
      respawn = Math.max(respawn, .6);
    }
    // a miss landing near toys: they react (flinch away, or wiggle at you)
    function tease(x, y) {
      for (const tg of targets) {
        if (tg.state !== 'idle' || tg.react) continue;
        const d = Math.hypot(tg.x - x, tg.y - y);
        if (d > .22) continue;
        const kind = Math.random() < .55 ? 'flinch' : 'taunt';
        tg.react = { kind, t: 0, ux: (tg.x - x) / (d || 1), uy: (tg.y - y) / (d || 1) };
        if (kind === 'taunt') [0, .2].forEach(at => sfx.tone({ type: 'square', f: 620, f2: 470, at: at + .1, a: .005, d: .1, peak: .025 }));  // nyeh-nyeh
        else sfx.tone({ type: 'sine', f: 900, f2: 1400, a: .003, d: .07, peak: .03 });  // eep
      }
    }
    // a toy leaves the wall: it flutters down to the floor (in `free`, unclipped)
    function dropToy(tg) {
      tg.state = 'fall'; tg.t = 0;
      tg.shadow.visible = false;
      free.add(tg.holder);
      tg.fall = { vy: .1, sway: rand(2.5, 4), amp: rand(.08, .16), x0: tg.x, landed: 0 };
      tg.spin.set(rand(-3, 3), rand(-4, 4), rand(-2, 2));
    }
    function freeTree(obj) {
      obj.removeFromParent();
      obj.traverse(o => { o.geometry?.dispose(); if (o.material) { o.material.map?.dispose(); o.material.dispose(); } });
    }
    function removeTarget(tg) { const i = targets.indexOf(tg); if (i >= 0) targets.splice(i, 1); freeTree(tg.holder); }
    function updateTargets(dt, t) {
      const live = clamp01(.25 + progress() * .9);
      for (const tg of targets.slice()) {
        tg.t += dt;
        const toy = tg.toy;
        toy.tick(dt, t + tg.phase, live);
        if (tg.state === 'in') {
          // climbing out of its tear: tipped back into the wall, it swings up and out
          const k = clamp01((tg.t - .14) / .45), e = easeOutBack(k);
          tg.holder.scale.setScalar(Math.max(.001, k > 0 ? .4 + .6 * e : .001));
          tg.holder.rotation.x = -1.3 * (1 - e);
          tg.holder.position.z = .002 + Math.sin(k * Math.PI) * .03;
          tg.shadow.material.opacity = .28 * k;
          if (k >= 1) { tg.state = 'idle'; tg.holder.rotation.x = 0; tg.holder.position.z = .002; }
        } else if (tg.state === 'idle') {
          // each kind moves its own way, livelier as the round goes on
          if (tg.vx) {
            tg.x += tg.vx * (1 + live) * dt;
            if (tg.kind === 'fish') tg.y += Math.cos(t * 1.7 + tg.phase) * .03 * dt;
            const lim = PW / 2 - .09;
            if (Math.abs(tg.x) > lim) { tg.x = Math.sign(tg.x) * lim; tg.vx = -tg.vx; tg.dir = -tg.dir; toy.root.scale.x = tg.dir; }
          }
          if (tg.kind === 'frog') {
            if (!tg.hop) {
              tg.hopT -= dt * (.6 + live);
              if (tg.hopT <= 0) {
                let tx = tg.x + rand(.1, .22) * (Math.random() < .5 ? -1 : 1), ty = tg.y + rand(-.08, .08);
                tx = Math.max(-PW / 2 + .09, Math.min(PW / 2 - .09, tx)); ty = Math.max(-PH / 2 + .08, Math.min(PH / 2 - .1, ty));
                tg.hop = { x0: tg.x, y0: tg.y, x1: tx, y1: ty, u: 0 }; tg.dir = tx > tg.x ? 1 : -1; toy.root.scale.x = tg.dir;
                sfx.tone({ type: 'sine', f: 300, f2: 520, a: .005, d: .1, peak: .025 });
              }
            } else {
              const H = tg.hop; H.u = Math.min(1, H.u + dt / .45);
              tg.x = H.x0 + (H.x1 - H.x0) * H.u; tg.y = H.y0 + (H.y1 - H.y0) * H.u + Math.sin(Math.PI * H.u) * .07;
              if (H.u >= 1) { tg.hop = null; tg.hopT = rand(1.2, 2.8); }
            }
          }
          if (tg.kind === 'crane') tg.y += Math.sin(t * 1.3 + tg.phase) * .012 * dt;
          if (tg.kind === 'boat') tg.x += Math.sin(t * .5 + tg.phase) * .02 * dt;
          tg.holder.scale.setScalar(1 + Math.sin(t * 3 + tg.phase) * .02 + (tg.gold ? .06 : 0));
          tg.holder.rotation.z = tg.gold ? Math.sin(t * 4) * .06 : 0;
          // cheeky (round 3C): a near miss makes it flinch away or wiggle at you
          const R = tg.react;
          if (R) {
            R.t += dt;
            if (R.kind === 'flinch') {
              const k = clamp01(R.t / .25);
              if (k < 1) { tg.x += R.ux * .07 * dt / .25; tg.y += R.uy * .07 * dt / .25 + Math.sin(k * Math.PI) * .002; }
              tg.holder.rotation.z = Math.sin(R.t * 60) * .18 * (1 - clamp01(R.t / .5));
              if (R.t > .5) tg.react = null;
            } else {
              tg.holder.rotation.z = Math.sin(R.t * 16) * .35 * (1 - clamp01((R.t - .6) / .3));
              tg.holder.scale.y *= 1 + Math.abs(Math.sin(R.t * 16)) * .12;
              if (R.t > .9) tg.react = null;
            }
            tg.x = Math.max(-PW / 2 + .09, Math.min(PW / 2 - .09, tg.x)); tg.y = Math.max(-PH / 2 + .08, Math.min(PH / 2 - .1, tg.y));
          }
          tg.holder.position.set(tg.x, tg.y, .002);
        } else if (tg.state === 'dive') {
          // peekaboo: it ducks back into the wall and tears out somewhere else
          const k = clamp01(tg.t / .35);
          tg.holder.rotation.x = -1.3 * k; tg.holder.scale.setScalar(Math.max(.001, 1 - .7 * k));
          tg.shadow.material.opacity = .28 * (1 - k);
          if (tg.t > .7) {
            const [x, y] = freeSpot(); tg.x = x; tg.y = y;
            tg.holder.position.set(x, y, .002); tg.holder.scale.setScalar(.001);
            tears.tear(x, y, tg.toy.r * .8, 1.1);
            tg.state = 'in'; tg.t = 0;
            sfx.tone({ type: 'square', f: 700, f2: 980, a: .005, d: .08, peak: .025, at: .3 });
          }
        } else if (tg.state === 'hit') {
          // the splat lands: squash and wobble
          const k = Math.min(1, tg.t / .35);
          tg.holder.scale.set(1 + .25 * Math.sin(k * Math.PI) * (1 - k), 1 - .2 * Math.sin(k * Math.PI) * (1 - k), 1);
          tg.holder.rotation.z = Math.sin(tg.t * 30) * .2 * (1 - k);
          if (tg.splat) tg.splat.scale.setScalar(Math.max(.001, Math.min(1, tg.t / .08)));
          if (k >= 1) dropToy(tg);
        } else if (tg.state === 'fall') {
          const F = tg.fall;
          if (tg.y > floorY + .03) {
            // paper flutters: it sways side to side and drifts out a little
            F.vy = Math.min(.45, F.vy + dt * .9);
            tg.y -= F.vy * dt;
            tg.x = F.x0 + Math.sin(tg.t * F.sway) * F.amp;
            tg.z = Math.min(.35, tg.z + dt * .12);
            tg.holder.rotation.x += tg.spin.x * dt * .4; tg.holder.rotation.z = Math.sin(tg.t * F.sway) * .7;
          } else {
            tg.y = floorY + .01; F.landed += dt;
            tg.holder.rotation.x += (-Math.PI / 2 - tg.holder.rotation.x) * Math.min(1, dt * 8);
            if (F.landed > 1.2) tg.holder.scale.setScalar(Math.max(.001, 1 - (F.landed - 1.2) / .4));
            if (F.landed > 1.6) { removeTarget(tg); continue; }
          }
          tg.holder.position.set(tg.x, tg.y, tg.z);
        }
      }
      // keep the wall stocked (not during the finale)
      respawn -= dt;
      const onWall = targets.filter(tg => tg.state === 'in' || tg.state === 'idle' || tg.state === 'dive').length;
      // now and then a toy plays peekaboo
      if (round.started && !round.over && (round.hideT -= dt) <= 0) {
        round.hideT = rand(4, 8);
        const c = targets.filter(tg => tg.state === 'idle' && !tg.gold && !tg.react && !tg.hop && tg.t > 2);
        if (c.length) {
          const tg = pick(c); tg.state = 'dive'; tg.t = 0;
          tears.tear(tg.x, tg.y, tg.toy.r * .8, .75);
          [880, 1175, 1480].forEach((f, k) => sfx.tone({ type: 'sine', f, at: k * .05, a: .003, d: .06, peak: .03 }));  // a giggle
        }
      }
      if (!round.over && respawn <= 0 && onWall < wanted()) { spawnTarget(); respawn = rand(.35, .7); }
    }

    // ---- paper planes in the room ----
    const planes = [];
    let planeT = 12;
    const headWall = () => head ? head.getWorldPosition(new Vector3()).applyMatrix4(toWall) : new Vector3(0, 0, 1.2);
    function spawnPlane() {
      const hp = headWall();
      const toy = makeOrigami('plane', pick(PAPER), false);
      // the toy's nose (+x) forward (-z), wings out to the sides, keel down
      toy.root.rotation.set(Math.PI / 2, Math.PI / 2, 0, 'YXZ');
      const holder = new Group(); holder.add(toy.root); free.add(holder);
      // its lane: between the wall and you, a lazy oval a little below your eyes
      const zFar = Math.max(.4, Math.min(1.1, hp.z - .45));
      const P = { cx: rand(-.2, .2), cy: Math.max(-PH / 2, Math.min(PH / 2 + .2, hp.y - rand(.15, .35))), ax: rand(.45, .75), az: (zFar - .25) / 2, cz: .25 + (zFar - .25) / 2, w: rand(.45, .6) * (Math.random() < .5 ? -1 : 1) };
      const sx = rand(-PW / 2 + .12, PW / 2 - .12), sy = rand(-PH / 2 + .1, PH / 2 - .1);
      const pl = { toy, holder, P, pos: new Vector3(sx, sy, -.03), from: new Vector3(sx, sy, -.03), home: null, vel: new Vector3(), t: -.25, a: rand(0, Math.PI * 2), state: 'out', life: rand(9, 13), fall: null, spin: new Vector3(rand(-6, 6), rand(-4, 4), rand(-6, 6)) };
      planes.push(pl);
      // nose out of the wall while it waits behind the tear
      holder.position.copy(pl.pos); holder.lookAt(free.localToWorld(new Vector3(sx, sy, -1.03)));
      tears.tear(sx, sy, .065, 1.3);
      sfx.noise({ type: 'bandpass', f: 1800, f2: 3600, q: 1.2, a: .02, d: .3, peak: .05, at: .15 });
      return pl;
    }
    const lookTmp = new Vector3();
    function updatePlanes(dt) {
      if (!round.over && round.started && round.t < ROUND_T - 12) {
        planeT -= dt;
        const cap = round.t < 35 ? 2 : 1;
        if (planeT <= 0 && planes.filter(p => p.state !== 'fall').length < cap) { spawnPlane(); planeT = rand(7, 11); }
      }
      for (const pl of planes.slice()) {
        pl.t += dt;
        const prev = tmp.copy(pl.pos), P = pl.P;
        if (pl.state !== 'fall') {
          pl.a += P.w * dt;
          const target = _v.set(P.cx + Math.sin(pl.a) * P.ax, P.cy + Math.sin(pl.a * 2) * .06, P.cz + Math.cos(pl.a) * P.az);
          if (pl.state === 'out') {
            // out of the wall and into its lane
            const k = clamp01(pl.t / 1.4), e = k * k * (3 - 2 * k);
            pl.pos.lerpVectors(pl.from, target, e);
            if (k >= 1) pl.state = 'fly';
          } else if (pl.state === 'fly') {
            pl.pos.copy(target);
            if (pl.t > pl.life) { pl.state = 'home'; pl.t = 0; pl.from.copy(pl.pos); pl.home = new Vector3(rand(-PW / 2 + .1, PW / 2 - .1), rand(-PH / 2 + .1, PH / 2 - .1), -.04); tears.tear(pl.home.x, pl.home.y, .06, 1.4); }
          } else {
            const k = clamp01(pl.t / 1.2);
            pl.pos.lerpVectors(pl.from, pl.home, k * k);
            if (k >= 1) { removePlane(pl); continue; }
          }
          if (dt > 0) pl.vel.subVectors(pl.pos, prev).divideScalar(dt);
          pl.holder.position.copy(pl.pos);
          if (pl.vel.lengthSq() > 1e-6) {
            // lookAt takes a world point (round 3B fix: a wall-frame point made planes fly sideways and backwards)
            pl.holder.lookAt(free.localToWorld(lookTmp.copy(pl.pos).sub(pl.vel)));   // +z backwards, so the nose (-z) leads
            pl.holder.rotateZ(Math.max(-.6, Math.min(.6, -P.w * .9)));  // bank into the turn
          }
        } else {
          const F = pl.fall;
          if (pl.pos.y > floorY + .03) {
            F.v.y -= 2.2 * dt; F.v.multiplyScalar(Math.exp(-1.5 * dt));
            pl.pos.addScaledVector(F.v, dt);
            pl.holder.rotation.x += pl.spin.x * dt; pl.holder.rotation.z += pl.spin.z * dt;
          } else {
            pl.pos.y = floorY + .01; F.landed += dt;
            if (F.landed > 1.2) pl.holder.scale.setScalar(Math.max(.001, 1 - (F.landed - 1.2) / .4));
            if (F.landed > 1.6) { removePlane(pl); continue; }
          }
          pl.holder.position.copy(pl.pos);
        }
      }
    }
    function paintPlane(pl, color, v) {
      pl.state = 'fall'; pl.fall = { v, landed: 0 };
      pl.toy.mat.color.copy(pl.toy.paper).lerp(new Color(color), .75); pl.toy.edge.color.set(color).multiplyScalar(.5);
    }
    function hitPlane(pl, color, ballVel) {
      paintPlane(pl, color, pl.vel.clone().multiplyScalar(.3).addScaledVector(ballVel, .25));
      fx.burst(pl.pos, { n: 22, colors: [color, color, 0xffffff], tex: 'dot', speed: .7, grav: 1.4, life: .7, size: .02 });
      fx.burst(pl.pos, { n: 14, colors: RAINBOW, tex: 'star', speed: .6, grav: .5, life: .9, size: .016, spin: 5 });
      score(3, pl.pos, color);
      sfx.noise({ type: 'bandpass', f: 3200, f2: 900, q: 1.2, a: .002, d: .15, peak: .2 });
    }
    function removePlane(pl) { const i = planes.indexOf(pl); if (i >= 0) planes.splice(i, 1); freeTree(pl.holder); }

    // ---- balls ----
    const ballGeo = new SphereGeometry(BALL_R, 24, 16);
    const giantGeo = new SphereGeometry(BALL_R * 2.1, 32, 20);   // its own geometry: a scaled body would keep the small collider
    const balls = [], held = new Map();
    let lastHands = [];
    const grips = new Map();   // hand id -> was it closed last frame
    const refill = new Map();   // hand id -> time the next ball may appear
    let firstAt = null, thrown = false;   // for the first-time hint
    // Special balls (round 3C): every 4-6 throws the next ball is special.
    // giant: twice the size, a huge splash that paints every toy near it;
    // split: three balls stuck together that fly apart just after the throw;
    // bomb: a dark ball with a fizzing spark that bursts into a rainbow of
    // splats and paints everything near it. rainbow: on a streak of 5 or more
    // every ball cycles through the colours and splats a random one.
    const SPECIALS = ['giant', 'split', 'bomb'];
    let specialAt = 3, forceKind = null;
    function makeBall(kind = null, rainbow = false) {
      const col = kind === 'bomb' ? 0x2b2540 : pick(BALL_COLS);
      const k = 1, r = kind === 'giant' ? BALL_R * 2.1 : BALL_R;
      const m = new Mesh(kind === 'giant' ? giantGeo : ballGeo, new MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: kind === 'bomb' ? .05 : .28, roughness: kind === 'bomb' ? .25 : .38 }));
      const h = glowPlane(r * 4.2, kind === 'bomb' ? 0xffc400 : col, .22); m.add(h);
      const b = { m, halo: h, col, kind, rainbow, k, r, cols: [col], grip: false, born: 0, ema: new Vector3(), last: null, hist: [], samp: [], entity: null, t: 0, pv: new Vector3(), pw: new Vector3(), floorHit: false, onFloor: 0, still: 0, out: 0, hand: null };
      if (kind === 'split') {
        b.cols = [col, ...BALL_COLS.filter(c => c !== col).sort(() => Math.random() - .5).slice(0, 2)];
        b.cols.slice(1).forEach((c, i) => {
          const a = (i ? 1 : -1) * 2.1;
          const o = new Mesh(ballGeo, new MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: .28, roughness: .38 }));
          o.scale.setScalar(.8); o.position.set(Math.cos(a) * BALL_R * 1.1, Math.sin(a) * BALL_R * 1.1, 0); m.add(o);
        });
      }
      if (kind === 'bomb') {
        b.spark = glowPlane(BALL_R * 1.6, 0xffe066, .95); b.spark.position.set(0, BALL_R * 1.05, 0); m.add(b.spark);
        for (const [x, c] of [[-.5, 0xff4081], [0, 0x00e5ff], [.5, 0x76ff03]]) {
          const st = new Mesh(new SphereGeometry(BALL_R * 1.01, 16, 4, 0, Math.PI * 2, Math.PI * (.45 + x * .2), .05), new MeshBasicMaterial({ color: c, toneMapped: false }));
          m.add(st);
        }
      }
      m.scale.setScalar(.001);
      return b;
    }
    // the paint a ball splats now
    const paintOf = (b, i = 0) => b.rainbow || b.kind === 'bomb' ? pick(RAINBOW) : b.cols[i] ?? b.col;
    function disposeBall(b) {
      if (b.entity) { try { b.entity.dispose({ disposeResources: false }); } catch { /* gone */ } b.entity = null; }
      b.m.removeFromParent();
      b.m.traverse(o => { if (o.geometry && o.geometry !== ballGeo && o.geometry !== giantGeo) o.geometry.dispose(); o.material?.dispose(); });
    }
    function removeBall(b) { const i = balls.indexOf(b); if (i >= 0) balls.splice(i, 1); disposeBall(b); }
    function holdPoint(h, b, out) {
      const s = h.shape;
      if (s) return out.set(s.palm.x, s.palm.y, s.palm.z).addScaledVector(_w.set(s.normal.x, s.normal.y, s.normal.z), (b.r ?? BALL_R) * (b.grip ? .8 : 1.15));
      return out.set(h.x, h.y, h.z);
    }
    function wantsGrip(h, b) {
      if (h.active) return true;
      if (!h.shape) return false;
      return b.grip ? h.shape.curl > GRIP_OFF : h.shape.curl > GRIP_ON;
    }
    // The throw (Kas 2026-12-05: can the feel be better than the SDK's?).
    // The SDK's own release is generic: an exponential average of the hand's
    // speed over ~50 ms, capped at 10 m/s. For a throw we do better with a
    // straight-line fit through the palm's positions over a 70 ms window
    // (less jitter from tracking, a truer direction), tried for every window
    // in the last 0.15 s and the fastest one kept, because tracking sees the
    // hand open a few frames late, after the swing has already slowed. A
    // small boost (THROW_BOOST) makes a child's flick reach the wall.
    function fitVelocity(samp, end, out) {
      const t1 = samp[end].t;
      let n = 0, st = 0, stt = 0, sx = 0, sy = 0, sz = 0, stx = 0, sty = 0, stz = 0;
      for (let i = end; i >= 0 && t1 - samp[i].t <= FIT_WINDOW; i--) {
        const q = samp[i], t = q.t - t1;
        n++; st += t; stt += t * t; sx += q.x; sy += q.y; sz += q.z; stx += t * q.x; sty += t * q.y; stz += t * q.z;
      }
      const d = n * stt - st * st;
      if (n < 3 || d < 1e-9) return null;
      return out.set((n * stx - st * sx) / d, (n * sty - st * sy) / d, (n * stz - st * sz) / d);
    }
    function releaseVelocity(b) {
      let best = b.ema.clone();
      for (const s of b.hist) if (s.v.lengthSq() > best.lengthSq()) best.copy(s.v);
      const v = new Vector3();
      let fit = null;
      for (let j = b.samp.length - 1; j >= 2; j--) {
        if (fitVelocity(b.samp, j, v) && (!fit || v.lengthSq() > fit.lengthSq())) fit = (fit ?? new Vector3()).copy(v);
      }
      if (fit) best = fit;
      return best.multiplyScalar(THROW_BOOST).clampLength(0, MAX_SPEED);
    }
    function nudge(p0, vel) {
      if (vel.z > -.2) return;
      const tHit = (p0.z - BALL_R) / -vel.z;   // (special balls get the same small nudge)
      if (tHit <= 0 || tHit > 2) return;
      const lx = p0.x + vel.x * tHit, ly = p0.y + vel.y * tHit - .5 * G * tHit * tHit;
      let best = null;
      for (const tg of targets) {
        if (tg.state !== 'idle') continue;
        const d = Math.hypot(tg.x - lx, tg.y - ly);
        if (d < NUDGE_R && (!best || d < best.d)) best = { tg, d };
      }
      if (best) { vel.x += (best.tg.x - lx) * NUDGE_K / tHit; vel.y += (best.tg.y - ly) * NUDGE_K / tHit; }
    }
    // quiet: a ball that is not a throw of its own (the three parts of a split ball)
    function launch(b, vel, h, quiet = false) {
      const p0 = b.m.position.clone();
      if (!quiet) nudge(p0, vel);
      const wp = p0.clone().applyMatrix4(toWorld), wv = vel.clone().applyQuaternion(wallQ);
      b.m.removeFromParent(); b.m.scale.setScalar(b.k);
      b.entity = world.createTransformEntity(b.m);
      if (b.m.parent) b.m.parent.worldToLocal(b.m.position.copy(wp)); else b.m.position.copy(wp);
      b.entity.addComponent(PhysicsShape, { shape: PhysicsShapeType.Sphere, dimensions: [b.r, 0, 0], restitution: .62, friction: .5, density: .6 });
      b.entity.addComponent(PhysicsBody, { state: PhysicsState.Dynamic, gravityFactor: GRAV_FACTOR, linearDamping: .05, angularDamping: .4 });
      b.entity.addComponent(PhysicsManipulation, { linearVelocity: wv.toArray(), angularVelocity: [wv.z * 4, 0, -wv.x * 4] });
      b.t = 0; b.hand = h?.id ?? null; b.pv.copy(vel); b.pw.copy(wv);
      balls.push(b);
      if (quiet) return;
      thrown = true; round.throws++;
      if (!round.started && !round.over) { round.started = true; round.t = ROUND_T; round.pulse = 1; }
      sfx.noise({ type: 'bandpass', f: 700, f2: 1800, q: 1, a: .01, d: .15, peak: .12 });
      h?.buzz?.(.35, 25);
      while (balls.length > MAX_FLYING) removeBall(balls[0]);
    }
    // looks that move: the rainbow cycles, the bomb's spark fizzes
    const _c = new Color();
    function styleBall(b) {
      if (b.rainbow) { _c.setHSL((time * .7 + b.born) % 1, .95, .55); b.m.material.color.copy(_c); b.m.material.emissive.copy(_c); b.halo.material.color.copy(_c); }
      if (b.spark) { b.spark.scale.setScalar(.7 + Math.random() * .6); b.spark.material.opacity = .6 + Math.random() * .4; }
    }
    // the split ball flies apart: three balls fanned out
    function split(b, p, v) {
      removeBall(b);
      b.cols.forEach((c, i) => {
        const nb = makeBall(null, b.rainbow); nb.col = c; nb.cols = [c];
        nb.m.material.color.set(c); nb.m.material.emissive.set(c); nb.halo.material.color.set(c);
        nb.m.position.copy(p); nb.m.scale.setScalar(1); nb.born = time; free.add(nb.m);
        const a = (i - 1) * .2, nv = v.clone();
        nv.set(v.x * Math.cos(a) - v.z * Math.sin(a), v.y + (i === 1 ? .25 : -.05), v.x * Math.sin(a) + v.z * Math.cos(a));
        nb.hand = b.hand;
        launch(nb, nv, null, true);
      });
      fx.burst(p.clone(), { n: 12, colors: b.cols, tex: 'star', speed: .5, grav: .3, life: .5, size: .014, spin: 6 });
      sfx.tone({ type: 'sine', f: 500, f2: 1300, a: .003, d: .1, peak: .06 });
    }
    const buzz = (b, k, ms) => lastHands.find(h => h.id === b.hand)?.buzz?.(k, ms);

    // a ball arriving at the wall face at (x, y), `into` m/s, moving `vel` (wall frame): it bursts (true)
    function hitWall(b, x, y, into, vel) {
      const col = paintOf(b);
      const opts = { dx: vel.x, dy: vel.y, big: b.kind === 'giant' ? 2.2 : b.kind === 'bomb' ? 1.8 : 1 };
      // after a round: a ball anywhere on the wall or the board plays again
      if (round.over) {
        splash.splash(x, y, col, into, opts);
        if (round.overT > 2.5 && (Math.abs(x) < PW / 2 + .05 && Math.abs(y) < PH / 2 + .05 || Math.abs(x - boardPos.x) < BW / 2 + .04 && Math.abs(y - boardPos.y) < BH / 2 + .04)) { newRound(); buzz(b, .6, 40); }
        return true;
      }
      const area = AREA[b.kind] ?? 0;
      const k = Math.min(1, into / 4);
      let hit = 0;
      // the dragon
      const f = dragon.hitTest(x, y, area);
      if (f) { hitDragon(f, col); hit++; }
      // toys: the nearest one under the ball, or every one near a giant or a bomb
      const near = targets.filter(tg => (tg.state === 'idle' || (tg.state === 'in' && tg.t > .35) || (tg.state === 'dive' && tg.t < .15)) && Math.hypot(tg.x - x, tg.y - y) < tg.toy.r + area)
        .sort((p, q) => Math.hypot(p.x - x, p.y - y) - Math.hypot(q.x - x, q.y - y));
      if (!area && near.length) { hitTarget(near[0], x, y, col, into, vel.x, vel.y); hit++; }
      else {
        splash.splash(x, y, col, into, opts);
        near.forEach(tg => { hitTarget(tg, tg.x, tg.y, area ? pick(RAINBOW) : col, 1.5, 0, 0); hit++; });
      }
      if (b.kind === 'bomb') {
        // a ring of rainbow splats and a deep boom
        for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2 + rand(-.3, .3), d = rand(.12, .26); splash.splash(x + Math.cos(a) * d, y + Math.sin(a) * d, RAINBOW[i % RAINBOW.length], 1.8, { big: rand(.5, .8), quiet: true }); }
        sfx.noise({ type: 'lowpass', f: 300, f2: 50, q: 1, a: .002, d: .5, peak: .6 }); sfx.tone({ type: 'sine', f: 90, f2: 40, a: .005, d: .45, peak: .25 });
        fx.confetti(new Vector3(x, y, .05), 40);
      }
      if (b.kind === 'giant') sfx.noise({ type: 'lowpass', f: 260, f2: 60, q: 1, a: .002, d: .35, peak: .45 });
      buzz(b, hit ? .7 + .3 * k : .4 + .4 * k, (hit ? 50 : 30) + 30 * k);
      if (!hit) tease(x, y);
      return true;
    }
    // a ball on the dragon: the fold takes the paint; the last one bursts it
    function hitDragon(f, col) {
      const r = dragon.paint(f, col);
      splash.splash(r.pos.x, r.pos.y, col, 2.4, { big: .8 });
      if (r.fresh) score(1, r.pos, col);
      if (r.done) dragonBurst(r.pos);
    }
    function dragonBurst(pos) {
      score(10, pos.clone().setY(pos.y + .05), 0xffc400);
      fx.confetti(pos.clone(), 70);
      fx.burst(pos.clone(), { n: 30, colors: [0xfff4e2, 0xffffff, ...RAINBOW], tex: 'square', speed: 1, up: .5, grav: 1.2, life: 1.4, size: .016, spin: 8 });
      sfx.noise({ type: 'bandpass', f: 2600, f2: 700, q: 1, a: .003, d: .35, peak: .25 });
      [0, 2, 4, 5, 7, 9].forEach((i, k) => sfx.tone({ type: 'triangle', f: PENTA[i], at: .15 + k * .07, d: .4, peak: .09 }));
    }

    // ---- the round ----
    let disposed = false;
    function endRound() {
      round.over = true; round.overT = 0; round.t = 0;
      if (round.count > round.best) { round.best = round.count; round.newBest = round.count > 0; try { window.localStorage.setItem(BEST_KEY, String(round.best)); } catch { /* no storage */ } }
      // the finale: every toy left is painted in turn and flutters down; the planes too
      round.streak = 0; round.mult = 1;
      const dp = dragon.finale(RAINBOW);
      if (dp) fx.confetti(dp, 40);
      round.finale = targets.filter(tg => tg.state === 'idle' || tg.state === 'in' || tg.state === 'dive').map((tg, i) => ({ tg, at: .25 + i * .16, col: RAINBOW[i % RAINBOW.length] }));
      planes.filter(p => p.state !== 'fall').forEach((pl, i) => round.finale.push({ pl, at: .3 + i * .2, col: pick(RAINBOW) }));
      sfx.success();
      [0, 2, 4, 7].forEach((i, k) => sfx.tone({ type: 'triangle', f: PENTA[i] / 2, at: .5 + k * .12, d: .6, peak: .08 }));
      fx.confetti(boardPos.clone(), 40);
      round.cheer = round.newBest ? .9 : -1;
    }
    function newRound() {
      round.t = ROUND_T; round.started = true; round.over = false; round.count = 0; round.pulse = 1; round.lastTick = 99; round.newBest = false; round.finale = []; round.cheer = -1; round.streak = 0; round.mult = 1; round.dragonI = 0; round.hideT = 6; round.throws = 0; specialAt = 3;
      drawWall(); splash.clear(); tears.clear();
      planeT = 12; respawn = 0;
      sfx.success(); fx.confetti(boardPos.clone(), 24);
    }
    function updateRound(dt, t, touches) {
      if (round.started && !round.over) {
        round.t -= dt;
        const sec = Math.ceil(round.t);
        if (sec <= 10 && sec < round.lastTick && sec > 0) { round.lastTick = sec; sfx.tone({ type: 'sine', f: sec <= 3 ? 1046 : 784, d: .08, peak: sec <= 3 ? .08 : .05 }); }
        // the paper dragon's visits
        if (round.dragonI < DRAGON_AT.length && ROUND_T - round.t > DRAGON_AT[round.dragonI]) { if (dragon.start()) round.dragonI++; }
        if (round.t <= 0) endRound();
      } else if (round.over) {
        const before = round.overT;
        round.overT += dt;
        if (round.cheer > 0 && before < round.cheer && round.overT >= round.cheer) { fx.confetti(boardPos.clone(), 60); sfx.success(); }
        round.finale.forEach((f, i) => {
          if (f.done || round.overT < f.at) return;
          f.done = true;
          if (f.tg && targets.includes(f.tg) && (f.tg.state === 'idle' || f.tg.state === 'in' || f.tg.state === 'dive')) {
            f.tg.state = 'hit'; f.tg.t = 0; f.tg.holder.rotation.x = 0; paintToy(f.tg, f.tg.x, f.tg.y, f.col); splash.splash(f.tg.x, f.tg.y, f.col, 2.2, { big: 1.1 });
            fx.burst(new Vector3(f.tg.x, f.tg.y, .05), { n: 18, colors: [f.col, 0xffffff], tex: 'star', speed: .6, grav: .8, life: .8, size: .016, spin: 5 });
            sfx.tone({ type: 'triangle', f: PENTA[(i + 2) % PENTA.length], d: .25, peak: .07 });
          }
          if (f.pl && planes.includes(f.pl) && f.pl.state !== 'fall') {
            paintPlane(f.pl, f.col, f.pl.vel.clone().multiplyScalar(.3));
            fx.burst(f.pl.pos, { n: 14, colors: [f.col, 0xffffff], tex: 'star', speed: .5, grav: .5, life: .8, size: .015, spin: 5 });
          }
        });
        // play again: a touch on the board (or a ball on the wall, in hitWall)
        if (round.overT > 2.5) {
          for (const q of touches) if (Math.abs(q.x - boardPos.x) < BW / 2 && Math.abs(q.y - boardPos.y) < BH / 2 && q.d < .08) { newRound(); break; }
        }
      }
      // a streak ends after a pause (a soft falling note), never on a miss
      if (round.streak > 0 && (round.streakT += dt) > STREAK_GAP) {
        if (round.streak >= 3) sfx.tone({ type: 'sine', f: 660, f2: 440, a: .01, d: .3, peak: .05 });
        round.streak = 0; round.mult = 1;
      }
      drawBoard();
      round.pulse = Math.max(0, round.pulse - dt * 3);
      const again = round.over && round.overT > 2.5 ? .05 * (.5 + .5 * Math.sin(t * 4)) : 0;
      board.scale.setScalar(1 + .15 * round.pulse * round.pulse + again);
      board.position.y = boardPos.y + .005 * Math.sin(t * 1.5);
    }

    // ---- every frame ----
    let time = 0;
    function update(dt, t, touches = [], hands = []) {
      time += dt; lastHands = hands;
      syncFrame();
      if (firstAt === null && hands.length) firstAt = time;
      // A ball waits on every open palm out in front of the wall (Kas
      // 2026-12-05 on Quest: one ball at a time stuck to the left hand and
      // the right had none; picking balls up is not needed).
      for (const h of hands) {
        const was = grips.get(h.id) ?? false;
        grips.set(h.id, wantsGrip(h, held.get(h.id) ?? { grip: was }));
        if (held.has(h.id) || h.z < .12 || time < (refill.get(h.id) ?? 0)) continue;
        let kind = null;
        if (round.started && !round.over && round.throws >= specialAt) { kind = forceKind ?? pick(SPECIALS); forceKind = null; specialAt = round.throws + 4 + Math.floor(rand(0, 3)); }
        const b = makeBall(kind, round.streak >= 5); b.born = time; free.add(b.m); held.set(h.id, b);
        b.grip = was;  // a hand already closed must open first
        sfx.tone({ type: 'sine', f: 620, f2: 880, a: .004, d: .12, peak: .07 });
        if (kind) [0, 2, 4, 7].forEach((i, k) => sfx.tone({ type: 'triangle', f: PENTA[i] * 2, at: .08 + k * .05, a: .003, d: .14, peak: .045 }));  // a sparkle: something special
      }
      for (const h of hands) {
        const b = held.get(h.id);
        if (!b) continue;
        holdPoint(h, b, tmp);
        if (b.last && dt > 0) {
          const inst = _v.subVectors(tmp, b.last).divideScalar(dt);
          b.ema.lerp(inst, 1 - Math.exp(-dt / SMOOTH));
          b.hist.push({ v: b.ema.clone(), t: time });
          while (b.hist.length && time - b.hist[0].t > PEAK_WINDOW) b.hist.shift();
        }
        b.samp.push({ t: time, x: tmp.x, y: tmp.y, z: tmp.z });
        while (b.samp.length && time - b.samp[0].t > SAMPLE_KEEP) b.samp.shift();
        b.last = (b.last ?? new Vector3()).copy(tmp);
        b.m.position.copy(tmp);
        // first-time hint: until the first throw, the ball gives a little tug towards the wall every 2 s
        if (!thrown && firstAt !== null && time - firstAt > 4 && !b.grip) {
          const ph = (time - firstAt) % 2;
          if (ph < .35) b.m.position.z -= Math.sin(ph / .35 * Math.PI) * .03;
        }
        const grow = Math.min(1, (time - b.born) / .25);
        const grip = wantsGrip(h, b);
        if (grip && !b.grip) { b.grip = true; sfx.tone({ type: 'sine', f: 330, a: .002, d: .06, peak: .06 }); h.buzz?.(.25, 18); }
        b.m.scale.setScalar(Math.max(.001, easeOutBack(grow)) * b.k * (b.grip ? .97 : 1 + Math.sin(time * 5) * .025));
        b.m.quaternion.identity(); styleBall(b);
        b.halo.material.opacity = b.grip ? .14 : .22;
        if (!grip && b.grip) {
          b.grip = false;
          const vel = releaseVelocity(b);
          if (vel.length() >= MIN_THROW && h.z > .1 && world) { held.delete(h.id); refill.set(h.id, time + REFILL); launch(b, vel, h); }
        }
      }
      // a ball whose hand went away (or dropped out of the play space) goes; the next one finds a hand
      for (const [id, b] of held) {
        const h = hands.find(q => q.id === id);
        if (!h) { held.delete(id); disposeBall(b); }
      }

      // balls in flight (physics moves them)
      for (const b of balls.slice()) {
        b.t += dt; styleBall(b);
        b.m.getWorldPosition(_w);
        const p = _v.copy(_w).applyMatrix4(toWall);
        const lv = b.entity?.getVectorView?.(PhysicsBody, '_linearVelocity');
        const wv = lv ? tmp.set(lv[0], lv[1], lv[2]) : tmp.copy(b.pw);
        const vLocal = wv.clone().applyQuaternion(wallQInv);
        if (b.kind === 'split' && b.t > .14 && p.z > .15) { split(b, p.clone(), vLocal); continue; }
        // room planes: hit when the ball passes close
        for (const pl of planes) {
          if (pl.state === 'fall' || pl.state === 'home') continue;
          if (p.distanceTo(pl.pos) < .085 + b.r) { hitPlane(pl, paintOf(b), vLocal); buzz(b, .8, 50); break; }
        }
        // reaching the wall: there is no physics wall any more (Kas on Quest: balls still bounced
        // off it, because the physics bounce often happened between two frames before the game saw
        // the ball arrive). The ball passes the wall's plane and the game splats it where it crossed.
        const vz = Math.min(vLocal.z, b.pv.z);
        if (p.z < b.r && vz < -.1 && p.y > floorY + .02) {
          const back = (b.r - p.z) / -vz;   // step back to where it touched
          hitWall(b, p.x - vLocal.x * back, p.y - vLocal.y * back, -vz, vLocal);
          removeBall(b); continue;
        }
        if (!b.floorHit && _w.y < b.r + .03 && b.pw.y < -.6) { b.floorHit = true; const k = Math.min(1, -b.pw.y / 4); sfx.noise({ type: 'lowpass', f: 260 + 300 * k, f2: 90, q: 1, a: .001, d: .09, peak: .12 + .25 * k }); }
        if (b.floorHit && _w.y > b.r + .1) b.floorHit = false;
        b.pv.copy(vLocal); b.pw.copy(wv);
        b.still = wv.length() < .08 ? b.still + dt : 0;
        b.onFloor = _w.y < b.r + .02 ? b.onFloor + dt : 0;
        if (b.t > LIFE || b.still > REST || b.onFloor > REST || _w.y < -1) b.out += dt;
        if (b.out > 0) { b.m.scale.setScalar(Math.max(.001, b.k * (1 - b.out / .35))); if (b.out > .35) removeBall(b); }
      }

      updateTargets(dt, t);
      updatePlanes(dt);
      updateRound(dt, t, touches);
      for (let i = pops.length - 1; i >= 0; i--) {
        const q = pops[i]; q.t += dt;
        q.m.position.y += dt * .12; q.m.material.opacity = 1 - clamp01((q.t - .5) / .4);
        q.m.scale.setScalar(Math.max(.001, Math.min(1, q.t / .1)));
        if (q.t > .9) { freeTree(q.m); pops.splice(i, 1); }
      }
      splash.update(dt); tears.update(dt); dragon.update(dt, t);
      fx.update(dt);
    }
    function dispose() {
      disposed = true;
      for (const b of balls.slice()) removeBall(b);
      for (const b of held.values()) disposeBall(b);
      held.clear();
      for (const tg of targets.slice()) removeTarget(tg);
      for (const pl of planes.slice()) removePlane(pl);
      for (const q of pops) freeTree(q.m);
      pops.length = 0;
      for (const e of statics) { try { e.dispose({ disposeResources: false }); } catch { /* gone */ } }
      statics.length = 0;
      splash.dispose(); tears.dispose(); dragon.dispose();
      // the rest of `free`: the board and the effects (shared effect textures stay)
      free.removeFromParent();
      free.traverse(o => { o.geometry?.dispose(); if (o.material) { if (o.material.map && !o.material.map.userData?.shared) o.material.map.dispose(); o.material.dispose(); } });
      if (freeEntity) { try { freeEntity.dispose({ disposeResources: false }); } catch { /* gone */ } }
      ballGeo.dispose(); giantGeo.dispose(); wallTex.dispose();
    }
    const api = { update, dispose, state: round, round, targets, planes, balls, held, toWorld, toWall, group, splash, dragon, tears, makeBall, setSpecial: k => { specialAt = 0; forceKind = k; }, spawnPlane, spawnTarget, endRound, newRound, board: boardPos, get disposed() { return disposed; } };
    if (import.meta.env?.DEV) window.__throw = api;
    return api;
  },
};

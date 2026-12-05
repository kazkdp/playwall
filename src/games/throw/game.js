// Throw! (ported from vrtest power-wall.html; rebuilt on the SDK, rounds 1-3).
// Reach into the reactor for the balls; from then on a ball waits on each
// open palm. Close your hand round it (or pinch, or hold the controller
// trigger), swing and open your hand to throw.
// Since round 4 (Kas 2026-12-05 14:50) nothing sits on the wall: paper
// planes, V formations of planes, schools of paper fish, pairs of cranes and
// clouds of paper butterflies come out of the sketchbook wall (a pencil draws
// a toy and it pops up off the page; big waves rip a portal open: book.js,
// tear.js) and fly loops round the room (flyers.js). A ball that passes close paints one: it tumbles to the
// floor. Paint a whole formation for a bonus. A ball that reaches the wall
// bursts into paint (splash.js); the wall keeps the paint; balls only bounce
// on the floor. Streaks (x2-x4, a rising tune, rainbow balls) and special balls
// (giant, split, paint bomb) as in round 3C. Two-minute rounds from the first
// throw; a paper tag over the wall shows the count and the time; at the end
// everything still flying is painted in a finale and the tag shows your best.
// Throw a ball at the wall (or touch the tag) to go again.
//
// Hold and throw:
// - The ball sits in front of your palm (SDK hand joints via hands[i].shape)
//   and is drawn where your hand is this frame.
// - Flight and floor bounces are the SDK's Havok physics (dynamic
//   PhysicsBody, release velocity through PhysicsManipulation). The release
//   velocity is a straight-line fit through the palm's path (see
//   releaseVelocity), and `assist` bends a throw that would pass near a flyer.
// - Custom on purpose: the SDK grab holds only on pinch/squeeze inside its
//   7 cm sphere; IWSDK 1.2.0 has no contact events, so hits are tested here.
// Coordinates: the game group's (wall) frame, z out of the wall, -y down (the
// wall is always upright). `free` is an unclipped group in the same frame for
// what leaves the wall window (held balls, flyers, the board). Thrown balls
// are top-level ECS entities in world space, as bodies are.
import {
  Group, Mesh, PlaneGeometry, SphereGeometry, MeshBasicMaterial, MeshStandardMaterial, CanvasTexture, SRGBColorSpace,
  Vector3, Quaternion, Matrix4, Object3D, Color,
  PhysicsBody, PhysicsShape, PhysicsManipulation, PhysicsState, PhysicsShapeType,
} from '@iwsdk/core';
import { rand, pick, clamp01, easeOutBack, glowPlane, sfx, createFx, PENTA, RAINBOW } from '../kit.js';
import { createSplash, splatCanvases } from './splash.js';
import { createTears } from './tear.js';
import { createFlyers, WAVES } from './flyers.js';
import { createBook } from './book.js';

const BALL_COLS = [0xff4081, 0x00e5ff, 0xffc400, 0x76ff03, 0xd500f9, 0xff7a1a];
const BALL_R = .034;
const GRAV_FACTOR = .6;
const G = 9.81 * GRAV_FACTOR;
const SMOOTH = .05, PEAK_WINDOW = .1, MAX_SPEED = 10, MIN_THROW = .7;
const FIT_WINDOW = .07, SAMPLE_KEEP = .15, THROW_BOOST = 1.12;
const GRIP_ON = .6, GRIP_OFF = .38;
const REFILL = .45;        // seconds before the next ball appears on a palm
const MAX_FLYING = 14, LIFE = 8, REST = 1.5;
const ROUND_T = 120;
const BEST_KEY = 'playwall.throw.best';
const STREAK_GAP = 4.5;          // seconds between hits that keep a streak going
const AREA = { giant: .14, bomb: .35 };   // special balls paint every flyer this close
const WAVE_W = { plane: 3, v: 2.2, fish: 2, cranes: 1.2, butterflies: 1.5 };
const ASSIST_R = .3, ASSIST_K = .45;     // aim help: bend a throw towards a flyer it would pass within 30 cm of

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

    // ---- the wall: an open sketchbook that keeps the paint (round 3B white
    // paper; book since Kas 2026-12-05 15:36). A pencil draws each toy and it
    // pops up off the page (book.js); big waves rip a portal (tear.js). ----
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
      // an open sketchbook (Kas 15:36): two pages, a shadowed gutter down the
      // middle, stacked page edges at the sides, a ribbon bookmark
      const gx = PX / 2;
      const gut = wg.createLinearGradient(gx - PX * .09, 0, gx + PX * .09, 0);
      gut.addColorStop(0, 'rgba(90,60,30,0)'); gut.addColorStop(.42, 'rgba(90,60,30,0.16)'); gut.addColorStop(.5, 'rgba(70,45,20,0.32)');
      gut.addColorStop(.58, 'rgba(90,60,30,0.16)'); gut.addColorStop(1, 'rgba(90,60,30,0)');
      wg.fillStyle = gut; wg.fillRect(gx - PX * .09, 0, PX * .18, PY);
      wg.strokeStyle = 'rgba(80,55,30,0.35)'; wg.lineWidth = 1.5; wg.beginPath(); wg.moveTo(gx, 0); wg.lineTo(gx, PY); wg.stroke();
      for (const side of [0, 1]) {
        for (let i = 0; i < 6; i++) {
          const x = side ? PX - 3 - i * 3.2 : 3 + i * 3.2;
          wg.strokeStyle = `rgba(110,80,45,${.22 - i * .03})`; wg.lineWidth = 1;
          wg.beginPath(); wg.moveTo(x, 6 + i * 2); wg.lineTo(x, PY - 6 - i * 2); wg.stroke();
        }
      }
      // page edges top and bottom curve gently away from the gutter
      wg.strokeStyle = 'rgba(110,80,45,0.18)'; wg.lineWidth = 2;
      for (const y of [3, PY - 3]) { wg.beginPath(); wg.moveTo(0, y); wg.quadraticCurveTo(gx * .5, y + (y < PY / 2 ? 5 : -5), gx, y); wg.quadraticCurveTo(gx * 1.5, y + (y < PY / 2 ? 5 : -5), PX, y); wg.stroke(); }
      // the ribbon: from the top of the gutter, lying over the right page
      wg.fillStyle = '#d23a4f';
      wg.beginPath(); wg.moveTo(gx + 6, 0); wg.lineTo(gx + 24, 0); wg.quadraticCurveTo(gx + 40, PY * .3, gx + 58, PY * .44);
      wg.lineTo(gx + 50, PY * .47); wg.lineTo(gx + 42, PY * .44); wg.quadraticCurveTo(gx + 22, PY * .3, gx + 6, 0); wg.fill();
      wg.fillStyle = 'rgba(0,0,0,0.12)'; wg.fillRect(gx + 6, 0, 3, 40);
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
    const book = createBook(free, { ctx: wg, tex: wallTex, PX, PY, PW, PH });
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
    const round = { t: ROUND_T, started: false, over: false, overT: 0, count: 0, best: 0, pulse: 0, lastTick: 99, newBest: false, shown: '', finale: [], throws: 0, streak: 0, streakT: 0, mult: 1, waveT: .6 };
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

    // ---- flying origami (Kas 2026-12-05 14:50: nothing stuck on the wall;
    // everything bursts out and flies round the room) ----
    const headWall = () => head ? head.getWorldPosition(new Vector3()).applyMatrix4(toWall) : new Vector3(0, 0, 1.2);
    const flyers = createFlyers({
      parent: free, PW, PH, floor: () => floorY, head: headWall,
      emit: ({ points, kind, papers, formation, dir }) => {
        if (formation) {
          // a big wave: a portal rips open in the page and they pour out
          const [x, y] = points[0];
          tears.tear(x, y, .13, 1.6 + points.length * .18, { portal: true });
          const at = new Vector3(x, y, .03);
          fx.burst(at, { n: 26, colors: [...papers, 0xffffff], tex: 'star', speed: .5, up: .1, grav: .3, life: .8, size: .014, spin: 4 });
          return .38;
        }
        // a pencil draws each one on the page and it pops up and flies off
        let d = 0;
        points.forEach(([x, y], i) => { d = Math.max(d, book.draw(x, y, kind, papers[i], dir || 1)); });
        return d;
      },
      land: ({ x, y, kind, paper, dir }) => book.land(x, y, kind, paper, dir),
      onFormation: (pos, n) => {
        // the whole wave painted: a bonus
        score(n >= 4 ? 5 : 3, pos.clone().setY(pos.y + .06), 0xffc400);
        fx.confetti(pos, 50);
        [0, 2, 4, 7, 9].forEach((i, k) => sfx.tone({ type: 'triangle', f: PENTA[i], at: .2 + k * .06, d: .35, peak: .08 }));
      },
    });
    function pickWave() {
      const tot = WAVES.reduce((a, w) => a + WAVE_W[w], 0);
      let r = Math.random() * tot;
      for (const w of WAVES) if ((r -= WAVE_W[w]) <= 0) return w;
      return 'plane';
    }
    // a flyer takes a ball's paint: it tumbles down
    function hitFlyer(f, color, push) {
      const r = flyers.paint(f, color, push);
      const pos = r.pos;
      fx.burst(pos, { n: 22, colors: [color, color, 0xffffff], tex: 'dot', speed: .8, grav: 1.4, life: .7, size: .022 });
      fx.burst(pos, { n: 10, colors: [0xfff4e2, 0xffffff, color], tex: 'square', speed: .6, up: .3, grav: 1.2, life: .9, size: .013, spin: 7 }); // paper bits
      score(f.gold ? 3 : 1, pos, color);
      // a wet slap and a paper crunch (the streak tune is the chime)
      sfx.noise({ type: 'lowpass', f: 900, f2: 160, q: 1, a: .001, d: .14, peak: .4 });
      sfx.noise({ type: 'bandpass', f: 3000, f2: 1200, q: 1.5, a: .002, d: .1, peak: .14, at: .02 });
      if (f.gold) fx.confetti(pos, 30);
    }
    function updateWaves(dt) {
      if (round.over) return;
      round.waveT -= dt;
      const p = progress(), cap = 6 + Math.round(10 * p);
      if (round.waveT <= 0 && flyers.airborne < cap) {
        flyers.spawn(pickWave(), round.started && Math.random() < .1 + .1 * p);
        round.waveT = rand(2.6, 4.4) * (1 - .35 * p);
      }
    }
    function freeTree(obj) {
      obj.removeFromParent();
      obj.traverse(o => { o.geometry?.dispose(); if (o.material) { o.material.map?.dispose(); o.material.dispose(); } });
    }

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
    // Aim help: if the throw would pass within ASSIST_R of a flyer (both
    // moving: the ball under its gravity, the flyer at its current speed),
    // bend it part of the way (ASSIST_K) towards where they would meet.
    function assist(p0, vel) {
      let best = null;
      const g = G, bp = new Vector3(), fp = new Vector3();
      for (const f of flyers.list) {
        if (f.state !== 'fly' && f.state !== 'out') continue;
        for (let t = .05; t <= 1.2; t += .05) {
          bp.set(p0.x + vel.x * t, p0.y + vel.y * t - .5 * g * t * t, p0.z + vel.z * t);
          fp.copy(f.pos).addScaledVector(f.vel, t);
          const d = bp.distanceTo(fp);
          if (d < ASSIST_R && (!best || d < best.d)) best = { d, t, miss: fp.clone().sub(bp) };
        }
      }
      if (best) vel.addScaledVector(best.miss, ASSIST_K / best.t);
    }
    // quiet: a ball that is not a throw of its own (the three parts of a split ball)
    function launch(b, vel, h, quiet = false) {
      const p0 = b.m.position.clone();
      if (!quiet) assist(p0, vel);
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
      splash.splash(x, y, col, into, opts);
      // after a round: a ball anywhere on the wall or the board plays again
      if (round.over) {
        if (round.overT > 2.5 && (Math.abs(x) < PW / 2 + .05 && Math.abs(y) < PH / 2 + .05 || Math.abs(x - boardPos.x) < BW / 2 + .04 && Math.abs(y - boardPos.y) < BH / 2 + .04)) { newRound(); buzz(b, .6, 40); }
        return true;
      }
      if (b.kind === 'bomb') bombBurst(new Vector3(x, y, .05));
      if (b.kind === 'giant') sfx.noise({ type: 'lowpass', f: 260, f2: 60, q: 1, a: .002, d: .35, peak: .45 });
      const k = Math.min(1, into / 4);
      buzz(b, .4 + .4 * k, 30 + 30 * k);
      return true;
    }
    // the paint bomb bursts (in the air near flyers, or on the wall): rainbow, and every flyer near it is painted
    function bombBurst(p, b = null) {
      fx.burst(p, { n: 60, colors: RAINBOW, tex: 'dot', speed: 1.4, grav: 1.2, life: .9, size: .024 });
      fx.confetti(p.clone(), 40);
      sfx.noise({ type: 'lowpass', f: 300, f2: 50, q: 1, a: .002, d: .5, peak: .6 }); sfx.tone({ type: 'sine', f: 90, f2: 40, a: .005, d: .45, peak: .25 });
      for (const f of flyers.list.slice()) {
        if ((f.state === 'fly' || f.state === 'out') && f.pos.distanceTo(p) < AREA.bomb + .1) hitFlyer(f, pick(RAINBOW), f.pos.clone().sub(p).setLength(1.2));
      }
      // paint flies on to the wall too
      for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2 + rand(-.3, .3), d = rand(.1, .3); splash.splash(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, RAINBOW[i % RAINBOW.length], 1.6, { big: rand(.45, .7), quiet: true }); }
      if (b) buzz(b, 1, 80);
    }

    // ---- the round ----
    let disposed = false;
    function endRound() {
      round.over = true; round.overT = 0; round.t = 0;
      if (round.count > round.best) { round.best = round.count; round.newBest = round.count > 0; try { window.localStorage.setItem(BEST_KEY, String(round.best)); } catch { /* no storage */ } }
      // the finale: everything still flying is painted in turn and tumbles down
      round.streak = 0; round.mult = 1;
      round.finale = flyers.flying().map((f, i) => ({ f, at: .25 + i * .12, col: RAINBOW[i % RAINBOW.length] }));
      sfx.success();
      [0, 2, 4, 7].forEach((i, k) => sfx.tone({ type: 'triangle', f: PENTA[i] / 2, at: .5 + k * .12, d: .6, peak: .08 }));
      fx.confetti(boardPos.clone(), 40);
      round.cheer = round.newBest ? .9 : -1;
    }
    function newRound() {
      round.t = ROUND_T; round.started = true; round.over = false; round.count = 0; round.pulse = 1; round.lastTick = 99; round.newBest = false; round.finale = []; round.cheer = -1; round.streak = 0; round.mult = 1; round.waveT = .4; round.throws = 0; specialAt = 3;
      drawWall(); splash.clear(); tears.clear(); book.clear();
      sfx.success(); fx.confetti(boardPos.clone(), 24);
    }
    function updateRound(dt, t, touches) {
      if (round.started && !round.over) {
        round.t -= dt;
        const sec = Math.ceil(round.t);
        if (sec <= 10 && sec < round.lastTick && sec > 0) { round.lastTick = sec; sfx.tone({ type: 'sine', f: sec <= 3 ? 1046 : 784, d: .08, peak: sec <= 3 ? .08 : .05 }); }
        if (round.t <= 0) endRound();
      } else if (round.over) {
        const before = round.overT;
        round.overT += dt;
        if (round.cheer > 0 && before < round.cheer && round.overT >= round.cheer) { fx.confetti(boardPos.clone(), 60); sfx.success(); }
        round.finale.forEach((f, i) => {
          if (f.done || round.overT < f.at) return;
          f.done = true;
          if (flyers.list.includes(f.f) && f.f.state !== 'fall') {
            const pos = f.f.pos.clone();
            flyers.paint(f.f, f.col);
            fx.burst(pos, { n: 16, colors: [f.col, 0xffffff], tex: 'star', speed: .6, grav: .6, life: .8, size: .016, spin: 5 });
            sfx.tone({ type: 'triangle', f: PENTA[(i + 2) % PENTA.length], d: .25, peak: .07 });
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
        // flyers: painted when the ball passes close (a giant paints every one near it; a bomb bursts)
        const f = flyers.hitTest(p, b.r + (b.kind === 'giant' ? AREA.giant : b.kind === 'bomb' ? .12 : 0));
        if (f && !round.over) {
          if (b.kind === 'bomb') { bombBurst(p.clone(), b); removeBall(b); continue; }
          if (b.kind === 'giant') { for (const g of flyers.list.slice()) if ((g.state === 'fly' || g.state === 'out') && g.pos.distanceTo(p) < .1 + b.r + AREA.giant) hitFlyer(g, paintOf(b), vLocal); }
          else hitFlyer(f, paintOf(b), vLocal);
          buzz(b, .8, 50);
          // the ball flies on (it may paint another), a little slower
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

      updateWaves(dt);
      flyers.update(dt, t);
      updateRound(dt, t, touches);
      for (let i = pops.length - 1; i >= 0; i--) {
        const q = pops[i]; q.t += dt;
        q.m.position.y += dt * .12; q.m.material.opacity = 1 - clamp01((q.t - .5) / .4);
        q.m.scale.setScalar(Math.max(.001, Math.min(1, q.t / .1)));
        if (q.t > .9) { freeTree(q.m); pops.splice(i, 1); }
      }
      splash.update(dt); tears.update(dt); book.update(dt);
      fx.update(dt);
    }
    function dispose() {
      disposed = true;
      for (const b of balls.slice()) removeBall(b);
      for (const b of held.values()) disposeBall(b);
      held.clear();
      flyers.dispose();
      for (const q of pops) freeTree(q.m);
      pops.length = 0;
      for (const e of statics) { try { e.dispose({ disposeResources: false }); } catch { /* gone */ } }
      statics.length = 0;
      splash.dispose(); tears.dispose(); book.dispose();
      // the rest of `free`: the board and the effects (shared effect textures stay)
      free.removeFromParent();
      free.traverse(o => { o.geometry?.dispose(); if (o.material) { if (o.material.map && !o.material.map.userData?.shared) o.material.map.dispose(); o.material.dispose(); } });
      if (freeEntity) { try { freeEntity.dispose({ disposeResources: false }); } catch { /* gone */ } }
      ballGeo.dispose(); giantGeo.dispose(); wallTex.dispose();
    }
    const api = { update, dispose, state: round, round, flyers, balls, held, toWorld, toWall, group, splash, tears, book, makeBall, setSpecial: k => { specialAt = 0; forceKind = k; }, spawn: w => flyers.spawn(w), endRound, newRound, board: boardPos, get disposed() { return disposed; } };
    if (import.meta.env?.DEV) window.__throw = api;
    return api;
  },
};

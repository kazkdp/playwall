// Throw! — Open-Sheet Origami Sketchbook & Room-Chase Edition (IWSDK 1.2.0).
// - Open sketchbook wall filled with multi-size flocks & schools of origami outlines.
// - Creatures peel off in waves (or immediately when poked on the page!) into pure
//   matte-white open-sheet folded paper and roam the full 3D depth of the room,
//   casting soft floor shadows and spatial 3D audio cues so you can chase them!
// - Crisp, natural palm-release throw (early uncurl velocity trigger, 42 ms palm-center
//   fit, light 10%-capped graze magnetism — your throw goes where you aim it!) with
//   a 3D paint droplet wake in flight and zero ball bouncing anywhere.
// - Lightweight ballistic integration + swept segment hit-testing replaces the 2.1 MB
//   Havok WASM worker (documented in docs/SDK.md: zero bounce & no physics stacks).
// - Hitting a creature triggers a big mid-air 3D paint burst, hit-stop swell, acrobatic
//   knockback tumble as duo-tone species patterns wash over its folds, and a spiraling
//   paint-trail return to stamppatterned watercolour art onto the sketchbook page!
import {
  Group, Mesh, SphereGeometry, MeshStandardMaterial,
  Vector3, Quaternion, Matrix4, Color,
  DepthOccludable, DepthSensingSystem,
} from '@iwsdk/core';
import { rand, pick, easeOutBack, glowPlane, sfx, createFx, tracker, PENTA, RAINBOW } from '../kit.js';
import { accentColorFor } from './paper-roster.js';
import { createSplash } from './splash.js';
import { createSketchbook } from './sketchbook.js';
import { createFlyers } from './flyers.js';

const BALL_COLS = [0xff4081, 0x00e5ff, 0xffc400, 0x76ff03, 0xd500f9, 0xff7a1a];
const BALL_R = 0.034;
const G = 5.2; // playful ~0.53g ballistic arc so effortless wrist throws carry 3m across the room
const MAX_SPEED = 10.5, MIN_THROW = 0.65;
const FIT_WINDOW = 0.044, PEAK_LOOKBACK = 0.055, SAMPLE_KEEP = 0.11, THROW_BOOST = 1.18;
const GRIP_ON = 0.54, GRIP_OFF = 0.46;
const REFILL = 0.38;
const MAX_FLYING = 14, LIFE = 5.5;
const PAGE_TIME = 180; // generous 3-minute timer per sketchbook page
const STREAK_GAP = 4.5;
const AREA_GIANT = 0.16;
// Subtle graze-only magnetism (max 10% turn, narrow 8.5 deg cone — player skill drives the throw!)
const ASSIST_MAX_TURN = 0.10, ASSIST_COS = Math.cos(8.5 * Math.PI / 180), ASSIST_PAD = 0.14;

export default {
  create({ PW, PH, group, world, head = null, listener = null }) {
    // ---- frames: wall <-> world ----
    group.updateWorldMatrix(true, false);
    const toWorld = new Matrix4().copy(group.matrixWorld), toWall = toWorld.clone().invert();
    const wallPos = new Vector3(), wallQ = new Quaternion(), wallQInv = new Quaternion();
    let floorY = 0;
    function readFrame() {
      toWall.copy(toWorld).invert();
      toWorld.decompose(wallPos, wallQ, new Vector3());
      wallQInv.copy(wallQ).invert();
      floorY = -wallPos.y;
    }
    readFrame();
    const _v = new Vector3(), _w = new Vector3(), _prev = new Vector3(), tmp = new Vector3();

    // `free`: unclipped group in wall coordinates
    const free = new Group();
    const freeEntity = world ? world.createTransformEntity(free) : null;
    if (!freeEntity) group.add(free);
    else { free.position.copy(wallPos); free.quaternion.copy(wallQ); }
    const fx = createFx(free);

    // Optional DepthOccludable container for 3D balls in flight
    const ballsGroup = new Group();
    let ballsEntity = null;
    if (world?.getSystem?.(DepthSensingSystem) && freeEntity) {
      ballsEntity = world.createTransformEntity(ballsGroup, { parent: freeEntity });
      try { ballsEntity.addComponent(DepthOccludable, { mode: 'HardOcclusion' }); } catch { /* optional */ }
    } else {
      free.add(ballsGroup);
    }

    function syncFrame() {
      group.updateWorldMatrix(true, false);
      const a = group.matrixWorld.elements, b = toWorld.elements;
      let moved = false;
      for (let i = 0; i < 16; i++) if (Math.abs(a[i] - b[i]) > 1e-4) { moved = true; break; }
      if (!moved) return false;
      toWorld.copy(group.matrixWorld); readFrame();
      if (freeEntity) { free.position.copy(wallPos); free.quaternion.copy(wallQ); }
      return true;
    }

    // ---- open sketchbook wall + wall/air/floor splashes ----
    const sketchbook = createSketchbook({ PW, PH, group, free });
    const splash = createSplash({
      parent: free,
      paint: sketchbook.paintSplat,
      dot: sketchbook.paintDot,
      drip: sketchbook.paintDrip,
      inside: sketchbook.inWall,
      floor: () => floorY,
    });

    // ---- page state & generous 3-minute timer ----
    const page = {
      num: 1,
      got: 0,
      landed: 0,
      total: 0,
      t: PAGE_TIME,
      started: false,
      complete: false,
      over: false,
      overT: 0,
      turnDelay: -1,
      lastTick: 99,
      throws: 0,
      streak: 0,
      streakT: 0,
    };

    const headWall = () => head ? head.getWorldPosition(new Vector3()).applyMatrix4(toWall) : new Vector3(0, 0, 1.25);
    const flyers = createFlyers({
      parent: free, PW, PH, floor: () => floorY, head: headWall, sketchbook,
      world, parentEntity: freeEntity, toWall, listener,
      onReturnTrail: (pos, vel, col, rainbow) => {
        const c = rainbow ? pick(RAINBOW) : (Math.random() < 0.35 ? accentColorFor(col) : col);
        splash.trailDrop(pos, vel, c, 0.0085, 0.30);
      },
      onReturnLand: slot => {
        // Creature stamped back onto its sketchbook outline in duo-tone patterned watercolour!
        page.landed++;
        const mainCol = slot.colors?.[0] ?? 0xff4081;
        const cols = slot.rainbow ? RAINBOW : [mainCol, accentColorFor(mainCol)];
        fx.ripple(slot.x, slot.y, cols[0], slot.r * 2.4);
        fx.burst(new Vector3(slot.x, slot.y, 0.03), { n: 16, colors: cols, tex: 'star', speed: 0.48, up: 0.18, grav: 0.4, life: 0.7, size: 0.016, spin: 5 });
        sfx.noise({ type: 'lowpass', f: 950, f2: 240, q: 0.9, a: 0.002, d: 0.09, peak: 0.12 });
        sfx.tone({ type: 'triangle', f: PENTA[Math.min(PENTA.length - 1, page.landed % PENTA.length)], d: 0.26, peak: 0.08 });
        if (page.got >= page.total && page.landed >= page.total && !page.complete) {
          completePage();
        }
      },
    });

    function startPage(num) {
      page.num = num;
      page.got = 0;
      page.landed = 0;
      page.t = PAGE_TIME;
      page.started = false;
      page.complete = false;
      page.over = false;
      page.overT = 0;
      page.turnDelay = -1;
      page.lastTick = 99;
      page.streak = 0;
      page.streakT = 0;
      splash.clear();
      const slots = flyers.spawnPage(num);
      page.total = slots.length;
      syncHud();
    }

    function syncHud() {
      sketchbook.setHud({
        page: page.num,
        got: page.got,
        total: page.total,
        timeLeft: page.t,
        started: page.started,
        over: page.over,
        complete: page.complete,
      });
    }

    function completePage() {
      page.complete = true;
      page.over = true;
      page.overT = 0;
      page.turnDelay = 2.6; // admire the patterned watercolour spread before turning!
      sfx.success();
      [0, 2, 4, 7, 9].forEach((i, k) => sfx.tone({ type: 'triangle', f: PENTA[i], at: 0.15 + k * 0.08, d: 0.45, peak: 0.09 }));
      fx.confetti(new Vector3(0, 0.05, 0.12), 54);
      syncHud();
    }

    function expirePage() {
      if (page.over) return;
      page.over = true;
      page.overT = 0;
      page.t = 0;
      flyers.recallAll();
      sfx.success();
      fx.confetti(new Vector3(0, 0.05, 0.12), 24);
      syncHud();
    }

    function flipToNextPage() {
      if (sketchbook.turning) return;
      page.turnDelay = -1;
      const nextNum = page.num + 1;
      sketchbook.turnPage(() => {
        startPage(nextNum);
      });
    }

    startPage(1);

    // ---- rising streak chimes & massive hit gratification ----
    function playHitTone(extraBoost = 0) {
      page.streak++;
      page.streakT = 0;
      const s = page.streak + extraBoost;
      const f = PENTA[(s - 1) % PENTA.length] * (s > PENTA.length ? 2 : 1);
      sfx.tone({ type: 'triangle', f, at: 0.02, a: 0.004, d: 0.36, peak: 0.11 });
      sfx.tone({ type: 'sine', f: f * 2, at: 0.06, a: 0.004, d: 0.24, peak: 0.045 });
    }

    function applyHit(hit, ball, vLocal, contactPos) {
      const col = paintOf(ball);
      const res = flyers.paint(hit, col, ball.rainbow, vLocal, contactPos);
      const acc = accentColorFor(col);
      const burstCols = ball.rainbow ? RAINBOW : [col, acc, 0xffffff];
      // Big 3D paint droplet crown + shockwave ring + star burst!
      splash.airSplash(res.pos, vLocal, col, {
        rainbow: ball.rainbow,
        big: ball.kind === 'giant' ? 1.55 : (res.dragon ? 1.25 : 1.0),
      });
      fx.burst(res.pos, { n: res.dragon ? 18 : 14, colors: burstCols, tex: 'star', speed: 0.82, grav: 1.4, life: 0.55, size: 0.022, spin: 6 });

      // Layered wet paint pop + crisp cardstock snap + warm bass punch
      sfx.noise({ type: 'lowpass', f: 1150, f2: 140, q: 1.1, a: 0.001, d: 0.17, peak: 0.46 });
      sfx.noise({ type: 'bandpass', f: 3200, f2: 1050, q: 1.5, a: 0.002, d: 0.13, peak: 0.18, at: 0.012 });
      sfx.tone({ type: 'sine', f: res.dragon ? 150 : 195, f2: 68, a: 0.002, d: 0.15, peak: 0.16 });

      if (res.dragon) {
        if (res.newlyPainted) playHitTone(res.sectionsHit);
        if (res.allDone && !hit.f._counted) {
          hit.f._counted = true;
          page.got = Math.min(page.total, page.got + 1);
          [0, 2, 4, 7, 9].forEach((i, k) => sfx.tone({ type: 'triangle', f: PENTA[i], at: 0.08 + k * 0.06, d: 0.42, peak: 0.10 }));
          syncHud();
        }
      } else if (res.newlyPainted) {
        playHitTone(0);
        page.got = Math.min(page.total, page.got + 1);
        syncHud();
      }
    }

    // ---- balls (custom ballistic integration, zero Havok overhead, zero bouncing!) ----
    const ballGeo = new SphereGeometry(BALL_R, 24, 16);
    const giantGeo = new SphereGeometry(BALL_R * 2.1, 32, 20);
    const balls = [], held = new Map();
    let lastHands = [];
    const grips = new Map();
    const refill = new Map();
    let firstAt = null, thrown = false;
    const SPECIALS = ['giant', 'rainbow'];
    let specialAt = 4, forceKind = null;
    const pokeSeen = tracker();

    function makeBall(kind = null) {
      const col = pick(BALL_COLS), rainbow = kind === 'rainbow';
      const r = kind === 'giant' ? BALL_R * 2.1 : BALL_R;
      const m = new Mesh(kind === 'giant' ? giantGeo : ballGeo, new MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.28, roughness: 0.34 }));
      const h = glowPlane(r * 4.0, col, 0.22); m.add(h);
      const b = {
        m, halo: h, col, kind, rainbow, r,
        grip: false, peakCurl: 0, prevCurl: 0, born: 0,
        ema: new Vector3(), last: null, samp: [],
        pos: new Vector3(), vel: new Vector3(), pv: new Vector3(),
        t: 0, trailT: 0, hand: null,
      };
      m.scale.setScalar(0.001);
      return b;
    }
    const paintOf = b => b.rainbow ? pick(RAINBOW) : b.col;

    function disposeBall(b) {
      b.m.removeFromParent();
      b.m.traverse(o => { if (o.geometry && o.geometry !== ballGeo && o.geometry !== giantGeo) o.geometry.dispose(); o.material?.dispose(); });
    }
    function removeBall(b) { const i = balls.indexOf(b); if (i >= 0) balls.splice(i, 1); disposeBall(b); }

    // Visual hold point on the palm; velocity samples track raw palm center (`samplePoint`) so wrist rotation never corrupts aim!
    function holdPoint(h, b, out) {
      const s = h.shape;
      if (s) return out.set(s.palm.x, s.palm.y, s.palm.z).addScaledVector(_w.set(s.normal.x, s.normal.y, s.normal.z), (b.r ?? BALL_R) * (b.grip ? 0.78 : 1.1));
      return out.set(h.x, h.y, h.z);
    }
    function samplePoint(h, out) {
      const s = h.shape;
      return s ? out.set(s.palm.x, s.palm.y, s.palm.z) : out.set(h.x, h.y, h.z);
    }

    // Tracked hands ignore sticky WebXR pinch (`h.active`) and fire release on finger-opening velocity!
    function wantsGrip(h, b, dt = 0.016) {
      if (!h.shape) return !!h.active; // controller trigger
      const curl = h.shape.curl;
      if (!b.grip) return curl > GRIP_ON;
      b.peakCurl = Math.max(b.peakCurl ?? curl, curl);
      const openRate = dt > 1e-4 ? ((b.prevCurl ?? curl) - curl) / dt : 0;
      if (curl < GRIP_OFF) return false;
      if (b.peakCurl - curl > 0.16 && openRate > 1.5) return false;
      return true;
    }

    function fitVelocity(samp, end, out) {
      const t1 = samp[end].t;
      let n = 0, sw = 0, st = 0, stt = 0, sx = 0, sy = 0, sz = 0, stx = 0, sty = 0, stz = 0;
      for (let i = end; i >= 0 && t1 - samp[i].t <= FIT_WINDOW; i--) {
        const q = samp[i], t = q.t - t1;
        const w = 1.0 + 1.5 * (1 + t / FIT_WINDOW); // weight newest palm samples higher
        n++; sw += w; st += w * t; stt += w * t * t;
        sx += w * q.x; sy += w * q.y; sz += w * q.z;
        stx += w * t * q.x; sty += w * t * q.y; stz += w * t * q.z;
      }
      const d = sw * stt - st * st;
      if (n < 3 || d < 1e-9) return null;
      return out.set((sw * stx - st * sx) / d, (sw * sty - st * sy) / d, (sw * stz - st * sz) / d);
    }

    function releaseVelocity(b) {
      const v = new Vector3();
      let best = b.ema.clone();
      const nowSampleT = b.samp.length ? b.samp[b.samp.length - 1].t : 0;
      // Only consider recent 55 ms near release so windup tangents never steal aim!
      let fit = null;
      for (let j = b.samp.length - 1; j >= 2; j--) {
        if (nowSampleT - b.samp[j].t > PEAK_LOOKBACK) break;
        if (fitVelocity(b.samp, j, v) && (!fit || v.lengthSq() > fit.lengthSq())) {
          fit = (fit ?? new Vector3()).copy(v);
        }
      }
      if (fit) best.copy(fit);
      best.multiplyScalar(THROW_BOOST);
      // Gentle natural loft on horizontal throws so gentle wrist tosses carry nicely
      const horiz = Math.hypot(best.x, best.z);
      if (horiz > 1.1) best.y += Math.min(0.32, horiz * 0.045);
      return best.clampLength(0, MAX_SPEED);
    }

    // Subtle graze-only magnetism: narrow 8.5 deg cone, strictly capped at <= 10% turn!
    function assist(p0, vel) {
      const speed = vel.length();
      if (speed < 1.0) return;
      const dirX = vel.x / speed, dirY = vel.y / speed, dirZ = vel.z / speed;
      const targets = flyers.aimTargets();
      let best = null;
      const bp = new Vector3(), fp = new Vector3(), delta = new Vector3();
      for (const trg of targets) {
        delta.subVectors(trg.pos, p0);
        const dist = delta.length();
        if (dist < 0.25 || dist > 4.2) continue;
        // Must already be throwing closely toward this target!
        const cosAng = (delta.x * dirX + delta.y * dirY + delta.z * dirZ) / dist;
        if (cosAng < ASSIST_COS) continue;
        const maxT = Math.min(1.1, dist / speed + 0.25);
        for (let t = 0.05; t <= maxT; t += 0.05) {
          bp.set(p0.x + vel.x * t, p0.y + vel.y * t - 0.5 * G * t * t, p0.z + vel.z * t);
          fp.copy(trg.pos).addScaledVector(trg.vel, t);
          const d = bp.distanceTo(fp);
          const coneR = ASSIST_PAD + (trg.r ?? 0.11) * 0.35;
          if (d < coneR && (!best || d < best.d)) {
            best = { d, coneR, t, miss: fp.clone().sub(bp) };
          }
        }
      }
      if (best && best.t > 0.04) {
        const needed = best.miss.multiplyScalar(1 / best.t);
        const falloff = 1 - (best.d / best.coneR) * 0.5;
        needed.multiplyScalar(0.65 * falloff);
        const maxTurn = speed * ASSIST_MAX_TURN;
        if (needed.length() > maxTurn) needed.setLength(maxTurn);
        vel.add(needed);
      }
    }

    function launch(b, vel, h, quiet = false) {
      const p0 = b.m.position.clone();
      const v0 = vel.clone();
      if (!quiet) assist(p0, v0);
      b.m.removeFromParent();
      b.m.scale.setScalar(1);
      b.pos.copy(p0);
      b.vel.copy(v0);
      b.pv.copy(v0);
      b.m.position.copy(p0);
      ballsGroup.add(b.m);
      b.t = 0; b.trailT = 0; b.hand = h?.id ?? null;
      balls.push(b);
      if (quiet) return;
      thrown = true; page.throws++;
      if (!page.started && !page.over) { page.started = true; syncHud(); }
      sfx.noise({ type: 'bandpass', f: 780, f2: 1950, q: 1.1, a: 0.006, d: 0.13, peak: 0.12 });
      h?.buzz?.(0.35, 25);
      while (balls.length > MAX_FLYING) removeBall(balls[0]);
    }

    const _c = new Color();
    function styleBall(b) {
      if (b.rainbow) { _c.setHSL((time * 0.7 + b.born) % 1, 0.95, 0.55); b.m.material.color.copy(_c); b.m.material.emissive.copy(_c); b.halo.material.color.copy(_c); }
    }
    const buzz = (b, k, ms) => lastHands.find(h => h.id === b.hand)?.buzz?.(k, ms);

    function hitWall(b, x, y, into, vel) {
      const col = paintOf(b);
      splash.splash(x, y, col, into, { dx: vel.x, dy: vel.y, big: b.kind === 'giant' ? 2.2 : 1 });
      if (page.over && !page.complete && page.overT > 1.2 && sketchbook.inWall(x, y)) {
        flipToNextPage();
        buzz(b, 0.6, 40);
        return;
      }
      if (b.kind === 'giant') sfx.noise({ type: 'lowpass', f: 260, f2: 60, q: 1, a: 0.002, d: 0.35, peak: 0.45 });
      const k = Math.min(1, into / 4);
      buzz(b, 0.4 + 0.4 * k, 30 + 30 * k);
    }

    // ---- every frame ----
    let disposed = false, time = 0, rightSeen = -9;

    function updatePageTimer(dt, touches) {
      pokeSeen.tick();
      if (!page.over && !sketchbook.turning) {
        // Direct touch-to-peel: poke any sketched creature on the page to peel it off immediately!
        for (const q of touches) {
          if (!q.inArea || q.d > 0.075) continue;
          const slot = sketchbook.slotAt(q.x, q.y);
          if (slot && pokeSeen(q, slot.id)) {
            if (flyers.peelSlot(slot)) {
              if (!page.started) { page.started = true; syncHud(); }
              fx.burst(new Vector3(slot.x, slot.y, 0.025), { n: 8, colors: [0xfff3b0, 0xffffff], tex: 'star', speed: 0.28, up: 0.2, grav: 0.3, life: 0.45, size: 0.013, spin: 4 });
              sfx.tone({ type: 'triangle', f: 784, f2: 1046, a: 0.004, d: 0.14, peak: 0.06 });
            }
          }
        }
      }
      if (page.started && !page.over && !sketchbook.turning) {
        page.t = Math.max(0, page.t - dt);
        const sec = Math.ceil(page.t);
        if (sec <= 10 && sec < page.lastTick && sec > 0) {
          page.lastTick = sec;
          sfx.tone({ type: 'sine', f: sec <= 3 ? 1046 : 784, d: 0.08, peak: sec <= 3 ? 0.08 : 0.05 });
        }
        if (page.t <= 0) expirePage();
        syncHud();
      } else if (page.over) {
        page.overT += dt;
        if (page.turnDelay > 0) {
          page.turnDelay -= dt;
          if (page.turnDelay <= 0) flipToNextPage();
        } else if (!page.complete && page.overT > 1.2) {
          for (const q of touches) {
            if (q.inArea && q.d < 0.08) { flipToNextPage(); break; }
          }
        }
      }
      if (page.streak > 0 && (page.streakT += dt) > STREAK_GAP) {
        page.streak = 0;
      }
    }

    function update(dt, t, touches = [], hands = []) {
      time += dt; lastHands = hands;
      syncFrame();
      if (firstAt === null && hands.length) firstAt = time;

      // One-hand palm ball (right palm default, left fallback if right unseen for 0.8 s)
      const right = hands.find(h => h.id === 'right');
      if (right) rightSeen = time;
      const ballHand = right ?? (time - rightSeen > 0.8 ? hands[0] : null);
      for (const h of hands) {
        const was = grips.get(h.id) ?? false;
        if (h !== ballHand) {
          grips.set(h.id, wantsGrip(h, { grip: was, peakCurl: was ? 0.7 : 0, prevCurl: h.shape?.curl ?? 0 }, dt));
          const o = held.get(h.id);
          if (o && !o.grip) { held.delete(h.id); disposeBall(o); }
          continue;
        }
        if (held.has(h.id) || h.z < 0.12 || time < (refill.get(h.id) ?? 0)) continue;
        let kind = null;
        if (page.started && !page.over && page.throws >= specialAt) {
          kind = forceKind ?? pick(SPECIALS);
          forceKind = null;
          specialAt = page.throws + 5 + Math.floor(rand(0, 3));
        }
        const b = makeBall(kind); b.born = time; free.add(b.m); held.set(h.id, b);
        b.grip = was;
        b.peakCurl = h.shape?.curl ?? 0;
        b.prevCurl = h.shape?.curl ?? 0;
        sfx.tone({ type: 'sine', f: 620, f2: 880, a: 0.004, d: 0.12, peak: 0.07 });
        if (kind) [0, 2, 4, 7].forEach((i, k) => sfx.tone({ type: 'triangle', f: PENTA[i] * 2, at: 0.08 + k * 0.05, a: 0.003, d: 0.14, peak: 0.045 }));
      }
      for (const h of hands) {
        const b = held.get(h.id);
        if (!b) continue;
        samplePoint(h, _v);
        if (b.last && dt > 0) {
          const inst = _prev.subVectors(_v, b.last).divideScalar(dt);
          b.ema.lerp(inst, 1 - Math.exp(-dt / 0.032));
        }
        b.samp.push({ t: time, x: _v.x, y: _v.y, z: _v.z });
        while (b.samp.length && time - b.samp[0].t > SAMPLE_KEEP) b.samp.shift();
        b.last = (b.last ?? new Vector3()).copy(_v);

        holdPoint(h, b, tmp);
        b.m.position.copy(tmp);
        if (!thrown && firstAt !== null && time - firstAt > 4 && !b.grip) {
          const ph = (time - firstAt) % 2;
          if (ph < 0.35) b.m.position.z -= Math.sin(ph / 0.35 * Math.PI) * 0.03;
        }
        const grow = Math.min(1, (time - b.born) / 0.22);
        const grip = wantsGrip(h, b, dt);
        b.prevCurl = h.shape?.curl ?? 0;
        grips.set(h.id, grip);
        if (grip && !b.grip) {
          b.grip = true;
          b.peakCurl = h.shape?.curl ?? 0.7;
          sfx.tone({ type: 'sine', f: 330, a: 0.002, d: 0.06, peak: 0.06 });
          h.buzz?.(0.25, 18);
        }
        b.m.scale.setScalar(Math.max(0.001, easeOutBack(grow)) * (b.grip ? 0.96 : 1 + Math.sin(time * 5) * 0.025));
        b.m.quaternion.identity(); styleBall(b);
        b.halo.material.opacity = b.grip ? 0.14 : 0.22;
        if (!grip && b.grip) {
          b.grip = false;
          const vel = releaseVelocity(b);
          if (vel.length() >= MIN_THROW && h.z > 0.08) {
            held.delete(h.id);
            refill.set(h.id, time + REFILL);
            launch(b, vel, h);
          }
        }
      }
      for (const [id, b] of held) {
        if (!hands.find(q => q.id === id)) { held.delete(id); disposeBall(b); }
      }

      // Thrown balls in flight (exact ballistic step + swept segment collision + 3D paint trail, zero bounce!)
      for (const b of balls.slice()) {
        b.t += dt; styleBall(b);
        _prev.copy(b.pos);
        const drag = Math.exp(-0.06 * dt);
        b.vel.x *= drag; b.vel.z *= drag;
        b.vel.y = b.vel.y * drag - G * dt;
        b.pos.addScaledVector(b.vel, dt);
        b.m.position.copy(b.pos);
        b.m.rotation.x += b.vel.z * dt * 3.5;
        b.m.rotation.z -= b.vel.x * dt * 3.5;

        // 3D ballistic paint wake droplets so throw arc & depth read clearly in passthrough
        if ((b.trailT += dt) >= 0.018) {
          b.trailT = 0;
          splash.trailDrop(b.pos, b.vel, b.rainbow ? pick(RAINBOW) : b.col, b.r * 0.30, 0.24);
        }

        // 1. Swept creature / Ribbon Dragon hit test (+ near-miss creature dodge!)
        const extraR = b.kind === 'giant' ? AREA_GIANT : 0;
        const hit = !page.over ? flyers.hitTest(b.pos, b.r + extraR, _prev) : null;
        if (hit) {
          const contact = (hit.contact ?? b.pos).clone().lerp(hit.pos, 0.5);
          if (b.kind === 'giant') {
            applyHit(hit, b, b.vel, contact);
            for (const f of flyers.list.slice()) {
              if (f === hit.f || (f.state !== 'fly' && f.state !== 'out')) continue;
              if (f.kind !== 'dragon' && f.pos.distanceTo(b.pos) < f.hitRadius + b.r + AREA_GIANT) {
                applyHit({ f, segIdx: -1, pos: f.pos.clone() }, b, b.vel, f.pos);
              }
            }
          } else {
            applyHit(hit, b, b.vel, contact);
          }
          buzz(b, 1, 60);
          removeBall(b);
          continue;
        }

        // 2. Sketchbook wall crossing -> paint splat (never bounces)
        const vz = Math.min(b.vel.z, b.pv.z);
        if (b.pos.z < b.r && vz < -0.08 && b.pos.y > floorY + 0.02) {
          const back = Math.min(dt, Math.max(0, (b.r - b.pos.z) / -vz));
          hitWall(b, b.pos.x - b.vel.x * back, b.pos.y - b.vel.y * back, -vz, b.vel);
          removeBall(b);
          continue;
        }

        // 3. Floor contact -> burst into fading floor paint splat & remove (NO bouncing!)
        if (b.pos.y <= floorY + b.r + 0.015) {
          splash.floorSplash(b.pos.x, floorY, b.pos.z, paintOf(b), b.kind === 'giant' ? 1.8 : 1);
          removeBall(b);
          continue;
        }

        b.pv.copy(b.vel);
        if (b.t > LIFE || b.pos.z > 7 || Math.abs(b.pos.x) > 7) removeBall(b);
      }

      updatePageTimer(dt, touches);
      flyers.update(dt, time, hands);
      sketchbook.update(dt);
      splash.update(dt);
      fx.update(dt);
    }

    function dispose() {
      disposed = true;
      for (const b of balls.slice()) removeBall(b);
      for (const b of held.values()) disposeBall(b);
      held.clear();
      flyers.dispose();
      sketchbook.dispose();
      splash.dispose();
      if (ballsEntity) { try { ballsEntity.dispose({ disposeResources: false }); } catch { /* gone */ } }
      ballsGroup.removeFromParent();
      free.removeFromParent();
      free.traverse(o => { o.geometry?.dispose(); if (o.material) { if (o.material.map && !o.material.map.userData?.shared) o.material.map.dispose(); o.material.dispose(); } });
      if (freeEntity) { try { freeEntity.dispose({ disposeResources: false }); } catch { /* gone */ } }
      ballGeo.dispose(); giantGeo.dispose();
    }

    const api = {
      update, dispose, state: page, page, flyers, sketchbook, balls, held, splash,
      toWorld, toWall, group, makeBall, launch,
      setSpecial: k => { specialAt = 0; forceKind = k; },
      startPage, flipToNextPage, expirePage,
      get disposed() { return disposed; },
    };
    if (import.meta.env?.DEV) window.__throw = api;
    return api;
  },
};

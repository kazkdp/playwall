// Throw! — Open-Sheet Origami Sketchbook Edition (IWSDK 1.2.0).
// Reach into the reactor for the balls; a paint ball waits on your right palm
// (left fallback if right isn't seen). Close your hand (or pinch / controller
// trigger), swing, and open to throw.
//
// Core loop:
// - The wall is an open sketchbook already filled with varied-size sketched
//   outlines of origami creatures (no pencil animation, no dark portal, no
//   floating score tag above the wall).
// - Creatures peel off their outlines into pure matte-white open-sheet folded
//   paper (10 procedural species, instanced in ~11 draw calls) and stay flying
//   around the room until coloured.
// - Balls NEVER bounce: hitting a creature bursts the ball in paint; hitting
//   the sketchbook page splats paint on the page; hitting the floor bursts
//   into a fading floor paint splat.
// - On hit: colour washes radially over the folded paper (keeping crisp crease
//   shadows), knocks the creature back playfully, and sends it flying back to
//   its outline on the sketchbook page in full colour. The Hero Long Ribbon
//   Dragon (28 instanced V-chevron segments) takes hits across 4 sections,
//   cascading colour down each section before swooping back to the page.
// - Handwritten tally (got / total) and a generous 3:00 timer are written on
//   the page itself. Colour all creatures on the page to celebrate and flip to
//   the next spread!
import {
  Group, Mesh, SphereGeometry, MeshStandardMaterial,
  Vector3, Quaternion, Matrix4, Color,
  PhysicsBody, PhysicsShape, PhysicsManipulation, PhysicsState, PhysicsShapeType,
} from '@iwsdk/core';
import { rand, pick, easeOutBack, glowPlane, sfx, createFx, PENTA, RAINBOW } from '../kit.js';
import { createSplash } from './splash.js';
import { createSketchbook } from './sketchbook.js';
import { createFlyers } from './flyers.js';

const BALL_COLS = [0xff4081, 0x00e5ff, 0xffc400, 0x76ff03, 0xd500f9, 0xff7a1a];
const BALL_R = 0.034;
const GRAV_FACTOR = 0.6;
const G = 9.81 * GRAV_FACTOR;
const SMOOTH = 0.05, PEAK_WINDOW = 0.1, MAX_SPEED = 10, MIN_THROW = 0.7;
const FIT_WINDOW = 0.07, SAMPLE_KEEP = 0.15, THROW_BOOST = 1.12;
const GRIP_ON = 0.6, GRIP_OFF = 0.38;
const REFILL = 0.45;
const MAX_FLYING = 14, LIFE = 6;
const PAGE_TIME = 180; // generous 3-minute timer per sketchbook page
const STREAK_GAP = 4.5;
const AREA_GIANT = 0.15;
const ASSIST_R = 0.32, ASSIST_K = 0.45;

export default {
  create({ PW, PH, group, world, head = null, origin = null }) {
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
    const _v = new Vector3(), _w = new Vector3(), tmp = new Vector3();

    // `free`: unclipped group in wall coordinates (for flyers, peels, page flip, splashes, held balls)
    const free = new Group();
    const freeEntity = world ? world.createTransformEntity(free) : null;
    if (!freeEntity) group.add(free);
    else { free.position.copy(wallPos); free.quaternion.copy(wallQ); }
    const fx = createFx(free);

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

    // ---- open sketchbook wall + wall/floor splashes (no bouncing!) ----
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

    const headWall = () => head ? head.getWorldPosition(new Vector3()).applyMatrix4(toWall) : new Vector3(0, 0, 1.2);
    const flyers = createFlyers({
      parent: free, PW, PH, floor: () => floorY, head: headWall, sketchbook,
      onReturnLand: slot => {
        // Creature landed back on its sketchbook outline in full colour!
        page.landed++;
        const cols = slot.rainbow ? RAINBOW : (slot.colors ?? [0xff4081]);
        fx.burst(new Vector3(slot.x, slot.y, 0.03), { n: 12, colors: cols, tex: 'star', speed: 0.42, up: 0.15, grav: 0.4, life: 0.65, size: 0.015, spin: 5 });
        sfx.noise({ type: 'lowpass', f: 900, f2: 240, q: 0.9, a: 0.002, d: 0.08, peak: 0.11 });
        sfx.tone({ type: 'triangle', f: PENTA[Math.min(PENTA.length - 1, page.landed % PENTA.length)], d: 0.24, peak: 0.07 });
        // Once every creature on the page has returned in full colour, celebrate & turn the page!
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
      page.turnDelay = 2.3; // let the player admire their finished full-colour sketchbook page!
      sfx.success();
      [0, 2, 4, 7, 9].forEach((i, k) => sfx.tone({ type: 'triangle', f: PENTA[i], at: 0.15 + k * 0.08, d: 0.45, peak: 0.09 }));
      fx.confetti(new Vector3(0, 0.05, 0.12), 48);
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

    // Start Page 1 right away! Its creatures spill out of the portal (0.19).
    startPage(1);
    if (origin) sketchbook.spillIn(origin);

    // ---- rising streak chimes ----
    function playHitTone(extraBoost = 0) {
      page.streak++;
      page.streakT = 0;
      const s = page.streak + extraBoost;
      const f = PENTA[(s - 1) % PENTA.length] * (s > PENTA.length ? 2 : 1);
      sfx.tone({ type: 'triangle', f, at: 0.03, a: 0.005, d: 0.34, peak: 0.10 });
      sfx.tone({ type: 'sine', f: f * 2, at: 0.07, a: 0.005, d: 0.22, peak: 0.035 });
    }

    function applyHit(hit, ball, vLocal, contactPos) {
      const col = paintOf(ball);
      const res = flyers.paint(hit, col, ball.rainbow, vLocal, contactPos);
      const burstCols = ball.rainbow ? RAINBOW : [col, 0xffffff];
      fx.burst(res.pos, { n: res.dragon ? 22 : 16, colors: burstCols, tex: 'dot', speed: 0.72, grav: 1.8, life: 0.5, size: 0.02 });
      // Wet slap + crisp paper crunch + low thump
      sfx.noise({ type: 'lowpass', f: 1000, f2: 140, q: 1, a: 0.001, d: 0.16, peak: 0.44 });
      sfx.noise({ type: 'bandpass', f: 3000, f2: 1100, q: 1.5, a: 0.002, d: 0.12, peak: 0.16, at: 0.015 });
      sfx.tone({ type: 'sine', f: res.dragon ? 140 : 180, f2: 65, a: 0.002, d: 0.14, peak: 0.15 });

      if (res.dragon) {
        if (res.newlyPainted) playHitTone(res.sectionsHit);
        if (res.allDone && !hit.f._counted) {
          hit.f._counted = true;
          page.got = Math.min(page.total, page.got + 1);
          [0, 2, 4, 7, 9].forEach((i, k) => sfx.tone({ type: 'triangle', f: PENTA[i], at: 0.08 + k * 0.06, d: 0.4, peak: 0.09 }));
          syncHud();
        }
      } else if (res.newlyPainted) {
        playHitTone(0);
        page.got = Math.min(page.total, page.got + 1);
        syncHud();
      }
    }

    // ---- balls (no bouncing anywhere!) ----
    const ballGeo = new SphereGeometry(BALL_R, 24, 16);
    const giantGeo = new SphereGeometry(BALL_R * 2.1, 32, 20);
    const balls = [], held = new Map();
    let lastHands = [];
    const grips = new Map();
    const refill = new Map();
    let firstAt = null, thrown = false;
    const SPECIALS = ['giant', 'rainbow'];
    let specialAt = 4, forceKind = null;

    function makeBall(kind = null) {
      const col = pick(BALL_COLS), rainbow = kind === 'rainbow';
      const r = kind === 'giant' ? BALL_R * 2.1 : BALL_R;
      const m = new Mesh(kind === 'giant' ? giantGeo : ballGeo, new MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.28, roughness: 0.38 }));
      const h = glowPlane(r * 4.2, col, 0.22); m.add(h);
      const b = { m, halo: h, col, kind, rainbow, r, grip: false, born: 0, ema: new Vector3(), last: null, hist: [], samp: [], entity: null, t: 0, pv: new Vector3(), pw: new Vector3(), hand: null };
      m.scale.setScalar(0.001);
      return b;
    }
    const paintOf = b => b.rainbow ? pick(RAINBOW) : b.col;

    function disposeBall(b) {
      if (b.entity) { try { b.entity.dispose({ disposeResources: false }); } catch { /* gone */ } b.entity = null; }
      b.m.removeFromParent();
      b.m.traverse(o => { if (o.geometry && o.geometry !== ballGeo && o.geometry !== giantGeo) o.geometry.dispose(); o.material?.dispose(); });
    }
    function removeBall(b) { const i = balls.indexOf(b); if (i >= 0) balls.splice(i, 1); disposeBall(b); }

    function holdPoint(h, b, out) {
      const s = h.shape;
      if (s) return out.set(s.palm.x, s.palm.y, s.palm.z).addScaledVector(_w.set(s.normal.x, s.normal.y, s.normal.z), (b.r ?? BALL_R) * (b.grip ? 0.8 : 1.15));
      return out.set(h.x, h.y, h.z);
    }
    function wantsGrip(h, b) {
      if (h.active) return true;
      if (!h.shape) return false;
      return b.grip ? h.shape.curl > GRIP_OFF : h.shape.curl > GRIP_ON;
    }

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

    // Aim help toward unpainted creatures & unpainted Ribbon Dragon sections
    function assist(p0, vel) {
      const targets = flyers.aimTargets();
      let best = null;
      const bp = new Vector3(), fp = new Vector3();
      for (const trg of targets) {
        for (let t = 0.05; t <= 1.2; t += 0.05) {
          bp.set(p0.x + vel.x * t, p0.y + vel.y * t - 0.5 * G * t * t, p0.z + vel.z * t);
          fp.copy(trg.pos).addScaledVector(trg.vel, t);
          const d = bp.distanceTo(fp);
          if (d < ASSIST_R && (!best || d < best.d)) best = { d, t, miss: fp.clone().sub(bp) };
        }
      }
      if (best) vel.addScaledVector(best.miss, ASSIST_K / best.t);
    }

    function launch(b, vel, h, quiet = false) {
      const p0 = b.m.position.clone();
      if (!quiet) assist(p0, vel);
      const wp = p0.clone().applyMatrix4(toWorld), wv = vel.clone().applyQuaternion(wallQ);
      b.m.removeFromParent(); b.m.scale.setScalar(1);
      b.entity = world.createTransformEntity(b.m);
      if (b.m.parent) b.m.parent.worldToLocal(b.m.position.copy(wp)); else b.m.position.copy(wp);
      // Dynamic Havok body for flight arc only (restitution 0, no static floor/wall colliders: zero bouncing!)
      b.entity.addComponent(PhysicsShape, { shape: PhysicsShapeType.Sphere, dimensions: [b.r, 0, 0], restitution: 0, friction: 0.5, density: 0.6 });
      b.entity.addComponent(PhysicsBody, { state: PhysicsState.Dynamic, gravityFactor: GRAV_FACTOR, linearDamping: 0.05, angularDamping: 0.4 });
      b.entity.addComponent(PhysicsManipulation, { linearVelocity: wv.toArray(), angularVelocity: [wv.z * 4, 0, -wv.x * 4] });
      b.t = 0; b.hand = h?.id ?? null; b.pv.copy(vel); b.pw.copy(wv);
      balls.push(b);
      if (quiet) return;
      thrown = true; page.throws++;
      if (!page.started && !page.over) { page.started = true; syncHud(); }
      sfx.noise({ type: 'bandpass', f: 700, f2: 1800, q: 1, a: 0.01, d: 0.15, peak: 0.12 });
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
      // After timer expires: throwing a ball anywhere on the sketchbook turns to the next page!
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
          // Touching the sketchbook after time expires also flips to the next page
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
        grips.set(h.id, wantsGrip(h, held.get(h.id) ?? { grip: was }));
        if (h !== ballHand) {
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
        sfx.tone({ type: 'sine', f: 620, f2: 880, a: 0.004, d: 0.12, peak: 0.07 });
        if (kind) [0, 2, 4, 7].forEach((i, k) => sfx.tone({ type: 'triangle', f: PENTA[i] * 2, at: 0.08 + k * 0.05, a: 0.003, d: 0.14, peak: 0.045 }));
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
        if (!thrown && firstAt !== null && time - firstAt > 4 && !b.grip) {
          const ph = (time - firstAt) % 2;
          if (ph < 0.35) b.m.position.z -= Math.sin(ph / 0.35 * Math.PI) * 0.03;
        }
        const grow = Math.min(1, (time - b.born) / 0.25);
        const grip = wantsGrip(h, b);
        if (grip && !b.grip) { b.grip = true; sfx.tone({ type: 'sine', f: 330, a: 0.002, d: 0.06, peak: 0.06 }); h.buzz?.(0.25, 18); }
        b.m.scale.setScalar(Math.max(0.001, easeOutBack(grow)) * (b.grip ? 0.97 : 1 + Math.sin(time * 5) * 0.025));
        b.m.quaternion.identity(); styleBall(b);
        b.halo.material.opacity = b.grip ? 0.14 : 0.22;
        if (!grip && b.grip) {
          b.grip = false;
          const vel = releaseVelocity(b);
          if (vel.length() >= MIN_THROW && h.z > 0.1 && world) { held.delete(h.id); refill.set(h.id, time + REFILL); launch(b, vel, h); }
        }
      }
      for (const [id, b] of held) {
        if (!hands.find(q => q.id === id)) { held.delete(id); disposeBall(b); }
      }

      // Thrown balls in flight (no bouncing: burst on creatures, wall, or floor!)
      for (const b of balls.slice()) {
        b.t += dt; styleBall(b);
        b.m.getWorldPosition(_w);
        const p = _v.copy(_w).applyMatrix4(toWall);
        const lv = b.entity?.getVectorView?.(PhysicsBody, '_linearVelocity');
        const wv = lv ? tmp.set(lv[0], lv[1], lv[2]) : tmp.copy(b.pw);
        const vLocal = wv.clone().applyQuaternion(wallQInv);

        // 1. Check creature / Ribbon Dragon hit
        const extraR = b.kind === 'giant' ? AREA_GIANT : 0;
        const hit = !page.over ? flyers.hitTest(p, b.r + extraR) : null;
        if (hit) {
          const contact = p.clone().lerp(hit.pos, 0.5);
          if (b.kind === 'giant') {
            // Giant ball paints everything near impact
            applyHit(hit, b, vLocal, contact);
            for (const f of flyers.list.slice()) {
              if (f === hit.f || (f.state !== 'fly' && f.state !== 'out')) continue;
              if (f.kind !== 'dragon' && f.pos.distanceTo(p) < f.hitRadius + b.r + AREA_GIANT) {
                applyHit({ f, segIdx: -1, pos: f.pos.clone() }, b, vLocal, f.pos);
              }
            }
          } else {
            applyHit(hit, b, vLocal, contact);
          }
          buzz(b, 1, 60);
          removeBall(b);
          continue;
        }

        // 2. Check sketchbook wall crossing -> paint splat (never bounces)
        const vz = Math.min(vLocal.z, b.pv.z);
        if (p.z < b.r && vz < -0.1 && p.y > floorY + 0.02) {
          const back = (b.r - p.z) / -vz;
          hitWall(b, p.x - vLocal.x * back, p.y - vLocal.y * back, -vz, vLocal);
          removeBall(b);
          continue;
        }

        // 3. Check floor contact -> burst into floor paint splat & remove (NO bouncing!)
        if (p.y <= floorY + b.r + 0.015) {
          splash.floorSplash(p.x, floorY, p.z, paintOf(b), b.kind === 'giant' ? 1.8 : 1);
          removeBall(b);
          continue;
        }

        b.pv.copy(vLocal); b.pw.copy(wv);
        if (b.t > LIFE || p.z > 6 || Math.abs(p.x) > 6) removeBall(b);
      }

      updatePageTimer(dt, touches);
      flyers.update(dt, time);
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

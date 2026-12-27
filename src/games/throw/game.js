// Throw! — Antique Origami Storybook & Random-Colour Fingertip Throw.
// - The open antique leather-bound storybook wall displays sepia-ink creature cutouts
//   on aged tea-stained parchment so bright sculpted folded origami pops clearly.
// - Creatures peel off into crisp flat-faceted folded paper and chase/swoop across the
//   full floor-to-ceiling depth of the room in varied-size schools & flocks.
// - Simple, effortless throwing on EITHER hand (or controller): your hand stays empty
//   when open; close/pinch your hand (or pull trigger) to pop a big random-colour paint
//   ball right at your fingertips, then swing and release to throw!
// - Single-hit animals and four-part heroes return in the player's colours.
//   Completed spreads come to life before the page turns.
import {
  Group, Mesh, SphereGeometry, MeshStandardMaterial,
  Vector3, Quaternion, Matrix4, Color,
} from '@iwsdk/core';
import { rand, pick, easeOutBack, glowPlane, sfx, createFx, tracker, PENTA, RAINBOW } from '../kit.js';
import { accentColorFor, BALL_COLORS, isHero } from './paper-roster.js';
import { createSplash } from './splash.js';
import { createSketchbook } from './sketchbook.js';
import { makeSwallow, throwKind, makeTrail, nextStrike, trackStrike, clearLeg } from './paper-swallow.js';
import { createFlyers } from './flyers.js';

const BALL_R = 0.044;         // ~8.8 cm glossy paint ball — big, clear, and juicy!
const G = 5.2;
const MAX_SPEED = 10.5, MIN_THROW = 0.65;
const FIT_WINDOW = 0.044, PEAK_LOOKBACK = 0.055, SAMPLE_KEEP = 0.11, THROW_BOOST = 1.18;
const MAX_FLYING = 14, LIFE = 5.5;
const PAGE_TIME = 180;
const STREAK_GAP = 4.5;
const AREA_GIANT = 0.16;
const ASSIST_MAX_TURN = 0.12, ASSIST_COS = Math.cos(10 * Math.PI / 180), ASSIST_PAD = 0.16;
const POP_IN_T = 0.13;

export default {
  create({ PW, PH, group, world, head = null, listener = null, origin = null, space = null }) {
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
    const _v = new Vector3(), _prev = new Vector3(), _vDir = new Vector3(), _zAxis = new Vector3(0, 0, 1);

    // `free`: unclipped group in wall coordinates
    const free = new Group();
    const freeEntity = world ? world.createTransformEntity(free) : null;
    if (!freeEntity) group.add(free);
    else { free.position.copy(wallPos); free.quaternion.copy(wallQ); }
    const fx = createFx(free);

    const ballsGroup = new Group();
    free.add(ballsGroup);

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

    // All clearance checks, including the 32 joints of a ribbon, use the
    // same tracked pose for this frame. Callers treat the point as read-only.
    const headPoint = new Vector3(0, 0, 1.25);
    function readHead() {
      if (head) head.getWorldPosition(headPoint).applyMatrix4(toWall);
    }
    readHead();

    // ---- antique storybook wall + wall/air/floor splashes ----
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

    const flyers = createFlyers({
      parent: free, PW, PH, floor: () => floorY, head: () => headPoint, sketchbook,
      world, parentEntity: freeEntity, toWall, listener, space,
      onReturnTrail: (pos, vel, col, rainbow) => {
        const c = rainbow ? pick(RAINBOW) : col;
        splash.trailDrop(pos, vel, c, 0.015, 0.32);
      },
      onReturnLand: slot => {
        page.landed++;
        const mainCol = slot.colors?.[0] ?? BALL_COLORS[0];
        const cols = slot.sectionColors
          ? slot.sectionColors.map((col,i) => slot.sectionRainbow?.[i] ? pick(RAINBOW) : col)
          : slot.rainbow ? RAINBOW : [mainCol];
        fx.ripple(slot.x, slot.y, cols[0], slot.r * 2.5);
        fx.burst(new Vector3(slot.x, slot.y, 0.03), { n: 18, colors: cols, tex: 'star', speed: 0.52, up: 0.18, grav: 0.4, life: 0.72, size: 0.018, spin: 5 });
        sfx.noise({ type: 'lowpass', f: 950, f2: 240, q: 0.9, a: 0.002, d: 0.09, peak: 0.12 });
        sfx.tone({ type: 'triangle', f: PENTA[Math.min(PENTA.length - 1, page.landed % PENTA.length)], d: 0.26, peak: 0.08 });
        if (page.got >= page.total && page.landed >= page.total && !page.complete) {
          completePage();
        }
      },
    });

    function cancelBolts() {
      for(let i=balls.length-1;i>=0;i--) if(balls[i].bird) removeBall(balls[i]);
      for(const [id,ball] of held) if(ball.bird) {
        held.delete(id);
        disposeBall(ball);
      }
    }

    function startPage(num) {
      cancelBolts();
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
      cancelBolts();
      page.over = true;
      page.overT = 0;
      page.turnDelay = 2.6;
      sfx.success();
      [0, 2, 4, 7, 9].forEach((i, k) => sfx.tone({ type: 'triangle', f: PENTA[i], at: 0.15 + k * 0.08, d: 0.45, peak: 0.09 }));
      fx.confetti(new Vector3(0, 0.05, 0.12), 54);
      syncHud();
    }

    function expirePage() {
      if (page.over) return;
      cancelBolts();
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
      cancelBolts();
      const nextNum = page.num + 1;
      sketchbook.turnPage(() => {
        startPage(nextNum);
      });
    }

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
      const comboBoost = 1 + Math.min(0.22, page.streak * 0.05);
      const baseBig = ball.kind === 'giant' ? 1.32 : (res.dragon ? 1.18 : 1.0);

      // Crisp, unobstructed mid-air paint contact burst at the exact contact point + paper confetti!
      splash.airSplash(contactPos ?? res.pos, vLocal, col, {
        rainbow: ball.rainbow,
        big: baseBig * comboBoost,
        reaction: hit.f.reaction,
      });
      fx.burst(contactPos ?? res.pos, { n: res.dragon ? 22 : Math.round(14 * comboBoost), colors: burstCols, tex: 'square', speed: 1.2, up: 0.25, grav: 1.3, life: 0.68, size: 0.020, spin: 7 });

      // Punchy wet slap + paper crunch + bass thump (plus prismatic harp / giant sub-boom!)
      sfx.noise({ type: 'lowpass', f: 1150, f2: 130, q: 1.1, a: 0.001, d: 0.19, peak: 0.48 });
      sfx.noise({ type: 'bandpass', f: 3200, f2: 1050, q: 1.5, a: 0.002, d: 0.14, peak: 0.20, at: 0.012 });
      sfx.tone({ type: 'sine', f: ball.kind === 'giant' ? 110 : (res.dragon ? 145 : 190), f2: ball.kind === 'giant' ? 42 : 65, a: 0.002, d: ball.kind === 'giant' ? 0.28 : 0.16, peak: ball.kind === 'giant' ? 0.24 : 0.17 });
      if (ball.rainbow) {
        [0, 2, 4, 7].forEach((i, k) => sfx.tone({ type: 'sine', f: PENTA[i] * 2, at: 0.03 + k * 0.045, d: 0.28, peak: 0.065 }));
      }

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

    // ---- random-colour pop-up paint balls (either hand or controller!) ----
    const ballGeo = new SphereGeometry(BALL_R, 24, 16);
    const giantGeo = new SphereGeometry(BALL_R * 1.9, 30, 18);
    const beadGeo = new SphereGeometry(0.011, 10, 8);

    const balls = [], held = new Map();
    let lastHands = [];
    const wasGrabbed = new Map();
    const pokeSeen = tracker();
    let lastCol = -1, spawnSeq = 0;

    function nextRandomBall() {
      const kind = throwKind(++spawnSeq);
      let col = pick(BALL_COLORS);
      if (col === lastCol) col = BALL_COLORS[(BALL_COLORS.indexOf(col) + 1) % BALL_COLORS.length];
      lastCol = col;
      return { kind, col };
    }

    function makeBall(kind = null, forcedCol = null) {
      const col = forcedCol ?? pick(BALL_COLORS), rainbow = kind === 'rainbow';
      const r = kind === 'giant' ? BALL_R * 1.9 : kind==='paperSwallow' ? .063 : BALL_R;
      const m = new Mesh(
        kind === 'giant' ? giantGeo : ballGeo,
        new MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.36, roughness: 0.16, metalness: 0.04 })
      );
      const h = glowPlane(r * 3.8, col, rainbow || kind === 'giant' ? 0.34 : 0.26);
      m.add(h);
      const bird = kind==='paperSwallow' ? makeSwallow(col) : null;
      if(bird) {
        m.add(bird);
        bird.scale.setScalar(.01);
        m.material.transparent=true;
      }
      // Orbiting paint-sparkle ring on Rainbow & Giant super-balls so you instantly know you popped a special!
      let orbit = null;
      if (rainbow || kind === 'giant') {
        orbit = new Group();
        const orbR = r * 1.48;
        for (let k = 0; k < 3; k++) {
          const a = (k / 3) * Math.PI * 2;
          const bCol = rainbow ? RAINBOW[(k * 2) % RAINBOW.length] : accentColorFor(col);
          const bead = new Mesh(beadGeo, new MeshStandardMaterial({ color: bCol, emissive: bCol, emissiveIntensity: 0.55, roughness: 0.2 }));
          bead.position.set(Math.cos(a) * orbR, Math.sin(a) * orbR * 0.35, Math.sin(a) * orbR);
          orbit.add(bead);
        }
        m.add(orbit);
      }
      m.scale.setScalar(0.01);
      return {
        m, halo: h, bird, orbit, col, kind, rainbow, r,
        peakHold: 0.8, prevHold: 0.8, born: 0, popT: 0,
        ema: new Vector3(), last: null, samp: [],
        pos: new Vector3(), vel: new Vector3(), pv: new Vector3(),
        t: 0, trailT: 0, hand: null,
      };
    }
    const paintOf = b => b.rainbow ? pick(RAINBOW) : b.col;
    // Real walls: the play space box sits 25 cm inside them. Behind the wall
    // in 'front' mode, the real wall is `gap` behind the glass (if scanned).
    function hitsRoomWall(b) {
      const sp = space?.();
      if (!sp?.scanned) return false;
      const m = 0.25 - b.r;
      if (b.pos.x < sp.x0 - m || b.pos.x > sp.x1 + m || b.pos.z > sp.z1 + m) return true;
      const back = sp.mode === 'around' ? sp.z0 - m : -sp.gap + b.r;
      return b.pos.z < back;
    }

    function disposeBall(b) {
      b.trail?.dispose();
      b.disposed=true;
      b.m.removeFromParent();
      b.m.traverse(o => { if (o.geometry && o.geometry !== ballGeo && o.geometry !== giantGeo && o.geometry !== beadGeo) o.geometry.dispose(); o.material?.dispose(); });
    }
    function removeBall(b) { const i = balls.indexOf(b); if (i >= 0) balls.splice(i, 1); disposeBall(b); }

    // Fingertip point (`shape.tip`) for tracked hands — throws come cleanly off the fingertips!
    function throwPoint(h, out) {
      const s = h.shape;
      if (s?.tip) return out.set(s.tip.x, s.tip.y, s.tip.z);
      if (s) return out.set(s.palm.x, s.palm.y, s.palm.z);
      return out.set(h.x, h.y, h.z);
    }

    // Combined pinch + finger-curl hold metric (0 open .. 1 pinched/closed)
    function holdMetric(h) {
      if (!h.shape) return h.active ? 1 : 0;
      return Math.max(h.shape.pinch ?? 0, h.shape.curl ?? 0);
    }

    function wantsRelease(h, b, dt = 0.016) {
      const m = holdMetric(h);
      if (!h.shape) return !h.active; // controller trigger release
      b.peakHold = Math.max(b.peakHold ?? m, m);
      const openRate = dt > 1e-4 ? ((b.prevHold ?? m) - m) / dt : 0;
      b.prevHold = m;
      if (m < 0.34) return true;
      if (b.peakHold - m > 0.17 && openRate > 1.35) return true;
      return false;
    }

    function fitVelocity(samp, end, out) {
      const t1 = samp[end].t;
      let n = 0, sw = 0, st = 0, stt = 0, sx = 0, sy = 0, sz = 0, stx = 0, sty = 0, stz = 0;
      for (let i = end; i >= 0 && t1 - samp[i].t <= FIT_WINDOW; i--) {
        const q = samp[i], t = q.t - t1;
        const w = 1.0 + 1.5 * (1 + t / FIT_WINDOW);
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
      let fit = null;
      for (let j = b.samp.length - 1; j >= 2; j--) {
        if (nowSampleT - b.samp[j].t > PEAK_LOOKBACK) break;
        if (fitVelocity(b.samp, j, v) && (!fit || v.lengthSq() > fit.lengthSq())) {
          fit = (fit ?? new Vector3()).copy(v);
        }
      }
      if (fit) best.copy(fit);
      best.multiplyScalar(THROW_BOOST);
      const horiz = Math.hypot(best.x, best.z);
      if (horiz > 1.1) best.y += Math.min(0.32, horiz * 0.045);
      return best.clampLength(0, MAX_SPEED);
    }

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
      if (b.bird) {
        b.bird.scale.setScalar(1);
        b.bird.rotation.set(0,0,0);
        b.m.material.visible=false;
        b.seen=[];
        b.trail=makeTrail(ballsGroup,b.col);
        b.trail.add(p0,v0,headPoint);
      }
      b.m.removeFromParent();
      b.m.visible = true;
      b.m.scale.setScalar(1);
      b.pos.copy(p0);
      b.vel.copy(v0);
      b.pv.copy(v0);
      b.m.position.copy(p0);
      ballsGroup.add(b.m);
      b.t = 0; b.trailT = 0; b.hand = h?.id ?? null;
      balls.push(b);
      if (quiet) return;
      page.throws++;
      if (!page.started && !page.over) { page.started = true; syncHud(); }
      sfx.noise({ type: 'bandpass', f: 780, f2: 1950, q: 1.1, a: 0.006, d: 0.13, peak: 0.12 });
      h?.buzz?.(0.35, 25);
      while (balls.length > MAX_FLYING) removeBall(balls[0]);
    }

    const _c = new Color();
    function styleBall(b) {
      if (b.bird && !b.trail) {
        const k=Math.min(1,Math.max(0,(b.popT-.06)/.28));
        b.bird.scale.set(.04+.96*k*k,k,k);
        b.bird.rotation.z=.12*Math.sin((time-b.born)*5);
        b.m.material.opacity=1-k;
        b.m.material.visible=k<1;
      }
      if (b.rainbow) {
        _c.setHSL((time * 0.7 + b.born) % 1, 0.95, 0.55);
        b.m.material.color.copy(_c);
        b.m.material.emissive.copy(_c);
        b.halo.material.color.copy(_c);
      }
      if (b.orbit) {
        b.orbit.rotation.y = (time - b.born) * 4.2;
        b.orbit.rotation.x = Math.sin((time - b.born) * 2.6) * 0.45;
      }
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

    const clearHop=(a,b)=>clearLeg(a,b,headPoint,flyers.room,floorY);
    function finishBolt(b) {
      fx.burst(b.pos,{n:16,colors:[b.col,0xfff4d9,accentColorFor(b.col)],tex:'square',
        speed:.88,up:.28,grav:1.2,life:.48,size:.018,spin:8});
      removeBall(b);
    }
    function strike(b,hit) {
      applyHit(hit,b,b.vel,hit.pos);
      buzz(b,.7,35);
      b.seen.push(hit.f);
      b.chainStart ??= b.t;
      const next=b.seen.length<3 && nextStrike(b.pos,b.seen,flyers.aimTargets(),clearHop);
      if(!next) return finishBolt(b);
      b.leg={f:next.f,segIdx:next.segIdx,sections:next.f.sectionsHit,
        from:b.pos.clone(),goal:next.pos.clone(),age:0,
        duration:.15+.11*b.pos.distanceTo(next.pos)};
    }
    function flyHop(b,dt) {
      const leg=b.leg;
      const hit=trackStrike(leg,flyers.aimTargets(leg.f));
      if(page.over || !hit || b.t-b.chainStart>.85 ||
        leg.from.distanceTo(hit.pos)>1.95 || !clearHop(b.pos,hit.pos)) return finishBolt(b);
      leg.goal.copy(hit.pos);
      const u=Math.min(1,(leg.age+=dt)/leg.duration);
      b.pos.lerpVectors(leg.from,leg.goal,u);
      b.pos.y+=.13*Math.sin(Math.PI*u);
      if(!clearHop(_prev,b.pos) || hitsRoomWall(b)){
        b.pos.copy(_prev);
        return finishBolt(b);
      }
      b.vel.subVectors(b.pos,_prev).divideScalar(Math.max(.001,dt));
      poseBolt(b);
      if(u===1) strike(b,hit);
    }
    function poseBolt(b) {
      b.m.position.copy(b.pos);
      b.m.rotation.set(-Math.atan2(b.vel.y,Math.hypot(b.vel.x,b.vel.z)),
        Math.atan2(b.vel.x,b.vel.z),.14*Math.sin(b.t*14),'YXZ');
      b.trail.add(b.pos,b.vel,headPoint);
    }

    // ---- every frame ----
    let disposed = false, time = 0;

    function updatePageTimer(dt, touches) {
      pokeSeen.tick();
      if (!page.over && !sketchbook.turning) {
        for (const q of touches) {
          if (!q.inArea || q.d > 0.075) continue;
          const slot = sketchbook.slotAt(q.x, q.y);
          if (slot && pokeSeen(q, slot.id)) {
            if (flyers.peelSlot(slot)) {
              if (!page.started) { page.started = true; syncHud(); }
              fx.burst(new Vector3(slot.x, slot.y, 0.025), { n: 8, colors: [0xefe3cb, 0xffd54f], tex: 'star', speed: 0.28, up: 0.2, grav: 0.3, life: 0.45, size: 0.013, spin: 4 });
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

    function update(rawDt, t, touches = [], hands = []) {
      const dt = Math.min(rawDt, 0.05);
      time += dt; lastHands = hands;
      syncFrame();
      readHead();

      // Both hands can pop & throw random-colour paint balls independently!
      for (const h of hands) {
        const metric = holdMetric(h);
        const was = wasGrabbed.get(h.id) ?? false;
        const grabbedNow = metric > 0.46;
        wasGrabbed.set(h.id, grabbedNow);

        throwPoint(h, _v);

        // Close/pinch hand (or pull controller trigger) -> pop a big random-colour paint ball!
        if (!held.has(h.id) && grabbedNow && !was && h.z > 0.05) {
          const next = nextRandomBall();
          const b = makeBall(next.kind, next.col);
          b.born = time;
          b.popT = 0;
          b.peakHold = metric;
          b.prevHold = metric;
          b.last = _v.clone();
          b.m.position.copy(_v);
          b.samp.push({ t: time, x: _v.x, y: _v.y, z: _v.z });
          free.add(b.m);
          held.set(h.id, b);
          sfx.tone({ type: 'sine', f: next.kind === 'giant' ? 280 : 480, f2: next.kind === 'giant' ? 420 : 760, a: 0.003, d: 0.075, peak: 0.07 });
          h.buzz?.(0.32, 20);
        }

        const b = held.get(h.id);
        if (b) {
          if (b.last && dt >= 1e-4) {
            const inst = _prev.subVectors(_v, b.last).divideScalar(dt).clampLength(0, 18);
            b.ema.lerp(inst, 1 - Math.exp(-dt / 0.032));
          }
          b.samp.push({ t: time, x: _v.x, y: _v.y, z: _v.z });
          while (b.samp.length && time - b.samp[0].t > SAMPLE_KEEP) b.samp.shift();
          b.last = (b.last ?? new Vector3()).copy(_v);
          b.m.position.copy(_v);
          b.popT += dt;
          b.m.scale.setScalar(Math.max(0.01, easeOutBack(Math.min(1, b.popT / POP_IN_T))));
          styleBall(b);

          if (wantsRelease(h, b, dt)) {
            const vel = releaseVelocity(b);
            held.delete(h.id);
            if (vel.length() >= MIN_THROW && h.z > 0.05) {
              launch(b, vel, h);
            } else {
              // Opened gently without swinging -> pops harmlessly away instead of sticking!
              fx.burst(_v, { n: 6, colors: [paintOf(b), 0xffffff], tex: 'dot', speed: 0.25, up: 0.1, grav: 0.5, life: 0.28, size: 0.012 });
              disposeBall(b);
            }
          }
        }
      }

      for (const [id, b] of held) {
        if (!hands.find(q => q.id === id)) { held.delete(id); disposeBall(b); }
      }

      // Thrown balls in flight (ballistic integration + swept segment collision + chunky paint wake)
      for (const b of balls.slice()) {
        if(b.disposed) continue;
        b.t += dt; styleBall(b);
        _prev.copy(b.pos);
        if (b.leg) { flyHop(b,dt); continue; }
        const drag = Math.exp(-0.06 * dt);
        b.vel.x *= drag; b.vel.z *= drag;
        b.vel.y = b.vel.y * drag - G * dt;
        b.pos.addScaledVector(b.vel, dt);
        b.m.position.copy(b.pos);
        const spd = b.vel.length();
        if (b.bird) poseBolt(b);
        else if (spd > 0.35) {
          _vDir.copy(b.vel).divideScalar(spd);
          b.m.quaternion.setFromUnitVectors(_zAxis, _vDir);
          const stretch = 1 + Math.min(0.32, spd * 0.042);
          const sq = 1 / Math.sqrt(stretch);
          b.m.scale.set(sq, sq, stretch);
        } else {
          b.m.scale.setScalar(1);
        }

        if ((b.trailT += dt) >= 0.016) {
          b.trailT = 0;
          splash.trailDrop(b.pos, b.vel, b.rainbow ? pick(RAINBOW) : b.col, b.r * 0.36, 0.26);
        }

        const extraR = b.kind === 'giant' ? AREA_GIANT : 0;
        const hit = !page.over ? flyers.hitTest(b.pos, b.r + extraR, _prev) : null;
        if (hit) {
          if(b.bird) {
            b.pos.copy(hit.contact ?? hit.pos);
            strike(b,hit);
            continue;
          }
          const contact = (hit.contact ?? b.pos).clone().lerp(hit.pos, 0.5);
          if (b.kind === 'giant') {
            applyHit(hit, b, b.vel, contact);
            for (const f of flyers.list.slice()) {
              if (f === hit.f || (f.state !== 'fly' && f.state !== 'out')) continue;
              if (!isHero(f.kind) && f.pos.distanceTo(b.pos) < f.hitRadius + b.r + AREA_GIANT) {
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

        // The wall is only its own pane (Kas 2026-12-07: no more invisible
        // sheet across the room). A ball past its edges flies on behind it.
        const vz = Math.min(b.vel.z, b.pv.z);
        if (_prev.z >= b.r && b.pos.z < b.r && vz < -0.08 && b.pos.y > floorY + 0.02) {
          const back = Math.min(dt, Math.max(0, (b.r - b.pos.z) / -vz));
          const wx = b.pos.x - b.vel.x * back, wy = b.pos.y - b.vel.y * back;
          if (Math.abs(wx) < PW / 2 + b.r && Math.abs(wy) < PH / 2 + b.r) {
            hitWall(b, wx, wy, -vz, b.vel);
            removeBall(b);
            continue;
          }
        }
        // From behind a free-standing wall: the ball bursts on the back of the pane.
        if (_prev.z <= -b.r && b.pos.z > -b.r && b.vel.z > 0.08 && Math.abs(b.pos.x) < PW / 2 + b.r && Math.abs(b.pos.y) < PH / 2 + b.r) {
          splash.airSplash(b.pos, b.vel, paintOf(b), { rainbow: b.rainbow, big: b.kind === 'giant' ? 1.6 : 1 });
          buzz(b, 0.4, 30);
          removeBall(b);
          continue;
        }
        // The real room's walls (SDK room scan, src/wall/play-space.js): burst there.
        if (hitsRoomWall(b)) {
          splash.airSplash(b.pos, b.vel, paintOf(b), { rainbow: b.rainbow, big: b.kind === 'giant' ? 1.6 : 1 });
          removeBall(b);
          continue;
        }

        if (b.pos.y <= floorY + b.r + 0.015) {
          splash.floorSplash(b.pos.x, floorY, b.pos.z, paintOf(b), b.kind === 'giant' ? 1.8 : 1);
          removeBall(b);
          continue;
        }

        b.pv.copy(b.vel);
        if (b.t > LIFE || Math.abs(b.pos.z) > 7 || Math.abs(b.pos.x) > 7) removeBall(b);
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
      ballsGroup.removeFromParent();
      free.removeFromParent();
      free.traverse(o => { o.geometry?.dispose(); if (o.material) { if (o.material.map && !o.material.map.userData?.shared) o.material.map.dispose(); o.material.dispose(); } });
      if (freeEntity) { try { freeEntity.dispose({ disposeResources: false }); } catch { /* gone */ } }
      ballGeo.dispose(); giantGeo.dispose(); beadGeo.dispose();
    }

    startPage(1);
    if (origin) sketchbook.spillIn(origin);

    const api = {
      update, dispose, state: page, page, flyers, sketchbook, balls, held, splash,
      toWorld, toWall, group, makeBall, launch,
      startPage, flipToNextPage, expirePage,
      get disposed() { return disposed; },
    };
    if (import.meta.env?.DEV) window.__throw = api;
    return api;
  },
};

// Metres from the glass. Positive Z is the player's side.
export const DEPTH = 4.2, CLEAR = .58, NEAR = .35, FAR = .48;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const point = () => ({ x: 0, y: 0, z: 0 });
function set(p, x, y, z) { p.x = x; p.y = y; p.z = z; }
function copy(p, q) { set(p, q.x, q.y, q.z); }

// Minimum separation in the relative frame. Both palm and target move in one tick.
export function swept(a, b, c, d, radius) {
  const x = a.x - c.x, y = a.y - c.y, z = a.z - c.z;
  const dx = b.x - d.x - x, dy = b.y - d.y - y, dz = b.z - d.z - z;
  const t = clamp(-(x*dx + y*dy + z*dz) / (dx*dx + dy*dy + dz*dz || 1), 0, 1);
  return (x + t*dx)**2 + (y + t*dy)**2 + (z + t*dz)**2 <= radius*radius;
}

export function dodged(eye, x, y) {
  return Math.abs(eye.x - x) >= .18 || eye.y <= y - .15 || eye.y >= y + .2;
}

export function safeZ(eye, x, y) {
  return eye.z - Math.sqrt(Math.max(0, CLEAR*CLEAR - (x-eye.x)**2 - (y-eye.y)**2));
}

export function duration(phase, tier, rally) {
  return 1.52 / (1 + (phase-1)*.18 + tier*.13 + rally*.16);
}

export function layout(w, h, eye) {
  const dist = clamp(eye.z, .5, 2.5);
  const view = 1 + DEPTH / dist;
  const scale = Math.min(1.24, w*view/5.5, h*view/4.02);
  const sillY = clamp(eye.y-.57, -h*.5, -h*.5+.07);
  return {
    w, h, scale, sillY, baseEyeY: eye.y,
    bossY: clamp(-eye.y * DEPTH / dist, -h*view*.72, h*view*.72) - .06*scale,
    chestY: clamp(eye.y-.405, sillY+.12, h*.42),
    medalY: sillY+.063
  };
}

function shot() {
  return { p: point(), prev: point(), a: point(), b: point(), mode: 'off', kind: 'orb',
    twin: false, delay: 0, t: 0, duration: 1, spin: 0, lift: 0, rally: 0, bats: 0, power: 1, side: 1 };
}

function hand() {
  return { p: point(), prev: point(), open: false, tracked: false, ready: false, kick: 0, normal: point(), wrist: point() };
}

const pattern = ['orb','fire','orb','melon','orb','fire','orb','orb','fire','melon'];
const frenzy = ['orb','fire','orb','melon','fire','orb','orb','fire','orb','fire'];

// State and effects stay separate. emit runs synchronously and borrows the given point.
export function fight(field, emit) {
  const { scale, chestY, bossY, baseEyeY, w, medalY } = field;
  const s = {
    time: 0, phase: 1, hp: 3, tier: 0, crowns: 0, mode: 'playing', victory: 0,
    shots: [shot(), shot()], hands: [hand(), hand()], bubble: { p: point(), prev: point(), age: 0, active: false },
    pan: 0, stun: 0, hit: 0, laugh: 0, swing: 0, swingSide: 1, burst: 0, dodge: 0,
    wait: .15, warning: 0, kind: 'orb', fake: false, side: 1, nextPan: 19,
    medal: { x: 0, y: medalY, z: .22 }
  };
  let count = 0, orbs = 0;
  const origin = point();
  function track(hands, glass, dt) {
    for (let i = 0; i < 2; i++) {
      const h = s.hands[i];
      let src;
      for (let k = 0; k < hands.length; k++) {
        if (hands[k].id === (i ? 'right' : 'left') && hands[k].hand) src = hands[k].shape;
      }
      h.kick = Math.max(0, h.kick-dt);
      h.ready = h.open;
      h.tracked = !!src?.palm && Number.isFinite(src.palm.x+src.palm.y+src.palm.z);
      h.open = h.tracked && src.curl < .58;
      if (!h.tracked) continue;
      copy(h.prev, h.p);
      set(h.p, src.palm.x, src.palm.y, src.palm.z-glass);
      if (!h.ready) copy(h.prev, h.p);
      if (src.normal) copy(h.normal, src.normal);
      if (src.wrist) set(h.wrist, src.wrist.x, src.wrist.y, src.wrist.z-glass);
      else set(h.wrist, h.p.x, h.p.y-.1, h.p.z);
    }
  }

  function slap(target, radius) {
    for (let i = 0; i < 2; i++) {
      const h = s.hands[i];
      if (h.open && h.ready && Math.max(h.p.z,h.prev.z) > .23 &&
          swept(h.prev, h.p, target.prev, target.p, radius)) return h;
    }
  }

  function windup(eye) {
    const deck = s.phase === 3 ? frenzy : pattern;
    s.kind = s.stun > 0 ? 'orb' : deck[count % deck.length];
    s.side = count % 2 ? -1 : 1;
    s.fake = s.tier === 2 && count % 3 === 1 && s.stun <= 0;
    s.warning = (s.kind === 'fire' ? .89 : s.stun > 0 ? .15 : .48) + (s.fake ? .38 : 0);
    set(origin, clamp(eye.x, -w*.34, w*.34), baseEyeY, 0);
    emit('warn', origin, s.kind);
    count++;
  }

  function inbound(b, eye) {
    const fire = b.kind === 'fire';
    const lane = b.side * (b.twin ? .198 : s.phase > 1 ? .13 : .055);
    const x = fire ? origin.x : clamp(eye.x+lane, -w*.36, w*.36);
    // A close upright player needs a slightly lower catch, otherwise the head
    // exclusion sphere can cut off the entire swat zone on a small wall.
    const drop = Math.sqrt(Math.max(0, CLEAR**2 - Math.max(0,eye.z-NEAR-.035)**2));
    const y = fire ? baseEyeY : Math.min(chestY,baseEyeY-drop);
    set(b.b, x, y, clamp(safeZ(eye,x,y)-.004, NEAR, FAR));
    b.mode = 'in';
    b.t = 0;
    b.duration = duration(s.phase,s.tier,b.rally) * (fire ? 1.13 : 1);
    b.spin = b.side * scale * (fire ? .36 : s.phase > 1 ? .48 + .1*s.tier : .12);
    b.lift = (fire ? .35 : .66)*scale;
  }

  function launch(eye) {
    const twin = s.kind === 'orb' && s.phase === 2 && orbs % 3 === 1 && !s.stun;
    for (let i = 0; i < (twin ? 2 : 1); i++) {
      const b = s.shots[i];
      b.twin = twin;
      b.kind = s.kind;
      b.rally = 0;
      b.bats = s.stun || twin || s.phase === 1 ? 0 : s.phase - 1 + orbs%2;
      b.side = i ? -s.side : s.side;
      b.delay = i*.21;
      set(b.a, b.side*1.46*scale, bossY+.35*scale, -DEPTH+.55*scale);
      copy(b.p, b.a);
      inbound(b,eye);
    }
    if (s.kind === 'orb') orbs++;
    s.swing = .35; s.swingSide = s.side;
    emit('throw',s.shots[0].a,s.kind);
  }

  function send(b, h) {
    const bias = clamp((h.p.x-h.prev.x)*3 - h.normal.x*.12,-.28,.28);
    b.mode = 'out'; b.t = 0; b.duration = .54 - b.rally*.044;
    b.power = s.pan > 0 ? 2 : 1;
    copy(b.a,b.p);
    const target = b.kind === 'melon' ? .21 : s.phase === 1 ? .93 : s.phase === 2 ? -.65 : .1;
    set(b.b, scale*bias,bossY+scale*target,-DEPTH+.8*scale);
    b.spin = -b.side*.22 + bias;
    b.lift = .36*scale;
    h.kick = .24;
    emit(b.power === 2 ? 'bong' : 'slap',b.p,b.rally);
  }

  function impact(b, eye) {
    b.mode = 'off';
    if (b.kind === 'melon') {
      s.stun = 3.5; s.hit = .28;
      emit('splat',b.p);
      return;
    }
    if (b.rally < b.bats && !s.stun) {
      b.rally++; b.side *= -1;
      s.swing = .28; s.swingSide = b.side;
      copy(b.a,b.p);
      inbound(b,eye);
      emit('bat',b.p,b.rally);
      return;
    }
    s.hp = Math.max(0,s.hp-b.power);
    s.hit = .48;
    emit('hit',b.p,b.rally);
    if (s.hp) return;
    s.shots[0].mode = s.shots[1].mode = 'off';
    s.burst = .95;
    emit(s.phase === 1 ? 'hat' : s.phase === 2 ? 'wood' : 'win',b.p);
    if (s.phase === 3) {
      s.crowns = s.tier+1;
      s.tier = Math.min(2,s.tier+1);
      s.mode = 'won'; s.victory = 0;
      s.bubble.active = false; s.pan = 0;
    } else {
      s.phase++; s.hp = 3; count = orbs = 0;
    }
  }

  function travel(b,dt,eye) {
    if (b.delay > 0) { b.delay -= dt; return; }
    copy(b.prev,b.p);
    b.t += dt;
    const incoming = b.mode === 'in', fire = b.kind === 'fire';
    // The last 22% of the time covers just 13 cm. A shallow ease gives a
    // gentle catch window even on a fast rebound.
    const u = Math.min(1,b.t/b.duration);
    const split = 1 - .13/(b.b.z-b.a.z);
    const k = !incoming ? u : u < .78 ? u/.78*split : split+(1-split)*(1-((1-u)/.22)**2);
    const arc = 4*k*(1-k);
    set(b.p, b.a.x+(b.b.x-b.a.x)*k+b.spin*arc,
      b.a.y+(b.b.y-b.a.y)*k+b.lift*arc, b.a.z+(b.b.z-b.a.z)*k);
    const limit = safeZ(eye,b.p.x,b.p.y);
    const close = b.p.z >= limit;
    b.p.z = Math.min(b.p.z,limit);
    if (!incoming) {
      if (u >= 1) impact(b,eye);
    } else if (fire) {
      if (close || u >= 1) {
        const clear = dodged(eye,b.b.x,b.b.y);
        if (clear) s.dodge = .33;
        else { s.laugh = .75; b.rally = 0; }
        emit(clear ? 'dodge' : 'bonk',b.p);
        b.mode = 'off';
      }
    } else {
      const h = b.p.z >= NEAR && slap(b, s.pan ? .237 : .147);
      if (h) send(b,h);
      else if (b.t > b.duration+.18) b.mode = 'off';
    }
  }

  function bubble(dt,eye) {
    const q = s.bubble;
    if (!q.active && s.time >= s.nextPan) {
      q.active = true; q.age = 0;
      s.nextPan = s.time + 18 + Math.random()*4;
      emit('bubble',q.p);
    }
    if (!q.active) return;
    q.age += dt;
    copy(q.prev,q.p);
    const x = -Math.min(.282,w*.32) + .026*Math.sin(q.age*2);
    const y = chestY+.046*Math.sin(q.age*3);
    const t = Math.min(1,q.age/1.55);
    set(q.p,x,y+.24*(1-t),Math.min(.365-2.2*(1-t)**2,safeZ(eye,x,y+.24*(1-t))));
    if (q.age <= dt) copy(q.prev,q.p);
    const h = q.p.z >= NEAR && slap(q,.168);
    if (h) {
      h.kick = .3; s.pan = 12; q.active = false;
      emit('pop',q.p);
    } else if (q.age > 7) q.active = false;
  }

  function step(dt, eye, hands, touches, glass = 0) {
    track(hands,glass,dt);
    s.time += dt;
    s.hit = Math.max(0,s.hit-dt); s.swing = Math.max(0,s.swing-dt);
    s.burst = Math.max(0,s.burst-dt); s.dodge = Math.max(0,s.dodge-dt);
    s.stun = Math.max(0,s.stun-dt); s.laugh = Math.max(0,s.laugh-dt);
    s.pan = Math.max(0,s.pan-dt);
    if (s.mode === 'won') {
      s.victory += dt;
      for (let i=0;i<touches.length;i++) {
        const tip = touches[i], h = s.hands[tip.id === 'right' ? 1 : 0];
        if (!h.tracked || Math.hypot(tip.x,tip.y-medalY,tip.d-glass-s.medal.z) > .086) continue;
        s.mode = 'playing'; s.hp = 3; s.phase = 1; count = orbs = 0;
        s.burst = s.stun = s.hit = s.laugh = s.victory = 0;
        s.wait = .12; s.nextPan = s.time+19;
        emit('rematch',s.medal);
        break;
      }
      return;
    }
    bubble(dt,eye);
    let busy = false;
    for (let i=0;i<2;i++) {
      const b = s.shots[i];
      if (b.mode !== 'off') { travel(b,dt,eye); busy = true; }
    }
    if (busy) s.wait = s.burst || (s.stun ? .06 : .29);
    else if (s.warning > 0) {
      s.warning = Math.max(0,s.warning-dt);
      if (!s.warning) launch(eye);
    } else if ((s.wait -= dt) <= 0) windup(eye);
  }
  return { state:s,step };
}

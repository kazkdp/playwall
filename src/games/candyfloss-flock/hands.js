import { clamp, dist, point, sizeOf, wind, winding, choose, launch, restart, smooth } from './round.js';

const finite = (p) => p && Number.isFinite(p.x + p.y + p.z);
const grip = (h) => h.shape?.palm ?? h;
export const DROP = -0.034,
  REACH = 0.158;
function handPoint(h, glassZ, out) {
  const p = grip(h);
  out.x = p.x;
  out.y = p.y;
  out.z = p.z - glassZ;
  return out;
}

// PlaySystem already resolves IWSDK hand/controller poses and reserves the
// home ring. The stick follows a palm without needing a held grab gesture.
export function controls(s, glassZ) {
  const { bowl, prize } = s.view;
  const local = point(),
    previous = point(),
    test = point(),
    predicted = point();
  const u = {
    owner: null,
    tip: point(),
    tracked: false,
    wobble: 0,
    lifted: false,
    pet: point(),
    held: null,
    squeezed: false,
    bounce: 0,
    petTint: 0,
    recycle: point(),
  };
  let lost = 0,
    high = 0,
    back = 0,
    vx = 0,
    linger = 0,
    wasPrize = false;
  function clear() {
    u.owner = null;
    u.tracked = u.lifted = false;
    high = back = vx = lost = 0;
    s.target = -1;
  }
  function pet(dt, hands, t, sound) {
    if (!wasPrize) {
      u.bounce = 0;
      u.petTint = s.seats[s.special]?.tint ?? 0;
      Object.assign(u.pet, prize);
      wasPrize = true;
    }
    const p = u.pet;
    let holding = false;
    for (let i = 0; i < hands.length; i++) {
      const h = hands[i];
      if (!finite(grip(h)) || (u.held && u.held !== h.id)) continue;
      handPoint(h, glassZ, test);
      const squeeze = h.active || h.shape?.curl > 0.64;
      if (!u.held && dist(p, test) < 0.125 && (squeeze || h.shape?.normal?.y > 0.15)) {
        u.held = h.id;
        linger = 0.35;
      }
      if (u.held === h.id) {
        if (squeeze || h.shape?.normal?.y > 0.15) linger = 0.16;
        else linger -= dt;
        if (linger > 0 && !h.end) {
          holding = true;
          p.x = test.x;
          p.y = test.y + 0.069;
          p.z = test.z;
          if (squeeze && !u.squeezed) {
            u.petTint = (u.petTint + 1) % 5;
            sound?.bleat(u.petTint);
            h.buzz?.(0.19, 42);
          }
          u.squeezed = !!squeeze;
        }
        break;
      }
    }
    if (!holding) {
      if (u.held) u.bounce = 1;
      u.held = null;
      u.squeezed = false;
      u.bounce = Math.max(0, u.bounce - dt);
      const k = 1 - Math.exp(-7 * dt);
      p.x += (prize.x - p.x) * k;
      p.z += (prize.z - p.z) * k;
      p.y += (prize.y + 0.017 * Math.sin(t * 4) + 0.14 * u.bounce * Math.abs(Math.sin(10 * u.bounce)) - p.y) * k;
    }
  }
  function update(dt, hands, t, sound) {
    if (s.phase === 'prize') pet(dt, hands, t, sound);
    if (
      s.phase === 'finish' ||
      s.phase === 'countdown' ||
      s.burst > 0 ||
      (s.delivered === 12 && s.phase !== 'prize')
    ) {
      clear();
      return;
    }
    let hand = null,
      best = 0.28;
    for (let i = 0; i < hands.length; i++) {
      const h = hands[i];
      if (h.id === u.held || !finite(grip(h))) continue;
      handPoint(h, glassZ, test);
      test.y -= DROP;
      test.z -= REACH;
      const d = dist(test, bowl);
      if (u.owner === h.id && d < 0.72) {
        hand = h;
        break;
      }
      if (!u.owner && d < best) {
        hand = h;
        best = d;
      }
    }
    if (!hand) {
      if ((lost += dt) > 0.22) clear();
      wind(s.wind, null, dt);
      u.tracked = false;
      u.lifted = false;
      high = back = vx = 0;
      s.target = -1;
      return;
    }
    lost = 0;
    u.owner = hand.id;
    const p = handPoint(hand, glassZ, u.tip);
    p.y -= DROP;
    p.z -= REACH;
    local.x = p.x - bowl.x;
    local.y = p.y - bowl.y;
    local.z = p.z - bowl.z;
    const continuous = u.tracked && dt > 0 && dt <= 0.12 && dist(p, previous) < 0.016 + dt * 2.6;
    if (!continuous) {
      high = vx = 0;
      u.lifted = false;
      s.wind.valid = false;
    }
    u.tracked = true;
    const old = sizeOf(s.wind.turns);
    if (wind(s.wind, local, dt)) {
      Object.assign(u.recycle, p);
      s.wind = winding();
      s.burst = 0.82;
      sound?.burst();
      clear();
      return;
    }
    if (s.phase === 'prize' && s.wind.turns > 0.075) {
      const w = s.wind;
      restart(s);
      s.wind = w;
      wasPrize = false;
      u.held = null;
      sound?.bell(1);
    }
    const size = sizeOf(s.wind.turns);
    if (size > old) {
      sound?.bleat(size);
      hand.buzz?.(0.14, 28);
    }
    const k = 1 - Math.exp(-13 * dt);
    vx += ((continuous ? (p.x - previous.x) / dt : 0) - vx) * k;
    u.wobble += (clamp(-vx * 0.44, -0.4, 0.4) - u.wobble) * k;
    if (size && local.y > 0.109 && continuous) {
      if (!u.lifted) back = p.z;
      u.lifted = true;
      back = Math.max(back, p.z);
      high = local.y > 0.185 ? high + dt : 0;
      s.target = choose(s, p, vx * 0.29, predicted);
      // A short push, release of select, or simply presenting it up high.
      if ((back - p.z > 0.042 || hand.end || high > 0.48) && launch(s, s.target, p)) {
        hand.buzz?.(0.16, 35);
        sound?.pop();
        clear();
      }
    } else {
      u.lifted = false;
      high = 0;
      s.target = size ? choose(s, p, 0, predicted) : -1;
    }
    Object.assign(previous, p);
  }
  return { u, update };
}

export function sample(t, bowl, tip) {
  const phase = t % 5.6,
    a = phase * 3.4;
  tip.x = bowl.x + 0.096 * Math.cos(a);
  tip.z = bowl.z + 0.096 * Math.sin(a);
  tip.y = bowl.y + 0.034 + 0.143 * smooth((phase - 3.32) / 0.94);
  return Math.min(1.92, phase * 0.57) * (1 - smooth((phase - 5) / 0.6));
}

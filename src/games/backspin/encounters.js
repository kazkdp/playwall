import { mix, smooth, point, intersect, divert } from './flight.js';

const waves = ['sentry', 'patrol', 'line', 'wheel', 'escort', 'admiral'];
const counts = [1, 2, 3, 4, 3, 1];

export function formation(a, round) {
  const index = round % waves.length, mirror = Math.floor(round / waves.length) % 2 ? -1 : 1;
  const squad = { kind: waves[index], round, mirror, age: 0, a, bots: [], keys: [], rest: 0 };
  for (let i = 0; i < counts[index]; i++) {
    const boss = index === 5;
    const side = mirror * (index === 2 ? -1 : i % 2 ? -1 : 1);
    const b = {
      i, side, boss, scale: a.s * (boss ? 1.46 : 1),
      body: point(), shield: point(), keys: [], enter: 0, dead: 0, knock: 0, jolt: 0,
    };
    for (const slot of boss ? [-1, 0, 1] : [0]) {
      const key = { ...point(), slot, off: false };
      b.keys.push(key);
      squad.keys.push(key);
    }
    squad.bots.push(b);
  }
  return squad;
}

// Sockets are shared with the actual model parts. All robots launch from
// the clock gate. Even a still sentry has a slight hover and blinking eyes.
export function updateSquad(squad, dt, gate) {
  squad.age += dt;
  const { kind, a, mirror } = squad;
  for (const b of squad.bots) {
    b.knock = Math.max(0, b.knock - dt);
    b.jolt = Math.max(0, b.jolt - dt);
    if (b.dead) { b.dead += dt; continue; }
    const { i, side, scale } = b;
    const t = squad.age;
    b.enter = smooth(0, 1.05, t - .19*i);
    let x = 0, y = .008 * Math.sin(t*2.3 + 2*i), z = 0;
    if (kind === 'sentry') x = -.056*side;
    if (kind === 'patrol') {
      x = (i ? .204 : -.204)*mirror + .061*Math.sin(t*.78);
      y += .059*Math.sin(t*.9 + i*Math.PI);
    }
    if (kind === 'line') x = (i-1)*.227*mirror;
    if (kind === 'wheel') {
      const theta = .51*t + i*Math.PI/2;
      // Rotate the bodies, keeping the visible keys on their respective sides.
      x = .273*Math.cos(theta)*mirror - side*.075;
      y += .158*Math.sin(theta);
      z = .026*Math.cos(theta);
    }
    if (kind === 'escort') {
      // A guard just behind the leader physically covers its key. Its
      // own key is exposed on the opposite side. A third bot patrols.
      x = (i === 0 ? -.061 : i === 1 ? .087 : -.313)*mirror;
      y += (i === 1 ? .047 : i === 2 ? .106*Math.sin(t*1.45) : 0);
      z = i === 0 ? .235 : i === 2 ? .051 : 0;
    }
    if (b.boss) {
      x = .095*Math.sin(t*.84);
      y += .038*Math.sin(t*1.24) - .03;
    }
    const u = b.enter, arc = Math.sin(Math.PI*u);
    b.body.x = mix(gate.x, (x + (b.boss ? 0 : .075*side))*a.s, u) + arc*side*.065*a.s;
    b.body.y = mix(gate.y, a.y + (y - .026)*a.s, u) + .046*a.s*arc;
    b.body.z = mix(gate.z, a.z + z*a.s + .087*scale, u);
    b.shield.x = b.body.x + (b.boss ? 0 : side*.034*scale);
    b.shield.y = b.body.y - .037*scale;
    b.shield.z = b.body.z + .081*scale;
    for (const k of b.keys) {
      if (k.off) continue;
      k.x = b.body.x + (b.boss ? k.slot*.108 : -side*.075)*scale;
      k.y = b.body.y + (b.boss && !k.slot ? .126 : .026)*scale;
      k.z = b.body.z - .087*scale;
    }
  }
  if (squad.bots.every(b => b.dead)) squad.rest += dt;
}

export function currentBlock(prev, p, squad) {
  let block = null, limit = Infinity;
  for (const b of squad.bots) {
    if (b.dead || b.enter < .98) continue;
    const s = b.scale;
    const u = intersect(prev, p, b.shield, .106*s, .112*s, .034*s);
    if (u < limit) { limit = u; block = b; }
  }
  return block ? { block, limit } : null;
}

// Only the pass coming from behind can take a key. Each part is removed
// independently, so even all three boss sockets can be hit in one flight.
export function contacts(f, squad, emit) {
  if (f.mode === 'loop' || f.mode === 'bounce') return;
  const { prev, p } = f;
  const obstruction = currentBlock(prev, p, squad);
  const block = obstruction?.block, limit = obstruction?.limit ?? Infinity;
  if (f.mode === 'return' && p.z >= prev.z) {
    for (const b of squad.bots) {
      if (b.dead || b.enter < .98) continue;
      const s = b.scale;
      for (const k of b.keys) {
        if (k.off || prev.z > k.z + .019*s) continue;
        const hit = intersect(prev, p, k, .076*s, .079*s, .077*s);
        if (hit >= limit || mix(prev.z, p.z, hit) > k.z + .019*s) continue;
        k.off = true;
        k.age = 0;
        b.jolt = .32;
        if (b.keys.every(key => key.off)) b.dead = .001;
        emit('key', k, ++f.combo);
      }
    }
  }
  if (block && !block.dead) {
    p.x = mix(prev.x, p.x, limit);
    p.y = mix(prev.y, p.y, limit);
    p.z = mix(prev.z, p.z, limit);
    block.knock = .35;
    divert(f, 'bounce', p.x > block.shield.x ? 1 : -1);
    emit('shield', p);
  }
}

export function skyLayout(w, h, eye) {
  // Point on the clock tower's arch in the painted sky (52%, 35%).
  const width = Math.max(w, h * 16/9) * 1.06;
  const rise = .15*width*9/16;
  const centre = point(-eye.x*.49, (Math.min(rise, h*.26)-rise)*1.49 - eye.y*.49, -.49*eye.z);
  const gate = point(centre.x + .02*width*1.49, centre.y + rise*1.49, centre.z);
  return { width, centre, gate };
}

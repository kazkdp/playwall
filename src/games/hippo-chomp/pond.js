// Metres, +z toward the player. Only the launch arcs leave the 2D solver.
export const STEP = 1 / 120, RIM = .248, CAPACITY = 45;
export const PLAIN = 0, CHILLI = 1, GOLD = 2;
export const ANGLES = [0, Math.PI, -1.73, 1.73];
const POUR = 28, BURST = 15;
const ball = () => ({ live: false, kind: PLAIN, tint: 0, r: .012, x: 0, z: 0,
  vx: 0, vz: 0, air: 0, flight: 0, height: 0 });

export function collide(a, b) {
  const dx = b.x-a.x, dz = b.z-a.z, span = a.r+b.r, d2 = dx*dx+dz*dz;
  if (d2 >= span*span) return 0;
  const d = Math.sqrt(d2), nx = d ? dx/d : 1, nz = d ? dz/d : 0;
  const share = b.r*b.r / (a.r*a.r + b.r*b.r);
  const gap = span-d;
  a.x -= nx*gap*share; a.z -= nz*gap*share;
  b.x += nx*gap*(1-share); b.z += nz*gap*(1-share);
  const speed = (a.vx-b.vx)*nx + (a.vz-b.vz)*nz;
  if (speed <= 0) return 0;
  const impulse = 1.94*speed;
  a.vx -= nx*impulse*share; a.vz -= nz*impulse*share;
  b.vx += nx*impulse*(1-share); b.vz += nz*impulse*(1-share);
  return speed;
}

export function bank(b) {
  const limit = RIM-b.r, d2 = b.x*b.x+b.z*b.z;
  if (d2 <= limit*limit) return 0;
  const d = Math.sqrt(d2), nx = b.x/d, nz = b.z/d;
  b.x = nx*limit; b.z = nz*limit;
  const speed = Math.max(0, b.vx*nx + b.vz*nz);
  b.vx -= 1.92*speed*nx; b.vz -= 1.92*speed*nz;
  return speed;
}

// The mouth sweeps a widening cone as the snout slides down its spoke.
export function inBite(h, b) {
  const along = h.x*b.x + h.z*b.z, side = h.z*b.x - h.x*b.z;
  return !b.air && along >= h.nose.zLocal - .041 - b.r && along <= h.nose.zLocal + .045 &&
    Math.abs(side) < .033 + .085*(.24-along) + b.r;
}

export function pond(cue = () => {}, seed = 7281) {
  const balls = Array.from({ length: CAPACITY }, ball);
  const hippos = ANGLES.map(angle => ({
    x: Math.sin(angle), z: Math.cos(angle), score: 0, bite: 0, reach: 0, jaw: 0,
    sneeze: 0, wait: 0, caught: 0, gaze: 0, near: 0,
    nose: { ...ball(), r: .047, zLocal: .226 },
  }));
  const s = { balls, hippos, round: 0, live: 0, eaten: 0, dropped: 0, phase: 'ready',
    winner: -1, elapsed: 0, gold: 0, fountain: 0, celebrate: 0, start, slap, update };
  let carry = 0, nextDrop = 0, quiet = 0, priority = 0, rush = 0;
  function random() {
    seed = (Math.imul(1664525,seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  function start() {
    s.round++;
    s.elapsed = s.gold = s.fountain = s.celebrate = carry = quiet = rush = nextDrop = 0;
    s.live = s.eaten = s.dropped = 0;
    s.winner = -1; s.phase = 'pour';
    priority = s.round % 4;
    for (let i = 0; i < balls.length; i++) balls[i].live = false;
    for (let i = 0; i < 4; i++) {
      const h = hippos[i];
      h.score = h.sneeze = h.bite = h.reach = h.jaw = h.caught = 0;
      h.wait = 2 + i*.45 + random()*.55;
    }
    drop();
  }
  function launch(kind, x, z, vx, vz, flight) {
    let i = 0;
    while (balls[i].live) i++;
    const b = balls[i];
    b.live = true; b.kind = kind; b.tint = Math.floor(random()*6);
    b.r = kind === GOLD ? .022 : kind === CHILLI ? .015 : .012;
    b.x = x; b.z = z; b.vx = vx; b.vz = vz;
    b.air = b.flight = flight; b.height = 0;
    s.live++;
  }
  function drop() {
    const n = ++s.dropped, burst = n > POUR;
    const angle = n*2.4 + random()*.65;
    const speed = (.32 + random()*.25) * (burst ? 1.4 : 1);
    if (n === POUR+BURST) {
      launch(GOLD,0,0,0,0,.42);
      s.gold = 1.05; rush = .29;
      cue('gold');
    } else {
      launch(n === 9 || n === 36 ? CHILLI : PLAIN, 0,0,
        Math.sin(angle)*speed, Math.cos(angle)*speed, burst ? .24 : .31);
    }
    nextDrop = burst ? .037 : .078;
    if (n === POUR) {
      s.phase = 'play';
      if (s.eaten >= POUR/2) fountain();
    }
    if (n === POUR+BURST) s.phase = 'play';
  }
  function strike(i) {
    const h = hippos[i];
    h.bite = .32; h.caught = 0;
    cue('clack',i);
  }
  function slap() {
    if (s.phase === 'won') { start(); cue('clack',0); return true; }
    const h = hippos[0];
    if (!s.round || h.bite > .15 || h.sneeze > .78) return false;
    strike(0);
    return true;
  }
  function eat(i, b) {
    const h = hippos[i];
    b.live = false; s.live--; s.eaten++; h.caught++;
    if (b.kind === CHILLI) {
      h.sneeze = 1; h.caught = 2; h.score = Math.max(0,h.score-4);
      for (let j = 0; j < 4; j++) {
        const across = (j-1.5)*.21, speed = .44 + random()*.23;
        launch(PLAIN, h.nose.x, h.nose.z, -h.x*speed+h.z*across, -h.z*speed-h.x*across, .26);
      }
      cue('sneeze',i);
    } else {
      h.score += b.kind === GOLD ? 5 : 1;
      cue('gulp',i);
    }
    if (s.eaten === POUR/2 && s.dropped >= POUR) fountain();
  }
  function fountain() {
    s.phase = 'burst'; nextDrop = .14; s.fountain = .88;
    cue('burst');
  }
  function animate(h, i, charge) {
    h.sneeze = Math.max(0,h.sneeze-STEP);
    let closest = Infinity, target = null;
    for (let j = 0; j < CAPACITY; j++) {
      const b = balls[j];
      if (!b.live) continue;
      const dx = b.x-h.x*.23, dz = b.z-h.z*.23;
      const d = dx*dx+dz*dz;
      if (d < closest) { closest = d; target = b; }
    }
    if (target) {
      const side = target.x*h.z-target.z*h.x;
      h.gaze += (Math.max(-1,Math.min(1,side*10))-h.gaze)*.14;
      h.near = Math.min(1,Math.sqrt(closest)*4);
    }
    h.wait -= STEP;
    if (i && (charge || (h.wait <= 0 && !h.sneeze && !rush && target))) {
      strike(i);
      h.wait = (.79 + random()*.82 + h.near*.38) * Math.max(.44,1-.085*(s.round-1));
    }
    const before = h.bite;
    h.bite = Math.max(0,h.bite-STEP);
    const t = .32-h.bite;
    h.reach = t < .135 ? Math.sin(t*Math.PI/.27) : Math.sin(h.bite*Math.PI/.37);
    h.jaw = Math.max(0,Math.min(1,t/.06,(.17-t)/.042));
    if (before > .15 && h.bite <= .15) cue('snap',i);
    const nose = h.nose;
    nose.zLocal = .226 - h.reach*.185;
    nose.x = h.x*nose.zLocal; nose.z = h.z*nose.zLocal;
  }
  function tick() {
    if (s.phase === 'won') {
      s.celebrate += STEP;
      for (let i=0; i<4; i++) {
        const h = hippos[i];
        h.reach = Math.max(0,h.reach-STEP*6);
        h.jaw = Math.max(0,h.jaw-STEP*14);
        h.sneeze = Math.max(0,h.sneeze-STEP);
      }
      return;
    }
    s.elapsed += STEP;
    quiet -= STEP;
    s.gold = Math.max(0,s.gold-STEP); s.fountain = Math.max(0,s.fountain-STEP);
    if ((s.phase === 'pour' || s.phase === 'burst') && (nextDrop -= STEP) <= 0) drop();
    const charge = rush > 0 && rush <= STEP;
    rush = Math.max(0,rush-STEP);
    for (let i = 0; i < 4; i++) animate(hippos[i], i, charge);
    let impact = 0;
    for (let j = 0; j < CAPACITY; j++) {
      const b = balls[j];
      if (!b.live) continue;
      if (b.air) {
        b.air = Math.max(0,b.air-STEP);
        b.height = 5*b.air*(b.flight-b.air);
        if (!b.air) impact = Math.max(impact,.52);
      } else {
        // A shallow bowl and a gradually settling clockwise eddy.
        const drag = s.live <= 4 ? .988 : .997;
        b.vx = b.vx*drag + (.55*b.z-2.8*b.x)*STEP;
        b.vz = b.vz*drag - (.55*b.x+2.8*b.z)*STEP;
      }
      b.x += b.vx*STEP; b.z += b.vz*STEP;
      if (b.air) continue;
      for (let k = 0; k < 4; k++) {
        const i = (priority+k)%4, h = hippos[i];
        if (h.bite > .15 && h.caught < 2 && inBite(h,b)) {
          eat(i,b); priority = (i+1)%4;
          break;
        }
        if (!h.bite) {
          h.nose.vx = h.nose.vz = 0;
          impact = Math.max(impact,collide(b,h.nose));
        }
      }
      if (!b.live || b.air) continue;
      for (let k = 0; k < j; k++) {
        const other = balls[k];
        if (other.live && !other.air) impact = Math.max(impact,collide(b,other));
      }
      impact = Math.max(impact,bank(b));
    }
    if (impact > .38 && quiet <= 0) { cue('tick'); quiet = .069; }
    if (!s.live && s.dropped === POUR+BURST) {
      s.phase = 'won'; s.winner = 0;
      for (let i = 0; i < 4; i++) {
        const h = hippos[i];
        if (h.score > hippos[s.winner].score) s.winner = i;
        h.bite = 0;
      }
      cue('win',s.winner);
    }
  }
  function update(dt) {
    if (!s.round) return;
    carry += dt;
    while (carry >= STEP) { tick(); carry -= STEP; }
  }
  return s;
}

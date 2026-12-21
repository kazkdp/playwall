// Horizontal coordinates in half-rink widths. +z points out of the glass.
// Physics stays independent of the renderer and runs at the same rate at 72/90 Hz.
// Keep each mallet in its original end zone. The extra open ice goes
// behind the glass, leaving the player's hand and the blue rail in place.
export const REACH = 1.52, END = 2 * REACH, OFFSET = END - REACH;
export const BAT = .177, KNIGHT_BAT = .145, PUCK = .078, STEP = 1 / 180;
export const KEEP = .14, LINE = END - .19, GUARD = LINE - KEEP - BAT - .012;
export const SHIELD_Z = END - .377;
export const BLUE = 1, RED = -1;
export const powers = ['fire', 'shield', 'split', 'frost', 'gate'];
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

export function layout(width, height, glassZ) {
  const unit = Math.min(.33, (width - .06) / 2.25, height * .62);
  const handZ = Math.max(glassZ + .073, .102 - unit * BAT);
  return { x:0, unit, y: -Math.min(.215, height * .33), handZ, z:handZ - unit * OFFSET };
}

// Use the same tracked side until it leaves the board. No pinch or fist required.
export function follow(handList, current, board, paddle) {
  let closest, best = Infinity;
  for (const h of handList) {
    const p = h.shape?.palm ?? h;
    const x = (p.x - board.x) / board.unit;
    // Ease the last 3.5 cm of reach near the wall, tapering to
    // one-to-one control under the player's natural resting position.
    const depth = (p.z - board.handZ) / board.unit;
    const z = OFFSET + depth - .035 / board.unit * clamp((.76-depth)/.45,0,1);
    const dy = p.y - board.y - .05;
    if (![x,z,dy].every(Number.isFinite) || Math.abs(x) > 1.42 || depth < -.12 ||
        z > OFFSET+2 || dy < -.18 || dy > (current===h.id ? .26 : .17)) continue;
    const score = h.id === current ? -1 : Math.hypot(x-paddle.x, z-paddle.z, dy / board.unit);
    if (score < best) {
      closest = { id:h.id, x:clamp(x, BAT-1, 1-BAT), z:clamp(z, OFFSET+BAT, GUARD), buzz:h.buzz };
      best = score;
    }
  }
  return closest;
}

function bat(side) {
  return { side, radius:side===BLUE ? BAT : KNIGHT_BAT, x:0, z:side*(OFFSET+.87), vx:0, vz:0, ice:0, shield:0 };
}

function puck(x,z,vx,vz,owner) {
  return { x,z,vx,vz, owner, heat:0, warp:0, life:Infinity, trail:[], age:0, flat:0 };
}

function think(s) {
  const ai = s.ai, r = s.red, rnd = s.random;
  // Wait for the puck to cross the compass before committing. Otherwise
  // the longer approach lets the knight line up nearly every bank shot.
  const commitZ = -.30 * (1-s.pace);
  const b = s.balls.filter(b => b.vz < 0 && b.z < commitZ && b.z > -OFFSET-1.08)
    .sort((a,b) => (a.z + OFFSET + .95) / -a.vz - (b.z + OFFSET + .95) / -b.vz)[0];
  ai.delay = .142 + rnd()*.086 + .07*(1-s.pace);
  if (!b) {
    ai.x = .27 * Math.sin(s.time*2.4);
    ai.z = -OFFSET-.92;
    ai.tracking = null;
    return;
  }
  if (ai.tracking !== b) {
    ai.tracking = b;
    const targets = s.towers.filter(t => t.up && t.side === BLUE);
    const target = targets[Math.floor(rnd()*targets.length)];
    ai.aim = target?.x ?? 0;
    ai.error = (rnd()-.5)*.11;
    ai.slip = rnd() < .24-.08*s.pace;
    if (ai.slip) {
      ai.delay += .11;
      ai.error += rnd() < .5 ? -.19 : .19;
    }
  }
  // Commit to an intercept between observations. Bank shots can wrong-foot him.
  const time = clamp((b.z + OFFSET + .73)/-b.vz, 0, .62);
  const edge = 1-PUCK;
  let x = b.x+b.vx*time;
  while (Math.abs(x)>edge) x = 2*edge*Math.sign(x)-x;
  if (ai.slip) x = .6*x + .4*b.x;
  const offset = clamp((ai.aim-x)*.06 - b.vx*.029, -.122, .122);
  ai.x = clamp(x - offset + ai.error, r.radius-1, 1-r.radius);
  ai.z = -OFFSET - (time < .14 && Math.abs(x-r.x)<.24 ? .79 : .95);
}

function move(p, target, speed, dt) {
  const x = clamp(target.x, p.radius-1, 1-p.radius)-p.x;
  const z = clamp(target.z * p.side, OFFSET+p.radius, GUARD)*p.side-p.z;
  const factor = p.ice > 0 ? 0 : Math.min(1 / dt, speed / Math.max(1e-8,Math.hypot(x,z)));
  p.vx = x*factor;
  p.vz = z*factor;
}

const EPS = 1e-7;

// First contact of a moving point with an expanded disk, in seconds.
function sweep(x,z,vx,vz,r) {
  const dot = x*vx+z*vz;
  if (dot >= 0) return Infinity;
  const c = x*x+z*z-r*r;
  if (c <= 0) return 0;
  const a = vx*vx+vz*vz, d = dot*dot - a*c;
  return d < 0 ? Infinity : c / (-dot+Math.sqrt(d));
}

function trail(b) {
  b.trail.push({ x:b.x, z:b.z, time:b.age });
  if (b.trail.length>32) b.trail.shift();
}

function hitBat(s,b,p,nx,nz) {
  const push = nx*p.vx+nz*p.vz;
  const dot = b.vx*nx+b.vz*nz;
  // Reflect around the point of impact. A moving mallet adds a small amount
  // of steering. The power curve is saturated by a 16 cm/s hand motion.
  const stroke = clamp(push/.48,0,1);
  let x = b.vx - 2*Math.min(0,dot)*nx + nx*stroke + .24*clamp(p.vx,-1,1);
  let z = b.vz - 2*Math.min(0,dot)*nz + nz*stroke;
  if (nz*p.side < -.27) {
    z = -p.side*Math.max(.7,Math.abs(z),Math.abs(x)*.50);
  }
  const speed = (p.side === BLUE ? 2.72+.54*stroke : 2.45+.32*stroke) + (b.heat>0 ? .42 : 0);
  const k = speed / Math.max(.01,Math.hypot(x,z));
  b.vx = x*k; b.vz = z*k; b.owner = p.side;
  b.flat = 0;
  if (p.side === RED) react(s, 'parry', .46);
  else s.returns++;
  s.emit('hit',b,p.side);
}

function react(s, face, duration) {
  s.face = face;
  s.reaction = duration;
}

// A rally can cost at most one tower. Retire *all* split pucks at the
// first impact, even if several would arrive within this physics tick.
function score(s,t,b) {
  s.stop=.085;
  s.timer=0;
  s.phase='point';
  s.gates=s.pickup=null;
  s.next=Math.max(s.next,1.5);
  s.balls=[b];
  for (const p of [s.blue,s.red]) p.ice=p.shield=0;
  if (t.side===BLUE && s.guard) {
    s.guard=false;
    react(s,'miss',.94);
    s.emit('rescue',t,BLUE);
    return;
  }
  t.up=false;
  t.broken=s.time;
  s.emit('crash',t,b);
  react(s,t.side===RED ? 'hurt' : 'cheer',1.12);
  if (s.towers.some(other=>other.up && other.side===t.side)) return;
  s.phase='finish';
  s.winner=-t.side;
  const wins = ++s.wins[s.winner];
  if (wins===2) s.champion=s.winner;
  react(s,t.side===RED ? 'hurt' : 'win',s.champion ? 2.6 : 1.7);
  s.emit('win',t,s.winner);
  if (s.champion) s.emit('champion',t,s.champion);
}

function fly(s,b,dt) {
  let remaining = dt, contact;
  const X = 1-PUCK, Z = END-PUCK;
  // Re-sweep the unused part of a step after a rebound, including moving
  // mallets. The cap also bounds work if a mallet pins the puck at a rail.
  for (let pass=0; remaining>EPS && pass<6; pass++) {
    let time = remaining, nx, nz, object;
    function check(t,x,z,o) {
      if (t >= -EPS && t <= time) {
        time = Math.max(0,t); nx=x; nz=z; object=o;
      }
    }
    const sx = Math.sign(b.vx), sz = Math.sign(b.vz);
    if (sx) check((sx*X-b.x)/b.vx,-sx,0,'rail');
    if (sz) check((sz*Z-b.z)/b.vz,0,-sz,'rail');
    for (const p of [s.blue,s.red]) {
      const x = b.x-p.x-p.vx*(dt-remaining), z = b.z-p.z-p.vz*(dt-remaining);
      const vx = b.vx-p.vx, vz = b.vz-p.vz;
      const t = sweep(x,z,vx,vz,p.radius+PUCK);
      if (t<=time && p!==contact) {
        const d = Math.hypot(x+vx*t,z+vz*t) || 1;
        check(t,(x+vx*t)/d,(z+vz*t)/d,p);
      }
      if (p.shield>0 && sz===p.side && b.z*sz<=SHIELD_Z-PUCK)
        check((sz*(SHIELD_Z-PUCK)-b.z)/b.vz,0,-sz,'shield');
    }
    // Square keeps have four flat faces and four round Minkowski corners.
    for (const t of s.towers) {
      const x=b.x-t.x, z=b.z-t.z;
      if (!t.up || Math.abs(z)>KEEP+PUCK+.04 || Math.abs(x)>KEEP+PUCK+.04) continue;
      const stepX = (-sx*(KEEP+PUCK)-x)/b.vx, stepZ = (-sz*(KEEP+PUCK)-z)/b.vz;
      if (sx && Math.abs(z+b.vz*stepX)<=KEEP) check(stepX,-sx,0,t);
      if (sz && Math.abs(x+b.vx*stepZ)<=KEEP) check(stepZ,0,-sz,t);
      const dx = x-Math.sign(x)*KEEP, dz = z-Math.sign(z)*KEEP;
      const c = sweep(dx,dz,b.vx,b.vz,PUCK);
      if (c<=time) check(c,(dx+b.vx*c)/PUCK,(dz+b.vz*c)/PUCK,t);
    }
    b.x+=b.vx*time; b.z+=b.vz*time; remaining-=time;
    if (!object) break;
    trail(b);
    if (object===s.blue || object===s.red) {
      contact = object;
      if (b.contact!==object.side || b.age-b.struck>.065) {
        hitBat(s,b,object,nx,nz);
        b.contact = object.side;
        b.struck = b.age;
      }
      // Displace any initial penetration (especially on re-acquisition).
      b.x = object.x+object.vx*(dt-remaining)+nx*(object.radius+PUCK);
      b.z = object.z+object.vz*(dt-remaining)+nz*(object.radius+PUCK);
    } else {
      if (object==='shield') {
        const p = sz===BLUE ? s.blue : s.red;
        s.emit('ward',b,p.side);
        if (b.heat>0) {
          p.shield = b.heat = 0;
          continue;
        }
      } else if (object==='rail') {
        s.emit('rail',b);
        if (nz && b.z<0) react(s,'miss',.58);
      } else {
        return score(s,object,b);
      }
      const dot = b.vx*nx+b.vz*nz;
      b.vx-=2*dot*nx; b.vz-=2*dot*nz;
    }
    b.x = clamp(b.x+nx*EPS,-X,X);
    b.z = clamp(b.z+nz*EPS,-Z,Z);
  }
  // Escape sideways out of a pinch without imparting the hand's velocity.
  for (const p of [s.blue,s.red]) {
    const px = p.x+p.vx*dt, pz = p.z+p.vz*dt, R = p.radius+PUCK;
    let dx=b.x-px, dz=b.z-pz;
    const d = Math.hypot(dx,dz);
    if (d>=R || !d) continue;
    b.x = clamp(px+dx*R/d,-X,X);
    b.z = pz+dz*R/d;
    dx = b.x-px; dz = b.z-pz;
    if (dx*dx+dz*dz < (R-.002)**2 && Math.abs(b.x)>X-.01) {
      const dir = Math.sign(dz) || -p.side;
      b.z = pz+dir*Math.sqrt(R*R-dx*dx);
      b.vz = dir*2.45;
      b.vx = -.63*Math.sign(b.x);
    }
    // A bat pushing from behind can squeeze a puck against a live keep.
    for (const t of s.towers) {
      if (t.up && Math.hypot(Math.max(0,Math.abs(t.x-b.x)-KEEP),
          Math.max(0,Math.abs(t.z-b.z)-KEEP)) < PUCK) {
        return score(s,t,b);
      }
    }
  }
}

// All power-ups are collected by a puck. Its last striker owns the benefit.
function collect(s,b,kind) {
  const own = b.owner===BLUE ? s.blue : s.red;
  const other = own===s.blue ? s.red : s.blue;
  s.pickup = null;
  s.next = 5.4+s.random()*2.2;
  if (kind==='fire') {
    b.heat=5;
    const k=3.7/Math.hypot(b.vx,b.vz);
    b.vx*=k; b.vz*=k;
  } else if (kind==='shield') own.shield=5;
  else if (kind==='frost') other.ice=other.side===BLUE ? .52 : 1.35;
  else if (kind==='split' && s.balls.length===1) {
    const angle=Math.atan2(b.vx,b.vz);
    for (const a of [angle-.59,angle+.59]) {
      const speed=2.62;
      const copy=puck(b.x,b.z,speed*Math.sin(a),speed*Math.cos(a),b.owner);
      copy.life=3.65;
      s.balls.push(copy);
    }
  } else if (kind==='gate') {
    const dir = b.vz<0 ? -1 : 1;
    s.gates={ life:6.5, ends:[{x:b.x,z:b.z},{x:b.x>0?-.61:.61,z:dir*.37}] };
  }
  s.emit('power',b,kind);
}

function magic(s,b,dt) {
  const token = s.pickup;
  if (token && Math.hypot(b.x-token.x,b.z-token.z)<.218) collect(s,b,token.kind);
  if (s.gates && b.warp<=0) {
    const ends = s.gates.ends;
    for (let i=0; i<2; i++) {
      if (Math.hypot(b.x-ends[i].x,b.z-ends[i].z)>.18) continue;
      const out = ends[1-i];
      s.emit('warp',b);
      b.x = out.x; b.z = out.z; b.vx *= -1;
      b.warp = .32;
      b.trail.length = 0;
      s.emit('warp',b);
      // Teleportation skips the swept path. A mallet covering the exit
      // blocks immediately, even when the two centres coincide.
      for (const p of [s.blue,s.red]) {
        const x=p.x+p.vx*dt, z=p.z+p.vz*dt;
        if (Math.hypot(x-b.x,z-b.z) >= p.radius+PUCK) continue;
        b.z=z-p.side*(p.radius+PUCK+EPS);
        hitBat(s,b,p,0,-p.side);
        b.contact=p.side;
        b.struck=b.age;
        break;
      }
      break;
    }
  }
}

function serve(s) {
  s.phase='serve';
  s.timer=0;
  s.balls=[puck(0,0,0,0,RED)];
  s.ai={delay:.22,tracking:null,x:0,z:-OFFSET-.91};
}

function reset(s) {
  if (!s.wins || s.champion) {
    s.wins={[BLUE]:0,[RED]:0};
    s.bag=['shield'];
  }
  s.champion=s.winner=0;
  s.guard=true;
  s.elapsed=s.returns=s.pace=0;
  s.towers=[];
  for (const side of [BLUE,RED]) {
    for (const x of [-.69,0,.69]) s.towers.push({side,x,z:LINE*side,up:true});
  }
  s.pickup=s.gates=null;
  s.next=4.5;
  serve(s);
  react(s,'focus',0);
}

function nextPower(s) {
  if (!s.bag.length) {
    const pool=powers.slice();
    while (pool.length) s.bag.push(pool.splice(Math.floor(s.random()*pool.length),1)[0]);
  }
  // Save multiball until the player has actually made some returns.
  if (s.elapsed<9 || s.returns<3) {
    const i=s.bag.findLastIndex(kind=>kind!=='split');
    return i<0 ? 'shield' : s.bag.splice(i,1)[0];
  }
  return s.bag.pop();
}

export function match(emit=()=>{}, random=Math.random) {
  const s = { emit,random,blue:bat(BLUE),red:bat(RED),time:0,stop:0,bag:[],carry:0 };
  reset(s);
  return s;
}

function step(s,target,dt) {
  if (s.stop>0) { s.stop-=dt; return; }
  s.time+=dt; s.timer+=dt;
  if ((s.reaction-=dt)<=0) s.face='focus';
  if (s.phase==='finish' || s.phase==='rebuild') {
    if (s.phase==='finish' && s.timer>=(s.champion ? 2.55 : 1.65)) {
      s.phase='rebuild'; s.timer=0;
      react(s,'bow',1.5);
      s.emit('build',s.red);
    } else if (s.phase==='rebuild' && s.timer>=1.65) reset(s);
    return;
  }

  if (s.phase==='point' && s.timer>.88) serve(s);
  if (s.phase==='serve' && s.timer>(s.elapsed===0 ? 1.12 : .72)) {
    // Aim a gentle serve at the current paddle. The player can wait for
    // it or step in and take the initiative before it arrives.
    const b=s.balls[0];
    b.vz=1.28;
    b.vx=clamp((s.blue.x+(s.random()-.5)*.18)*b.vz/Math.max(.28,s.blue.z-.15),-1.35,1.35);
    s.phase='rally';
    s.emit('serve',b);
  }
  if ((s.ai.delay-=dt)<=0) think(s);
  for (const p of [s.blue,s.red]) {
    p.ice=Math.max(0,p.ice-dt); p.shield=Math.max(0,p.shield-dt);
  }
  move(s.blue,target,4.5,dt);
  const lead=s.wins[BLUE]-s.wins[RED];
  move(s.red,s.ai,1.06+(.43+.18*lead)*s.pace,dt);

  if (s.phase==='rally') {
    s.elapsed+=dt;
    s.pace=clamp(Math.min((s.elapsed-3)/11,(s.returns-1)/5),0,1);
    if (s.gates && (s.gates.life-=dt)<=0) s.gates=null;
    if (s.pickup && (s.pickup.life-=dt)<=0) { s.pickup=null; s.next=1; }
    if (!s.pickup && !s.gates && (s.next-=dt)<=0) {
      // Put tokens near a projected crossing so ordinary rallies collect them.
      const b=s.balls[0], projected=b.x-b.vx*b.z/(b.vz || .1);
      s.pickup={kind:nextPower(s),x:clamp(projected+(s.random()-.5)*.27,-.75,.75),z:0,life:6};
    }
    for (let i=s.balls.length-1;i>=0;i--) {
      const b=s.balls[i];
      if ((b.life-=dt)<=0) { s.balls.splice(i,1); continue; }
      b.age+=dt; b.warp-=dt; b.heat-=dt;
      b.flat = Math.abs(b.vz)<.56 ? b.flat+dt : 0;
      if (b.flat>.64 || Math.hypot(b.vx,b.vz)<.3) {
        b.vz = (Math.sign(b.vz)||-b.owner)*1.65;
        b.vx *= .72; b.flat=0;
      }
      fly(s,b,dt);
      if (s.phase!=='rally') break;
      magic(s,b,dt);
      if (!b.trail.length || b.age-b.trail.at(-1).time>.014) trail(b);
    }
  }
  for (const p of [s.blue,s.red]) { p.x+=p.vx*dt; p.z+=p.vz*dt; }
}

export function advance(s,dt,target) {
  s.carry += Math.min(.075,Math.max(dt,0));
  while (s.carry>=STEP) { step(s,target,STEP); s.carry-=STEP; }
}

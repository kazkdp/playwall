// Each mechanism moves real collision bodies. The ordinary support graph
// takes over again when a moving piece is hit or loses its last support.
export function mechanism(design, scene, cue) {
  const t = design.trick;
  if (!t || t.type === 'intro' || t.type === 'wave') return null;
  if (t.type === 'swing') return swingRing(t, scene, cue);
  if (t.type === 'bridgeDrop') return drawbridge(t, scene, cue);
  if (t.type === 'relay') return relay(t, scene, cue);
  if (t.type === 'bells') return bells(t, scene, cue);
  if (t.type === 'cake') return cake(t, scene, cue, scene.blocks[design.pin]);
  if (t.type === 'roll') return chute(t, scene, cue);
  return hinge(t, scene, cue);
}

function hinge(t, scene, cue) {
  const b = scene.blocks, deck = b[t.deck], bridge = t.type === 'bridge';
  const A = b[bridge ? t.left : t.gate], B = b[bridge ? t.right : t.pivot];
  const length = Math.abs(B.x - A.x);
  let pivot, loose, safe, elapsed, limit, side, center, landed;

  function reset() {
    pivot = loose = safe = null;
    elapsed = 0;
    landed = false;
  }

  // Local coordinates are relative to the foot of the board at its hinge.
  function attach(block, x, y, angle) {
    const c = Math.cos(angle), s = Math.sin(angle);
    block.x = pivot.x + x * c - y * s;
    block.y = pivot.y + pivot.hy + y * c + x * s;
    block.rz = angle;
  }

  function step(dt) {
    if (deck.awake || (A.awake && B.awake) || (!A.awake && !B.awake)) return;
    if (!pivot) {
      pivot = A.awake ? B : A;
      side = Math.sign((A.awake ? A : B).x - pivot.x);
      center = deck.x - pivot.x;
      if (bridge) {
        loose = b[A.awake ? t.pink : t.mint];
        safe = b[A.awake ? t.mint : t.pink];
        // The stop leaves the remaining walkway above the return arc.
        limit = Math.asin(Math.min(.48, .151 / (deck.hx + Math.abs(center))));
      } else {
        loose = b[t.seat];
        // Breaking the far leg first leaves the jelly balanced on the gate.
        if (pivot === A) {
          safe = loose;
          loose = null;
        }
        limit = Math.asin(Math.min(.86, .297 / (length * 1.16)));
      }
      cue('tip', deck);
    }
    elapsed += dt;
    const duration = bridge ? .255 : .39;
    const u = Math.min(1, elapsed / duration), after = Math.max(0, elapsed - duration);
    const rebound = .145 * Math.exp(-13 * after) * Math.sin(29 * after);
    const angle = -side * limit * (u * u - rebound);
    attach(deck, center, deck.hy, angle);
    if (safe && !safe.awake) attach(safe, 0, deck.h + safe.hy, angle);
    if (loose && !loose.awake) {
      const slide = Math.min(1, elapsed / .48);
      const dx = bridge ? length + .82 * (deck.hx + Math.abs(center) - length) * slide ** 2
        : length * (1.055 + .08 * u * u);
      attach(loose, side * dx, deck.h + loose.hy, angle);
      if (bridge && slide >= 1) scene.wake(loose, side * .88, .04, .36);
    }
    if (!landed && u === 1) {
      landed = true;
      cue('stop', deck);
    }
  }
  return { reset, step };
}

function chute(t, scene, cue) {
  const b = scene.blocks, fruit = b[t.orange], ramp = b[t.ramp], peg = b[t.peg], can = b[t.can];
  const side = Math.sign(can.x - fruit.x), slope = Math.abs(ramp.tilt);
  const c = Math.cos(slope), s = Math.sin(slope);
  // A rolling solid sphere accelerates at 5/7 of gravity down the ramp.
  const acceleration = 9.81 * s * 5 / 7;
  const run = ramp.hx - (side * (fruit.x - ramp.x) - s * fruit.hy) / c;
  const rollTime = Math.sqrt(2 * run / acceleration);
  let time, x, y;

  function reset() {
    time = 0;
  }

  function step(dt) {
    if (!peg.awake || fruit.awake || ramp.awake) return;
    if (!time) {
      x = fruit.x;
      y = fruit.y;
      cue('roll', fruit);
    }
    time += dt;
    const rolling = Math.min(time, rollTime), air = time - rolling;
    const velocity = acceleration * rolling;
    const distance = velocity * (.5 * rolling + air);
    fruit.x = x + side * c * distance;
    fruit.y = y - s * distance - 4.905 * air * air;
    fruit.rz = -side * distance / fruit.hy;
    const dx = Math.max(0, Math.abs(fruit.x - can.x) - can.hx);
    const dy = Math.max(0, Math.abs(fruit.y - can.y) - can.hy);
    const dz = Math.max(0, Math.abs(fruit.z - can.z) - can.hz);
    if (!can.awake && dx * dx + dy * dy + dz * dz <= fruit.hy ** 2) {
      scene.wake(can, 0, .73, 0, true);
      scene.wake(fruit, side * .86, 1.48, .68);
      cue('juice', can);
    } else if (air > .28) {
      scene.wake(fruit, side * velocity * c, -velocity * s - 9.81 * air, 0);
    }
  }
  return { reset, step };
}

// A falling load can reach exactly one neighbouring section. Give the
// loose piece its launch velocity once. The collision solver decides
// whether it actually reaches the receiver before the ball breaks it.
function relay(t, scene, cue) {
  const paths = t.routes.map(ids => ids.map(i => scene.blocks[i]));
  const needsFuse = t.action === 'pop' || t.action === 'fireworks';
  function step() {
    for (let i = 0; i < paths.length; i++) {
      const path = paths[i], from = path[0], load = path[1], to = path[2];
      if (!from.awake || load.awake || to.awake || (needsFuse && !from.fuse)) continue;
      const dt = t.action === 'maple' ? .33 : t.action === 'fireworks' ? .39 + i*.038 : .46;
      scene.wake(load, (to.x-load.x)/dt, (to.y-load.y)/dt + 4.905*dt, (to.z-load.z)/dt);
      load.wz = -Math.sign(load.vx)*12;
      cue('launch', load);
    }
  }
  return { step, reset() {} };
}

// The mint bell lowers the near end. Releasing pink too soon drops the
// doughnut short. Neither bell depends on the other for an ordinary win.
function bells(t, scene, cue) {
  const b = scene.blocks, wheel = b[t.wheel], ramp = b[t.ramp], target = b[t.center];
  const pink = b[t.bells[0]], mint = b[t.bells[1]];
  let time, tilt, x, y, z, ready;
  function reset() { time = tilt = 0; ready = false; }
  function step(dt) {
    if (ramp.awake || wheel.awake) return;
    if (mint.awake) {
      tilt = Math.min(1, tilt + dt*4);
      ramp.rx = .39 * tilt;
    }
    if (!time) {
      wheel.y = ramp.y + ramp.hy + wheel.hy + (ramp.z-wheel.z)*Math.tan(ramp.rx);
    }
    if (!pink.awake) return;
    if (!time) {
      x = wheel.x; y = wheel.y; z = wheel.z;
      ready = tilt === 1;
      cue('roll', wheel);
    }
    time += dt;
    const u = Math.min(1, (time / .62) ** 2);
    wheel.x = x + (target.x-x)*u;
    wheel.y = y + (target.y + wheel.hy - y)*u;
    wheel.z = z + (target.z-z)*u;
    wheel.rz = -Math.sign(target.x-x)*u*6;
    if (!ready || target.awake) scene.wake(wheel, 0, .25, .21);
    else if (Math.hypot(wheel.x-target.x,wheel.y-target.y,wheel.z-target.z) < wheel.hy + target.hz) {
      scene.wake(target, 0, .55, .82);
      scene.wake(wheel, .2, 1.15, .37);
      cue('catch', target);
    }
  }
  return { reset, step };
}

function cake(t, scene, cue, pin) {
  const b = scene.blocks, left = b[t.wings[0]], right = b[t.wings[1]], joint = b[t.joint];
  const tiers = t.crown.map(i => b[i]);
  let angle, wings;
  function reset() { angle = wings = 0; }
  function step(dt) {
    if (pin.awake || joint.awake) return;
    const count = Number(left.awake) + Number(right.awake);
    if (!count) return;
    if (wings !== count) { wings = count; cue('tip', joint); }
    // A single wing leaves the cake leaning. With both gone, the
    // counterweight slides the last support into the centre lane.
    const side = Math.sign(left.x-right.x);
    const goal = count === 2 ? 0 : side*(right.awake ? 1 : -1)*.18;
    const delta = (goal-angle)*(1-Math.exp(-7*dt));
    angle += delta;
    if (count === 2) pin.x *= Math.exp(-6*dt);
    for (let i = 0; i < tiers.length; i++) {
      const a = tiers[i];
      if (a.awake) continue;
      const x = a.x-joint.x, y = a.y-joint.y;
      a.x = joint.x + x*Math.cos(delta) - y*Math.sin(delta);
      a.y = joint.y + x*Math.sin(delta) + y*Math.cos(delta);
      a.rz = angle;
    }
  }
  return { reset, step };
}

// The pastry pendulum is separate from the player's ball. Its pivot is the
// top of the biscuit arm. Both colliders follow the moving dessert.
function swingRing(t, scene, cue) {
  const b=scene.blocks, ring=b[t.ring], arm=b[t.arm], pier=b[t.pier];
  const length=arm.h, tilt=arm.tilt;
  const pivot=2*arm.x-ring.x-b[t.boom].x;
  let angle, speed, moving;
  function reset() { angle=tilt; speed=0; moving=false; }
  function step(dt) {
    if (!b[t.stop].awake || ring.awake || arm.awake || b[t.boom].awake || pier.awake) return;
    if (!moving) { moving=true; cue('launch',ring); }
    speed -= dt*9.81*Math.sin(angle)/length;
    angle += dt*speed;
    const dx=length*Math.sin(angle), dy=length*Math.cos(angle);
    const x=b[t.boom].x+pivot, y=b[t.boom].y-b[t.boom].hy;
    arm.x=x+dx*.5; arm.y=y-dy*.5; arm.rz=angle;
    ring.x=x+dx; ring.y=y-dy; ring.rz=angle-tilt;
    if (Math.abs(ring.x-pier.x) <= ring.hx+pier.hx && Math.abs(ring.y-pier.y) <= ring.hy+pier.hy) {
      const impulse=speed*dy;
      scene.wake(pier,impulse,.14,-.26);
      scene.wake(ring,-.43*impulse,.53,.23);
      cue('smash',pier);
    }
  }
  return { reset,step };
}

// The broken centre support lets gravity turn each half about its outside
// bearing. The longer half sweeps through the dessert below the bridge.
function drawbridge(t, scene, cue) {
  const b=scene.blocks, key=b[t.key], base=b[t.base], cap=b[t.cap];
  const leaves=t.leaves.map(l=>{
    const post=b[l.post], deck=b[l.deck], seat=b[l.seat];
    return { post,deck,seat,foot:b[l.foot],dx:deck.x-post.x,sx:seat.x-post.x,angle:0,speed:0 };
  });
  let elapsed;
  function reset() {
    elapsed=0;
    for (const l of leaves) l.angle=l.speed=0;
  }
  function step(dt) {
    if (!key.awake) return;
    if (!elapsed) cue('stop',key);
    elapsed += dt;
    // Let the snapped joint clear the gap before the spans fold into it.
    if (elapsed < .16) return;
    for (let i=0;i<leaves.length;i++) {
      const l=leaves[i], {deck,seat,post,foot}=l;
      if (deck.awake || post.awake || foot.awake) continue;
      const sign=Math.sign(l.dx);
      l.speed += 14.715*Math.cos(l.angle)*dt/Math.max(.18,deck.w);
      l.angle += l.speed*dt;
      const c=Math.cos(l.angle), s=-sign*Math.sin(l.angle), y=post.y+post.hy;
      deck.rz=-sign*l.angle;
      deck.x=post.x+c*l.dx-s*deck.hy; deck.y=y+s*l.dx+c*deck.hy;
      if (!seat.awake) {
        seat.rz=deck.rz;
        seat.x=post.x+c*l.sx-s*(deck.h+seat.hy);
        seat.y=y+s*l.sx+c*(deck.h+seat.hy);
      }
      if (!i && !base.awake && !cap.awake) {
        const dx=cap.x-post.x, dy=cap.y+cap.hy-y;
        if (Math.abs(dx*c+dy*s-l.dx) <= deck.hx && dy*c-dx*s >= 0) {
          scene.wake(base,sign*.64,.12,.32);
          cue('smash',cap);
        }
      }
      if (l.angle>.87 || deck.y-deck.hx*Math.abs(s)<foot.y-foot.hy+.028) {
        scene.wake(foot,-sign*.65,.36,-.21);
        scene.wake(deck,sign*.29,-.85,.26);
      }
    }
  }
  return {reset,step};
}

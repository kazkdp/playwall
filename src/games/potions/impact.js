// Bottle-local impact response. Units are metres and seconds. The strand,
// surface and ejecta all meet at the centre of the solved meniscus.
import {
  DynamicDrawUsage, InstancedMesh, Matrix4, Quaternion, SphereGeometry, Vector3,
} from '@iwsdk/core';
import { CAVITY, LIQUID_MIN_Y, LIP_Y } from './liquid-physics.js';
import { createStreamMaterial } from './falling-stream.js';
import { GRAVITY } from './stream-physics.js';

const Y = new Vector3(0, 1, 0);
const clamp01 = x => Math.min(1, Math.max(0, x));
const TAU = 2 * Math.PI;
const DROPS = 14, BUBBLES = 32;
const WALL_RADIUS = CAVITY[3][1];

export function createImpactAssets() {
  const geo = new SphereGeometry(1, 12, 9);
  const water = createStreamMaterial(), air = createStreamMaterial(true);
  return {
    geo, water, air,
    dispose() { geo.dispose(); water.dispose(); air.dispose(); },
  };
}

function radiusAt(y) {
  if (y < LIQUID_MIN_Y || y > LIP_Y) return 0;
  for (let i = 1; i < CAVITY.length; i++) {
    const [top, b] = CAVITY[i];
    if (y <= top) {
      const [bottom, a] = CAVITY[i - 1];
      return a + (b - a) * (y - bottom) / (top - bottom);
    }
  }
  return 0;
}

// Only active bottles submit these draws. Air sits behind the meniscus,
// free drops in front of it, both behind the near glass.
function makeBatch(parent, geo, mat, order, count) {
  const mesh = new InstancedMesh(geo, mat, count);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.frustumCulled = mesh.visible = false;
  mesh.renderOrder = order;
  parent.add(mesh);
  return mesh;
}

export function createImpact(parent, assets, uniforms) {
  const drops = makeBatch(parent, assets.geo, assets.water, 3.5, DROPS);
  const air = makeBatch(parent, assets.geo, assets.air, 2.5, BUBBLES);
  const batches = [drops, air];
  const particles = Array.from({ length: DROPS + BUBBLES }, (_, i) => ({
    bubble: i >= DROPS, pos: new Vector3(), vel: new Vector3(), size: 0, age: 0,
  }));
  const matrix = new Matrix4(), spin = new Quaternion();
  const dir = new Vector3(), scale = new Vector3();
  const up = uniforms.uLocalUp.value;
  const shape = uniforms.uImpact.value, rings = uniforms.uRings.value;
  const wake = uniforms.uWake.value;
  const local = new Vector3(), inverse = new Quaternion();
  const packets = Array.from({ length: 3 }, () => ({ age: 1, height: 0, speed: 0 }));
  let next = 0, remaining = 0, drive = 0, dent = 0, velocity = 0;
  let intakeTime = 0, viscosity = 0;
  let crownTime = 1, crownPower = 0, dry = false, spray = 0, entrained = 0;

  function reset() {
    remaining = intakeTime = drive = velocity = dent = spray = entrained = 0;
    dry = false;
    crownTime = 1;
    drops.visible = air.visible = false;
    uniforms.uAeration.value = 0;
    wake.set(0, 0, 0, 0);
    shape.set(0, 0, 0, 0);
    rings.fill(0);
    for (const wave of packets) wave.age = 1;
    for (const p of particles) p.size = 0;
  }

  function receive(f, bareGlass) {
    // Momentum flux rises with both cross-section and speed. A trickle
    // from high up still has a much finer footprint than a full glug.
    const speed = f.speed + GRAVITY * f.duration;
    viscosity = f.viscosity;
    const force = clamp01(Math.sqrt(f.arrivalFlow * speed / 10)) * (1 - 0.23 * viscosity);
    const power = f.bead ? (f.lastDrop ? 0.31 : 0.48) : force;
    remaining = 0.85;
    drive = Math.max(drive, force);
    if (f.firstContact || f.surge || f.bead) {
      const wave = packets[next];
      next = (next + 1) % packets.length;
      wave.age = 0;
      wave.height = (f.firstContact ? 0.0046 : f.bead ? 0.004 : 0.0028) * power;
      wave.speed = 0.20 + 0.097 * power;
      velocity += power * (f.surge ? 0.045 : 0.11);
      if (f.firstContact) {
        crownTime = 0;
        dry = bareGlass;
        crownPower = (0.35 + 0.65 * power) * (dry ? 1 : 0.63);
      } else if (f.surge && crownTime > 0.11) {
        spray += power * 2.8;
      }
    }
    return power;
  }

  // An air pocket is pulled in through the wet throat at each audible
  // glug. It first travels into the bottle, then rises under buoyancy.
  // Reuse the receiver's air buffer, including the breakout ripple.
  function intake(radial, thickness) {
    viscosity = thickness;
    let count = 0;
    for (const p of particles) {
      if (!p.bubble || p.size) continue;
      const y = 0.111 + 0.007 * count;
      const size = count === 0 ? 0.0041 : 0.0019;
      const side = Math.max(0.001, -up.dot(radial));
      const offset = Math.max(-0.005, (y * up.y - uniforms.uCut.value + 1.3 * size) / side);
      if (offset > 0.016 - size) break;
      p.pos.copy(radial).multiplyScalar(offset).setY(y);
      p.vel.copy(radial).multiplyScalar(-0.025).setY(-0.51 + 0.07 * count);
      p.size = size;
      p.angle = Math.random() * TAU;
      p.age = 0;
      p.breakout = false;
      p.intake = true;
      intakeTime = 0.82;
      if (++count === 3) break;
    }
  }

  function launch(bubble, surface, angle, power, height) {
    let p;
    for (const item of particles) {
      if (item.bubble === bubble && !item.size) { p = item; break; }
    }
    if (!p) return;
    p.age = 0;
    p.angle = angle;
    p.intake = false;
    p.breakout = false;
    const k = Math.random();
    p.size = (0.00085 + 0.00175 * k) * (0.65 + 0.5 * power);
    dir.set(Math.cos(angle), 0, Math.sin(angle)).applyQuaternion(surface.quaternion);
    p.pos.copy(surface.position).addScaledVector(dir, bubble ? 0.003 : 0.009);
    p.pos.addScaledVector(up, height);
    const outward = bubble ? 0.12 + k * 0.13 : 0.06 + 0.09 * (1 - k);
    const vertical = bubble ? -0.16 - power * 0.23 : 0.23 + 0.39 * power + 0.27 * Math.random();
    p.vel.copy(dir).multiplyScalar(outward).addScaledVector(up, vertical);
  }

  function updateParticles(dt, surface) {
    drops.count = air.count = 0;
    wake.z += 0.155 * dt;
    wake.w *= Math.exp(-19 * dt);
    if (Math.abs(wake.w) < 0.00004) wake.w = 0;
    const color = uniforms.uTopColor.value;
    for (const p of particles) {
      if (!p.size) continue;
      const { pos, vel, bubble } = p;
      const mesh = bubble ? air : drops;
      const step = p.age ? dt : 0;
      p.age += dt;
      if (bubble) {
        // A short dive in the jet gives way to buoyancy and sideways wander.
        const a = p.angle + p.age * 16;
        dir.set(Math.cos(a), 0, Math.sin(a)).applyQuaternion(surface.quaternion);
        const lift = (0.049 + 38 * p.size) * (1 - 0.32 * viscosity);
        dir.multiplyScalar(0.032).addScaledVector(up, lift);
        vel.lerp(dir, 1 - Math.exp(-(p.intake ? 7 : 12) * step));
        pos.addScaledVector(vel, step);
      } else {
        pos.addScaledVector(vel, step).addScaledVector(up, -0.5 * GRAVITY * step * step);
        vel.addScaledVector(up, -GRAVITY * step);
      }
      const above = pos.dot(up) - uniforms.uCut.value;
      const clearance = Math.min(radiusAt(pos.y - p.size), radiusAt(pos.y + p.size)) - Math.hypot(pos.x, pos.z);
      // Absorb at the glass or the rising surface. Air pockets shrink at
      // breakout, water beads elongate in flight and merge on re-entry.
      const distance = bubble ? -above : above;
      if (!p.breakout && p.age > 0.04 && distance < p.size && clearance > p.size) {
        p.breakout = true;
        // One local packet is enough for a cluster of beads landing together.
        if (!wake.w && p.size > 0.00145) {
          inverse.copy(surface.quaternion).invert();
          local.subVectors(pos, surface.position).applyQuaternion(inverse);
          wake.set(local.x, local.z, p.size, p.size * (bubble ? 0.38 : 0.68));
        }
      }
      const fade = clamp01(Math.min(clearance, distance) / p.size) * clamp01((0.8 - p.age) * 9);
      if (!fade) { p.size = 0; continue; }
      const stretch = bubble ? 0.92 + 0.09 * Math.sin(p.angle + p.age * 28) : 1 + vel.lengthSq() * 0.72;
      const r = p.size * fade;
      scale.set(r / Math.sqrt(stretch), r * stretch, r / Math.sqrt(stretch));
      spin.setFromUnitVectors(Y, bubble ? up : dir.copy(vel).normalize());
      matrix.compose(pos, spin, scale);
      mesh.setColorAt(mesh.count, color);
      mesh.setMatrixAt(mesh.count++, matrix);
    }
    for (const mesh of batches) {
      mesh.visible = mesh.count > 0;
      if (mesh.visible) mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
    }
  }

  function update(dt, surface) {
    if (remaining <= 0 && intakeTime <= 0) return;
    remaining -= dt;
    intakeTime -= dt;
    if (!surface.visible || (remaining <= 0 && intakeTime <= 0)) { reset(); return; }
    if (remaining <= 0) {
      // Intake is independent of the receiver's pressure well and crown.
      shape.set(0, 0, 0, 0);
      rings.fill(0);
      updateParticles(dt, surface);
      return;
    }
    // Fade the idle wall bubbles while discrete pockets churn in the liquid.
    uniforms.uAeration.value = clamp01(remaining / 0.35);
    const depth = Math.max(0, surface.position.y - LIQUID_MIN_Y);
    // Damped pressure well. Substeps keep rebound stable through slow frames.
    const steps = Math.ceil(Math.min(dt, 0.1) * 180);
    for (let i = 0; i < steps; i++) {
      const h = Math.min(dt, 0.1) / steps;
      velocity += ((drive * 0.0058 - dent) * 2600 - velocity * 52) * h;
      dent += velocity * h;
    }
    crownTime += dt;
    const t = clamp01(crownTime / 0.145);
    const crown = 0.011 * crownPower * Math.sin(t * Math.PI) * (1 - t) * 1.7;
    // On bare, level glass a bounded wetting front runs out from the strike.
    // A tilted base instead fills the solver's actual low-side crescent.
    if (up.y < 0.9995) dry = false;
    const front = dry ? Math.min(0.05, 0.006 + crownTime * (0.29 + 0.13 * crownPower)) : 0.05;
    shape.set(Math.min(depth * 0.65, dent), crown, 0.006 + t * 0.013, front);

    for (let i = 0; i < packets.length; i++) {
      const wave = packets[i];
      wave.age += dt;
      const travel = wave.age * wave.speed;
      // One soft return off the wall, losing energy on the way back.
      const radius = WALL_RADIUS - Math.abs(WALL_RADIUS - travel);
      rings[2 * i] = radius;
      rings[2 * i + 1] = wave.height * Math.exp(-(6 + 5 * viscosity) * wave.age) * clamp01(radius / 0.009);
    }

    if (crownTime < 0.11) {
      for (let i = 0; i < 6; i++) {
        const detach = 0.029 + 0.004 * ((i * 5) % 6);
        if (crownTime < detach || crownTime - dt >= detach) continue;
        if (i % 2 && crownPower < 0.55) continue;
        launch(false, surface, i * TAU / 6, crownPower, crown * 0.8);
      }
    }
    spray += drive ** 3 * 11 * dt;
    while (spray >= 1) {
      spray--;
      launch(false, surface, Math.random() * TAU, drive * 0.72, 0.0018);
    }
    if (depth > 0.011) {
      entrained += drive * drive * 62 * dt;
      while (entrained >= 1) {
        entrained--;
        launch(true, surface, Math.random() * TAU, drive, -0.005 - shape.x);
      }
    }
    updateParticles(dt, surface);
    drive = 0;
  }

  return {
    receive, intake, update, reset,
    dispose() { drops.dispose(); air.dispose(); },
  };
}

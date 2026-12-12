import { PEEP, STILTS, POST } from './visitors.js';
import { T, V, Bake, group, lacquer, clamp, sin, cleanup, clearance, gold, milk, mint } from './art.js';
import { street } from './world.js';
import { grill, counter, fountain, cup, heights, guides } from './stations.js';
import { iceCream, flavours } from './iceCream.js';
import { cast } from './monsters.js';
import { order, match } from './orders.js';
import { effects } from './vfx.js';
import { sound } from './audio.js';
import { createHandPunch, mouse, wingPalm } from './hands.js';

export default {
  create({ PW, PH, group: stage, world = null, head = null, listener = null }) {
    const headWorld = V(),
      free = new T.Group(),
      entity = world?.createTransformEntity?.(free);
    if (!entity) stage.add(free);
    const sky = group(stage),
      eye = V(),
      inverse = new T.Matrix4(),
      scale = V();
    function sync() {
      stage.updateWorldMatrix(true, false);
      inverse.copy(stage.matrixWorld).invert();
      if (entity) stage.matrixWorld.decompose(free.position, free.quaternion, scale);
      if (head) head.getWorldPosition(eye).applyMatrix4(inverse);
      if (!head || !Number.isFinite(eye.y) || eye.z < 0.05) eye.set(0, 0.12, 0.94);
      headWorld.copy(eye).applyMatrix4(stage.matrixWorld);
    }
    sync();
    const baseEyeY = eye.y,
      Y = clamp(baseEyeY - 0.368 - clamp(0.84 - eye.z, 0, 0.073), -PH * 0.5 + 0.044, PH * 0.5 - 0.41);
    // A 20 cm sill fits at normal viewing distance. Recess the front edge
    // only when the default compact placement would intersect the head sphere.
    const sillZ = clamp(
      eye.z - 0.14 - Math.sqrt(Math.max(0, 0.59 ** 2 - (baseEyeY - Y - 0.05) ** 2)),
      0.13,
      0.2,
    );
    const room = group(free, 0, Y),
      windowRoot = group(sky, 0, Y),
      mat = lacquer(),
      wallMat = lacquer();
    const streetView = street(sky, PW, PH, Y),
      actors = cast(windowRoot, room, wallMat, mat, PW, PH, Y);
    streetView.seal();
    const audio = sound(room, listener),
      vfx = effects(room, sillZ),
      cut = createHandPunch(world);
    const left = group(room),
      right = group(room);
    const grillRig = grill(left, mat),
      machine = fountain(right, mat),
      sill = counter(room, mat, sillZ);
    const guide = guides(room, left, right, sillZ);
    const handheld = lacquer();
    const ice = iceCream(room, handheld),
      drink = cup(room, handheld);
    for (const root of [free, sky])
      root.traverse((o) => {
        const basis = o.material?.uniforms?.dinerBasis;
        if (basis) basis.value = stage.matrixWorld;
      });
    clearance(headWorld, left, right, sill.tray.parent);
    const burger = grillRig.burger;
    room.add(burger);
    const home = V(),
      plate = V(-0.127, 0.048, sillZ),
      socket = V(0, 0.127, sillZ),
      coaster = V(0.128, 0.126, sillZ),
      bell = V(0.303, 0.105, sillZ - 0.01),
      push = V(0, 0.059, sillZ + 0.124);
    const state = { customer: 1, coins: 0, want: '', tray: '', layers: 0, cream: 0, soda: 0, baseEyeY };
    const crumb = V(-0.302, 0.167, sillZ - 0.038);
    const orders = [],
      buttons = [],
      active = new Map(),
      level = new Map();
    const nozzle = new Bake().drum(milk, 0, 0, 0, 0.012, 1, 0.016).finish(room, mat);
    const streamPaint = nozzle.geometry.attributes.enamel;
    let streamFlavor = -1;
    const fizzy = new Bake().drum(mint, 0, 0, 0, 0.009, 1, 0.011, -1).finish(room, mat);
    nozzle.visible = fizzy.visible = false;
    const drinkHand = { model: drink.root, spot: coaster, id: null },
      coneHand = { model: ice.root, spot: socket, id: null };
    const held = [coneHand, drinkHand];
    held.forEach((o) => (o.model.visible = false));
    let t = 0,
      age = 0,
      type,
      want,
      eat = 0,
      wrong = false,
      paid = false,
      press = 0,
      buttonTime = 0;
    let latest = -1,
      slide = 0,
      stack = 0,
      layerTime = 0,
      griddleLock = 0,
      soda = 0,
      flavour = -1,
      miss = 0,
      dipped = 0;
    let swipe = 0,
      spin = 0,
      thief = 0,
      alarm = 0,
      lastPop = 0,
      lastFizz = 0,
      interest = 0;
    let bellDown = false,
      pushHand = null,
      pushZ = 0,
      hum = null,
      first = true;
    const springs = Array.from({ length: 10 }, () => ({ x: 0, v: 0 }));
    function spring(i, target, dt) {
      const q = springs[i];
      // Substep long frames so an impact settles identically at 72 and 90 Hz.
      const n = Math.ceil(dt * 120);
      for (let j = 0; j < n; j++) {
        q.v += (((target - q.x) * 870 - 24 * q.v) * dt) / n;
        q.x += (q.v * dt) / n;
      }
      return q.x;
    }
    const focus = V(),
      offset = V(),
      look = V(),
      leftOrigin = V(),
      rightOrigin = V();
    // Wing fronts point toward the cook. Keep the fixed machine housings
    // outside the calibrated head radius, including at the outer corners.
    const baseZ = clamp(eye.z - 0.5, 0.464, 0.55);
    left.rotation.y = 0.92;
    right.rotation.y = PW < 1.53 ? -1.12 : -0.92;
    function layout() {
      for (const [rig, side, origin] of [
        [left, -1, leftOrigin],
        [right, 1, rightOrigin],
      ]) {
        const normal = V(0, 0, 1).applyQuaternion(rig.quaternion);
        origin.set(side * 0.525, -0.004, side > 0 && PW < 1.53 ? Math.max(0.59, baseZ) : baseZ);
        const distance = offset.copy(eye).sub(origin).dot(normal);
        rig.position.copy(origin).addScaledVector(normal, Math.min(0, distance - 0.58 - 0.128));
      }
      home.copy(at(left, 0, 0.074, 0));
    }
    function at(rig, x, y, z) {
      return V(x, y, z).applyQuaternion(rig.quaternion).add(rig.position);
    }
    layout();
    function guest() {
      [type, want] = order(state.customer);
      age = 0;
      wrong = false;
      eat = 0;
      thief = 0;
      swipe = 0;
      spin = 0;
      actors.order(type, want);
      state.guest = ['Ogre', 'Jelly', 'Tiptoe', 'Goblin', 'Yeti', 'Mittens', 'Stilts', 'Mail moth'][type];
      if (type === POST) audio.hit('post', V(0, 0.32, -0.3));
      if (type === STILTS) audio.hit('steps', V(0, 0.04, -0.35));
      machine.soda.visible = state.customer >= 3;
      alarm = state.customer >= 4 ? 5 + Math.random() * 3 : Infinity;
    }
    guest();
    function dock(o, id) {
      o.id = null;
      o.model.position.copy(o.spot);
      o.model.rotation.set(0, 0, 0);
      orders.push({ id, model: o.model, start: o.spot });
      audio.hit('clack', o.spot);
      vfx.burst('spark', o.spot, 8, mint);
    }
    function reset(item) {
      const m = item.model;
      m.scale.setScalar(1);
      m.rotation.set(0, 0, 0);
      if (m === burger) {
        grillRig.parts.forEach((o) => (o.visible = false));
        level.clear();
        stack = slide = state.layers = 0;
        burger.position.copy(home);
      } else {
        m.visible = false;
        if (m === ice.root) ice.reset();
        else soda = 0;
      }
    }
    function serve() {
      if (press > 0 || eat || age < 0.85 || (slide > 0 && slide < 1)) return;
      press = 0.42;
      springs[9].v = -0.87;
      audio.hit('bell', bell);
      pushHand = null;
      if (!orders.length) return;
      // Mark the order at the bell, even if only one course is ready.
      orders.forEach((item) => item.model.position.copy(item.start));
      const result = match(
        want,
        orders.map((o) => o.id),
      );
      want = result.want;
      wrong = result.wrong;
      eat = 0.001;
      paid = false;
      swipe = thief = 0;
      actors.order(type, want);
    }
    function feast(dt) {
      if (!eat) return;
      const before = eat;
      eat += dt / 1.58;
      const f = clamp(eat / 0.49),
        u = f * f * (3 - 2 * f);
      for (const item of orders) {
        item.model.position.lerpVectors(item.start, actors.mouth, u);
        item.model.position.y += (type === STILTS ? 0.02 : type === PEEP ? 0.064 : 0.16) * sin(u * Math.PI);
        if (type === POST) item.model.position.x += 0.043 * sin(u * Math.PI);
        if (type === PEEP) item.model.position.z += 0.056 * sin(u * Math.PI);
        item.model.scale.setScalar(1 - u * 0.999);
        item.model.rotation.z = u * 1.35;
      }
      if (before < 0.35 && eat >= 0.35)
        audio.hit(type === POST ? 'clack' : type === PEEP ? 'pop' : 'chomp', actors.mouth);
      if (eat > 0.56 && !paid) {
        paid = true;
        const p =
          type === STILTS
            ? V(0, PH * 0.5 - Y - 0.09, -0.13)
            : type === PEEP
              ? V(0, 0.045, 0.06)
              : actors.mouth;
        audio.hit(wrong ? 'yelp' : type === POST ? 'post' : type === 0 ? 'burp' : 'laugh', p);
        vfx.burst('mist', p, 15, wrong ? 0x80edff : mint, 0.29);
        vfx.burst('spark', p, 22);
        if (!want) {
          const n = type === 4 ? 27 : 4;
          state.coins += n;
          vfx.burst('coin', p, n, gold, type === 4 ? 1.24 : 0.54);
          if (type === 4) vfx.burst('paper', p, 84, undefined, 1.35);
        }
      }
      if (!want && eat > 0.75 && t - lastPop > 0.11) {
        audio.hit('coin', crumb);
        lastPop = t;
      }
      if (eat >= 1) {
        orders.forEach(reset);
        orders.length = 0;
        eat = 0;
        wrong = false;
        if (!want) {
          state.customer++;
          guest();
        } else actors.order(type, want);
      }
    }
    function thiefStep(dt) {
      spin = Math.max(0, spin - dt * 1.9);
      if (!thief && orders.length && !eat && age > alarm && !spin) {
        thief = 0.001;
        alarm = age + 11;
      }
      if (thief) {
        thief += dt;
        swipe = clamp(thief / 0.95);
        if (thief > 2.52) {
          const stolen = orders[0];
          stolen.model.position.lerp(actors.paw, clamp(dt * 10));
          if (thief > 3.18) {
            reset(orders.shift());
            thief = 0;
            audio.hit('laugh', actors.paw);
          }
        }
      } else swipe = Math.max(0, swipe - 2 * dt);
    }
    function tap(i) {
      if (slide || layerTime > 0 || griddleLock > 0 || grillRig.parts[i].visible) return;
      const part = grillRig.parts[i];
      part.visible = true;
      part.position.set(0, stack + 0.24, 0);
      latest = i;
      level.set(i, stack);
      stack += heights[i];
      state.layers++;
      layerTime = 0.225;
      buttonTime = 0.31;
      springs[i].v = 0.68;
      audio.hit('pop', home);
    }
    function cook(dt) {
      buttonTime = Math.max(0, buttonTime - dt);
      griddleLock -= dt;
      if (!slide) burger.position.copy(home);
      if (layerTime > 0) {
        layerTime = Math.max(0, layerTime - dt);
        if (!layerTime) {
          audio.hit('drop', home);
          vfx.burst('spark', home, 11, gold);
          vfx.burst('mist', home, 8, milk, 0.21);
          griddleLock = 0.12;
        }
      }
      for (let i = 0; i < 6; i++) {
        const part = grillRig.parts[i],
          key = grillRig.keys[i];
        key.position.z = 0.027 - spring(i, part.visible ? 0.019 : 0, dt);
        if (!part.visible) continue;
        const recent = i === latest,
          f = recent ? layerTime / 0.225 : 0;
        const squish = recent ? 0.24 * sin(clamp((0.088 - buttonTime) / 0.088) * Math.PI) : 0;
        part.position.y = level.get(i) + f * f * 0.244;
        part.position.x = f * f * (i - 2.5) * 0.093;
        part.scale.set(1 + squish * 0.45, 1 - squish, 1 + squish * 0.45);
      }
      if (slide > 0 && slide < 1) {
        slide = clamp(slide + dt * 2.4);
        burger.position.lerpVectors(home, plate, slide);
        burger.position.y += sin(Math.PI * slide) * 0.126;
        if (slide === 1) {
          orders.push({ id: 'B', model: burger, start: plate });
          audio.hit('clack', plate);
        }
      }
    }
    function grab(o, id, p) {
      o.id = id;
      o.model.visible = true;
      o.model.position.copy(p);
      o.lost = 0;
      if (o === coneHand) {
        ice.reset(type === 2);
        o.dunk = 0;
        flavour = -1;
        dipped = 0;
        miss = 0;
      } else soda = 0;
      audio.hit('pop', p);
    }
    function stream(m, p, end) {
      m.visible = true;
      m.position.lerpVectors(p, end, 0.5);
      const dir = V().subVectors(p, end);
      m.scale.y = Math.max(0.001, dir.length());
      m.quaternion.setFromUnitVectors(V(0, 1, 0), dir.normalize());
    }
    function carry(o, p, dt) {
      const m = o.model,
        cone = o === coneHand;
      if (cone && o.dunk > 0) {
        // Roll the held cone around the wrist and bring the tip to the bowl,
        // then unwind. A tray touch can interrupt the animation.
        o.dunk = Math.max(0, o.dunk - dt);
        const f = sin((Math.PI * o.dunk) / 0.57) ** 2;
        const axis = V(-1, 0, 0).applyQuaternion(right.quaternion);
        m.quaternion.setFromAxisAngle(axis, 2.12 * f);
        const tip = V(0, ice.height, 0).applyQuaternion(m.quaternion);
        m.position.lerpVectors(p ?? o.bowl, o.bowl.clone().sub(tip), f);
        m.position.y += 0.078 * sin(f * Math.PI);
        if (!o.applied && o.dunk < 0.29) {
          ice.dip(o.kind);
          audio.hit('pop', o.bowl);
          vfx.burst('spark', o.bowl, 12);
          o.applied = true;
        }
        if (o.dunk && (!p || p.distanceTo(o.spot) > 0.17)) {
          ice.update(dt, 0, 0);
          return;
        }
        if (!o.applied) ice.dip(o.kind);
        o.dunk = 0;
        m.rotation.set(0, 0, 0);
      }
      if (!p) {
        o.lost += dt;
        if (o.id !== 'mouse' && o.lost > 1.25) {
          o.id = null;
          reset({ model: m });
        }
        return;
      }
      o.lost = 0;
      const dx = p.x - m.position.x,
        dz = p.z - m.position.z;
      m.position.lerp(p, 1 - Math.exp(-36 * dt));
      look.copy(m.position);
      interest = 0.72;
      if (cone) {
        ice.update(dt, dx, dz);
        const rim = p.clone();
        rim.y += 0.083;
        if (!ice.done) {
          if (flavour < 0)
            for (let i = 0; i < 3; i++) {
              if (
                rim.distanceTo(buttons[i]) < 0.086 &&
                buttons.every((q) => rim.distanceTo(q) >= rim.distanceTo(buttons[i]))
              ) {
                flavour = i;
                break;
              }
            }
          if (flavour >= 0) {
            const src = at(right, -0.217 + flavour * 0.132, 0.316, 0.036),
              off = V().subVectors(rim, src);
            if (Math.hypot(off.x, off.z) < 0.112 && off.y > -0.235 && off.y < 0.115) {
              miss = 0;
              ice.pour(dt, flavour, off.x, off.z);
              // Ease the wrist down only a little as the coil grows. The peak
              // peels out in front of the lever instead of sinking into the bar.
              const out = V(0, 0, 0.062 * ice.fill).applyQuaternion(right.quaternion);
              m.position.addScaledVector(out, 1 - Math.exp(-36 * dt));
              m.position.y = Math.min(m.position.y, Math.max(0.108, src.y - ice.height + 0.006));
              const end = m.position.clone();
              end.y += ice.height - 0.012;
              if (streamFlavor !== flavour) {
                streamFlavor = flavour;
                for (let k = 0; k < streamPaint.count; k++) {
                  const c = flavours[flavour][Math.floor(k / 3) % 2];
                  streamPaint.setXYZ(k, (c >> 16) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255);
                }
                streamPaint.needsUpdate = true;
              }
              stream(nozzle, src, end);
              hum = src;
              if (Math.random() < dt * 22) vfx.burst('mist', src, 1, 0xb8faff, 0.135);
            } else if ((miss += dt) > 0.095) {
              if (ice.fill) ice.pull();
              else flavour = -1;
            }
          }
        } else {
          // Keep the finished swirl clear of the lever until the wrist retreats.
          if (flavour >= 0) {
            const gap = buttons[flavour].distanceTo(rim);
            if (gap < 0.124) {
              const peel = clamp((0.124 - gap) / 0.055);
              m.position.addScaledVector(
                V(0, 0, 0.062 * ice.fill).applyQuaternion(right.quaternion),
                peel * (1 - Math.exp(-36 * dt)),
              );
              m.position.y = Math.min(
                m.position.y,
                p.y * (1 - peel) + peel * Math.max(0.108, 0.318 - ice.height),
              );
            }
          }
          for (let i = 0; i < 2; i++) {
            const bowl = at(right, -0.242 + i * 0.142, 0.073, 0.119);
            const dist = Math.hypot(p.x - bowl.x, p.z - bowl.z);
            if (dist < 0.079 && p.y < 0.149 && !(dipped & (1 << i))) {
              dipped |= 1 << i;
              o.bowl = bowl;
              o.kind = i;
              o.applied = false;
              o.dunk = 0.57;
              break;
            }
          }
        }
      } else {
        const tap = at(right, 0.218, 0.248, 0.035);
        if (Math.hypot(p.x - tap.x, p.z - tap.z) < 0.094 && p.y > 0.121 && p.y < 0.27) {
          soda = clamp(soda + dt * 0.77);
          m.position.y = Math.min(m.position.y, 0.148);
          const q = m.position.clone();
          q.y += 0.07;
          stream(fizzy, tap, q);
          if (t - lastFizz > 0.14) {
            audio.hit('fizz', tap);
            lastFizz = t;
          }
          if (soda >= 1 && Math.random() < dt * 28) vfx.burst('mist', q, 3, mint, 0.56);
        }
        drink.update(t, soda, dx);
      }
      const spot = o.spot;
      if (
        !eat &&
        !o.dunk &&
        (cone ? ice.fill > 0 : soda > 0.08) &&
        Math.abs(p.x - spot.x) < 0.157 &&
        Math.abs(p.y - spot.y) < 0.159 &&
        Math.abs(p.z - spot.z) < 0.149
      ) {
        if (cone) ice.pull();
        dock(o, cone ? (ice.topping ? 'T' : 'I') : 'S');
      }
    }
    function targets() {
      const list = [
        bell,
        ...grillRig.keys.map((k) => at(left, k.position.x, 0.316, 0.047)),
        home,
        at(right, 0.046, 0.124, 0.126),
        ...buttons,
        at(right, -0.242, 0.077, 0.119),
        at(right, -0.1, 0.077, 0.119),
        socket,
        plate,
        coaster,
      ];
      if (state.customer >= 3) list.push(at(right, 0.218, 0.09, 0.122), at(right, 0.218, 0.18, 0.035));
      if (thief) list.push(actors.paw);
      return list;
    }
    const pointer = mouse(world, room, targets, T, audio.unlock);
    function interact(dt, hands, touches) {
      active.clear();
      hum = null;
      nozzle.visible = fizzy.visible = false;
      buttons.length = 0;
      for (let i = 0; i < 3; i++) {
        buttons.push(at(right, -0.217 + i * 0.132, 0.307, 0.064));
        machine.keys[i].rotation.x = spring(
          i + 6,
          flavour === i && coneHand.id !== null && !ice.done ? 0.52 : 0,
          dt,
        );
      }
      for (const h of hands) {
        const p = h.shape?.palm ?? h;
        if (Number.isFinite(p.x + p.y + p.z)) active.set(h.id, V(p.x, p.y - Y, p.z));
      }
      for (const side of ['left', 'right']) {
        if (active.has(side)) continue;
        const palm = wingPalm(world, side, inverse, T);
        if (palm) {
          palm.y -= Y;
          active.set(side, palm);
        }
      }
      for (const h of touches) if (!active.has(h.id)) active.set(h.id, V(h.x, h.y - Y, h.d));
      // For a short reach, accept the fingertip at a button even with the
      // palm outside. Never detach a carried prop from its palm.
      for (const q of touches) {
        if (!active.has(q.id) || held.some((o) => o.id === q.id)) continue;
        const tip = V(q.x, q.y - Y, q.d);
        if (
          tip.distanceTo(bell) < 0.072 ||
          tip.distanceTo(home) < 0.1 ||
          grillRig.keys.some((k) => tip.distanceTo(at(left, k.position.x, 0.32, 0.047)) < 0.055) ||
          buttons.some((v) => tip.distanceTo(v) < 0.05)
        )
          active.set(q.id, tip);
      }
      const cursor = pointer.read();
      if (cursor) {
        const p = V(cursor.x, cursor.y - Y, cursor.z);
        if (buttons.some((q) => q.distanceTo(p) < 0.03)) p.y -= 0.084;
        active.set(cursor.id, p);
      }
      if (!active.has(pushHand)) pushHand = null;
      let atBell = false;
      for (const [id, p] of active) {
        if (held.some((o) => o.id === id)) continue;
        if (thief && p.distanceTo(actors.paw) < 0.155) {
          audio.hit('yelp', actors.paw);
          spin = 1;
          thief = 0;
          vfx.burst('spark', actors.paw, 19);
          if (orders.length) orders[0].model.position.copy(orders[0].start);
          continue;
        }
        if (eat) continue;
        if (p.distanceTo(bell) < 0.104) {
          atBell = true;
          if (!bellDown) serve();
          continue;
        }
        if (orders.length && p.distanceTo(push) < 0.142) {
          if (pushHand === null) {
            pushHand = id;
            pushZ = p.z;
          } else if (pushHand === id && pushZ - p.z > 0.064) serve();
        } else if (pushHand === id) pushHand = null;
        if (state.layers && !slide && !layerTime && griddleLock <= 0 && p.distanceTo(home) < 0.139) {
          slide = 0.001;
          continue;
        }
        let near = -1,
          d = 0.071;
        for (let i = 0; i < 6; i++) {
          const q = at(left, (i - 2.5) * 0.093, 0.32, 0.047),
            dd = q.distanceTo(p);
          if (dd < d) {
            near = i;
            d = dd;
          }
        }
        if (near >= 0) {
          tap(near);
          look.copy(home);
          interest = 1.5;
          continue;
        }
        if (!ice.root.visible && p.distanceTo(at(right, 0.046, 0.113, 0.126)) < 0.076) grab(coneHand, id, p);
        else if (
          state.customer >= 3 &&
          !drink.root.visible &&
          p.distanceTo(at(right, 0.218, 0.095, 0.122)) < 0.076
        )
          grab(drinkHand, id, p);
        else if (coneHand.id !== null && !ice.done)
          for (let i = 0; i < 3; i++)
            if (p.distanceTo(buttons[i]) < 0.067) {
              // A second palm on the paddle can start the stream slightly below
              // rim height. Keep it armed while the cone is moving into position.
              flavour = i;
              miss = -0.68;
            }
      }
      bellDown = atBell;
      for (const o of held) if (o.id !== null) carry(o, active.get(o.id), dt);
      machine.rack.visible = !ice.root.visible;
      machine.cupRack.visible = !drink.root.visible;
      if (coneHand.id === null) ice.update(dt, 0, 0);
      if (drinkHand.id === null) drink.update(t, soda);
    }
    return {
      state,
      update(delta, time, touches = [], hands = []) {
        const dt = clamp(delta, 0, 0.05);
        sync();
        cut.update();
        t += dt;
        const priorAge = age;
        age += dt * (1 + Math.min(0.42, 0.04 * (state.customer - 1)));
        interest -= dt;
        if (first) {
          audio.unlock();
          audio.hit('shutter', V(0, 0.46, 0));
          first = false;
        }
        if (age >= 0.79 && priorAge < 0.79 && type !== POST && type !== STILTS) {
          audio.hit('drop', push);
          vfx.burst('spark', push, 7, gold);
        }
        streetView.update(t, state.customer, dt);
        cook(dt);
        thiefStep(dt);
        interact(dt, hands, touches);
        focus.copy(eye);
        focus.y -= Y;
        if (interest > 0 && sin(t * 3) > -0.55) focus.copy(look);
        else if (orders.length && sin(t * 3) > 0) focus.copy(orders[0].model.position);
        else focus.z = 0;
        const tallOrder = orders.some((o) => o.model === ice.root);
        actors.update(dt, t, age, focus, eat, wrong, swipe, spin, tallOrder);
        state.goblin = thief > 0;
        feast(dt);
        press = Math.max(0, press - dt);
        sill.dome.position.y = spring(9, 0, dt);
        sill.tray.position.z = eat ? -0.084 * sin(Math.PI * clamp(eat * 2)) : 0;
        sill.update(t, state.coins);
        audio.update(type === 4, hum, hum ? Math.max(0, ice.root.position.y) * 2 + ice.fill * 0.35 : 0);
        vfx.update(dt);
        state.want = want;
        state.tray = orders.map((o) => o.id).join('');
        state.cream = ice.fill;
        state.soda = soda;
        guide(t, want, state.tray, state.layers, coneHand.id !== null, drinkHand.id !== null, ice, soda);
      },
      dispose() {
        pointer.dispose();
        cut.dispose();
        audio.dispose();
        entity?.dispose({ disposeResources: false });
        cleanup(free, sky);
      },
    };
  },
};

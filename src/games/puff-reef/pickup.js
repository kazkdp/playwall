import {
  Grabbed,
  GrabSystem,
  Group,
  Mesh,
  MeshBasicMaterial,
  OneHandGrabbable,
  Quaternion,
  RayInteractable,
  SphereGeometry,
  Vector3,
} from '@iwsdk/core';
import { cutout } from '../kit.js';
import { PRIZES } from './round.js';
import { PIN_RADIUS, launchPose, perch } from './flight.js';

// A reverse face that belongs to this particular round, under a raised rim.
function stamp(g, tier, score) {
  const metal = ['#f9ad79', '#dbeeff', '#ffdc68'][tier];
  g.clearRect(0, 0, 512, 512);
  g.save();
  g.translate(256, 256);
  function circle(r, c) {
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.fillStyle = c;
    g.fill();
  }
  circle(252, metal);
  circle(245, '#143850');
  circle(228, metal);
  circle(224, '#075361');
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  function line(y, size, text, color) {
    g.font = '900 ' + size + 'px Arial,sans-serif';
    g.fillStyle = color;
    g.fillText(text, 0, y, 370);
  }
  line(-148, 39, 'PUFF REEF', metal);
  line(-94, 31, PRIZES[tier].name.toUpperCase(), '#9bffe7');
  line(2, 136, String(score), '#fff7ce');
  line(86, 33, score === 1 ? 'PEARL' : 'PEARLS', metal);
  for (let i = -tier; i <= tier; i += 2) {
    g.save();
    g.translate(i * 40, 151);
    g.beginPath();
    for (let j = 0; j < 10; j++) {
      const r = j % 2 ? 13 : 29;
      g.lineTo(r * Math.sin((j * Math.PI) / 5), -r * Math.cos((j * Math.PI) / 5));
    }
    g.fillStyle = metal;
    g.fill();
    g.restore();
  }
  g.restore();
}

export function pickup(group, world, head, view, material, sound) {
  // Keep the display model in game coordinates. The SDK owns an independent
  // world-space near-grab sphere, just like PlayWall's pull-ring.
  const grab = world?.getSystem(GrabSystem);
  const medal = new Group();
  group.add(medal);
  medal.visible = false;
  medal.name = 'Puff Reef prize';
  const back = cutout(1.55, 1.55, () => {}, 512);
  back.rotation.y = Math.PI;
  back.position.z = -0.155;
  Object.assign(back.material, { transparent: false, alphaTest: 0.5, depthWrite: true });
  medal.add(back);
  const proxy = new Mesh(
    new SphereGeometry(0.049, 14, 10),
    new MeshBasicMaterial({ colorWrite: false, depthWrite: false }),
  );
  proxy.name = 'Puff Reef prize grip';
  const origin = new Vector3(),
    destination = new Vector3(),
    eye = new Vector3();
  const frame = new Quaternion(),
    launch = new Quaternion(),
    face = new Quaternion();
  const pos = new Vector3(),
    rot = new Quaternion();
  let entity,
    front,
    previous,
    home,
    initialSize,
    returnTime = 0;
  const pin = { cue: 'PINCH', holder: null, phase: 'hidden', position: medal.position, rotation: medal.quaternion };

  function disable() {
    if (entity) {
      grab.forceRelease(entity);
      entity.dispose({ disposeResources: false });
      entity = null;
    }
    pin.holder = null;
    pin.phase = 'hidden';
    medal.visible = false;
    previous = null;
  }
  function read(hands) {
    if (hands.length) pin.cue = hands.some((h) => h.hand) ? 'PINCH' : 'GRIP';
    if (!entity) return;
    const side = entity.hasComponent(Grabbed) ? grab.getHolderHand(entity) : null;
    const hand = side && hands.find((h) => h.id === side);
    if (side && !hand) grab.forceRelease(entity);
    if (hand && pin.holder !== side) {
      pin.holder = side;
      pin.phase = 'held';
      sound.event('take');
      hand.buzz?.(0.34, 50);
    } else if (!hand && pin.holder) {
      pin.holder = null;
      pin.phase = 'return';
      returnTime = 0;
    }
  }
  function update(s, slot, dt) {
    const result = s.result;
    if (!slot) {
      if (previous) disable();
      return;
    }
    const elapsed = s.time - s.endedAt - 0.42;
    if (elapsed < 0) return;
    group.updateWorldMatrix(true, false);
    group.getWorldQuaternion(frame);
    if (previous !== result) {
      previous = result;
      const tier = result.prizes.length - 1;
      if (!front) {
        front = new Mesh(slot.geometry, material);
        medal.add(front);
      }
      front.geometry = slot.geometry;
      stamp(back.material.map.image.getContext('2d'), tier, result.score);
      back.material.map.needsUpdate = true;
      group.worldToLocal(slot.getWorldPosition(origin));
      launch.copy(frame).invert().multiply(slot.getWorldQuaternion(rot));
      initialSize = slot.scale.x * view.unit;
      group.worldToLocal(head.getWorldPosition(eye));
      home = perch(eye, view.pump);
      medal.visible = true;
      pin.phase = 'flight';
      sound.event('pop');
    }
    slot.visible = false;
    destination.copy(home);
    destination.y += 0.008 * Math.sin(Math.max(0, elapsed - 0.97) * 2.8);
    face.setFromAxisAngle(up, 0.28 + 0.08 * Math.sin(elapsed * 2));
    face.multiply(rot.setFromAxisAngle(right, -0.32));
    if (pin.phase === 'flight') {
      const u = launchPose(medal.position, origin, home, elapsed);
      medal.scale.setScalar(initialSize + (PIN_RADIUS - initialSize) * u);
      medal.quaternion
        .copy(launch)
        .slerp(face, u)
        .multiply(rot.setFromAxisAngle(up, Math.PI * 2 * u));
      if (u < 1) return;
      pin.phase = 'hover';
    } else if (pin.holder) {
      group.worldToLocal(proxy.getWorldPosition(pos));
      // Drop a stale capture on tracking discontinuities instead of
      // teleporting the reward across the room.
      if (Number.isFinite(pos.lengthSq()) && pos.distanceTo(medal.position) < 0.43) {
        medal.position.copy(pos);
        medal.position.z = Math.max(PIN_RADIUS, medal.position.z);
        medal.quaternion.copy(frame).invert().multiply(proxy.getWorldQuaternion(rot));
        return;
      }
      grab.forceRelease(entity);
      pin.holder = null;
      pin.phase = 'return';
      returnTime = 0;
    } else {
      returnTime += dt;
      const k = pin.phase === 'hover' ? 1 : 1 - Math.exp(-dt / 0.122);
      medal.position.lerp(destination, k);
      medal.quaternion.slerp(face, k);
      if (returnTime > 0.55) pin.phase = 'hover';
    }
    if (!grab) return;
    // Match the proxy to the free-floating pin. OneHandGrabbable denies
    // distant rays and handles hand pinch and controller grip natively.
    group.localToWorld(proxy.position.copy(medal.position));
    proxy.quaternion.copy(frame).multiply(medal.quaternion);
    if (!entity) {
      entity = world
        .createTransformEntity(proxy, { persistent: true })
        .addComponent(OneHandGrabbable, { translate: true, rotate: true })
        .addComponent(RayInteractable);
    }
    proxy.updateMatrixWorld();
  }
  return {
    pin,
    read,
    update,
    dispose() {
      disable();
      proxy.geometry.dispose();
      proxy.material.dispose();
    },
  };
}
const up = new Vector3(0, 1, 0),
  right = new Vector3(1, 0, 0);

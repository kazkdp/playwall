import { Vector3, Mesh, MeshBasicMaterial, SphereGeometry, GrabSystem, Grabbed, OneHandGrabbable } from '@iwsdk/core';
import { clamp } from './flight.js';

const finite = (p) => p && Number.isFinite(p.x + p.y + p.z);

// The SDK grab sphere is available to either hand while docked. The latch
// also accepts a palm resting around the grip. SDK grab alone would require
// holding a pinch for the entire time the water is running.
export function handle(world, root, dock, glassZ) {
  const grip = dock.clone(),
    aim = new Vector3(0.28, 0.16, -1).normalize();
  const home = aim.clone(),
    hand = new Vector3(),
    tmp = new Vector3();
  const proxy = new Mesh(new SphereGeometry(0.085, 10, 6), new MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  const grab = world?.getSystem?.(GrabSystem);
  const entity = world?.createTransformEntity(proxy);
  let owner = null,
    departed = false,
    lost = 0,
    dwell = 0,
    candidate = null,
    wait = false,
    enabled = false;
  function enable(k) {
    if (!entity || enabled === k) return;
    enabled = k;
    if (k) entity.addComponent(OneHandGrabbable, { rotate: false, translate: false });
    else {
      if (entity.hasComponent(Grabbed)) grab?.forceRelease(entity);
      entity.removeComponent(OneHandGrabbable);
    }
  }
  function read(h) {
    const p = h.shape?.palm ?? h;
    if (!finite(p) || !finite(h.dir) || tmp.copy(h.dir).lengthSq() < 0.4) return Infinity;
    hand.copy(p);
    hand.z -= glassZ;
    return hand.distanceTo(dock);
  }
  function release() {
    owner = candidate = null;
    departed = false;
    dwell = lost = 0;
    wait = true;
  }
  function update(dt, hands) {
    if (!owner) {
      grip.lerp(dock, 1 - Math.exp(-dt * 15));
      aim.lerp(home, 1 - Math.exp(-dt * 12)).normalize();
      proxy.position.copy(dock).applyMatrix4(root.matrixWorld);
      let nearest = null,
        distance = 0.19;
      for (const h of hands) {
        const d = read(h);
        if (d < distance) {
          nearest = h;
          distance = d;
        }
      }
      if (!nearest) wait = false;
      enable(!wait);
      if (nearest?.id !== candidate) dwell = 0;
      candidate = nearest?.id;
      if (!nearest || wait) return false;
      const heldBySDK = entity?.hasComponent(Grabbed) && grab?.getHolderHand(entity) === nearest.id;
      const take = heldBySDK || nearest.active || nearest.start || nearest.shape?.curl > 0.32;
      dwell = distance < 0.122 ? dwell + dt : 0;
      if (!take && dwell < 0.15) return false;
      owner = nearest.id;
      nearest.buzz?.(0.18, 45);
      enable(false);
    }
    let held;
    for (const h of hands) if (h.id === owner) held = h;
    const d = held ? read(held) : Infinity;
    if (d > 2.6 || hand.z < -0.05 || (lost > 0 && hand.distanceTo(grip) > 0.34)) {
      lost += dt;
      if (lost > 0.34) release();
      return false;
    }
    lost = 0;
    if (d > 0.165) departed = true;
    if ((departed && d < 0.106) || (held.start && departed && d > 0.19)) {
      held.buzz?.(0.12, 26);
      release();
      return false;
    }
    // Keep the lip on the room side, even if the grip enters the glass.
    hand.z = Math.max(0.223, hand.z);
    grip.lerp(hand, 1 - Math.exp(-dt * 42));
    tmp.copy(held.dir).normalize();
    aim.lerp(tmp, 1 - Math.exp(-dt * 23)).normalize();
    return aim.z < -0.16 && tmp.z < -0.12;
  }
  return {
    update,
    grip,
    aim,
    get owner() {
      return owner;
    },
    dispose() {
      enable(false);
      entity?.dispose();
      proxy.geometry.dispose();
      proxy.material.dispose();
    },
  };
}

export function cradle(eye, width, height) {
  return new Vector3(
    -Math.min(width * 0.205, 0.235),
    clamp(eye.y - 0.315, -height * 0.35, height * 0.22),
    clamp(eye.z - 0.39, 0.29, 0.57),
  );
}

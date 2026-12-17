// Heartwood's tree, standing in the room where the wall was set.
// The seed and its landing point survive the asynchronous trunk swap.
// Bottles wake the heart directly. Returning orbs give a smaller burst.
import { Color, Group, Mesh, Vector3 } from '@iwsdk/core';
import { standInTrunk, TREE } from './shape.js';
import { createBoughs } from '../sap-current.js';
import { plantBlades } from '../ceiling-leaves.js';
import { limbLeaves } from './limb-leaves.js';
import { createFirstShoot } from './first-shoot.js';
import { createRootContact } from './root-contact.js';
import { barkMaterial } from './bark.js';
import { createPulse } from './pulse.js';
import { createHeart } from './heart.js';
import { loadBakedTrunk } from './baked.js';
import { disposeTree } from '../../kit.js';

export function createTree(stage, magic, place, { paths, audio, protect, space } = {}) {
  let disposed = false;
  const root = new Group();
  root.name = 'Heartwood tree';
  stage.add(root);
  const trunk = standInTrunk();
  const bark = barkMaterial(magic, place);
  const body = new Group();
  body.position.copy(place.base);
  body.scale.setScalar(place.scale);
  root.add(body);
  const mesh = new Mesh(place.fitTrunk(trunk.geometry), bark);
  mesh.name = 'Trunk (stand-in)';
  body.add(mesh);
  const fans = new Group();
  root.add(fans);
  const dress = () => plantBlades(fans, magic, limbLeaves(mesh.geometry, place, space), 'Limb fans');
  let openFans = dress();
  const shoot = createFirstShoot(body, magic, mesh);
  const boughs = createBoughs(root, magic, paths, mesh);
  const contact = createRootContact(body, magic, mesh.geometry);
  // Keep the bark's wall-space light in step with where the wall is.
  const follow = m => () => m.uniforms.wallFromWorld.value.copy(stage.matrixWorld).invert();
  mesh.onBeforeRender = follow(bark);
  // Antigravity's baked trunk replaces the stand-in as soon as it loads.
  const baked = loadBakedTrunk();
  baked.loading.then(({ geometry, maps }) => {
    if (disposed) { geometry.dispose(); return; }
    const bakedBark = barkMaterial(magic, place, maps);
    bark.dispose();
    mesh.geometry.dispose();
    mesh.geometry = place.fitTrunk(geometry);
    contact.fit(mesh.geometry);
    disposeTree(fans);
    fans.clear();
    openFans = dress();
    mesh.material = bakedBark;
    shoot.fit(mesh);
    boughs.fit(mesh);
    mesh.name = 'Trunk (baked)';
    mesh.onBeforeRender = follow(bakedBark);
    protect?.(mesh);
  }).catch(e => console.warn('Heartwood is using the stand-in trunk.', e));

  const heart = createHeart(root, magic, place);
  protect?.(root);

  const pulse = createPulse(magic.bursts.value, magic.afterglow.value);
  const canopy = place.toWall(new Vector3(0, 2.3, -.2));
  const tint = new Color();

  function burst(rgb, strength, at = place.seed) {
    pulse.trigger(rgb, magic.time.value, strength);
    audio?.treeSurge?.(at, canopy, strength);
  }

  return {
    root, place, anchors: trunk.anchors,
    drink(hex) {
      tint.setHex(hex);
      magic.dose.value.set(tint.r, tint.g, tint.b, magic.time.value);
      audio?.drink?.(place.landing);
    },
    burst(hex, strength = 1) {
      burst(tint.setHex(hex), strength);
      shoot.wake();
    },
    // The bird's orb sinks into the limb: a smaller burst in its colour.
    deliver(hex) { burst(tint.setHex(hex), .5); },
    recall() {},
    surge: () => pulse.surge(magic.time.value),
    update(dt) {
      if (disposed) return;
      pulse.update(dt);
      heart.update();
      shoot.update();
      openFans?.();
    },
    dispose() {
      disposed = true;
      contact.dispose();
      baked.dispose();
      disposeTree(root);
      root.removeFromParent();
    },
  };
}

export { TREE };

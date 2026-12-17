// The giant tree crown seen through the hole (Kas, 2026-12-17). Replaces
// Potion Pour's valley: life size, built from the room canopy's leaves,
// morning to dusk over the levels, lantern trees woken by delivered orbs.
// Same interface the finale used for the valley: deliver, recall, update.
import { Group } from 'three';
import { worldUniforms, setDaylight } from './shared.js';
import { skyDome } from './sky.js';
import { createForest } from './forest.js';
import { createLimbs } from './limbs.js';
import { createLights } from './lights.js';

export function createCrownWorld(stage, w, h, magic, fit, soil) {
  const root = new Group();
  root.name = 'Giant tree crown';
  const u = worldUniforms(w, h, magic);
  // A standing child's eye over the floor; the sea sits just below it.
  const eyeY = magic.floorY.value + 1.45;
  skyDome(root, u, eyeY);
  createForest(root, u, w, h, eyeY, fit);
  createLimbs(root, u, w, h, soil, fit);
  const lights = createLights(root, u, fit.destination.perch, w, h);
  stage.add(root);
  let disposed = false;
  return {
    root, uniforms: u,
    deliver: (hex, id) => lights.deliver(hex, id),
    recall: id => lights.recall(id),
    update(dt) {
      if (disposed) return;
      setDaylight(u, magic.season.value);
      lights.update(dt, u.dusk.value);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      root.removeFromParent();
      const geometries = new Set(), materials = new Set();
      root.traverse(o => {
        if (o.isInstancedMesh) o.dispose();
        if (o.geometry) geometries.add(o.geometry);
        if (o.material) materials.add(o.material);
      });
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      root.clear();
    },
  };
}

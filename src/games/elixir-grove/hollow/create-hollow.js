// The dark hollow behind the hole (Kas, 2026-12-17). Replaces Potion
// Pour's valley: a dark middle so the bottles shine, roots that carry each
// pour's colour from the soil into the dark, and far-off lights where the
// birds' orbs go. Same interface the finale uses: deliver, recall, update.
import { Group, Vector3 } from 'three';
import { hollowUniforms } from './shared.js';
import { createSpace } from './space.js';
import { createRoots } from './roots.js';
import { createLights } from './lights.js';

export function createHollow(stage, w, h, magic, fit, soil, chime) {
  const root = new Group();
  root.name = 'Dark hollow';
  const u = hollowUniforms(w, h, magic);
  const floorY = magic.floorY.value;
  // A standing child's eye, a little way in front of the wall.
  const eye = { x: 0, y: floorY + 1.4, z: 1.2 };
  createSpace(root, u, w, h, floorY, eye.y);
  createRoots(root, u, w, h, soil, fit);
  const lights = createLights(root, u, fit.destination.perch, new Vector3(eye.x, eye.y, eye.z), w, h, chime);
  stage.add(root);
  let disposed = false;
  return {
    root, uniforms: u,
    deliver: (hex, id) => lights.deliver(hex, id),
    recall: id => lights.recall(id),
    get lights() { return lights.count; },
    update(dt) {
      if (!disposed) lights.update(dt);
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

// The orchard owns the courier. All scenery and reflections use one
// wall-local frame and clock, independent of the current rack.
import { Color, Group, Matrix4, Sphere, Vector2, Vector3 } from 'three';
import valleyUrl from '../art/spring-valley.webp?url';
import { windowFit } from '../lily-fit.js';
import { sky } from './sky.js';
import { banks } from './banks.js';
import { lamps } from './paint.js';
import { wetlandFit, passage, WATER } from './passage.js';

export function createWetlands(stage, width, height, magic) {
  const root = new Group();
  root.name = 'Apothecary wetlands';
  const { scale } = wetlandFit(width, height);
  root.scale.copy(scale);
  const {span,rise,top}=windowFit(width,height);
  const params = {
    metric: { value: scale },
    aperture: { value: new Vector3(span/width,top/height,rise/height) },
    front: magic.front, wind: magic.wind, impact: magic.impactAge,
    pollen: magic.nectarLight, season: magic.season,
    size: { value: new Vector2(width / scale.x, height / scale.y) },
    level: { value: WATER },
    clock: { value: 0 },
    pace: { value: 0 },
    ferry: { value: new Vector3() },
    drink: { value: new Color() },
    dyeLight: { value: new Color() },
    hull: { value: new Matrix4() },
    bottle: { value: new Matrix4() },
  };
  const sites = [];
  const painting=sky(root,params,valleyUrl);
  banks(root, params, sites);
  const journey = passage(root, params, lamps(root, params, sites));
  // Every fragment is clipped to this opening. Cull the entire bank,
  // including the shader-driven boat, when the player looks away.
  const aperture = new Sphere(new Vector3(), params.size.value.length() / 2);
  for (const mesh of root.children) {
    mesh.boundingSphere = aperture;
    mesh.frustumCulled = true;
  }
  journey.update(0);
  stage.add(root);

  let disposed = false;
  return {
    root,
    deliver: journey.deliver,
    recall: journey.recall,
    update(dt) {
      if (disposed) return;
      params.clock.value += dt;
      journey.update(params.clock.value);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      root.removeFromParent();
      const geometries = new Set(), materials = new Set();
      root.traverse(object => {
        if (object.isInstancedMesh) object.dispose();
        if (object.geometry) geometries.add(object.geometry);
        if (object.material) materials.add(object.material);
      });
      for (const geometry of geometries) geometry.dispose();
      for (const material of materials) material.dispose();
      painting.dispose();
      root.clear();
    },
  };
}

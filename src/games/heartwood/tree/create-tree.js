// Heartwood's tree, standing in the room where the wall was set.
// The trunk is the stand-in built to the bake's contract (shape.js) until the
// Antigravity bake arrives; a feeder root carries the light down to the soil
// joint the vines grow from; a pool of light lies on the floor round the roots.
// Each potion that reaches the soil (finale.js sets magic.junction) makes the
// tree burst with its light (pulse.js); an orb a bird brings back sinks into
// the limb as a smaller burst.
import { CatmullRomCurve3, CircleGeometry, Color, Group, Mesh, Vector3 } from '@iwsdk/core';
import { standInTrunk, rootGeometry, flowAt, TREE } from './shape.js';
import { barkMaterial, floorGlowMaterial } from './bark.js';
import { createPulse } from './pulse.js';
import { createCurtain } from './curtain.js';
import { loadBakedTrunk } from './baked.js';
import { gardenStage } from '../room-garden.js';
import { disposeTree } from '../../kit.js';

export function createTree(stage, magic, place, { soil, audio, protect, space, eye } = {}) {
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
  const mesh = new Mesh(trunk.geometry, bark);
  mesh.name = 'Trunk (stand-in)';
  body.add(mesh);
  // Keep the bark's wall-space light in step with where the wall is.
  const follow = m => () => m.uniforms.wallFromWorld.value.copy(stage.matrixWorld).invert();
  mesh.onBeforeRender = follow(bark);
  // Antigravity's baked trunk replaces the stand-in as soon as it loads.
  const baked = loadBakedTrunk();
  let bakedBark = null;
  baked.loading.then(({ geometry, maps }) => {
    if (disposed) { geometry.dispose(); return; }
    bakedBark = barkMaterial(magic, place, maps);
    mesh.geometry.dispose();
    mesh.geometry = geometry;
    mesh.material = bakedBark;
    mesh.name = 'Trunk (baked)';
    mesh.onBeforeRender = follow(bakedBark);
    protect?.(mesh);
  }).catch(e => console.warn('Heartwood is using the stand-in trunk.', e));

  // The feeder root: from the trunk's front-left, low down, to the soil joint.
  if (soil) {
    const local = soil.clone().sub(place.base).divideScalar(place.scale);
    const angle = Math.atan2(local.z, local.x);
    const start = new Vector3(.16 * Math.cos(angle), .62, .16 * Math.sin(angle));
    const curve = new CatmullRomCurve3([start,
      new Vector3(.42 * Math.cos(angle), .5, .42 * Math.sin(angle)),
      local.clone().lerp(start, .35).setY(Math.max(local.y + .06, .38)),
      local.clone().add(new Vector3(0, .015, 0))]);
    const feeder = rootGeometry(curve.getSpacedPoints(36), .085, .02,
      flowAt(.62, angle, trunk.flowScale), trunk.flowScale, 0);
    body.add(new Mesh(feeder, bark));
  }

  // Light on the floor round the roots.
  const radius = 1.9 * place.scale;
  const pool = new Mesh(new CircleGeometry(radius, 48), floorGlowMaterial(magic, radius));
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(place.base.x, place.floorY + .004, place.base.z);
  pool.renderOrder = 2;
  root.add(pool);
  protect?.(root);

  const pulse = createPulse(magic.bursts.value, magic.afterglow.value);
  const curtain = createCurtain(root, magic, space, eye, place);
  const canopy = place.toWall(new Vector3(0, 2.3, -.2));
  const tint = new Color();
  let lastJunction = magic.junction.value.w;

  function burst(rgb, strength, at = place.heart) {
    pulse.trigger(rgb, magic.time.value, strength);
    audio?.treeSurge?.(at, canopy, strength);
  }

  return {
    root, place, anchors: trunk.anchors,
    burst(hex, strength = 1) { burst(tint.setHex(hex), strength); },
    // The bird's orb sinks into the limb: a smaller burst in its colour.
    deliver(hex) { burst(tint.setHex(hex), .5); },
    recall() {},
    surge: () => pulse.surge(magic.time.value),
    setLevel(level) { curtain.setStage(gardenStage(level)); },
    grow: k => curtain.jump(k),
    update(dt) {
      if (disposed) return;
      // A potion reached the soil joint: the tree drinks it.
      const j = magic.junction.value;
      if (j.w !== lastJunction) {
        lastJunction = j.w;
        if (j.w > 0) burst({ r: j.x, g: j.y, b: j.z }, 1);
      }
      pulse.update(dt);
      curtain.update(dt, pulse.surge(magic.time.value));
    },
    dispose() {
      disposed = true;
      curtain.dispose();
      baked.dispose();
      bakedBark?.dispose();
      disposeTree(root);
      root.removeFromParent();
    },
  };
}

export { TREE };

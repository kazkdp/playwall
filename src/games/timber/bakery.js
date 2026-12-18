import { AssetManager } from '@iwsdk/core';
import { BoxGeometry, MeshBasicMaterial, SRGBColorSpace } from 'three';
import manifest from './assets/manifest.json' with { type: 'json' };
import { windowed } from './art.js';

// The manager owns the atlas images, source materials and vertex buffers for
// the entire XR session. Only the wrappers below belong to an individual game.
export function loadBakery(manager = AssetManager) {
  return Promise.all([
    manager.loadGLTF(new URL('./assets/TimberHeroKit.glb', import.meta.url).href, 'timber-hero'),
    manager.loadGLTF(new URL('./assets/QuarryPlinth.glb', import.meta.url).href, 'timber-plinth'),
    manager.loadTexture(new URL('./assets/sky-arc.webp', import.meta.url).href, 'timber-sky'),
  ]);
}

export function bindBakery(assets) {
  const borrowed = new Set(), nodes = {};
  let sky = null;
  if (assets) {
    const [kit, plinth, painting] = assets;
    for (const [source, ids] of [
      [kit, ['WreckingBall', 'ResetBell', 'BrikkinBody', 'BrikkinHat']],
      [plinth, ['QuarryPlinth']],
    ]) {
      for (const id of ids) {
        const node = source.scene.getObjectByName(id);
        if (!node?.isMesh || !node.material.map) {
          const contract = new URL('./assets/manifest.json?no-inline', import.meta.url);
          throw new Error('Missing baked TIMBER! mesh or atlas: ' + id + ' in ' + contract.href);
        }
        nodes[id] = node;
        borrowed.add(node.geometry);
      }
    }
    sky = painting.clone();
    sky.colorSpace = SRGBColorSpace;
    sky.needsUpdate = true;
  }
  function part(id, recessed = false) {
    let geometry, material;
    if (assets) {
      const source = nodes[id];
      geometry = source.geometry;
      material = source.material.clone();
      material.toneMapped = false;
    } else {
      // Node has no image decoder. Bounds proxies keep lifecycle tests synchronous.
      const bounds = manifest.assets.TimberHeroKit.nodes[id] ?? manifest.assets.QuarryPlinth.nodes[id];
      const { min, size } = bounds;
      geometry = new BoxGeometry(...size).translate(...min.map((v, i) => v + size[i] / 2));
      material = new MeshBasicMaterial();
    }
    return { geometry, material: recessed ? windowed(material) : material };
  }
  return { part, borrowed, sky, horizon: manifest.sky.horizonHeightRatio };
}

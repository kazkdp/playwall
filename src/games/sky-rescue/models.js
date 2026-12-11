// Sky Rescue's four Meshy GLB props (blimp, biplane, ally hot air balloon, firework box).
// Loaded once per game open with three's GLTFLoader on the main thread (the GLBs use
// EXT_texture_webp; worker decoding is avoided). Each model gives a single merged geometry
// (node transform baked in) and its base-colour texture. Owners clone nothing: meshes share
// the geometry and make their own materials. disposeModels() frees everything on exit.
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import blimpUrl from './assets/jelly_blimp.glb?url';
import biplaneUrl from './assets/windup_biplane.glb?url';
import allyUrl from './assets/ally_hot_air_balloon.glb?url';
import fireboxUrl from './assets/firework_box.glb?url';

const URLS = { blimp: blimpUrl, biplane: biplaneUrl, ally: allyUrl, firebox: fireboxUrl };

function firstMesh(scene) {
  let found = null;
  scene.updateMatrixWorld(true);
  scene.traverse(o => { if (!found && o.isMesh) found = o; });
  return found;
}

export function loadSkyModels() {
  const loader = new GLTFLoader();
  const out = {};
  let disposed = false;
  const ready = Promise.allSettled(Object.entries(URLS).map(([key, url]) =>
    loader.loadAsync(url).then((gltf) => {
      const mesh = firstMesh(gltf.scene);
      if (!mesh) return;
      const geometry = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
      const map = mesh.material?.map ?? null;
      mesh.geometry.dispose();
      if (disposed) { geometry.dispose(); map?.dispose(); return; }
      out[key] = { geometry, map };
    }),
  )).then(() => out);
  return {
    models: out,
    ready,
    dispose() {
      disposed = true;
      for (const k of Object.keys(out)) {
        out[k].geometry.dispose();
        out[k].map?.dispose();
        delete out[k];
      }
    },
  };
}

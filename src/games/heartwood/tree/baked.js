// The baked trunk from Antigravity (2026-12-17, brief:
// docs/briefs/heartwood-trunk.md, source in its zip): 58,000 triangles, UV0,
// COLOR_0 flow/part/branch, and albedo / normal / mask maps (stored as WebP).
// Loaded on the main thread from Vite ?url imports (Quest rule). The stand-in
// shows until this arrives, and stays if it can't load.
import { AssetManager, TextureLoader, SRGBColorSpace, NoColorSpace } from '@iwsdk/core';
import trunkUrl from '../art/trunk.glb?url';
import albedoUrl from '../art/trunk_albedo.webp?url';
import normalUrl from '../art/trunk_normal.webp?url';
import maskUrl from '../art/trunk_mask.webp?url';

export function loadBakedTrunk() {
  const assets = AssetManager.createGLTFLoadTransaction();
  const textures = new TextureLoader();
  const map = (url, srgb) => textures.loadAsync(url).then(t => {
    t.flipY = false;                       // glTF UVs
    t.colorSpace = srgb ? SRGBColorSpace : NoColorSpace;
    t.anisotropy = 4;
    t.needsUpdate = true;
    return t;
  });
  const loading = Promise.all([
    assets.stage(trunkUrl, 'heartwood-trunk'),
    map(albedoUrl, true), map(normalUrl, false), map(maskUrl, false),
  ]).then(([{ gltf }, albedo, normal, mask]) => {
    let mesh = null;
    gltf.scene.traverse(o => { if (o.isMesh && !mesh) mesh = o; });
    const geo = mesh?.geometry;
    if (!geo?.attributes.uv || !geo.attributes.color || !geo.attributes.normal) throw new Error('trunk.glb is missing uv, colour or normals');
    return { geometry: geo.clone(), maps: { albedo, normal, mask } };
  });
  return {
    loading,
    // The SDK owns the loaded file until the game leaves.
    dispose() { loading.then(({ maps }) => { for (const t of Object.values(maps)) t.dispose(); }, () => {}).finally(() => assets.rollback()); },
  };
}

// Slingshot Smash: the Hybrid Fort Kit at runtime.
// - Loads the 10 kit GLBs (the gem star targets are procedural, gems.js) (main-thread GLTFLoader, Vite ?url imports, embedded 512 px WebP) and the two
//   seamless block textures (wood / stone albedo + normal maps made from them).
// - Builds the fort materials (fort-render.js shading: key/fill, lantern light, rim, edge AO, cracks,
//   glossy ice) with a stencilled portal copy and an unclipped room copy of each.
// - Builds procedural block geometry: chamfered boxes at metric UV scale (wood grain along each
//   plank's longest axis), fixed-width forged brackets near each end of a wood beam (never stretched),
//   heavier bevels for stone, and an aEdge attribute for the contact AO bands.
// The layers exist from the start (empty geometry); the models drop in when they arrive, and `ready`
// tells PlayWall's warm-up when everything is there.
import {
  BufferGeometry, Float32BufferAttribute, MeshStandardMaterial, SRGBColorSpace, NoColorSpace,
  RepeatWrapping, TextureLoader, Matrix4, Color,
} from '@iwsdk/core';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { createChamferBoxGeometry, finishBlockColors, addIronStraps } from './materials.js';
import { KIT, GEM } from './fort-config.js';
import { createGemGeometry, createCrystalMaterial } from './gems.js';
import { fortShading, createBatchLayer, createPropLayer } from './fort-render.js';

const KIT_URLS = import.meta.glob('./assets/fort-kit/*.glb', { eager: true, query: '?url', import: 'default' });
const TEX_URLS = import.meta.glob('./assets/fort-kit/*.webp', { eager: true, query: '?url', import: 'default' });

/** Metres per texture tile on blocks. */
export const WOOD_TILE = 0.40;
export const STONE_TILE = 0.48;

function hash(n) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }

/** Add aEdge = (distance to the block's bottom, distance to its top) per vertex, in metres. */
export function addEdgeAttribute(geo) {
  const pos = geo.attributes.position;
  geo.computeBoundingBox();
  const y0 = geo.boundingBox.min.y; const y1 = geo.boundingBox.max.y;
  const arr = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    arr[i * 2] = y - y0;
    arr[i * 2 + 1] = y1 - y;
  }
  geo.setAttribute('aEdge', new Float32BufferAttribute(arr, 2));
  return geo;
}

export function createFortKit({ parent, applyStencil, uniforms, renderOrder = 0 }) {
  const textures = [];
  const materials = [];
  const geometries = [];
  let disposed = false;

  // ---- textures (wood planks run along u in the art: rotate a quarter turn so the grain follows v,
  // which the block UVs put along each plank's longest axis) ----
  const texLoader = new TextureLoader();
  function tex(name, color) {
    const url = TEX_URLS[`./assets/fort-kit/${name}.webp`];
    if (!url || typeof document === 'undefined') return null;
    const t = texLoader.load(url, () => { texLoaded++; }, undefined, () => { texLoaded++; });
    t.colorSpace = color ? SRGBColorSpace : NoColorSpace;
    t.wrapS = RepeatWrapping; t.wrapT = RepeatWrapping;
    t.anisotropy = 8;
    textures.push(t);
    return t;
  }
  let texLoaded = 0;
  const woodMap = tex('wood_albedo', true);
  const woodNormal = tex('wood_normal', false);
  const stoneMap = tex('stone_albedo', true);
  const stoneNormal = tex('stone_normal', false);
  for (const t of [woodMap, woodNormal]) if (t) { t.center.set(0.5, 0.5); t.rotation = Math.PI / 2; }
  const texCount = [woodMap, woodNormal, stoneMap, stoneNormal].filter(Boolean).length;

  // ---- block materials: one shared program for wood and stone ----
  function pair(mat) {
    const room = mat;
    const portal = applyStencil(mat.clone());
    portal.onBeforeCompile = room.onBeforeCompile;
    portal.customProgramCacheKey = room.customProgramCacheKey;
    materials.push(room, portal);
    return { room, portal };
  }
  const blockMat = (map, normalMap, rough, crack) => pair(fortShading(new MeshStandardMaterial({
    color: 0xffffff, map, normalMap, roughness: rough, metalness: 0.0, vertexColors: true,
    emissive: new Color(0xebe4d8), emissiveIntensity: 0.03,
  }), uniforms, { edgeAO: true, crack, rim: 0.13 }));
  const wood = blockMat(woodMap, woodNormal, 0.78, 0x3a2414);
  const stone = blockMat(stoneMap, stoneNormal, 0.9, 0x2a241e);
  wood.portal.name = 'wood'; wood.room.name = 'wood-room'; stone.portal.name = 'stone'; stone.room.name = 'stone-room';
  if (woodNormal) { wood.room.normalScale.set(0.55, 0.55); wood.portal.normalScale.set(0.55, 0.55); }
  if (stoneNormal) { stone.room.normalScale.set(0.75, 0.75); stone.portal.normalScale.set(0.75, 0.75); }

  const woodLayer = createBatchLayer({ parent, portalMat: wood.portal, roomMat: wood.room, renderOrder });
  const stoneLayer = createBatchLayer({ parent, portalMat: stone.portal, roomMat: stone.room, renderOrder });
  // glacial ice blocks (any size, like wood and stone): glossy blue crystal with snow on the top faces
  // (vertex colours; the ice shading keeps the snow matte and the crystal wet)
  const ice = pair(fortShading(new MeshStandardMaterial({
    color: 0xffffff, roughness: 0.14, metalness: 0.0, vertexColors: true,
    emissive: new Color(0x9fd6f2), emissiveIntensity: 0.1,
  }), uniforms, { edgeAO: true, ice: true, rim: 0.3 }));
  ice.portal.name = 'ice'; ice.room.name = 'ice-room';
  const iceLayer = createBatchLayer({ parent, portalMat: ice.portal, roomMat: ice.room, renderOrder });
  const layers = { wood: woodLayer, stone: stoneLayer, ice: iceLayer };

  // ---- kit prop materials + layers (geometry arrives with the GLB) ----
  const propOpts = {
    roof: { rough: 0.82, rim: 0.12 },
    battlement: { rough: 0.9, rim: 0.12 },
    spire: { rough: 0.7, rim: 0.14 },
    firework: { rough: 0.55, rim: 0.16 },
    lantern: { rough: 0.38, rim: 0.18, metal: 0.35, glow: true },
    bell: { rough: 0.32, rim: 0.2, metal: 0.55 },
    windmill: { rough: 0.8, rim: 0.12 },
    sail: { rough: 0.85, rim: 0.12, sail: true },
    // the targets: a glowing star-cut crystal (procedural, gems.js crystal shader)
    gem: { rough: 0.2, rim: 0.55, metal: 0.35, key: 0.5, color: GEM.color, emissive: GEM.glow, glowK: 0.9 },
  };
  const placeholder = new BufferGeometry();
  placeholder.setAttribute('position', new Float32BufferAttribute(new Float32Array(9), 3));
  placeholder.setAttribute('normal', new Float32BufferAttribute(new Float32Array(9), 3));
  placeholder.setAttribute('uv', new Float32BufferAttribute(new Float32Array(6), 2));
  geometries.push(placeholder);
  const props = {};
  const propMats = {};
  for (const kind of Object.keys(KIT)) {
    const o = propOpts[kind];
    if (!o) continue;
    // the gem star: its own self-lit crystal shader (gems.js), one time uniform shared by both copies
    let m;
    if (kind === 'gem') {
      m = pair(createCrystalMaterial());
      m.portal.uniforms = m.room.uniforms;
    } else m = pair(fortShading(new MeshStandardMaterial({
      color: o.color ?? 0xffffff, roughness: o.rough, metalness: o.metal ?? 0,
      emissive: new Color(o.emissive ?? 0xebe4d8), emissiveIntensity: o.glowK ?? 0.03,
    }), uniforms, { rim: o.rim, glow: Boolean(o.glow), ice: Boolean(o.ice), key: o.key ?? 1, sail: Boolean(o.sail) }));
    propMats[kind] = m;
    props[kind] = createPropLayer({
      parent, geometry: placeholder, portalMat: m.portal, roomMat: m.room,
      capacity: kind === 'lantern' || kind === 'bell' ? 4 : 12, renderOrder,
    });
    props[kind].portal.name = `fort-${kind}`; props[kind].room.name = `fort-${kind}-room`;
  }

  // ---- chunks: a broken wood / stone block splits into a few pieces that tumble (chunks.js). One small
  // chamfered cube per material (no iron straps), scaled per chunk; no crack overlay. ----
  for (const kind of ['wood', 'stone']) {
    const isWood = kind === 'wood';
    const m = blockMat(isWood ? woodMap : stoneMap, isWood ? woodNormal : stoneNormal, isWood ? 0.8 : 0.92, null);
    const g = createChamferBoxGeometry(0.1, 0.1, 0.1, 0.011, 1, 1 / (isWood ? WOOD_TILE : STONE_TILE), isWood);
    finishBlockColors(g, isWood ? 3.1 : 5.7, kind);
    addEdgeAttribute(g);
    g.computeBoundingSphere();
    geometries.push(g);
    const key = isWood ? 'chunkWood' : 'chunkStone';
    props[key] = createPropLayer({ parent, geometry: g, portalMat: m.portal, roomMat: m.room, capacity: 36, renderOrder });
    props[key].portal.name = `fort-${key}`; props[key].room.name = `fort-${key}-room`;
  }

  // ---- load the models ----
  const loaded = {};
  let modelsLoaded = 0;
  let modelsFailed = 0;
  const onLoadFns = [];
  const kinds = Object.keys(KIT).filter(k => KIT[k].file);
  // the gem star is procedural: its geometry is there from the start
  const gemGeo = createGemGeometry();
  geometries.push(gemGeo);
  props.gem.portal.geometry = gemGeo;
  props.gem.room.geometry = gemGeo;
  if (typeof document !== 'undefined') {
    const loader = new GLTFLoader();
    for (const kind of kinds) {
      const url = KIT_URLS[`./assets/fort-kit/${KIT[kind].file}.glb`];
      if (!url) { modelsFailed++; continue; }
      loader.load(url, (gltf) => {
        let src = null;
        gltf.scene.traverse(o => { if (o.isMesh && !src) src = o; });
        const res = [];
        gltf.scene.traverse(o => {
          if (!o.isMesh) return;
          if (o !== src) res.push(o.geometry);
          for (const mm of [].concat(o.material)) { res.push(mm); }
        });
        for (const r of res) r.dispose();
        if (disposed || !src) { src?.geometry?.dispose(); src?.material?.map?.dispose(); return; }
        const geo = src.geometry;
        geometries.push(geo);
        const map = src.material?.map ?? null;
        if (map) { map.colorSpace = SRGBColorSpace; map.anisotropy = 4; textures.push(map); }
        for (const m of [propMats[kind].room, propMats[kind].portal]) { m.map = map; m.needsUpdate = true; }
        props[kind].portal.geometry = geo;
        props[kind].room.geometry = geo;
        loaded[kind] = { geometry: geo, map };
        modelsLoaded++;
        for (const fn of onLoadFns) fn(kind, loaded[kind]);
      }, undefined, (err) => {
        console.warn(`Slingshot Smash: kit model ${kind} failed to load`, err);
        modelsFailed++;
      });
    }
  }

  // ---- procedural block geometry (cached by size; tinted per instance) ----
  const blockGeoCache = new Map();
  function blockGeometry(material, w, h, d) {
    const key = `${material}_${w.toFixed(4)}_${h.toFixed(4)}_${d.toFixed(4)}`;
    let g = blockGeoCache.get(key);
    if (g) return g;
    const isWood = material === 'wood';
    const isIce = material === 'ice';
    const bevel = Math.min(w, h, d) * (isWood ? 0.1 : (isIce ? 0.18 : 0.15));
    g = createChamferBoxGeometry(w, h, d, bevel, 2, 1 / (isWood ? WOOD_TILE : STONE_TILE), isWood);
    if (isIce) iceColors(g, w * 13 + h * 7 + d * 3);
    else finishBlockColors(g, w * 17 + h * 29 + d * 7, isWood ? 'wood' : 'stone');
    if (isWood) g = addIronStraps(g, w, h, d);
    addEdgeAttribute(g);
    g.computeBoundingSphere();
    blockGeoCache.set(key, g);
    return g;
  }

  /** Ice: a snow cap on the top faces, clear blue crystal on the sides, deeper blue towards the bottom. */
  function iceColors(g, seed) {
    const col = g.attributes.color; const nor = g.attributes.normal; const pos = g.attributes.position;
    if (!col) return;
    g.computeBoundingBox();
    const y0 = g.boundingBox.min.y; const span = Math.max(1e-4, g.boundingBox.max.y - y0);
    const tint = 0.96 + hash(seed) * 0.08;
    for (let i = 0; i < col.count; i++) {
      const up = nor.getY(i);
      const t = (pos.getY(i) - y0) / span;
      if (up > 0.6) { col.setXYZ(i, 0.97, 0.98, 1.0); continue; }
      const k = 0.78 + 0.22 * t;
      col.setXYZ(i, 0.55 * k * tint, 0.82 * k, 1.0 * Math.min(1, k + 0.12));
    }
    col.needsUpdate = true;
  }

  /** ±6% tone with a warm or cool lean per block (instance colour, zero extra draw calls). */
  function blockTint(seed, out = new Color()) {
    const tone = 1 + (hash(seed) - 0.5) * 0.12;
    const warm = hash(seed + 3.7) - 0.5;
    return out.setRGB(tone * (1 + warm * 0.08), tone, tone * (1 - warm * 0.1));
  }

  function onModel(fn) {
    onLoadFns.push(fn);
    for (const k of Object.keys(loaded)) fn(k, loaded[k]);
  }

  function dispose() {
    disposed = true;
    woodLayer.clear(); stoneLayer.clear(); iceLayer.clear();
    for (const k of Object.keys(props)) props[k].dispose();
    for (const g of blockGeoCache.values()) g.dispose();
    blockGeoCache.clear();
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
    for (const t of textures) t.dispose();
  }

  return {
    wood, stone, ice, woodLayer, stoneLayer, iceLayer, layers, props, propMats,
    blockGeometry, blockTint, onModel,
    /** copy every piece's physics proxy into the batches and instance layers (once a frame) */
    sync() {
      woodLayer.sync(); stoneLayer.sync(); iceLayer.sync();
      for (const k of Object.keys(props)) props[k].sync();
    },
    /** draw calls this fort costs right now */
    get drawCalls() {
      let n = 0;
      for (const L of [woodLayer, stoneLayer, iceLayer]) n += L.meshes.filter(m => m.visible).length;
      for (const k of Object.keys(props)) n += [props[k].portal, props[k].room].filter(m => m && m.visible && m.count > 0).length;
      return n;
    },
    /** every model and texture has arrived (or failed) */
    get ready() { return (modelsLoaded + modelsFailed >= kinds.length || typeof document === 'undefined') && texLoaded >= texCount; },
    get materials() { return materials.slice(); },
    get loadedKinds() { return Object.keys(loaded); },
    dispose,
  };
}

/** Local offset from a kit piece's collider centre to its model origin (bottom centre). */
export function kitOffset(halfHeight, out = new Matrix4()) {
  return out.makeTranslation(0, -halfHeight, 0);
}

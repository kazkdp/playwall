// The two bakes have different UV islands. Load only the closest wall width.
import { AssetManager, Float32BufferAttribute, Mesh, Vector3 } from '@iwsdk/core';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { shapeHeartwood } from './heartwood.js';
import { heartSeat } from './room-garden.js';
import { boughY, trunkRadius } from './tree-shape.js';
import compactUrl from './art/elderbloom-compact.glb?url';
import wideUrl from './art/elderbloom-wide.glb?url';

const compact = { url: compactUrl, width: 1.10, height: 0.66 };
const wide = { url: wideUrl, width: 1.85, height: 1.30 };

// Both GLBs are in wall metres, with identity transforms and one shared atlas.
// Fit the trunk and openings separately, using the same warp on both sides of
// every join. Depth stays in metres so the rack keeps its clearance.
function fitTree(scene, source, w, h, sockets) {
  const parts = scene.children;
  const bark = parts[0]?.material;
  const joined=parts.some(p=>p.name==='Heartwood');
  if (parts.length !== 7 || !joined || !bark?.map || !bark.normalMap || !bark.roughnessMap ||
      !parts.every(p => p.isMesh && p.material === bark)) {
    throw new Error('Incomplete Elderbloom wood or texture atlas');
  }
  const geometry = mergeGeometries(parts.map(p => p.geometry));
  const { position, normal } = geometry.attributes;
  const r0 = trunkRadius(source.width), r = trunkRadius(w);
  const trunkScale = r / r0;
  const windowScale = (w / 2 - r) / (source.width / 2 - r0);
  const shade = new Float32BufferAttribute(new Float32Array(position.count * 3), 3);
  const n = new Vector3();
  // These are physical sockets in the two existing Woodland GLBs.
  // The target follows PlayWall. Do not re-evaluate the source at runtime.
  const oldSeat=source===compact ? [-.2706,-.274,.17] : [-.289,-.5226,.17];
  const seat=heartSeat(w,h);
  let i = 0;
  for (const part of parts) {
    const bough = part.name.startsWith('Jewel'), heart=part.name==='Heartwood';
    const hollow = part.name.startsWith('Hollow');
    const sy = bough ? 1 : h / source.height;
    const first=i, end=i+part.geometry.attributes.position.count;
    for (; i < end; i++) {
      const x = position.getX(i), y = position.getY(i);
      const centre = Math.abs(x) <= r0;
      const sx = centre ? trunkScale : windowScale;
      const px = centre ? x * sx : Math.sign(x) * (r + (Math.abs(x) - r0) * sx);
      // Preserve the chain attachment line and branch thickness at any height.
      const py = bough ? y - boughY(x, source.width, source.height) + boughY(px, w, h) : y * sy;
      // The root weld follows the trunk fit. The rim stays in real metres
      // around the fixed nectar seat. Transform normals with the same blend.
      const t=heart ? Math.min(1,Math.max(0,(position.getZ(i)-.020)/.070)) : 0;
      const rigid=t*t*(3-2*t), slope=6*t*(1-t)/.070;
      const dx=x+seat[0]-oldSeat[0]-px, dy=y+seat[1]-oldSeat[1]-py;
      position.setXY(i, px+rigid*dx, py+rigid*dy);
      // The lanterns sit close to the bark. Reserve the brightest values for
      // glass and grade the recess by depth without affecting the valley.
      const depth = Math.max(0, -position.getZ(i));
      // Bake soft contact under the planted sockets at fit time.
      let contact = 0;
      if (!hollow && !bough && !heart && depth < .03) for (const socket of sockets) {
        const dx = px-socket.x, dy = py-socket.y+.008, radius = socket.size*.46;
        contact = Math.max(contact, 1-(dx*dx+dy*dy)/(radius*radius));
      }
      const light = hollow ? .49 - 1.9 * depth : .46*(1-.48*contact*contact);
      shade.setXYZ(i, light*(hollow ? 1 : .92), light, light*1.04);
      n.fromBufferAttribute(normal, i);
      n.x/=sx+rigid*(1-sx);
      n.y/=sy+rigid*(1-sy);
      n.z-=slope*(n.x*dx+n.y*dy);
      n.normalize();
      normal.setXYZ(i, n.x, n.y, n.z);
    }
    if(heart) shapeHeartwood(position,normal,first,end,seat);
  }
  geometry.setAttribute('color', shade);
  const mesh = new Mesh(geometry, bark.clone());
  mesh.material.vertexColors = true;
  mesh.material.defines.LIVING_BARK = 1;
  mesh.name = 'Elderbloom';
  mesh.userData.heartJoined=joined;
  return mesh;
}

// Sink the outer root locally so it cradles the socket instead of
// protruding through it. Fit both the baked and the procedural tree.
function seatSocket(mesh,home) {
  const p=mesh.geometry.attributes.position;
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i), y=p.getY(i), z=p.getZ(i);
    if(x<home.x-.20 || Math.abs(y-home.y)>.235 || z<-.05) continue;
    const d=Math.hypot(Math.max(0,home.x-x-.043),Math.max(0,Math.abs(y-home.y)-.073));
    const u=Math.min(1,Math.max(0,(.15-d)/.098));
    const press=u*u*(3-2*u);
    p.setZ(i,z-.71*(z+.05)*press);
  }
  mesh.geometry.computeBoundingSphere();
}

export function mountTree(wall, w, h, fallback, lighting, sockets, home, seatVines) {
  const source = w < (compact.width + wide.width) / 2 ? compact : wide;
  // The SDK owns the source textures for this visit. Keep them out of its
  // permanent cache, and detach the merged mesh before PlayWall frees the wall.
  const assets = AssetManager.createGLTFLoadTransaction();
  let tree, disposed = false;
  function showFallback() {
    if (disposed || tree) return;
    tree = fallback();
    seatSocket(tree,home);
    wall.add(tree);
  }
  // Keep the existing playable frame available if a download stalls during prewarm.
  const timer = setTimeout(showFallback, 2700);
  const loading = assets.stage(source.url, 'elderbloom').then(({ gltf }) => {
    if (disposed) return;
    const model = fitTree(gltf.scene, source, w, h, sockets);
    seatSocket(model,home);
    seatVines(model.geometry);
    lighting?.wood(model.material);
    if (tree) detach();
    tree = model;
    if(lighting) lighting.params.heartJoined.value=Number(model.userData.heartJoined);
    wall.add(tree);
  }).catch(error => {
    if (disposed) return;
    console.warn('Potion Pour is using the procedural tree', error);
    showFallback();
  }).finally(() => clearTimeout(timer));

  function detach() {
    tree.removeFromParent();
    tree.geometry.dispose();
    tree.material.dispose();
  }
  return {
    get ready() { return !!tree; },
    dispose() {
      disposed = true;
      clearTimeout(timer);
      if (tree) detach();
      // A pending stage must settle before rollback can free its resources.
      loading.then(() => assets.rollback());
    },
  };
}

// Usage (not part of the build): in a scratch folder, npm i @gltf-transform/core@4 @gltf-transform/functions@4 @gltf-transform/extensions@4 meshoptimizer,
// then node kiln-lods.mjs body-in.glb body-out.glb 0.12   (adds "mid" 35% and "lite" meshes)
// Add a low-poly copy of the body (node "lite") for the tiny ones in the jar; shares material/textures.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { simplifyPrimitive, weld } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
const [src, dst, ratio] = process.argv.slice(2);
await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(src);
const root = doc.getRoot();
const mesh = root.listMeshes()[0]; mesh.setName('body');
root.listNodes()[0].setName('body');
const prim = mesh.listPrimitives()[0];
await doc.transform(weld({}));
for (const [name, r] of [['mid', 0.35], ['lite', +ratio]]) {
  const lp = prim.clone();
  lp.setAttribute('TANGENT', null);
  simplifyPrimitive(lp, { simplifier: MeshoptSimplifier, ratio: r, error: 0.01 });
  root.listScenes()[0].addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(lp)));
  console.log(name, lp.getIndices().getCount() / 3, 'tris');
}
console.log('body', prim.getIndices().getCount() / 3);
await io.write(dst, doc);

// The end of a game (Kas 2026-12-23, before Carnival multiplies switching):
// everything it drew with is freed, except what others still use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Group, InstancedMesh, Mesh, PlaneGeometry, MeshStandardMaterial, ShaderMaterial, Texture } from '@iwsdk/core';
import { disposeGame } from '../src/games/kit.js';

test('disposeGame frees every picture and instance buffer, but not shared or render-target pictures', () => {
  const gone = [], watch = (o, name) => { o.addEventListener('dispose', () => gone.push(name)); return o; };
  const map = watch(new Texture(), 'map'), normal = watch(new Texture(), 'normal'), uni = watch(new Texture(), 'uniform'), listed = watch(new Texture(), 'listed');
  const shared = watch(new Texture(), 'shared'); shared.userData.shared = true;
  const target = watch(new Texture(), 'target'); target.isRenderTargetTexture = true;
  const root = new Group();
  root.add(
    new Mesh(watch(new PlaneGeometry(1, 1), 'geometry'), watch(new MeshStandardMaterial({ map, normalMap: normal, alphaMap: shared, envMap: target }), 'material')),
    watch(new InstancedMesh(new PlaneGeometry(1, 1), new ShaderMaterial({ uniforms: { a: { value: uni }, b: { value: [listed, null] }, c: { value: 1 } } }), 2), 'instances'),
  );
  disposeGame(root);
  for (const name of ['map', 'normal', 'uniform', 'listed', 'geometry', 'material', 'instances']) assert.ok(gone.includes(name), `${name} freed`);
  assert.ok(!gone.includes('shared') && !gone.includes('target'));
});

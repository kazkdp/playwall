// Kas 2026-12-08: games start from the wall by touch only. A far ray pinch
// (Quest's distance pointing) must not launch a game, so the hub's portal
// entities get PokeInteractable and never RayInteractable.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('hub portals are poke-only (no ray launch)', () => {
  const src = readFileSync(new URL('../src/play/play-system.js', import.meta.url), 'utf8');
  const line = src.split('\n').find(l => l.includes('this.world.createTransformEntity(p.volume'));
  assert.ok(line, 'portal entity line found');
  assert.match(line, /PokeInteractable/);
  assert.doesNotMatch(line, /RayInteractable/);
});

// Kas 2026-12-21: Snack Smash opened when reaching for the portals next to it.
// The SDK's poke tests every child of the press target (and an InstancedMesh
// by its raw, unscaled geometry), so a portal's preview must never be pressable.
test('only the portal hex is pressable, not its preview', () => {
  const src = readFileSync(new URL('../src/play/glass-wall.js', import.meta.url), 'utf8');
  assert.match(src, /volume\.intersectChildren = false/);
});

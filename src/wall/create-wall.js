import { Group, Mesh, BoxGeometry, CylinderGeometry, MeshBasicMaterial } from 'three';
import { WALL, validateWall } from '../core/config.js';

// A visual diagnostic only. No grabbing, snapping, or interaction in this version.
export function createWall(config = WALL) {
  if (!validateWall(config)) throw new Error('Invalid wall dimensions');
  const root = new Group();
  root.name = 'PlayWall diagnostic';
  root.position.set(0, config.centerY, -config.distance);
  const panel = new Mesh(new BoxGeometry(config.width, config.height, config.depth), new MeshBasicMaterial({ color: 0x233952 }));
  root.add(panel);
  const radius = Math.min(config.width / 13, config.height / 8);
  const geometry = new CylinderGeometry(radius * 0.92, radius * 0.92, 0.024, 6);
  const colors = [0x4ea9d2, 0x65c6ab, 0xb3a1e5, 0xf1bd65, 0xe8849c];
  const materials = colors.map(color => new MeshBasicMaterial({ color }));
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 5; col++) {
      const tile = new Mesh(geometry, materials[(row + col) % materials.length]);
      tile.rotation.x = Math.PI / 2;
      tile.position.set((col - 2 + (row % 2) * 0.5) * Math.sqrt(3) * radius, (1 - row) * 1.5 * radius, config.depth / 2 + 0.014);
      root.add(tile);
    }
  }
  return root;
}

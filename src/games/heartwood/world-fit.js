// Courier perches and flights in wall metres (+Y up, +Z toward the player).
import { Vector3 } from 'three';
import { BAKED, placeTree } from './tree/shape.js';

const BERTH = 3.9, BERTH_X = 1.54;

export function worldFit(w, h, place = placeTree()) {
  const depth = Math.min(.64, .31 * w);
  const width = .222 * w * (1 + BERTH * depth / 1.28) / BERTH_X;
  const height = Math.min(1.12 * width, .50 * h);
  const level = -.475 * h / height;
  const hole = new Vector3(BERTH_X * width, (level + .199) * height, -BERTH * depth);
  // Perch on top of the right limb, half way out; roost high in its leaves.
  const perch = place.toWall(BAKED.LimbMid[1].clone().add(new Vector3(0, .13, 0)));
  const roost = place.toWall(BAKED.LimbTip[1].clone().add(new Vector3(-.15, .12, -.2)));
  const anchors = {
    rightFlight: [.33 * w, .15 * h, -.086],
    leftFlight: [-.136 * w, .20 * h, .52 * hole.z - .09],
  };
  // The courier swings round the trunk's right side, never through it.
  const passX = Math.max(.334 * w, .56 * place.scale);
  // Life size: the carried orb keeps its size all the way to the perch.
  return { roost, anchors, passX, destination: { perch, cargoScale: 1 } };
}

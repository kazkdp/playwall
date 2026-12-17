// Fixed points the canopy, stalk and courier share, in wall metres (+Y up,
// +Z toward the player). The soil joint and the plant were tuned on these
// numbers, so they stay. Heartwood moves the courier's roost and perch into
// the tree: the bird waits in the canopy high in the limbs and brings each orb
// back to the right-hand limb, where it sinks into the bark.
import { Vector3 } from 'three';
import { BAKED, placeTree } from './tree/shape.js';

const BERTH = 3.9, BERTH_X = 1.54;

export const shelfDepth = w => Math.min(.77, .43 * w);
export const shelfRise = (w, h) => Math.min(.155, .103 * w, .139 * h);
export function ground(x, t) {
  const { sin, cos } = Math;
  return (.12 + .86 * t + .23 * sin(5 * t + 8 * x) * t + .32 * cos(13 * x - 7 * t) * t * t
    + .14 * sin(29 * x + 9 * t) * t * t + .42 * Math.abs(x) * t);
}
// Where both climbing vines and the receiving stalk root.
export function soilPoint(w, h) {
  const x = -.285, t = .37;
  return new Vector3(w * x, -.5 * h + shelfRise(w, h) * ground(x, t) + .008, -t * shelfDepth(w));
}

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

// Fixed points the canopy, stalk and courier share with the world behind
// the hole, in wall metres (+Y up, +Z toward the player). These numbers
// came from Potion Pour's first world and the plant, stalk and courier
// routes are tuned and tested against them, so the giant tree crown keeps
// them: the soil joint becomes a moss pad on the great limb, the perch a
// twig on a side branch and the roost the near right foliage.
import { Vector3 } from 'three';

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

export function worldFit(w, h) {
  const depth = Math.min(.64, .31 * w);
  const width = .222 * w * (1 + BERTH * depth / 1.28) / BERTH_X;
  const height = Math.min(1.12 * width, .50 * h);
  const level = -.475 * h / height;
  const perch = new Vector3(BERTH_X * width, (level + .199) * height, -BERTH * depth);
  // The courier comes out of the near right foliage only when summoned.
  const roost = new Vector3(.41 * w, .26 * h, 1.55 * perch.z);
  const anchors = {
    rightFlight: [.33 * w, .15 * h, -.086],
    leftFlight: [-.136 * w, .20 * h, .52 * perch.z - .09],
  };
  // Life size: the carried orb keeps its size all the way to the perch.
  return { roost, anchors, destination: { perch, cargoScale: 1 } };
}

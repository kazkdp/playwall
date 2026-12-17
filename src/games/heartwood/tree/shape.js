// Heartwood's tree: the contract the baked trunk follows
// (docs/briefs/heartwood-trunk.md) and a stand-in trunk built in code to
// that same contract, so the bake drops straight in.
// Model space: metres, +Y up, floor at y = 0, the heart faces +Z, trunk axis
// at the origin. Vertex colour: R flow (surface distance from the heart's
// mouth, 0..1), G part (0 trunk, .5 roots, 1 limbs), B branch ((i+1)/16).
import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three';

const { PI, sin, cos, exp, max, min, sqrt, atan2, abs, hypot } = Math;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const rad = d => d * PI / 180;

export const TREE = {
  heartY: 1.233, mouthW: .42, mouthH: .62, mouthZ: .344, heartDepth: .264,
  top: 2.45, back: 1.5, front: 1.0, side: 1.8,
  // Model points behind / beside these are squeezed to fit the room.
  core: .35, coreX: .45,
};

// Keep the full root flare and branch span. The width stays constant
// across the hollow, then eases back to the authored shape on either end.
const SLIM = .06, WAIST_Y = 1.16, HALF_BAND = .40, BLEND = .46;
const SEED_SCALE = .93;
const taperAt = y => clamp((abs(y - WAIST_Y) - HALF_BAND) / BLEND);
function trunkWidth(y) {
  const t = taperAt(y);
  return 1 - SLIM * (1 - t * t * (3 - 2 * t));
}

// A split in the baked bark running up the left shoulder of the hollow.
// X/Y on the fitted face at default scale. Sample actual surface Z at load.
export const BUD = { x: -.114, y: 1.76 };
export const HOLLOW_WIDTH = TREE.mouthW * trunkWidth(TREE.heartY);

// The bake's anchor points (from Antigravity's REPORT.md), model space, known
// before the file loads so the courier's perch is right from the start.
const v = (x, y, z) => new Vector3(x, y, z);
export const BAKED = {
  Heart: v(0, 1.2327, .3436),
  HeartBack: v(.0035, 1.2424, .0795),
  LimbMid: [v(-.812, 2.0688, .2004), v(.8929, 2.188, -.1774), v(-.6601, 2.1286, -.6436), v(.5787, 2.2304, -.6614), v(.3392, 2.2696, .5799)],
  LimbTip: [v(-1.5719, 2.3295, .1518), v(1.6078, 2.3778, -.0963), v(-1.0103, 2.2986, -1.1384), v(.9862, 2.3879, -1.0746), v(.825, 2.3599, .8969)],
  RootTip: [v(1.0576, 0, .7899), v(1.459, 0, -.19), v(.8828, 0, -1.0648), v(-.2522, 0, -1.2895), v(-1.1725, 0, -.8106), v(-1.4635, 0, -.0724), v(-.9474, 0, .788)],
};

// Roots: angle (degrees, 0 = +X, 90 = front +Z), length on the floor.
// The front 60..120 degrees stays clear: the player stands there.
export const ROOTS = [[20, 1.25], [160, 1.2], [200, 1.4], [237, 1.3], [270, 1.5], [303, 1.35], [340, 1.3]];
// Limbs: angle, reach from the axis, tip height, height they leave the trunk.
export const LIMBS = [[180, 1.4, 2.36, 1.6], [0, 1.45, 2.32, 1.64], [225, 1.15, 2.44, 1.72],
  [315, 1.1, 2.42, 1.7], [95, 1.2, 2.25, 1.7]];

// Where the tree stands, in wall metres, from the room scan (play-space.js).
// The heart is not tied to the wall: the tree stands on the real floor at its
// natural size, scaled so its limbs end just under the ceiling.
export function placeTree(space) {
  const floorY = Number.isFinite(space?.floorY) ? space.floorY : -1.4;
  const ceilY = Number.isFinite(space?.ceilY) ? space.ceilY : floorY + 2.6;
  const scale = clamp((ceilY - floorY) / 2.6, .85, 1.12);
  const axisZ = -.42 * scale;
  // Room behind the glass (no scan: the wall stands free) and to the sides.
  const behind = Number.isFinite(space?.gap) ? space.gap : 2;
  const back = max(.45, behind - .12);
  const backK = clamp((back + axisZ - TREE.core * scale) / ((TREE.back - TREE.core) * scale), .1, 1);
  const left = -(space?.x0 ?? -3), right = space?.x1 ?? 3;
  const sideFit = reach => clamp(((reach - .015) / scale - TREE.coreX) / (TREE.side - TREE.coreX), .035, 1);
  const leftK = sideFit(left), rightK = sideFit(right);
  const height = (ceilY - floorY) / scale;
  const low = 1 - smooth(2.15, 2.6, ceilY - floorY);
  const fold = clamp(max(.075 * low, TREE.top + .115 - height), 0, .33);
  const spread = reach => .12 * low * smooth(TREE.side, TREE.side + .2, reach / scale);
  const leftSpread = spread(left), rightSpread = spread(right);
  const base = new Vector3(0, floorY, axisZ);

  // One deformation for wood, perched birds and anchors. Each side can
  // rise into a tight corner or spread under a low ceiling independently.
  // Apply inverse-transpose to the normal at each step, before the first
  // draw, so the bark lighting follows the fitted shape in both eyes.
  function fit(p, n) {
    const {x, y} = p;
    const sign = Math.sign(x), side = x < 0 ? leftK : rightK;
    const t = taperAt(y), width = trunkWidth(y);
    p.x *= width;
    if (n) {
      const slope = Math.sign(y - WAIST_Y) * SLIM * 6 * t * (1 - t) / BLEND;
      n.x /= width;
      n.y -= n.x * x * slope;
    }
    if (p.z < -TREE.core) {
      p.z = -TREE.core + (p.z + TREE.core) * backK;
      if (n) n.z /= backK;
    }
    const over = max(0, abs(p.x) - TREE.coreX);
    const arch = clamp((y - 1.68) / .77);
    const lift = .115 * (1 - side) * over * over;
    if (arch > 0) {
      p.y += (lift - fold) * arch * arch;
      if (n) {
        n.y /= 1 + (arch < 1 ? 2 * (lift - fold) * arch / .77 : 0);
        n.x -= n.y * sign * .23 * (1 - side) * over * arch * arch;
      }
    }
    if (over > 0) {
      const flare = x < 0 ? leftSpread : rightSpread;
      const h = clamp((p.y - 1.65) / .8);
      const k = side + flare * h * h * (3 - 2 * h);
      p.x = sign * (TREE.coreX + over * k);
      if (n) {
        n.x /= k;
        n.y -= n.x * sign * over * flare * 6 * h * (1 - h) / .8;
      }
    }
    return p;
  }

  const place = {
    scale, floorY, base, backK, leftK, rightK, left, right,
    toWall(p, out = new Vector3()) {
      return fit(out.copy(p)).multiplyScalar(scale).add(base);
    },
    // Only called on private, newly loaded geometry. Never mutate the
    // shared GLB, and never fit the same vertices twice.
    fitTrunk(geometry) {
      const {position, normal} = geometry.attributes;
      const p = new Vector3(), n = new Vector3();
      for (let i = 0; i < position.count; i++) {
        fit(p.fromBufferAttribute(position, i), n.fromBufferAttribute(normal, i));
        position.setXYZ(i, p.x, p.y, p.z);
        n.normalize();
        normal.setXYZ(i, n.x, n.y, n.z);
      }
      geometry.computeBoundingBox();
      geometry.computeBoundingSphere();
      return geometry;
    },
  };
  place.heart = place.toWall(BAKED.Heart);
  place.heartBack = place.toWall(BAKED.HeartBack);
  // Recess the drop a little over a quarter of the way into the hollow.
  // The left shoulder is the contact point throughout the heartbeat.
  place.seed = place.heart.clone().lerp(place.heartBack,.28);
  place.seed.y -= .02*scale;
  const radius = seedRadius(.41);
  place.landing = place.seed.clone().addScaledVector(
    new Vector3(-.86*radius, .41*SEED_HALF, .50*radius),scale);
  // Shrink around the shoulder, keeping the stream and its glint seated.
  place.seedScale = SEED_SCALE * scale;
  place.seed.lerp(place.landing, 1 - SEED_SCALE);
  // Keep the tilted glass in the lane between the bark and the back rack.
  // Only the stream crosses the lip of the hollow.
  place.pourLip = new Vector3(-.119*scale, place.heart.y+.178*scale, .044);
  return place;
}

// The crystal miniature and the first live leaves share an outline and fold.
export function bladePoint(sign, s, t, out) {
  const bulge = sin(PI * t), width = .022 * s * bulge ** .86;
  return out.set(
    sign * ((sign < 0 ? .068 : .056) * t - .008 * bulge - width * .58),
    (sign < 0 ? .043 : .068) * t + .005 * bulge + width * .83,
    bulge * (.016 - .008 * abs(s) + .004 * s * sign) - .009 * t * sign);
}

export const SEED_HALF = .185;
export function seedRadius(u) {
  return .102 * sqrt(max(0,1-u*u)) * (1-.58*u) * (1-.94*max(0,u)**3);
}

// Surface tension bends the jet back into the wood as it falls. Shared
// between its moving leading edge, trailing edge and clearance checks.
export function heartJet(from, to, t, out) {
  out.lerpVectors(from,to,t);
  out.y += .098*t*(1-t);
  out.x += .055*t*(1-t)*(1.1-2*t);
  return out;
}

// ---- The stand-in trunk ----------------------------------------------------

// Trunk radius at height y and angle t (radians, 0 = +X, PI/2 = front).
function trunkRadius(y, t) {
  const tw = .44 * y / 1.9;
  let r = (.40 - .035 * smooth(.9, 1.9, y)) * (1 + .09 * cos(2 * t));
  r += .14 * exp(-y / .14) + .06 * exp(-y / .5);
  for (const [deg] of ROOTS) r += .26 * exp(-y / .33) * max(0, cos(t - rad(deg))) ** 12;
  r += .025 * sin(5 * t + 3 * y + 5 * tw) + .018 * sin(11 * t - 7 * y) + .012 * sin(17 * t + 13 * y);
  r *= 1 - .97 * smooth(1.7, 2.02, y);
  return r;
}

// The heart's mouth: an upright teardrop, wider low down. d < 1 inside.
function mouthDistance(y, t) {
  const arc = atan2(sin(t - PI / 2), cos(t - PI / 2)) * TREE.mouthZ;
  const a = arc / (TREE.mouthW / 2), b = (y - TREE.heartY) / (TREE.mouthH / 2);
  return { d: hypot(a / (1 - .28 * b), b), arc };
}

function carve(y, t) {
  const { d } = mouthDistance(y, t);
  let dr = .045 * exp(-(((d - 1.1) / .1) ** 2));               // the lips curl out
  if (d < 1) dr -= TREE.heartDepth * smooth(1, .55, d) ** .6;   // the hollow
  return dr;
}

// Surface distance from the mouth's rim, before normalising.
function trunkFlow(y, t) {
  const { d, arc } = mouthDistance(y, t);
  if (d < 1) return .02 * (1 - d);
  return max(0, hypot(arc, y - TREE.heartY) - .26);
}

function pushTube(out, centre, radiusAt, rings, segs, part, branch, flow0, v0) {
  // Parallel-transport frames along the centre line.
  const n = centre.length, T = [], N = [], B = [];
  for (let i = 0; i < n; i++) {
    const a = centre[max(0, i - 1)], b = centre[min(n - 1, i + 1)];
    T.push(b.clone().sub(a).normalize());
  }
  let normal = new Vector3(0, 1, 0);
  if (abs(normal.dot(T[0])) > .9) normal.set(1, 0, 0);
  normal.sub(T[0].clone().multiplyScalar(normal.dot(T[0]))).normalize();
  for (let i = 0; i < n; i++) {
    if (i) {
      normal.sub(T[i].clone().multiplyScalar(normal.dot(T[i]))).normalize();
    }
    N.push(normal.clone());
    B.push(T[i].clone().cross(normal));
  }
  const first = out.pos.length / 3;
  let arc = 0;
  for (let i = 0; i < n; i++) {
    if (i) arc += centre[i].distanceTo(centre[i - 1]);
    const s = i / (n - 1);
    for (let j = 0; j <= segs; j++) {
      // Start the seam underneath, where nobody looks.
      const a = 2 * PI * j / segs - PI / 2;
      const r = radiusAt(s, a);
      const p = centre[i].clone().addScaledVector(N[i], r * cos(a)).addScaledVector(B[i], r * sin(a));
      if (p.y < 0) p.y = 0;
      out.pos.push(p.x, p.y, p.z);
      out.uv.push(2 * PI * j / segs * radiusAt(s, 0), v0 + arc);
      out.col.push(flow0 + arc, part, branch, 1);
    }
  }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < segs; j++) {
    const a = first + i * (segs + 1) + j, b = a + segs + 1;
    out.index.push(a, a + 1, b, a + 1, b + 1, b);
  }
  out.seams.push([first, n, segs]);
  return arc;
}

function rootCentre(k, samples) {
  const [deg, L] = ROOTS[k], th = rad(deg), pts = [];
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const d = .18 + (L - .18) * t;
    const wander = .12 * sin(3 * t + k * 1.7) * t;
    const a = th + wander / d;
    const rr = .15 * (1 - t) ** 1.1 + .03;
    pts.push(new Vector3(d * cos(a), .55 * (1 - t) ** 2.6 + rr * .75, d * sin(a)));
  }
  return pts;
}

export function limbPoint(k, t, out = new Vector3()) {
  const [deg, reach, tipY, startY] = LIMBS[k], th = rad(deg);
  // Up first, then out: a vase of limbs reaching for the ceiling canopy.
  const d = .1 + (reach - .1) * t ** 1.45;
  const y = startY + (tipY - startY) * (1 - (1 - t) ** 1.7) + .05 * sin(5 * t + k) * t;
  const a = th + .22 * sin(2.6 * t + k) * t;
  return out.set(d * cos(a), y, d * sin(a));
}

export function standInTrunk() {
  const out = { pos: [], uv: [], col: [], index: [], seams: [] };
  // Trunk: a ring per height, the heart carved into the front.
  const rings = 120, segs = 112, height = 2.04;
  const first = 0;
  for (let i = 0; i <= rings; i++) {
    const y = height * i / rings;
    // Keep the fallback hollow centred on the same axis as the GLB.
    const lean = smooth(.34,.83,abs(y-TREE.heartY));
    for (let j = 0; j <= segs; j++) {
      const t = 2 * PI * j / segs - PI / 2;   // seam at the back
      // Carve mostly into Z. A purely radial cut pinches the back of
      // the recess through the seed at the peak of its heartbeat.
      const cut = carve(y,t);
      const r = max(.05, trunkRadius(y,t) + cut);
      out.pos.push(-.035*y*lean + (r-.75*min(0,cut))*cos(t), max(0,y-.02*lean), r*sin(t));
      out.uv.push(2 * PI * j / segs * .4, y);
      out.col.push(trunkFlow(y, t), 0, 0, 1);
    }
  }
  for (let i = 0; i < rings; i++) for (let j = 0; j < segs; j++) {
    const a = first + i * (segs + 1) + j, b = a + segs + 1;
    out.index.push(a, b, a + 1, a + 1, b, b + 1);
  }
  out.seams.push([first, rings + 1, segs]);

  const anchors = {
    Heart: new Vector3(0, TREE.heartY, TREE.mouthZ),
    HeartBack: new Vector3(0, TREE.heartY, TREE.mouthZ - TREE.heartDepth),
    RootTip: [], RootMid: [], LimbTip: [], LimbMid: [],
  };
  ROOTS.forEach(([deg], k) => {
    const pts = rootCentre(k, 60);
    const flow0 = trunkFlow(.5, rad(deg)) + .2;
    pushTube(out, pts, (s, a) => (.15 * (1 - s) ** 1.1 + .03) * (1 + .12 * sin(3 * a + 9 * s + k)) * (1 - .8 * smooth(.95, 1, s)),
      60, 24, .5, (k + 1) / 16, flow0, 3 * k);
    anchors.RootTip.push(pts.at(-1).clone().setY(0));
    anchors.RootMid.push(pts[30].clone());
  });
  LIMBS.forEach(([deg, , , startY], k) => {
    const pts = [];
    for (let i = 0; i <= 70; i++) pts.push(limbPoint(k, i / 70));
    const flow0 = trunkFlow(startY, rad(deg));
    pushTube(out, pts, (s, a) => (.16 * (1 - s) ** .8 + .045) * (1 + .1 * sin(2 * a + 7 * s + k) + .06 * sin(5 * a - 13 * s))
      * (1 - .96 * smooth(.9, 1, s)),
      70, 24, 1, (k + 8) / 16, flow0, 30 + 3 * k);
    anchors.LimbTip.push(pts.at(-1).clone());
    anchors.LimbMid.push(pts[35].clone());
  });

  // Normalise flow to 0..1 like the bake.
  let most = 0;
  for (let i = 0; i < out.col.length; i += 4) most = max(most, out.col[i]);
  for (let i = 0; i < out.col.length; i += 4) out.col[i] /= most;

  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(out.pos, 3));
  geo.setAttribute('uv', new Float32BufferAttribute(out.uv, 2));
  geo.setAttribute('color', new Float32BufferAttribute(out.col, 4));
  geo.setIndex(out.index);
  geo.computeVertexNormals();
  // Close the seams: both copies of the seam vertex share one normal.
  const nrm = geo.attributes.normal;
  for (const [start, n, segs] of out.seams) {
    for (let i = 0; i < n; i++) {
      const a = start + i * (segs + 1), b = a + segs;
      const x = nrm.getX(a) + nrm.getX(b), y = nrm.getY(a) + nrm.getY(b), z = nrm.getZ(a) + nrm.getZ(b);
      const l = hypot(x, y, z) || 1;
      nrm.setXYZ(a, x / l, y / l, z / l); nrm.setXYZ(b, x / l, y / l, z / l);
    }
  }
  geo.computeBoundingSphere();
  return { geometry: geo, anchors };
}

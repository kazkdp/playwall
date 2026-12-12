import { group, Bake, V, clamp, sin, cos, tau, milk, gold, ink, red } from './art.js';

export const PEEP = 5,
  STILTS = 6,
  POST = 7;
// Only the visible part of each customer exists. Returns a handoff point
// in counter coordinates so food can disappear above, below or into a bag.
export function visitors(world, room, wallMat, mat, width, height, Y) {
  const post = group(world),
    legs = group(world);
  const little = [],
    boots = [],
    wings = [];
  const box = group(post, 0, -0.095, 0.034);
  const brass = 0xd99131,
    shoe = 0x782838,
    brown = 0x603220;
  const size = Math.min(1, width / 1.2, height / 0.94);
  const top = height / 2 - Y;
  for (const side of [-1, 1]) {
    // Fingerless mittens. The fingertips reach around the actual lip.
    const fingers = new Bake()
      .drum(0x9950ba, 0, -0.107, -0.019, 0.028, 0.12, 0.026)
      .ball(0x9c72f1, 0, -0.035, -0.012, 0.049, 0.052, 0.037, 0.28, undefined, 10)
      .drum(0x563177, 0, -0.063, -0.016, 0.048, 0.028, 0.039)
      .ring(0xffaf37, 0, -0.054, -0.016, 0.048, 0.004, 1, undefined, 12);
    for (let j = -1; j <= 1; j++) {
      const x = j * 0.029;
      fingers
        .ball(0xc094ff, x, 0, 0.014, 0.017, 0.029 + (j === 0 ? 0.009 : 0), 0.029, 0.42, undefined, 10)
        .ball(milk, x, -0.005, 0.04, 0.009, 0.013, 0.005, 0.68, undefined, 8);
    }
    fingers.ball(0xa570fb, -side * 0.046, -0.024, 0.01, 0.019, 0.028, 0.019);
    little.push(fingers.finish(room, mat));
    // Socks run past the upper edge. The cuffs and outsized shoes carry
    // the whole acting performance, from shifting weight to happy heel kicks.
    const boot = new Bake().drum(0x1c565a, 0, 1.14, 0, 0.125, 1.91, 0.096);
    for (let j = 0; j < 13; j++)
      boot.drum(
        j % 2 ? 0xe38e37 : 0xf5d69b,
        0,
        0.347 + j * 0.126,
        0,
        0.101 + j * 0.002,
        0.052,
        0.101 + j * 0.002,
        0.2,
        undefined,
        16,
      );
    boot
      .ball(shoe, 0, 0.139, 0.042, 0.152, 0.122, 0.205, 0.68, undefined, 18)
      .ball(0xae413a, 0, 0.127, 0.175, 0.154, 0.099, 0.146, 0.7, undefined, 18)
      .box(0x341e25, 0, 0.043, 0.083, 0.303, 0.077, 0.457, 0.038)
      .box(0xe09d43, 0, 0.073, 0.083, 0.304, 0.014, 0.454, 0.007)
      .drum(shoe, 0, 0.237, 0, 0.139, 0.168, 0.13)
      .ring(brown, 0, 0.3, 0, 0.138, 0.019)
      .ring(brass, 0, 0.266, 0, 0.138, 0.006, 2)
      .box(brass, 0, 0.264, 0.143, 0.079, 0.059, 0.014, 0.006, 2)
      .box(brown, 0, 0.264, 0.152, 0.054, 0.035, 0.008, 0);
    for (let j = 0; j < 5; j++)
      boot.ball(0xffe3a1, (j - 2) * 0.051, 0.082, 0.306, 0.004, 0.003, 0.004, 0.45, undefined, 6);
    boots.push(boot.finish(legs, wallMat));
    const wing = new Bake();
    for (let k = 0; k < 3; k++)
      wing.ball(
        k === 1 ? 0xffdf9b : milk,
        side * (0.061 - k * 0.01),
        0.025 - k * 0.023,
        0,
        0.074 - k * 0.009,
        0.022,
        0.014,
        0.4,
        [0, 0, side * (0.49 - k * 0.19)],
        10,
      );
    wings.push(wing.finish(post, wallMat, side * 0.099, 0.012, 0));
  }
  // A round mail moth with brass flight goggles, a peaked cap and a leather pannier.
  const moth = new Bake()
    .ball(0xe47726, 0, 0.041, 0, 0.128, 0.116, 0.106, 0.29, undefined, 22)
    .ball(0xffdf91, 0, 0.018, 0.048, 0.102, 0.078, 0.079)
    .ball(0x28556a, 0, 0.13, -0.014, 0.117, 0.058, 0.109)
    .ball(0x203044, 0, 0.133, 0.066, 0.122, 0.016, 0.098)
    .ball(gold, 0, 0.154, 0.085, 0.021, 0.018, 0.008, 2)
    .ball(brown, 0, 0.019, 0.127, 0.014, 0.008, 0.009);
  const goggles = group(post, 0, 0.072, 0.107);
  for (const s of [-1, 1]) {
    const x = s * 0.048;
    moth
      .ring(brass, x, 0.072, 0.106, 0.045, 0.008, 2, [0, 0, 0], 16)
      .ball(ink, x, 0.072, 0.103, 0.044, 0.045, 0.022, 0.9)
      .line(
        brown,
        [
          [s * 0.082, 0.15, 0],
          [s * 0.114, 0.19, -0.012],
          [s * 0.125, 0.204, 0],
        ],
        0.004,
      )
      .ball(gold, s * 0.125, 0.204, 0, 0.012);
    new Bake().ball(0xbaffdf, x, 0, 0.019, 0.016, 0.023, 0.007, -1).finish(goggles, wallMat);
  }
  moth.finish(post, wallMat);
  new Bake()
    .box(brown, 0, 0, 0, 0.221, 0.135, 0.142, 0.023)
    .box(0xc96a2f, 0, 0, 0.069, 0.196, 0.105, 0.012, 0.006)
    .box(0xffebb8, 0, 0.011, 0.078, 0.123, 0.066, 0.008, 0.004)
    .line(
      0x963722,
      [
        [-0.06, 0.037, 0.084],
        [0, 0.001, 0.085],
        [0.06, 0.037, 0.084],
      ],
      0.003,
    )
    .ball(red, 0, 0.001, 0.087, 0.014, 0.014, 0.006)
    .ring(brass, 0, 0.059, 0, 0.082, 0.007, 1.6)
    .finish(box, wallMat);
  const parcel = new Bake()
    .box(0xf4be6f, 0, 0, 0, 0.114, 0.084, 0.087, 0.008)
    .box(red, 0, 0, 0, 0.014, 0.086, 0.089, 0.003)
    .box(red, 0, 0, 0, 0.116, 0.086, 0.014, 0.003)
    .ring(red, -0.013, 0.048, 0, 0.013, 0.003, 0.31, [0, 0, 0], 10)
    .ring(red, 0.013, 0.048, 0, 0.013, 0.003, 0.31, [0, 0, 0], 10)
    .finish(box, wallMat);
  const lid = new Bake()
    .box(0xb35129, 0, 0, 0.072, 0.231, 0.022, 0.152, 0.01)
    .box(brass, 0, 0, 0.143, 0.056, 0.025, 0.012, 0.005, 2)
    .finish(box, wallMat, 0, 0.075, -0.072);
  return function update(id, t, age, eat, missing, target) {
    const entry = clamp(age / 1.03),
      travel = (1 - entry) ** 2,
      exit = !missing ? clamp((eat - 0.67) / 0.33) ** 2 : 0;
    const grab = sin(Math.PI * clamp(eat / 0.81));
    post.visible = id === POST;
    legs.visible = id === STILTS;
    for (let j = 0; j < 2; j++) {
      const s = j * 2 - 1,
        m = little[j];
      m.visible = id === PEEP && age > 0.12;
      if (m.visible) {
        const bounce = Math.max(0, sin(t * 7 + j * 2));
        m.position.set(
          s * (0.132 - 0.075 * grab),
          0.111 + 0.043 * bounce ** 4 + 0.083 * grab - 0.41 * (travel + exit),
          0.047 + 0.09 * grab,
        );
        m.rotation.z = s * (0.12 + 0.32 * grab) + 0.18 * sin(t * 4);
        m.scale.setScalar(0.88 + 0.08 * bounce);
      }
      if (legs.visible) {
        const shoe = boots[j],
          step = Math.max(0, sin(10 * age + j * Math.PI));
        shoe.position.set(s * 0.195, 0.035 + step * (travel * 0.62 + 0.014 + grab * 0.13), 0.05 * s);
        shoe.rotation.set(-0.07 * step, s * 0.16, s * 0.021 + 0.034 * sin(t * 3));
      }
      if (post.visible) wings[j].rotation.z = s * (0.32 + 0.68 * sin(t * 30));
    }
    if (id === PEEP) {
      target.set(0, -0.035, 0.004);
    } else if (id === STILTS) {
      legs.scale.setScalar(size);
      legs.position.set(0.065 * sin(t * 2), -0.135 * size, -0.404 * size - 3.6 * (travel + exit));
      target.set(0.025, top + 0.18, -0.27);
    } else if (id === POST) {
      post.scale.setScalar(size);
      post.position.set(
        -0.08 + sin(t * 2) * 0.036 - 2.12 * travel + 2.25 * exit,
        0.278 * size + 0.019 * sin(t * 5) + 0.43 * exit,
        -0.31 - 1.7 * (travel + exit),
      );
      post.rotation.z = 0.06 * sin(t * 3) - 0.27 * (travel + exit);
      goggles.scale.y = 1 - 0.94 * Math.max(0, cos(t * 2.5)) ** 85;
      lid.rotation.x = -(0.28 + 1.76 * grab);
      const pack = clamp((eat - 0.31) / 0.15);
      parcel.visible = eat > 0.31 && eat < 0.78;
      parcel.position.y = 0.062 + 0.045 * sin(Math.PI * pack) - 0.083 * clamp((eat - 0.47) / 0.29);
      parcel.scale.setScalar(0.001 + pack);
      box.rotation.z = 0.064 * sin(t * 5);
      box.scale.y = 1 + 0.13 * pack * sin(eat * 34);
      target.copy(post.position).add(V(0, -0.056 * size, 0.085 * size));
    }
  };
}

import {
  Color, DynamicDrawUsage, Group, InstancedMesh, Object3D, ShaderMaterial, SphereGeometry,
  TorusGeometry, Vector3,
} from '@iwsdk/core';
import { across, clip, output } from './art.js';
import { DIVE, ease, RETURN, WALK } from './match.js';
import { bench } from './table.js';
import { clamp, FISH } from './rink.js';

const pi = Math.PI, sin = Math.sin, mix = (a, b, k) => a + (b - a) * k;
const ink = 0x16243e, milk = 0xfff8e6, orange = 0xff922c, soot = 0x110f22;
const colors = [0x1073ed, 0xe53046];

// The skeletons below are transform-only. One instanced draw per kind of
// surface per side of the glass, even when all seven birds are flapping.
function flock(rink) {
  const pieces = [], pools = [];
  function pool(geo, count, knit = false) {
    const meshes = across(rink, () => {
      const m = new InstancedMesh(geo, new ShaderMaterial({
        defines: knit ? { KNIT: 1 } : {},
        vertexShader: `
          varying float depth;
          varying vec3 coat;
          varying vec2 tex;
          void main() {
            vec4 local = instanceMatrix * vec4(position, 1.);
            depth = -local.z;
            tex = uv;
            mat3 r = mat3(instanceMatrix);
            vec3 n = normalize(r * (normal / vec3(dot(r[0],r[0]), dot(r[1],r[1]), dot(r[2],r[2]))));
            vec3 v = normalize(cameraPosition - (modelMatrix * local).xyz);
            float key = max(0., dot(n, vec3(-.46,.76,.45)));
            float rim = pow(1. - abs(dot(normalize(mat3(modelMatrix) * n), v)), 3.);
            float gloss = pow(max(0., dot(n, vec3(-.4,.8,.446))), 14.);
            vec3 amb = vec3(.43,.52,.71) + vec3(.18,.16,.13) * n.y;
            coat = instanceColor * (amb + vec3(.61,.52,.38) * key)
              + vec3(.35,.57,.82) * rim * (.17 + .14 * max(0.,n.y))
              + vec3(.06,.075,.11) * gloss;
            gl_Position = projectionMatrix * modelViewMatrix * local;
          }`,
        fragmentShader: clip + `
          varying vec3 coat;
          varying vec2 tex;
          void main() {
            cut();
            vec3 color = coat;
            #ifdef KNIT
              vec2 p = tex * vec2(55., 8.);
              float fade = 1. - smoothstep(.28, .78, fwidth(p.x));
              float stitch = cos(6.283 * (p.y + abs(fract(p.x)-.5)));
              color *= 1. + fade * (.18 * stitch - .09 * cos(6.283*p.x));
            #else
              vec2 grain = tex * vec2(196., 92.);
              color *= 1. + .025 * sin(grain.x + 2.*cos(grain.y)) * cos(grain.y);
            #endif
            gl_FragColor = vec4(color,1.);
            ${output}
          }`,
      }), count);
      m.frustumCulled = false; m.instanceMatrix.setUsage(DynamicDrawUsage);
      return m;
    });
    pools.push(meshes);
    return function part(parent, c, x, y, z, w, h = w, d = w, roll = 0) {
      const o = new Object3D();
      o.position.set(x, y, z); o.scale.set(w, h, d); o.rotation.z = roll; parent.add(o);
      pieces.push({ o, meshes, color: new Color(c), radius: Math.max(w, h, d) * (knit ? 1.4 : 1) });
      return o;
    };
  }
  return {
    round: pool(new SphereGeometry(1, 22, 15), 40),
    detail: pool(new SphereGeometry(1, 11, 7), 320),
    loop: pool(new TorusGeometry(1, .224, 9, 32).rotateX(pi / 2), 32, true),
    flush() {
      for (const pair of pools) for (const m of pair) m.count = 0;
      for (const { o, meshes, radius, color } of pieces) {
        const depth = -o.matrixWorld.elements[14], split = rink.userData.seam;
        for (let side = 0; side < 2; side++) {
          if (side ? depth + 2 * radius < split : depth - 2 * radius > split) continue;
          const m = meshes[side];
          m.setColorAt(m.count, color); m.setMatrixAt(m.count++, o.matrixWorld);
        }
      }
      for (const pair of pools) for (const m of pair) {
        m.visible = m.count > 0;
        if (m.visible) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
      }
    },
    dispose() { for (const pair of pools) for (const m of pair) m.dispose(); },
  };
}

function joint(parent, x = 0, y = 0, z = 0) {
  const limb = new Group(); limb.position.set(x, y, z); parent.add(limb);
  return limb;
}

function penguin(id, { round, detail, loop }) {
  const boss = id === 6, red = id >= 3;
  const scarf = colors[+red], root = new Group(), body = joint(root), head = joint(root);
  const tone = [0x253858, 0x222e4e, 0x354765, 0x302843, 0x2b304e, 0x24314a, 0x111e38][id];
  round(body, tone, 0, 0, 0, boss ? .07 : .058, .071, .052);
  round(body, milk, 0, -.006, .016, boss ? .064 : .052, .061, .041);
  // Flattened tail feathers fan out just above the orange feet.
  for (const side of [-1, 1, 0]) {
    detail(body, side ? tone : 0x344663, .011 * side, -.054, -.034,
      .012, side ? .021 : .027, .008, .38 * side);
  }
  round(head, tone, 0, 0, 0, .056, .051, .052);
  detail(head, tone, -.008, .047, .001, .006, .014, .008, .86);
  detail(head, tone, .003, .048, -.001, .005, .012, .007, .51);
  const sides = [];
  for (const side of [-1, 1]) {
    round(head, milk, .018 * side, -.006, .028, .031, .036, .026, -.14 * side);
    detail(head, boss ? 0xffad37 : 0xff9e91, .035 * side, -.014, .049, .009, .0045, .002);
    const eye = joint(head, .0195 * side, .001, .054);
    detail(eye, soot, 0, 0, 0, .007, .010, .004);
    detail(eye, 0x92472c, 0, -.0031, .0031, .0046, .004, .0013);
    detail(eye, 0xffffff, -.0022, .0031, .004, .0029, .0033, .0017);
    detail(eye, 0xffffff, .0027, -.0045, .004, .0013);
    const brow = detail(head, ink, .019 * side, .017, .049, .009, boss ? .0036 : .0019, .002);
    const foot = joint(body, .023 * side, -.059, .002);
    detail(foot, orange, 0, -.003, .017, .018, .0095, .026);
    for (let j = -1; j <= 1; j++) detail(foot, orange, .01 * j, -.003, .035 - .003 * Math.abs(j), .007, .006, .01);
    const wing = joint(body, (boss ? .063 : .052) * side, .026);
    detail(wing, tone, .004 * side, -.036, -.004, .014, .046, .023, side * .09);
    detail(wing, 0x526684, 0, -.064, -.005, .009, .018, .016);
    if (boss) detail(head, 0xffb52f, .049 * side, -.014, .007, .009, .025, .025, -.25 * side);
    sides.push({ side, eye, brow, wing, foot });
  }
  detail(head, orange, 0, -.012, .055, .013, .0064, .012);
  const jaw = detail(head, 0xff7423, 0, -.017, .055, .011, .004, .01);
  loop(body, scarf, 0, .041, 0, .051, .058, .05);
  loop(body, red ? 0xff9383 : 0x76deff, 0, .036, 0, .054, .009, .052);
  const tie = joint(body, .033, .045, -.043);
  for (let j = 0; j < 2; j++) {
    const tail = joint(tie, j * .017, 0, -.007);
    tail.rotation.z = -.44 + j * .64;
    detail(tail, scarf, 0, -.033, 0, .013, .043, .006);
    detail(tail, milk, 0, -.063, 0, .011, .0037, .0055);
    for (let k = -1; k < 2; k++) detail(tail, scarf, k * .006, -.075, 0, .0024, .008, .003);
  }
  if (boss) {
    // The umpire's gold monocle, bow and medals.
    const rim = loop(head, 0xffc554, -.019, .002, .058, .014, .008, .014);
    rim.rotation.x = pi / 2;
    for (let j = 0; j < 3; j++) detail(body, 0xffbd49, (j - 1) * .015, .015, .055, .006, .008, .004);
  }
  root.scale.setScalar(boss ? 1.39 : .98 + .025 * (id % 3));
  const pose = { root, impact: 0, whirl: 0, x: 0, s: 0, y: 0, yaw: red ? -1.28 : 1.28, lie: 0 };
  pose.animate = (clock, stride, ready, joy, pout, stern, pointing) => {
    const { x, s, y, yaw, lie, impact, whirl } = pose;
    const wave = sin(clock * 4 + id * 1.9), wobble = sin(clock * 21 + id);
    const startled = clamp(impact * 2);
    const blink = clamp((Math.sin(clock * 1.67 + id * 3.48) - .991) * 126);
    const bill = clamp(joy + startled + .4 * Math.max(0, wave) * (1 - stern));
    const kick = ready * sin(clock * 10);
    const rock = stride * wobble * .16 + joy * sin(clock * 18) * .14;
    root.position.set(x, y + Math.abs(rock) * .068 + impact * .019, -s);
    root.rotation.set(0, yaw + 2 * pi * ease(whirl), rock, 'YXZ');
    body.position.y = .071 - .013 * lie + .0016 * wave;
    body.rotation.x = lie * 1.39 + .085 * impact * wobble;
    body.scale.x = 1 + impact * .12;
    body.scale.y = 1 - impact * .11;
    // Face the same way as the body throughout the dive and slide.
    // The small nod and the feet carry the waiting animation.
    head.position.set(0, mix(.145, .082, lie) + .002 * wave - pout * .011,
      .054 * lie + .005);
    head.rotation.set(-.18 - lie * .24 + kick * .045 + .45 * pout - .16 * joy,
      .12 * wave, -.08 * wave + .24 * pout, 'YXZ');
    jaw.position.y = -.0175 - .006 * bill;
    tie.rotation.x = .37 - .86 * lie + wave * .13;
    tie.rotation.z = .25 + .57 * lie;
    tie.position.x = .027 + .008 * lie;
    for (const { side, eye, brow, wing, foot } of sides) {
      eye.scale.y = Math.max(.1, 1 + .28 * startled - .44 * stern - .52 * joy - blink);
      brow.position.y = .017 + .008 * startled + .003 * joy - .005 * stern;
      brow.rotation.z = side * (.4 * stern - .48 * pout + .1 * wave);
      wing.rotation.z = side * (.23 + .63 * lie + .15 * ready + .06 * wave + .84 * impact +
        joy * (1.28 + .57 * sin(clock * 25)) + (side < 0 ? 1.65 * pointing : 0));
      wing.rotation.x = side * stride * wobble * .47 - .24 * pout;
      foot.rotation.x = .6 * stride * wobble * side + 1.47 * lie + .27 * side * kick;
      foot.rotation.y = .18 * side * lie;
      foot.position.y = -.059 - .01 * lie + stride * Math.max(0, side * wobble) * .014;
    }
    root.updateMatrixWorld();
  };
  return pose;
}

// A relief in the ice becomes a real fish held in the winner's bill.
function prize({ round, detail }, parent) {
  const fish = joint(parent);
  round(fish, 0xffb714, .008, 0, 0, .064, .038, .015);
  detail(fish, 0xffed84, .015, -.015, .008, .045, .017, .009);
  for (const k of [-1, 1]) {
    detail(fish, 0xff9220, -.061, k * .014, 0, .028, .014, .01, -.64 * k);
    detail(fish, 0xff9a15, -.013, k * .032, 0, .023, .012, .009, .28 * k);
  }
  detail(fish, 0xffffc0, .042, .008, .013, .011);
  detail(fish, soot, .044, .009, .019, .006);
  for (let j = 0; j < 4; j++) detail(fish, 0xffec73, .016 - .013 * j, .008, .015, .004, .012, .002, -.37);
  return fish;
}

export function cast(rink) {
  const batch = flock(rink);
  const actors = Array.from({ length: 7 }, (_, id) => penguin(id, batch));
  const trophies = new Group(), fish = prize(batch, trophies);
  const beak = new Vector3();
  function hit(b, speed) {
    const actor = actors[b.id];
    actor.impact = clamp(.34 + speed * .35);
    if (speed > 1.18 && !actor.whirl) actor.whirl = 1;
  }

  function update(state, dt, clock) {
    const { time: t, turn, active, board, phase, winners } = state;
    const diving = phase === 'dive', cheering = phase === 'cheer', returning = phase === 'return';
    for (let id = 0; id < 6; id++) {
      const a = actors[id], home = bench(id), red = id >= 3;
      const current = active.id === id, b = current ? active : board.find(p => p.id === id);
      const waiting = current && !board.includes(active);
      const walk = waiting && phase === 'walk';
      const dive = waiting && diving;
      const u = walk ? ease(t / (WALK - .24)) : dive ? ease(t / (DIVE - .18)) : b ? 1 : 0;
      const back = returning ? ease((t - id * .118) / (RETURN - .69)) : 0;
      const won = winners.includes(id);
      // Stand first, then turn as a whole on a little hop to see the award.
      const up = cheering ? ease(t / .28) : returning ? 1 : 0;
      const pivot = cheering ? ease((t - .22) / .4) : returning ? 1 : 0;
      const stride = walk ? sin(u * pi) : sin(back * pi);
      const ready = waiting && phase === 'ready' ? 1 - ease((state.preview?.push ?? 0) / .05) : 0;
      let joy = 0, pout = 0;
      a.x = mix(home.x, b?.x ?? 0, u * (1 - back));
      a.s = mix(home.s, b?.s ?? 0, u * (1 - back));
      a.y = .01 * (1 - u + back) + .071 * sin(u * pi) ** 8 + sin(back * pi) * (.125 + id * .044);
      if (dive) {
        // One bounding dive from the red bench straight through the hack.
        a.y = .01 * (1 - u) + .126 * sin(pi * u);
        a.lie = ease((t - .08) / .35);
      } else {
        a.lie = walk ? ease((t - .60) / (WALK - .60)) : u * (1 - up);
      }
      const homeYaw = red ? -1.28 : 1.28;
      const lastYaw = a.yaw;
      a.yaw = homeYaw;
      if (b) {
        const yaw = b.yaw + (red && waiting ? -2 * pi : 0);
        if (waiting && u < .25) a.yaw = mix(lastYaw, homeYaw, ease(4 * u));
        a.yaw = mix(a.yaw, yaw, dive ? ease(u) : ease((u - .55) / .45));
        if (up) {
          a.y += .04 * sin(pi * pivot);
          a.yaw += Math.atan2(-sin(a.yaw), Math.cos(a.yaw)) * pivot;
          if (returning) a.yaw = mix(0, red ? -1.28 : 1.28, back);
          if (won && cheering) {
            joy = pivot;
            a.y += .085 * Math.abs(sin(t * 6)) * pivot;
          } else if (cheering) {
            pout = up * (.78 + .21 * sin(clock * 4 + id));
            if (winners.some(k => (k >= 3) === red)) { joy = .62; pout = 0; }
          }
        }
      } else {
        joy = turn === (red ? 'red' : 'blue') && phase === 'slide' ? .5 : 0;
        const watch = homeYaw + (red ? -.7 : .7) * ease((active.s - .1) * 2);
        a.yaw = mix(lastYaw, watch, 1 - Math.exp(-dt * 10));
      }
      a.impact = Math.max(0, a.impact - dt * 2.2);
      a.whirl = Math.max(0, a.whirl - dt * 1.7);
      a.animate(clock, stride, ready, joy, pout, red && waiting ? .42 : 0, 0);
    }
    const boss = actors[6], redWon = winners.some(id => id >= 3);
    boss.x = .61; boss.s = .84;
    boss.y = .031 + (cheering && redWon ? .05 * Math.abs(sin(t * 7)) : 0);
    const watch = cheering ? -.45 : -1.05 - ease((active.s - .31) * .63) * 1.57;
    boss.yaw = mix(boss.yaw, watch, 1 - Math.exp(-dt * 9));
    boss.animate(clock, 0, 0, cheering && redWon ? 1 : 0,
      cheering && !redWon ? 1 : 0, cheering ? 0 : .96, diving ? sin(pi * clamp(t / DIVE)) : 0);

    const award = cheering ? ease((t - .32) / .72) : returning ? 1 - ease(t / .42) : 0;
    if (cheering) {
      const champ = actors[winners[0]];
      beak.set(0, .145, .076).applyMatrix4(champ.root.matrixWorld);
      if (winners.length > 1) beak.set(0, .34, -FISH);
    }
    fish.position.set(beak.x * award, mix(.007, beak.y, award) + sin(pi * award) * .23, mix(-FISH, beak.z, award));
    fish.rotation.set(mix(-pi / 2, 0, award), 2 * pi * award, .12 * sin(clock * 8) * award);
    const size = 1.08 - .35 * award;
    fish.scale.set(size, size, size * (.32 + .68 * award));
    trophies.updateMatrixWorld(); batch.flush();
  }
  return { actors, update, hit, dispose: batch.dispose };
}

// Sky fireworks, rebuilt to read on Quest 3 without bloom (Kas/Gemini brief 2026-12-11):
// - Sparks are camera-facing streaks stretched along their velocity, shrinking to a point as they
//   slow; a white-hot core inside a saturated halo that feathers to 0 (baked "bloom").
// - Chrysanthemum shells: 42 sparks on a Fibonacci sphere + a 14-spark inner ring in a contrasting
//   colour; heavy air drag (v *= exp(-3.5 dt)) and gentle gravity (-1.8): they snap open, hang,
//   then weep down, glittering (strobe) in the last 35% of their life.
// - An 80 ms core flash per burst; by day a quick charcoal/indigo smoke puff behind it and normal
//   alpha blending (additive washes out on a bright sky); at night additive blending, no smoke.
// - Big bursts drift 12 slow gold embers out through the window into the room (outside the head
//   bubble). One InstancedMesh draw call for the sky, one for the room; no per-frame allocation.
import {
  InstancedMesh, PlaneGeometry, ShaderMaterial, DynamicDrawUsage,
  AdditiveBlending, NormalBlending, DoubleSide, Color, Vector3,
} from '@iwsdk/core';

const SKY_N = 640;
const ROOM_N = 60;
const MAX_SHELLS = 16;
const HEAD_BUBBLE = 0.58;
const PAIRS = [
  [0xffd43b, 0xff3d9a], [0x22e6ff, 0xffffff], [0x9cff3a, 0xff8a1f], [0xff3d9a, 0x22e6ff],
  [0xc084fc, 0xffd43b], [0xff4d4d, 0xfff1b0], [0xffffff, 0x9cff3a],
];
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

const VERT = /* glsl */`
  // per-particle data packed in the InstancedMesh matrix: [0] pos + age, [1] vel + life, [2] colour + size, [3].x kind
  #define aPos instanceMatrix[0].xyz
  #define aVel instanceMatrix[1].xyz
  #define aCol instanceMatrix[2].xyz
  #define aLife vec4(instanceMatrix[0].w, instanceMatrix[1].w, instanceMatrix[2].w, instanceMatrix[3].x)
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vCol;
  varying float vFade;
  varying float vKind;
  void main() {
    float age = aLife.x, life = aLife.y, size = aLife.z, kind = aLife.w;
    float k = life > 0.0 ? clamp(age / life, 0.0, 1.0) : 1.0;
    vec4 mv = modelViewMatrix * vec4(aPos, 1.0);
    vec3 vv = mat3(modelViewMatrix) * aVel;
    vec2 dir = length(vv.xy) > 1e-4 ? normalize(vv.xy) : vec2(0.0, 1.0);
    vec2 side = vec2(dir.y, -dir.x); // keeps the quad's winding (a mirrored quad gets back-face culled)
    float speed = length(aVel);
    float w = size * (kind > 0.5 ? 1.0 : (1.0 - 0.5 * k));
    float len = kind > 0.5 ? w : w + speed * 0.075;
    // streak: head at the particle, tail trailing behind it
    vec2 off = side * position.x * w + dir * (kind > 0.5 ? position.y * w : (position.y - 0.5) * len);
    mv.xy += off;
    if (life <= 0.0 || age >= life) mv.xyz = vec3(0.0, 0.0, 1e6);
    gl_Position = projectionMatrix * mv;
    vUv = vec2(position.x * 2.0, position.y + 0.5);
    vCol = aCol;
    vKind = kind;
    float fade = kind > 1.5 && kind < 2.5 ? (1.0 - k) * 0.55 : (kind > 0.5 && kind < 1.5 ? 1.0 - k : 1.0 - k * k);
    // glitter: the drooping tips crackle in the last 35% of their life
    if (kind < 0.5 || kind > 2.5) fade *= k > 0.65 ? step(0.0, sin(uTime * 55.0 + aPos.x * 91.0 + aPos.y * 57.0)) * 0.9 + 0.1 : 1.0;
    vFade = fade;
  }
`;
const FRAG = /* glsl */`
  uniform float uNight;
  varying vec2 vUv;
  varying vec3 vCol;
  varying float vFade;
  varying float vKind;
  void main() {
    float a;
    vec3 c;
    if (vKind > 0.5) {
      // round: flash (white -> gold), smoke (soft dark puff), ember (gold point)
      float r = length(vec2(vUv.x, vUv.y * 2.0 - 1.0));
      float soft = clamp(1.0 - r, 0.0, 1.0);
      a = soft * soft;
      c = vKind < 1.5 ? mix(vec3(1.0, 0.82, 0.4), vec3(1.0), soft) : (vKind < 2.5 ? vec3(0.16, 0.14, 0.26) : mix(vCol, vec3(1.0), soft * soft));
    } else {
      // streak: white-hot core inside a saturated halo, brightest at the head
      float x = abs(vUv.x);
      float core = exp(-x * x * 30.0);
      float halo = exp(-x * x * 5.0);
      float along = smoothstep(0.0, 0.85, vUv.y);
      a = halo * along;
      c = mix(vCol, vec3(1.0), core * along);
    }
    a *= vFade;
    if (a < 0.01) discard;
    gl_FragColor = uNight > 0.5 ? vec4(c * a, a) : vec4(c, a);
  }
`;

function makeSystem(n, stencil) {
  const geo = new PlaneGeometry(1, 1);
  const mat = new ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uNight: { value: 0 } },
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: NormalBlending,
  });
  if (stencil) stencil(mat);
  const mesh = new InstancedMesh(geo, mat, n);
  mesh.frustumCulled = false;
  mesh.renderOrder = 9;
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  const d = mesh.instanceMatrix.array;
  d.fill(0); // all dead (life = 0)
  return { geo, mat, mesh, d, n, cur: 0, wasAlive: true };
}

const _c = new Color();
const _w = new Vector3();

export function createFireworks({ worldParent, roomParent, stencilIn, windowPoint }) {
  const sky = makeSystem(SKY_N, stencilIn);
  const room = makeSystem(ROOM_N, null);
  worldParent.add(sky.mesh);
  roomParent.add(room.mesh);
  let night = false;
  const head = new Vector3(0, 0.2, 1.2);

  const shells = Array.from({ length: MAX_SHELLS }, () => ({
    active: false, x: 0, y: 0, z: 0, vy: 0, delay: 0, fuse: 0, pair: 0, big: false, onBurst: null, trailCd: 0,
  }));

  function emit(S, x, y, z, vx, vy, vz, color, life, size, kind) {
    const o = S.cur * 16, d = S.d;
    S.cur = (S.cur + 1) % S.n;
    _c.setHex(color);
    d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = 0;
    d[o + 4] = vx; d[o + 5] = vy; d[o + 6] = vz; d[o + 7] = life;
    d[o + 8] = _c.r; d[o + 9] = _c.g; d[o + 10] = _c.b; d[o + 11] = size;
    d[o + 12] = kind;
  }

  /** Launch `count` shells from (x, y, z); they burst high in the sky one after another. */
  function launch(x, y, z, count = 6, onBurst = null, spread = 3.2) {
    let n = 0;
    for (const sh of shells) {
      if (sh.active || n >= count) continue;
      sh.active = true;
      sh.x = x + (Math.random() - 0.5) * spread;
      sh.y = y;
      sh.z = z + (Math.random() - 0.5) * 1.2;
      sh.vy = 5.4 + Math.random() * 1.6;
      sh.delay = n * (0.18 + Math.random() * 0.12);
      sh.fuse = 0.55 + Math.random() * 0.3;
      sh.pair = Math.floor(Math.random() * PAIRS.length);
      sh.big = n % 3 === 0;
      sh.onBurst = onBurst;
      sh.trailCd = 0;
      n++;
    }
  }

  function burst(sh) {
    const [outer, inner] = PAIRS[sh.pair];
    const N = 42;
    const sp = sh.big ? 5.2 : 4.4;
    for (let i = 0; i < N; i++) {
      // Fibonacci sphere: an even, round flower
      const yy = 1 - (i + 0.5) / N * 2;
      const r = Math.sqrt(1 - yy * yy);
      const a = i * GOLDEN;
      const v = sp * (0.92 + Math.random() * 0.16);
      emit(sky, sh.x, sh.y, sh.z, Math.cos(a) * r * v, yy * v, Math.sin(a) * r * v * 0.6, outer, 1.7 + Math.random() * 0.4, 0.17, 0);
    }
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      emit(sky, sh.x, sh.y, sh.z, Math.cos(a) * sp * 0.45, Math.sin(a) * sp * 0.45, 0, inner, 1.2, 0.14, 0);
    }
    emit(sky, sh.x, sh.y, sh.z + 0.05, 0, 0, 0, 0xffffff, 0.08, sh.big ? 2.4 : 1.8, 1);
    if (!night) emit(sky, sh.x, sh.y, sh.z - 0.15, 0, 0.1, 0, 0x000000, 0.9, sh.big ? 2.2 : 1.7, 2);
    // a big burst drifts slow gold embers out through the window into the room
    if (sh.big && windowPoint) {
      windowPoint(sh.x, sh.y, sh.z, _w);
      for (let i = 0; i < 12; i++) {
        let ex = _w.x + (Math.random() - 0.5) * 0.25, ey = _w.y + (Math.random() - 0.5) * 0.2, ez = 0.03;
        const vx = (Math.random() - 0.5) * 0.25, vy = -0.03 - Math.random() * 0.06, vz = 0.12 + Math.random() * 0.15;
        // keep their path out of the head bubble
        const dx = ex - head.x, dy = ey - head.y;
        if (Math.hypot(dx, dy) < HEAD_BUBBLE * 0.5) ex += Math.sign(dx || 1) * 0.3;
        emit(room, ex, ey, ez, vx, vy, vz, 0xffd43b, 3.5 + Math.random() * 1.5, 0.022, 3);
      }
    }
    sh.onBurst?.({ x: sh.x, y: sh.y, z: sh.z });
  }

  function tickSystem(S, dt, isRoom) {
    const d = S.d;
    let alive = false;
    const drag = Math.exp(-3.5 * dt);
    for (let i = 0; i < S.n; i++) {
      const o = i * 16;
      if (d[o + 7] <= 0) continue;
      d[o + 3] += dt;
      if (d[o + 3] >= d[o + 7]) { d[o + 7] = 0; continue; }
      alive = true;
      const kind = d[o + 12];
      if (kind < 0.5) {
        d[o + 4] *= drag; d[o + 5] = d[o + 5] * drag - 1.8 * dt; d[o + 6] *= drag;
      } else if (kind > 2.5) {
        d[o + 5] -= 0.01 * dt;
        if (isRoom) {
          // embers never drift into the head bubble
          const dx = d[o] - head.x, dy = d[o + 1] - head.y, dz = d[o + 2] - head.z;
          if (dx * dx + dy * dy + dz * dz < HEAD_BUBBLE * HEAD_BUBBLE) d[o + 6] = Math.min(d[o + 6], -0.05);
        }
      }
      d[o] += d[o + 4] * dt; d[o + 1] += d[o + 5] * dt; d[o + 2] += d[o + 6] * dt;
    }
    // upload only while something is alive (plus one frame to hide the last ones)
    if (alive || S.wasAlive) S.mesh.instanceMatrix.needsUpdate = true;
    S.wasAlive = alive;
  }

  function update(dt, time, nightFactor, headLocal) {
    if (headLocal) head.copy(headLocal);
    const isNight = nightFactor > 0.5;
    if (isNight !== night) {
      night = isNight;
      sky.mat.blending = night ? AdditiveBlending : NormalBlending;
      sky.mat.uniforms.uNight.value = night ? 1 : 0;
    }
    sky.mat.uniforms.uTime.value = time;
    room.mat.uniforms.uTime.value = time;
    for (const sh of shells) {
      if (!sh.active) continue;
      if (sh.delay > 0) { sh.delay -= dt; continue; }
      sh.y += sh.vy * dt;
      sh.vy -= 3.0 * dt;
      sh.fuse -= dt;
      sh.trailCd -= dt;
      if (sh.trailCd <= 0) { sh.trailCd = 0.03; emit(sky, sh.x, sh.y, sh.z, (Math.random() - 0.5) * 0.2, -1.2, 0, 0xffe7a0, 0.35, 0.08, 0); }
      if (sh.fuse <= 0) { sh.active = false; burst(sh); }
    }
    tickSystem(sky, dt, false);
    tickSystem(room, dt, true);
  }

  function reapplyStencils() { stencilIn(sky.mat); }

  function dispose() {
    for (const S of [sky, room]) { S.mesh.removeFromParent(); S.geo.dispose(); S.mat.dispose(); S.mesh.dispose?.(); }
  }

  return { launch, update, reapplyStencils, dispose };
}

// The Soot World (Kas, 2026-12-08: "rather than a cage ... returning them to
// their own world, and the wall changes into ... really depth, and it shows
// their world"). Kas picked it on the decision card at 09:58.
//
// While Flumpkin Catch plays, the whole glass wall is a window into the
// Flumpkins' home: a dusky valley of soft soot hills going back about five
// metres, a moon, little round soot-mound houses (one for each Flumpkin out
// in the room) and a garland of paper lanterns. At first it is asleep: dim,
// grey and quiet. Push a Flumpkin through the glass (or toss it in) and it
// tumbles down inside, hops to its own house and sits on the doorstep: the
// door and window glow, its lantern lights up in its colour, a pool of warm
// light spreads on the ground and the whole world gets a little brighter.
// When every one is home: a party, the lanterns float up into the sky. Then
// they wave at you; touch the glass and they all come tumbling back out.
//
// How it is drawn: the same stencil trick as the wall's portals
// (glass-wall.js). An invisible mask the size of the wall writes SOOT_REF at
// the glass, and everything in this world is only drawn where the stencil
// holds SOOT_REF, so it is only ever seen through the glass, from any angle.
// SOOT_REF has none of the low bits the wall's dimension tests, so the
// storm never draws over it. The Flumpkins inside are real StarSoots from
// their own 'home' pool, whose shared materials carry the stencil.
//
// Coordinates: the root sits on the glass plane of the game group; x across,
// y up (wall centre = 0), z out of the glass, so the world is at z < 0.
import * as THREE from '@iwsdk/core';
import { textures } from '../kit.js';
import { FLUFF_COLOURS } from './fluffkin-model.js';

export const SOOT_REF = 128;
const DEEP = 5.4;            // the sky is this far behind the glass
const MAX_HOMES = 15;
const POOLS = 16;            // ground light pools: one per house, plus the hearth (unlock 4)
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const rand = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const UPV = V(0, 1, 0);

// only drawn through the glass
function inWorld(obj) {
  obj.traverse(o => {
    for (const m of [].concat(o.material || [])) {
      m.stencilWrite = true; m.stencilRef = SOOT_REF; m.stencilFunc = THREE.EqualStencilFunc; m.stencilFuncMask = 0xff;
      m.stencilFail = m.stencilZFail = m.stencilZPass = THREE.KeepStencilOp;
    }
  });
  return obj;
}

const HASH = `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * vnoise(p); p *= 2.03; a *= 0.5; } return s; }`;

// The colours of the world, asleep and awake.
const SKY_TOP = [new THREE.Color(0x05040c), new THREE.Color(0x1a0f45)];
const SKY_HOR = [new THREE.Color(0x1b1830), new THREE.Color(0xe0708a)];

export function makeSootWorld({ PW, PH, kit, signSide = 1 }) {
  const root = new THREE.Group();
  const base = -PH / 2 - .03;                  // the ground just under the window's bottom edge
  // the ground's height (also used by the Flumpkins inside, so they stand on it)
  function groundH(x, z) {
    const D = -z, rise = smooth((D - .3) / 4.2);
    return base + rise * (.55 + .25 * Math.sin(x * .9 + 1.3) + .15 * Math.sin(x * 2.1 - D * .7))
      + .025 * Math.sin(x * 5.1 + D * 3.7) * Math.sin(D * 4.3) * smooth((D - .2) / .6);
  }
  // the five layers a finished cycle unlocks for good (0 = hidden, 1 = shown)
  const unlockU = Array.from({ length: 5 }, () => ({ value: 0 }));
  const unlockTo = [0, 0, 0, 0, 0];
  const U = {                                  // shared by every shader here
    uT: { value: 0 }, uLight: { value: 0 }, uStorm: { value: 0 },
    uTop: { value: SKY_TOP[0].clone() }, uHor: { value: SKY_HOR[0].clone() },
  };

  // ---- the window: an invisible mask on the glass ----
  const mask = new THREE.Mesh(new THREE.PlaneGeometry(PW - .008, PH - .008), new THREE.MeshBasicMaterial({
    colorWrite: false, depthWrite: false, depthTest: false,
    stencilWrite: true, stencilRef: SOOT_REF, stencilFunc: THREE.AlwaysStencilFunc,
    stencilFail: THREE.ReplaceStencilOp, stencilZFail: THREE.ReplaceStencilOp, stencilZPass: THREE.ReplaceStencilOp,
  }));
  mask.renderOrder = -90;                      // after the wall's own masks (-110 glass, -100 portals)
  mask.position.z = .001;
  root.add(mask);
  const world = new THREE.Group(); root.add(world);

  // ---- the sky: dusk, drifting soot clouds, twinkles, the moon, far hills ----
  const skyW = PW + 16, skyH = PH + 10, skyCY = skyH / 2 - 1.2 - PH / 2;
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(skyW, skyH), new THREE.ShaderMaterial({
    uniforms: { ...U, uMoon: { value: new THREE.Vector2(-signSide * (PW * .6 + .9), 1.35) }, uAura: unlockU[4] },
    vertexShader: `varying vec2 vP; void main() { vP = position.xy + vec2(0.0, ${skyCY.toFixed(3)}); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform float uT, uLight, uAura, uStorm; uniform vec3 uTop, uHor; uniform vec2 uMoon; varying vec2 vP;
      ${HASH}
      void main() {
        float y = vP.y;
        vec3 col = mix(uHor, uTop, smoothstep(-0.3, 2.6, y));
        float n = fbm(vec2(vP.x * 0.35 + uT * 0.012, y * 0.9 - uT * 0.004));
        col = mix(col, col * 1.6 + vec3(0.05, 0.03, 0.08) * (0.4 + uLight), smoothstep(0.5, 0.85, n) * 0.55);
        vec2 g = floor(vP * 9.0), f = fract(vP * 9.0) - 0.5;
        float h = hash(g), tw = step(0.93, h) * smoothstep(0.09, 0.0, length(f - (vec2(hash(g + 3.1), hash(g + 7.7)) - 0.5) * 0.6));
        col += vec3(0.95, 0.9, 1.0) * tw * (0.5 + 0.5 * sin(uT * (1.0 + h * 2.0) + h * 60.0)) * smoothstep(0.2, 1.2, y) * (0.35 + 0.65 * uLight);
        float md = length(vP - uMoon);
        vec3 moon = mix(vec3(0.5, 0.48, 0.62), vec3(1.0, 0.94, 0.82), uLight);
        col += moon * (smoothstep(0.34, 0.32, md) * (0.45 + 0.55 * uLight) * (0.85 + 0.15 * vnoise(vP * 9.0)) + exp(-md * md * 2.5) * 0.3 * (0.25 + uLight));
        // unlock 5: a soft halo round the moon and slow mist ribbons over the far hills
        col += moon * uAura * (exp(-md * md * 0.9) * 0.22 + smoothstep(0.75, 0.45, abs(md - 0.62)) * 0.05);
        float ridge = 0.05 + 0.16 * sin(vP.x * 0.6 + 0.4) + 0.08 * sin(vP.x * 1.7 + 2.0) + 0.03 * sin(vP.x * 4.1);
        float mist = fbm(vec2(vP.x * 0.5 - uT * 0.02, y * 5.0)) * smoothstep(ridge + 0.55, ridge + 0.1, y) * smoothstep(ridge - 0.05, ridge + 0.12, y);
        col += mix(uHor, vec3(0.85, 0.8, 1.0), 0.4) * mist * uAura * 0.35;
        col = mix(col, mix(uHor * 0.5, uTop * 1.3, 0.35), smoothstep(ridge + 0.012, ridge - 0.012, y) * 0.92);
        // the soot storm: the sky goes dark and churns
        float sn = fbm(vec2(vP.x * 0.6 + uT * 0.35, y * 1.3 - uT * 0.12));
        col = mix(col, vec3(0.05, 0.045, 0.08) + vec3(0.12, 0.1, 0.16) * sn, uStorm * 0.75);
        gl_FragColor = vec4(col, 1.0);
      }`,
  }));
  sky.position.set(0, skyCY, -DEEP);
  world.add(sky);

  // ---- the ground: soft soot hills, pools of light round the lit houses ----
  const GW = PW + 14, GD = DEEP + .2, NX = 140, NZ = 70;
  const gGeo = new THREE.PlaneGeometry(GW, GD, NX, NZ).rotateX(-Math.PI / 2);
  {
    const P = gGeo.attributes.position;
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i) - GD / 2 + .05; P.setZ(i, z); P.setY(i, groundH(x, z)); }
    gGeo.computeVertexNormals();
  }
  const pools = Array.from({ length: POOLS }, () => new THREE.Vector4(0, 0, 0, .1));
  const poolCol = Array.from({ length: POOLS }, () => new THREE.Color());
  const ground = new THREE.Mesh(gGeo, new THREE.ShaderMaterial({
    uniforms: { ...U, uPool: { value: pools }, uPoolCol: { value: poolCol } },
    vertexShader: `varying vec3 vP; varying vec3 vN; void main() { vP = position; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform float uT, uLight; uniform vec3 uTop, uHor; uniform vec4 uPool[${POOLS}]; uniform vec3 uPoolCol[${POOLS}];
      varying vec3 vP; varying vec3 vN;
      ${HASH}
      void main() {
        float D = -vP.z;
        vec2 q = vec2(vP.x, D);
        vec3 col = mix(vec3(0.045, 0.035, 0.065), vec3(0.11, 0.08, 0.15), fbm(q * 3.0));
        col *= 0.8 + 0.5 * step(0.75, hash(floor(q * 140.0)));               // fuzz
        float up = clamp(vN.y, 0.0, 1.0);
        col += uTop * 0.9 * (1.0 - up) + uHor * 0.25 * pow(1.0 - up, 3.0);  // hill flanks catch the sky
        vec3 glow = vec3(0.0);
        for (int i = 0; i < ${POOLS}; i++) {
          vec2 d = q - uPool[i].xy;
          glow += uPoolCol[i] * uPool[i].z * exp(-dot(d, d) / uPool[i].w);
        }
        col = col * (0.55 + 0.9 * uLight) + glow * 0.55;
        col = mix(col, uHor * 0.75, smoothstep(0.6, ${DEEP.toFixed(1)}, D) * 0.85);
        gl_FragColor = vec4(col, 1.0);
      }`,
  }));
  world.add(ground);

  // ---- the houses: round soot mounds, the door and window painted on ----
  const moundGeo = new THREE.SphereGeometry(1, 40, 18, 0, Math.PI * 2, 0, Math.PI / 2);
  const moundFrag = `
    uniform float uT, uLight, uLit, uFog, uSeed, uBeckon; uniform vec3 uTop, uHor, uCol, uDoor, uWin;
    varying vec3 vL; varying vec3 vN; varying vec3 vV;
    ${HASH}
    void main() {
      vec3 d = normalize(vL);
      float rim = 1.0 - max(dot(normalize(vN), normalize(vV)), 0.0);
      vec2 fq = vec2(atan(d.x, d.z) * 30.0, d.y * 40.0);
      vec3 col = vec3(0.05, 0.04, 0.07) * (0.75 + 0.6 * hash(floor(fq * 2.0 + uSeed)));
      col += vec3(0.22, 0.16, 0.32) * pow(rim, 2.0) * (0.35 + 0.65 * uLight) + uTop * 0.5 * d.y;
      float lit = max(uLit, uBeckon * (0.35 + 0.35 * sin(uT * 9.0)));
      vec3 warm = mix(uCol, vec3(1.0, 0.78, 0.45), 0.45);
      col += uCol * pow(rim, 3.0) * uLit * 0.6;
      float da = acos(clamp(dot(d, uDoor), -1.0, 1.0));
      float door = smoothstep(0.43, 0.41, da), frame = smoothstep(0.51, 0.49, da) - door;
      vec3 inside = mix(vec3(0.015, 0.01, 0.025), warm * (1.15 + 0.2 * sin(uT * 7.0 + uSeed) * sin(uT * 3.1)), lit) * (1.0 - 0.55 * da / 0.43);
      col = mix(col, inside, door);
      col = mix(col, vec3(0.15, 0.1, 0.2) + uCol * 0.35 * lit, frame * 0.85);
      col += warm * lit * exp(-pow((da - 0.47) * 5.0, 2.0)) * 0.3;
      float wa = acos(clamp(dot(d, uWin), -1.0, 1.0));
      float win = smoothstep(0.15, 0.13, wa), wframe = smoothstep(0.19, 0.17, wa) - win;
      col = mix(col, mix(vec3(0.02, 0.015, 0.04), vec3(1.0, 0.86, 0.55) * (1.0 + 0.2 * sin(uT * 2.0 + uSeed)), lit), win);
      col = mix(col, vec3(0.14, 0.1, 0.18), wframe * 0.8);
      col = mix(col, uHor * 0.75, uFog);
      gl_FragColor = vec4(col, 1.0);
    }`;
  const moundVert = `varying vec3 vL; varying vec3 vN; varying vec3 vV;
    void main() { vL = position; vN = normalMatrix * normal; vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`;
  // three rows, further back = more houses and further apart; the visible width grows with depth
  const rows = [{ D: .75, n: 4, r: .15 }, { D: 1.6, n: 5, r: .19 }, { D: 2.8, n: 6, r: .25 }];
  const homes = [];
  for (const [ri, row] of rows.entries()) {
    const half = (PW / 2) * (1 + row.D / 1.6) * .82;
    for (let i = 0; i < row.n; i++) {
      const x = lerp(-half, half, (i + .5) / row.n) + rand(-.06, .06) * (1 + ri), z = -row.D + rand(-.12, .12);
      const r = row.r * rand(.85, 1.15);
      const mat = new THREE.ShaderMaterial({
        uniforms: { ...U, uLit: { value: 0 }, uBeckon: { value: 0 }, uFog: { value: smooth((row.D - .6) / DEEP) * .75 }, uSeed: { value: Math.random() * 50 },
          uCol: { value: new THREE.Color() }, uDoor: { value: V(rand(-.15, .15), .3, .95).normalize() },
          uWin: { value: V(pick([-1, 1]) * .52, .62, .58).normalize() } },
        vertexShader: moundVert, fragmentShader: moundFrag,
      });
      const m = new THREE.Mesh(moundGeo, mat);
      const gy = groundH(x, z);
      m.position.set(x, gy - r * .1, z); m.scale.set(r, r * .82, r);
      m.rotation.y = Math.atan2(-x * .15, 1);               // turned a little towards the middle
      world.add(m);
      const doorDir = mat.uniforms.uDoor.value.clone().multiply(V(r, r * .82, r)).applyAxisAngle(UPV, m.rotation.y);
      const step = V(x, 0, z).add(V(doorDir.x, 0, doorDir.z).normalize().multiplyScalar(r * 1.05 + .07));
      step.y = groundH(step.x, step.z);
      homes.push({ i: homes.length, m, mat, r, row: ri, x, z, step, taken: null, lit: 0, litTo: 0, ci: 0, flick: 0, door: V(x, gy, z).add(doorDir) });
    }
  }

  // little soot pebbles scattered about, for depth
  const pebbleN = 46;
  const pebbles = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), new THREE.ShaderMaterial({
    uniforms: { ...U },
    vertexShader: `varying vec3 vN; varying vec3 vV; varying float vD; void main() { vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * mat3(instanceMatrix) * normal); vec4 mv = viewMatrix * w; vV = -mv.xyz; vD = -(instanceMatrix * vec4(position, 1.0)).z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uLight; uniform vec3 uTop, uHor; varying vec3 vN; varying vec3 vV; varying float vD;
      void main() { float rim = 1.0 - max(dot(normalize(vN), normalize(vV)), 0.0);
        vec3 col = vec3(0.05, 0.04, 0.07) + vec3(0.2, 0.15, 0.3) * pow(rim, 2.0) * (0.35 + 0.65 * uLight);
        col = mix(col, uHor * 0.75, smoothstep(0.6, ${DEEP.toFixed(1)}, vD) * 0.85); gl_FragColor = vec4(col, 1.0); }`,
  }), pebbleN);
  {
    const M = new THREE.Matrix4(), q = new THREE.Quaternion();
    for (let i = 0; i < pebbleN; i++) {
      let x, z, ok = false;
      for (let k = 0; k < 20 && !ok; k++) {
        z = -rand(.3, 4.2); x = rand(-1, 1) * (PW / 2) * (1 + -z / 1.6);
        ok = homes.every(h => Math.hypot(h.x - x, h.z - z) > h.r + .12 && Math.hypot(h.step.x - x, h.step.z - z) > .14);
      }
      const s = rand(.02, .06) * (1 + -z * .25);
      M.compose(V(x, groundH(x, z) + s * .2, z), q, V(s, s * .8, s)); pebbles.setMatrixAt(i, M);
    }
  }
  world.add(pebbles);

  // ---- lantern garlands: one lantern per house, lit in its owner's colour when it is home ----
  const glowTex = textures().glow;
  const lanternGeo = new THREE.SphereGeometry(1, 16, 12);
  function garland(D, n, top, sag, size) {
    const half = (PW / 2) * (1 + D / 1.6) * .95, pts = [];
    const hangY = x => top - sag * Math.abs(Math.sin(Math.PI * (x + half) / (2 * half) * Math.max(2, Math.round(n / 3))));
    for (let k = 0; k <= 80; k++) { const x = lerp(-half - .2, half + .2, k / 80); pts.push(V(x, hangY(x) + size * 1.4, -D)); }
    const ropeMat = new THREE.MeshBasicMaterial({ color: 0x120c18, transparent: true });
    const rope = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, .0035 * (1 + D * .3), 5), ropeMat);
    world.add(rope);
    const list = [];
    for (let i = 0; i < n; i++) {
      const body = new THREE.Mesh(lanternGeo, new THREE.MeshBasicMaterial({ color: 0x1c1626, toneMapped: false }));
      body.scale.set(size, size * 1.25, size);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
      glow.scale.setScalar(size * 6);
      const g = new THREE.Group(); g.add(body, glow); world.add(g);
      const x = lerp(-half, half, (i + .5) / n);
      const home = V(x, hangY(x) + rand(-.015, .01), -D + rand(-.04, .04));
      g.position.copy(home);
      list.push({ g, body, glow, lit: 0, litTo: 0, col: new THREE.Color(0xffc477), home, float: 0, ph: Math.random() * 6, size });
    }
    return { rope, ropeMat, list };
  }
  const lanternD = 1.15;
  const main = garland(lanternD, MAX_HOMES, (PH / 2 - .1) * (1 + lanternD / 1.6), .07, .032);
  const lanterns = main.list;
  // each house gets the lantern straight above it, by order across
  [...homes].sort((a, b) => a.x - b.x).forEach((h, i) => { h.lantern = i; });
  // unlock 3: a second, deeper garland among the middle-row houses, warm with the world's light
  const deepD = 1.75;
  const deep = garland(deepD, 9, (PH / 2 - .05) * (1 + deepD / 1.6) - .1, .1, .045);

  // ---- fireflies: more and brighter as the world wakes; unlock 1 doubles them and adds golden dust ----
  const FN = 280, FBASE = 140, fPos = new Float32Array(FN * 3), fCol = new Float32Array(FN * 4), fInfo = [];
  for (let i = 0; i < FN; i++) {
    const z = -rand(.15, 4), sx = (PW / 2 + .2) * (1 + -z / 1.6);
    fPos.set([rand(-sx, sx), rand(base + .02, PH / 2 + .3 * -z), z], i * 3);
    fInfo.push({ ph: Math.random() * 7, sp: rand(.4, 1.2), on: Math.random(), y0: fPos[i * 3 + 1] });
  }
  const fGeo = new THREE.BufferGeometry();
  fGeo.setAttribute('position', new THREE.BufferAttribute(fPos, 3)); fGeo.setAttribute('color', new THREE.BufferAttribute(fCol, 4));
  const flies = new THREE.Points(fGeo, new THREE.PointsMaterial({ size: .014, map: glowTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  flies.frustumCulled = false; flies.renderOrder = 5;
  world.add(flies);
  const DN = 160, dPos = new Float32Array(DN * 3), dInfo = [];
  for (let i = 0; i < DN; i++) {
    const row = rows[i % 3], z = -row.D + rand(-.35, .35), sx = (PW / 2 + .2) * (1 + -z / 1.6);
    dPos.set([rand(-sx, sx), rand(base, PH / 2), z], i * 3);
    dInfo.push({ ph: Math.random() * 7, sp: rand(.01, .03) });
  }
  const dGeo = new THREE.BufferGeometry(); dGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
  const dust = new THREE.Points(dGeo, new THREE.PointsMaterial({ size: .006, map: glowTex, color: 0xffd27a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  dust.frustumCulled = false; dust.renderOrder = 5; world.add(dust);

  // ---- unlock 2: glowing mushrooms among the near pebbles (they grow in) ----
  const MN = 26;
  const mushU = { ...U, uGrow: unlockU[1] };
  const mushVert = `uniform float uGrow; attribute vec3 tint; varying vec3 vC; varying vec3 vN;
    void main() { vC = tint; vN = normal; vec3 p = position * uGrow; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.0); }`;
  const caps = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.ShaderMaterial({ uniforms: mushU, vertexShader: mushVert,
    fragmentShader: `uniform float uT, uLight; varying vec3 vC; varying vec3 vN; void main() { float k = 0.75 + 0.25 * sin(uT * 1.7 + vC.r * 20.0); gl_FragColor = vec4(vC * k * (0.8 + 0.6 * vN.y), 1.0); }` }), MN);
  const stems = new THREE.InstancedMesh(new THREE.CylinderGeometry(.18, .24, 1, 8).translate(0, -.5, 0), new THREE.ShaderMaterial({ uniforms: mushU, vertexShader: mushVert,
    fragmentShader: `varying vec3 vC; void main() { gl_FragColor = vec4(vC * 0.35 + vec3(0.05, 0.04, 0.07), 1.0); }` }), MN);
  {
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), tint = new Float32Array(MN * 3);
    const cols = [new THREE.Color(0x5ff2e0), new THREE.Color(0x7fb2ff), new THREE.Color(0xc89bff)];
    let i = 0;
    while (i < MN) {
      // little clusters of 2-4
      const cx = rand(-1, 1) * (PW / 2) * 1.3, cz = -rand(.45, 1.0), n = Math.min(MN - i, 2 + Math.floor(Math.random() * 3));
      if (homes.some(h => Math.hypot(h.x - cx, h.z - cz) < h.r + .08 || Math.hypot(h.step.x - cx, h.step.z - cz) < .12)) continue;
      const col = pick(cols);
      for (let k = 0; k < n; k++, i++) {
        const x = cx + rand(-.05, .05), z = cz + rand(-.04, .04), s = rand(.012, .022), gy = groundH(x, z), h = s * rand(1.4, 2.4);
        M.compose(V(x, gy + h, z), q.setFromEuler(new THREE.Euler(rand(-.15, .15), 0, rand(-.15, .15))), V(s, s * .7, s)); caps.setMatrixAt(i, M);
        M.compose(V(x, gy + h, z), q, V(s, h, s)); stems.setMatrixAt(i, M);
        tint.set([col.r, col.g, col.b], i * 3);
      }
    }
    caps.geometry.setAttribute('tint', new THREE.InstancedBufferAttribute(tint, 3));
    stems.geometry.setAttribute('tint', new THREE.InstancedBufferAttribute(tint, 3));
  }
  world.add(caps, stems);

  // ---- unlock 4: a little hearth glowing on the far ridge, sparks rising ----
  const hx = signSide * PW * .55, hz = -2.85, hy = groundH(hx, hz);
  const hearth = new THREE.Mesh(new THREE.TorusGeometry(.07, .022, 8, 20).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x000000, toneMapped: false }));
  hearth.position.set(hx, hy + .01, hz); world.add(hearth);
  const flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xff9a3c, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  flame.position.set(hx, hy + .06, hz); flame.scale.setScalar(.3); world.add(flame);
  const EN = 40, ePos = new Float32Array(EN * 3), eInfo = [];
  for (let i = 0; i < EN; i++) { eInfo.push({ t: Math.random() * 3, sp: rand(.08, .16), dx: rand(-.04, .04) }); }
  const eGeo = new THREE.BufferGeometry(); eGeo.setAttribute('position', new THREE.BufferAttribute(ePos, 3));
  const embers = new THREE.Points(eGeo, new THREE.PointsMaterial({ size: .012, map: glowTex, color: 0xffa040, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  embers.frustumCulled = false; embers.renderOrder = 5; world.add(embers);

  // ---- progress: a row of little lantern beads on a beam near the glass (no text) ----
  const beamAt = V(signSide * (PW / 2 - .2), PH / 2 - .1, -.15);
  const beam = new THREE.Group(); beam.position.copy(beamAt); world.add(beam);
  const beamBar = new THREE.Mesh(new THREE.BoxGeometry(1, .01, .01), new THREE.MeshBasicMaterial({ color: 0x2a1f38 }));
  beam.add(beamBar);
  const beamStrings = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x2a2036 }));
  beam.add(beamStrings);
  const beadGeo = new THREE.SphereGeometry(1, 14, 10);
  const beads = [];
  for (let i = 0; i < 9; i++) {
    const body = new THREE.Mesh(beadGeo, new THREE.MeshBasicMaterial({ color: 0x1c1626, toneMapped: false }));
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffc070, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    const g = new THREE.Group(); g.add(body, glow); beam.add(g);
    beads.push({ g, body, glow, lit: 0, gold: false, ph: Math.random() * 6, col: new THREE.Color(0xffc070) });
  }
  let beadN = 0, beadBig = false, bigState = 'none';   // bigState: none | waiting (The Big One is out) | home
  function setBeads(n, big) {
    beadN = n; beadBig = big; bigState = 'none';
    const gap = .026, count = n + (big ? 1 : 0), w = gap * (count - 1) + (big ? .012 : 0);
    beamBar.scale.x = w + .05;
    const pts = [];
    beads.forEach((b, i) => {
      b.g.visible = i < count; b.lit = 0; b.gold = big && i === n;
      const r = b.gold ? .016 : .009;
      b.body.scale.setScalar(r); b.glow.scale.setScalar(r * 7);
      b.g.position.set(-w / 2 + gap * i + (b.gold ? .006 : 0), -.028 - r, 0);
      if (i < count) pts.push(V(b.g.position.x, -.005, 0), V(b.g.position.x, b.g.position.y + r * .8, 0));
    });
    pts.push(V(-w / 2 - .01, 0, 0), V(-w / 2 - .01, .5, 0), V(w / 2 + .01, 0, 0), V(w / 2 + .01, .5, 0));
    beamStrings.geometry.dispose(); beamStrings.geometry = new THREE.BufferGeometry().setFromPoints(pts);
  }

  // ---- glow puffs (a Flumpkin coming through, a door lighting up) ----
  const puffs = [];
  function puff(at, color, size = .25, life = .7) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    s.position.copy(at); s.renderOrder = 6; inWorld(s); world.add(s);
    puffs.push({ s, t: 0, life, size });
  }

  // ---- the soot twister: what blows them out of their world each round ----
  // A funnel of soot puffs spiralling up a bending, moving column: each puff
  // has a height, an angle and a speed; the funnel widens towards the top.
  const TW_N = 1200, twPos = new Float32Array(TW_N * 3), twInfo = [];
  for (let i = 0; i < TW_N; i++) twInfo.push({ h: Math.random(), a: Math.random() * Math.PI * 2, sp: rand(4, 9), rr: rand(.6, 1.25), up: rand(.08, .25) });
  const twGeo = new THREE.BufferGeometry(); twGeo.setAttribute('position', new THREE.BufferAttribute(twPos, 3));
  const twDark = new THREE.Points(twGeo, new THREE.PointsMaterial({ size: .09, map: glowTex, color: 0x141019, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
  const twLight = new THREE.Points(twGeo, new THREE.PointsMaterial({ size: .05, map: glowTex, color: 0xa898d8, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  for (const p of [twDark, twLight]) { p.frustumCulled = false; p.renderOrder = 4; p.visible = false; world.add(p); }
  const TW_H = PH / 2 + 2.2;
  const tw = { on: false, t: 0, k: 0, x: 0, z: -3.6, x0: 0, x1: 0, phase: 'off', list: [], onOut: null, gap: 0, queue: [] };
  function twisterAt(h, out) {
    // the column bends and wobbles; h = 0 at the ground, 1 at the top
    const bend = Math.sin(tw.t * 1.3 + h * 2.5) * .18 * h + Math.sin(tw.t * 3.1) * .05;
    out.set(tw.x + bend, groundH(tw.x, tw.z) + h * TW_H, tw.z + Math.cos(tw.t * 1.1 + h * 2) * .1 * h);
    return out;
  }
  const twR = h => (.06 + .95 * Math.pow(h, 1.5)) * tw.k;
  const _tw = V();
  function updateTwister(dt) {
    if (!tw.on) { if (twDark.visible || U.uStorm.value) { twDark.visible = twLight.visible = false; U.uStorm.value = 0; } return; }
    tw.t += dt;
    if (tw.phase === 'gust') {
      // the wind picks up and the lights go out; it forms far back
      tw.k = Math.min(1, tw.k + dt * .7);
      if (tw.t > 1.6) { tw.phase = 'sweep'; tw.ts = tw.t; }
    } else if (tw.phase === 'sweep') {
      // it wanders down the valley towards the glass, sucking them up as it passes
      const k = Math.min(1, (tw.t - tw.ts) / 4.2);
      tw.x = lerp(tw.x0, tw.x1, smooth(k)) + Math.sin(tw.t * 1.7) * .35;
      tw.z = lerp(-3.6, -.55, smooth(k));
      for (const d of tw.list) if (d.state === 'brace' && (Math.hypot(d.pos.x - tw.x, d.pos.z - tw.z) < .5 || k >= 1)) suck(d);
      if (k >= 1 && tw.list.every(d => d.state !== 'brace')) { tw.phase = 'hold'; tw.th = tw.t; }
    } else if (tw.phase === 'hold') {
      // (one that has leapt out is gone from the world but keeps its 'leap' state:
      // counting it kept the twister there for good; Kas 2026-12-08: it must go)
      if (!tw.list.some(d => !d.gone && (d.state === 'sucked' || d.state === 'leap')) && !tw.queue.length) { tw.phase = 'leave'; tw.tl = tw.t; }
    } else if (tw.phase === 'leave') {
      // off over the hills, shrinking; the sky clears
      const k = Math.min(1, (tw.t - tw.tl) / 2.2);
      tw.z = lerp(-.55, -4.2, smooth(k)); tw.x += dt * .3 * Math.sign(tw.x1 || 1);
      tw.k = 1 - smooth(k);
      if (k >= 1) { tw.on = false; tw.phase = 'off'; tw.list = []; tw.k = 0; }
    }
    // let the sucked ones fly out one at a time
    tw.gap -= dt;
    if (tw.queue.length && tw.gap <= 0) {
      const d = tw.queue.shift(); tw.gap = .22;
      d.state = 'leap'; d.t = 0; d.leapFrom = d.pos.clone(); d.leapT = .5; d.onOut = tw.onOut;
      d.leapTo = V(rand(-PW / 2 + .12, PW / 2 - .12), rand(-PH * .2, PH * .3), -.02);
    }
    U.uStorm.value = tw.k;
    const P = twGeo.attributes.position;
    for (let i = 0; i < TW_N; i++) {
      const q = twInfo[i];
      q.h += q.up * dt * (.6 + tw.k); if (q.h > 1) q.h -= 1;
      q.a += q.sp * dt * (1.4 - q.h * .6);
      twisterAt(q.h, _tw);
      const r = twR(q.h) * q.rr;
      P.setXYZ(i, _tw.x + Math.cos(q.a) * r, _tw.y + Math.sin(q.a * 3) * .02, _tw.z + Math.sin(q.a) * r);
    }
    P.needsUpdate = true;
    twDark.material.opacity = .7 * tw.k; twLight.material.opacity = .5 * tw.k;
    twDark.visible = twLight.visible = tw.k > .01;
  }
  function suck(d) {
    d.state = 'sucked'; d.t = 0; d.suckA = Math.atan2(d.pos.z - tw.z, d.pos.x - tw.x); d.suckH = 0;
    if (d.home) { d.home.litTo = 0; d.home.taken = null; const L = lanterns[d.home.lantern ?? 0]; if (L) L.litTo = 0; }
    tw.onSuck?.(d);
  }

  inWorld(world);

  // ---- the Flumpkins at home ----
  const dwellers = [];
  const shadowGeo = new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2);
  const shadowMat = inWorld(new THREE.Mesh(shadowGeo, new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .45, depthWrite: false }))).material;
  const _a = V(), _b = V();
  const BIG_SPOT = V(0, 0, -1.05);
  // A Flumpkin pushed through the glass at `at` (game-group coordinates, on
  // the glass): it tumbles in and goes to the nearest free house. The Big
  // One (big: true) goes to the middle of the valley instead.
  function arrive(ci, at, { r = .0768, pitch = 900, onHome = null, big = false } = {}) {
    let home = null;
    if (!big) {
      const free = homes.filter(h => !h.taken);
      if (!free.length) return null;
      home = free.reduce((b, h) => (Math.abs(h.x - at.x) + h.row * .35 < Math.abs(b.x - at.x) + b.row * .35 ? h : b));
      home.taken = true; home.ci = ci;
    }
    const f = kit.makeFluffkin(ci, r);
    if (big) { f.glow.set(0xffc36b); f.glowK = 2.2; }
    inWorld(f.root); world.add(f.root);
    const shadow = new THREE.Mesh(shadowGeo, shadowMat); shadow.renderOrder = 1; world.add(shadow);
    const d = { f, ci, r, big, home, pitch, onHome, state: 'tumble', t: 0, pos: V(at.x, at.y - r * 1.1, -.04), vel: V(rand(-.15, .15), .5, -.7), yaw: Math.PI, hop: null, act: null, actT: 0, prev: V(), shadow };
    if (big) d.vel.set(0, .3, -.5);
    d.prev.copy(d.pos);
    f.root.position.copy(d.pos);
    dwellers.push(d);
    puff(_a.set(at.x, at.y, -.05), big ? 0xffd28a : FLUFF_COLOURS[ci % FLUFF_COLOURS.length].bulb, big ? .8 : .3, big ? 1 : .6);
    return home ?? true;
  }
  const spotOf = d => d.big ? _b.set(BIG_SPOT.x, groundH(BIG_SPOT.x, BIG_SPOT.z), BIG_SPOT.z) : d.home.step;
  function planHops(d, to) {
    const dist = Math.hypot(to.x - d.pos.x, to.z - d.pos.z);
    const n = Math.max(1, Math.ceil(dist / (d.big ? .45 : .3)));
    const hops = [];
    let from = d.pos.clone();
    for (let k = 1; k <= n; k++) {
      const p = V(lerp(d.pos.x, to.x, k / n), 0, lerp(d.pos.z, to.z, k / n)); p.y = k === n ? to.y : groundH(p.x, p.z);
      hops.push({ from, to: p, h: (d.big ? .05 : .07) + Math.random() * .05, T: (d.big ? .5 : .34) + Math.random() * .06 }); from = p;
    }
    d.hops = hops; d.hop = null;
  }
  let homeCount = 0, total = 0;
  const lightNow = () => total ? Math.min(1, homeCount / total) : 0;
  function reachHome(d) {
    if (d.big) {
      bigState = 'home'; partyT = 0;
      puff(_a.copy(d.pos).addScaledVector(UPV, d.r), 0xffd28a, 1.4, 1.4);
      rumbleK = 1;
      d.onHome?.(homeCount, total, true);
      return;
    }
    const h = d.home;
    h.litTo = 1; homeCount++;
    const L = lanterns[h.lantern ?? 0];
    if (L) { L.litTo = 1; L.col.set(FLUFF_COLOURS[d.ci % FLUFF_COLOURS.length].bulb); }
    const B = beads[homeCount - 1]; if (B && !B.gold) B.col.set(FLUFF_COLOURS[d.ci % FLUFF_COLOURS.length].bulb).lerp(new THREE.Color(0xffd28a), .35);
    puff(_a.copy(h.step).addScaledVector(UPV, h.r * .5), 0xffd28a, .5, .9);
    d.onHome?.(homeCount, total, false);
  }
  let partyT = -1, floatUp = false, outQ = null, rumbleK = 0;
  function updateDweller(d, dt) {
    const f = d.f, h = d.home;
    d.t += dt;
    const opts = { lookAt: headW, still: false, air: false };
    switch (d.state) {
      case 'tumble': {
        d.vel.y -= 3.2 * dt;
        d.pos.addScaledVector(d.vel, dt);
        opts.air = true; opts.wiggle = true; d.yaw += dt * (d.big ? 2 : 5);
        const gy = groundH(d.pos.x, d.pos.z);
        if (d.pos.y <= gy) { d.pos.y = gy; f.squashV -= 6; d.state = 'go'; planHops(d, spotOf(d).clone()); if (d.big) rumbleK = Math.max(rumbleK, .5); }
        break;
      }
      case 'go': case 'out': {
        if (!d.hop) {
          d.hop = d.hops.shift() ?? null; d.t = 0;
          if (!d.hop) {
            if (d.state === 'go') { d.state = 'door'; d.t = 0; d.actT = .2; f.squashV -= 4; reachHome(d); }
            else { d.state = 'leap'; d.t = 0; d.leapFrom = d.pos.clone(); }
            break;
          }
        }
        const H = d.hop, k = Math.min(1, d.t / H.T);
        d.pos.lerpVectors(H.from, H.to, k); d.pos.y += 4 * H.h * k * (1 - k);
        d.yaw = Math.atan2(H.to.x - H.from.x, H.to.z - H.from.z);
        opts.air = k > .1 && k < .9;
        if (k >= 1) { d.hop = null; f.squashV -= 3; if (d.big) rumbleK = Math.max(rumbleK, .25); }
        break;
      }
      case 'door': case 'sneak': {
        // on its doorstep: it faces you and plays, now and then peeks into its house
        d.pos.copy(spotOf(d));
        d.actT -= dt;
        if (d.actT <= 0) { d.act = pick(['wave', 'cheer', 'clap', 'bounce', 'wave2', 'sit', 'sit', 'peek', 'doze']); d.actT = rand(1.6, 3.4); }
        const party = partyT >= 0 && partyT < (floatUp ? 7 : 4);
        let act = party ? 'party' : d.act;
        if (d.state === 'sneak') act = 'nyah';
        let bounce = 0;
        if (act === 'party') { opts.cheer = true; bounce = Math.abs(Math.sin(d.t * 8 + d.pitch)) * (d.big ? .03 : .04); }
        else if (act === 'nyah') { opts.nyah = true; bounce = Math.abs(Math.sin(d.t * 10)) * .015; }
        else if (act === 'wave') opts.wave = d.pitch % 2 > 1 ? 1 : -1;
        else if (act === 'wave2') opts.wave2 = true;
        else if (act === 'cheer') opts.cheer = true;
        else if (act === 'clap') opts.clap = (d.t % 1.4) < 1;
        else if (act === 'bounce') bounce = Math.abs(Math.sin(d.t * 7)) * .03;
        else if (act === 'doze') opts.doze = true;
        else opts.still = true;
        d.pos.y += bounce;
        const toYou = Math.atan2(headL.x - d.pos.x, headL.z - d.pos.z);
        d.yaw = act === 'peek' && h ? Math.atan2(h.x - d.pos.x, h.z - d.pos.z) : toYou;
        if (d.state === 'sneak') {
          // its house light flickers, it giggles and grins at you... then makes a dash for the glass
          h.flick = 1;
          if (d.t > 1.2) { h.flick = 0; if (sneakOk?.() ?? true) sendOut(d, true); else { d.state = 'door'; d.t = 0; } }
        }
        break;
      }
      case 'brace': {
        // the wind is up: it clings on by its doorstep, arms flailing
        d.pos.copy(spotOf(d)); opts.held = true; opts.lookAt = null;
        d.yaw = Math.atan2(tw.x - d.pos.x, tw.z - d.pos.z) + Math.PI + Math.sin(d.t * 9) * .3;
        break;
      }
      case 'sucked': {
        // up and round the twister...
        d.suckA += dt * 8; d.suckH = Math.min(.45, d.suckH + dt * .5);
        twisterAt(d.suckH, _a);
        const r = twR(d.suckH) + d.r;
        d.pos.set(_a.x + Math.cos(d.suckA) * r, _a.y, _a.z + Math.sin(d.suckA) * r);
        d.yaw += dt * 12; opts.air = true; opts.wiggle = true; opts.cheer = true;
        if (d.t > .9 && !d.queued) { d.queued = true; tw.queue.push(d); }
        break;
      }
      case 'leap': {
        // out through the glass: a jump up to the window (flung by the twister: straight at it)
        const k = Math.min(1, d.t / (d.leapT ?? .45));
        d.pos.lerpVectors(d.leapFrom, d.leapTo, k); d.pos.y += (d.leapT ? .1 : .18) * 4 * k * (1 - k);
        d.yaw = 0; opts.air = true;
        if (k >= 1) { d.gone = true; d.onOut?.(d.ci, _b.set(d.pos.x, d.pos.y + d.r, .002), d); }
        break;
      }
      case 'inside': {
        // in it goes, for a sleep (or, The Big One, off over the hills)
        const k = Math.min(1, d.t / .7);
        const to = d.big ? _b.set(d.pos.x, d.pos.y, d.pos.z) : d.home.door;
        d.pos.lerp(to, Math.min(1, dt * 4));
        d.yaw = d.big ? Math.PI : Math.atan2(to.x - d.pos.x, to.z - d.pos.z);
        d.shrink = 1 - smooth(k);
        if (k >= 1) d.gone = true;
        break;
      }
    }
    // smooth turning
    let dy = d.yaw - (d.yawS ?? d.yaw); while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2;
    d.yawS = (d.yawS ?? d.yaw) + dy * Math.min(1, dt * 10);
    f.root.position.copy(d.pos); f.root.rotation.set(0, d.yawS, 0);
    f.root.scale.setScalar(Math.max(.01, d.shrink ?? 1));
    const vel = _a.subVectors(d.pos, d.prev).divideScalar(Math.max(dt, 1e-3)); d.prev.copy(d.pos);
    kit.animateFluffkin(f, dt, vel, opts);
    const gy = groundH(d.pos.x, d.pos.z), above = d.pos.y - gy;
    d.shadow.position.set(d.pos.x, gy + .004, d.pos.z); d.shadow.scale.setScalar(d.r * 1.25 * (1 + above * 2) * (d.shrink ?? 1));
    d.shadow.visible = above < .8;
  }
  function removeDweller(d) {
    world.remove(d.f.root); world.remove(d.shadow); d.f.dispose();
    dwellers.splice(dwellers.indexOf(d), 1);
  }
  // out of its house and back through the glass (sneak: a cheeky one during the round)
  function sendOut(d, sneak = false) {
    const x = clamp(d.pos.x * .5, -PW / 2 + .12, PW / 2 - .12);
    const z = -.18, gy = groundH(x, z);
    d.state = 'out'; d.t = 0; d.hop = null;
    if (sneak) d.onOut = sneakCb;
    planHops(d, V(x, gy, z));
    d.leapTo = V(x, clamp(-PH / 2 + .14, gy, PH / 2 - .2), -.02);
    if (d.home) {
      d.home.litTo = 0; d.home.taken = null;
      const L = lanterns[d.home.lantern ?? 0]; if (L) L.litTo = 0;
    }
    if (sneak) { homeCount = Math.max(0, homeCount - 1); beadFlick = 1; }
  }
  let sneakCb = null, sneakOk = null, beadFlick = 0;

  // ---- rounds ----
  // A new round of n (big: The Big One comes at the end). The light starts
  // dim again; settled Flumpkins stay on their doorsteps until called out.
  function beginRound(n, { big = false } = {}) {
    total = n; homeCount = 0; partyT = -1; floatUp = false; outQ = null;
    setBeads(n, big);
  }
  // count of them hop back out through the glass, one after another; the
  // rest go inside their houses for a sleep. onOut(ci, at, d) for each.
  function callOut(count, onOut) {
    const ds = dwellers.filter(d => d.state === 'door' && !d.big).sort((a, b) => a.home.row - b.home.row || Math.random() - .5);
    const go = ds.slice(0, count);
    for (const d of ds.slice(count)) goInside(d);
    for (const d of dwellers.filter(d => d.big && d.state === 'door')) goInside(d);
    for (const d of go) d.onOut = onOut;
    outQ = { list: go, t: .2, i: 0 };
    return go.length;
  }
  function goInside(d) {
    d.state = 'inside'; d.t = 0;
    if (d.home) { d.home.litTo = 0; d.home.taken = null; const L = lanterns[d.home.lantern ?? 0]; if (L) L.litTo = 0; }
  }
  // a cheeky one sneaks back out (the game says when; false if none can)
  // ok(): asked again when it makes its dash; false = it stays home after all
  function sneakOut(onOut, ok = null) {
    const ds = dwellers.filter(d => d.state === 'door' && !d.big);
    if (!ds.length) return false;
    const d = pick(ds); d.state = 'sneak'; d.t = 0; sneakCb = onOut; sneakOk = ok;
    return d;
  }
  // A new round's twister: makes sure n Flumpkins are at home (new ones pop out
  // of their doors, extra ones go in to sleep), then the storm blows them all
  // out through the glass. onOut(ci, at) for each; colour() picks a new one's colour.
  function storm(n, onOut, colour, { onSuck = null } = {}) {
    for (const d of dwellers.filter(d => d.big && d.state === 'door')) goInside(d);
    let ds = dwellers.filter(d => d.state === 'door' && !d.big);
    for (const d of ds.slice(n)) goInside(d);
    ds = ds.slice(0, n);
    while (ds.length < n) {
      const free = homes.filter(h => !h.taken);
      if (!free.length) break;
      const home = pick(free), ci = colour();
      home.taken = true; home.ci = ci;
      const f = kit.makeFluffkin(ci, .0768);
      inWorld(f.root); world.add(f.root);
      const shadow = new THREE.Mesh(shadowGeo, shadowMat); shadow.renderOrder = 1; world.add(shadow);
      const d = { f, ci, r: .0768, big: false, home, pitch: 900, state: 'door', t: 0, pos: home.step.clone(), yaw: 0, hop: null, act: null, actT: 0, prev: home.step.clone(), shadow };
      dwellers.push(d); ds.push(d);
      home.litTo = .6;
    }
    for (const d of ds) { d.state = 'brace'; d.t = rand(0, 1); d.queued = false; }
    Object.assign(tw, { on: true, t: 0, k: 0, phase: 'gust', list: ds, onOut, onSuck, queue: [], gap: 0 });
    tw.x0 = rand(-1, 1) * PW * .6; tw.x1 = -Math.sign(tw.x0 || 1) * rand(.1, .4) * PW; tw.x = tw.x0; tw.z = -3.6;
    return ds.length;
  }
  function party({ float = false } = {}) { partyT = 0; floatUp = float; }
  function bigOut() { bigState = 'waiting'; }
  // the world shakes a little (The Big One landing); never the player's view
  function rumble(k = 1) { rumbleK = Math.max(rumbleK, k); }
  // the unlocked layers: level 0-5; reveal: the newest one fades in now
  function setUnlocks(level, reveal = false) {
    for (let i = 0; i < 5; i++) {
      unlockTo[i] = i < level ? 1 : 0;
      if (!(reveal && i === level - 1)) unlockU[i].value = unlockTo[i];
    }
  }
  // a held Flumpkin close to the glass: its house calls it (door flickers)
  let beckonX = null;
  function beckon(x) { beckonX = x; }

  const headL = V(0, 0, 1.5), headW = V(0, 1.4, 2);
  let light = 0;
  const WARM = new THREE.Color(1, .8, .5);
  return {
    root, homes, dwellers, lanterns, beads, groundH, beginRound, arrive, callOut, storm, get storming() { return tw.on; }, sneakOut, party, bigOut, rumble, setUnlocks, beckon, unlockU,
    get light() { return light; }, get home() { return homeCount; }, get settled() { return dwellers.filter(d => d.state === 'door' && !d.big).length; },
    update(dt, t, headLocal, headWorld) {
      headL.copy(headLocal); headW.copy(headWorld);
      kit.time.value = t; kit.viewer.copy(headWorld);
      U.uT.value = t;
      light += (lightNow() - light) * Math.min(1, dt * 1.2);
      const L2 = partyT >= 0 ? Math.min(1, light + partyT * 2) : light;
      U.uLight.value = L2;
      U.uTop.value.copy(SKY_TOP[0]).lerp(SKY_TOP[1], L2);
      U.uHor.value.copy(SKY_HOR[0]).lerp(SKY_HOR[1], L2 * .9);
      for (let i = 0; i < 5; i++) unlockU[i].value += (unlockTo[i] - unlockU[i].value) * Math.min(1, dt * .5);
      updateTwister(dt);
      // the world rumbles (The Big One)
      rumbleK = Math.max(0, rumbleK - dt * .8);
      world.position.set(Math.sin(t * 37) * .006 * rumbleK, Math.sin(t * 53) * .004 * rumbleK, 0);
      // houses
      const bx = beckonX;
      let near = null;
      if (bx !== null) near = homes.filter(h => !h.taken).reduce((b, h) => (!b || Math.abs(h.x - bx) + h.row * .35 < Math.abs(b.x - bx) + b.row * .35 ? h : b), null);
      for (const h of homes) {
        h.lit += (h.litTo - h.lit) * Math.min(1, dt * 3);
        const u = h.mat.uniforms;
        const flick = h.flick ? (Math.sin(t * 31) > 0 ? .25 : 1) : 1;
        u.uLit.value = h.lit * flick * (partyT >= 0 ? 1.15 + .15 * Math.sin(t * 6 + h.i) : 1);
        u.uBeckon.value += ((h === near ? 1 : 0) - u.uBeckon.value) * Math.min(1, dt * 6);
        u.uCol.value.set(FLUFF_COLOURS[h.ci % FLUFF_COLOURS.length].bulb);
        pools[h.i].set(h.step.x, -h.step.z + .05, h.lit * flick * 1.1, .05 + h.r * h.r * 2.2);
        poolCol[h.i].copy(u.uCol.value).lerp(WARM, .4);
      }
      // lanterns (at the end of a cycle they float up into the sky)
      if (partyT >= 0) partyT += dt;
      main.ropeMat.opacity = floatUp && partyT > 1 ? Math.max(0, 1 - (partyT - 1) / 2) : Math.min(1, main.ropeMat.opacity + dt);
      for (const [i, L] of lanterns.entries()) {
        L.lit += (L.litTo - L.lit) * Math.min(1, dt * 3);
        const flick = .85 + .15 * Math.sin(t * 9 + L.ph) * Math.sin(t * 3.7 + L.ph);
        L.body.material.color.setRGB(.11, .09, .15).lerp(L.col, L.lit * flick);
        L.glow.material.color.copy(L.col); L.glow.material.opacity = L.lit * .85 * flick;
        if (floatUp && partyT > 1 + i * .12) L.float += dt;
        else if (!floatUp) L.float = Math.max(0, L.float - dt * 2);
        const fy = L.float * L.float * .05 + L.float * .16;
        L.g.position.set(L.home.x + Math.sin(t * 1.3 + L.ph) * .015 * (1 + L.float + rumbleK * 2) + Math.sin(t * 6 + L.ph) * .03 * tw.k, L.home.y + Math.sin(t * 2 + L.ph) * .006 + fy, L.home.z - L.float * .12);
      }
      // unlock 3: the deep garland, warm with the light
      const k3 = unlockU[2].value;
      deep.ropeMat.opacity = k3; deep.rope.visible = k3 > .01;
      for (const L of deep.list) {
        L.g.visible = k3 > .01;
        const flick = .85 + .15 * Math.sin(t * 7 + L.ph);
        L.body.material.color.setRGB(.11, .09, .15).lerp(L.col, (.3 + .7 * L2) * flick * k3);
        L.glow.material.opacity = (.25 + .6 * L2) * flick * k3 * .8;
        L.g.position.set(L.home.x + Math.sin(t * .9 + L.ph) * .02, L.home.y + Math.sin(t * 1.4 + L.ph) * .01, L.home.z);
        L.g.scale.setScalar(Math.max(.01, k3));
      }
      // fireflies (unlock 1: twice as many) and golden dust
      const k1 = unlockU[0].value;
      const P = fGeo.attributes.position, C = fGeo.attributes.color;
      for (let i = 0; i < FN; i++) {
        const s = fInfo[i];
        P.setXYZ(i, P.getX(i) + Math.sin(t * .5 * s.sp + s.ph) * .02 * dt, s.y0 + Math.sin(t * .37 * s.sp + s.ph) * .05 + (floatUp && partyT > 0 ? Math.min(partyT, 6) * .05 : 0), P.getZ(i));
        const on = (s.on < .2 + .8 * L2 ? 1 : .12) * (i < FBASE ? 1 : k1);
        const tw = .5 + .5 * Math.sin(t * 2.3 * s.sp + s.ph * 3);
        C.setXYZW(i, 1, .85 + .1 * tw, .55 + .3 * tw, on * tw * (.35 + .65 * L2));
      }
      P.needsUpdate = true; C.needsUpdate = true;
      dust.material.opacity = k1 * (.35 + .4 * L2); dust.visible = k1 > .01;
      if (dust.visible) {
        const D = dGeo.attributes.position;
        for (let i = 0; i < DN; i++) { const s = dInfo[i]; let y = D.getY(i) + s.sp * dt; if (y > PH / 2 + .3) y = base; D.setXY(i, D.getX(i) + Math.sin(t * .3 + s.ph) * .004 * dt, y); }
        D.needsUpdate = true;
      }
      // unlock 2: mushrooms (grow in through uGrow); unlock 4: the hearth
      caps.visible = stems.visible = unlockU[1].value > .01;
      const k4 = unlockU[3].value;
      hearth.visible = flame.visible = embers.visible = k4 > .01;
      if (hearth.visible) {
        const fl = .8 + .2 * Math.sin(t * 11) * Math.sin(t * 4.3);
        hearth.material.color.setRGB(1, .45, .12).multiplyScalar(k4 * fl);
        flame.material.opacity = .8 * k4 * fl; flame.scale.setScalar(.26 + .05 * fl);
        pools[15].set(hx, -hz, 1.2 * k4 * fl, .18); poolCol[15].setRGB(1, .55, .2);
        const E = eGeo.attributes.position;
        for (let i = 0; i < EN; i++) { const e = eInfo[i]; e.t = (e.t + dt * e.sp * 3) % 3; E.setXYZ(i, hx + e.dx + Math.sin(t * 2 + i) * .01, hy + .04 + e.t * .14, hz); }
        E.needsUpdate = true; embers.material.opacity = k4 * .9;
      } else pools[15].z = 0;
      // the beads: one lights per Flumpkin home; the last one flickers out if a cheeky one sneaks off
      beadFlick = Math.max(0, beadFlick - dt * 1.2);
      for (const [i, b] of beads.entries()) {
        if (!b.g.visible) continue;
        let to;
        if (b.gold) to = bigState === 'home' ? 1.3 : bigState === 'waiting' ? .45 + .45 * Math.sin(t * 5) : 0;
        else to = i < homeCount ? 1 : 0;
        if (!b.gold && i === homeCount && beadFlick > 0) to = Math.sin(t * 30) > 0 ? .8 * beadFlick : 0;
        b.lit += (to - b.lit) * Math.min(1, dt * 6);
        if (b.gold) b.col.set(0xffc95a);
        b.body.material.color.setRGB(.11, .09, .15).lerp(b.col, Math.min(1, b.lit));
        b.glow.material.color.copy(b.col); b.glow.material.opacity = Math.min(1, b.lit) * .9;
        b.g.position.y += Math.sin(t * 1.5 + b.ph) * .00006;
      }
      beam.rotation.z = Math.sin(t * 1.1) * .02 + Math.sin(t * 30) * .01 * rumbleK;
      // puffs
      for (let i = puffs.length - 1; i >= 0; i--) {
        const p = puffs[i]; p.t += dt; const k = p.t / p.life;
        if (k >= 1) { world.remove(p.s); p.s.material.dispose(); puffs.splice(i, 1); continue; }
        p.s.scale.setScalar(p.size * (.4 + .6 * Math.sqrt(k))); p.s.material.opacity = (1 - k) * .9;
      }
      // sending them back out, one every .35 s
      if (outQ) {
        outQ.t -= dt;
        if (outQ.t <= 0 && outQ.i < outQ.list.length) { outQ.t = .35; const d = outQ.list[outQ.i++]; if (dwellers.includes(d) && d.state === 'door') sendOut(d); }
      }
      for (const d of [...dwellers]) { updateDweller(d, dt); if (d.gone) removeDweller(d); }
    },
    dispose() {
      for (const d of [...dwellers]) removeDweller(d);
      for (const p of puffs) p.s.material.dispose();
      root.traverse(o => {
        if (o.geometry && !o.geometry.userData?.shared) o.geometry.dispose();
        for (const m of [].concat(o.material || [])) m.dispose?.();
      });
      root.removeFromParent();
    },
  };
}

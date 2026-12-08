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
  const U = {                                  // shared by every shader here
    uT: { value: 0 }, uLight: { value: 0 },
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
    uniforms: { ...U, uMoon: { value: new THREE.Vector2(-signSide * (PW * .6 + .9), 1.35) } },
    vertexShader: `varying vec2 vP; void main() { vP = position.xy + vec2(0.0, ${skyCY.toFixed(3)}); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform float uT, uLight; uniform vec3 uTop, uHor; uniform vec2 uMoon; varying vec2 vP;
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
        float ridge = 0.05 + 0.16 * sin(vP.x * 0.6 + 0.4) + 0.08 * sin(vP.x * 1.7 + 2.0) + 0.03 * sin(vP.x * 4.1);
        col = mix(col, mix(uHor * 0.5, uTop * 1.3, 0.35), smoothstep(ridge + 0.012, ridge - 0.012, y) * 0.92);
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
  const pools = Array.from({ length: MAX_HOMES }, () => new THREE.Vector4(0, 0, 0, .1));
  const poolCol = Array.from({ length: MAX_HOMES }, () => new THREE.Color());
  const ground = new THREE.Mesh(gGeo, new THREE.ShaderMaterial({
    uniforms: { ...U, uPool: { value: pools }, uPoolCol: { value: poolCol } },
    vertexShader: `varying vec3 vP; varying vec3 vN; void main() { vP = position; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform float uT, uLight; uniform vec3 uTop, uHor; uniform vec4 uPool[${MAX_HOMES}]; uniform vec3 uPoolCol[${MAX_HOMES}];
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
        for (int i = 0; i < ${MAX_HOMES}; i++) {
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
      homes.push({ i: homes.length, m, mat, r, row: ri, x, z, step, active: true, taken: null, lit: 0, litTo: 0, ci: 0, pool: homes.length });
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

  // ---- the lantern garland: one lantern per Flumpkin, lit in its colour when it is home ----
  const glowTex = textures().glow;
  const lanternGeo = new THREE.SphereGeometry(1, 16, 12);
  const lanternD = 1.15;
  const lanternTop = (PH / 2 - .1) * (1 + lanternD / 1.6);
  const lanterns = [];
  const ropeMat = new THREE.MeshBasicMaterial({ color: 0x120c18, transparent: true });
  let rope = null;
  for (let i = 0; i < MAX_HOMES; i++) {
    const body = new THREE.Mesh(lanternGeo, new THREE.MeshBasicMaterial({ color: 0x1c1626, toneMapped: false }));
    body.scale.set(.032, .04, .032);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    glow.scale.setScalar(.2);
    const g = new THREE.Group(); g.add(body, glow); world.add(g);
    lanterns.push({ g, body, glow, lit: 0, litTo: 0, col: new THREE.Color(), home: V(), float: 0, ph: Math.random() * 6 });
  }
  function hangLanterns(n) {
    if (rope) { world.remove(rope); rope.geometry.dispose(); }
    const half = (PW / 2) * (1 + lanternD / 1.6) * .95, sag = .07, pts = [];
    const hangY = x => lanternTop - sag * Math.abs(Math.sin(Math.PI * (x + half) / (2 * half) * Math.max(2, Math.round(n / 3))));
    for (let k = 0; k <= 80; k++) { const x = lerp(-half - .2, half + .2, k / 80); pts.push(V(x, hangY(x) + .045, -lanternD)); }
    rope = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, .0035, 5), ropeMat);
    inWorld(rope); world.add(rope);
    lanterns.forEach((L, i) => {
      L.g.visible = i < n; L.lit = L.litTo = 0; L.float = 0;
      const x = lerp(-half, half, (i + .5) / n);
      L.home.set(x, hangY(x) + rand(-.015, .01), -lanternD + rand(-.04, .04));
      L.g.position.copy(L.home);
    });
    ropeMat.opacity = 1;
  }

  // ---- fireflies: more and brighter as the world wakes ----
  const FN = 140, fPos = new Float32Array(FN * 3), fCol = new Float32Array(FN * 4), fInfo = [];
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

  // ---- the sign: how many are home ----
  const signCanvas = document.createElement('canvas'); signCanvas.width = 512; signCanvas.height = 256;
  const signTex = new THREE.CanvasTexture(signCanvas); signTex.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(.24, .12), new THREE.MeshBasicMaterial({ map: signTex, transparent: true, toneMapped: false }));
  const signAt = V(signSide * (PW / 2 - .17), PH / 2 - .13, -.16);
  sign.position.copy(signAt);
  const stringLines = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints([V(-.09, .06, 0), V(-.09, .4, 0), V(.09, .06, 0), V(.09, .4, 0)]), new THREE.LineBasicMaterial({ color: 0x2a2036 }));
  sign.add(stringLines);
  world.add(sign);
  let signGlow = 0;
  function drawSign(big, small = '') {
    const g = signCanvas.getContext('2d'), w = 512, h = 256;
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#1a1224'; g.strokeStyle = '#6b4fa0'; g.lineWidth = 10;
    g.beginPath(); g.roundRect(8, 8, w - 16, h - 16, 60); g.fill(); g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = '#ffcf7a'; g.shadowBlur = 24; g.fillStyle = '#ffe9b8';
    const fit = (text, px, maxW) => { g.font = `bold ${px}px system-ui, sans-serif`; const m = g.measureText(text).width; if (m > maxW) g.font = `bold ${Math.floor(px * maxW / m)}px system-ui, sans-serif`; };
    fit(big, small ? 96 : 120, w - 70); g.fillText(big, w / 2, small ? h * .4 : h / 2);
    if (small) { g.shadowBlur = 10; fit(small, 54, w - 90); g.fillStyle = '#d9c4ff'; g.fillText(small, w / 2, h * .76); }
    signTex.needsUpdate = true; signGlow = 1;
  }

  // ---- glow puffs (a Flumpkin coming through, a door lighting up) ----
  const puffs = [];
  function puff(at, color, size = .25, life = .7) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    s.position.copy(at); s.renderOrder = 6; inWorld(s); world.add(s);
    puffs.push({ s, t: 0, life, size });
  }

  inWorld(world);

  // ---- the Flumpkins at home ----
  const dwellers = [];
  const shadowGeo = new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2);
  const shadowMat = inWorld(new THREE.Mesh(shadowGeo, new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .45, depthWrite: false }))).material;
  let C_R = .0768;
  const _a = V(), _b = V();
  const UP = V(0, 1, 0);
  // a Flumpkin pushed through the glass at `at` (game-group coordinates, on
  // the glass): it tumbles in and goes home. Returns the house.
  function arrive(ci, at, { r = C_R, pitch = 900, onHome = null } = {}) {
    C_R = r;
    const free = homes.filter(h => h.active && !h.taken);
    if (!free.length) return null;
    // the nearest free house across, a near one first if it is close
    const home = free.reduce((b, h) => (Math.abs(h.x - at.x) + h.row * .35 < Math.abs(b.x - at.x) + b.row * .35 ? h : b));
    home.taken = true; home.ci = ci;
    const f = kit.makeFluffkin(ci, r);
    inWorld(f.root); world.add(f.root);
    const shadow = new THREE.Mesh(shadowGeo, shadowMat); shadow.renderOrder = 1; world.add(shadow);
    const d = { f, ci, home, pitch, onHome, state: 'tumble', t: 0, pos: V(at.x, at.y - r * 1.1, -.04), vel: V(rand(-.15, .15), .5, -.7), yaw: Math.PI, hop: null, act: null, actT: 0, prev: V(), shadow };
    d.prev.copy(d.pos);
    f.root.position.copy(d.pos);
    dwellers.push(d);
    puff(_a.set(at.x, at.y, -.05), FLUFF_COLOURS[ci % FLUFF_COLOURS.length].bulb, .3, .6);
    return home;
  }
  function planHops(d, to) {
    const dist = Math.hypot(to.x - d.pos.x, to.z - d.pos.z);
    const n = Math.max(1, Math.ceil(dist / .3));
    const hops = [];
    let from = d.pos.clone();
    for (let k = 1; k <= n; k++) {
      const p = V(lerp(d.pos.x, to.x, k / n), 0, lerp(d.pos.z, to.z, k / n)); p.y = k === n ? to.y : groundH(p.x, p.z);
      hops.push({ from, to: p, h: .07 + Math.random() * .05, T: .34 + Math.random() * .06 }); from = p;
    }
    d.hops = hops; d.hop = null;
  }
  let homeCount = 0, total = 0;
  const lightNow = () => total ? homeCount / total : 0;
  function reachHome(d) {
    const h = d.home;
    h.litTo = 1; homeCount++;
    const L = lanterns[h.lantern ?? 0];
    if (L) { L.litTo = 1; L.col.set(FLUFF_COLOURS[d.ci % FLUFF_COLOURS.length].bulb); }
    puff(_a.copy(h.step).addScaledVector(UP, h.r * .5), 0xffd28a, .5, .9);
    d.onHome?.(homeCount, total);
  }
  let partyT = -1, outQ = null;
  function updateDweller(d, dt) {
    const f = d.f, h = d.home;
    d.t += dt;
    const opts = { lookAt: headW, still: false, air: false };
    switch (d.state) {
      case 'tumble': {
        d.vel.y -= 3.2 * dt;
        d.pos.addScaledVector(d.vel, dt);
        opts.air = true; opts.wiggle = true; d.yaw += dt * 5;
        const gy = groundH(d.pos.x, d.pos.z);
        if (d.pos.y <= gy) { d.pos.y = gy; f.squashV -= 6; d.state = 'go'; planHops(d, h.step); }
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
        if (k >= 1) { d.hop = null; f.squashV -= 3; }
        break;
      }
      case 'door': {
        // on its doorstep: it faces you and plays, now and then peeks into its house
        d.pos.copy(h.step);
        d.actT -= dt;
        if (d.actT <= 0) { d.act = pick(['wave', 'cheer', 'clap', 'bounce', 'wave2', 'sit', 'sit', 'peek', 'doze']); d.actT = rand(1.6, 3.4); }
        const party = partyT >= 0 && partyT < 6;
        const act = party ? 'party' : d.act;
        let bounce = 0;
        if (act === 'party') { opts.cheer = true; bounce = Math.abs(Math.sin(d.t * 8 + d.pitch)) * .04; }
        else if (act === 'wave') opts.wave = d.pitch % 2 > 1 ? 1 : -1;
        else if (act === 'wave2') opts.wave2 = true;
        else if (act === 'cheer') opts.cheer = true;
        else if (act === 'clap') opts.clap = (d.t % 1.4) < 1;
        else if (act === 'bounce') bounce = Math.abs(Math.sin(d.t * 7)) * .03;
        else if (act === 'doze') opts.doze = true;
        else opts.still = true;
        d.pos.y += bounce;
        const toYou = Math.atan2(headL.x - d.pos.x, headL.z - d.pos.z);
        d.yaw = act === 'peek' ? Math.atan2(h.x - d.pos.x, h.z - d.pos.z) : toYou;
        break;
      }
      case 'leap': {
        // out through the glass: a jump up to the window
        const k = Math.min(1, d.t / .45);
        d.pos.lerpVectors(d.leapFrom, d.leapTo, k); d.pos.y += .18 * 4 * k * (1 - k);
        d.yaw = 0; opts.air = true;
        if (k >= 1) { d.gone = true; d.onOut?.(d.ci, _b.set(d.pos.x, d.pos.y + C_R, .002)); }
        break;
      }
    }
    // smooth turning
    let dy = d.yaw - (d.yawS ?? d.yaw); while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2;
    d.yawS = (d.yawS ?? d.yaw) + dy * Math.min(1, dt * 10);
    f.root.position.copy(d.pos); f.root.rotation.set(0, d.yawS, 0);
    f.root.scale.setScalar(1);
    const vel = _a.subVectors(d.pos, d.prev).divideScalar(Math.max(dt, 1e-3)); d.prev.copy(d.pos);
    kit.animateFluffkin(f, dt, vel, opts);
    const gy = groundH(d.pos.x, d.pos.z), above = d.pos.y - gy;
    d.shadow.position.set(d.pos.x, gy + .004, d.pos.z); d.shadow.scale.setScalar(C_R * 1.25 * (1 + above * 2));
    d.shadow.visible = above < .8;
  }
  function removeDweller(d) {
    world.remove(d.f.root); world.remove(d.shadow); d.f.dispose();
    dwellers.splice(dwellers.indexOf(d), 1);
  }

  // ---- a new round: which houses are used, lanterns hung, the world asleep ----
  function setRound(n) {
    total = n; homeCount = 0; partyT = -1; outQ = null;
    for (const d of [...dwellers]) removeDweller(d);
    // use the nearer houses first, spread across
    const order = [...homes].sort((a, b) => a.row - b.row || Math.random() - .5);
    const use = new Set(order.slice(0, n));
    let li = 0;
    const byX = [...use].sort((a, b) => a.x - b.x);
    for (const h of homes) { h.active = use.has(h); h.m.visible = true; h.taken = null; h.litTo = h.lit = 0; }
    byX.forEach(h => { h.lantern = li++; });
    hangLanterns(n);
  }
  // everyone is home: a party, and the lanterns float up into the sky
  function finale() { partyT = 0; }
  // touch the glass: they all come back out, one after another
  function callOut(onOut) {
    const ds = dwellers.filter(d => d.state === 'door').sort((a, b) => a.home.row - b.home.row || Math.random() - .5);
    outQ = { list: ds, t: 0, i: 0, onOut }; partyT = -1;
  }
  function sendOut(d) {
    const x = clamp(d.pos.x * .5, -PW / 2 + .12, PW / 2 - .12);
    const z = -.18, gy = groundH(x, z);
    d.state = 'out'; d.t = 0; d.hop = null; d.onOut = outQ.onOut;
    planHops(d, V(x, gy, z));
    d.leapTo = V(x, clamp(-PH / 2 + .14, gy, PH / 2 - .2), -.02);
    d.home.litTo = 0;
    const L = lanterns[d.home.lantern ?? 0]; if (L) L.litTo = 0;
    homeCount = Math.max(0, homeCount - 1);
  }
  // a held Flumpkin close to the glass: its house calls it (door flickers)
  let beckonX = null;
  function beckon(x) { beckonX = x; }

  const headL = V(0, 0, 1.5), headW = V(0, 1.4, 2);
  let light = 0;
  return {
    root, homes, dwellers, lanterns, groundH, drawSign, setRound, arrive, finale, callOut, beckon,
    get light() { return light; }, get home() { return homeCount; },
    update(dt, t, headLocal, headWorld) {
      headL.copy(headLocal); headW.copy(headWorld);
      kit.time.value = t; kit.viewer.copy(headWorld);
      U.uT.value = t;
      light += (lightNow() - light) * Math.min(1, dt * 1.2);
      const L2 = partyT >= 0 ? 1 : light;
      U.uLight.value = L2;
      U.uTop.value.copy(SKY_TOP[0]).lerp(SKY_TOP[1], L2);
      U.uHor.value.copy(SKY_HOR[0]).lerp(SKY_HOR[1], L2 * .9);
      // houses
      const bx = beckonX;
      let near = null;
      if (bx !== null) near = homes.filter(h => h.active && !h.taken).reduce((b, h) => (!b || Math.abs(h.x - bx) + h.row * .35 < Math.abs(b.x - bx) + b.row * .35 ? h : b), null);
      for (const h of homes) {
        h.lit += (h.litTo - h.lit) * Math.min(1, dt * 3);
        const u = h.mat.uniforms;
        u.uLit.value = h.lit * (partyT >= 0 ? 1.15 + .15 * Math.sin(t * 6 + h.i) : 1);
        u.uBeckon.value += ((h === near ? 1 : 0) - u.uBeckon.value) * Math.min(1, dt * 6);
        u.uCol.value.set(FLUFF_COLOURS[h.ci % FLUFF_COLOURS.length].bulb);
        h.m.visible = h.active;
        const P = pools[h.i];
        P.set(h.step.x, -h.step.z + .05, h.active ? h.lit * 1.1 : 0, .05 + h.r * h.r * 2.2);
        poolCol[h.i].copy(u.uCol.value).lerp(new THREE.Color(1, .8, .5), .4);
      }
      // lanterns
      if (partyT >= 0) partyT += dt;
      ropeMat.opacity = partyT > 1 ? Math.max(0, 1 - (partyT - 1) / 2) : 1;
      for (const [i, L] of lanterns.entries()) {
        if (!L.g.visible) continue;
        L.lit += (L.litTo - L.lit) * Math.min(1, dt * 3);
        const flick = .85 + .15 * Math.sin(t * 9 + L.ph) * Math.sin(t * 3.7 + L.ph);
        L.body.material.color.setRGB(.11, .09, .15).lerp(L.col, L.lit * flick);
        L.glow.material.color.copy(L.col); L.glow.material.opacity = L.lit * .85 * flick;
        L.glow.scale.setScalar(.16 + .06 * L.lit);
        if (partyT > 1 + i * .12) L.float += dt;
        else if (partyT < 0) L.float = Math.max(0, L.float - dt * 2);
        const fy = L.float * L.float * .05 + L.float * .16;
        L.g.position.set(L.home.x + Math.sin(t * 1.3 + L.ph) * .015 * (1 + L.float), L.home.y + Math.sin(t * 2 + L.ph) * .006 + fy, L.home.z - L.float * .12);
      }
      // fireflies
      const P = fGeo.attributes.position, C = fGeo.attributes.color;
      for (let i = 0; i < FN; i++) {
        const s = fInfo[i];
        P.setXYZ(i, P.getX(i) + Math.sin(t * .5 * s.sp + s.ph) * .02 * dt, s.y0 + Math.sin(t * .37 * s.sp + s.ph) * .05 + (partyT > 0 ? Math.min(partyT, 6) * .05 : 0), P.getZ(i));
        const on = s.on < .2 + .8 * L2 ? 1 : .12;
        const tw = .5 + .5 * Math.sin(t * 2.3 * s.sp + s.ph * 3);
        C.setXYZW(i, 1, .85 + .1 * tw, .55 + .3 * tw, on * tw * (.35 + .65 * L2));
      }
      P.needsUpdate = true; C.needsUpdate = true;
      // the sign glows a moment when it changes
      signGlow = Math.max(0, signGlow - dt * 1.5);
      sign.scale.setScalar(1 + signGlow * .08);
      sign.rotation.z = Math.sin(t * 1.1) * .03;
      // puffs
      for (let i = puffs.length - 1; i >= 0; i--) {
        const p = puffs[i]; p.t += dt; const k = p.t / p.life;
        if (k >= 1) { world.remove(p.s); p.s.material.dispose(); puffs.splice(i, 1); continue; }
        p.s.scale.setScalar(p.size * (.4 + .6 * Math.sqrt(k))); p.s.material.opacity = (1 - k) * .9;
      }
      // sending them back out, one every .35 s
      if (outQ) {
        outQ.t -= dt;
        if (outQ.t <= 0 && outQ.i < outQ.list.length) { outQ.t = .35; const d = outQ.list[outQ.i++]; if (dwellers.includes(d)) sendOut(d); }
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
      if (rope) rope.geometry.dispose();
      signTex.dispose();
      root.removeFromParent();
    },
  };
}

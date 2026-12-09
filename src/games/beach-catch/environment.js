// Beach Catch: the sunlit cove behind the wall, and the driftwood window frame in the room.
//
// Behind the wall (all in `root`, a child of the game group, z < 0):
// - A self-owned stencil window (the DEPTH-WINDOW recipe, docs/DEPTH-WINDOW.md): an invisible
//   mask over the frame's opening writes the game's own stencil bit (WORLD_BIT 0x80, write mask
//   0x80, so the hub's portal bits 0x01..0x1f and the unfold window 0x40 are never touched) and
//   every cove material draws only where that bit is set. The core's unfold clip
//   (clipToWindow, userData.pwClip) overwrites game materials while the game opens; applyStencil()
//   puts ours back once it lets go.
// - A curved 3D sand floor from the wall to 4.8 m deep (tiled sand albedo + normal map, lit
//   by a fixed sun), its far edge rolling down over a soft lip to hide the join.
// - The beach hut (GLB) on the left with a catenary string of 8 lantern bulbs (rally tracker),
//   coastal rocks (one InstancedMesh) along the far flanks.
// - Four concentric curved shells (cylinder arcs centred on the player's eye when the game
//   opened): L3 canopy fronds 5.8 m, L2 cliffs 10 m (7% wider so its cliff edges overlap L1's
//   cutouts from anywhere in the room), L1 bay 12.5 m, L0 sky 24 m. L2 and L3 use a small
//   normal-mapped shader that adds coloured bounce light from the flying beach ball.
// In the room (`free`): a weathered-driftwood window frame and sill standing 18 cm out of the
// wall, no glass, so the ball flies between the worlds through open air.
// Nothing here allocates per frame.
import {
  Group, Mesh, InstancedMesh, Object3D, PlaneGeometry, BufferGeometry, Float32BufferAttribute,
  SphereGeometry, TubeGeometry, CatmullRomCurve3, Vector3, Color,
  MeshBasicMaterial, ShaderMaterial, TextureLoader, SRGBColorSpace, RepeatWrapping, ClampToEdgeWrapping,
  AlwaysStencilFunc, EqualStencilFunc, ReplaceStencilOp, KeepStencilOp, FrontSide, DoubleSide,
  CustomBlending, OneFactor, AddEquation, LinearMipmapLinearFilter, DataTexture,
} from '@iwsdk/core';
import { canvasTex } from '../kit.js';
import { frameDims } from './logic.js';

import skyUrl from './assets/cove_l0_sky.webp?url';
import bayUrl from './assets/cove_l1_bay.webp?url';
import cliffsUrl from './assets/cove_l2_cliffs.webp?url';
import cliffsNUrl from './assets/cove_l2_cliffs_normal.webp?url';
import canopyUrl from './assets/cove_l3_canopy.webp?url';
import canopyNUrl from './assets/cove_l3_canopy_normal.webp?url';
import sandUrl from './assets/sand_albedo.webp?url';
import sandNUrl from './assets/sand_normal.webp?url';

export const WORLD_BIT = 0x80;
export const FRAME_DEPTH = 0.18;    // the driftwood frame stands this far out of the wall
export const SAND_DEPTH = 4.8;      // the 3D sand runs this far back
export const HUT = { x: -2.35, z: -4.1, rot: 0.55, scale: 0.85 };
export const BULBS = 8;
const MASK_ORDER = -60;

// ---------- stencil ----------
export function stencilIn(m) {
  m.stencilWrite = true; m.stencilRef = WORLD_BIT; m.stencilFunc = EqualStencilFunc;
  m.stencilFuncMask = WORLD_BIT; m.stencilWriteMask = 0;
  m.stencilFail = m.stencilZFail = m.stencilZPass = KeepStencilOp;
}

// ---------- shared light: a warm late-morning sun, sky ambient and the ball's bounce ----------
// One uniforms object feeds every lit cove material.
export function createLight() {
  return {
    uSun: { value: new Vector3(0.35, 0.85, 0.4).normalize() }, // world space, set each frame
    uSunCol: { value: new Color(1.0, 0.92, 0.78) },
    uAmb: { value: new Color(0.52, 0.6, 0.72) },
    uBall: { value: new Vector3(0, -100, 0) },                 // world position of the ball
    uBallCol: { value: new Color(1, 0.5, 0.3) },
    uBallK: { value: 0 },
  };
}

const LIT_VERT = /* glsl */`
  varying vec2 vUv; varying vec3 vN; varying vec3 vW;
  void main() {
    vUv = uv;
    vec4 p = vec4(position, 1.0); vec3 n = normal;
    #ifdef USE_INSTANCING
      p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
    #endif
    vec4 w = modelMatrix * p;
    vW = w.xyz; vN = normalize(mat3(modelMatrix) * n);
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
const LIT_FRAG = /* glsl */`
  uniform sampler2D map; uniform vec3 uTint; uniform float uEmis;
  uniform vec3 uSun; uniform vec3 uSunCol; uniform vec3 uAmb;
  uniform vec3 uBall; uniform vec3 uBallCol; uniform float uBallK;
  varying vec2 vUv; varying vec3 vN; varying vec3 vW;
  void main() {
    vec3 alb = texture2D(map, vUv).rgb * uTint;
    vec3 N = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
    float d = dot(N, uSun);
    vec3 light = uAmb + uSunCol * smoothstep(-0.25, 0.85, d) * 0.95;
    vec3 tb = uBall - vW; float dist = length(tb);
    light += uBallCol * uBallK * max(dot(N, tb / max(dist, 1e-3)), 0.0) / (1.0 + dist * dist * 3.0);
    gl_FragColor = vec4(alb * light + alb * uEmis, 1.0);
    #include <colorspace_fragment>
  }
`;
// A lit, stencilled material for the hut, rocks and the companion.
let white = null;
export function litMaterial(light, map, tint = 0xffffff, emis = 0) {
  if (!map) { white ??= new DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); white.needsUpdate = true; map = white; }
  const m = new ShaderMaterial({
    vertexShader: LIT_VERT, fragmentShader: LIT_FRAG,
    uniforms: { ...light, map: { value: map }, uTint: { value: new Color(tint) }, uEmis: { value: emis } },
  });
  return m;
}

// L2 / L3: albedo + camera-facing 3D normal map, lit by the sun and the flying ball.
const SHELL_FRAG = /* glsl */`
  uniform sampler2D map; uniform sampler2D nmap; uniform float uLift;
  uniform vec3 uSun; uniform vec3 uSunCol; uniform vec3 uAmb;
  uniform vec3 uBall; uniform vec3 uBallCol; uniform float uBallK;
  varying vec2 vUv; varying vec3 vN; varying vec3 vW; varying vec3 vT;
  void main() {
    vec4 a = texture2D(map, vUv);
    if (a.a < 0.02) discard;
    vec3 n = normalize(texture2D(nmap, vUv).rgb * 2.0 - 1.0);
    vec3 Nf = normalize(vN), T = normalize(vT), B = cross(Nf, T);
    vec3 N = normalize(T * n.x + B * n.y + Nf * n.z);
    vec3 light = uAmb * 0.8 + uSunCol * max(dot(N, uSun), 0.0) * 0.55 + uLift;
    vec3 tb = uBall - vW; float dist = length(tb);
    light += uBallCol * uBallK * 1.6 * max(dot(N, tb / max(dist, 1e-3)), 0.0) * smoothstep(9.0, 0.0, dist);
    gl_FragColor = vec4(a.rgb * light, a.a);
    #include <colorspace_fragment>
  }
`;
const SHELL_VERT = /* glsl */`
  attribute vec3 tangent3;
  varying vec2 vUv; varying vec3 vN; varying vec3 vW; varying vec3 vT;
  void main() {
    vUv = uv;
    vec4 w = modelMatrix * vec4(position, 1.0);
    vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vT = normalize(mat3(modelMatrix) * tangent3);
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

// A cylinder arc centred on the eye E: radius R, horizontal half-angle hA, vertical angles
// [vA0, vA1] (radians, 0 = eye level). Normals face the eye; tangent3 runs along +u.
function arcGeometry(E, R, hA, vA0, vA1, NX = 24, NY = 8) {
  const pos = [], nor = [], uv = [], tan = [], idx = [];
  for (let j = 0; j <= NY; j++) {
    const v = j / NY, th = vA0 + (vA1 - vA0) * v;
    for (let i = 0; i <= NX; i++) {
      const u = i / NX, ph = -hA + 2 * hA * u;
      const s = Math.sin(ph), c = Math.cos(ph);
      pos.push(E.x + R * s, E.y + R * Math.tan(th), E.z - R * c);
      nor.push(-s, 0, c);
      tan.push(c, 0, s);
      uv.push(u, v);
    }
  }
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    const a = j * (NX + 1) + i, b = a + 1, cc = a + NX + 1, d = cc + 1;
    idx.push(a, d, b, a, cc, d);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  g.setAttribute('tangent3', new Float32BufferAttribute(tan, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

// A soft round shadow texture (shared by every contact shadow).
export function shadowTexture() {
  return canvasTex(64, 64, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    gr.addColorStop(0, 'rgba(60,35,10,0.55)'); gr.addColorStop(0.55, 'rgba(60,35,10,0.28)'); gr.addColorStop(1, 'rgba(60,35,10,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
}

// seeded random (build time)
function seeded(s) { return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

// ---------- the cove ----------
// PW, PH: wall size; sandY: sand height (wall-local); eye: {x,y,z} nominal eye; win: the opening
// {x0,x1,y0,y1}. Returns the pieces the game moves, plus update/dispose.
export function createCove({ PW, PH, sandY, eye, opening, light, renderer = null }) {
  const root = new Group();
  const own = [], mats = [];
  const keep = x => { own.push(x); return x; };
  const wmat = m => { mats.push(m); own.push(m); return m; };
  const loader = new TextureLoader();
  const aniso = Math.min(4, renderer?.capabilities?.getMaxAnisotropy?.() ?? 4);
  const tex = (url, srgb = true, repeat = false) => {
    const t = keep(loader.load(url));
    if (srgb) t.colorSpace = SRGBColorSpace;
    t.wrapS = t.wrapT = repeat ? RepeatWrapping : ClampToEdgeWrapping;
    t.anisotropy = aniso;
    t.minFilter = LinearMipmapLinearFilter;
    return t;
  };

  // ---- the mask: the frame's opening writes WORLD_BIT ----
  const ow = opening.x1 - opening.x0, oh = opening.y1 - opening.y0;
  const maskMat = keep(new MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false, side: FrontSide }));
  const mask = new Mesh(keep(new PlaneGeometry(ow, oh)), maskMat);
  mask.position.set((opening.x0 + opening.x1) / 2, (opening.y0 + opening.y1) / 2, 0);
  mask.renderOrder = MASK_ORDER;
  root.add(mask);
  function applyStencil() {
    if (!maskMat.userData.pwClip) {
      maskMat.stencilWrite = true; maskMat.stencilRef = WORLD_BIT; maskMat.stencilFunc = AlwaysStencilFunc;
      maskMat.stencilWriteMask = WORLD_BIT; maskMat.stencilFuncMask = 0xff;
      maskMat.stencilFail = maskMat.stencilZFail = maskMat.stencilZPass = ReplaceStencilOp;
    }
    for (const m of mats) if (!m.userData.pwClip) stencilIn(m);
  }

  // ---- angles of the window as the player sees it (for the shells' frustum fit) ----
  const ez = Math.max(0.8, eye.z);
  const winH = Math.atan(Math.max(Math.abs(opening.x0 - eye.x), Math.abs(opening.x1 - eye.x)) / ez);
  const winTop = Math.atan((opening.y1 - eye.y) / ez), winBot = Math.atan((opening.y0 - eye.y) / ez);
  // the sand's far lip as seen from the eye: the bay's own sand must start below it
  const lipA = Math.atan((sandY - 0.25 - eye.y) / (ez + SAND_DEPTH));
  const E = { x: eye.x * 0.5, y: eye.y, z: ez };
  // bay and cliffs: the painting's horizon (v = 0.5) at eye level
  const vHalf = Math.max(Math.abs(winBot) * 1.25, Math.abs(winTop) * 1.25, -lipA + 0.07, 0.2);
  const hHalf = Math.min(1.25, Math.max(winH * 1.3, vHalf * 1.55));

  // L0 sky: opaque, far, wide
  const skyMat = wmat(new MeshBasicMaterial({ map: tex(skyUrl), depthWrite: true, side: DoubleSide }));
  const sky = new Mesh(keep(arcGeometry(E, ez + 24, 1.35, -0.75, 0.75, 32, 10)), skyMat);
  sky.renderOrder = -20;
  // L1 bay
  const bayMat = wmat(new MeshBasicMaterial({ map: tex(bayUrl), transparent: true, depthWrite: false, alphaTest: 0.02, side: DoubleSide }));
  const bay = new Mesh(keep(arcGeometry(E, ez + 12.5, hHalf, -vHalf, vHalf)), bayMat);
  bay.renderOrder = 1;
  // L2 cliffs (7% wider than the bay's fit) and L3 canopy (fitted to the window's top corners)
  const shellMat = (map, nmap, lift) => wmat(new ShaderMaterial({
    vertexShader: SHELL_VERT, fragmentShader: SHELL_FRAG, transparent: true, depthWrite: false, side: DoubleSide,
    uniforms: { ...light, map: { value: map }, nmap: { value: nmap }, uLift: { value: lift } },
  }));
  const cliffs = new Mesh(keep(arcGeometry(E, ez + 10, hHalf * 1.07, -vHalf, vHalf)), shellMat(tex(cliffsUrl), tex(cliffsNUrl, false), 0.28));
  cliffs.renderOrder = 2;
  const cA0 = Math.min(winBot, -0.1) * 1.15, cA1 = Math.max(winTop, 0.12) * 1.15;
  const canopy = new Mesh(keep(arcGeometry(E, ez + 5.8, winH * 1.22, cA0, cA1, 16, 6)), shellMat(tex(canopyUrl), tex(canopyNUrl, false), 0.22));
  canopy.renderOrder = 3;
  root.add(sky, bay, cliffs, canopy);

  // ---- 3D sand: x widens with depth, far edge rolls down over a soft lip ----
  {
    const NX = 24, NZ = 20, pos = [], nor = [], uv = [], idx = [];
    const rnd = seeded(7);
    const bumps = Array.from({ length: 6 }, () => [rnd() * 6 - 3, -rnd() * 4.2 - 0.4, 0.4 + rnd() * 0.8, (rnd() - 0.3) * 0.09]);
    const hAt = (x, z) => {
      let h = 0;
      for (const [bx, bz, r, a] of bumps) h += a * Math.exp(-((x - bx) ** 2 + (z - bz) ** 2) / (r * r));
      const d = -z;
      if (d > SAND_DEPTH - 0.3) { const k = (d - SAND_DEPTH + 0.3) / 0.9; h -= 0.55 * k * k; }
      return h * Math.min(1, d / 0.5);
    };
    for (let j = 0; j <= NZ; j++) {
      const v = j / NZ, z = -(v * (SAND_DEPTH + 0.6));
      const half = 1.8 + -z * 1.25;
      for (let i = 0; i <= NX; i++) {
        const x = -half + 2 * half * (i / NX);
        const y = sandY + hAt(x, z);
        pos.push(x, y, z);
        const e = 0.05, nx = hAt(x - e, z) - hAt(x + e, z), nz = hAt(x, z - e) - hAt(x, z + e);
        const l = Math.hypot(nx, 2 * e, nz);
        nor.push(nx / l, 2 * e / l, nz / l);
        uv.push(x / 1.3, -z / 1.3);
      }
    }
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      const a = j * (NX + 1) + i, b = a + 1, c = a + NX + 1, d = c + 1;
      idx.push(a, b, d, a, d, c);
    }
    const g = keep(new BufferGeometry());
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    const sandMat = wmat(new ShaderMaterial({
      vertexShader: LIT_VERT,
      fragmentShader: /* glsl */`
        uniform sampler2D map; uniform sampler2D nmap;
        uniform vec3 uSun; uniform vec3 uSunCol; uniform vec3 uAmb;
        uniform vec3 uBall; uniform vec3 uBallCol; uniform float uBallK;
        uniform vec3 uFar; uniform vec3 uX; uniform vec3 uZ; uniform float uWallZ;
        varying vec2 vUv; varying vec3 vN; varying vec3 vW;
        void main() {
          vec3 alb = texture2D(map, vUv).rgb * vec3(1.06, 1.0, 0.9);
          vec3 n = texture2D(nmap, vUv).rgb * 2.0 - 1.0;
          vec3 Nf = normalize(vN);
          vec3 N = normalize(uX * n.x - uZ * n.y + Nf * n.z * 1.4);
          vec3 light = uAmb + uSunCol * max(dot(N, uSun), 0.0) * 0.9;
          vec3 tb = uBall - vW; float dist = length(tb);
          light += uBallCol * uBallK * max(dot(N, tb / max(dist, 1e-3)), 0.0) / (1.0 + dist * dist * 3.0);
          vec3 col = alb * light;
          // distance haze toward the painted bay's sand
          float far = smoothstep(2.2, 5.2, length(vW - cameraPosition) - uWallZ);
          gl_FragColor = vec4(mix(col, uFar, far * 0.55), 1.0);
          #include <colorspace_fragment>
        }
      `,
      uniforms: {
        ...light, map: { value: tex(sandUrl, true, true) }, nmap: { value: tex(sandNUrl, false, true) },
        uFar: { value: new Color(0.93, 0.83, 0.64) }, uX: { value: new Vector3(1, 0, 0) }, uZ: { value: new Vector3(0, 0, 1) },
        uWallZ: { value: ez },
      },
    }));
    const sand = new Mesh(g, sandMat);
    sand.renderOrder = -10;
    root.add(sand);
    root.userData.sandMat = sandMat;
    root.userData.sandHeight = hAt;
  }

  // ---- hut lanterns: a catenary wire and 8 bulbs (unlit until the rally lights them) ----
  const hutGroup = new Group();
  hutGroup.position.set(HUT.x, sandY, HUT.z);
  hutGroup.rotation.y = HUT.rot;
  hutGroup.scale.setScalar(HUT.scale);
  root.add(hutGroup);
  const wirePts = [];
  const WL = -1.25, WR = 1.25, WY = 1.82, WZ = 1.62, SAG = 0.22;
  for (let i = 0; i <= 16; i++) {
    const u = i / 16, x = WL + (WR - WL) * u;
    wirePts.push(new Vector3(x, WY - SAG * (1 - Math.cosh((u - 0.5) * 2.2) / Math.cosh(1.1)) / (1 - 1 / Math.cosh(1.1)), WZ));
  }
  const wireCurve = new CatmullRomCurve3(wirePts);
  const wireMat = wmat(new MeshBasicMaterial({ color: 0x3a2a1c }));
  const wire = new Mesh(keep(new TubeGeometry(wireCurve, 32, 0.006, 4, false)), wireMat);
  hutGroup.add(wire);
  const bulbMat = wmat(new MeshBasicMaterial({ color: 0xffffff }));
  const bulbs = new InstancedMesh(keep(new SphereGeometry(0.038, 10, 8)), bulbMat, BULBS);
  const glowMat = wmat(new ShaderMaterial({
    vertexShader: /* glsl */`
      varying vec2 vUv; varying vec3 vCol;
      void main() {
        vUv = uv; vCol = instanceColor;
        vec4 c = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float s = length(instanceMatrix[0].xyz);
        c.xy += position.xy * s;
        gl_Position = projectionMatrix * c;
      }
    `,
    fragmentShader: /* glsl */`
      varying vec2 vUv; varying vec3 vCol;
      void main() { float d = length(vUv - 0.5) * 2.0; float k = pow(max(0.0, 1.0 - d), 2.2); gl_FragColor = vec4(vCol * k, 1.0); }
    `,
    transparent: true, depthWrite: false, blending: CustomBlending,
    blendSrc: OneFactor, blendDst: OneFactor, blendEquation: AddEquation,
  }));
  const glows = new InstancedMesh(keep(new PlaneGeometry(1, 1)), glowMat, BULBS);
  glows.renderOrder = 6;
  const bulbPos = [];
  const tmpO = new Object3D(), tmpC = new Color();
  for (let i = 0; i < BULBS; i++) {
    const p = wireCurve.getPointAt((i + 0.5) / BULBS);
    p.y -= 0.045;
    bulbPos.push(p);
    tmpO.position.copy(p); tmpO.scale.setScalar(1); tmpO.updateMatrix();
    bulbs.setMatrixAt(i, tmpO.matrix);
    tmpO.scale.setScalar(0.32); tmpO.updateMatrix();
    glows.setMatrixAt(i, tmpO.matrix);
    bulbs.setColorAt(i, tmpC.set(0x5a4632));
    glows.setColorAt(i, tmpC.set(0x000000));
  }
  bulbs.frustumCulled = glows.frustumCulled = false;
  hutGroup.add(bulbs, glows);
  const lit = new Float32Array(BULBS);   // 0..1 per bulb (eases in)
  let litN = 0, party = 0;

  // ---- contact shadows: companion and ball on the sand (one InstancedMesh of 2) ----
  const shTex = keep(shadowTexture());
  const shMat = wmat(new MeshBasicMaterial({ map: shTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  const shGeo = keep(new PlaneGeometry(1, 1)); shGeo.rotateX(-Math.PI / 2);
  const shadows = new InstancedMesh(shGeo, shMat, 2);
  shadows.frustumCulled = false; shadows.renderOrder = 4;
  root.add(shadows);
  function setShadow(i, x, z, size, k) {
    const hAt = root.userData.sandHeight;
    tmpO.position.set(x, sandY + hAt(x, z) + 0.002, z);
    tmpO.rotation.set(0, 0, 0);
    tmpO.scale.set(size * k + 1e-4, 1, size * k + 1e-4); tmpO.updateMatrix();
    shadows.setMatrixAt(i, tmpO.matrix);
    shadows.instanceMatrix.needsUpdate = true;
  }

  // ---- sand puffs (pooled, stencilled) ----
  const PUFFS = 28;
  const puffMat = wmat(new MeshBasicMaterial({ color: 0xf2d79b, transparent: true, opacity: 0.85, depthWrite: false }));
  const puffs = new InstancedMesh(keep(new SphereGeometry(1, 7, 5)), puffMat, PUFFS);
  puffs.frustumCulled = false; puffs.renderOrder = 5;
  const puffState = Array.from({ length: PUFFS }, () => ({ life: 0, max: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: 0.03 }));
  let puffNext = 0;
  tmpO.scale.setScalar(0); tmpO.updateMatrix();
  for (let i = 0; i < PUFFS; i++) puffs.setMatrixAt(i, tmpO.matrix);
  root.add(puffs);
  function puff(x, z, n = 4, spread = 0.6, dirX = 0, dirZ = 0) {
    const hAt = root.userData.sandHeight;
    for (let k = 0; k < n; k++) {
      const p = puffState[puffNext]; puffNext = (puffNext + 1) % PUFFS;
      p.life = p.max = 0.45 + Math.random() * 0.35;
      p.x = x + (Math.random() - 0.5) * 0.12; p.z = z + (Math.random() - 0.5) * 0.12; p.y = sandY + hAt(x, z) + 0.03;
      p.vx = (Math.random() - 0.5) * spread + dirX; p.vz = (Math.random() - 0.5) * spread + dirZ; p.vy = 0.5 + Math.random() * 0.7;
      p.s = 0.025 + Math.random() * 0.03;
    }
  }

  return {
    root, applyStencil, bulbPos, hutGroup, setShadow, puff, materials: mats,
    sandHeight: (x, z) => root.userData.sandHeight(x, z),
    // the rally tracker: n bulbs lit (0..8); party: all twinkle
    setBulbs(n, isParty = false) { litN = n; if (isParty) party = 3.5; },
    update(dt, time) {
      // bulbs ease on, flicker warmly; in a party they chase
      if (party > 0) party -= dt;
      for (let i = 0; i < BULBS; i++) {
        const want = i < litN ? 1 : 0;
        lit[i] += (want - lit[i]) * Math.min(1, dt * 4);
        let k = lit[i] * (0.9 + 0.1 * Math.sin(time * 7 + i * 2.1));
        if (party > 0) k = 0.5 + 0.5 * Math.max(0, Math.sin(time * 9 - i * 0.9));
        bulbs.setColorAt(i, tmpC.setRGB(0.35 + 0.65 * k, 0.27 + 0.55 * k, 0.2 + 0.18 * k));
        glows.setColorAt(i, tmpC.setRGB(1.0 * k, 0.72 * k, 0.32 * k));
      }
      bulbs.instanceColor.needsUpdate = glows.instanceColor.needsUpdate = true;
      // puffs
      let any = false;
      for (let i = 0; i < PUFFS; i++) {
        const p = puffState[i];
        if (p.life <= 0) continue;
        any = true;
        p.life -= dt;
        p.vy -= 2.2 * dt; p.vx *= 0.93; p.vz *= 0.93;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        const a = Math.max(0, p.life / p.max);
        tmpO.position.set(p.x, p.y, p.z);
        tmpO.rotation.set(0, 0, 0);
        tmpO.scale.setScalar(p.life > 0 ? p.s * (0.6 + (1 - a) * 1.2) * Math.min(1, a * 3) : 0);
        tmpO.updateMatrix();
        puffs.setMatrixAt(i, tmpO.matrix);
      }
      if (any) puffs.instanceMatrix.needsUpdate = true;
    },
    dispose() { for (const o of own) o.dispose?.(); },
  };
}

// ---------- the driftwood window frame (room side, unstencilled) ----------
// Weathered silver-brown boards: two posts, a lintel and a deep sill, ~94% of the wall's width,
// standing FRAME_DEPTH out of the wall. One merged, vertex-coloured mesh with baked light.
export function createFrame(PW, PH) {
  const pos = [], col = [];
  const rnd = seeded(Math.round(PW * 1000 + PH * 37));
  const sun = new Vector3(0.3, 0.8, 0.5).normalize();
  const base = [new Color(0x9c8a74), new Color(0xb3a28a), new Color(0x8a7864), new Color(0xa89880)];
  const v = new Vector3(), n = new Vector3(), a = new Vector3(), b = new Vector3(), c = new Vector3();
  // a board: box from (x0,y0,z0) to (x1,y1,z1), split along its long axis, wobbled
  function board(x0, y0, z0, x1, y1, z1, seg = 8) {
    const sx = x1 - x0, sy = y1 - y0;
    const alongX = sx >= sy;
    const tint = base[Math.floor(rnd() * base.length)];
    const wob = [];
    for (let i = 0; i <= seg; i++) wob.push([(rnd() - 0.5) * 0.008, (rnd() - 0.5) * 0.006, 0.9 + rnd() * 0.2]);
    const P = (u, s, t) => {
      // u along, s across, t depth (0..1 each)
      const i = Math.min(seg, Math.round(u * seg)), w = wob[i];
      const rough = 1 + (w[0] * 2) * (s - 0.5) * 2;
      if (alongX) return v.set(x0 + sx * u, y0 + sy * s * rough + w[1], z0 + (z1 - z0) * t);
      return v.set(x0 + sx * s * rough + w[1], y0 + sy * u, z0 + (z1 - z0) * t);
    };
    const quad = (f) => {
      // f(k) -> point for corners k = 0..3 (counter-clockwise from outside)
      for (let i = 0; i < seg; i++) {
        const u0 = i / seg, u1 = (i + 1) / seg;
        const pts = [f(u0, 0).clone(), f(u1, 0).clone(), f(u1, 1).clone(), f(u0, 1).clone()];
        a.subVectors(pts[1], pts[0]); b.subVectors(pts[2], pts[0]); n.crossVectors(a, b).normalize();
        const grain = 0.85 + rnd() * 0.25;
        const l = (0.55 + 0.5 * Math.max(0, n.dot(sun))) * grain;
        for (const k of [0, 1, 2, 0, 2, 3]) {
          pos.push(pts[k].x, pts[k].y, pts[k].z);
          c.set(tint.r * l, tint.g * l, tint.b * l);
          col.push(c.x, c.y, c.z);
        }
      }
    };
    // 4 long faces + front cap (+z); back is against the wall
    quad((u, s) => P(u, s, 1));                    // front (t=1)
    quad((u, t) => P(u, 1, t));                    // top / right side
    quad((u, t) => P(u, 0, 1 - t));                // bottom / left side
    quad((u, s) => P(u, 1 - s, 0));                // back
    // end caps
    for (const u of [0, 1]) {
      const p = [P(u, 0, 0).clone(), P(u, 1, 0).clone(), P(u, 1, 1).clone(), P(u, 0, 1).clone()];
      for (const k of [0, 1, 2, 0, 2, 3]) { pos.push(p[k].x, p[k].y, p[k].z); col.push(tint.r * 0.7, tint.g * 0.7, tint.b * 0.7); }
    }
  }
  const { half, post, sillH, lintelH } = frameDims(PW, PH), D = FRAME_DEPTH;
  board(-half, -PH / 2, 0, -half + post, PH / 2, D * 0.92, 6);             // left post
  board(half - post, -PH / 2, 0, half, PH / 2, D * 0.92, 6);               // right post
  board(-half - 0.03, PH / 2 - lintelH, 0, half + 0.03, PH / 2, D, 10);    // lintel
  board(-half - 0.05, -PH / 2 - 0.01, 0, half + 0.05, -PH / 2 + sillH, D + 0.04, 12); // deep sill
  board(-half + post, -PH / 2 + sillH, D * 0.55, half - post, -PH / 2 + sillH + 0.018, D * 0.85, 10); // sill lip
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  const m = new MeshBasicMaterial({ vertexColors: true, side: DoubleSide });
  const mesh = new Mesh(g, m);
  mesh.userData.opening = { x0: -half + post, x1: half - post, y0: -PH / 2 + sillH, y1: PH / 2 - lintelH };
  return mesh;
}


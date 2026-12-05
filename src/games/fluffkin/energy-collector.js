// Flumpkin Catch's energy collector: the Kiln Core.
//
// Kas, 2026-12-05: the jar "doesn't work"; then (13:38) the first collector
// felt like "a see-through second-hand thought". This is the game's
// centrepiece (there are no menus), so it is built as a crafted object in the
// Flumpkins' own Kiln-Sprite style: dark carved stone with cracks that glow,
// holding a column of liquid light.
//
//   crown    a floating crystal over a stone crown; a swirling intake vortex
//            in the crown's funnel where the energy streams in
//   vessel   thick glass between a stone collar at each end; inside, liquid
//            light (gradient in the level's colours, rising streaks and
//            bubbles, a bright core and a glowing surface disc)
//   ribs     three carved stone pillars round the glass, each with a glowing
//            inlay that fills with the liquid (so the level reads from any
//            side), notches at 25/50/75%
//   rings    a ring of light rides the surface; little stone chips orbit
//   base     a two-tier hex plinth whose cracks glow brighter as it fills,
//            gems that light one per 100%, a shockwave ring on each new level
//
// The level is the score: 1 = 100%, and it keeps going (each new 100% the
// liquid starts again in the next level's colours). Energy arriving pulses the
// vortex, the crystal and the inlays.
//
// Units: metres, origin at the bottom middle of the plinth, +z out of the wall.
// About 17 draw calls, all small; one Voronoi crack shader on the stone.
import * as THREE from '@iwsdk/core';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// the colours each level fills with (bottom, top)
export const LEVELS = [
  ['#22d8ff', '#9a6bff'],  // 0-100%: cyan to violet
  ['#ffcf3a', '#ff5fb0'],  // 100-200%: gold to pink
  ['#5dff8a', '#22d8ff'],  // 200-300%: green to cyan
  ['#ff7a2e', '#ffe066'],  // 300-400%: orange to yellow
  ['#ff5fd0', '#7b6bff'],  // then round again
];
const levelCols = n => LEVELS[n % LEVELS.length];

const BASE_H = .058, TUBE_Y0 = BASE_H + .012, TUBE_H = .29, TUBE_Y1 = TUBE_Y0 + TUBE_H;
const LIQ_R = .034, GLASS_R = .043, RIB_R = .058;
const CROWN_Y = TUBE_Y1 + .008;
export const COLLECTOR = { BASE_H, TUBE_Y0, TUBE_H, LIQ_R, GLASS_R };

const VORONOI = `
  vec3 hash3(vec3 p) { p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6))); return fract(sin(p) * 43758.5453); }
  // distance to the nearest cell edge (0 on a crack)
  float crack(vec3 p) {
    vec3 i = floor(p), f = fract(p); float d1 = 8.0, d2 = 8.0;
    for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec3 g = vec3(float(x), float(y), float(z)); vec3 r = g + hash3(i + g) - f; float d = dot(r, r);
      if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
    }
    return sqrt(d2) - sqrt(d1);
  }`;

// dark carved stone (lit by the scene) whose cracks glow in the level colour
function crackedStone({ scale = 20, color = 0x2a2320 } = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: .9, metalness: 0, flatShading: true, side: THREE.DoubleSide });
  const U = { uCrackCol: { value: new THREE.Color() }, uCrack: { value: 1 }, uTime: { value: 0 } };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCk;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvCk = position * ${scale.toFixed(1)};\n#ifdef USE_INSTANCING\nvCk += instanceMatrix[3].xyz * 31.0;\n#endif`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vCk; uniform vec3 uCrackCol; uniform float uCrack, uTime;\n${VORONOI}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float e = crack(vCk);
        // only some of the cell edges are cracks (a slow mask), so it reads as cracked stone, not tiles
        float mask = smoothstep(0.08, 0.3, crack(vCk * 0.33 + 11.0));
        float line = smoothstep(0.05, 0.0, e) * (1.0 - mask), halo = smoothstep(0.22, 0.0, e) * 0.3 * (1.0 - mask);
        float flow = 0.75 + 0.25 * sin(vCk.y * 0.6 - uTime * 3.0);
        diffuseColor.rgb *= 1.0 - line * 0.7;
        totalEmissiveRadiance += uCrackCol * (line * 1.6 + halo) * uCrack * flow;`);
  };
  m.userData.U = U;
  return m;
}

// thick glass: clear in the middle, bright tinted rims, reflections and two highlights
function thickGlass(env, side) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side, toneMapped: false,
    uniforms: { uEnv: { value: env }, uTint: { value: new THREE.Color() } },
    vertexShader: `varying vec3 vN; varying vec3 vW; varying float vY; void main() { vY = position.y; vN = normalize(mat3(modelMatrix) * normal); vec4 wp = modelMatrix * vec4(position, 1.0); vW = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: `uniform sampler2D uEnv; uniform vec3 uTint; varying vec3 vN; varying vec3 vW; varying float vY;
      vec2 eq(vec3 d) { return vec2(atan(d.z, d.x) * 0.1591549 + 0.5, asin(clamp(d.y, -1.0, 1.0)) * 0.3183099 + 0.5); }
      void main() {
        vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
        vec3 v = normalize(cameraPosition - vW);
        float c = abs(dot(n, v)), F = pow(1.0 - c, 3.0);
        vec3 env = texture2D(uEnv, eq(reflect(-v, n))).rgb;
        // two crisp highlights running down the glass
        vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), v));
        float s = dot(n, side);
        float hl = 0.55 * smoothstep(0.03, 0.0, abs(s + 0.6)) + 0.3 * smoothstep(0.02, 0.0, abs(s - 0.72));
        vec3 col = mix(env, vec3(1.0), 0.35) * (0.4 + F) + uTint * F * 1.4 + hl;
        float a = clamp(0.05 + F * 0.85 + hl * 0.8, 0.0, 0.95) * (gl_FrontFacing ? 1.0 : 0.5);
        gl_FragColor = vec4(col, a);
      }`,
  });
}

function liquidMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false,
    uniforms: { uLevel: { value: 0 }, uTime: { value: 0 }, uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uFlash: { value: 0 }, uH: { value: TUBE_H } },
    vertexShader: `varying vec3 vL; varying vec3 vN; varying vec3 vW;
      void main() { vL = position; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float uLevel, uTime, uFlash, uH; uniform vec3 uA, uB; varying vec3 vL; varying vec3 vN; varying vec3 vW;
      float hash(float n) { return fract(sin(n) * 43758.5453); }
      void main() {
        float y = vL.y / uH + 0.5;
        float ang = atan(vL.z, vL.x);
        float surf = uLevel + 0.01 * sin(ang * 3.0 + uTime * 4.0) + 0.006 * sin(ang * 5.0 - uTime * 6.0);
        if (y > surf || uLevel <= 0.001) discard;
        vec3 c = mix(uA, uB, clamp(y / max(uLevel, 0.08), 0.0, 1.0));
        // energy rising in soft streaks that twist round the column
        float st = 0.5 + 0.5 * sin(ang * 4.0 + y * 9.0 - uTime * 2.2);
        float rise = 0.5 + 0.5 * sin(y * 40.0 - uTime * 7.0 + ang * 2.0);
        c *= 0.7 + 0.35 * st + 0.15 * rise;
        // bubbles rising in columns
        float col = floor((ang + 3.1416) / 6.2832 * 10.0);
        float by = fract(y * 6.0 - uTime * (0.6 + 0.5 * hash(col)) + hash(col + 7.0));
        float bx = fract((ang + 3.1416) / 6.2832 * 10.0) - 0.5;
        c += smoothstep(0.1, 0.0, length(vec2(bx * 0.7, by - 0.5))) * 0.55;
        // a bright core where we look into the middle of the column
        float f = abs(dot(normalize(vN), normalize(cameraPosition - vW)));
        c += vec3(1.0) * pow(f, 6.0) * (0.35 + 0.15 * sin(uTime * 9.0 + y * 20.0));
        // a band of light just under the surface; a white flash when energy pours in
        c += smoothstep(0.04, 0.0, surf - y) * 0.9;
        c = mix(c, vec3(1.0), uFlash * 0.45);
        gl_FragColor = vec4(c * (0.75 + 0.35 * f), 0.8 + 0.18 * f);
      }`,
  });
}

// the glowing surface of the liquid: a swirl seen from above
function surfaceMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uCol: { value: new THREE.Color() }, uK: { value: 1 } },
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uTime, uK; uniform vec3 uCol; varying vec2 vUv;
      void main() {
        vec2 p = vUv * 2.0 - 1.0; float r = length(p), a = atan(p.y, p.x);
        float sw = 0.5 + 0.5 * sin(a * 3.0 + r * 9.0 - uTime * 5.0);
        float k = smoothstep(1.0, 0.75, r) * (0.35 + 0.45 * sw) + smoothstep(0.35, 0.0, r) * 0.6;
        // additive with alpha = brightness, so the dark parts stay see-through over passthrough
        gl_FragColor = vec4(mix(uCol, vec3(1.0), 0.35 * sw), clamp(k * uK, 0.0, 1.0));
      }`,
  });
}

// the intake: a spiral of light in the crown's funnel
function vortexMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uIn: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uTime, uIn; uniform vec3 uA, uB; varying vec2 vUv;
      void main() {
        vec2 p = vUv * 2.0 - 1.0; float r = length(p); if (r > 1.0) discard;
        float a = atan(p.y, p.x);
        float arms = 0.5 + 0.5 * sin(a * 4.0 + log(r + 0.02) * 7.0 + uTime * (4.0 + 8.0 * uIn));
        float k = pow(arms, 3.0) * smoothstep(1.0, 0.5, r) * smoothstep(0.0, 0.25, r) + smoothstep(0.3, 0.0, r);
        vec3 c = mix(uB, uA, r) + vec3(uIn * 0.6);
        gl_FragColor = vec4(c, clamp(k * (0.55 + 1.2 * uIn), 0.0, 1.0));
      }`,
  });
}

// the light in each rib: fills to the level, notches at 25/50/75%, a pulse runs up when energy arrives
function inlayMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false,
    uniforms: { uLevel: { value: 0 }, uTime: { value: 0 }, uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uPulse: { value: -1 }, uH: { value: TUBE_H } },
    vertexShader: `varying float vY; void main() { vY = position.y / ${TUBE_H.toFixed(4)} + 0.5;
      vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float uLevel, uTime, uPulse; uniform vec3 uA, uB; varying float vY;
      void main() {
        float on = step(vY, uLevel);
        vec3 lit = mix(uA, uB, clamp(vY / max(uLevel, 0.08), 0.0, 1.0)) * (0.9 + 0.2 * sin(vY * 30.0 - uTime * 5.0));
        float notch = 0.0; for (int i = 1; i < 4; i++) notch += smoothstep(0.012, 0.0, abs(vY - float(i) * 0.25));
        float head = smoothstep(0.03, 0.0, abs(vY - uLevel)) * on;
        float pulse = smoothstep(0.06, 0.0, abs(vY - uPulse)) * on;
        vec3 c = lit * on * (1.0 + head * 1.5 + pulse * 1.8) + vec3(0.55) * notch + vec3(0.06, 0.05, 0.07) * (1.0 - on);
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
}

function haloTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.35, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

const lathe = (pts, seg, y0 = 0) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y + y0)), seg);

export function makeCollector({ env }) {
  const root = new THREE.Group();
  const stone = crackedStone(), SU = stone.userData.U;
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });

  // ---- base: a two-tier carved hex plinth ----
  const base = new THREE.Mesh(lathe([[0, 0], [.098, 0], [.104, .006], [.104, .026], [.096, .032], [.08, .034], [.078, .05], [.07, .056], [.05, BASE_H], [0, BASE_H]], 6), stone);
  base.rotation.y = Math.PI / 6; root.add(base);
  // a glowing seam between the two tiers
  const seam = new THREE.Mesh(new THREE.TorusGeometry(.081, .0022, 4, 6), glowMat);
  seam.rotation.set(Math.PI / 2, 0, Math.PI / 6); seam.position.y = .0345; root.add(seam);
  // the collars that hold the glass
  const collarPts = [[.036, -.006], [.05, -.006], [.054, -.002], [.054, .008], [.05, .012], [.04, .012]];
  const collarLo = new THREE.Mesh(lathe(collarPts, 6, TUBE_Y0 - .004), stone); collarLo.rotation.y = Math.PI / 6; root.add(collarLo);
  const collarHi = new THREE.Mesh(lathe(collarPts.map(([r, y]) => [r, -y]), 6, TUBE_Y1 + .004), stone); collarHi.rotation.y = Math.PI / 6; root.add(collarHi);

  // ---- gems: one lights per 100%, set into the base's front faces ----
  const GEMS = 6;
  const gems = new THREE.InstancedMesh(new THREE.OctahedronGeometry(.0068, 0), new THREE.MeshBasicMaterial({ toneMapped: false }), GEMS);
  gems.count = 0; gems.setColorAt(0, new THREE.Color()); root.add(gems);
  const gemPos = i => { const a = (i - (GEMS - 1) / 2) * .3; return new THREE.Vector3(Math.sin(a) * .1, .016, Math.cos(a) * .1); };

  // ---- ribs: three carved pillars with glowing inlays (none straight in front) ----
  const ribAngles = [Math.PI / 3, Math.PI, -Math.PI / 3];
  const ribGeo = new THREE.BoxGeometry(.017, TUBE_H + .012, .013);
  const ribs = new THREE.InstancedMesh(ribGeo, stone, 3);
  const inlays = new THREE.InstancedMesh(new THREE.BoxGeometry(.0055, TUBE_H, .003), inlayMaterial(), 3);
  const IU = inlays.material.uniforms;
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), UP = new THREE.Vector3(0, 1, 0);
  ribAngles.forEach((a, i) => {
    _q.setFromAxisAngle(UP, a);
    ribs.setMatrixAt(i, _m.compose(_p.set(Math.sin(a) * RIB_R, TUBE_Y0 + TUBE_H / 2, Math.cos(a) * RIB_R), _q, _s));
    inlays.setMatrixAt(i, _m.compose(_p.set(Math.sin(a) * (RIB_R + .0066), TUBE_Y0 + TUBE_H / 2, Math.cos(a) * (RIB_R + .0066)), _q, _s));
  });
  inlays.frustumCulled = false; root.add(ribs, inlays);

  // ---- the vessel: liquid light inside thick glass ----
  const glassGeo = new THREE.CylinderGeometry(GLASS_R, GLASS_R, TUBE_H, 40, 1, true);
  const backG = new THREE.Mesh(glassGeo, thickGlass(env, THREE.BackSide)); backG.renderOrder = 5;
  const frontG = new THREE.Mesh(glassGeo, thickGlass(env, THREE.FrontSide)); frontG.renderOrder = 7;
  for (const g of [backG, frontG]) { g.position.y = TUBE_Y0 + TUBE_H / 2; root.add(g); }
  const liquid = new THREE.Mesh(new THREE.CylinderGeometry(LIQ_R, LIQ_R, TUBE_H, 36, 1, false), liquidMaterial());
  liquid.position.y = TUBE_Y0 + TUBE_H / 2; liquid.renderOrder = 6; root.add(liquid);
  const LU = liquid.material.uniforms;
  const surface = new THREE.Mesh(new THREE.CircleGeometry(LIQ_R * 1.02, 32).rotateX(-Math.PI / 2), surfaceMaterial());
  surface.renderOrder = 6; root.add(surface);
  const SFU = surface.material.uniforms;

  // ---- rings and chips ----
  const ringMat = new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const levelRing = new THREE.Mesh(new THREE.TorusGeometry(.07, .0016, 4, 48).rotateX(Math.PI / 2), ringMat); levelRing.renderOrder = 7; root.add(levelRing);
  const CHIPS = 5;
  const chips = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(.0065, 0), stone, CHIPS); root.add(chips);
  const chipPh = Array.from({ length: CHIPS }, (_, i) => ({ a: i / CHIPS * Math.PI * 2, y: .1 + Math.random() * .2, r: .082 + Math.random() * .012, s: .7 + Math.random() * .6, spin: Math.random() * 6 }));

  // ---- crown: a stone crown with a funnel, the intake vortex, a floating crystal ----
  const crown = new THREE.Mesh(lathe([[.022, .002], [.03, -.004], [.05, -.002], [.064, .006], [.066, .018], [.058, .026], [.046, .028], [.03, .016], [.022, .006]], 6, CROWN_Y), stone);
  crown.rotation.y = Math.PI / 6; root.add(crown);
  const crownGlow = new THREE.Mesh(new THREE.TorusGeometry(.052, .0022, 4, 6), glowMat);
  crownGlow.rotation.set(Math.PI / 2, 0, Math.PI / 6); crownGlow.position.y = CROWN_Y + .028; root.add(crownGlow);
  const vortex = new THREE.Mesh(new THREE.CircleGeometry(.045, 40).rotateX(-Math.PI / 2), vortexMaterial());
  vortex.position.y = CROWN_Y + .014; vortex.renderOrder = 7; root.add(vortex);
  const VU = vortex.material.uniforms;
  const crystalMat = new THREE.MeshBasicMaterial({ toneMapped: false });
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(.016, 0), crystalMat); crystal.scale.set(1, 1.7, 1); root.add(crystal);
  const crystalRing = new THREE.Mesh(new THREE.TorusGeometry(.03, .0012, 4, 40), ringMat); crystalRing.renderOrder = 7; root.add(crystalRing);
  const CRYSTAL_Y = CROWN_Y + .085;

  // ---- glow and the level-up shockwave ----
  const haloMat = new THREE.SpriteMaterial({ map: haloTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const halo = new THREE.Sprite(haloMat); halo.position.set(0, TUBE_Y0 + TUBE_H * .45, -.02); halo.renderOrder = 4; root.add(halo);
  const crystalHalo = new THREE.Sprite(haloMat.clone()); crystalHalo.renderOrder = 8; root.add(crystalHalo);
  const waveMat = new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const wave = new THREE.Mesh(new THREE.RingGeometry(.9, 1, 48).rotateX(-Math.PI / 2), waveMat); wave.position.y = .004; wave.visible = false; root.add(wave);

  const st = { shown: 0, vel: 0, target: 0, level: 0, flash: 0, over: 0, inflow: 0, pulseY: -1, colA: new THREE.Color(), colB: new THREE.Color() };
  const A = new THREE.Color(), B = new THREE.Color(), mid = new THREE.Color(), white = new THREE.Color(1, 1, 1), tmp = new THREE.Color();
  function setColours(level) { const [a, b] = levelCols(level); st.colA.set(a); st.colB.set(b); }
  setColours(0); A.copy(st.colA); B.copy(st.colB);

  return {
    root,
    height: CRYSTAL_Y + .03,
    // where the energy pours in (local): into the vortex
    mouthY: CROWN_Y + .02,
    centreY: TUBE_Y0 + TUBE_H / 2,
    set(energy) { st.target = energy; },
    // energy just arrived: the vortex flares, the liquid flashes, a pulse runs up the inlays
    pulse(k = 1) { st.flash = Math.max(st.flash, .35 * k); st.inflow = Math.min(1.5, st.inflow + .5 * k); if (st.pulseY < 0) st.pulseY = 0; },
    get level() { return st.level; },
    update(dt, t, onLevel) {
      // the liquid springs towards the target, rolling over at each 100%
      const want = st.target - st.level;
      st.vel += ((want - st.shown) * 60 - st.vel * 11) * dt;
      st.shown += st.vel * dt;
      if (st.shown >= 1 && st.target >= st.level + 1) {
        st.level++; st.shown -= 1; st.over = 1; st.flash = 1;
        setColours(st.level);
        wave.visible = true; wave.userData.t = 0;
        onLevel?.(st.level);
      }
      if (st.target < st.level) { st.level = Math.floor(st.target); st.shown = st.target - st.level; setColours(st.level); }  // a reset
      const k = clamp(st.shown, 0, 1);
      st.flash = Math.max(0, st.flash - dt * 2.5);
      st.over = Math.max(0, st.over - dt * 1.1);
      st.inflow = Math.max(0, st.inflow - dt * 2.2);
      if (st.pulseY >= 0) { st.pulseY += dt * 2.2; if (st.pulseY > k + .1) st.pulseY = -1; }
      A.lerp(st.colA, Math.min(1, dt * 4)); B.lerp(st.colB, Math.min(1, dt * 4)); mid.copy(A).lerp(B, .5);

      LU.uLevel.value = k; LU.uTime.value = t; LU.uFlash.value = st.flash; LU.uA.value.copy(A); LU.uB.value.copy(B);
      IU.uLevel.value = k; IU.uTime.value = t; IU.uA.value.copy(A); IU.uB.value.copy(B); IU.uPulse.value = st.pulseY;
      // the surface disc and the ring of light ride the level
      const ly = TUBE_Y0 + TUBE_H * k;
      surface.visible = k > .005; surface.position.y = ly; SFU.uTime.value = t; SFU.uCol.value.copy(B); SFU.uK.value = .8 + st.flash;
      levelRing.position.y = Math.max(TUBE_Y0 + .01, ly);
      levelRing.rotation.set(.08 * Math.sin(t * 1.3), t * .6, .08 * Math.cos(t * 1.1));
      ringMat.color.copy(B).multiplyScalar(.6 + .6 * k + st.over);
      // the stone's cracks and seams glow brighter as it fills
      SU.uCrackCol.value.copy(mid); SU.uCrack.value = .35 + 1.1 * k + 1.5 * st.over + .5 * st.inflow; SU.uTime.value = t;
      glowMat.color.copy(mid).multiplyScalar(.5 + .7 * k + 1.2 * st.over + .5 * st.inflow);
      // intake vortex and crystal
      VU.uTime.value = t; VU.uA.value.copy(A); VU.uB.value.copy(B); VU.uIn.value = clamp(st.inflow, 0, 1.2);
      crystal.position.y = CRYSTAL_Y + .006 * Math.sin(t * 1.6);
      crystal.rotation.y += dt * (.8 + 6 * st.inflow + 8 * st.over);
      crystalMat.color.copy(tmp.copy(B).lerp(white, .35 + .4 * st.inflow)).multiplyScalar(.8 + .5 * k);
      crystalRing.position.copy(crystal.position);
      crystalRing.rotation.set(Math.PI / 2 + .35 * Math.sin(t * .9), t * 1.4, .35 * Math.cos(t * .7));
      crystalHalo.position.copy(crystal.position); crystalHalo.scale.setScalar(.07 + .05 * st.inflow + .08 * st.over);
      crystalHalo.material.color.copy(B); crystalHalo.material.opacity = .5 + .4 * st.inflow;
      halo.scale.set(.2 + .05 * k, .34, 1); haloMat.color.copy(mid); haloMat.opacity = .12 + .25 * k + .3 * st.flash + .4 * st.over;
      // orbiting stone chips
      for (let i = 0; i < CHIPS; i++) {
        const c = chipPh[i], a = c.a + t * .35 * c.s;
        _q.setFromEuler(new THREE.Euler(t * c.spin * .3, t * c.spin * .5, 0));
        chips.setMatrixAt(i, _m.compose(_p.set(Math.sin(a) * c.r, TUBE_Y0 + c.y + .01 * Math.sin(t * 1.3 + i), Math.cos(a) * c.r), _q, _s.setScalar(c.s)));
      }
      _s.set(1, 1, 1); chips.instanceMatrix.needsUpdate = true;
      // gems
      const n = Math.min(GEMS, st.level);
      for (let i = 0; i < n; i++) {
        const s = 1 + (i === n - 1 ? 1.4 * st.over : 0) + .12 * Math.sin(t * 4 + i);
        _q.setFromAxisAngle(UP, t * 1.5 + i);
        gems.setMatrixAt(i, _m.compose(gemPos(i), _q, _p.set(s, s * 1.4, s)));
        gems.setColorAt(i, tmp.set(levelCols(i + 1)[0]));
      }
      gems.count = n; gems.instanceMatrix.needsUpdate = true; if (gems.instanceColor) gems.instanceColor.needsUpdate = true;
      // the shockwave on a new level
      if (wave.visible) {
        const u = (wave.userData.t += dt) / .9;
        if (u >= 1) wave.visible = false;
        else { wave.scale.setScalar(.1 + .5 * (1 - (1 - u) ** 3)); waveMat.color.copy(A); waveMat.opacity = Math.min(1, 1.5 * (1 - u)); }
      }
      root.scale.setScalar(1 + .05 * st.over * Math.sin(t * 28) * st.over);
    },
    reset() { st.target = 0; st.level = 0; st.shown = 0; st.vel = 0; setColours(0); },
  };
}

// Flumpkin Catch's energy collector: the Energy Crystal.
//
// Kas, 2026-12-05 19:34: "upgrade the collector... I have a 3D file... it's
// empty, but you need to build a beautiful fluid animation that the crystal
// fills up as it collects the energy". Kas's model (Meshy, 35 cm): a dark
// sci-fi plinth with three prongs holding a tall faceted crystal.
// tools/crystal-split.py cut it into two nodes, "base" and "crystal", and
// tools/kiln-glow-mask.py baked the base's white light panels into a glow mask.
//
//   base     the plinth, PBR as Kas made it; its light panels glow in the
//            level's colour, brighter as it fills and when energy arrives
//   crystal  one shader, drawn twice (inside faces, then outside faces) so the
//            far wall shows through the near one: above the level it is clear
//            faceted crystal (rim light, facet glints); below it, liquid light
//            (the level's two colours, flowing swirls, rising sparkles, a bright
//            band under the surface). The surface sloshes when energy lands and
//            ripples spread from where each drop hits.
//   surface  a soft swirling disc of light riding the level inside the crystal
//   drops    each arriving mote of energy enters at the crystal's tip and falls
//            as a bright drop to the surface: a splash, a ripple, the level rises
//
// The level is the score: 1 = 100%; past it the liquid rolls over into the next
// level's colours, the panels flash and a ring of light runs out from the base.
// Draw calls: base, crystal x2, surface, drops, wave.
import * as THREE from '@iwsdk/core';
import { AssetManager } from '@iwsdk/core';
import CRYSTAL_URL from './models/energy_crystal.glb?url';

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

// measured from the model (metres): the crystal runs from y .05 to its tip at .35;
// the liquid fills from Y0 (just above the prongs' cradle) to Y1 (below the tip)
const H = .35, Y0 = .075, Y1 = .315, TIP = .35;
// the crystal's radius at each height (tools/crystal-split.py), for the surface disc
const PROFILE = [[.049, .02], [.0923, .044], [.1138, .06], [.1353, .064], [.1567, .064], [.1782, .061], [.1997, .07], [.2212, .071], [.2426, .071], [.2641, .066], [.2856, .061], [.3071, .024], [.35, 0]];
const radiusAt = y => {
  for (let i = 1; i < PROFILE.length; i++) if (y <= PROFILE[i][0]) { const [y0, r0] = PROFILE[i - 1], [y1, r1] = PROFILE[i]; return r0 + (r1 - r0) * (y - y0) / (y1 - y0); }
  return 0;
};
export const COLLECTOR = { H, Y0, Y1, TIP };

function crystalMaterial(side) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side, toneMapped: false,
    uniforms: {
      uH: { value: Y0 }, uTime: { value: 0 }, uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uNext: { value: new THREE.Color() },
      uFlash: { value: 0 }, uSlosh: { value: 0 }, uRip: { value: new THREE.Vector4(0, 0, 0, 9) }, uY0: { value: Y0 }, uFill: { value: 0 },
    },
    vertexShader: `varying vec3 vL; varying vec3 vW;
      void main() { vL = position; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float uH, uTime, uFlash, uSlosh, uY0, uFill; uniform vec3 uA, uB, uNext; uniform vec4 uRip; varying vec3 vL; varying vec3 vW;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() {
        // flat facet normals, from the screen-space slope of the surface
        vec3 n = normalize(cross(dFdx(vW), dFdy(vW)));
        vec3 v = normalize(cameraPosition - vW);
        if (dot(n, v) < 0.0) n = -n;
        float c = abs(dot(n, v)), F = pow(1.0 - c, 2.5);
        float ang = atan(vL.z, vL.x);
        // the liquid's surface: the level, sloshing, with ripples from the last drop
        float d = length(vL.xz - uRip.xy);
        float rip = uRip.z * sin(d * 260.0 - uRip.w * 22.0) * exp(-d * 30.0) * exp(-uRip.w * 2.5);
        float surf = uH + uSlosh * (0.012 * sin(vL.x * 55.0 + uTime * 5.0) + 0.009 * sin(vL.z * 47.0 - uTime * 6.3)) + 0.0025 * sin(ang * 3.0 + uTime * 2.0) + rip * 0.006;
        float below = step(vL.y, surf) * step(0.001, uFill);
        float k = clamp((vL.y - uY0) / max(uH - uY0, 0.02), 0.0, 1.0);
        // liquid light: a gradient, swirling bands rising, sparkles drifting up
        vec3 liq = mix(uA, uB, k);
        float swirl = 0.5 + 0.5 * sin(ang * 3.0 + vL.y * 70.0 - uTime * 2.4);
        float flow = 0.5 + 0.5 * sin(vL.y * 140.0 - uTime * 6.0 + ang * 5.0);
        liq *= 0.72 + 0.3 * swirl + 0.12 * flow;
        vec2 cell = floor(vec2(ang * 4.0, vL.y * 90.0 - uTime * 3.0));
        float spark = step(0.93, hash(cell)) * (0.5 + 0.5 * sin(uTime * 9.0 + hash(cell + 3.0) * 6.28));
        liq += spark * 0.7;
        liq += (1.0 - smoothstep(0.0, 0.012, surf - vL.y)) * 0.9;      // the bright band under the surface
        liq += vec3(1.0) * pow(c, 5.0) * 0.25;                          // a hot core where we look straight in
        liq = mix(liq, vec3(1.0), uFlash * 0.5);
        // empty crystal: faint tint of the next colour, rim light, glints on the facets
        vec3 Ld = normalize(vec3(0.4, 0.8, 0.5));
        float glint = pow(max(dot(reflect(-v, n), Ld), 0.0), 60.0);
        vec3 glass = uNext * 0.18 + vec3(0.85, 0.95, 1.0) * F * 0.8 + glint * 1.2;
        float ga = clamp(0.1 + F * 0.6 + glint, 0.0, 0.9);
        // the energy lights the glass just above it
        glass += uB * 0.35 * exp(-max(vL.y - surf, 0.0) * 25.0) * step(0.001, uFill);
        vec3 col = mix(glass, liq + F * 0.25, below);
        float a = mix(ga, 0.88, below) * (gl_FrontFacing ? 1.0 : 0.75);
        gl_FragColor = vec4(min(col, vec3(1.0)), a);
      }`,
  });
}

function surfaceMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uCol: { value: new THREE.Color() }, uK: { value: 1 }, uRip: { value: new THREE.Vector4(0, 0, 0, 9) } },
    vertexShader: `varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uTime, uK; uniform vec3 uCol; uniform vec4 uRip; varying vec2 vP;
      void main() {
        float r = length(vP), a = atan(vP.y, vP.x);
        if (r > 1.0) discard;
        float sw = 0.5 + 0.5 * sin(a * 3.0 + r * 9.0 - uTime * 4.0);
        float d = length(vP - uRip.xy);
        float ring = uRip.z * (1.0 - smoothstep(0.0, 0.08, abs(d - uRip.w * 1.6))) * exp(-uRip.w * 2.0);
        float k = (1.0 - smoothstep(0.55, 1.0, r)) * (0.3 + 0.4 * sw) + ring * 1.2;
        // additive, alpha = brightness: dark parts stay see-through over passthrough
        gl_FragColor = vec4(mix(uCol, vec3(1.0), clamp(0.4 * sw + ring, 0.0, 1.0)), clamp(k * uK, 0.0, 1.0));
      }`,
  });
}

function dropTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const g = c.getContext('2d'), gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.35, 'rgba(255,255,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function makeCollector() {
  const root = new THREE.Group();
  const inner = new THREE.Group(); root.add(inner);
  const back = crystalMaterial(THREE.BackSide), front = crystalMaterial(THREE.FrontSide);
  const CU = [back.uniforms, front.uniforms];
  let baseMat = null;
  // the model arrives through the SDK's AssetManager (its GLTFLoader and cache)
  AssetManager.loadGLTF(CRYSTAL_URL, 'energy-crystal').then(g => {
    g.scene.traverse(o => {
      if (!o.isMesh) return;
      if (o.name === 'crystal' || o.parent?.name === 'crystal') {
        const bm = new THREE.Mesh(o.geometry, back); bm.renderOrder = 5;
        const fm = new THREE.Mesh(o.geometry, front); fm.renderOrder = 7;
        inner.add(bm, fm);
      } else {
        baseMat = o.material.clone();
        baseMat.emissive = new THREE.Color(); baseMat.emissiveIntensity = 2;
        inner.add(new THREE.Mesh(o.geometry, baseMat));
      }
    });
  }).catch(err => console.warn('[Flumpkin] energy crystal failed to load', err));

  // the glowing surface disc and the falling drops
  const surface = new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), surfaceMaterial());
  surface.renderOrder = 6; inner.add(surface);
  const SU = surface.material.uniforms;
  const dropTex = dropTexture();
  const drops = Array.from({ length: 8 }, () => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dropTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    s.visible = false; s.renderOrder = 8; inner.add(s);
    return { s, on: false, y: 0, v: 0, x: 0, z: 0, big: false };
  });
  // the level-up wave round the base
  const waveMat = new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const wave = new THREE.Mesh(new THREE.RingGeometry(.9, 1, 48).rotateX(-Math.PI / 2), waveMat); wave.position.y = .004; wave.visible = false; inner.add(wave);

  const st = { shown: 0, vel: 0, target: 0, level: 0, flash: 0, over: 0, inflow: 0, slosh: .15, rip: new THREE.Vector4(0, 0, 0, 9), colA: new THREE.Color(), colB: new THREE.Color(), colN: new THREE.Color() };
  const A = new THREE.Color(), B = new THREE.Color(), N = new THREE.Color(), mid = new THREE.Color(), WHITE = new THREE.Color(1, 1, 1);
  function setColours(level) { const [a, b] = levelCols(level); st.colA.set(a); st.colB.set(b); st.colN.set(levelCols(level + 1)[0]); }
  setColours(0); A.copy(st.colA); B.copy(st.colB); N.copy(st.colN);
  const levelY = k => Y0 + (Y1 - Y0) * clamp(k, 0, 1);

  return {
    root,
    height: H,
    // where the energy pours in (local): the crystal's tip
    mouthY: TIP + .015,
    centreY: (Y0 + Y1) / 2,
    set(energy) { st.target = energy; },
    // energy arrived at the tip: a drop of light falls inside the crystal to the surface
    pulse(k = 1) {
      st.inflow = Math.min(1.5, st.inflow + .4 * k);
      const d = drops.find(q => !q.on);
      if (d) { d.on = true; d.y = TIP - .03; d.v = -.2; d.x = (Math.random() - .5) * .012; d.z = (Math.random() - .5) * .012; d.big = k >= .9; d.s.visible = true; }
    },
    get level() { return st.level; },
    update(dt, t, onLevel) {
      // the level springs towards the target, rolling over at each 100%
      const want = st.target - st.level;
      st.vel += ((want - st.shown) * 40 - st.vel * 9) * dt;
      st.shown += st.vel * dt;
      if (st.shown >= 1 && st.target >= st.level + 1) {
        st.level++; st.shown -= 1; st.over = 1; st.flash = 1; st.slosh = 1.5;
        setColours(st.level);
        wave.visible = true; wave.userData.t = 0;
        onLevel?.(st.level);
      }
      if (st.target < st.level) { st.level = Math.floor(st.target); st.shown = st.target - st.level; setColours(st.level); }  // a reset
      const k = clamp(st.shown, 0, 1), ly = levelY(k);
      st.flash = Math.max(0, st.flash - dt * 2.5);
      st.over = Math.max(0, st.over - dt * 1.1);
      st.inflow = Math.max(0, st.inflow - dt * 1.8);
      st.slosh = Math.max(.15, st.slosh * Math.exp(-dt * 1.6));
      st.rip.w += dt;
      A.lerp(st.colA, Math.min(1, dt * 4)); B.lerp(st.colB, Math.min(1, dt * 4)); N.lerp(st.colN, Math.min(1, dt * 4)); mid.copy(A).lerp(B, .5);
      // drops fall, speeding up, and splash into the surface
      for (const d of drops) {
        if (!d.on) continue;
        d.v -= 1.6 * dt; d.y += d.v * dt;
        const sc = (d.big ? .03 : .02) * (1 + .15 * Math.sin(t * 40));
        d.s.position.set(d.x, d.y, d.z); d.s.scale.set(sc * .8, sc * 1.3, sc);
        d.s.material.color.copy(B).lerp(WHITE, .5);
        if (d.y <= ly) {
          d.on = false; d.s.visible = false;
          st.slosh = Math.min(1.6, st.slosh + (d.big ? .7 : .3)); st.flash = Math.max(st.flash, d.big ? .5 : .2);
          st.rip.set(d.x, d.z, d.big ? 1 : .6, 0);
        }
      }
      for (const U of CU) {
        U.uH.value = ly; U.uTime.value = t; U.uFlash.value = st.flash; U.uSlosh.value = st.slosh; U.uFill.value = k + st.level;
        U.uA.value.copy(A); U.uB.value.copy(B); U.uNext.value.copy(N); U.uRip.value.copy(st.rip);
      }
      const rr = Math.max(.001, radiusAt(ly) * .92);
      surface.visible = k > .003;
      surface.position.y = ly; surface.scale.setScalar(rr); surface.rotation.y = t * .3;
      SU.uTime.value = t; SU.uCol.value.copy(B); SU.uK.value = .7 + st.flash + .3 * st.inflow;
      SU.uRip.value.set(st.rip.x / rr, -st.rip.y / rr, st.rip.z, st.rip.w);
      // the base's light panels: the level's colour, brighter as it fills, flaring with each arrival and level
      if (baseMat) { baseMat.emissive.copy(mid); baseMat.emissiveIntensity = 1.2 + 2.5 * k + 2 * st.inflow + 4 * st.over; }
      if (wave.visible) {
        const u = (wave.userData.t += dt) / .9;
        if (u >= 1) wave.visible = false;
        else { wave.scale.setScalar(.12 + .5 * (1 - (1 - u) ** 3)); waveMat.color.copy(A); waveMat.opacity = Math.min(1, 1.5 * (1 - u)); }
      }
      inner.scale.setScalar(1 + .04 * st.over * Math.sin(t * 28) * st.over);
    },
    reset() { st.target = 0; st.level = 0; st.shown = 0; st.vel = 0; setColours(0); },
  };
}

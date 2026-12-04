// Fluffkin Catch (ported from vrtest fluff-catch.html; the base for the Mochi
// catcher). A room game: space holes tear open in the wall and round little
// Fluffkins pour out, hop down onto the real floor and play in the room in
// front of the wall. Pinch (or pull the trigger) to blow a bubble at them;
// hold to blow a big one. A caught Fluffkin floats up in its bubble and flies
// into the jar on the wall. When the jar is full they all have a party and
// hop home, and the jar starts again. Endless: no timer, score, levels,
// sticker book, settings or jar raids (all dropped from the vrtest version).
//
// Coordinates are wall-local metres (x across, y up, z out of the wall into
// the room). The wall is always upright, so -y is straight down and the real
// floor is at y = -(height of the wall centre). Nothing here needs the room
// scan: Fluffkins stay on the floor between the wall and the player, and
// cling to the wall pane itself. The player's head comes from the camera the
// renderer uses (onBeforeRender), so the game needs no extra hooks.
import * as THREE from '@iwsdk/core';
import { rand, pick, canvasTex, backdrop, sfx, textures } from './kit.js';
import { fluffkinKit, GOLD } from './fluffkin-model.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UPV = V(0, 1, 0);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lerp = (a, b, k) => a + (b - a) * k;
const easeOut = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const yawTo = (dx, dz) => Math.atan2(dx, dz);
const angleLerp = (a, b, k) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return a + d * k; };

// Tuning: the vrtest "Gentle" level with a little more life in it.
const TUNE = { catchScale: 1.7, cap: 12, waveMul: 1, hop: 1.2, dodge: .35, wall: .08 };
const C_R = .1;              // Fluffkin body radius
const JAR_SCALE = 1.35;      // the jar is bigger than the vrtest table jar: it sits on the wall
const JAR_FULL = 12;

// ---- sounds (the vrtest sounds, played through the shared synth) ----
// Creature voices come from where each Fluffkin is: a PositionalAudio on the
// SDK's AudioListener (on the player's head), fed by this little synth. With
// no listener (or no bus) they play through the shared stereo synth instead.
let NOISE = null;
function busEnv(g, t, o) {
  const a = o.a ?? .005, d = o.d ?? .2, peak = o.peak ?? .2;
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d);
  return t + a + d + .02;
}
function busTone(o) {
  const c = o.bus.context, t = c.currentTime + (o.at ?? 0), osc = c.createOscillator(), g = c.createGain();
  osc.type = o.type ?? 'sine'; osc.frequency.setValueAtTime(o.f ?? 440, t);
  if (o.f2) osc.frequency.exponentialRampToValueAtTime(o.f2, t + (o.a ?? .005) + (o.d ?? .2));
  osc.connect(g).connect(o.bus); osc.start(t); osc.stop(busEnv(g, t, o));
}
function busNoise(o) {
  const c = o.bus.context, t = c.currentTime + (o.at ?? 0);
  if (!NOISE || NOISE.sampleRate !== c.sampleRate) { NOISE = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = NOISE.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  src.buffer = NOISE; f.type = o.type ?? 'bandpass'; f.Q.value = o.q ?? 1; f.frequency.setValueAtTime(o.f ?? 1500, t);
  if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + (o.a ?? .005) + (o.d ?? .2));
  src.connect(f).connect(g).connect(o.bus); src.start(t); src.stop(busEnv(g, t, o));
}
const tone = o => { if (o.bus) { try { busTone(o); return; } catch { /* fall back */ } } sfx.tone(o); };
const noise = o => { if (o.bus) { try { busNoise(o); return; } catch { /* fall back */ } } sfx.noise(o); };
const SND = {
  rift() {
    tone({ type: 'sine', f: 55, f2: 190, a: .05, d: .7, peak: .3 });
    noise({ type: 'bandpass', f: 300, f2: 2400, q: 1.5, a: .2, d: .5, peak: .1 });
    [1318.5, 1760, 2349.3].forEach((f, i) => tone({ f, at: .35 + i * .06, d: .4, peak: .04 }));
  },
  chirp(p = 900, bus) { tone({ bus, type: 'triangle', f: p, f2: p * 1.5, a: .01, d: .08, peak: .12 }); tone({ bus, type: 'triangle', f: p * 1.5, f2: p * 1.12, at: .09, a: .01, d: .11, peak: .1 }); },
  giggle(p = 900, bus) { for (let i = 0; i < 4; i++) tone({ bus, type: 'triangle', f: p * (1.3 - i * .06), f2: p * (1.05 - i * .05), at: i * .075, a: .006, d: .06, peak: .09 }); },
  wee(p = 900, bus) { tone({ bus, type: 'sine', f: p * .7, f2: p * 1.7, a: .03, d: .3, peak: .08 }); },
  land(bus) { tone({ bus, f: 300, f2: 130, d: .07, peak: .07 }); noise({ bus, type: 'lowpass', f: 700, d: .05, peak: .04 }); },
  shoot(k = 0) { const m = 1 - k * .45; tone({ f: 240 * m, f2: 760 * m, a: .004, d: .09 + k * .06, peak: .16 }); noise({ type: 'bandpass', f: 1700 * m, q: 2, d: .07 + k * .08, peak: .06 + k * .04 }); },
  blow() { noise({ type: 'bandpass', f: 900, f2: 1500, q: 1.4, a: .15, d: .7, peak: .04 }); tone({ type: 'sine', f: 330, f2: 250, a: .2, d: .6, peak: .025 }); },
  // same colour again and again climbs the scale
  catch(combo) {
    const b = 523.25 * Math.pow(2, (Math.min(combo, 6) - 1) * 2 / 12);
    tone({ f: 220, f2: 520, a: .005, d: .18, peak: .16 });
    [1, 1.25, 1.5, 2].forEach((m, i) => { tone({ f: b * m, at: .06 + i * .07, a: .004, d: .5, peak: .09 }); tone({ f: b * m * 2, at: .06 + i * .07, a: .004, d: .2, peak: .025 }); });
  },
  pop(freq = 1000, vol = .6, bus) { noise({ bus, type: 'bandpass', f: freq * 2, q: 2.5, a: .002, d: .05, peak: .12 * vol }); tone({ bus, f: freq, f2: freq * .5, a: .002, d: .06, peak: .1 * vol }); },
  plop() { tone({ type: 'sine', f: 600, f2: 220, a: .004, d: .12, peak: .14 }); },
  close() { noise({ type: 'bandpass', f: 2400, f2: 500, a: .1, d: .5, peak: .06 }); [1568, 1318.5, 1046.5].forEach((f, i) => tone({ f, at: i * .09, d: .35, peak: .05 })); },
  // the orb: a bright whoosh away from the hand; a sparkling zap when it catches; a soft fizzle when it misses
  launch(k = 0) { noise({ type: 'bandpass', f: 700, f2: 3400, q: 1.6, a: .01, d: .22 + k * .1, peak: .07 + k * .03 }); tone({ type: 'sine', f: 260 - k * 60, f2: 980 - k * 200, a: .004, d: .14, peak: .12 }); tone({ type: 'triangle', f: 1320, f2: 1760, at: .03, a: .004, d: .08, peak: .03 }); },
  zap() { noise({ type: 'highpass', f: 3500, a: .002, d: .12, peak: .07 }); [1568, 2093, 2637].forEach((f, i) => tone({ type: 'triangle', f, at: i * .035, a: .003, d: .14, peak: .06 })); tone({ f: 320, f2: 640, at: .05, a: .01, d: .18, peak: .08 }); },
  fizz() { noise({ type: 'bandpass', f: 2200, f2: 700, q: 1.2, a: .005, d: .28, peak: .045 }); tone({ type: 'sine', f: 520, f2: 260, a: .005, d: .16, peak: .03 }); },
  ready() { tone({ type: 'sine', f: 520, f2: 780, a: .01, d: .1, peak: .035 }); },
  // an orb forming on an open palm; another hand taking it
  appear() { [880, 1174.7, 1568].forEach((f, i) => tone({ type: 'sine', f, at: i * .05, a: .01, d: .25, peak: .03 })); noise({ type: 'bandpass', f: 3000, q: 2, a: .05, d: .2, peak: .015 }); },
  grab() { tone({ type: 'triangle', f: 660, f2: 990, a: .004, d: .07, peak: .08 }); tone({ type: 'sine', f: 1320, at: .04, a: .004, d: .12, peak: .04 }); },
  // a fist opening: a bright rush of energy
  burst(k = 0) { noise({ type: 'bandpass', f: 500, f2: 4000, q: 1.1, a: .005, d: .3 + k * .15, peak: .09 + k * .04 }); tone({ type: 'sawtooth', f: 180, f2: 720, a: .004, d: .16, peak: .05 }); },
  party() { [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => { tone({ type: 'square', f, at: i * .08, d: .16, peak: .035 }); tone({ f, at: i * .08, d: .5, peak: .09 }); }); },
};

// ---- the space holes: one flat shader each, unchanged from vrtest ----
const VOID_EXT = 1.75;
const VOID_GEO = new THREE.PlaneGeometry(2 * VOID_EXT, 2 * VOID_EXT); VOID_GEO.userData.shared = true;
function voidMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uFlash: { value: 0 }, uSeed: { value: Math.random() * 10 } },
    vertexShader: `varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform float uTime, uFlash, uSeed;
      varying vec2 vP;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        float d = length(vP);
        float a = atan(vP.y, vP.x);
        float t = uTime + uSeed;
        float arm = 0.5 + 0.5 * sin(3.0 * a + 7.0 * log(max(d, 0.05)) - t * 2.6);
        float n = noise(vec2(a * 2.4 + t * 0.6, d * 5.0 - t * 1.3));
        float swirl = pow(arm, 2.0) * (0.55 + 0.45 * n) * smoothstep(${VOID_EXT.toFixed(2)}, 1.05, d) * step(0.98, d);
        vec3 sc = mix(vec3(0.45, 0.2, 1.0), vec3(0.3, 0.9, 1.0), arm);
        sc = mix(sc, vec3(1.0, 0.45, 0.85), n * 0.45);
        float edge = exp(-pow((d - 1.0) / 0.045, 2.0)) * (0.75 + 0.5 * noise(vec2(a * 6.0, t * 3.0)));
        float core = 1.0 - smoothstep(0.97, 1.01, d);
        vec3 inside = vec3(0.01, 0.0, 0.03) + vec3(0.25, 0.1, 0.5) * 0.18 * (1.0 - d) * (0.5 + 0.5 * sin(a * 2.0 - t * 1.5 + d * 9.0));
        vec2 sg = floor(vP * 18.0 + vec2(t * 0.4, 0.0));
        inside += vec3(0.9, 0.85, 1.0) * step(0.985, hash(sg)) * (0.5 + 0.5 * sin(t * 6.0 + hash(sg) * 40.0)) * 0.6 * (1.0 - d);
        vec3 col = inside * core + sc * swirl * 1.3 + vec3(0.9, 0.8, 1.0) * edge;
        col += vec3(1.0, 0.9, 1.0) * uFlash * core;
        float alpha = clamp(core + swirl * 0.85 + edge, 0.0, 1.0);
        gl_FragColor = vec4(col, alpha);
      }`,
  });
}

// ---- soap-film bubbles (unchanged shader; reflections from a soft painted sky) ----
function bubbleMaterial(env) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: {
      uEnv: { value: env }, uTime: { value: 0 }, uSeed: { value: 0 }, uWobble: { value: .02 }, uPopT: { value: -1 }, uPopDir: { value: V(0, 1, 0) },
      uTint: { value: new THREE.Color(1, 1, 1) }, uTintK: { value: 0 }, uStretch: { value: 0 }, uStretchDir: { value: V(0, 1, 0) }, uThin: { value: 0 },
    },
    vertexShader: `
      uniform float uTime, uSeed, uWobble, uStretch; uniform vec3 uStretchDir;
      varying vec3 vN; varying vec3 vW; varying vec3 vL;
      void main() {
        vec3 p = position;
        float w = sin(p.x * 3.1 + uTime * 5.3 + uSeed) * sin(p.y * 2.7 + uTime * 4.1 + uSeed * 1.7) + 0.6 * sin(p.z * 3.4 - uTime * 3.6 + uSeed * 2.3);
        p *= 1.0 + w * uWobble;
        vL = position;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vec3 n = normalize(mat3(modelMatrix) * normal);
        vec3 ctr = modelMatrix[3].xyz, d = uStretchDir, v = wp.xyz - ctr;
        float al = dot(v, d);
        wp.xyz = ctr + v + d * al * uStretch - (v - d * al) * uStretch * 0.5;
        float an = dot(n, d);
        n = normalize(n - d * an * uStretch + (n - d * an) * uStretch * 0.5);
        vW = wp.xyz;
        vN = n;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `
      uniform sampler2D uEnv; uniform float uTime, uSeed, uPopT, uTintK, uThin; uniform vec3 uPopDir, uTint;
      varying vec3 vN; varying vec3 vW; varying vec3 vL;
      float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float noise(vec3 x) {
        vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
      }
      float fbm(vec3 p) { return noise(p) * 0.55 + noise(p * 2.03 + 7.1) * 0.3 + noise(p * 4.1 + 3.3) * 0.15; }
      vec2 eq(vec3 d) { return vec2(atan(d.z, d.x) * 0.1591549 + 0.5, asin(clamp(d.y, -1.0, 1.0)) * 0.3183099 + 0.5); }
      void main() {
        float hole = 0.0;
        if (uPopT >= 0.0) {
          float c = dot(normalize(vL), uPopDir);
          float edge = 1.0 - uPopT * 2.1;
          if (c > edge) discard;
          hole = 1.0 - smoothstep(0.0, 0.12, edge - c);
        }
        vec3 n = normalize(vN);
        if (!gl_FrontFacing) n = -n;
        vec3 v = normalize(cameraPosition - vW);
        float cosT = clamp(abs(dot(n, v)), 0.0, 1.0);
        vec3 q = vL * 0.95 + vec3(uSeed, uSeed * 0.7 + uTime * 0.09, uTime * 0.03);
        float swirl = fbm(q + 1.3 * fbm(q * 1.1 + uTime * 0.05));
        float thick = mix(180.0, 980.0, clamp((0.5 - vL.y * 0.42) * 0.75 + swirl * 0.55, 0.0, 1.0));
        thick = mix(thick, 30.0 + swirl * 170.0 + max(0.0, -vL.y) * 260.0, uThin);
        float sinT2 = (1.0 - cosT * cosT) / 1.769;
        float opd = 2.0 * 1.33 * thick * sqrt(1.0 - sinT2);
        vec3 film = sin(3.14159 * opd / vec3(650.0, 530.0, 460.0));
        film = film * film * 1.55;
        float F = 0.04 + 0.96 * pow(1.0 - cosT, 5.0);
        vec3 r = reflect(-v, n);
        vec3 env = texture2D(uEnv, eq(r)).rgb;
        float back = gl_FrontFacing ? 1.0 : 0.55;
        vec3 col = env * film * (0.35 + F * 1.8) * back;
        col = mix(col, col * 0.5 + uTint * (0.25 + F), uTintK);
        float spec = pow(max(dot(r, normalize(vec3(0.35, 1.0, 0.45))), 0.0), 160.0) * 2.2 * back;
        col += spec + hole * 0.8;
        float a = clamp(0.07 + F * 0.85 + dot(col, vec3(0.3)) * 0.6 + hole + uTintK * 0.08, 0.0, 0.96);
        gl_FragColor = vec4(col, a);
      }`,
  });
}
function jarGlassMaterial(env, side) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side,
    uniforms: { uEnv: { value: env } },
    vertexShader: `varying vec3 vN; varying vec3 vW; void main() { vN = normalize(mat3(modelMatrix) * normal); vec4 wp = modelMatrix * vec4(position, 1.0); vW = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: `uniform sampler2D uEnv; varying vec3 vN; varying vec3 vW;
      vec2 eq(vec3 d) { return vec2(atan(d.z, d.x) * 0.1591549 + 0.5, asin(clamp(d.y, -1.0, 1.0)) * 0.3183099 + 0.5); }
      void main() {
        vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
        vec3 v = normalize(cameraPosition - vW);
        float c = abs(dot(n, v));
        float F = 0.05 + 0.95 * pow(1.0 - c, 4.0);
        vec3 r = reflect(-v, n);
        vec3 env = texture2D(uEnv, eq(r)).rgb;
        float streak = smoothstep(0.86, 0.97, 1.0 - abs(dot(normalize(cross(n, vec3(0.0, 1.0, 0.0))), v) - 0.55));
        vec3 col = mix(vec3(0.85, 0.95, 1.0), env, 0.6) + streak * 0.6;
        float a = clamp(0.06 + F * 0.7 + streak * 0.35, 0.0, 0.85) * (gl_FrontFacing ? 1.0 : 0.6);
        gl_FragColor = vec4(col, a);
      }`,
  });
}
// A soft sky-and-floor panorama for reflections in bubbles and the jar.
const skyTexture = () => {
  const t = canvasTex(256, 128, (g, w, h) => {
    const s = g.createLinearGradient(0, 0, 0, h);
    s.addColorStop(0, '#bfe3ff'); s.addColorStop(.45, '#fff6ea'); s.addColorStop(.55, '#d9c9b8'); s.addColorStop(1, '#8a7a72');
    g.fillStyle = s; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,.9)'; for (const x of [.2, .55, .8]) { g.beginPath(); g.ellipse(w * x, h * .28, 14, 7, 0, 0, 7); g.fill(); }
  });
  t.wrapS = THREE.RepeatWrapping; return t;
};
// A soft round shadow under each Fluffkin, so they sit on the real floor.
let shadowTex = null;
const blobShadowTex = () => shadowTex ?? (shadowTex = (() => {
  const t = canvasTex(64, 64, g => { const gr = g.createRadialGradient(32, 32, 2, 32, 32, 31); gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
  t.userData.shared = true; return t;
})());

// Holding a trigger charges an orb: 0 = a quick tap, 1 = held about a second.
const holdK = t => smooth((t - .28) / .8);

// The live preview in the game's portal: a hole in deep space, and a Fluffkin
// that hops out, bounces about and hops back in.
const preview = {
  back(g, w, h) {
    const gr = g.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w * .7);
    gr.addColorStop(0, '#3b2380'); gr.addColorStop(1, '#0c0620'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff'; for (let i = 0; i < 70; i++) { g.globalAlpha = .3 + (i % 5) * .12; g.fillRect((i * 97) % w, (i * 57) % h, 2, 2); } g.globalAlpha = 1;
  },
  build(group, { r, depth }) {
    const kit = fluffkinKit();
    const hole = new THREE.Mesh(VOID_GEO, voidMaterial()); hole.scale.setScalar(r * .32); hole.position.set(-r * .35, r * .3, .002); group.add(hole);
    const f = kit.makeFluffkin(2, r * .2); group.add(f.root);
    const vel = V();
    return { update(dt, t) {
      kit.time.value = t; hole.material.uniforms.uTime.value = t;
      const k = (t % 3) / 3, hop = Math.abs(Math.sin(k * Math.PI * 4));
      f.root.position.set(-r * .35 + k * r * .7, -r * .45 + hop * r * .35 + (1 - Math.min(1, k * 4)) * r * .6, depth * .5);
      f.root.rotation.y = .5 - k;
      vel.set(0, Math.cos(k * Math.PI * 4) * 2, 0);
      kit.animateFluffkin(f, dt, vel, { air: hop > .2, wiggle: hop > .8 });
    } };
  },
};

export default {
  id: 'fluff', title: 'Fluffkin Catch', color: 0x9466ff, room: true, preview,
  icon(g, w, h) {
    g.fillStyle = '#9466ff'; g.beginPath(); g.ellipse(w * .5, h * .58, w * .3, h * .27, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fff'; for (const s of [-1, 1]) { g.beginPath(); g.arc(w * (.5 + s * .11), h * .54, w * .07, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#2e1430'; for (const s of [-1, 1]) { g.beginPath(); g.arc(w * (.5 + s * .11), h * .55, w * .04, 0, Math.PI * 2); g.fill(); }
    g.strokeStyle = '#c5b0ff'; g.lineWidth = w * .03; g.beginPath(); g.moveTo(w * .5, h * .32); g.quadraticCurveTo(w * .56, h * .18, w * .52, h * .12); g.stroke();
  },
  create({ PW, PH, group, fx, room: hook, head: headObj, listener: getListener = () => null }) {
    const kit = fluffkinKit();
    const env = skyTexture();
    const bubbleMat = bubbleMaterial(env);
    const _a = V(), _b = V(), _c = V(), _d = V();

    // ---- where things are: the player's head and the floor, in wall coordinates ----
    const headW = V(0, 1.4, 2), head = V(0, 0, 1.5), headRight = V(1, 0, 0), headFwd = V(0, 0, -1), lookW = V(), _g = V();
    const inv = new THREE.Matrix4(), _q = new THREE.Quaternion();
    const room = { floorY: -1.3, XR: 1.4, ZMIN: .2, ZMAX: 2 };
    function updateRoom() {
      group.updateWorldMatrix(true, false);
      inv.copy(group.matrixWorld).invert();
      // the SDK's head (falls back to the camera the renderer used, see the backdrop)
      if (headObj) { headObj.getWorldPosition(headW); headObj.getWorldQuaternion(_q); headRight.set(1, 0, 0).applyQuaternion(_q); headFwd.set(0, 0, -1).applyQuaternion(_q); }
      head.copy(headW).applyMatrix4(inv);
      // the wall is upright: local y is world y, so the floor (world y = 0) is here
      room.floorY = -group.matrixWorld.elements[13];
      room.XR = Math.max(PW / 2 + .6, 1.2);
      room.ZMAX = clamp(head.z - .3, .6, 3);
    }

    // ---- the wall: a deep-space window the holes open in ----
    const back = backdrop(PW, PH, (g, w, h) => {
      const gr = g.createRadialGradient(w / 2, h * .45, 10, w / 2, h / 2, w * .7);
      gr.addColorStop(0, '#2a1a5e'); gr.addColorStop(1, '#090418'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(255,255,255,${.2 + Math.random() * .6})`; const s = Math.random() < .1 ? 3 : 1.5; g.fillRect(Math.random() * w, Math.random() * h, s, s); }
      for (const [x, y, c] of [[.2, .3, 'rgba(255,110,200,.12)'], [.75, .65, 'rgba(90,220,255,.1)']]) { const n = g.createRadialGradient(w * x, h * y, 5, w * x, h * y, w * .25); n.addColorStop(0, c); n.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = n; g.fillRect(0, 0, w, h); }
    }, 1024);
    back.frustumCulled = false;
    // without the SDK's head, the renderer tells us where the eyes are
    if (!headObj) back.onBeforeRender = (r, s, cam) => { headW.setFromMatrixPosition(cam.matrixWorld); _q.setFromRotationMatrix(cam.matrixWorld); headRight.set(1, 0, 0).applyQuaternion(_q); headFwd.set(0, 0, -1).applyQuaternion(_q); };
    // launched from the glass wall, the glass clears away and the room shows: no backdrop then
    if (!hook) group.add(back);

    // ---- the jar, on a little shelf at the bottom middle of the wall ----
    const JAR = { r: .072, h: .166, miniR: .02 };
    const jarRoot = new THREE.Group();
    const shelfY = -PH / 2 + .03;
    // bottom middle, or, when the Fluffkins come out of a portal near there, the bottom corner furthest from it
    const jarX = !hook || Math.abs(hook.portal.x) > .3 || hook.portal.y > -PH / 2 + .4 ? 0 : (hook.portal.x > 0 ? -1 : 1) * Math.max(0, PW / 2 - .2);
    jarRoot.position.set(jarX, shelfY, .11);
    jarRoot.scale.setScalar(JAR_SCALE);
    group.add(jarRoot);
    {
      const shelf = new THREE.Mesh(new THREE.CylinderGeometry(.13, .13, .02, 6), new THREE.MeshStandardMaterial({ color: 0xc5b0ff, roughness: .5 }));
      shelf.position.set(0, -.011, -.03); shelf.rotation.y = Math.PI / 6; jarRoot.add(shelf);
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(.4, .4), new THREE.MeshBasicMaterial({ map: textures().glow, color: 0x9466ff, transparent: true, opacity: .35, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
      glow.position.set(0, .06, -.08 / JAR_SCALE); jarRoot.add(glow);
    }
    const jar = new THREE.Group(); jarRoot.add(jar);
    {
      const prof = [[0, .002], [.058, .002], [.069, .012], [JAR.r, .03], [JAR.r, .128], [.064, .146], [.056, .151], [.056, .16], [.061, JAR.h]].map(([x, y]) => new THREE.Vector2(x, y));
      const geo = new THREE.LatheGeometry(prof, 40);
      const backG = new THREE.Mesh(geo, jarGlassMaterial(env, THREE.BackSide)); backG.renderOrder = 5;
      const front = new THREE.Mesh(geo, jarGlassMaterial(env, THREE.FrontSide)); front.renderOrder = 6;
      const base = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, .004, 32), new THREE.MeshStandardMaterial({ color: 0xe9f6ff, roughness: .3, transparent: true, opacity: .6 })); base.position.y = .002;
      jar.add(base, backG, front);
    }
    const lid = new THREE.Group(); lid.position.set(0, JAR.h, -.062); jar.add(lid);
    {
      const lm = new THREE.MeshStandardMaterial({ color: 0xff7eb6, roughness: .45 });
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(.066, .066, .018, 36), lm); disc.position.set(0, .009, .062);
      const knob = new THREE.Mesh(new THREE.SphereGeometry(.017, 16, 12), new THREE.MeshStandardMaterial({ color: 0xffd166, roughness: .4 })); knob.position.set(0, .027, .062);
      lid.add(disc, knob);
    }
    const minis = [];
    const MINI_SLOTS = (() => { const s = []; for (let L = 0; L < 2; L++) { s.push([0, .004 + L * .044, 0]); for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 + L * .6; s.push([Math.cos(a) * .04, .004 + L * .044, Math.sin(a) * .04]); } } return s; })();
    const jarState = { lidOpen: 0, lidT: 0, wobble: 0, party: 0 };
    function addMini(ci) {
      const f = kit.makeFluffkin(ci, JAR.miniR, true);
      const slot = MINI_SLOTS[minis.length % MINI_SLOTS.length];
      f.root.position.set(slot[0], JAR.h + .02, slot[2]); f.root.rotation.y = rand(-.6, .6);
      jar.add(f.root);
      minis.push({ f, slot, vy: 0, landed: false });
      jarState.wobble = 1;
    }
    const jarMouth = (out = V()) => out.copy(jarRoot.position).addScaledVector(UPV, (JAR.h + .03) * JAR_SCALE);
    const zeroV = V();
    function updateJar(dt, t) {
      jarState.lidT = Math.max(0, jarState.lidT - dt);
      const want = jarState.lidT > 0 ? 1 : 0;
      jarState.lidOpen += (want - jarState.lidOpen) * Math.min(1, dt * (want ? 14 : 7));
      lid.rotation.x = -jarState.lidOpen * 1.5;
      jarState.wobble = Math.max(0, jarState.wobble - dt * 2.5);
      jar.rotation.z = Math.sin(t * 26) * .05 * jarState.wobble;
      for (const m of minis) {
        const p = m.f.root.position;
        if (!m.landed) {
          m.vy -= 3 * dt; p.y += m.vy * dt;
          p.x += (m.slot[0] - p.x) * Math.min(1, dt * 6); p.z += (m.slot[2] - p.z) * Math.min(1, dt * 6);
          if (p.y <= m.slot[1]) { p.y = m.slot[1]; if (m.vy < -.25) { m.vy = -m.vy * .35; m.f.squashV -= 3; } else { m.landed = true; m.vy = 0; } }
        } else if (jarState.party > 0) {
          p.y = m.slot[1] + Math.abs(Math.sin(t * 9 + m.slot[0] * 50)) * .02; m.f.mood = 'happy';
        } else { p.y += (m.slot[1] - p.y) * Math.min(1, dt * 8); }
        kit.animateFluffkin(m.f, dt, zeroV, { still: true, wiggle: jarState.party > 0 });
      }
      // a full jar: everyone cheers, then they hop home through a burst of sparkles
      if (jarState.party > 0) {
        jarState.party -= dt;
        if (jarState.party <= 0) {
          const at = jarMouth(V());
          for (const m of minis) jar.remove(m.f.root);
          minis.length = 0;
          fx.confetti(at, 40); sfx.success();
        }
      }
    }

    // ---- holes in the wall ----
    const portals = [];
    function sparkles(pos, n, colors, speed = .8, size = .03) {
      for (let i = 0; i < n; i++) fx.spark({ pos, vel: _d.set(rand(-1, 1), rand(-.4, 1), rand(-1, 1)).normalize().multiplyScalar(speed * rand(.4, 1)), tex: 'star', color: colors[i % colors.length], life: rand(.5, .9), grav: .4, drag: 2, size, spin: 4 });
    }
    function suckIn(p, n = 1) {
      for (let i = 0; i < n; i++) {
        const a = rand(0, Math.PI * 2), rr = p.R * rand(1.5, 2.1);
        const from = _a.set(p.P.x + Math.cos(a) * rr, p.P.y + Math.sin(a) * rr, p.P.z + rand(0, .05));
        const vel = _b.subVectors(p.P, from).multiplyScalar(2.2).add(_c.set(-Math.sin(a), Math.cos(a), 0).multiplyScalar(.5));
        fx.spark({ pos: from, vel, color: pick([0xb38cff, 0x8ff7ff, 0xff9ecb]), life: .45, grav: 0, drag: .5, size: .012 });
      }
    }
    const holeR = clamp(Math.min(PW, PH) * .26, .1, .22);
    function openPortal(P) {
      const p = { P: P.clone(), n: V(0, 0, 1), R: 0, Rmax: holeR * rand(.92, 1.08), state: 'opening', age: 0, users: 0, family: 0, familyT: 0, gap: .3, goldAt: -1, quietT: 0 };
      p.mat = voidMaterial();
      p.mesh = new THREE.Mesh(VOID_GEO, p.mat);
      p.mesh.position.copy(p.P); p.mesh.scale.setScalar(.001); p.mesh.renderOrder = 3;
      group.add(p.mesh); portals.push(p);
      SND.rift();
      return p;
    }
    // Launched from the glass wall, the Fluffkins pour out of the game's own portal
    // (the wall keeps it open while the game runs): it never closes.
    const homePortal = hook ? { P: V(hook.portal.x, hook.portal.y, hook.glassZ + .004), n: V(0, 0, 1), R: hook.portal.r, Rmax: hook.portal.r, state: 'open', age: 0, users: 0, family: 0, familyT: 0, gap: .3, goldAt: -1, quietT: 0, fixed: true } : null;
    if (homePortal) portals.push(homePortal);
    function closePortal(p) { if (p.fixed || p.state === 'closing' || p.state === 'gone') return; p.state = 'closing'; p.age = 0; SND.close(); }
    function removePortal(p) { p.state = 'gone'; group.remove(p.mesh); p.mat.dispose(); portals.splice(portals.indexOf(p), 1); }
    function updatePortal(p, dt, t) {
      p.age += dt;
      if (p.fixed) { if (p.family > 0 && Math.random() < dt * 8) suckIn(p); return; }
      const u = p.mat.uniforms; u.uTime.value = t;
      if (p.state === 'opening') {
        const k = p.age / .55;
        p.R = p.Rmax * (k < 1 ? Math.sin(k * Math.PI * .62) / Math.sin(Math.PI * .62) + .12 * Math.sin(k * Math.PI) : 1);
        u.uFlash.value = Math.max(0, 1 - p.age * 4);
        if (p.age > .55) { p.state = 'open'; p.age = 0; sparkles(p.P, 10, [0xb38cff, 0x8ff7ff, 0xffffff], 1.1); }
      } else if (p.state === 'open') {
        p.R = p.Rmax * (1 + .035 * Math.sin(t * 3.1 + p.Rmax * 40)); u.uFlash.value = 0;
        if (Math.random() < dt * 6) suckIn(p);
      } else if (p.state === 'closing') {
        const k = smooth(p.age / .6);
        p.R = p.Rmax * (1 - k) * (1 + .15 * Math.sin(p.age * 20) * (1 - k));
        if (p.age > .6) { sparkles(p.P, 12, [0xffffff, 0xffe680, 0xd38cff], .7); removePortal(p); return; }
      }
      p.mesh.scale.setScalar(Math.max(.001, p.R));
    }
    const portalMouth = (p, out = V()) => out.copy(p.P).addScaledVector(p.n, .15).addScaledVector(UPV, -C_R * .95);
    const portalInside = (p, out = V()) => out.copy(p.P).addScaledVector(p.n, -.04).addScaledVector(UPV, -C_R * .95);
    // somewhere on the wall, clear of the jar and of other holes
    function portalSpot() {
      const m = holeR * 1.15;
      let best = null, bestS = -Infinity;
      for (let k = 0; k < 30; k++) {
        const P = V(rand(-PW / 2 + m, PW / 2 - m), rand(-PH / 2 + m, PH / 2 - m), .004);
        if (PW < 2 * m) P.x = 0; if (PH < 2 * m) P.y = 0;
        if (Math.abs(P.x - jarX) < .13 + holeR && P.y < shelfY + .25 + holeR) continue;
        let s = Math.random();
        for (const o of portals) s -= o.P.distanceTo(P) < o.Rmax + holeR + .05 ? 10 : 0;
        if (s > bestS) { bestS = s; best = P; }
      }
      return bestS > -5 ? best : null;
    }

    // ---- the floor in front of the wall ----
    const insideRoom = (p, margin = .2) => Math.abs(p.x) < room.XR - margin && p.z > room.ZMIN + margin * .5 && p.z < room.ZMAX - margin * .5;
    const creatures = [];
    function floorTarget(from, dmin, dmax, awayFrom = null) {
      let best = null, bestS = Infinity;
      for (let k = 0; k < 18; k++) {
        let a = Math.random() * Math.PI * 2;
        if (awayFrom) a = Math.atan2(from.z - awayFrom.z, from.x - awayFrom.x) + rand(-.9, .9);
        const d = rand(dmin, dmax);
        const p = V(from.x + Math.cos(a) * d, room.floorY, from.z + Math.sin(a) * d);
        if (!insideRoom(p, .2)) continue;
        const hd = Math.hypot(p.x - head.x, p.z - head.z);
        if (hd < .6) continue;
        let s = Math.abs(hd - 1.4) + Math.random() * .5;
        for (const o of creatures) { if (o.pos.distanceTo(p) < .3) s += 3; if (o.hop && o.hop.to.distanceTo(p) < .3) s += 3; }
        if (s < bestS) { bestS = s; best = p; }
      }
      return best;
    }
    function flingTarget(p) {
      for (let k = 0; k < 24; k++) {
        const a = rand(-1.1, 1.1), d = rand(.5, k < 16 ? 1.8 : 1.1);
        const q = V(p.P.x + Math.sin(a) * d, room.floorY, Math.cos(a) * d + .1);
        if (!insideRoom(q, .2) || Math.hypot(q.x - head.x, q.z - head.z) < (k < 16 ? .8 : .5)) continue;
        if (k < 16 && creatures.some(o => o.hop && o.hop.to.distanceTo(q) < .3)) continue;
        return q;
      }
      return V(p.P.x * .7, room.floorY, Math.min(.6, room.ZMAX * .5));
    }
    const creatureCenter = (c, out = V()) => out.copy(c.f.root.position).addScaledVector(UPV, c.f.cy * c.f.root.scale.y);
    const creatureHitR = c => c.f.r * 1.1 * Math.max(.3, c.f.root.scale.y);
    const shadowMat = new THREE.MeshBasicMaterial({ map: blobShadowTex(), transparent: true, depthWrite: false, toneMapped: false });
    const shadowGeo = new THREE.PlaneGeometry(C_R * 2.6, C_R * 2.6).rotateX(-Math.PI / 2);
    function newCreature(ci, pos, extra) {
      const f = kit.makeFluffkin(ci, C_R);
      const shadow = new THREE.Mesh(shadowGeo, shadowMat); shadow.renderOrder = 1; group.add(shadow);
      const c = { waveCool: rand(1, 4), waveT: 0, waveSide: 1, begs: Math.random() < .35, f, ci, gold: ci === GOLD, shadow, state: 'peek', t: 0, zoom: 0, pos: pos.clone(), yaw: 0, targetYaw: 0, vel: V(), prev: pos.clone(), catchable: false, hop: null, idleT: 0, pitch: 820 + ci * 55 + rand(-40, 40), moodT: 0, grow: 0, home: null, ...extra };
      f.root.position.copy(c.pos); f.root.scale.setScalar(.01);
      group.add(f.root); creatures.push(c);
      // its own voice, heard from where it is
      const L = getListener();
      if (L) {
        try {
          c.bus = L.context.createGain(); c.bus.gain.value = 2.4;
          c.audio = new THREE.PositionalAudio(L); c.audio.setRefDistance(.8); c.audio.setRolloffFactor(1.1);
          c.audio.setNodeSource(c.bus); f.root.add(c.audio);
        } catch { c.bus = null; c.audio = null; }
      }
      return c;
    }
    function spawnCreature(p, ci) { p.users++; return newCreature(ci, portalInside(p), { portal: p }); }
    function removeCreature(c) {
      group.remove(c.f.root); group.remove(c.shadow);
      c.f.dispose();
      if (c.audio) { const a = c.audio, b = c.bus; c.audio = null; c.bus = null; setTimeout(() => { try { b.disconnect(); a.panner.disconnect(); a.gain.disconnect(); } catch { /* gone */ } }, 1500); }
      const i = creatures.indexOf(c); if (i >= 0) creatures.splice(i, 1);
    }
    function setMood(c, m, secs = .6) { c.f.mood = m; c.moodT = secs; }
    function startHop(c, to, h, T, next) {
      c.hop = { from: c.pos.clone(), to: to.clone(), h, T, t: 0, next, surf: c.nextSurf ?? null };
      c.nextSurf = null;
      c.state = 'crouch'; c.t = 0;
      const dx = to.x - c.pos.x, dz = to.z - c.pos.z;
      if (dx * dx + dz * dz > .0025) c.targetYaw = yawTo(dx, dz);
    }
    // jump up onto the wall pane and cling there like a sticker, sliding slowly down
    function tryCling(c) {
      const yLo = Math.max(-PH / 2 + .05, room.floorY + .45), yHi = PH / 2 - .2;
      if (yHi < yLo) return false;
      for (let k = 0; k < 10; k++) {
        const F = V(rand(-PW / 2 + .15, PW / 2 - .15), rand(yLo, yHi) - C_R * .95, C_R * 1.02);
        if (F.distanceTo(c.pos) > 2.5) continue;
        if (portals.some(p => Math.hypot(p.P.x - F.x, p.P.y - F.y) < p.Rmax + .15) || creatures.some(o => o !== c && o.pos.distanceTo(F) < .3)) continue;
        if (Math.abs(F.x - jarX) < .25 && F.y < shelfY + .35) continue;
        const dist = Math.hypot(F.x - c.pos.x, F.z - c.pos.z);
        startHop(c, F, .2, (.5 + dist * .15 + Math.max(0, F.y - c.pos.y) * .25) * TUNE.hop, 'cling');
        c.cling = { slide: rand(.025, .06), T: rand(2.5, 4.5) };
        return true;
      }
      return false;
    }
    // ---- real furniture (the SDK's scene understanding of Quest's room setup) ----
    // Tables, sofas, beds and the like become tops the Fluffkins hop up onto and
    // play on. Refreshed every two seconds; with no room setup the list is empty
    // and they stay on the floor.
    const surfaces = [];
    const SKIP_LABELS = ['wall', 'floor', 'ceiling', 'door', 'door frame', 'window', 'window frame', 'screen', 'wall art', 'lamp', 'plant', 'global mesh', 'invisible wall face'];
    let surfT = 0;
    const _bx = new THREE.Box3(), _bc = V();
    function updateSurfaces(dt) {
      surfT -= dt;
      if (surfT > 0 || !hook?.furniture) return;
      surfT = 2;
      let list; try { list = hook.furniture(); } catch { return; }
      surfaces.length = 0;
      for (const f of list) {
        if (SKIP_LABELS.includes((f.label || '').toLowerCase())) continue;
        _bx.set(_a.fromArray(f.min), _b.fromArray(f.max)).applyMatrix4(inv);
        const top = _bx.max.y, up = top - room.floorY;
        const w = _bx.max.x - _bx.min.x, d = _bx.max.z - _bx.min.z;
        _bx.getCenter(_bc);
        if (up < .22 || up > 1.25 || w < .3 || d < .3 || Math.abs(_bc.x) > 3.5 || _bc.z < .1 || _bc.z > 5) continue;
        surfaces.push({ x0: _bx.min.x, x1: _bx.max.x, z0: _bx.min.z, z1: _bx.max.z, y: top, label: f.label });
      }
    }
    const insideSurf = (sf, p, m = .06) => p.x > sf.x0 + m && p.x < sf.x1 - m && p.z > sf.z0 + m && p.z < sf.z1 - m;
    const groundY = c => c.surf ? c.surf.y : room.floorY;
    function hopOnFurniture(c) {
      const near = surfaces.filter(sf => sf === c.surf || Math.hypot((sf.x0 + sf.x1) / 2 - c.pos.x, (sf.z0 + sf.z1) / 2 - c.pos.z) < 2.6);
      if (!near.length) return false;
      const sf = c.surf && Math.random() < .75 ? c.surf : pick(near), m = Math.min(.12, (sf.x1 - sf.x0) / 3, (sf.z1 - sf.z0) / 3);
      const to = V(rand(sf.x0 + m, sf.x1 - m), sf.y, rand(sf.z0 + m, sf.z1 - m));
      if (Math.hypot(to.x - head.x, to.z - head.z) < .45) return false;
      const dist = Math.hypot(to.x - c.pos.x, to.z - c.pos.z), rise = Math.max(0, to.y - c.pos.y);
      c.nextSurf = sf;
      startHop(c, to, .18 + rise * .6, (.4 + dist * .2 + Math.sqrt(rise) * .35) * TUNE.hop, 'idle');
      if (rise > .2) { SND.wee(c.pitch * 1.1, c.bus); setMood(c, 'happy', .8); }
      return true;
    }
    function chooseNext(c) {
      const hd = Math.hypot(c.pos.x - head.x, c.pos.z - head.z);
      let to = null, h = rand(.12, .26);
      if (!c.gold && phase.party <= 0 && !c.surf && Math.random() < TUNE.wall && tryCling(c)) return;
      if (surfaces.length && Math.random() < (c.surf ? .6 : .2) && hopOnFurniture(c)) return;
      if (!c.zoom && hd > .9 && hd < 3.2 && (c.tauntNext || Math.random() < (c.gold ? .05 : .13))) { c.state = 'taunt'; c.t = 0; c.tauntNext = false; setMood(c, 'cheeky', 1.1); SND.giggle(c.pitch, c.bus); return; }
      if (!c.zoom && Math.random() < (c.gold ? .4 : .14)) c.zoom = 3;
      if (hd < .75) { to = floorTarget(c.pos, .7, 1.2, head); if (to) { h = .2; setMood(c, 'oh', .5); SND.chirp(c.pitch * 1.2, c.bus); } }
      if (!to) to = floorTarget(c.pos, .35, 1.05);
      if (!to) { to = c.pos.clone(); h = .1; }
      const dist = Math.hypot(to.x - c.pos.x, to.z - c.pos.z);
      const quick = c.gold ? .62 : c.zoom > 0 ? .75 : 1;
      startHop(c, to, h, (.34 + dist * .2 + Math.max(0, h - .25) * .4) * quick * TUNE.hop, 'idle');
    }
    function startle(c, b) {
      setMood(c, 'oh', .5);
      if (c.state !== 'idle' || c.surf || c.pos.y > room.floorY + .1) return;
      creatureCenter(c, _a).sub(b.pos);
      const ahead = _a.dot(_b.copy(b.vel).normalize());
      const miss = Math.sqrt(Math.max(0, _a.lengthSq() - ahead * ahead));
      if (miss > b.r * TUNE.catchScale + creatureHitR(c) + .05 || Math.random() > .12 * TUNE.dodge) return;
      _a.copy(b.vel).setY(0).normalize();
      const side = Math.random() < .5 ? 1 : -1;
      const to = V(c.pos.x - _a.z * side * .45, c.pos.y, c.pos.z + _a.x * side * .45);
      if (insideRoom(to, .2)) { startHop(c, to, .14, .28, 'idle'); c.state = 'hop'; SND.chirp(c.pitch * 1.3, c.bus); }
    }
    // at a jar party, everyone still out hops home into the nearest hole
    function goHome(c) {
      if (['caught', 'vanish', 'suck', 'peek'].includes(c.state)) return;
      const open = portals.filter(p => p.state === 'open' || p.state === 'opening');
      if (!open.length) { c.state = 'vanish'; c.t = 0; return; }
      let best = open[0], bd = Infinity;
      for (const p of open) { const d = p.P.distanceTo(c.pos); if (d < bd) { bd = d; best = p; } }
      c.home = best; best.users++; c.catchable = false;
      c.state = 'suck'; c.t = 0; c.suck = { from: c.pos.clone(), T: .7 + bd * .18, delay: rand(0, .5) };
      setMood(c, 'happy', 5);
    }

    const hd0 = c => Math.hypot(c.pos.x - head.x, c.pos.z - head.z);
    function updateCreature(c, dt) {
      const f = c.f;
      c.t += dt;
      if (c.moodT > 0) { c.moodT -= dt; if (c.moodT <= 0 && f.mood !== 'happy') f.mood = 'smile'; }
      const opts = { still: false, air: false, wiggle: false, lookAt: headW };
      switch (c.state) {
        case 'peek': {
          const p = c.portal, k = Math.min(1, c.t / .16);
          c.grow = easeOut(k);
          if (c.t < dt * 1.5) SND.pop(420 + c.pitch * .25, .6, c.bus);
          c.pos.lerpVectors(portalInside(p, _c), portalMouth(p, _d), k);
          c.targetYaw = c.yaw = 0;
          opts.air = true; opts.wiggle = true;
          if (k >= 1) {
            c.grow = 1;
            const F = flingTarget(p), d = Math.hypot(F.x - c.pos.x, F.z - c.pos.z), drop = Math.max(0, c.pos.y - F.y);
            if (Math.random() < .35 || c.gold) SND.wee(c.pitch, c.bus);
            setMood(c, Math.random() < .5 ? 'happy' : 'oh', .7);
            startHop(c, F, rand(.12, .32), (.45 + d * .17 + Math.sqrt(drop) * .25) * TUNE.hop, 'idle');
            c.state = 'hop'; c.t = 0; c.catchable = true; c.flung = true;
            p.users = Math.max(0, p.users - 1);
          }
          break;
        }
        case 'cling': {
          c.catchable = true; c.targetYaw = 0;
          c.pos.y -= c.cling.slide * dt;
          opts.cling = true; opts.wiggle = Math.sin(c.t * 3 + c.pitch) > .7;
          if (c.t < dt * 1.5) { SND.land(c.bus); if (Math.random() < .5) SND.giggle(c.pitch, c.bus); }
          if (c.t > c.cling.T || c.pos.y < Math.max(room.floorY + .3, -PH / 2 - C_R)) {
            const base = _c.set(c.pos.x, room.floorY, .45);
            const to = floorTarget(base, .2, .8) || base.clone();
            startHop(c, to, .12, (.45 + Math.sqrt(Math.max(0, c.pos.y - room.floorY)) * .3) * TUNE.hop, 'idle');
            c.cling = null;
          }
          break;
        }
        case 'taunt': {
          opts.wiggle = true;
          c.targetYaw = yawTo(head.x - c.pos.x, head.z - c.pos.z);
          c.pos.y = groundY(c) + Math.abs(Math.sin(c.t * 9)) * .045;
          if (c.t > 1.1) { c.pos.y = groundY(c); chooseNext(c); }
          break;
        }
        case 'crouch': {
          f.squash += (-.16 - f.squash) * Math.min(1, dt * 30); f.squashV = 0;
          opts.still = true;
          if (c.t > .1) { c.state = 'hop'; c.t = 0; f.squashV = 3.5; }
          break;
        }
        case 'hop': {
          const h = c.hop; h.t += dt;
          const u = Math.min(1, h.t / h.T);
          c.pos.lerpVectors(h.from, h.to, u);
          c.pos.y += 4 * h.h * u * (1 - u);
          opts.air = true;
          if (u >= 1) {
            c.pos.copy(h.to); f.squashV -= 5.5; SND.land(c.bus);
            c.surf = h.next === 'cling' ? null : h.surf;
            c.state = h.next; c.t = 0;
            if (c.state === 'idle') {
              c.idleT = c.zoom > 0 ? .06 : c.gold ? rand(.15, .5) : c.flung ? rand(.2, .6) : rand(.35, 1.1);
              if (c.zoom > 0) c.zoom--;
              c.flung = false;
              if (Math.random() < .3) setMood(c, 'happy', .7);
            }
          }
          break;
        }
        case 'idle': {
          opts.still = true;
          c.targetYaw = yawTo(head.x - c.pos.x, head.z - c.pos.z);
          let nb = null, nd = .9;
          for (const b of orbs) { const d = b.pos.distanceTo(c.pos); if (d < nd) { nd = d; nb = b; } }
          if (nb) { c.targetYaw = yawTo(nb.pos.x - c.pos.x, nb.pos.z - c.pos.z); opts.lookAt = lookW.copy(nb.pos).applyMatrix4(group.matrixWorld); }
          // an orb charging in your hand: they watch it (uh-oh)
          else if (heldAt.on && heldAt.p.distanceTo(c.pos) < 2.5) opts.lookAt = lookW.copy(heldAt.p).applyMatrix4(group.matrixWorld);
          // you look at it: it waves hello (now and then); close to you: it holds its arms up to be picked up
          c.waveCool -= dt;
          if (!nb && c.waveCool <= 0 && c.waveT <= 0) {
            creatureCenter(c, _g).applyMatrix4(group.matrixWorld).sub(headW);
            const dist = _g.length();
            if (dist < 3.5 && _g.normalize().dot(headFwd) > .965) { c.waveT = 1.6; c.waveCool = rand(5, 9); c.waveSide = Math.random() < .5 ? -1 : 1; SND.chirp(c.pitch * 1.1, c.bus); }
          }
          if (c.waveT > 0) { c.waveT -= dt; opts.wave = c.waveSide; if (c.t > c.idleT) c.idleT = c.t + dt; }
          if (c.begs && hd0(c) < 1.05) opts.beg = true;
          if (c.t < dt * 1.5 && Math.random() < .15) { SND.chirp(c.pitch, c.bus); opts.wiggle = true; }
          opts.wiggle = opts.wiggle || Math.sin(c.t * 2.3 + c.pitch) > .92;
          if (c.t > c.idleT) chooseNext(c);
          break;
        }
        case 'suck': {
          const S = c.suck, p = c.home;
          if (c.t < S.delay) { opts.still = true; opts.wiggle = true; break; }
          const k = Math.min(1, (c.t - S.delay) / S.T), e = k * k;
          _d.lerpVectors(S.from, portalMouth(p, _c), e).addScaledVector(UPV, Math.sin(k * Math.PI) * .25);
          c.pos.copy(_d); c.pos.x += Math.sin(k * 9) * .08 * (1 - k);
          c.grow = 1 - smooth((k - .55) / .45);
          c.targetYaw += dt * 12; f.squash = .25 * k;
          opts.air = true; opts.wiggle = true;
          if (c.t > S.delay && c.t - dt <= S.delay) SND.wee(c.pitch * 1.2, c.bus);
          if (k >= 1) { p.users = Math.max(0, p.users - 1); SND.pop(900, .4, c.bus); removeCreature(c); return; }
          break;
        }
        case 'vanish': {
          c.catchable = false;
          c.grow = Math.max(0, 1 - easeOut(c.t / .3));
          if (c.t > .3) { sparkles(creatureCenter(c, _a), 6, [f.col.bulb, 0xffffff], .5, .025); removeCreature(c); return; }
          break;
        }
        case 'caught': updateCapture(c, dt); return;
      }
      if (c.gold && Math.random() < dt * 14) fx.spark({ pos: creatureCenter(c, _a).add(_b.set(rand(-.08, .08), rand(-.05, .1), rand(-.08, .08))), vel: _d.set(0, .15, 0), tex: 'star', color: pick([0xffe066, 0xffffff, 0xfff3b0]), life: .6, grav: 0, size: .022, spin: 3 });
      c.yaw = angleLerp(c.yaw, c.targetYaw, Math.min(1, dt * 9));
      f.root.position.copy(c.pos); f.root.rotation.set(0, c.yaw, 0);
      f.root.scale.setScalar(Math.max(.01, c.grow ?? 1));
      if (!['peek', 'vanish', 'suck'].includes(c.state)) c.grow = 1;
      c.vel.subVectors(c.pos, c.prev).divideScalar(Math.max(dt, 1e-3)); c.prev.copy(c.pos);
      kit.animateFluffkin(f, dt, c.vel, opts);
      updateShadow(c);
    }
    function updateShadow(c) {
      const gy = c.state === 'hop' && c.hop?.surf ? Math.max(room.floorY, c.pos.y > c.hop.surf.y - .02 && insideSurf(c.hop.surf, c.pos) ? c.hop.surf.y : room.floorY) : groundY(c);
      const above = c.pos.y - gy, onWall = c.state === 'cling' || c.state === 'peek' || c.state === 'suck';
      c.shadow.visible = !onWall && above < 1.2 && c.state !== 'caught';
      c.shadow.position.set(c.pos.x, gy + .003, c.pos.z);
      const k = clamp(1 - above / 1.2, 0, 1);
      c.shadow.scale.setScalar(Math.max(.01, (.55 + .45 * k) * c.f.root.scale.x));
    }

    // ---- catching ----
    let combo = 0, comboCol = -1;
    function catchCreature(c, b) {
      c.catchable = false; c.state = 'caught';
      const center = creatureCenter(c, V());
      b.state = 'capture'; b.tint = new THREE.Color(c.f.col.base); b.tintK = 0; b.wob = .03; b.thin = 0;
      c.cap = { b, t: 0, all: 0, phase: 'grow', r0: b.r, from: b.pos.clone(), flyFrom: V() };
      if (!c.gold) { if (comboCol === c.ci) combo++; else { combo = 1; comboCol = c.ci; } }
      SND.catch(c.gold ? 6 : combo);
      if (c.gold) { sfx.success(); fx.confetti(center, 30); }
      sparkles(center, 10, [c.f.col.bulb, 0xffffff], .9);
      setMood(c, 'oh', 10);
      state.caught++;
    }
    function updateCapture(c, dt) {
      const cap = c.cap, f = c.f, b = cap.b;
      cap.t += dt; cap.all += dt;
      b.sdir.copy(UPV);
      b.stretch = cap.phase === 'fly' ? 0 : .24 * Math.exp(-6 * cap.all) * Math.cos(24 * cap.all);
      b.wob = .02 + .07 * Math.exp(-5 * cap.all);
      const opts = { air: true, still: false, lookAt: headW, flail: cap.phase === 'grow' || (cap.phase === 'float' && cap.t < .25) };
      const center = creatureCenter(c, _b);
      if (cap.phase === 'grow') {
        const k = easeOut(cap.t / .28);
        b.r = lerp(cap.r0, f.r * 2, k); b.pos.lerpVectors(cap.from, center, k); b.tintK = k * .3;
        if (cap.t >= .28) { cap.phase = 'float'; cap.t = 0; cap.y0 = c.pos.y; }
      } else if (cap.phase === 'float') {
        c.pos.y = cap.y0 + smooth(cap.t / .6) * .26; c.yaw += dt * 2.2;
        if (cap.t > .2 && f.mood !== 'happy') { f.mood = 'happy'; SND.giggle(c.pitch, c.bus); }
        opts.wiggle = true;
        if (cap.t >= .6) { cap.phase = 'fly'; cap.t = 0; cap.flyFrom.copy(c.pos); jarState.lidT = 1.2; }
      } else {
        const T = .95, u = smooth(cap.t / T), to = jarMouth(_c);
        const mid = _d.lerpVectors(cap.flyFrom, to, .5); mid.y = Math.max(cap.flyFrom.y, to.y) + .45;
        const a = 1 - u;
        c.pos.set(a * a * cap.flyFrom.x + 2 * a * u * mid.x + u * u * to.x, a * a * cap.flyFrom.y + 2 * a * u * mid.y + u * u * to.y, a * a * cap.flyFrom.z + 2 * a * u * mid.z + u * u * to.z);
        f.root.scale.setScalar(lerp(1, JAR.miniR * JAR_SCALE / f.r, u * u));
        c.yaw += dt * 5;
        jarState.lidT = Math.max(jarState.lidT, .6);
        if (cap.t >= T) {
          b.state = 'fly'; popBubble(b, true);
          SND.pop(900, .5); SND.plop();
          sparkles(c.pos, 8, [f.col.bulb, 0xffffff, 0xffe680], .5, .022);
          if (jarState.party <= 0) addMini(c.ci);
          removeCreature(c);
          if (minis.length >= JAR_FULL && jarState.party <= 0) jarParty();
          return;
        }
      }
      if (cap.phase !== 'fly') f.root.scale.setScalar(1);
      f.root.position.copy(c.pos); f.root.rotation.set(0, c.yaw, 0);
      c.vel.subVectors(c.pos, c.prev).divideScalar(Math.max(dt, 1e-3)); c.prev.copy(c.pos);
      kit.animateFluffkin(f, dt, cap.phase === 'fly' ? c.vel.multiplyScalar(.2) : c.vel, opts);
      creatureCenter(c, center);
      if (cap.phase !== 'grow') { b.pos.copy(center); b.r = f.r * 2 * f.root.scale.x; }
      b.mesh.position.copy(b.pos); b.mesh.scale.setScalar(b.r);
      updateShadow(c);
    }
    // The jar is full: a little party, everyone still out goes home, the jar empties, and it all starts again.
    function jarParty() {
      jarState.party = 2.6; jarState.lidT = 2.6; jarState.wobble = 1;
      SND.party(); fx.confetti(jarMouth(V()), 50);
      for (const c of creatures) goHome(c);
      phase.party = 4; phase.pending.length = 0;
      for (const p of portals) p.family = 0;
    }

    // ---- bubbles ----
    const BUBBLE_GEO = new THREE.SphereGeometry(1, 32, 22);
    const bubbles = [];
    function makeBubbleMesh(b) {
      const m = new THREE.Mesh(BUBBLE_GEO, bubbleMat);
      m.renderOrder = 4; m.frustumCulled = false;
      m.onBeforeRender = (r, s, cam, g, mat) => {
        const u = mat.uniforms;
        u.uSeed.value = b.seed; u.uWobble.value = b.wob; u.uPopT.value = b.popT ?? -1; u.uPopDir.value.copy(b.popDir || UPV);
        u.uTintK.value = b.tintK || 0; if (b.tint) u.uTint.value.copy(b.tint);
        u.uStretch.value = b.stretch || 0; u.uStretchDir.value.copy(b.sdir || UPV).transformDirection(group.matrixWorld); u.uThin.value = b.thin || 0;
        mat.uniformsNeedUpdate = true;
      };
      group.add(m);
      return m;
    }
    function sweepCreatures(p0, p1, r) {
      _a.subVectors(p1, p0);
      const L2 = Math.max(_a.lengthSq(), 1e-9);
      let best = null, bestU = Infinity;
      for (const c of creatures) {
        if (!c.catchable) continue;
        creatureCenter(c, _c);
        const u = clamp(_b.subVectors(_c, p0).dot(_a) / L2, 0, 1);
        const d = _b.copy(p0).addScaledVector(_a, u).distanceTo(_c);
        if (d < r * TUNE.catchScale + creatureHitR(c) && u < bestU) { bestU = u; best = c; }
      }
      return best;
    }
    // the floor and the wall pane (the wall floats, so only the pane itself)
    function touchSurface(p, r) {
      if (p.y < room.floorY + r) return true;
      for (const sf of surfaces) if (p.y < sf.y + r && p.y > sf.y - .4 && insideSurf(sf, p, -r)) return true;
      return p.z < r && p.z > -.3 && Math.abs(p.x) < PW / 2 && Math.abs(p.y) < PH / 2;
    }
    // the Fluffkin closest to the line a bubble was pushed along (within about 25 degrees)
    function aimTarget(from, dir) {
      let best = null, bestC = Math.cos(.5);
      for (const c of creatures) {
        if (!c.catchable) continue;
        const cs = creatureCenter(c, _a).sub(from).normalize().dot(_b.copy(dir).normalize());
        if (cs > bestC) { bestC = cs; best = c; }
      }
      return best;
    }
    // ---- energy orbs: what you shoot ----
    // A bright ball of light with a sparkling tail, in a strong colour that
    // changes with every shot, so it stands out in any room. When it reaches a
    // Fluffkin it bursts into a bubble round it; when it misses it fizzles out
    // softly where it lands, and Fluffkins nearby jump.
    const ORB_COLOURS = [0xff3fd2, 0x22e8ff, 0xffd02a, 0x66ff5a, 0xff7a2e, 0xa47bff];
    let orbColourI = Math.floor(Math.random() * ORB_COLOURS.length);
    const nextOrbColour = () => ORB_COLOURS[(orbColourI = (orbColourI + 1) % ORB_COLOURS.length)];
    const orbR = k => lerp(.032, .056, k);
    const ORB_V = k => lerp(4.4, 3.6, k), ORB_GRAV = 1.0, ORB_DRAG = .3, ORB_LIFE = 1.8, TRAIL = 14;
    const ORB_GEO = new THREE.SphereGeometry(1, 20, 14);
    const glowTex = textures().glow, ringTex = textures().ring;
    // the ball: white-hot in the middle, its colour at the rim (opaque, so it shows on a white wall too)
    const orbMaterial = color => new THREE.ShaderMaterial({
      uniforms: { uC: { value: new THREE.Color(color) }, uT: { value: 0 } },
      vertexShader: `varying vec3 vN; varying vec3 vW; varying vec3 vL; void main() { vL = position; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform vec3 uC; uniform float uT; varying vec3 vN; varying vec3 vW; varying vec3 vL;
        void main() {
          float f = max(dot(normalize(vN), normalize(cameraPosition - vW)), 0.0);
          float swirl = 0.5 + 0.5 * sin(atan(vL.y, vL.x) * 3.0 + vL.z * 4.0 - uT * 9.0);
          vec3 c = mix(uC * (0.75 + 0.35 * swirl), vec3(1.0), smoothstep(0.45, 0.95, f));
          gl_FragColor = vec4(c, 1.0);
        }`,
      toneMapped: false,
    });
    const addSprite = (color, opacity, map = glowTex) => new THREE.Sprite(new THREE.SpriteMaterial({ map, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    function orbVisual(color) {
      const g = new THREE.Group();
      const core = new THREE.Mesh(ORB_GEO, orbMaterial(color)); core.scale.setScalar(.62);
      const inner = addSprite(color, 1), outer = addSprite(color, .42);
      inner.scale.setScalar(3.4); outer.scale.setScalar(7.5);
      inner.renderOrder = outer.renderOrder = 7;
      g.add(outer, inner, core);
      group.add(g);
      return { g, core, inner, outer };
    }
    function freeVisual(v) { group.remove(v.g); v.g.traverse(o => { if (o.material) o.material.dispose(); }); }
    // the tails of all orbs: one instanced mesh of fading glow balls
    const trailMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: .75, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const trail = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), trailMat, TRAIL * 8);
    trail.instanceMatrix.setUsage(THREE.DynamicDrawUsage); trail.setColorAt(0, new THREE.Color()); trail.frustumCulled = false; trail.renderOrder = 6; trail.count = 0;
    group.add(trail);
    // bursts of light: {sprite, t, T, s0, s1, o0}
    const flashes = [];
    function flash(pos, color, s0, s1, T, opacity = 1, map = glowTex) {
      const s = addSprite(color, opacity, map); s.position.copy(pos); s.scale.setScalar(s0); s.renderOrder = 8; group.add(s);
      flashes.push({ s, t: 0, T, s0, s1, o0: opacity });
    }
    function updateFlashes(dt) {
      for (let i = flashes.length - 1; i >= 0; i--) {
        const F = flashes[i]; F.t += dt;
        const k = F.t / F.T;
        if (k >= 1) { group.remove(F.s); F.s.material.dispose(); flashes.splice(i, 1); continue; }
        F.s.scale.setScalar(lerp(F.s0, F.s1, 1 - (1 - k) ** 3)); F.s.material.opacity = F.o0 * (1 - k) ** 1.5;
      }
    }
    const orbs = [];
    // k: 0 quick, 1 fully charged (bigger and easier to catch with); spd scales the speed;
    // assist: drift a little towards a Fluffkin near the line (hand pushes); buzz: the shooter's rumble
    function fireOrb(origin, dir, k, { spd = 1, assist = false, buzz = null, color = nextOrbColour() } = {}) {
      const r = orbR(k), d = dir.clone().normalize();
      const pos = origin.clone();
      const o = { pos, prev: pos.clone(), vel: d.clone().multiplyScalar(ORB_V(k) * spd), k, r, color, age: 0, hist: [], target: assist ? aimTarget(pos, d) : null, buzz, noticed: new Set(), sparkT: 0, vis: orbVisual(color) };
      o.vis.g.position.copy(pos); o.vis.g.scale.setScalar(r);
      orbs.push(o);
      if (orbs.length > 6) fizzle(orbs[0], false);
      flash(pos, color, r * 3, r * 9, .22, .9);
      SND.launch(k); buzz?.(.35 + .4 * k, 35 + 30 * k); state.shots++;
      return o;
    }
    function removeOrb(o) { freeVisual(o.vis); const i = orbs.indexOf(o); if (i >= 0) orbs.splice(i, 1); }
    // it reached a Fluffkin: a flash, a ring of light, sparkles, and the bubble forms round it
    function orbHit(o, c) {
      const center = creatureCenter(c, V());
      const b = { pos: o.pos.clone(), vel: o.vel.clone(), r: o.r, k: o.k, age: 0, seed: Math.random() * 10, wob: .07, popT: -1, popDir: V(0, 1, 0), state: 'fly', stretch: 0, sdir: V(0, 1, 0), thin: 0, noticed: new Set(), prev: o.pos.clone() };
      b.mesh = makeBubbleMesh(b); b.mesh.position.copy(b.pos); b.mesh.scale.setScalar(b.r);
      bubbles.push(b);
      flash(center, o.color, o.r * 4, .38, .35, .9);
      flash(center, 0xffffff, o.r * 2, .25, .18, 1);
      flash(center, o.color, .05, .7, .5, .9, ringTex);
      sparkles(center, 16, [o.color, 0xffffff, c.f.col.bulb], 1.4, .034);
      SND.zap(); o.buzz?.(1, 110);
      removeOrb(o);
      catchCreature(c, b);
    }
    // it missed: a soft fizzle, a ripple if it touched the wall, and nearby Fluffkins jump
    function fizzle(o, landed) {
      flash(o.pos, o.color, o.r * 3, o.r * 10, .3, .8);
      for (let i = 0; i < 8; i++) fx.spark({ pos: o.pos, vel: _d.set(rand(-1, 1), rand(-.2, 1.2), rand(-1, 1)).normalize().multiplyScalar(rand(.3, .9)), tex: 'star', color: i % 2 ? o.color : 0xffffff, life: rand(.35, .6), grav: 1.2, drag: 2, size: .022, spin: 5 });
      if (landed && Math.abs(o.pos.z) < .06 && Math.abs(o.pos.x) < PW / 2 && Math.abs(o.pos.y) < PH / 2) fx.ripple(o.pos.x, o.pos.y, o.color, .2);
      if (landed) SND.fizz();
      for (const c of creatures) {
        if (!c.catchable || c.state === 'caught' || c.state === 'cling') continue;
        if (creatureCenter(c, _a).distanceTo(o.pos) > .55) continue;
        setMood(c, 'oh', .55); c.tauntNext = Math.random() < .6;
        if (c.state === 'idle') { const away = _b.subVectors(c.pos, o.pos).setY(0); const to = c.pos.clone().addScaledVector(away.lengthSq() > 1e-4 ? away.normalize() : _b.set(1, 0, 0), .18); to.y = groundY(c); if (c.surf) { c.nextSurf = c.surf; if (!insideSurf(c.surf, to)) to.copy(c.pos); } startHop(c, c.surf || insideRoom(to, .15) ? to : c.pos, .2, .3, 'idle'); c.state = 'hop'; SND.chirp(c.pitch * 1.3, c.bus); }
      }
      removeOrb(o);
    }
    const _tm = new THREE.Matrix4(), _tq = new THREE.Quaternion(), _ts = V(), _tc = new THREE.Color();
    function stepOrb(pos, vel, dt) { vel.y -= ORB_GRAV * dt; vel.multiplyScalar(Math.exp(-ORB_DRAG * dt)); pos.addScaledVector(vel, dt); }
    function updateOrbs(dt, t) {
      let n = 0;
      for (const o of [...orbs]) {
        o.age += dt; o.prev.copy(o.pos);
        if (o.target && o.age < 1.2) {
          if (!o.target.catchable) o.target = null;
          else { const sp = o.vel.length(); creatureCenter(o.target, _a).sub(o.pos); o.vel.lerp(_a.setLength(sp), Math.min(1, dt * 6)); }
        }
        stepOrb(o.pos, o.vel, dt);
        const v = o.vis, pulse = 1 + .08 * Math.sin(t * 30 + o.k * 5);
        v.g.position.copy(o.pos); v.g.scale.setScalar(o.r * pulse);
        v.inner.material.rotation += dt * 7; v.core.material.uniforms.uT.value = t;
        o.hist.unshift(o.pos.clone()); if (o.hist.length > TRAIL) o.hist.pop();
        // sparkles shed along the way
        o.sparkT -= dt;
        if (o.sparkT <= 0) { o.sparkT = .03; fx.spark({ pos: _a.copy(o.pos).add(_b.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(o.r * .8)), vel: _b.copy(o.vel).multiplyScalar(-.08).add(_c.set(rand(-.15, .15), rand(-.05, .2), rand(-.15, .15))), tex: 'star', color: Math.random() < .5 ? o.color : 0xffffff, life: rand(.3, .55), grav: .3, drag: 2.5, size: o.r * .55, spin: 6 }); }
        const hit = sweepCreatures(o.prev, o.pos, o.r);
        if (hit) { orbHit(o, hit); continue; }
        const speed = o.vel.length();
        for (const c of creatures) {
          if (!c.catchable || o.noticed.has(c)) continue;
          creatureCenter(c, _a);
          if (_a.distanceTo(o.pos) > .65 || _b.subVectors(_a, o.pos).dot(o.vel) <= 0) continue;
          o.noticed.add(c); startle(c, o);
        }
        const into = portals.find(p => p.R > .05 && p.P.distanceTo(o.pos) < p.R * .85);
        if (into) { removeOrb(o); SND.pop(380, .4); suckIn(into, 6); continue; }
        if (o.age > .03 && touchSurface(o.pos, o.r * .7)) { fizzle(o, true); continue; }
        if (o.age > ORB_LIFE || speed < .3) { fizzle(o, false); continue; }
        // the tail
        for (let j = 1; j < o.hist.length && n < trail.instanceMatrix.count; j++) {
          const kk = j / TRAIL;
          _tm.compose(o.hist[j], _tq, _ts.setScalar(o.r * .62 * (1 - kk)));
          trail.setMatrixAt(n, _tm); trail.setColorAt(n, _tc.set(o.color).multiplyScalar(1 - kk * .7)); n++;
        }
      }
      trail.count = n; trail.instanceMatrix.needsUpdate = true; if (trail.instanceColor) trail.instanceColor.needsUpdate = true;
      updateFlashes(dt);
    }

    function popBubble(b, quiet) {
      if (b.state !== 'fly') return;
      b.state = 'pop'; b.popT = 0; b.stretch = 0;
      if (b.vel.lengthSq() > .04) b.popDir.copy(b.vel).normalize().negate(); else b.popDir.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize();
      if (!quiet) { SND.pop(1000 - b.k * 350 + Math.random() * 250, .55 + b.k * .3); for (let i = 0; i < 6; i++) fx.spark({ pos: _a.copy(b.pos).addScaledVector(_b.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize(), b.r * .8), vel: _d.set(rand(-1, 1), rand(-.5, 1), rand(-1, 1)).normalize().multiplyScalar(rand(.3, .8)), color: 0xdff6ff, life: .35, grav: 1.5, drag: 1, size: .007 }); }
    }
    function removeBubble(b) { group.remove(b.mesh); bubbles.splice(bubbles.indexOf(b), 1); }
    function updateBubbles(dt, t) {
      bubbleMat.uniforms.uTime.value = t;
      for (let i = bubbles.length - 1; i >= 0; i--) {
        const b = bubbles[i];
        if (b.state === 'pop') { b.popT += dt * (4.5 - b.k * 1.5); if (b.popT >= 1) removeBubble(b); continue; }
        // bubbles only exist to hold a caught Fluffkin (updateCapture moves them) and to pop
      }
    }

    // ---- the aim guide (controllers only, while the trigger is down): dots along the path, coloured when it will catch one ----
    const GUIDE_DOTS = 30, GUIDE_GAP = .09;
    const DOT_GEO = new THREE.SphereGeometry(1, 8, 6), MARK_GEO = new THREE.RingGeometry(.88, 1, 48);
    const GUIDE_BASE = new THREE.Color(.55, .85, 1);
    function makeGuide() {
      const mat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: .6 });
      const dots = new THREE.InstancedMesh(DOT_GEO, mat, GUIDE_DOTS);
      dots.instanceMatrix.setUsage(THREE.DynamicDrawUsage); dots.setColorAt(0, new THREE.Color());
      dots.frustumCulled = false; dots.renderOrder = 6;
      const markMat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide });
      const mark = new THREE.Mesh(MARK_GEO, markMat); mark.renderOrder = 6;
      group.add(dots, mark);
      return { dots, mat, mark, markMat, vis: 0 };
    }
    const PATH_MAX = 200;
    const path = { pts: Array.from({ length: PATH_MAX }, () => V()), n: 0, hit: null, end: V(), wall: false };
    const _pp = V(), _pv = V(), _pPrev = V();
    function predictPath(origin, dir, k) {
      const r = orbR(k), dt = 1 / 60;
      _pp.copy(origin); _pv.copy(dir).normalize().multiplyScalar(ORB_V(k));
      path.n = 0; path.hit = null; path.wall = false;
      path.pts[path.n++].copy(_pp);
      for (let t = 0; t < ORB_LIFE && path.n < PATH_MAX; t += dt) {
        _pPrev.copy(_pp); stepOrb(_pp, _pv, dt);
        path.pts[path.n++].copy(_pp);
        const c = sweepCreatures(_pPrev, _pp, r);
        if (c) { path.hit = c; break; }
        if (t > .03 && touchSurface(_pp, r * .7)) { path.wall = true; break; }
      }
      path.end.copy(_pp);
      return path;
    }
    const _gm = new THREE.Matrix4(), _gq = new THREE.Quaternion(), _gs = V(), _gsc = V(), _gc = new THREE.Color(), _gTint = new THREE.Color();
    function updateGuide(g, origin, dir, k, strength, dt, t) {
      g.vis += ((strength > 0 ? 1 : 0) - g.vis) * Math.min(1, dt * 12);
      const show = g.vis > .02;
      g.dots.visible = g.mark.visible = show;
      if (!show) return;
      const p = predictPath(origin, dir, k), hit = p.hit;
      if (hit) _gTint.set(hit.f.col.css); else _gTint.copy(GUIDE_BASE);
      let n = 0, acc = GUIDE_GAP * .4 - ((t * .35) % GUIDE_GAP), total = 0;
      for (let i = 1; i < p.n && n < GUIDE_DOTS; i++) {
        const a = p.pts[i - 1], b = p.pts[i], L = a.distanceTo(b);
        acc += L; total += L;
        while (acc >= GUIDE_GAP && n < GUIDE_DOTS) {
          acc -= GUIDE_GAP;
          _gs.copy(b).lerp(a, acc / Math.max(L, 1e-6));
          if (_gs.distanceTo(origin) > .1) {
            _gm.compose(_gs, _gq, _gsc.setScalar(.0042 + Math.min(.005, total * .0014)));
            g.dots.setMatrixAt(n, _gm);
            g.dots.setColorAt(n, _gc.copy(_gTint).multiplyScalar(hit || p.wall ? 1 - .45 * (n / GUIDE_DOTS) : 1 - n / GUIDE_DOTS));
            n++;
          }
        }
      }
      g.dots.count = n; g.dots.instanceMatrix.needsUpdate = true;
      if (g.dots.instanceColor) g.dots.instanceColor.needsUpdate = true;
      g.mat.opacity = (.32 + .5 * strength) * g.vis;
      if (hit) {
        creatureCenter(hit, g.mark.position); g.mark.lookAt(_a.copy(head).applyMatrix4(group.matrixWorld));
        g.mark.scale.setScalar(creatureHitR(hit) * (1.3 + .08 * Math.sin(t * 9)));
        g.markMat.color.copy(_gTint);
      } else g.mark.visible = false;
      g.markMat.opacity = (.45 + .45 * strength) * g.vis;
    }

    // ---- shooting ----
    // Hands (Kas, 2026-12-04: a pinch is hard for some children, and a pointing
    // line feels wrong): hold an open hand up in front of you and a glowing orb
    // gathers just past your palm, pulling sparkles in; keep the hand still and
    // it grows. Push the hand forward, like pushing a ball away, and it flies
    // the way you pushed; a harder push sends it faster. No line: the push aims,
    // and orbs drift a little towards a Fluffkin close to where you pushed. A
    // pinch still sends one.
    // Controllers: the trigger (a tap for a quick one, hold to charge a big one),
    // aimed along the SDK's pointing ray, with a guide only while the trigger is
    // down, and a rumble on launch and on a catch.
    const PUSH_V = .7, REARM_V = .25, READY_T = .18;
    const shooters = new Map();
    const shooterOf = id => shooters.get(id) ?? shooters.set(id, { charging: false, pending: false, t: 0, k: 0, cool: 0, guide: makeGuide(), held: null, color: nextOrbColour(), seen: false, prev: null, vel: V(), armed: true, quiet: 0, grow: 0, inT: 0, hum: null }).get(id);
    const _so = V(), _sd = V(), _sh = V(), _sf = V(), _sp = V();
    // the orb waiting at the palm or controller while it charges
    function showHeld(s, pos, k, showK, dt, t) {
      if (!s.held) s.held = orbVisual(s.color);
      const v = s.held;
      v.g.visible = showK > 0;
      if (showK <= 0) { humStop(s); return; }
      const r = orbR(k) * showK * (1 + .1 * Math.sin(t * 14));
      v.g.position.copy(pos); v.g.scale.setScalar(Math.max(.001, r));
      v.inner.material.rotation += dt * (4 + 8 * k); v.core.material.uniforms.uT.value = t;
      v.outer.material.opacity = .3 + .3 * k;
      // sparkles are drawn into it while it charges
      s.inT -= dt;
      if (s.inT <= 0) { s.inT = .07 - .04 * k; const from = _a.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize().multiplyScalar(.09 + .05 * k).add(pos); fx.spark({ pos: from, vel: _b.subVectors(pos, from).multiplyScalar(3.5), tex: 'star', color: Math.random() < .6 ? s.color : 0xffffff, life: .26, grav: 0, drag: 0, size: .012 + .01 * k, spin: 4 }); }
      humSet(s, k);
    }
    function hideHeld(s) { if (s.held) s.held.g.visible = false; humStop(s); }
    function release(s) { if (s.held) { freeVisual(s.held); s.held = null; } s.color = nextOrbColour(); humStop(s); }
    function controllerShooting(s, h, dt, t) {
      if (h.dir) _sd.set(h.dir.x, h.dir.y, h.dir.z).normalize(); else _sd.copy(_sf);
      _so.copy(_sp).addScaledVector(_sd, .07);
      if (h.start) s.pending = true;
      if (!s.charging && s.pending && s.cool <= 0) {
        s.pending = false;
        fireOrb(_so, _sd, 0, { buzz: h.buzz, color: s.color }); release(s); s.cool = .15;
        s.charging = true; s.t = 0; s.k = 0;
      }
      if (s.charging) {
        if (h.active) { s.t += dt; s.k = holdK(s.t); }
        else {
          if (s.k > .12) { fireOrb(_so, _sd, s.k, { buzz: h.buzz, color: s.color }); release(s); s.cool = .2; }
          s.charging = false; s.k = 0;
        }
      }
      const charging = s.charging && s.k > .01;
      updateGuide(s.guide, _so, _sd, charging ? s.k : 0, s.charging ? 1 : 0, dt, t);
      if (charging) { showHeld(s, _so, s.k, 1, dt, t); if (Math.random() < dt * 20) h.buzz?.(.05 + .15 * s.k, 12); }
      else hideHeld(s);
    }
    function handShooting(s, h, dt, t) {
      updateGuide(s.guide, _sp, _sf, 0, 0, dt, t);
      // up in front of you (not hanging by your side, not reaching for the floor)
      const raised = h.y > room.floorY + .55 && _sf.z < .4;
      // how hard the hand is pushing away from you: its speed, if it moves roughly outwards (down at the floor counts too)
      const sp = s.vel.length(), push = sp > 1e-3 && s.vel.dot(_sf) / sp > .34 ? sp : Math.max(0, s.vel.dot(_sf));
      if (!s.armed) { if (push < REARM_V) { s.quiet += dt; if (s.quiet > .1) s.armed = true; } else s.quiet = 0; }
      s.grow = raised && s.cool <= 0 ? s.grow + dt : 0;
      const k = smooth((s.grow - .5) / 1.5);
      const ready = s.grow > READY_T;
      _so.copy(_sp).addScaledVector(_sf, .05 + orbR(k) * 1.2);
      if (ready && ((s.armed && push > PUSH_V) || h.start)) {
        _sd.copy(s.vel); if (push <= PUSH_V || _sd.lengthSq() < 1e-4) _sd.copy(_sf); else _sd.normalize().multiplyScalar(.9).addScaledVector(_sf, .1);
        _sd.y += .03; _sd.normalize();
        fireOrb(_so, _sd, k, { spd: clamp(push / 1.3, .8, 1.3), assist: true, color: s.color }); release(s);
        s.armed = false; s.quiet = 0; s.grow = 0; s.cool = .25;
        return;
      }
      const showK = smooth((s.grow - READY_T) / .2);
      if (showK > 0 && s.grow - dt <= READY_T) SND.ready();
      showHeld(s, _so, k, showK, dt, t);
    }
    // ---- hands with tracked fingers (Kas's palm orbs, 2026-12-04) ----
    // Hold one hand out flat, palm up, and an energy orb forms just above it
    // and stays there, slowly changing colour; it never runs out. Close the
    // other hand round it (or pinch it) to take it, and a new one forms on the
    // palm straight away. Throw: swing and open the hand; the orb flies the way
    // the hand was moving, a harder throw goes faster. A gentle let-go just
    // fizzles (no orb is lost: the palm makes another).
    // Fist then burst: squeeze a fist and energy gathers in front of it (the
    // longer, the bigger); spring the hand open and it bursts out the way the
    // palm faces, three orbs in a fan when it was fully charged.
    // A pinch away from any palm orb still sends a quick one.
    const CUP_UP = .55, CUP_OPEN = .45, GRAB_R = .12, GRAB_CURL = .38, LET_GO = .3, THROW_V = .9;
    const FIST = .7, FIST_OPEN = .35, FIST_READY = .15;
    const _pn = V(), _pq = V(), _cc = new THREE.Color();
    function setVisColour(v, c) { v.core.material.uniforms.uC.value.copy(c); v.inner.material.color.copy(c); v.outer.material.color.copy(c); }
    // the slowly turning colour of palm orbs (one hue per hand, offset so two palms differ)
    const palmColour = (s, t) => _cc.setHSL(((t * .07 + s.hue) % 1 + 1) % 1, 1, .58);
    function dropPalm(s) {
      if (s.cup) { freeVisual(s.cup); s.cup = null; } s.cupK = 0; s.cupT = 0;
      if (s.grab) { fizzleHeld(s.grab.vis); s.grab = null; }
      s.fistT = 0;
    }
    // a let-go without a throw: a soft little pop where it was
    function fizzleHeld(v) {
      const c = v.core.material.uniforms.uC.value.getHex();
      flash(v.g.position, c, .05, .16, .3, .7); fx.burst(v.g.position, { n: 6, colors: [c, 0xffffff], tex: 'star', speed: .35, life: .45, size: .012 });
      SND.fizz(); freeVisual(v);
    }
    function palmPlay(s, h, dt, t) {
      updateGuide(s.guide, _sp, _sf, 0, 0, dt, t);
      if (s.hue === undefined) { s.hue = h.id === 'left' ? 0 : .5; s.cupK = 0; s.cupT = 0; s.fistT = 0; s.vh = []; }
      const { curl } = h.shape;
      _pq.set(h.shape.palm.x, h.shape.palm.y, h.shape.palm.z);
      _pn.set(h.shape.normal.x, h.shape.normal.y, h.shape.normal.z).normalize();
      // recent hand speeds, for the throw (the fastest of the last ~0.15 s)
      s.vh.push({ t, v: s.vel.clone() }); while (s.vh.length && t - s.vh[0].t > .15) s.vh.shift();
      // 1. holding an orb: it sits in the hand; open the hand (or let the pinch go) to throw
      if (s.grab) {
        const g = s.grab, v = g.vis;
        g.t += dt;
        v.g.position.copy(_pq).addScaledVector(_pn, .025);
        v.g.scale.setScalar(orbR(.35) * (1 + .08 * Math.sin(t * 16)));
        v.core.material.uniforms.uT.value = t; v.inner.material.rotation += dt * 6;
        setVisColour(v, palmColour(s, t));
        const letGo = g.pinch ? !h.active : curl < LET_GO;
        if (letGo && g.t > .12) {
          let best = null; for (const e of s.vh) if (!best || e.v.lengthSq() > best.lengthSq()) best = e.v;
          const sp = best ? best.length() : 0;
          if (sp > THROW_V) {
            _sd.copy(best).normalize(); _sd.y += .04; _sd.normalize();
            _so.copy(v.g.position).addScaledVector(_sd, .04);
            fireOrb(_so, _sd, .35, { spd: clamp(sp / 2.6, .75, 1.45), assist: true, color: palmColour(s, t).getHex() });
            freeVisual(v);
          } else fizzleHeld(v);
          s.grab = null; s.fistT = 0; s.cool = .2;
        }
        return;
      }
      // 2. an open hand, palm up: an orb forms above it and stays
      const up = _pn.y > CUP_UP && curl < CUP_OPEN;
      s.cupT = up ? s.cupT + dt : 0;
      const want = s.cupT > .15 ? 1 : 0;
      const was = s.cupK;
      s.cupK = want ? Math.min(1, s.cupK + dt / .35) : Math.max(0, s.cupK - dt / .2);
      if (s.cupK > 0) {
        if (!s.cup) s.cup = orbVisual(palmColour(s, t).getHex());
        const v = s.cup, k = smooth(s.cupK), r = orbR(.35) * k * (1 + .06 * Math.sin(t * 5));
        v.g.visible = true;
        v.g.position.copy(_pq).addScaledVector(_pn, .05 + r * 1.2 + .008 * Math.sin(t * 3.1));
        v.g.scale.setScalar(Math.max(.001, r));
        v.core.material.uniforms.uT.value = t; v.inner.material.rotation += dt * 3;
        v.outer.material.opacity = .25 + .2 * k;
        setVisColour(v, palmColour(s, t));
        if (was < .02 && s.cupK >= .02) SND.appear();
        s.inT -= dt;
        if (s.inT <= 0) { s.inT = .09; const from = _a.set(rand(-1, 1), rand(-.2, 1), rand(-1, 1)).normalize().multiplyScalar(.08).add(v.g.position); fx.spark({ pos: from, vel: _b.subVectors(v.g.position, from).multiplyScalar(3), tex: 'star', color: Math.random() < .6 ? palmColour(s, t).getHex() : 0xffffff, life: .26, grav: 0, drag: 0, size: .012, spin: 4 }); }
      } else if (s.cup) { freeVisual(s.cup); s.cup = null; }
      if (s.cupK > 0) { s.fistT = 0; hideHeld(s); return; }
      // 3. a pinch away from any palm orb: a quick one, as before
      if (h.start && !nearPalmOrb(s, h) && s.cool <= 0) {
        _sd.copy(_sf); _sd.y += .03; _sd.normalize(); _so.copy(_sp).addScaledVector(_sf, .06);
        fireOrb(_so, _sd, 0, { assist: true }); s.cool = .25;
      }
      // 4. fist then burst
      if (curl > FIST && !nearPalmOrb(s, h)) {
        s.fistT += dt;
        const k = smooth((s.fistT - FIST_READY) / 1.2), show = smooth((s.fistT - FIST_READY) / .15);
        _so.copy(_pq).addScaledVector(_sf, .07 + orbR(k));
        if (show > 0 && s.fistT - dt <= FIST_READY) SND.ready();
        showHeld(s, _so, k, show, dt, t);
        s.fistK = k;
      } else {
        if (s.fistT > FIST_READY && curl < FIST_OPEN && s.cool <= 0) {
          // the way the palm faces, if it faces outwards; else the way the hand moves or forwards
          if (_pn.dot(_sf) > .25) _sd.copy(_pn).multiplyScalar(.8).addScaledVector(_sf, .2);
          else if (s.vel.dot(_sf) > .6) _sd.copy(s.vel).normalize();
          else _sd.copy(_sf);
          _sd.y += .04; _sd.normalize();
          const k = s.fistK ?? 0, from = s.held?.g.position ?? _so.copy(_pq).addScaledVector(_sf, .08);
          SND.burst(k); flash(from, s.color, .05, .3 + .2 * k, .35, .9, ringTex);
          if (k > .8) {
            for (const a of [-.2, 0, .2]) fireOrb(from, _b.copy(_sd).applyAxisAngle(UPV, a), .5, { assist: a === 0, color: a === 0 ? s.color : nextOrbColour() });
          } else fireOrb(from, _sd, k, { spd: 1.1, assist: true, color: s.color });
          release(s); s.cool = .25; s.fistT = 0; s.fistK = 0;
        } else if (curl < FIST) { if (curl < FIST_OPEN || s.fistT <= FIST_READY) { s.fistT = 0; hideHeld(s); } }
      }
    }
    function nearPalmOrb(s, h) {
      for (const o of shooters.values()) if (o !== s && o.seen && o.cup && o.cupK > .5 && o.cup.g.position.distanceTo(_c.set(h.shape.palm.x, h.shape.palm.y, h.shape.palm.z)) < GRAB_R * 1.4) return true;
      return false;
    }
    // a hand closing (or pinching) round another hand's palm orb takes it
    function palmGrabs() {
      for (const s of shooters.values()) {
        if (!s.seen || s.grab || !s.shape || s.cupK > 0) continue;
        for (const o of shooters.values()) {
          if (o === s || !o.seen || !o.cup || o.cupK < .6) continue;
          const d = o.cup.g.position.distanceTo(_c.set(s.shape.palm.x, s.shape.palm.y, s.shape.palm.z));
          const tipD = s.tip ? o.cup.g.position.distanceTo(s.tip) : 9;
          const pinch = s.hstart && Math.min(d, tipD) < GRAB_R;
          if ((d < GRAB_R && s.shape.curl > GRAB_CURL) || pinch) {
            s.grab = { vis: o.cup, t: 0, pinch: pinch && s.shape.curl < GRAB_CURL };
            o.cup = null; o.cupK = 0; o.cupT = .15 - .35;   // a new one forms after a moment
            hideHeld(s); s.fistT = 0;
            SND.grab(); s.hbuzz?.(.4, 30);
            fx.burst(s.grab.vis.g.position, { n: 5, colors: [0xffffff], tex: 'star', speed: .3, life: .35, size: .011 });
            break;
          }
        }
      }
    }
    const heldAt = { on: false, p: V() };
    function updateShooting(dt, t, touches, hands) {
      for (const s of shooters.values()) s.seen = false;
      for (const h of hands) {
        const s = shooterOf(h.id); s.seen = true; s.cool -= dt;
        s.shape = h.shape ?? null; s.hstart = !!h.start; s.hbuzz = h.buzz;
        const tp = touches.find(q => q.id === h.id); s.tip = tp ? (s.tip ?? V()).set(tp.x, tp.y, tp.d) : null;
        _sp.set(h.x, h.y, h.z);
        if (s.prev) { _a.subVectors(_sp, s.prev).divideScalar(Math.max(dt, 1e-3)); s.vel.lerp(_a, Math.min(1, dt * 30)); } else { s.prev = V(); s.vel.set(0, 0, 0); }
        s.prev.copy(_sp);
        // "forward" for this hand: from about your shoulder through your hand
        _sh.copy(head).addScaledVector(UPV, -.2).addScaledVector(_c.copy(headRight).setY(0).normalize(), h.id === 'left' ? -.17 : .17);
        _sf.subVectors(_sp, _sh);
        if (_sf.lengthSq() < 1e-4) _sf.set(0, 0, -1);
        _sf.normalize();
        if (!h.shape && (s.cup || s.grab)) dropPalm(s);
        if (h.hand === false) controllerShooting(s, h, dt, t); else if (h.shape) palmPlay(s, h, dt, t); else handShooting(s, h, dt, t);
      }
      palmGrabs();
      heldAt.on = false;
      for (const s of shooters.values()) {
        if (!s.seen) continue;
        const v = s.grab?.vis ?? (s.cupK > .5 ? s.cup : null) ?? (s.held?.g.visible ? s.held : null);
        if (v) { heldAt.on = true; heldAt.p.copy(v.g.position); break; }
      }
      // a hand that went away (or reached for the pull-ring) lets its orb go out
      for (const s of shooters.values()) if (!s.seen) { dropPalm(s); s.charging = false; s.pending = false; s.k = 0; s.grow = 0; s.prev = null; hideHeld(s); updateGuide(s.guide, _so, _sd, 0, 0, dt, t); }
    }

    // a soft hum that rises while an orb charges (through the SDK's listener; silent without it)
    function humSet(s, k) {
      const L = getListener(); if (!L) return;
      if (!s.hum) {
        try {
          const c = L.context, o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain();
          o.type = 'sine'; o2.type = 'triangle'; g.gain.value = 0; o.connect(g); o2.connect(g); g.connect(L.getInput()); o.start(); o2.start();
          s.hum = { o, o2, g, c };
        } catch { return; }
      }
      const h = s.hum, t = h.c.currentTime;
      h.o.frequency.setTargetAtTime(150 + 260 * k, t, .05); h.o2.frequency.setTargetAtTime(300 + 520 * k, t, .05);
      h.g.gain.setTargetAtTime(.01 + .022 * k, t, .08);
    }
    function humStop(s) {
      if (!s.hum) return;
      const h = s.hum; s.hum = null;
      const t = h.c.currentTime;
      h.g.gain.setTargetAtTime(0, t, .03); h.o.stop(t + .25); h.o2.stop(t + .25);
      setTimeout(() => { try { h.g.disconnect(); } catch { /* gone */ } }, 500);
    }

    // ---- a touch: boop a Fluffkin with a finger or a hand and it giggles and bounces ----
    function updatePetting(dt, touches, hands) {
      for (const c of creatures) {
        c.petCool = (c.petCool ?? 0) - dt;
        if (c.petCool > 0 || !c.catchable || !['idle', 'taunt', 'cling', 'hop', 'crouch'].includes(c.state)) continue;
        const ctr = creatureCenter(c, _a), R = creatureHitR(c) + .03;
        const near = touches.some(t => Math.hypot(t.x - ctr.x, t.y - ctr.y, t.d - ctr.z) < R) || hands.some(h => Math.hypot(h.x - ctr.x, h.y - ctr.y, h.z - ctr.z) < R + .03);
        if (!near) continue;
        c.petCool = 1.4; setMood(c, 'happy', 1.2); c.f.squashV -= 4.5;
        SND.giggle(c.pitch * 1.1, c.bus);
        for (let i = 0; i < 6; i++) fx.spark({ pos: _b.copy(ctr).add(_c.set(rand(-.06, .06), rand(.02, .1), rand(-.06, .06))), vel: _d.set(rand(-.2, .2), rand(.3, .6), rand(-.2, .2)), tex: 'star', color: pick([0xff9ecb, 0xffffff, c.f.col.bulb]), life: .7, grav: -.1, drag: 1.5, size: .022, spin: 3 });
        if (c.state === 'idle') c.idleT = Math.max(c.idleT, c.t + 1.2);
      }
    }

    // ---- waves: a hole (then two) opens and pours out a stream of Fluffkins ----
    const WAVES = [[5], [6], [4, 4], [6, 5], [6, 6]];
    const twoHoles = PW > .9 && PH > .55;
    const phase = { wave: 0, waveT: 2, sinceWave: 0, pending: [], palette: shuffle([0, 1, 2, 3, 4, 5]).slice(0, 3), lastCi: -1, party: 0 };
    function pickColour() {
      if (phase.lastCi >= 0 && Math.random() < .4) return phase.lastCi;
      if (Math.random() < .08) phase.palette[Math.floor(Math.random() * 3)] = pick([0, 1, 2, 3, 4, 5].filter(i => !phase.palette.includes(i)));
      return (phase.lastCi = pick(phase.palette));
    }
    const onFloor = () => creatures.filter(c => c.state !== 'caught').length;
    function startWave() {
      let sizes = phase.wave < WAVES.length ? WAVES[phase.wave] : [6, 6].map(n => n + Math.min(2, phase.wave - WAVES.length));
      if (!twoHoles) sizes = [sizes.reduce((a, b) => a + b, 0) - (sizes.length - 1) * 2];
      sizes = sizes.map(n => Math.max(3, Math.round(n * TUNE.waveMul)));
      const gold = phase.wave === 2 || (phase.wave >= 4 && Math.random() < .5);
      sizes.forEach((n, i) => phase.pending.push({ t: i * .6, n, gold: gold && i === sizes.length - 1 }));
      phase.wave++; phase.sinceWave = 0; phase.waveT = rand(9, 12);
    }
    function updateWaves(dt) {
      if (phase.party > 0) {
        phase.party -= dt;
        if (phase.party <= 0) { for (const p of portals) if (!p.users) closePortal(p); phase.waveT = 2.5; }
        for (const p of portals) if (p.state === 'open' && !p.users && phase.party < 2) closePortal(p);
        return;
      }
      phase.sinceWave += dt; phase.waveT -= dt;
      const n = onFloor();
      if (phase.sinceWave > 5 && n <= 2 && phase.waveT > 1.5) phase.waveT = 1.5;
      if (phase.waveT <= 0 && !phase.pending.length) startWave();
      for (let i = phase.pending.length - 1; i >= 0; i--) {
        const q = phase.pending[i];
        q.t -= dt; if (q.t > 0) continue;
        if (homePortal && homePortal.family > 0) { q.t = .6; continue; }
        const spot = homePortal ? null : portalSpot();
        if (!homePortal && !spot) { q.t = 1; continue; }
        phase.pending.splice(i, 1);
        const p = homePortal ?? openPortal(spot);
        if (homePortal) { SND.rift(); sparkles(p.P, 8, [0xb38cff, 0x8ff7ff, 0xffffff], .9); }
        p.family = q.n; p.familyT = .45; p.gap = .3; p.goldAt = q.gold ? Math.floor(rand(1, q.n)) : -1;
      }
      for (const p of portals) {
        if (p.state !== 'open') continue;
        if (p.family > 0) {
          p.familyT -= dt;
          if (p.familyT <= 0 && n < TUNE.cap) {
            p.family--;
            spawnCreature(p, p.family === p.goldAt ? GOLD : pickColour());
            p.familyT = p.gap * rand(.7, 1.3); p.quietT = 0;
          }
        } else {
          p.quietT += dt;
          if (p.users === 0 && p.quietT > 1.2) closePortal(p);
        }
      }
    }

    const api = { hook, surfaces, shooters: () => shooters, creatures, portals, bubbles, orbs, minis, head, room, phase, catchCreature, fireOrb, creatureCenter, homePortal };
    if (import.meta.env?.DEV) window.__fluff = api;
    const state = { caught: 0, shots: 0, get creatures() { return creatures.length; }, get inJar() { return minis.length; }, get holes() { return portals.length; }, get bubbles() { return bubbles.length; }, get orbs() { return orbs.length; } };
    return {
      state,
      api,
      update(dt, t, touches, hands) {
        dt = Math.min(dt, .05);
        kit.time.value = t;
        updateRoom();
        updateSurfaces(dt);
        updateWaves(dt);
        for (const p of [...portals]) updatePortal(p, dt, t);
        updateShooting(dt, t, touches, hands);
        updateOrbs(dt, t);
        updateBubbles(dt, t);
        updatePetting(dt, touches, hands);
        for (const c of [...creatures]) updateCreature(c, dt);
        updateJar(dt, t);
      },
      dispose() { env.dispose(); for (const s of shooters.values()) humStop(s); for (const c of [...creatures]) removeCreature(c); },
    };
  },
};

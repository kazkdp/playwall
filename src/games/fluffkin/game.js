// Flumpkin Catch (ported from vrtest fluff-catch.html, then rebuilt with Kas).
// A room game: Flumpkins pour out of the game's portal and play all round
// you. Wiggle your fingers (or pull a controller's trigger: the controller
// becomes a bubble gun) to shoot little energy orbs; a hit bursts a Flumpkin
// into motes of light that stream into the jar, where it lands as a tiny one.
// A round lasts two minutes, with a count and a timer ring on a board over
// the jar; touch the jar (or hit it) to play again.
//
// Coordinates are wall-local metres (x across, y up, z out of the wall into
// the room). The wall is always upright, so -y is straight down and the real
// floor is at y = -(height of the wall centre). Flumpkins roam a circle round
// the player (behind the floating wall too), climb on the wall pane, and hop
// onto real furniture when Quest's room setup provides it.
import * as THREE from '@iwsdk/core';
import { rand, pick, canvasTex, backdrop, sfx, textures } from '../kit.js';
import { fluffkinKit, GOLD, FLUFF_COLOURS } from './fluffkin-model.js';
import { VOID_GEO, voidMaterial } from './space-hole.js';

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
const TUNE = { catchScale: 1.25, cap: 24, waveMul: 1, hop: 1.2, dodge: .35, wall: .14 };
// Small Flumpkins (Kas, 2026-12-04: smaller, so there can be lots), with big
// hands and long arms for their size (LIMB), so they still read and gesture.
const C_R = .062;            // Flumpkin body radius
const LIMB = 1.55;
const SEP = .2;              // how close two Flumpkins on the ground may stand (centre to centre)
const JAR_SCALE = 1.35;      // the jar is bigger than the vrtest table jar: it sits on the wall

// ---- sounds (the vrtest sounds, played through the shared synth) ----
// Creature voices come from where each Flumpkin is: a PositionalAudio on the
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
const PIP_NOTES = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.7, 1318.5, 1568];
let pipI = 4;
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
  clap(bus) { noise({ bus, type: 'bandpass', f: 2600, q: 1.3, a: .001, d: .035, peak: .06 }); },
  pop(freq = 1000, vol = .6, bus) { noise({ bus, type: 'bandpass', f: freq * 2, q: 2.5, a: .002, d: .05, peak: .12 * vol }); tone({ bus, f: freq, f2: freq * .5, a: .002, d: .06, peak: .1 * vol }); },
  plop() { tone({ type: 'sine', f: 600, f2: 220, a: .004, d: .12, peak: .14 }); },
  close() { noise({ type: 'bandpass', f: 2400, f2: 500, a: .1, d: .5, peak: .06 }); [1568, 1318.5, 1046.5].forEach((f, i) => tone({ f, at: i * .09, d: .35, peak: .05 })); },
  // the orb: a bright whoosh away from the hand; a sparkling zap when it catches; a soft fizzle when it misses
  launch(k = 0) { noise({ type: 'bandpass', f: 700, f2: 3400, q: 1.6, a: .01, d: .22 + k * .1, peak: .07 + k * .03 }); tone({ type: 'sine', f: 260 - k * 60, f2: 980 - k * 200, a: .004, d: .14, peak: .12 }); tone({ type: 'triangle', f: 1320, f2: 1760, at: .03, a: .004, d: .08, peak: .03 }); },
  zap() { noise({ type: 'highpass', f: 3500, a: .002, d: .12, peak: .07 }); [1568, 2093, 2637].forEach((f, i) => tone({ type: 'triangle', f, at: i * .035, a: .003, d: .14, peak: .06 })); tone({ f: 320, f2: 640, at: .05, a: .01, d: .18, peak: .08 }); },
  fizz() { noise({ type: 'bandpass', f: 2200, f2: 700, q: 1.2, a: .005, d: .28, peak: .045 }); tone({ type: 'sine', f: 520, f2: 260, a: .005, d: .16, peak: .03 }); },
  tick(last) { tone({ type: 'triangle', f: last ? 1046.5 : 784, a: .002, d: .06, peak: .07 }); noise({ type: 'bandpass', f: 2400, q: 3, a: .001, d: .03, peak: .03 }); },
  boink(p = 900) { tone({ type: 'sine', f: p * .55, f2: p * 1.3, a: .003, d: .12, peak: .12 }); tone({ type: 'triangle', f: p * 1.3, f2: p * .8, at: .08, a: .003, d: .1, peak: .06 }); },
  aww() { [659.25, 587.33, 523.25].forEach((f, i) => tone({ type: 'sine', f, at: i * .08, a: .01, d: .18, peak: .04 })); },
  ready() { tone({ type: 'sine', f: 520, f2: 780, a: .01, d: .1, peak: .035 }); },
  // wiggle spray: one bright plucked note per little orb, wandering up and down a happy scale
  pip() { pipI = clamp(pipI + pick([-2, -1, 1, 1, 2]), 0, PIP_NOTES.length - 1); const f = PIP_NOTES[pipI]; tone({ type: 'triangle', f, f2: f * 1.02, a: .003, d: .09, peak: .05 }); tone({ type: 'sine', f: f * 2, a: .003, d: .05, peak: .015 }); },
  // charging: soft rising twinkles, then a ding when full
  twinkle(k) { const f = PIP_NOTES[Math.min(PIP_NOTES.length - 1, Math.floor(k * (PIP_NOTES.length - 1)))] * (Math.random() < .5 ? 1 : 2); tone({ type: 'sine', f, a: .003, d: .12, peak: .02 + .02 * k }); },
  full() { [1568, 2093].forEach((f, i) => tone({ type: 'sine', f, at: i * .06, a: .003, d: .35, peak: .05 })); },
  // a fist opening: a bright rush of energy
  burst(k = 0) { noise({ type: 'bandpass', f: 500, f2: 4000, q: 1.1, a: .005, d: .3 + k * .15, peak: .09 + k * .04 }); tone({ type: 'sawtooth', f: 180, f2: 720, a: .004, d: .16, peak: .05 }); },
  party() { [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => { tone({ type: 'square', f, at: i * .08, d: .16, peak: .035 }); tone({ f, at: i * .08, d: .5, peak: .09 }); }); },
};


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
// A soft round shadow under each Flumpkin, so they sit on the real floor.
let shadowTex = null;
const blobShadowTex = () => shadowTex ?? (shadowTex = (() => {
  const t = canvasTex(64, 64, g => { const gr = g.createRadialGradient(32, 32, 2, 32, 32, 31); gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
  t.userData.shared = true; return t;
})());

// Holding a trigger charges an orb: 0 = a quick tap, 1 = held about a second.
const holdK = t => smooth((t - .28) / .8);


export default {
  create({ PW, PH, group, fx, room: hook, head: headObj, listener: getListener = () => null, tool = null }) {
    const kit = fluffkinKit();
    const env = skyTexture();
    const _a = V(), _b = V(), _c = V(), _d = V();

    // ---- where things are: the player's head and the floor, in wall coordinates ----
    const headW = V(0, 1.4, 2), head = V(0, 0, 1.5), headRight = V(1, 0, 0), headFwd = V(0, 0, -1), lookW = V(), _g = V();
    const inv = new THREE.Matrix4(), _q = new THREE.Quaternion();
    const room = { floorY: -1.3, XR: 1.4, ZMIN: .2, ZMAX: 2 };
    const ROAM_R = 1.9, roamC = V(0, 0, 1.5), headFwdL = V(0, 0, 1), _ft = V();
    function updateRoom() {
      group.updateWorldMatrix(true, false);
      inv.copy(group.matrixWorld).invert();
      // the SDK's head (falls back to the camera the renderer used, see the backdrop)
      if (headObj) { headObj.getWorldPosition(headW); headObj.getWorldQuaternion(_q); headRight.set(1, 0, 0).applyQuaternion(_q); headFwd.set(0, 0, -1).applyQuaternion(_q); }
      head.copy(headW).applyMatrix4(inv);
      headFwdL.copy(headFwd).transformDirection(inv).setY(0).normalize();
      // the wall is upright: local y is world y, so the floor (world y = 0) is here
      room.floorY = -group.matrixWorld.elements[13];
      room.XR = Math.max(PW / 2 + .6, 1.2);
      room.ZMAX = clamp(head.z - .3, .6, 3);
      // the space they roam: a circle round where you stand (follows you slowly),
      // all the way round you and behind the floating wall too
      if (!roamC.set) { roamC.copy(head); roamC.set = true; } else { roamC.x += (head.x - roamC.x) * .01; roamC.z += (head.z - roamC.z) * .01; }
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
    const JAR = { r: .072, h: .166, miniR: .0115 };
    const jarRoot = new THREE.Group();
    const shelfY = -PH / 2 + .03;
    // bottom middle, or, when the Flumpkins come out of a portal near there, the bottom corner furthest from it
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
    // ---- the lantern (Kas, 2026-12-05): each catch is the energy that was
    // inside the Flumpkin, a glowing ball in its colour that swirls in the jar.
    // The jar glows brighter with every catch; at the end of a round the balls
    // shoot out as fireworks. All balls are one instanced mesh (one draw call). ----
    const jarState = { lidOpen: 0, lidT: 0, wobble: 0, party: 0 };
    const BALL_MAX = 40, BALL_WHITE = new THREE.Color(0xffffff);
    const ballMat = new THREE.MeshBasicMaterial({ toneMapped: false });
    const ballMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), ballMat, BALL_MAX);
    ballMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); ballMesh.setColorAt(0, new THREE.Color()); ballMesh.count = 0; ballMesh.frustumCulled = false; ballMesh.renderOrder = 4;
    // a soft halo round each ball (bigger see-through spheres, added light), so they read as glowing energy
    const haloMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 6), new THREE.MeshBasicMaterial({ transparent: true, opacity: .32, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), BALL_MAX);
    haloMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); haloMesh.setColorAt(0, new THREE.Color()); haloMesh.count = 0; haloMesh.frustumCulled = false; haloMesh.renderOrder = 5;
    jar.add(ballMesh, haloMesh);
    // the glow inside the jar, brighter and bigger with each catch
    let jarLight = null; // made on the first frame (addSprite is set up further down)
    const balls = [];   // {col (Color), a, r, y, sp, size, t, vy, landed}
    const lantern = { col: new THREE.Color(0x9466ff), glow: 0, fireworks: [] };
    function addBall(ci) {
      const col = new THREE.Color(FLUFF_COLOURS[ci % FLUFF_COLOURS.length].base);
      if (balls.length >= BALL_MAX) { jarState.wobble = 1; lantern.glow = 1; return; }
      balls.push({ col, a: rand(0, Math.PI * 2), r: rand(.012, .045), y: JAR.h + .01, home: rand(.02, .13), sp: rand(1.2, 2.6) * (Math.random() < .5 ? -1 : 1), size: rand(.009, .013), t: 0, gold: ci === GOLD });
      lantern.col.lerp(col, .35);
      jarState.wobble = 1; lantern.glow = 1;
    }
    // a hit: the energy bursts out of its stone shell as one bright ball, which flies into the jar
    const jarMouth = (out = V()) => out.copy(jarRoot.position).addScaledVector(UPV, (JAR.h + .03) * JAR_SCALE);
    const zeroV = V();
    function updateJar(dt, t) {
      jarState.lidT = Math.max(0, jarState.lidT - dt);
      const want = jarState.lidT > 0 ? 1 : 0;
      jarState.lidOpen += (want - jarState.lidOpen) * Math.min(1, dt * (want ? 14 : 7));
      lid.rotation.x = -jarState.lidOpen * 1.5;
      jarState.wobble = Math.max(0, jarState.wobble - dt * 2.5);
      jar.rotation.z = Math.sin(t * 26) * .05 * jarState.wobble;
      const _bm = new THREE.Matrix4(), n = balls.length;
      for (let i = 0; i < n; i++) {
        const B = balls[i]; B.t += dt;
        B.a += B.sp * dt * (jarState.party > 0 ? 3 : 1);
        B.y += (B.home + .008 * Math.sin(t * 3 + i) - B.y) * Math.min(1, dt * 3);
        const pulse = 1 + .15 * Math.sin(t * 6 + i * 1.7);
        _bm.makeScale(B.size * pulse, B.size * pulse, B.size * pulse).setPosition(Math.cos(B.a) * B.r, B.y, Math.sin(B.a) * B.r);
        ballMesh.setMatrixAt(i, _bm); ballMesh.setColorAt(i, _tc.copy(B.col).lerp(BALL_WHITE, .25));   // white-hot core
        _bm.makeScale(B.size * 2.3 * pulse, B.size * 2.3 * pulse, B.size * 2.3 * pulse).setPosition(Math.cos(B.a) * B.r, B.y, Math.sin(B.a) * B.r);
        haloMesh.setMatrixAt(i, _bm); haloMesh.setColorAt(i, B.col);
      }
      ballMesh.count = haloMesh.count = n;
      for (const m of [ballMesh, haloMesh]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
      lantern.glow = Math.max(0, lantern.glow - dt * 2);
      const fill = Math.min(1, n / 24);
      if (!jarLight) { jarLight = addSprite(0xffffff, 0); jarLight.position.set(0, JAR.h * .45, 0); jarLight.renderOrder = 7; jar.add(jarLight); }
      jarLight.material.color.copy(lantern.col); jarLight.material.opacity = n ? Math.min(1, .25 + .55 * fill + .4 * lantern.glow) : 0;
      jarLight.scale.setScalar(.1 + .22 * fill + .06 * lantern.glow + .01 * Math.sin(t * 4));
      updateFireworks(dt);
      // a full jar: everyone cheers, then they hop home through a burst of sparkles
      if (jarState.party > 0) {
        jarState.party -= dt;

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
    // Launched from the glass wall, the Flumpkins pour out of the game's own portal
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
    // (not inside the glass wall itself)
    const insideRoom = (p, margin = .2) => Math.hypot(p.x - roamC.x, p.z - roamC.z) < ROAM_R - margin && !(Math.abs(p.z) < .12 && Math.abs(p.x) < PW / 2 + .08);
    const creatures = [];
    // a hop from in front of the glass to behind it (or back) has to go round its ends
    function throughGlass(a, b) {
      if ((a.z > 0) === (b.z > 0)) return false;
      const u = a.z / (a.z - b.z), x = a.x + (b.x - a.x) * u;
      return Math.abs(x) < PW / 2 + .1;
    }
    function floorTarget(from, dmin, dmax, awayFrom = null) {
      let best = null, bestS = Infinity;
      for (let k = 0; k < 18; k++) {
        let a = Math.random() * Math.PI * 2;
        if (awayFrom) a = Math.atan2(from.z - awayFrom.z, from.x - awayFrom.x) + rand(-.9, .9);
        const d = rand(dmin, dmax);
        const p = V(from.x + Math.cos(a) * d, room.floorY, from.z + Math.sin(a) * d);
        if (!insideRoom(p, .2) || throughGlass(from, p)) continue;
        const hd = Math.hypot(p.x - head.x, p.z - head.z);
        if (hd < .6) continue;
        let s = Math.abs(hd - 1.4) * .6 + Math.random() * .8;
        if (_ft.set(p.x - head.x, 0, p.z - head.z).normalize().dot(headFwdL) < -.3) s += .35; // behind you now and then, mostly where you can see
        for (const o of creatures) { if (o.pos.distanceTo(p) < SEP * 1.4) s += 3; if (o.hop && o.hop.to.distanceTo(p) < SEP * 1.4) s += 3; }
        if (s < bestS) { bestS = s; best = p; }
      }
      return best;
    }
    function flingTarget(p) {
      for (let k = 0; k < 24; k++) {
        const a = rand(-1.1, 1.1), d = rand(.5, k < 16 ? 1.8 : 1.1);
        const q = V(p.P.x + Math.sin(a) * d, room.floorY, Math.cos(a) * d + .1);
        if (!insideRoom(q, .2) || Math.hypot(q.x - head.x, q.z - head.z) < (k < 16 ? .8 : .5)) continue;
        if (k < 16 && creatures.some(o => (o.hop && o.hop.to.distanceTo(q) < SEP * 1.3) || (o.state !== 'peek' && Math.hypot(o.pos.x - q.x, o.pos.z - q.z) < SEP * 1.3))) continue;
        return q;
      }
      return V(p.P.x * .7, room.floorY, Math.min(.6, room.ZMAX * .5));
    }
    const creatureCenter = (c, out = V()) => out.copy(c.f.root.position).addScaledVector(UPV, c.f.cy * c.f.root.scale.y);
    const creatureHitR = c => Math.max(c.f.r * 1.25, .07) * Math.max(.3, c.f.root.scale.y);
    const shadowMat = new THREE.MeshBasicMaterial({ map: blobShadowTex(), transparent: true, depthWrite: false, toneMapped: false });
    const shadowGeo = new THREE.PlaneGeometry(C_R * 2.6, C_R * 2.6).rotateX(-Math.PI / 2);
    function newCreature(ci, pos, extra) {
      const big = !!extra?.big, f = kit.makeFluffkin(ci, big ? C_R * 2.3 : C_R, false, big ? 1.1 : LIMB);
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
          // HRTF for the first dozen voices; the cheaper pan for the rest (lots of Flumpkins on Quest)
          if (creatures.filter(o => o.audio).length > 12) c.audio.panner.panningModel = 'equalpower';
          c.audio.setNodeSource(c.bus); f.root.add(c.audio);
        } catch { c.bus = null; c.audio = null; }
      }
      return c;
    }
    function spawnCreature(p, ci, big = false) { p.users++; return newCreature(ci, portalInside(p), { portal: p, big }); }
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
        if (portals.some(p => Math.hypot(p.P.x - F.x, p.P.y - F.y) < p.Rmax + .15) || creatures.some(o => o !== c && o.pos.distanceTo(F) < SEP * 1.2)) continue;
        if (Math.abs(F.x - jarX) < .25 && F.y < shelfY + .35) continue;
        const dist = Math.hypot(F.x - c.pos.x, F.z - c.pos.z);
        startHop(c, F, .2, (.5 + dist * .15 + Math.max(0, F.y - c.pos.y) * .25) * TUNE.hop, 'cling');
        c.cling = { slide: rand(.025, .06), T: rand(2.5, 4.5), climb: Math.random() < .55 ? rand(.06, .1) : 0, dx: rand(-.04, .04) };
        return true;
      }
      return false;
    }
    // ---- real furniture (the SDK's scene understanding of Quest's room setup) ----
    // Tables, sofas, beds and the like become tops the Flumpkins hop up onto and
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
      let to = null;
      for (let k = 0; k < 8 && !to; k++) {
        const q = V(rand(sf.x0 + m, sf.x1 - m), sf.y, rand(sf.z0 + m, sf.z1 - m));
        if (!creatures.some(o => o !== c && ((o.hop && o.hop.to.distanceTo(q) < SEP) || o.pos.distanceTo(q) < SEP))) to = q;
      }
      if (!to || throughGlass(c.pos, to) || Math.hypot(to.x - head.x, to.z - head.z) < .45) return false;
      const dist = Math.hypot(to.x - c.pos.x, to.z - c.pos.z), rise = Math.max(0, to.y - c.pos.y);
      c.nextSurf = sf;
      startHop(c, to, .18 + rise * .6, (.4 + dist * .2 + Math.sqrt(rise) * .35) * TUNE.hop, 'idle');
      if (rise > .2) { SND.wee(c.pitch * 1.1, c.bus); setMood(c, 'happy', .8); }
      return true;
    }
    // ---- buddies: now and then two hold hands and hop about together ----
    const BUDDY_GAP = .15;
    const free = o => o.state === 'idle' && !o.buddy && !o.surf && !o.gold && o.catchable;
    function tryBuddy(c) {
      if (!free(c) || Math.random() > .1 || creatures.filter(o => o.buddy).length >= 6) return false;
      let best = null, bd = .5;
      for (const o of creatures) { if (o === c || !free(o)) continue; const d = Math.hypot(o.pos.x - c.pos.x, o.pos.z - c.pos.z); if (d < bd) { bd = d; best = o; } }
      if (!best) return false;
      c.buddy = best; best.buddy = c; c.lead = true; best.lead = false; c.buddyHops = Math.floor(rand(3, 6));
      setMood(c, 'happy', .8); setMood(best, 'happy', .8); SND.giggle(c.pitch, c.bus);
      return true;
    }
    function buddyHop(c) {
      const o = c.buddy;
      if (o.state !== 'idle') { c.idleT = c.t + .1; return; }   // wait for my friend
      if (c.buddyHops-- <= 0) { endBuddy(c); chooseNext(c); return; }
      // the friend stays on the side it is on, BUDDY_GAP away
      const to = floorTarget(c.pos, .35, .85);
      if (!to) { endBuddy(c); return; }
      _a.set(to.x - c.pos.x, 0, to.z - c.pos.z).normalize();
      const side = Math.sign((o.pos.x - c.pos.x) * -_a.z + (o.pos.z - c.pos.z) * _a.x) || 1;
      const to2 = V(to.x - _a.z * side * BUDDY_GAP, to.y, to.z + _a.x * side * BUDDY_GAP);
      if (!insideRoom(to2, .15) || throughGlass(o.pos, to2)) { endBuddy(c); chooseNext(c); return; }
      const h = rand(.1, .2), dist = Math.hypot(to.x - c.pos.x, to.z - c.pos.z), T = (.36 + dist * .2) * TUNE.hop;
      startHop(c, to, h, T, 'idle'); startHop(o, to2, h, T, 'idle');
      if (Math.random() < .3) SND.wee(c.pitch, c.bus);
    }
    function endBuddy(c) { const o = c.buddy; c.buddy = null; c.lead = false; if (o && o.buddy === c) { o.buddy = null; o.lead = false; o.idleT = o.t + rand(.2, .6); } }
    function chooseNext(c) {
      if (c.buddy) { if (c.lead) buddyHop(c); else c.idleT = c.t + .2; return; }
      if (tryBuddy(c)) { c.idleT = c.t + .35; c.buddy.idleT = c.buddy.t + 5; return; }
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
      if ((c.state === 'idle' || c.state === 'taunt') && !c.dazeT && Math.random() < .6) c.peekT = rand(1.3, 2.1);
      if (c.state !== 'idle' || c.surf || c.pos.y > room.floorY + .1) return;
      creatureCenter(c, _a).sub(b.pos);
      const ahead = _a.dot(_b.copy(b.vel).normalize());
      const miss = Math.sqrt(Math.max(0, _a.lengthSq() - ahead * ahead));
      if (miss > b.r * TUNE.catchScale + creatureHitR(c) + .05 || Math.random() > .12 * TUNE.dodge) return;
      _a.copy(b.vel).setY(0).normalize();
      const side = Math.random() < .5 ? 1 : -1;
      const to = V(c.pos.x - _a.z * side * .45, c.pos.y, c.pos.z + _a.x * side * .45);
      if (insideRoom(to, .2) && !throughGlass(c.pos, to)) { startHop(c, to, .14, .28, 'idle'); c.state = 'hop'; c.peekT = 0; SND.chirp(c.pitch * 1.3, c.bus); chipBurst(creatureCenter(c, _a), 4, c.f.col.bulb, { speed: .45, up: .9, size: .004, stone: .1 }); }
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
    let handsNow = [];   // this frame's hands and controllers (wall coordinates)
    const holdW = V();
    // ---- keep them apart on the ground: no piles of Flumpkins on top of each other ----
    const grounded = c => (c.state === 'idle' || c.state === 'taunt') && c.f.root.scale.y > .5;
    function separate(dt) {
      const k = Math.min(1, dt * 8);
      for (let i = 0; i < creatures.length; i++) {
        const a = creatures[i]; if (!grounded(a)) continue;
        for (let j = i + 1; j < creatures.length; j++) {
          const b = creatures[j]; if (!grounded(b) || Math.abs(a.pos.y - b.pos.y) > .06) continue;
          const want = a.buddy === b ? BUDDY_GAP * .9 : SEP * .85;
          let dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d = Math.hypot(dx, dz);
          if (d >= want) continue;
          if (d < 1e-4) { dx = Math.random() - .5; dz = Math.random() - .5; d = Math.hypot(dx, dz); }
          const push = (want - d) * .5 * k;
          a.pos.x -= dx / d * push; a.pos.z -= dz / d * push; b.pos.x += dx / d * push; b.pos.z += dz / d * push;
        }
      }
      for (const c of creatures) if (grounded(c) && c.surf) { c.pos.x = clamp(c.pos.x, c.surf.x0 + .03, c.surf.x1 - .03); c.pos.z = clamp(c.pos.z, c.surf.z0 + .03, c.surf.z1 - .03); }
    }
    function updateCreature(c, dt) {
      const f = c.f;
      c.t += dt;
      if (c.moodT > 0) { c.moodT -= dt; if (c.moodT <= 0 && f.mood !== 'happy') f.mood = 'smile'; }
      const opts = { still: false, air: false, wiggle: false, lookAt: headW };
      if (c.buddy && (c.buddy.buddy !== c || !creatures.includes(c.buddy) || !['idle', 'hop', 'crouch', 'taunt'].includes(c.buddy.state) || !['idle', 'hop', 'crouch', 'taunt'].includes(c.state))) endBuddy(c);
      // holding hands: the inner mitten goes to a point between the two, at hand height
      if (c.buddy && c.buddy.pos.distanceTo(c.pos) < BUDDY_GAP * 2.2) opts.hold = { at: holdW.addVectors(c.pos, c.buddy.pos).multiplyScalar(.5).addScaledVector(UPV, f.cy * .55).applyMatrix4(group.matrixWorld).clone() };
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
          // some climb up the glass hand over hand (and slide back down when they reach the top)
          if (c.cling.climb && c.pos.y < PH / 2 - .14 && c.t > .3) { c.pos.y += c.cling.climb * (.6 + .4 * Math.sin(c.t * 14)) * dt; c.pos.x = clamp(c.pos.x + c.cling.dx * dt, -PW / 2 + .1, PW / 2 - .1); opts.climb = true; c.cling.T = Math.max(c.cling.T, c.t + .5); }
          else { if (c.cling.climb) { c.cling.climb = 0; c.cling.T = c.t + rand(1, 2); } c.pos.y -= c.cling.slide * dt; }
          opts.cling = true; opts.wiggle = !opts.climb && Math.sin(c.t * 3 + c.pitch) > .7;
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
            // a hard landing knocks a few tiny chips off (some glowing)
            if (h.from.y + h.h - h.to.y > .3 || c.flung) chipBurst(c.pos, c.flung ? 7 : 4, f.col.bulb, { speed: .4, up: .5, size: .0045, stone: .5, spread: .02 });
            c.surf = h.next === 'cling' ? null : h.surf;
            c.state = h.next; c.t = 0;
            if (c.state === 'idle') {
              c.idleT = c.zoom > 0 ? .06 : c.gold ? rand(.15, .5) : c.flung ? rand(.2, .6) : rand(.35, 1.1);
              if (c.zoom > 0) c.zoom--;
              c.flung = false;
              if (Math.random() < .3) setMood(c, 'happy', .7);
              // now and then it stays a while and fidgets: claps, scratches its head, or (far from you) dozes off
              c.fidget = null;
              if (!c.gold && !c.buddy && !c.surf && Math.random() < .22) {
                c.fidget = hd0(c) > 1.5 && Math.random() < .45 ? 'doze' : pick(['clap', 'scratch', 'clap']);
                c.fidgetSide = Math.random() < .5 ? -1 : 1; c.idleT = rand(2.5, 4.2);
              }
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
          if (c.fidget && (nb || c.waveT > 0)) { if (c.fidget === 'doze') { setMood(c, 'oh', .5); SND.chirp(c.pitch * 1.3, c.bus); } c.fidget = null; c.idleT = Math.min(c.idleT, c.t + .4); }
          if (c.fidget === 'clap') { opts.clap = (c.t % 1.6) < 1.05; const ph = Math.floor(f.t * 13 / (Math.PI * 2)); if (opts.clap && ph !== c.clapPh) { if (c.clapPh != null) SND.clap(c.bus); if (Math.random() < .3) setMood(c, 'happy', .4); } c.clapPh = ph; }
          else if (c.fidget === 'scratch') opts.scratch = c.fidgetSide;
          else if (c.fidget === 'doze') { opts.doze = true; opts.lookAt = null; }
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
      // peekaboo: an orb flew close, so it covers its eyes (and peeks through its fingers)
      if (c.peekT > 0) { c.peekT -= dt; if (c.state === 'idle' || c.state === 'taunt') { opts.peek = true; if (c.state === 'idle') c.idleT = Math.max(c.idleT, c.t + .1); } }
      // dazed by a pulser's shockwave: it sways on the spot with stars round its head
      if (c.dazeT > 0) {
        c.dazeT -= dt;
        if (c.state === 'taunt') { c.state = 'idle'; c.t = 0; c.pos.y = groundY(c); }
        if (c.state === 'idle') {
          opts.dazed = true; opts.peek = false; c.idleT = Math.max(c.idleT, c.t + .1); c.fidget = null;
          if (Math.random() < dt * 9) { const a = f.t * 6 + Math.random(); fx.spark({ pos: creatureCenter(c, _a).add(_b.set(Math.cos(a) * .06, f.cy * 1.15, Math.sin(a) * .06)), vel: _d.set(-Math.sin(a) * .25, .02, Math.cos(a) * .25), tex: 'star', color: pick([0xffe066, 0xffffff]), life: .45, grav: 0, size: .016, spin: 5 }); }
        }
      }
      // it notices your hand: the cracks light up, it turns to it and tilts its head
      if ((c.state === 'idle' || c.state === 'taunt' || c.state === 'cling') && handsNow.length) {
        const ctr = creatureCenter(c, _a);
        let best = null, bd = 9;
        for (const h of handsNow) { const d = Math.hypot(h.x - ctr.x, h.y - ctr.y, h.z - ctr.z); if (d < bd) { bd = d; best = h; } }
        const near = clamp(1 - (bd - .12) / .45, 0, 1);
        if (near > 0) {
          opts.near = near;
          const lx = (best.x - c.pos.x) * Math.cos(c.yaw) - (best.z - c.pos.z) * Math.sin(c.yaw);
          if (near > .15 && !opts.peek && !opts.dazed) opts.tilt = -Math.sign(lx) * Math.min(1, near * 1.6);
          if (c.state === 'idle' && near > .3 && !opts.dazed) c.targetYaw = yawTo(best.x - c.pos.x, best.z - c.pos.z);
          if (c.fidget === 'doze' && near > .35) { c.fidget = null; setMood(c, 'oh', .6); SND.chirp(c.pitch * 1.3, c.bus); c.idleT = c.t + .5; }
        }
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
      c.shadow.scale.setScalar(Math.max(.01, (.55 + .45 * k) * c.f.root.scale.x * c.f.r / C_R));
    }

    // ---- catching ----
    // ---- a catch (Kas, 19:03): the Flumpkin flails, flashes and bursts into
    // floating motes of energy in its colours, which drift for a moment and
    // then stream into the jar, where it lands as a tiny one ----
    // ---- streaks (Kas liked the idea, 19:36): catches less than STREAK_T
    // apart build a streak; the notes climb, your orbs grow and glow (rainbow
    // from x5), and from x5 each catch counts 2. Miss the window and it ends
    // with a little falling note. ----
    const STREAK_T = 2.6;
    const streak = { n: 0, t: 0 };
    function updateStreak(dt) {
      if (streak.n <= 0) return;
      streak.t -= dt;
      if (streak.t <= 0) { if (streak.n >= 3) SND.aww(); streak.n = 0; }
    }
    // floating "+1" / "x4!" over a catch
    const popTex = new Map(), pops = [];
    function popText(text, at, color = '#ffffff', size = .07) {
      if (!popTex.has(text + color)) popTex.set(text + color, canvasTex(192, 96, (g, w, h) => { g.font = 'bold 68px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 10; g.strokeStyle = 'rgba(30,10,60,0.85)'; g.strokeText(text, w / 2, h / 2); g.fillStyle = color; g.fillText(text, w / 2, h / 2); }));
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: popTex.get(text + color), transparent: true, depthWrite: false, depthTest: false, toneMapped: false }));
      sp.position.copy(at); sp.scale.set(size * 2, size, 1); sp.renderOrder = 10; group.add(sp);
      pops.push({ sp, t: 0, size });
    }
    function updatePops(dt) {
      for (let i = pops.length - 1; i >= 0; i--) {
        const P = pops[i]; P.t += dt;
        const k = P.t / .9;
        if (k >= 1) { group.remove(P.sp); P.sp.material.dispose(); pops.splice(i, 1); continue; }
        P.sp.position.y += dt * .18;
        const sc = P.size * (k < .15 ? easeOut(k / .15) * 1.3 : 1.3 - .3 * Math.min(1, (k - .15) * 4));
        P.sp.scale.set(sc * 2, sc, 1); P.sp.material.opacity = 1 - smooth((k - .6) / .4);
      }
    }
    function catchCreature(c, o) {
      c.catchable = false; c.state = 'caught'; endBuddy(c);
      const at = creatureCenter(c, V());
      // knocked back the way the orb was going, tumbling
      const knock = o.vel ? V(o.vel.x, 0, o.vel.z) : V(at.x - head.x, 0, at.z - head.z);
      if (knock.lengthSq() < 1e-4) knock.set(0, 0, -1);
      knock.normalize();
      c.cap = { t: 0, color: o.color, from: c.pos.clone(), knock, spin: Math.random() < .5 ? -1 : 1 };
      c.f.squash = -.35; c.f.squashV = 0;
      streak.n = streak.t > 0 ? streak.n + 1 : 1; streak.t = STREAK_T;
      SND.catch(c.gold ? 6 : Math.min(streak.n, 6)); SND.boink(c.pitch);
      if (c.gold) { sfx.success(); fx.confetti(at, 30); }
      setMood(c, 'oh', 10);
      const pts = (c.gold ? 3 : 1) + (c.big ? 1 : 0) + (streak.n >= 5 ? 1 : 0);
      state.caught++; roundScore(pts);
      popText(`+${pts}`, at.clone().addScaledVector(UPV, .1), c.gold ? '#ffe066' : '#ffffff', .06);
      if (streak.n >= 2) popText(`x${streak.n}!`, at.clone().addScaledVector(UPV, .2), streak.n >= 5 ? '#ff7ad9' : '#7ff3ff', .05 + Math.min(streak.n, 8) * .004);
      if (c.big) splitBig(c);
      // the hit cracks its stone shell: a puff of chips, glowing in its colour
      chipBurst(at, 8, c.f.col.bulb, { speed: .5, up: .4, size: .005, stone: .5 });
      // a pulser's energy goes off like a shockwave and dazes the Flumpkins round it
      if (c.f.pulser && !c.big) shockwave(c, at);
    }
    function shockwave(c, at) {
      flash(at, c.f.col.bulb, .05, 1.1, .55, .9, ringTex); flash(at, 0xffffff, .05, .7, .35, .7, ringTex);
      SND.burst(.3);
      for (const o of creatures) {
        if (o === c || !o.catchable || !['idle', 'taunt', 'hop', 'crouch'].includes(o.state)) continue;
        if (creatureCenter(o, _a).distanceTo(at) > .55) continue;
        o.dazeT = rand(2.2, 3); o.peekT = 0; setMood(o, 'oh', .3);
        chipBurst(_a, 3, o.f.col.bulb, { speed: .3, up: .6, size: .004, stone: .2 });
      }
    }
    // the big one: a hit splits it into three little ones that bounce away
    function splitBig(c) {
      const at = c.pos.clone();
      SND.wee(c.pitch * .7, c.bus); flash(creatureCenter(c, V()), c.f.col.bulb, .1, .6, .4, .9, ringTex);
      for (let i = 0; i < 3; i++) {
        const k = newCreature(c.ci === GOLD ? pickColour() : c.ci, at, { portal: null });
        k.catchable = true; k.grow = .4;
        const to = floorTarget(at, .4, .9) ?? at.clone();
        startHop(k, to, rand(.25, .4), rand(.5, .7), 'idle');
        setMood(k, i === 1 ? 'cheeky' : 'happy', 1);
      }
    }
    const HIT_HOLD = .07, HIT_FLY = .36;
    function updateCapture(c, dt) {
      const cap = c.cap, f = c.f;
      cap.t += dt;
      const opts = { flail: true, lookAt: headW };
      if (cap.t < HIT_HOLD) {
        // a frozen moment, squashed flat by the hit, flashing
        f.root.position.copy(c.pos); f.root.rotation.set(0, c.yaw, 0); f.root.scale.setScalar(1.08);
        kit.animateFluffkin(f, 0, zeroV, opts);
      } else {
        // knocked up and back, tumbling over and swelling, then it pops
        const u = Math.min(1, (cap.t - HIT_HOLD) / HIT_FLY), e = easeOut(u);
        c.pos.copy(cap.from).addScaledVector(cap.knock, .2 * e).addScaledVector(UPV, .3 * Math.sin(e * Math.PI * .6) / Math.sin(Math.PI * .6));
        f.root.position.copy(c.pos);
        f.root.rotation.set(-cap.spin * e * 5, c.yaw + cap.spin * e * 2, 0);
        f.root.scale.setScalar(1 + .3 * u * u + .05 * Math.sin(cap.t * 60));
        kit.animateFluffkin(f, dt, zeroV, opts);
        if (u >= 1) {
          const at = creatureCenter(c, V());
          flash(at, 0xffffff, .05, .26, .2, 1); flash(at, f.col.bulb, .08, .45, .45, .85); flash(at, cap.color, .04, .5, .4, .8, ringTex);
          fx.burst(at, { n: 14, colors: [f.col.bulb, cap.color, 0xffffff], tex: 'star', speed: .7, life: .5, size: .016, grav: .3, drag: 2, spin: 6 });
          SND.pop(1100, .55);
          // the stone shell bursts: chips everywhere, and the energy inside flies to the jar
          chipBurst(at, c.big ? 34 : 22, f.col.bulb, { speed: .95, up: .5, size: c.big ? .009 : .007, stone: .45, spread: .03 });
          spawnMotes(at, c.gold ? 22 : c.big ? 26 : 14, [f.col.bulb, f.col.base, 0xffffff, cap.color], null, c.big ? null : c.ci);
          removeCreature(c);
          return;
        }
      }
      updateShadow(c);
    }
    // motes: {s (sprite), p, v, t, hover, T, from, mid, to (null = the jar), ci (lands as a mini) , last}
    const motes = [];
    function spawnMotes(at, n, cols, to, ci) {
      const group0 = [];
      for (let i = 0; i < n; i++) {
        const sp = addSprite(cols[i % cols.length], .95); sp.renderOrder = 8; sp.scale.setScalar(rand(.018, .034)); group.add(sp);
        const v = V(rand(-1, 1), rand(-.3, 1), rand(-1, 1)).normalize().multiplyScalar(rand(.25, .7));
        const m = { s: sp, p: at.clone().add(V(rand(-.04, .04), rand(-.04, .04), rand(-.04, .04))), v, t: 0, hover: rand(.35, .7) + i * .025, T: rand(.6, .95), from: V(), mid: V(), to, ci: null, size: sp.scale.x, ph: rand(0, 6) };
        motes.push(m); group0.push(m);
      }
      // the last one to arrive brings the mini
      // the last one to arrive is the heart of it: a big bright ball that lands in the jar
      if (ci != null) { const last = group0.reduce((a, b) => (b.hover + b.T > a.hover + a.T ? b : a)); last.ci = ci; last.size = .07; last.s.material.color.set(FLUFF_COLOURS[ci].bulb); last.s.scale.setScalar(.07); }
    }
    function updateMotes(dt, t) {
      for (let i = motes.length - 1; i >= 0; i--) {
        const m = motes[i]; m.t += dt;
        if (m.t < m.hover) {
          // drift and swirl, slowing down
          m.v.multiplyScalar(Math.exp(-3 * dt)); m.v.y += .12 * dt;
          m.p.addScaledVector(m.v, dt); m.p.x += Math.sin(t * 5 + m.ph) * .02 * dt; m.p.z += Math.cos(t * 4 + m.ph) * .02 * dt;
          m.s.position.copy(m.p);
          m.s.scale.setScalar(m.size * (1 + .3 * Math.sin(t * 13 + m.ph)));
          continue;
        }
        const u0 = (m.t - m.hover) / m.T;
        if (m.from.lengthSq() === 0) { m.from.copy(m.p); const to = m.to ?? jarMouth(_c); m.mid.lerpVectors(m.from, to, .5); m.mid.y = Math.max(m.from.y, to.y) + .25 + Math.random() * .25; m.mid.x += rand(-.25, .25); }
        const u = Math.min(1, u0) ** 1.6, a = 1 - u, to = m.to ?? jarMouth(_c);
        m.s.position.set(a * a * m.from.x + 2 * a * u * m.mid.x + u * u * to.x, a * a * m.from.y + 2 * a * u * m.mid.y + u * u * to.y, a * a * m.from.z + 2 * a * u * m.mid.z + u * u * to.z);
        m.s.scale.setScalar(m.size * (1 - .5 * u));
        if (Math.random() < dt * 25) fx.spark({ pos: m.s.position, vel: _d.set(0, 0, 0), tex: 'star', color: m.s.material.color.getHex(), life: .25, grav: 0, size: .01, spin: 4 });
        if (u0 >= 1) {
          group.remove(m.s); m.s.material.dispose(); motes.splice(i, 1);
          if (!m.to) {
            jarState.lidT = Math.max(jarState.lidT, .4);
            if (Math.random() < .35) SND.pip();
            if (m.ci != null) { addBall(m.ci); SND.plop(); sparkles(jarMouth(_c), 6, [0xffffff, FLUFF_COLOURS[m.ci].bulb], .4, .018); }
          }
        }
      }
    }

    // ---- the round (Kas, 19:03: a count and a 2-minute timer) ----
    // A board floats over the jar: the count in the middle, a ring of light
    // round it that runs down over two minutes (pink for the last 15 s, a soft
    // tick for the last 10). At the end the Flumpkins go home, the jar cheers,
    // the board shows the count and your best. Touch the jar, or hit it with an
    // orb, to play again.
    const ROUND_T = 120;
    const round = { t: ROUND_T, over: false, overT: 0, count: 0, best: 0, shown: '', pulse: 0, lastTick: 99 };
    try { round.best = +window.localStorage.getItem('playwall.fluffkin.best') || 0; } catch { /* no storage */ }
    const boardCanvas = document.createElement('canvas'); boardCanvas.width = boardCanvas.height = 256;
    const boardTex = new THREE.CanvasTexture(boardCanvas); boardTex.colorSpace = THREE.SRGBColorSpace;
    const board = new THREE.Mesh(new THREE.PlaneGeometry(.2, .2), new THREE.MeshBasicMaterial({ map: boardTex, transparent: true, depthWrite: false, toneMapped: false }));
    board.renderOrder = 9; group.add(board);
    function drawBoard() {
      const left = Math.max(0, Math.ceil(round.t)), key = `${round.count}|${left}|${round.over}|${round.best}|${streak.n}`;
      if (key === round.shown) return;
      round.shown = key;
      const g = boardCanvas.getContext('2d'), W = 256, C = 128;
      g.clearRect(0, 0, W, W);
      // a soft dark disc so it reads over any room
      g.fillStyle = 'rgba(20, 12, 40, 0.55)'; g.beginPath(); g.arc(C, C, 118, 0, Math.PI * 2); g.fill();
      const k = round.over ? 1 : round.t / ROUND_T;
      g.lineCap = 'round'; g.lineWidth = 14;
      g.strokeStyle = 'rgba(255,255,255,0.15)'; g.beginPath(); g.arc(C, C, 104, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = round.over ? '#ffd84a' : round.t < 15 ? '#ff6fb5' : '#7ff3ff';
      g.beginPath(); g.arc(C, C, 104, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k); g.stroke();
      g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = `bold ${round.count > 99 ? 80 : 100}px system-ui, sans-serif`; g.fillText(String(round.count), C, round.over ? 112 : 118);
      g.font = 'bold 30px system-ui, sans-serif'; g.fillStyle = 'rgba(255,255,255,0.8)';
      if (round.over) g.fillText(`best ${round.best}`, C, 182);
      else g.fillText(`${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`, C, 186);
      if (!round.over && streak.n >= 2) { g.font = 'bold 30px system-ui, sans-serif'; g.fillStyle = streak.n >= 5 ? '#ff7ad9' : '#7ff3ff'; g.fillText(`x${streak.n}`, C, 60); }
      boardTex.needsUpdate = true;
    }
    function roundScore(n) { if (round.over) return; round.count += n; round.pulse = 1; }
    function endRound() {
      round.over = true; round.overT = 0;
      if (round.count > round.best) { round.best = round.count; try { window.localStorage.setItem('playwall.fluffkin.best', String(round.best)); } catch { /* no storage */ } }
      jarParty();
    }
    function newRound() {
      emptyJar();
      round.t = ROUND_T; round.over = false; round.count = 0; round.pulse = 1; round.lastTick = 99;
      phase.wave = 0; phase.waveT = 1.2; phase.sinceWave = 0; phase.pending.length = 0; phase.bigT = 0; streak.n = 0;
      SND.ready(); sfx.success();
    }
    const jarCentre = V();
    function updateRound(dt, t, touches) {
      if (!round.over) {
        round.t -= dt;
        // it gets livelier as the clock runs down
        const p = 1 - round.t / ROUND_T;
        TUNE.hop = lerp(1.2, .85, p); TUNE.dodge = lerp(.35, .75, p);
        TUNE.cap = round.t < 30 ? 26 : Math.round(lerp(6, 22, p));
        const sec = Math.ceil(round.t);
        if (sec <= 10 && sec < round.lastTick && sec > 0) { round.lastTick = sec; SND.tick(sec <= 3); }
        if (round.t <= 0) { round.t = 0; endRound(); }
      } else {
        round.overT += dt;
        // play again: touch the jar or hit it with an orb (after a moment, so the cheer isn't cut short)
        if (round.overT > 2.5) {
          jarCentre.copy(jarRoot.position).addScaledVector(UPV, JAR.h * JAR_SCALE * .5);
          const hit = touches.some(q => Math.hypot(q.x - jarCentre.x, q.y - jarCentre.y, q.d - jarCentre.z) < .14) || orbs.some(o => o.pos.distanceTo(jarCentre) < .14);
          if (hit) newRound();
        }
      }
      drawBoard();
      // the board floats over the jar and turns to face you; it bounces on each catch
      round.pulse = Math.max(0, round.pulse - dt * 3);
      board.position.copy(jarRoot.position).addScaledVector(UPV, JAR.h * JAR_SCALE + .16 + .01 * Math.sin(t * 2));
      board.rotation.set(0, Math.atan2(head.x - board.position.x, head.z - board.position.z), 0);
      const again = round.over && round.overT > 2.5 ? .06 * (.5 + .5 * Math.sin(t * 4)) : 0;
      board.scale.setScalar(1 + .18 * round.pulse * round.pulse + again);
    }
    // the end of a round: a cheer in the jar, and everyone still out goes home
    function jarParty() {
      jarState.party = 3; jarState.lidT = 3; jarState.wobble = 1;
      SND.party(); launchFireworks();
      for (const c of creatures) goHome(c);
      phase.pending.length = 0;
      for (const p of portals) p.family = 0;
    }
    // the end of a round: the balls shoot out of the jar one by one and burst like fireworks
    function launchFireworks() {
      const mouth = jarMouth(V());
      balls.forEach((B, i) => lantern.fireworks.push({ delay: .5 + i * Math.max(.06, .9 / Math.max(1, balls.length)), col: B.col.getHex(), gold: B.gold, p: mouth.clone(), v: V(rand(-.35, .35), rand(1.3, 1.9), rand(-.05, .35)), t: 0, s: null }));
      balls.length = 0;
    }
    function updateFireworks(dt) {
      const F = lantern.fireworks;
      for (let i = F.length - 1; i >= 0; i--) {
        const R = F[i];
        if (R.delay > 0) { R.delay -= dt; if (R.delay <= 0) { R.s = addSprite(R.col, 1); R.s.scale.setScalar(.05); R.s.renderOrder = 8; group.add(R.s); SND.launch(.2); } continue; }
        R.t += dt; R.v.y -= 1.6 * dt; R.p.addScaledVector(R.v, dt); R.s.position.copy(R.p);
        if (Math.random() < dt * 40) fx.spark({ pos: R.p, vel: _d.set(rand(-.05, .05), -.1, rand(-.05, .05)), tex: 'star', color: R.col, life: .35, grav: .3, size: .012, spin: 4 });
        if (R.v.y < .15 || R.t > 1.4) {
          fx.burst(R.p, { n: R.gold ? 26 : 16, colors: [R.col, 0xffffff, R.col], tex: 'star', speed: .9, up: .2, grav: .6, drag: 1.4, life: .9, size: .02, spin: 6 });
          flash(R.p, R.col, .05, .5, .45, .9);
          SND.pop(700 + Math.random() * 700, .7);
          group.remove(R.s); R.s.material.dispose(); F.splice(i, 1);
        }
      }
    }
    // a new round: anything still in the jar fizzles away
    function emptyJar() {
      if (balls.length) sparkles(jarMouth(V()), 12, [lantern.col.getHex(), 0xffffff], .8);
      balls.length = 0; jarState.wobble = 1; jarState.lidT = .8;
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
    // the Flumpkin closest to the line a bubble was pushed along (within about 25 degrees)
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
    // Flumpkin it bursts into a bubble round it; when it misses it fizzles out
    // softly where it lands, and Flumpkins nearby jump.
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
    const trail = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), trailMat, TRAIL * 16);
    trail.instanceMatrix.setUsage(THREE.DynamicDrawUsage); trail.setColorAt(0, new THREE.Color()); trail.frustumCulled = false; trail.renderOrder = 6; trail.count = 0;
    group.add(trail);
    // ---- stone chips (Kas, 2026-12-05): tiny shards knocked off a Flumpkin, some
    // glowing in its colour (the energy inside) and some plain stone. They tumble,
    // bounce once on the floor and shrink away. Two instanced meshes, two draw calls. ----
    const CHIP_MAX = 140;
    const chipGeo = new THREE.IcosahedronGeometry(1, 0).scale(1, .6, .8);
    const chipGlow = new THREE.InstancedMesh(chipGeo, new THREE.MeshBasicMaterial({ toneMapped: false }), CHIP_MAX);
    const chipStone = new THREE.InstancedMesh(chipGeo, new THREE.MeshStandardMaterial({ color: 0x2c2522, roughness: .9 }), CHIP_MAX);
    for (const m of [chipGlow, chipStone]) { m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.count = 0; m.frustumCulled = false; group.add(m); }
    chipGlow.setColorAt(0, new THREE.Color());
    const chips = [];   // {p, v, q (Quaternion), w (spin axis), sp, t, life, size, col (Color) or null = stone, bounced}
    function chipBurst(at, n, col, { speed = .6, up = .5, size = .006, stone = .35, spread = .03 } = {}) {
      for (let i = 0; i < n && chips.length < CHIP_MAX * 2; i++) {
        const isStone = Math.random() < stone;
        chips.push({ p: at.clone().add(V(rand(-spread, spread), rand(-spread, spread), rand(-spread, spread))), v: V(rand(-1, 1), rand(0, 1) + up, rand(-1, 1)).normalize().multiplyScalar(speed * rand(.4, 1)),
          q: new THREE.Quaternion().setFromEuler(new THREE.Euler(rand(0, 6), rand(0, 6), rand(0, 6))), w: V(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize(), sp: rand(8, 20),
          t: 0, life: rand(.7, 1.2), size: size * rand(.6, 1.4), col: isStone ? null : new THREE.Color(col), bounced: false });
      }
    }
    const _cq = new THREE.Quaternion();
    function updateChips(dt) {
      let g = 0, st = 0;
      for (let i = chips.length - 1; i >= 0; i--) {
        const C = chips[i]; C.t += dt;
        if (C.t > C.life) { chips.splice(i, 1); continue; }
        C.v.y -= 2.4 * dt; C.v.multiplyScalar(Math.exp(-.8 * dt)); C.p.addScaledVector(C.v, dt);
        const fl = room.floorY + C.size;
        if (C.p.y < fl) { C.p.y = fl; if (!C.bounced) { C.v.y = Math.abs(C.v.y) * .35; C.v.x *= .5; C.v.z *= .5; C.bounced = true; } else { C.v.set(0, 0, 0); C.sp = 0; } }
        C.q.multiply(_cq.setFromAxisAngle(C.w, C.sp * dt));
        const k = 1 - smooth((C.t - C.life * .6) / (C.life * .4));
        _tm.compose(C.p, C.q, _ts.setScalar(C.size * k));
        if (C.col) { if (g < CHIP_MAX) { chipGlow.setMatrixAt(g, _tm); chipGlow.setColorAt(g, C.col); g++; } }
        else if (st < CHIP_MAX) { chipStone.setMatrixAt(st, _tm); st++; }
      }
      chipGlow.count = g; chipStone.count = st;
      chipGlow.instanceMatrix.needsUpdate = true; chipStone.instanceMatrix.needsUpdate = true; if (chipGlow.instanceColor) chipGlow.instanceColor.needsUpdate = true;
    }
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
    // assist: drift a little towards a Flumpkin near the line (hand pushes); buzz: the shooter's rumble
    function fireOrb(origin, dir, k, { spd = 1, assist = false, buzz = null, color = nextOrbColour(), small = false } = {}) {
      // a streak going: bigger, brighter orbs; rainbow from x5
      if (streak.n >= 5) color = new THREE.Color().setHSL(Math.random(), 1, .6).getHex();
      const r = orbR(k) * (small ? .75 : 1) * (1 + .07 * Math.min(streak.n, 6)), d = dir.clone().normalize();
      const pos = origin.clone();
      const o = { pos, prev: pos.clone(), vel: d.clone().multiplyScalar(ORB_V(k) * spd), k, r, color, age: 0, hist: [], target: assist ? aimTarget(pos, d) : null, buzz, noticed: new Set(), sparkT: 0, vis: orbVisual(color) };
      o.vis.g.position.copy(pos); o.vis.g.scale.setScalar(r);
      orbs.push(o);
      if (orbs.length > 14) fizzle(orbs[0], false);
      flash(pos, color, r * 3, r * (small ? 6 : 9), small ? .15 : .22, .9);
      if (small) SND.pip(); else SND.launch(k); buzz?.(.35 + .4 * k, 35 + 30 * k); state.shots++;
      return o;
    }
    function removeOrb(o) { freeVisual(o.vis); const i = orbs.indexOf(o); if (i >= 0) orbs.splice(i, 1); }
    // it reached a Flumpkin: a flash, a ring of light, sparkles, and the bubble forms round it
    function orbHit(o, c) {
      const center = creatureCenter(c, V());
      flash(center, 0xffffff, o.r * 2, .3, .12, 1);
      flash(center, o.color, o.r * 4, .32, .3, .9);
      flash(center, o.color, .05, .55, .4, .9, ringTex);
      // a splat of paint-bright sparks thrown back off the hit
      for (let i = 0; i < 14; i++) fx.spark({ pos: center, vel: _d.copy(o.vel).normalize().multiplyScalar(-rand(.2, .6)).add(_b.set(rand(-1, 1), rand(-.2, 1), rand(-1, 1)).multiplyScalar(rand(.4, 1))), tex: 'star', color: pick([o.color, 0xffffff, c.f.col.bulb]), life: .45, grav: 1.2, drag: 1.5, size: .02, spin: 8 });
      SND.zap(); o.buzz?.(1, 110);
      removeOrb(o);
      catchCreature(c, o);
    }
    // it missed: a soft fizzle, a ripple if it touched the wall, and nearby Flumpkins jump
    function fizzle(o, landed) {
      flash(o.pos, o.color, o.r * 3, o.r * 10, .3, .8);
      for (let i = 0; i < 8; i++) fx.spark({ pos: o.pos, vel: _d.set(rand(-1, 1), rand(-.2, 1.2), rand(-1, 1)).normalize().multiplyScalar(rand(.3, .9)), tex: 'star', color: i % 2 ? o.color : 0xffffff, life: rand(.35, .6), grav: 1.2, drag: 2, size: .022, spin: 5 });
      if (landed && Math.abs(o.pos.z) < .06 && Math.abs(o.pos.x) < PW / 2 && Math.abs(o.pos.y) < PH / 2) fx.ripple(o.pos.x, o.pos.y, o.color, .2);
      if (landed) SND.fizz();
      for (const c of creatures) {
        if (!c.catchable || c.state === 'caught' || c.state === 'cling') continue;
        if (creatureCenter(c, _a).distanceTo(o.pos) > .55) continue;
        setMood(c, 'oh', .55); c.tauntNext = Math.random() < .6;
        if (c.state === 'idle') { const away = _b.subVectors(c.pos, o.pos).setY(0); const to = c.pos.clone().addScaledVector(away.lengthSq() > 1e-4 ? away.normalize() : _b.set(1, 0, 0), .18); to.y = groundY(c); if (c.surf) { c.nextSurf = c.surf; if (!insideSurf(c.surf, to)) to.copy(c.pos); } startHop(c, c.surf || insideRoom(to, .15) ? to : c.pos, .2, .3, 'idle'); c.state = 'hop'; c.peekT = 0; SND.chirp(c.pitch * 1.3, c.bus); chipBurst(creatureCenter(c, _a), 3, c.f.col.bulb, { speed: .4, up: .9, size: .004, stone: .1 }); }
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
    // Hands: wiggle your fingers (see palmPlay below).
    // Controllers: the trigger (a tap for a quick one, hold to charge a big one),
    // aimed along the SDK's pointing ray, with a guide only while the trigger is
    // down, and a rumble on launch and on a catch.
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
      humSet(s, k, dt);
    }
    function hideHeld(s) { if (s.held) s.held.g.visible = false; humStop(s); }
    function release(s) { if (s.held) { freeVisual(s.held); s.held = null; } s.color = nextOrbColour(); humStop(s); }
    // ---- the bubble gun: drawn in place of a controller (Kas, 2026-12-04) ----
    // A chunky pastel toy blaster with a glass reactor bulb on top: its core
    // beats like a heart, beats faster and swells while the trigger charges, the
    // three rings round the barrel light up one by one, and it kicks back when
    // it fires. Built from simple shapes (no model files). The SDK controller
    // model is hidden while the game runs (`hidesControllers`).
    const GUN = (() => {
      const shell = new THREE.MeshStandardMaterial({ color: 0xf3eeff, roughness: .55 });
      const pink = new THREE.MeshStandardMaterial({ color: 0xff9ecb, roughness: .5 });
      const mint = new THREE.MeshStandardMaterial({ color: 0x8ef0d0, roughness: .5 });
      const dark = new THREE.MeshBasicMaterial({ color: 0x1a1030 });
      const glass = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .05, transmission: 0, transparent: true, opacity: .22, depthWrite: false });
      const geo = {
        body: new THREE.CapsuleGeometry(.027, .1, 6, 16).rotateX(Math.PI / 2),
        handle: new THREE.CapsuleGeometry(.017, .055, 6, 12),
        bulb: new THREE.SphereGeometry(.03, 24, 16),
        core: new THREE.SphereGeometry(1, 16, 12),
        ring: new THREE.TorusGeometry(.03, .0055, 8, 24),
        muzzle: new THREE.TorusGeometry(.032, .009, 10, 28),
        hole: new THREE.CircleGeometry(.026, 24),
        trig: new THREE.BoxGeometry(.008, .02, .012),
        collar: new THREE.CylinderGeometry(.02, .02, .012, 16),
      };
      return { shell, pink, mint, dark, glass, geo };
    })();
    function makeGun() {
      const g = new THREE.Group(), kick = new THREE.Group(); g.add(kick);
      const add = (geo, mat, x, y, z, rx = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.x = rx; kick.add(m); return m; };
      add(GUN.geo.body, GUN.shell, 0, .028, -.04);
      add(GUN.geo.handle, GUN.pink, 0, -.012, .022, .32);
      add(GUN.geo.trig, GUN.mint, 0, .006, -.004);
      add(GUN.geo.collar, GUN.mint, 0, .055, -.02);
      const bulb = add(GUN.geo.bulb, GUN.glass, 0, .078, -.02); bulb.renderOrder = 7;
      const coreMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
      const core = add(GUN.geo.core, coreMat, 0, .078, -.02);
      const glow = addSprite(0xffffff, .6); glow.position.set(0, .078, -.02); glow.renderOrder = 8; kick.add(glow);
      const rings = [-.075, -.1, -.122].map(z => { const m = new THREE.Mesh(GUN.geo.ring, new THREE.MeshBasicMaterial({ color: 0x6a5a8a, toneMapped: false })); m.position.set(0, .028, z); kick.add(m); return m; });
      add(GUN.geo.muzzle, GUN.pink, 0, .028, -.142);
      add(GUN.geo.hole, GUN.dark, 0, .028, -.141, Math.PI);
      group.add(g);
      return { g, kick, core, coreMat, glow, rings, beat: 0, recoil: 0, rv: 0 };
    }
    const WHITE = new THREE.Color(1, 1, 1), _gM = new THREE.Matrix4(), _gx = V(), _gy = V(), _gz = V(), _gC = new THREE.Color();
    // pose the gun: handle at the grip, barrel along the pointing ray; returns the muzzle point in _so
    function updateGun(s, dir, dt, t) {
      if (!s.gun) s.gun = makeGun();
      const G = s.gun;
      G.g.visible = true;
      _gz.copy(dir).negate(); _gx.crossVectors(UPV, _gz); if (_gx.lengthSq() < 1e-4) _gx.set(1, 0, 0); _gx.normalize(); _gy.crossVectors(_gz, _gx);
      _gM.makeBasis(_gx, _gy, _gz); G.g.quaternion.setFromRotationMatrix(_gM); G.g.position.copy(_sp);
      // recoil spring
      G.rv += (-G.recoil * 320 - G.rv * 18) * dt; G.recoil += G.rv * dt; G.kick.position.z = G.recoil; G.kick.rotation.x = -G.recoil * 4;
      // the reactor: a heartbeat, faster and brighter while charging
      const k = s.charging ? s.k : 0;
      G.beat += dt * (1.3 + 5 * k);
      const ph = G.beat % 1, pulse = Math.exp(-ph * 9) + .6 * Math.exp(-Math.abs(ph - .22) * 14);
      _gC.set(s.color);
      G.core.scale.setScalar(.011 + .008 * k + .004 * pulse);
      G.coreMat.color.copy(_gC).lerp(WHITE, .35 + .3 * pulse);
      G.glow.material.color.copy(_gC); G.glow.material.opacity = .35 + .35 * pulse + .3 * k; G.glow.scale.setScalar(.07 + .05 * k + .02 * pulse);
      G.rings.forEach((r, i) => { const on = clamp(k * 3 - i, 0, 1); r.material.color.set(0x6a5a8a).lerp(_gC, on).multiplyScalar(1 + on * .6 * (1 + Math.sin(t * 20 - i))); });
      return _so.set(0, .028, -.15).applyQuaternion(G.g.quaternion).add(G.g.position);
    }
    function hideGun(s) { if (s.gun) s.gun.g.visible = false; }
    function gunKick(s, k) { if (s.gun) { s.gun.rv -= .9 + 1.2 * k; flash(_so, s.color, .03, .12 + .08 * k, .18, .9, ringTex); } }
    function controllerShooting(s, h, dt, t) {
      if (h.dir) _sd.set(h.dir.x, h.dir.y, h.dir.z).normalize(); else _sd.copy(_sf);
      updateGun(s, _sd, dt, t);
      if (h.start) s.pending = true;
      if (!s.charging && s.pending && s.cool <= 0) {
        s.pending = false;
        fireOrb(_so, _sd, 0, { buzz: h.buzz, color: s.color }); gunKick(s, 0); release(s); s.cool = .15;
        s.charging = true; s.t = 0; s.k = 0;
      }
      if (s.charging) {
        if (h.active) { s.t += dt; s.k = holdK(s.t); }
        else {
          if (s.k > .12) { fireOrb(_so, _sd, s.k, { buzz: h.buzz, color: s.color }); gunKick(s, s.k); release(s); s.cool = .2; }
          s.charging = false; s.k = 0;
        }
      }
      const charging = s.charging && s.k > .01;
      updateGuide(s.guide, _so, _sd, charging ? s.k : 0, s.charging ? 1 : 0, dt, t);
      if (charging) { showHeld(s, _so, s.k, 1, dt, t); if (Math.random() < dt * 20) h.buzz?.(.05 + .15 * s.k, 12); }
      else hideHeld(s);
    }
    // Hands without finger joints (rare): a pinch sends an orb. No charging.
    function handShooting(s, h, dt, t) {
      updateGuide(s.guide, _sp, _sf, 0, 0, dt, t);
      hideHeld(s);
      if (h.start && s.cool <= 0) { _sd.copy(_sf); _sd.y += .03; _sd.normalize(); fireOrb(_so.copy(_sp).addScaledVector(_sf, .06), _sd, 0, { small: true }); s.cool = .2; }
    }
    // ---- hands with tracked fingers ----
    // Wiggle your fingers like crazy (Kas found it by accident on Quest and
    // loved it, 2026-12-04): the hand fizzes with light and little orbs stream
    // out the way the palm faces (forwards otherwise), each with its own note;
    // harder wiggling, a few more. They fly straight: no homing (Kas, 19:03: it
    // felt like a magnet). It stops as soon as the fingers stop. A pinch also
    // sends one. No charging on hands (Kas: remove the power-up).
    const WIG_ON = 3.2, WIG_OFF = 2.2, WIG_FULL = 8;  // finger movement: change in curl per second, all four fingers added up
    const _pn = V(), _pq = V();
    // the fizz of light on a wiggling hand
    function handGlow(s, wk, t, gloved) {
      if (!s.glow) { s.glow = addSprite(0xffffff, 0); s.glow.renderOrder = 7; group.add(s.glow); }
      const g = s.glow;
      g.visible = wk > .01;
      if (!g.visible) return;
      g.position.copy(_pq).addScaledVector(_pn, .02);
      g.scale.setScalar((.08 + .06 * wk + .012 * Math.sin(t * 31)) * (gloved ? 1.35 : 1));
      g.material.color.setHSL((t * .5) % 1, 1, .6); g.material.opacity = (gloved ? .7 : .45) * wk;
      if (Math.random() < wk * (gloved ? 1 : .6)) {
        const from = s.tip && Math.random() < .5 ? s.tip : _pq;
        fx.spark({ pos: _a.copy(from).add(_b.set(rand(-.03, .03), rand(-.03, .03), rand(-.03, .03))), vel: _b.set(rand(-.3, .3), rand(-.1, .4), rand(-.3, .3)), tex: 'star', color: pick(ORB_COLOURS), life: .3, grav: 0, drag: 2, size: .012, spin: 6 });
      }
    }
    function palmPlay(s, h, dt, t) {
      updateGuide(s.guide, _sp, _sf, 0, 0, dt, t);
      hideHeld(s);
      if (s.wig === undefined) { s.wig = 0; s.fc = null; s.sprayT = 0; s.wiggling = false; }
      const { fingers } = h.shape;
      _pq.set(h.shape.palm.x, h.shape.palm.y, h.shape.palm.z);
      _pn.set(h.shape.normal.x, h.shape.normal.y, h.shape.normal.z).normalize();
      // how much the fingers are moving (fingers moving each their own way count
      // fully; the whole hand opening or closing together counts less)
      let m = 0;
      if (s.fc) {
        let mean = 0, n = 0;
        for (let i = 0; i < 4; i++) if (fingers[i] != null && s.fc[i] != null) { mean += fingers[i] - s.fc[i]; n++; }
        mean /= Math.max(1, n);
        for (let i = 0; i < 4; i++) if (fingers[i] != null && s.fc[i] != null) m += Math.abs(fingers[i] - s.fc[i] - mean);
        m += 2 * Math.abs(mean);
      }
      s.fc = fingers.slice();
      // finger movement per second over the last quarter second: stop wiggling and it stops
      s.wh = s.wh ?? [];
      s.wh.push({ t, m: Math.min(m, .6) }); while (s.wh.length && t - s.wh[0].t > .25) s.wh.shift();
      let sum = 0; for (const e of s.wh) sum += e.m;
      s.wig = sum / .25;
      // on above WIG_ON for a moment, off below WIG_OFF straight away
      s.wigT = s.wig > WIG_ON ? (s.wigT ?? 0) + dt : 0;
      if (!s.wiggling && s.wigT > .15) s.wiggling = true;
      if (s.wiggling && s.wig < WIG_OFF) s.wiggling = false;
      const wk = s.wiggling ? clamp((s.wig - WIG_OFF) / (WIG_FULL - WIG_OFF), .05, 1) : 0;
      // aim: the way the palm faces if it faces outwards, else forwards
      if (_pn.dot(_sf) > .2) _sd.copy(_pn).multiplyScalar(.6).addScaledVector(_sf, .4); else _sd.copy(_sf);
      _sd.y += .03; _sd.normalize();
      // the hand wearing the glove from the reactor (the wall draws it) fizzes brighter and sprays a little more
      const gloved = h.tool === 'glove';
      handGlow(s, wk, t, gloved);
      if (wk > 0) {
        s.sprayT -= dt;
        if (s.sprayT <= 0) {
          s.sprayT = 1 / (lerp(2.2, 5, wk) * (gloved ? 1.2 : 1));
          _so.copy(_pq).addScaledVector(_sd, .09);
          _b.copy(_sd).add(_c.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(.06)).normalize();
          fireOrb(_so, _b, gloved ? .2 : 0, { spd: lerp(.9, 1.1, wk), small: true });
        }
      } else s.sprayT = .05;
      if (h.start && !s.wiggling && s.cool <= 0) { fireOrb(_so.copy(_sp).addScaledVector(_sf, .06), _sd, 0, { small: true }); s.cool = .25; }
    }
    function dropHand(s) { if (s.glow) s.glow.visible = false; s.fc = null; s.wig = 0; s.wiggling = false; s.wh = []; }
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
        if (!h.shape) dropHand(s);
        if (h.hand !== false) hideGun(s);
        if (h.hand === false) controllerShooting(s, h, dt, t); else if (h.shape) palmPlay(s, h, dt, t); else handShooting(s, h, dt, t);
      }
      heldAt.on = false;
      for (const s of shooters.values()) {
        if (!s.seen) continue;
        if (s.held?.g.visible) { heldAt.on = true; heldAt.p.copy(s.held.g.position); break; }
      }
      // a hand that went away (or reached for the pull-ring) lets its orb go out
      for (const s of shooters.values()) if (!s.seen) { dropHand(s); hideGun(s); s.charging = false; s.pending = false; s.k = 0; s.grow = 0; s.prev = null; hideHeld(s); updateGuide(s.guide, _so, _sd, 0, 0, dt, t); }
    }

    // While an orb charges: a twinkle of rising notes, quicker as it fills,
    // and a bright ding when it is full (replaces the hum, which Kas found
    // distracting).
    function humSet(s, k, dt) {
      if (s.pipT === undefined || s.pipK === undefined) { s.pipT = 0; s.pipK = -1; }
      s.pipT -= dt;
      if (s.pipT <= 0) { s.pipT = lerp(.2, .075, k); SND.twinkle(k); }
      if (k > .97 && s.pipK <= .97) SND.full();
      s.pipK = k;
    }
    function humStop(s) { s.pipT = 0; s.pipK = -1; }

    // ---- a touch: boop a Flumpkin with a finger or a hand and it giggles and bounces ----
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

    // ---- waves: a hole (then two) opens and pours out a stream of Flumpkins ----
    const WAVES = [[8], [10], [7, 7], [10, 9], [11, 11]];
    const twoHoles = PW > .9 && PH > .55;
    const phase = { wave: 0, waveT: 2, sinceWave: 0, pending: [], palette: shuffle([0, 1, 2, 3, 4, 5]).slice(0, 3), lastCi: -1, party: 0 };
    function pickColour() {
      if (phase.lastCi >= 0 && Math.random() < .4) return phase.lastCi;
      if (Math.random() < .08) phase.palette[Math.floor(Math.random() * 3)] = pick([0, 1, 2, 3, 4, 5].filter(i => !phase.palette.includes(i)));
      return (phase.lastCi = pick(phase.palette));
    }
    const onFloor = () => creatures.filter(c => c.state !== 'caught').length;
    function startWave() {
      // in a round: a few at first, then more and more, and a rush at the end
      if (homePortal) {
        const pr = 1 - round.t / ROUND_T, rush = round.t < 30;
        const n = rush ? 10 : Math.round(lerp(3, 9, pr ** 1.2));
        phase.pending.push({ t: 0, n, gold: phase.wave >= 2 && Math.random() < .35 });
        phase.wave++; phase.sinceWave = 0; phase.waveT = rush ? 2.5 : lerp(9, 4, pr);
        return;
      }
      let sizes = phase.wave < WAVES.length ? WAVES[phase.wave] : [11, 11].map(n => n + Math.min(2, phase.wave - WAVES.length));
      if (!twoHoles) sizes = [sizes.reduce((a, b) => a + b, 0) - (sizes.length - 1) * 2];
      sizes = sizes.map(n => Math.max(3, Math.round(n * TUNE.waveMul)));
      const gold = phase.wave === 2 || (phase.wave >= 4 && Math.random() < .5);
      sizes.forEach((n, i) => phase.pending.push({ t: i * .6, n, gold: gold && i === sizes.length - 1 }));
      phase.wave++; phase.sinceWave = 0; phase.waveT = rand(9, 12);
    }
    function updateWaves(dt) {
      if (round.over) return;
      if (phase.party > 0) {
        phase.party -= dt;
        if (phase.party <= 0) { for (const p of portals) if (!p.users) closePortal(p); phase.waveT = 2.5; }
        for (const p of portals) if (p.state === 'open' && !p.users && phase.party < 2) closePortal(p);
        return;
      }
      phase.sinceWave += dt; phase.waveT -= dt; phase.bigT = (phase.bigT ?? 0) - dt;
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
        p.family = q.n; p.familyT = .45; p.gap = homePortal ? lerp(.6, .2, 1 - round.t / ROUND_T) : .22; p.goldAt = q.gold ? Math.floor(rand(1, q.n)) : -1;
      }
      for (const p of portals) {
        if (p.state !== 'open') continue;
        if (p.family > 0) {
          p.familyT -= dt;
          if (p.familyT <= 0 && n < TUNE.cap) {
            p.family--;
            // now and then (after the first half minute) a big one comes out
            const big = homePortal && phase.bigT <= 0 && round.t < ROUND_T - 30 && p.family !== p.goldAt;
            if (big) phase.bigT = rand(22, 32);
            spawnCreature(p, p.family === p.goldAt ? GOLD : pickColour(), big);
            p.familyT = p.gap * rand(.7, 1.3); p.quietT = 0;
          }
        } else {
          p.quietT += dt;
          if (p.users === 0 && p.quietT > 1.2) closePortal(p);
        }
      }
    }

    const api = { streak, tool, round, motes, jarCentre: () => jarRoot.position.clone().addScaledVector(UPV, JAR.h * JAR_SCALE * .5), hook, surfaces, shooters: () => shooters, creatures, portals, orbs, balls, lantern, chips: () => chips, head, room, phase, catchCreature, fireOrb, creatureCenter, homePortal };
    if (import.meta.env?.DEV) window.__fluff = api;
    const state = { caught: 0, shots: 0, get count() { return round.count; }, get timeLeft() { return round.t; }, get over() { return round.over; }, get creatures() { return creatures.length; }, get inJar() { return balls.length; }, get holes() { return portals.length; }, get orbs() { return orbs.length; } };
    return {
      hidesControllers: true,
      state,
      api,
      update(dt, t, touches, hands) {
        dt = Math.min(dt, .05);
        kit.time.value = t;
        updateRoom();
        handsNow = hands;
        updateSurfaces(dt);
        updateWaves(dt);
        for (const p of [...portals]) updatePortal(p, dt, t);
        updateShooting(dt, t, touches, hands);
        updateOrbs(dt, t);
        updatePetting(dt, touches, hands);
        for (const c of [...creatures]) updateCreature(c, dt);
        separate(dt);
        updateJar(dt, t);
        updateMotes(dt, t);
        updateChips(dt);
        updateStreak(dt);
        updatePops(dt);
        updateRound(dt, t, touches);
      },
      dispose() { env.dispose(); for (const s of shooters.values()) humStop(s); for (const c of [...creatures]) removeCreature(c); },
    };
  },
};

// Flumpkin Catch's energy collector (Kas, 2026-12-05: the jar "doesn't work";
// make it an energy collector with a bar that rises, can pass 100% and keep
// going, and that is the score).
//
// A stone column on the wall in the Kiln-Sprite style: a hex plinth of dark
// stone with a glowing hex ring, a glass tube with level marks, and a stone
// cap with a funnel the energy pours into. Inside, liquid light rises with
// each catch (one shader: a gradient in the level's colours, swirling bands,
// rising bubbles and a bright wobbling surface). At 100% it overcharges: a
// flash, the level counter on the plinth gains a light, and the tube starts
// filling again in the next level's colours. The percentage is the score.
//
// Units: metres, origin at the bottom middle of the plinth, +z out of the wall.
// Draw calls: plinth, ring, two glass halves, fill, surface, cap, funnel lip,
// level marks, level lights (instanced) = 10.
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

export const COLLECTOR = { plinthH: .035, tubeR: .038, tubeH: .3, capH: .03 };
const C = COLLECTOR;
const TUBE_Y0 = C.plinthH, TUBE_Y1 = C.plinthH + C.tubeH;

function fillMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false,
    uniforms: { uLevel: { value: 0 }, uTime: { value: 0 }, uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uFlash: { value: 0 }, uH: { value: C.tubeH } },
    vertexShader: `varying vec3 vL; varying vec3 vN; varying vec3 vW;
      void main() { vL = position; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float uLevel, uTime, uFlash, uH; uniform vec3 uA, uB; varying vec3 vL; varying vec3 vN; varying vec3 vW;
      float hash(float n) { return fract(sin(n) * 43758.5453); }
      void main() {
        float y = vL.y / uH + 0.5;                       // 0 at the bottom of the tube, 1 at the top
        float ang = atan(vL.z, vL.x);
        float surf = uLevel + 0.012 * sin(ang * 3.0 + uTime * 4.0) + 0.008 * sin(ang * 5.0 - uTime * 6.0);
        if (y > surf) discard;
        vec3 c = mix(uA, uB, clamp(y / max(uLevel, 0.05), 0.0, 1.0));
        // swirling bands of brighter energy
        float band = 0.5 + 0.5 * sin(ang * 2.0 + y * 26.0 - uTime * 3.0);
        c *= 0.75 + 0.35 * band;
        // bubbles rising in columns
        float col = floor((ang + 3.1416) / 6.2832 * 9.0);
        float by = fract(y * 5.0 - uTime * (0.5 + 0.4 * hash(col)) + hash(col + 7.0));
        float bx = fract((ang + 3.1416) / 6.2832 * 9.0) - 0.5;
        float bub = smoothstep(0.09, 0.0, length(vec2(bx * 0.6, by - 0.5)));
        c += bub * 0.6;
        // a bright line at the surface, and a white flash when energy pours in
        c += smoothstep(0.03, 0.0, surf - y) * 0.8;
        c = mix(c, vec3(1.0), uFlash * 0.6);
        // brighter where we look straight at it, a touch see-through at the edges
        float f = abs(dot(normalize(vN), normalize(cameraPosition - vW)));
        gl_FragColor = vec4(c * (0.8 + 0.3 * f), 0.72 + 0.25 * f);
      }`,
  });
}

// glass: the same look as the old jar's (passed in, so the game keeps one env texture)
export function makeCollector({ glass }) {
  const root = new THREE.Group();
  const stone = new THREE.MeshStandardMaterial({ color: 0x2b2421, roughness: .92, metalness: 0 });
  const glowMat = new THREE.MeshBasicMaterial({ color: 0x22d8ff, toneMapped: false });

  // plinth: a dark stone hex with a glowing ring round its top edge
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(.07, .08, C.plinthH, 6), stone);
  plinth.position.y = C.plinthH / 2; plinth.rotation.y = Math.PI / 6; root.add(plinth);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.066, .0035, 6, 6), glowMat);
  ring.rotation.set(Math.PI / 2, 0, Math.PI / 6); ring.position.y = C.plinthH + .001; root.add(ring);
  // level lights: up to six glowing studs round the plinth's front, one per 100%
  const STUDS = 6;
  const studMat = new THREE.MeshBasicMaterial({ toneMapped: false });
  const studs = new THREE.InstancedMesh(new THREE.SphereGeometry(.0065, 10, 8), studMat, STUDS);
  studs.count = 0; studs.setColorAt(0, new THREE.Color()); root.add(studs);
  const _m = new THREE.Matrix4();
  const studPos = i => { const a = (i - (STUDS - 1) / 2) * .32; return new THREE.Vector3(Math.sin(a) * .077, C.plinthH * .45, Math.cos(a) * .077); };

  // the tube: glass (back and front halves), level marks, the liquid light inside
  const tubeGeo = new THREE.CylinderGeometry(C.tubeR, C.tubeR, C.tubeH, 32, 1, true);
  const backG = new THREE.Mesh(tubeGeo, glass(THREE.BackSide)); backG.renderOrder = 5;
  const frontG = new THREE.Mesh(tubeGeo, glass(THREE.FrontSide)); frontG.renderOrder = 7;
  for (const g of [backG, frontG]) { g.position.y = TUBE_Y0 + C.tubeH / 2; root.add(g); }
  const fill = new THREE.Mesh(new THREE.CylinderGeometry(C.tubeR * .86, C.tubeR * .86, C.tubeH, 32, 1, false), fillMaterial());
  fill.position.y = TUBE_Y0 + C.tubeH / 2; fill.renderOrder = 6; root.add(fill);
  const U = fill.material.uniforms;
  // level marks at 25, 50 and 75%
  const markGeo = new THREE.TorusGeometry(C.tubeR * 1.02, .0012, 4, 32).rotateX(Math.PI / 2);
  const marks = new THREE.InstancedMesh(markGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .45, toneMapped: false }), 3);
  for (let i = 0; i < 3; i++) marks.setMatrixAt(i, _m.makeTranslation(0, TUBE_Y0 + C.tubeH * (i + 1) / 4, 0));
  root.add(marks);

  // the cap: a stone ring with a funnel; the lip glows in the level's colour
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(.052, .046, C.capH, 6, 1, true), stone);
  cap.material.side = THREE.DoubleSide;
  cap.position.y = TUBE_Y1 + C.capH / 2; cap.rotation.y = Math.PI / 6; root.add(cap);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(.049, .004, 6, 6), glowMat);
  lip.rotation.set(Math.PI / 2, 0, Math.PI / 6); lip.position.y = TUBE_Y1 + C.capH; root.add(lip);

  const st = { shown: 0, vel: 0, target: 0, level: 0, flash: 0, over: 0, colA: new THREE.Color(), colB: new THREE.Color() };
  function setColours(level) { const [a, b] = levelCols(level); st.colA.set(a); st.colB.set(b); }
  setColours(0); U.uA.value.copy(st.colA); U.uB.value.copy(st.colB);

  return {
    root,
    height: TUBE_Y1 + C.capH,
    // where the energy pours in (local)
    mouthY: TUBE_Y1 + C.capH + .02,
    centreY: TUBE_Y0 + C.tubeH / 2,
    // energy: a fraction, 1 = 100% (it can go past 1)
    set(energy) { st.target = energy; },
    // energy just poured in: the liquid flashes
    pulse(k = 1) { st.flash = Math.max(st.flash, .5 * k); },
    // returns the number of levels reached so far
    get level() { return st.level; },
    // onLevel(n): called when it passes another 100%
    update(dt, t, onLevel) {
      // the liquid springs towards the target (a little wobble), rolling over at each 100%
      const want = st.target - st.level;
      st.vel += ((want - st.shown) * 60 - st.vel * 11) * dt;
      st.shown += st.vel * dt;
      if (st.shown >= 1 && st.target >= st.level + 1) {
        st.level++; st.shown -= 1; st.over = 1; st.flash = 1;
        setColours(st.level);
        onLevel?.(st.level);
      }
      if (st.target < st.level) { st.level = Math.floor(st.target); st.shown = st.target - st.level; setColours(st.level); }  // a reset
      st.flash = Math.max(0, st.flash - dt * 2.2);
      st.over = Math.max(0, st.over - dt * 1.2);
      U.uLevel.value = clamp(st.shown, 0, 1); U.uTime.value = t; U.uFlash.value = st.flash;
      U.uA.value.lerp(st.colA, Math.min(1, dt * 4)); U.uB.value.lerp(st.colB, Math.min(1, dt * 4));
      // ring and lip glow in the level's colours, brighter as it fills, flaring at each new level
      glowMat.color.copy(U.uA.value).lerp(U.uB.value, .5 + .5 * Math.sin(t * 1.5)).multiplyScalar(.6 + .5 * clamp(st.shown, 0, 1) + 1.2 * st.over);
      // level lights
      const n = Math.min(STUDS, st.level);
      for (let i = 0; i < n; i++) {
        const s = 1 + (i === n - 1 ? 1.2 * st.over : 0) + .15 * Math.sin(t * 4 + i);
        _m.makeScale(s, s, s).setPosition(studPos(i));
        studs.setMatrixAt(i, _m); studs.setColorAt(i, new THREE.Color(levelCols(i + 1)[0]));
      }
      studs.count = n; studs.instanceMatrix.needsUpdate = true; if (studs.instanceColor) studs.instanceColor.needsUpdate = true;
      root.scale.setScalar(1 + .06 * st.over * Math.sin(t * 30) * st.over);
    },
    reset() { st.target = 0; st.level = 0; st.shown = 0; st.vel = 0; setColours(0); },
  };
}

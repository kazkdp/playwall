// Beat Flow's stage: the wall opens into a glowing tunnel 10 m deep, and its
// floor carries on into the room as a runway ending at a bright Hit Line.
// - The tunnel box (one opaque shader, stencilled to the wall window, see
//   clip.js): dark violet, a neon grid on the floor with two lanes (red left,
//   green right) lining up with the runway, light lines on walls and ceiling
//   that scroll towards you one per beat, fog into the depths, a glow round
//   the launch ring at the far end, and a Super Stomp wave that races back
//   along the floor.
// - Neon frames: 10 rectangles along the tunnel (one InstancedMesh) that drift
//   towards you on the beat and flash with the kick.
// - The runway (in the room, not clipped): faint lane lines from the glass to
//   the Hit Line, which pulses on the beat and lights up in Floor Drops.
// All in wall coordinates (x right, y up, z out of the wall); the room group's
// floor is at floorY, set every frame with setFloor().
import { GLOW } from './clip.js';
import {
  Mesh, BoxGeometry, PlaneGeometry, BufferGeometry, BufferAttribute, ShaderMaterial, MeshBasicMaterial, InstancedMesh,
  BackSide, DoubleSide, DynamicDrawUsage, Color, Vector2, Vector3,
} from '@iwsdk/core';
import { TUNNEL_D, HIT_LINE, LANE, SPAWN_Z } from './logic.js';

const FRAMES = 10, FRAME_SP = 0.9;
// Floor lanes in the game's two hand colours (Kas 2026-12-09: the theme's colours, brighter):
// left lane cyan, right lane magenta (names kept from round 2)
export const RED = 0x00f0ff, GREEN = 0xff2bd6;

export function createTunnel(free, win, PW) {
  const TW = Math.max(PW + 1.6, 3.0), TH = 3.0;
  const U = {
    uOff: { value: new Vector3() }, uT: { value: 0 }, uScroll: { value: 0 }, uKick: { value: 0 }, uLaneX: { value: 0 },
    uFloorK: { value: 0 }, uWaveZ: { value: -99 }, uWaveC: { value: new Color(1, 1, 1) }, uFlowC: { value: new Color(0x8a7bff) },
    uLaunch: { value: new Vector2(0, 0) }, uHit: { value: HIT_LINE }, uLane: { value: LANE },
    uRed: { value: new Color(RED) }, uGreen: { value: new Color(GREEN) },
  };
  const COMMON = `
    uniform float uT, uScroll, uKick, uLaneX, uFloorK, uWaveZ, uHit, uLane; uniform vec3 uWaveC, uFlowC, uRed, uGreen; uniform vec2 uLaunch;
    float line(float v, float w) { return smoothstep(w, 0.0, abs(v)); }
    // the floor's lane art, shared by the tunnel floor and the runway
    vec3 lanes(vec3 p, float k) {
      float x = p.x - uLaneX, c = 0.0; vec3 col = vec3(0.0);
      float edge = line(abs(x) - (uLane + 0.25), 0.02) + line(x, 0.012) * 0.7;
      col += uFlowC * edge * (0.5 + 0.6 * uKick) * k;
      float inL = step(abs(x + uLane), 0.25), inR = step(abs(x - uLane), 0.25);
      col += (uRed * inL + uGreen * inR) * (0.04 + 0.16 * uFloorK) * k;
      float cross = line(fract((p.z - uScroll * ${FRAME_SP.toFixed(2)}) / ${FRAME_SP.toFixed(2)}) - 0.5, 0.015);
      col += uFlowC * cross * (0.25 + 0.5 * uKick) * step(abs(x), uLane + 0.25) * k;
      float wv = line(p.z - uWaveZ, 0.35);
      col += uWaveC * wv * 1.6 * step(abs(x), uLane + 0.6);
      return col;
    }`;

  // ---- the tunnel box (seen from inside) ----
  const boxGeo = new BoxGeometry(TW, TH, TUNNEL_D).translate(0, TH / 2, -TUNNEL_D / 2);
  const boxMat = win.inWorld(new ShaderMaterial({
    uniforms: U, side: BackSide,
    vertexShader: `uniform vec3 uOff; varying vec3 vP; varying vec3 vN;
      void main() { vP = position + uOff; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `${COMMON}
      varying vec3 vP; varying vec3 vN;
      void main() {
        float depth = -vP.z;
        vec3 col = vec3(0.03, 0.02, 0.08);
        if (vN.y > 0.5) {                       // floor
          col += lanes(vP, 1.0);
          col += uFlowC * line(fract(vP.x * 1.25) - 0.5, 0.01) * 0.12;
        } else if (vN.z > 0.5) {                // the far end: a glow round the launch ring
          float d = length(vP.xy - uLaunch);
          col += uFlowC * (0.5 * exp(-d * 1.6) + 0.35 * uKick * exp(-d * 3.0));
        } else {                                // walls and ceiling: light lines that come towards you each beat
          float ring = line(fract((vP.z - uScroll * ${FRAME_SP.toFixed(2)}) / ${FRAME_SP.toFixed(2)}) - 0.5, 0.012);
          float strip = line(fract((vN.x != 0.0 ? vP.y : vP.x) * 0.8) - 0.5, 0.01);
          col += uFlowC * (ring * (0.3 + 0.7 * uKick) + strip * 0.12);
        }
        float fog = smoothstep(1.0, ${TUNNEL_D.toFixed(1)}, depth);
        col = mix(col, vec3(0.07, 0.03, 0.16) + uFlowC * 0.05, fog * 0.85);
        gl_FragColor = vec4(col, 1.0);
      }`,
  }));
  const box = new Mesh(boxGeo, boxMat); box.renderOrder = -80; box.frustumCulled = false; free.add(box);

  // ---- neon frames drifting towards you ----
  const fw = TW / 2 - 0.12, fh = TH - 0.12, t = 0.018;
  const quad = (x0, y0, x1, y1) => [x0, y0, 0, x1, y0, 0, x1, y1, 0, x0, y0, 0, x1, y1, 0, x0, y1, 0];
  const fpos = new Float32Array([...quad(-fw, 0.02, fw, 0.02 + t), ...quad(-fw, fh - t, fw, fh), ...quad(-fw, 0.02, -fw + t, fh), ...quad(fw - t, 0.02, fw, fh)]);
  const frameGeo = new BufferGeometry(); frameGeo.setAttribute('position', new BufferAttribute(fpos, 3));
  const frameMat = win.inWorld(new MeshBasicMaterial({ transparent: true, ...GLOW, depthWrite: false, toneMapped: false, side: DoubleSide }));
  const frames = new InstancedMesh(frameGeo, frameMat, FRAMES);
  frames.instanceMatrix.setUsage(DynamicDrawUsage); frames.setColorAt(0, new Color()); frames.instanceColor.setUsage(DynamicDrawUsage);
  frames.frustumCulled = false; frames.renderOrder = -79; free.add(frames);

  // ---- the runway and Hit Line in the room ----
  const runLen = HIT_LINE + 0.4;
  const runGeo = new PlaneGeometry(2.0, runLen).rotateX(-Math.PI / 2).translate(0, 0, runLen / 2);
  const runMat = new ShaderMaterial({
    uniforms: U, transparent: true, ...GLOW, depthWrite: false,
    vertexShader: `uniform vec3 uOff; varying vec3 vP; void main() { vP = position + uOff; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `${COMMON}
      varying vec3 vP;
      void main() {
        float x = vP.x - uLaneX;
        vec3 col = lanes(vP, 0.55 + 0.45 * uFloorK);
        float hit = line(vP.z - uHit, 0.035) * step(abs(x), uLane + 0.3);
        col += vec3(1.0, 0.95, 0.85) * hit * (0.35 + 0.5 * uKick + 0.9 * uFloorK);
        col *= 1.0 - smoothstep(uHit + 0.05, ${runLen.toFixed(2)}, vP.z);
        gl_FragColor = vec4(col, max(col.r, max(col.g, col.b)));
      }`,
  });
  const runway = new Mesh(runGeo, runMat); runway.renderOrder = 2; runway.frustumCulled = false; free.add(runway);

  const fArr = frames.instanceMatrix.array, fCol = frames.instanceColor.array, c = new Color();
  let wave = -1;
  return {
    U, width: TW,
    // Super Stomp: a band of light races from the Hit Line back down the tunnel floor
    wave(hex) { wave = 0; U.uWaveC.value.setHex(hex); },
    // beat (song beats), kick 0..1, laneX (calibrated centre), floorK 0..1 (Floor Drop),
    // flowHex (colour of the current flow level), launch (x, y of the launch ring)
    update(dt, floorY, beat, kick, laneX, floorK, flowHex, launchX, launchY) {
      U.uOff.value.set(0, floorY, 0); box.position.y = floorY; runway.position.y = floorY + 0.003;
      U.uT.value += dt; U.uScroll.value = beat; U.uKick.value = kick; U.uLaneX.value = laneX;
      U.uFloorK.value = floorK; U.uFlowC.value.setHex(flowHex); U.uLaunch.value.set(launchX, launchY);
      if (wave >= 0) { wave += dt; U.uWaveZ.value = HIT_LINE - wave * 14; if (U.uWaveZ.value < -TUNNEL_D) { wave = -1; U.uWaveZ.value = -99; } }
      const ph = ((beat % 1) + 1) % 1;
      for (let i = 0; i < FRAMES; i++) {
        const z = -0.4 - (((i * FRAME_SP - (beat * FRAME_SP) % FRAME_SP) % (FRAMES * FRAME_SP)) + FRAMES * FRAME_SP) % (FRAMES * FRAME_SP);
        const o = i * 16;
        fArr[o] = 1; fArr[o + 1] = 0; fArr[o + 2] = 0; fArr[o + 3] = 0;
        fArr[o + 4] = 0; fArr[o + 5] = 1; fArr[o + 6] = 0; fArr[o + 7] = 0;
        fArr[o + 8] = 0; fArr[o + 9] = 0; fArr[o + 10] = 1; fArr[o + 11] = 0;
        fArr[o + 12] = 0; fArr[o + 13] = floorY; fArr[o + 14] = z; fArr[o + 15] = 1;
        // the kick flashes travel down the frames, nearest first
        const pulse = Math.max(0, 1 - Math.abs(ph * 6 - i * 0.6) * 0.8);
        const near = Math.min(1, (-z) / 1.2), far = 1 - Math.min(1, (-z) / TUNNEL_D) * 0.7;
        c.setHex(flowHex).multiplyScalar((0.18 + 0.7 * pulse + 0.3 * floorK) * near * far);
        fCol[i * 3] = c.r; fCol[i * 3 + 1] = c.g; fCol[i * 3 + 2] = c.b;
      }
      frames.instanceMatrix.needsUpdate = true; frames.instanceColor.needsUpdate = true;
    },
    launchZ: SPAWN_Z - 0.35,
    dispose() {
      for (const m of [box, frames, runway]) m.removeFromParent();
      frames.dispose(); boxGeo.dispose(); boxMat.dispose(); frameGeo.dispose(); frameMat.dispose(); runGeo.dispose(); runMat.dispose();
    },
  };
}

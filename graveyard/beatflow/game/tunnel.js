// Beat Flow's clean starry midnight horizon & glossy reflective floor:
// Minimal, uncluttered backdrop so rails, Beat-Pearls, drums, ribbons, and
// light reflections read with crystal clarity:
//   1. Deep starry night sky dome (1 draw call, stencilled behind the wall).
//   2. Smooth dark obsidian mirror floor with real-time analytical light
//      reflections from your hands & Beat-Pearl / drum bursts, expanding
//      impact ripples, and clean lanes that light up for Floor Drops.
//   3. Real-room runway & Hit Line (unclipped, subtle until Floor Drops).
// All in wall coordinates (x right, y up, z out of the wall); floor at floorY.
import { GLOW } from './clip.js';
import {
  Mesh, PlaneGeometry, SphereGeometry, ShaderMaterial, BackSide,
  Color, Vector3, Vector4,
} from '@iwsdk/core';
import { HIT_LINE, LANE, SPAWN_Z } from './logic.js';

const STAGE_D = 15.0;
// Floor lanes in the game's two hand colours (kept exported as RED/GREEN for compatibility)
export const RED = 0x00f0ff, GREEN = 0xff2bd6;

export function createTunnel(free, win, PW) {
  const TW = Math.max(PW + 2.8, 4.4);

  // Real-time analytical light slots:
  //   0 = Left hand live glow, 1 = Right hand live glow
  //   2 & 3 = Beat-Pearl pop / drum / clap / tail-finisher dynamic flashes
  const dynPos = [
    new Vector4(0, 0.5, 0.5, 0),
    new Vector4(0, 0.5, 0.5, 0),
    new Vector4(0, 0.5, -2, 0),
    new Vector4(0, 0.5, -2, 0),
  ];
  const dynCol = [
    new Color(0x00f0ff),
    new Color(0xff2bd6),
    new Color(0xffd34d),
    new Color(0xffffff),
  ];
  let flashCursor = 0;

  const setPalColor = (col, hex, scale = 0.42) => col.setRGB(
    (((hex >> 16) & 255) / 255) * scale,
    (((hex >> 8) & 255) / 255) * scale,
    ((hex & 255) / 255) * scale,
  );
  const tgtSkyTop = setPalColor(new Color(), 0x050819);
  const tgtSkyHor = setPalColor(new Color(), 0x161b48);
  const tgtFloorNear = setPalColor(new Color(), 0x070a1c);
  const tgtFloorFar = setPalColor(new Color(), 0x121942);

  const U = {
    uOff: { value: new Vector3() },
    uT: { value: 0 },
    uScroll: { value: 0 },
    uKick: { value: 0 },
    uLaneX: { value: 0 },
    uFloorK: { value: 0 },
    uWaveZ: { value: -99 },
    uWaveC: { value: new Color(1, 1, 1) },
    uPulseR: { value: -1 },
    uPulseC: { value: new Color(0x00f0ff) },
    uPulseK: { value: 0 },
    uFlowC: { value: new Color(0x8a7bff) },
    uSkyTop: { value: tgtSkyTop.clone() },
    uSkyHor: { value: tgtSkyHor.clone() },
    uFloorNear: { value: tgtFloorNear.clone() },
    uFloorFar: { value: tgtFloorFar.clone() },
    uHit: { value: HIT_LINE },
    uLane: { value: LANE },
    uRed: { value: new Color(RED) },
    uGreen: { value: new Color(GREEN) },
    uDynPos: { value: dynPos },
    uDynCol: { value: dynCol },
  };

  const FLOOR_COMMON = `
    uniform float uT, uScroll, uKick, uLaneX, uFloorK, uWaveZ, uPulseR, uPulseK, uHit, uLane;
    uniform vec3 uWaveC, uPulseC, uFlowC, uRed, uGreen;
    uniform vec4 uDynPos[4];
    uniform vec3 uDynCol[4];
    float line(float v, float w) { return smoothstep(w, 0.0, abs(v)); }

    vec3 lanes(vec3 p, float k) {
      float x = p.x - uLaneX;
      vec3 col = vec3(0.0);
      // High-contrast lane rails & center divider (subtle during hand play, vivid during Floor Drops)
      float outer = line(abs(x) - (uLane + 0.28), 0.026);
      float mid = line(x, 0.015) * 0.72;
      col += mix(uFlowC, vec3(1.0), 0.35 * uFloorK) * (outer + mid) * (0.18 + 0.30 * uKick + 1.15 * uFloorK) * k;
      float inL = step(abs(x + uLane), 0.27), inR = step(abs(x - uLane), 0.27);
      col += (uRed * inL + uGreen * inR) * (0.02 + 0.44 * uFloorK) * k;
      // Bright Floor Drop stepping cadence bars
      float cross = line(fract((p.z - uScroll * 0.9) / 0.9) - 0.5, 0.022);
      col += mix(uFlowC, vec3(1.0), 0.25 * uFloorK) * cross * (0.12 + 0.42 * uKick) * step(abs(x), uLane + 0.28) * (0.22 + 0.95 * uFloorK) * k;
      // Super Stomp / Jump wave racing back along floor
      float wv = line(p.z - uWaveZ, 0.45);
      col += uWaveC * wv * 1.95 * step(abs(x), uLane + 0.9);
      return col;
    }

    vec3 floorDynLights(vec3 p) {
      vec3 lit = vec3(0.0);
      vec3 viewD = normalize(vec3(uLaneX, 1.45, 1.35) - p);
      for (int i = 0; i < 4; i++) {
        float inten = uDynPos[i].w;
        if (inten > 0.005) {
          vec3 toL = uDynPos[i].xyz - p;
          float d2 = dot(toL, toL) + 0.16;
          vec3 lDir = toL * inversesqrt(d2);
          float att = inten / (1.0 + d2 * 0.42);
          // Glossy dark-mirror streak + soft diffuse pool
          vec3 halfV = normalize(lDir + viewD);
          float spec = pow(max(0.0, halfV.y), 24.0) * 1.6;
          float diff = max(0.0, lDir.y) * 0.5;
          lit += uDynCol[i] * att * (diff + spec);
        }
      }
      return lit;
    }`;

  // ---- 1. Clean Starry Midnight Sky Dome (1 draw call, stencilled behind glass) ----
  const skyGeo = new SphereGeometry(18.0, 28, 18);
  const skyMat = win.inWorld(new ShaderMaterial({
    uniforms: U,
    side: BackSide,
    depthWrite: true,
    toneMapped: false,
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform float uT;
      uniform vec3 uSkyTop, uSkyHor;
      varying vec3 vDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      void main() {
        vec3 d = normalize(vDir);
        float elev = clamp(d.y, -0.35, 1.0);

        // Clean deep starry sky gradient themed to the active song's concert palette
        vec3 col = mix(uSkyHor, uSkyTop, smoothstep(-0.04, 0.55, elev));

        // Crisp twinkling starfield above the horizon
        if (elev > 0.02) {
          float az = atan(d.x, -d.z);
          vec2 sg = vec2(az * 16.0, elev * 28.0);
          vec2 id = floor(sg);
          vec2 f = fract(sg) - 0.5;
          float rnd = hash21(id);
          if (rnd > 0.87) {
            float dist = length(f - (vec2(fract(rnd * 13.7), fract(rnd * 29.3)) - 0.5) * 0.55);
            float tw = 0.55 + 0.45 * sin(uT * (2.2 + rnd * 4.5) + rnd * 60.0);
            float star = smoothstep(0.15, 0.01, dist) * tw * smoothstep(0.02, 0.16, elev);
            col += vec3(0.88, 0.94, 1.0) * star * 0.78;
          }
        }

        gl_FragColor = vec4(col, 1.0);
      }`,
  }));
  const sky = new Mesh(skyGeo, skyMat);
  sky.renderOrder = -85;
  sky.frustumCulled = false;
  free.add(sky);

  // ---- 2. Smooth Dark Reflective Mirror Floor (1 draw call, stencilled behind glass) ----
  const stageW = Math.max(TW * 3.0, 14.0);
  const stageGeo = new PlaneGeometry(stageW, STAGE_D).rotateX(-Math.PI / 2).translate(0, 0, -STAGE_D / 2);
  const stageMat = win.inWorld(new ShaderMaterial({
    uniforms: U,
    depthWrite: true,
    toneMapped: false,
    vertexShader: `
      uniform vec3 uOff;
      varying vec3 vP;
      void main() {
        vP = position + uOff;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `${FLOOR_COMMON}
      uniform vec3 uSkyHor, uFloorNear, uFloorFar;
      varying vec3 vP;
      void main() {
        float depth = max(0.0, -vP.z);
        float radial = length(vec2(vP.x - uLaneX, vP.z - 0.8));

        // Clean dark reflective obsidian surface tinted by the song's concert palette
        vec3 col = mix(uFloorNear, uFloorFar, smoothstep(0.0, 12.0, depth));

        // Subtle central runway lanes (mainly visible during Floor Drops)
        col += lanes(vP, 0.9);

        // Soft expanding soundwave ripple triggered by Beat-Pearl pops & drum hits
        if (uPulseK > 0.01) {
          float rp = line(radial - uPulseR, 0.30);
          col += uPulseC * rp * uPulseK * 1.15;
        }

        // Real-time analytical reflections from your hands & Beat-Pearl / drum bursts
        col += floorDynLights(vP);

        // Smooth blend into the distant concert horizon
        float fog = smoothstep(6.0, ${STAGE_D.toFixed(1)}, depth);
        col = mix(col, uSkyHor, fog * 0.95);

        gl_FragColor = vec4(col, 1.0);
      }`,
  }));
  const stage = new Mesh(stageGeo, stageMat);
  stage.renderOrder = -80;
  stage.frustumCulled = false;
  free.add(stage);

  // ---- 3. Real-room runway & Player-Anchored Hit Line (passthrough-bright during Floor Drops) ----
  const runLen = 2.45;
  const runGeo = new PlaneGeometry(2.4, runLen).rotateX(-Math.PI / 2).translate(0, 0, runLen / 2);
  const runMat = new ShaderMaterial({
    uniforms: U,
    transparent: true, ...GLOW, depthWrite: false,
    vertexShader: `
      uniform vec3 uOff;
      varying vec3 vP;
      void main() {
        vP = position + uOff;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `${FLOOR_COMMON}
      varying vec3 vP;
      void main() {
        float x = vP.x - uLaneX;
        vec3 col = lanes(vP, 0.35 + 1.15 * uFloorK);
        // Blazing white-gold Hit Line directly across the player's standing feet!
        float hit = line(vP.z - uHit, 0.055) * step(abs(x), uLane + 0.36);
        col += vec3(1.0, 0.96, 0.82) * hit * (0.3 + 0.55 * uKick + 1.55 * uFloorK);
        // Bright lane-colored glow band around the Hit Line so Left/Right targets pop on real carpet/wood
        float zone = line(vP.z - uHit, 0.24) * uFloorK;
        float zL = step(abs(x + uLane), 0.27), zR = step(abs(x - uLane), 0.27);
        col += (uRed * zL + uGreen * zR) * zone * (0.55 + 0.35 * uKick);
        col += floorDynLights(vP) * 0.32;
        col *= 1.0 - smoothstep(uHit + 0.26, uHit + 0.56, vP.z);
        gl_FragColor = vec4(col, clamp(max(col.r, max(col.g, col.b)), 0.0, 1.0));
      }`,
  });
  const runway = new Mesh(runGeo, runMat);
  runway.renderOrder = 2;
  runway.frustumCulled = false;
  free.add(runway);

  let wave = -1;
  let pulseAge = -1;

  return {
    setPalette(pal) {
      if (!pal) return;
      if (typeof pal.skyTop === 'number') setPalColor(tgtSkyTop, pal.skyTop);
      if (typeof pal.skyHorizon === 'number') setPalColor(tgtSkyHor, pal.skyHorizon);
      if (typeof pal.floorNear === 'number') setPalColor(tgtFloorNear, pal.floorNear);
      if (typeof pal.floorFar === 'number') setPalColor(tgtFloorFar, pal.floorFar);
    },
    wave(hex) {
      wave = 0;
      U.uWaveC.value.setHex(hex);
    },
    ripple(hex, strength = 1.0) {
      pulseAge = 0;
      U.uPulseC.value.setHex(hex);
      U.uPulseK.value = Math.min(1.4, strength);
    },
    flash(x, y, z, hex, intensity = 1.8) {
      const slot = 2 + (flashCursor & 1);
      flashCursor++;
      dynPos[slot].set(x, y, z, intensity);
      dynCol[slot].setHex(hex);
    },
    setHandLight(side, x, y, z, hex, intensity) {
      const slot = side === 'left' ? 0 : 1;
      dynPos[slot].set(x, y, z, intensity);
      dynCol[slot].setHex(hex);
    },
    update(dt, floorY, beat, kick, laneX, floorK, flowHex, hitDepth = HIT_LINE) {
      U.uOff.value.set(0, floorY, 0);
      sky.position.set(laneX, floorY + 1.2, -1.5);
      stage.position.set(0, floorY, 0);
      runway.position.set(0, floorY + 0.003, 0);

      const pLerp = 1 - Math.exp(-dt * 4.5);
      U.uSkyTop.value.lerp(tgtSkyTop, pLerp);
      U.uSkyHor.value.lerp(tgtSkyHor, pLerp);
      U.uFloorNear.value.lerp(tgtFloorNear, pLerp);
      U.uFloorFar.value.lerp(tgtFloorFar, pLerp);

      U.uT.value += dt;
      U.uScroll.value = beat;
      U.uKick.value = kick;
      U.uLaneX.value = laneX;
      U.uFloorK.value = floorK;
      U.uHit.value = hitDepth;
      U.uFlowC.value.setHex(flowHex);

      if (wave >= 0) {
        wave += dt;
        U.uWaveZ.value = HIT_LINE - wave * 14;
        if (U.uWaveZ.value < -STAGE_D) { wave = -1; U.uWaveZ.value = -99; }
      }
      if (pulseAge >= 0) {
        pulseAge += dt;
        U.uPulseR.value = 0.6 + pulseAge * 13.5;
        U.uPulseK.value *= Math.exp(-dt * 2.8);
        if (U.uPulseR.value > STAGE_D + 2 || U.uPulseK.value < 0.015) {
          pulseAge = -1;
          U.uPulseK.value = 0;
        }
      }
      const fDecay = Math.exp(-dt * 7.5);
      dynPos[2].w *= fDecay;
      dynPos[3].w *= fDecay;
    },
    launchZ: SPAWN_Z - 0.35,
    dispose() {
      for (const m of [sky, stage, runway]) m.removeFromParent();
      skyGeo.dispose(); skyMat.dispose();
      stageGeo.dispose(); stageMat.dispose();
      runGeo.dispose(); runMat.dispose();
    },
  };
}

// Beach Catch: the beach ball, the player's hands, and the little bursts of light.
//
// The ball lives in the room group (`free`) for its whole life, in the cove too, so it moves
// between the worlds with no swap and no pop. One draw call: its shader discards a fragment that
// is behind the wall (wall-local z < 0) and that the eye does not see THROUGH the frame's opening
// (the ray from the camera to the fragment crosses the wall plane outside the opening). So behind
// the wall it shows only through the window, from any angle, and straddling the wall plane it is
// cut cleanly. The same clip is used by the spark pool, so sparks work on both sides.
// Look: six vibrant panels with white caps (per-face colours, crisp seams), soft vinyl
// highlight and a Fresnel rim; no transmission.
// Hands: palms come from the play system's hand shape (SDK joint poses); a ~45 ms weighted
// velocity window per palm, 200 ms tracking-loss grace. Controllers work too (grip point).
// Nothing allocates per frame.
import {
  Mesh, InstancedMesh, Object3D, SphereGeometry, PlaneGeometry, BufferAttribute,
  InstancedBufferAttribute, ShaderMaterial, MeshBasicMaterial, Vector3, Vector4, Matrix4, Color,
  CustomBlending, OneFactor, AddEquation, DynamicDrawUsage,
} from '@iwsdk/core';
import { BALL_R, palmVelocity } from './logic.js';
import { shadowTexture } from './environment.js';

// tropical stripe palettes (6 panels), cycled every 3 rally passes
export const PALETTES = [
  [0xff4f5e, 0xffffff, 0x2f8cff, 0xffd23f, 0xffffff, 0x2ed47a],
  [0xff8a1f, 0x19c3c9, 0xff5fa2, 0xfff06b, 0x7b5cff, 0x2ed47a],
  [0xff3d81, 0xffd23f, 0x00b8ff, 0xff7a1a, 0x9be15d, 0xb565ff],
  [0x00c2a8, 0xffffff, 0xff6b3d, 0x0091ff, 0xffffff, 0xffc93c],
  [0xe63946, 0xf1faee, 0x1d9bf0, 0xffbe0b, 0xf1faee, 0x8338ec],
];

const CLIP_PARS = /* glsl */`
  uniform mat4 uWallInv; uniform vec4 uWin; // world -> wall; opening centre xy, half size
  bool behindWall(vec3 w) {
    vec3 lp = (uWallInv * vec4(w, 1.0)).xyz;
    if (lp.z >= 0.0) return false;
    vec3 lc = (uWallInv * vec4(cameraPosition, 1.0)).xyz;
    if (lc.z <= 0.0) return true;
    float t = lc.z / (lc.z - lp.z);
    vec2 hit = lc.xy + (lp.xy - lc.xy) * t;
    return abs(hit.x - uWin.x) > uWin.z || abs(hit.y - uWin.y) > uWin.w;
  }
`;

export function createBallAndHands({ free, opening, floorY }) {
  const own = [];
  const keep = x => { own.push(x); return x; };
  const clip = {
    uWallInv: { value: new Matrix4() },
    uWin: { value: new Vector4((opening.x0 + opening.x1) / 2, (opening.y0 + opening.y1) / 2, (opening.x1 - opening.x0) / 2, (opening.y1 - opening.y0) / 2) },
  };

  // ---------- the ball ----------
  const geo = keep(new SphereGeometry(BALL_R, 30, 15).toNonIndexed());
  const P = geo.attributes.position;
  const colors = new Float32Array(P.count * 3);
  geo.setAttribute('aCol', new BufferAttribute(colors, 3)); // BufferAttribute keeps this array (Float32BufferAttribute would copy it)
  // panel of each triangle (from its centroid): 0..5 stripes, 6 = cap
  const panel = new Uint8Array(P.count / 3);
  for (let t = 0; t < panel.length; t++) {
    let cx = 0, cy = 0, cz = 0;
    for (let k = 0; k < 3; k++) { cx += P.getX(t * 3 + k); cy += P.getY(t * 3 + k); cz += P.getZ(t * 3 + k); }
    const lat = cy / 3 / BALL_R;
    const lon = Math.atan2(cz, cx) / (Math.PI * 2) + 0.5;
    panel[t] = Math.abs(lat) > 0.9 ? 6 : Math.floor(lon * 6) % 6;
  }
  const tmpC = new Color();
  function paint(pal) {
    for (let t = 0; t < panel.length; t++) {
      tmpC.set(panel[t] === 6 ? 0xffffff : pal[panel[t]]);
      tmpC.convertSRGBToLinear();
      for (let k = 0; k < 3; k++) { const o = (t * 3 + k) * 3; colors[o] = tmpC.r; colors[o + 1] = tmpC.g; colors[o + 2] = tmpC.b; }
    }
    geo.attributes.aCol.needsUpdate = true;
  }
  const ballMat = keep(new ShaderMaterial({
    uniforms: { ...clip, uKey: { value: new Vector3(0.3, 1, 0.5).normalize() }, uGlow: { value: 0 }, uGlowCol: { value: new Color(1, 0.85, 0.5) } },
    vertexShader: /* glsl */`
      attribute vec3 aCol;
      varying vec3 vCol; varying vec3 vN; varying vec3 vW;
      void main() {
        vCol = aCol;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }
    `,
    fragmentShader: /* glsl */`
      ${CLIP_PARS}
      uniform vec3 uKey; uniform float uGlow; uniform vec3 uGlowCol;
      varying vec3 vCol; varying vec3 vN; varying vec3 vW;
      void main() {
        if (behindWall(vW)) discard;
        vec3 N = normalize(vN), V = normalize(cameraPosition - vW);
        float d = max(dot(N, uKey), 0.0);
        vec3 col = vCol * (0.48 + 0.62 * d);
        float spec = pow(max(dot(reflect(-uKey, N), V), 0.0), 28.0);
        float fres = pow(1.0 - max(dot(N, V), 0.0), 3.0);
        col += vec3(1.0) * spec * 0.45 + vec3(0.9, 0.95, 1.0) * fres * 0.35 + uGlowCol * uGlow * (0.35 + fres);
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }
    `,
  }));
  const ball = new Mesh(geo, ballMat);
  ball.frustumCulled = false;
  free.add(ball);
  let palette = 0;
  paint(PALETTES[0]);

  // ---------- room floor shadow under the ball ----------
  const shGeo = keep(new PlaneGeometry(1, 1)); shGeo.rotateX(-Math.PI / 2);
  const shMat = keep(new MeshBasicMaterial({ map: keep(shadowTexture()), transparent: true, depthWrite: false }));
  const floorShadow = new Mesh(shGeo, shMat);
  floorShadow.renderOrder = 2;
  free.add(floorShadow);

  // ---------- spark pool: dots and air rings, camera-facing, alpha-safe additive ----------
  const FX = 72;
  const fxGeo = keep(new PlaneGeometry(1, 1));
  const fxCol = new InstancedBufferAttribute(new Float32Array(FX * 4), 4); fxCol.setUsage(DynamicDrawUsage);
  fxGeo.setAttribute('aFx', fxCol);
  const fxMat = keep(new ShaderMaterial({
    uniforms: { ...clip },
    vertexShader: /* glsl */`
      attribute vec4 aFx; varying vec4 vFx; varying vec2 vUv; varying vec3 vW;
      void main() {
        vFx = aFx; vUv = uv;
        vec4 c = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        vW = c.xyz;
        vec4 v = viewMatrix * c;
        v.xy += position.xy * length(instanceMatrix[0].xyz);
        gl_Position = projectionMatrix * v;
      }
    `,
    fragmentShader: /* glsl */`
      ${CLIP_PARS}
      varying vec4 vFx; varying vec2 vUv; varying vec3 vW;
      void main() {
        if (behindWall(vW)) discard;
        float d = length(vUv - 0.5) * 2.0;
        float dotK = pow(max(0.0, 1.0 - d), 2.0);
        float ringK = smoothstep(0.12, 0.0, abs(d - 0.82));
        float ring = step(1.5, vFx.a);            // a = brightness (0..1) + 2 for a ring
        float k = mix(dotK, ringK, ring) * (vFx.a - ring * 2.0);
        gl_FragColor = vec4(vFx.rgb * k, k);
      }
    `,
    transparent: true, depthWrite: false, blending: CustomBlending,
    blendSrc: OneFactor, blendDst: OneFactor, blendEquation: AddEquation,
    blendSrcAlpha: OneFactor, blendDstAlpha: OneFactor,
  }));
  const fx = new InstancedMesh(fxGeo, fxMat, FX);
  fx.frustumCulled = false; fx.renderOrder = 10;
  free.add(fx);
  const fxs = Array.from({ length: FX }, () => ({ life: 0, max: 1, ring: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: 0, s1: 0, r: 1, g: 1, b: 1 }));
  let fxNext = 0;
  const tmpO = new Object3D();
  tmpO.scale.setScalar(0); tmpO.updateMatrix();
  for (let i = 0; i < FX; i++) fx.setMatrixAt(i, tmpO.matrix);
  function spawn(ring, p, v, s0, s1, life, color) {
    const f = fxs[fxNext]; fxNext = (fxNext + 1) % FX;
    f.ring = ring; f.x = p.x; f.y = p.y; f.z = p.z; f.vx = v.x; f.vy = v.y; f.vz = v.z;
    f.s = s0; f.s1 = s1; f.life = f.max = life;
    tmpC.set(color); f.r = tmpC.r; f.g = tmpC.g; f.b = tmpC.b;
  }
  const vZero = { x: 0, y: 0, z: 0 }, vTmp = { x: 0, y: 0, z: 0 };
  const sparks = {
    ring(p, color = 0xffffff, size = 0.5, life = 0.45) { spawn(true, p, vZero, size * 0.25, size, life, color); },
    burst(p, n = 12, colors = [0xffd23f, 0xffffff], speed = 1.6, life = 0.6) {
      for (let i = 0; i < n; i++) {
        const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, r = Math.sqrt(1 - u * u);
        const sp = speed * (0.5 + Math.random() * 0.6);
        vTmp.x = r * Math.cos(a) * sp; vTmp.y = u * sp + speed * 0.3; vTmp.z = r * Math.sin(a) * sp;
        spawn(false, p, vTmp, 0.05 + Math.random() * 0.04, 0.01, life * (0.6 + Math.random() * 0.5), colors[i % colors.length]);
      }
    },
  };

  // ---------- hands ----------
  const SIDES = ['left', 'right'];
  const palms = SIDES.map(id => ({
    id, ok: false, lost: 0, hand: false, p: new Vector3(), prev: new Vector3(), v: new Vector3(), speed: 0,
    samples: Array.from({ length: 10 }, () => ({ t: -1, x: 0, y: 0, z: 0 })), si: 0, grip: false, gripStart: false, curl: 0,
    buzz: null,
  }));
  const pv = { x: 0, y: 0, z: 0 };
  function readHands(hands, time, dt) {
    for (const pm of palms) {
      let h = null;
      for (let i = 0; i < hands.length; i++) if (hands[i].id === pm.id) { h = hands[i]; break; }
      if (!h) {
        // tracking-loss grace: hold the last pose for 200 ms
        if (pm.ok) { pm.lost += dt; if (pm.lost > 0.2) { pm.ok = false; pm.speed = 0; pm.v.set(0, 0, 0); } }
        continue;
      }
      pm.prev.copy(pm.ok ? pm.p : pm.p.set(h.x, h.y, h.z));
      const s = h.shape?.palm;
      if (s) pm.p.set(s.x, s.y, s.z); else pm.p.set(h.x, h.y, h.z);
      pm.ok = true; pm.lost = 0; pm.hand = !!h.hand; pm.curl = h.shape?.curl ?? 0;
      pm.gripStart = !!h.start; pm.grip = !!h.active; pm.buzz = h.buzz;
      const sm = pm.samples[pm.si]; pm.si = (pm.si + 1) % pm.samples.length;
      sm.t = time; sm.x = pm.p.x; sm.y = pm.p.y; sm.z = pm.p.z;
      palmVelocity(pm.samples, pm.samples.length, time, 0.045, pv);
      // weighted: lean on the fresh window, smooth a little against tracking noise
      pm.v.x += (pv.x - pm.v.x) * 0.7; pm.v.y += (pv.y - pm.v.y) * 0.7; pm.v.z += (pv.z - pm.v.z) * 0.7;
      pm.speed = pm.v.length();
    }
  }

  // ball look
  let glow = 0;
  const spinAxis = new Vector3(1, 0, 0);
  return {
    ball, palms, sparks,
    get palette() { return palette; },
    nextPalette() { palette = (palette + 1) % PALETTES.length; paint(PALETTES[palette]); },
    ballColor() { return PALETTES[palette][0]; },
    pulse(k = 1) { glow = Math.max(glow, k); },
    readHands,
    // per frame: wall matrix for the clip, key light, ball visuals, sparks
    update(dt, { wallMatrix, wallQuat, pos, vel, spin, visible, inRoom }) {
      clip.uWallInv.value.copy(wallMatrix).invert();
      ballMat.uniforms.uKey.value.set(0.3, 1, 0.5).normalize().applyQuaternion(wallQuat);
      ball.visible = visible;
      ball.position.copy(pos);
      if (spin > 0 && vel) {
        spinAxis.set(-vel.z, 0, vel.x);
        const l = spinAxis.length();
        if (l > 1e-3) ball.rotateOnWorldAxis(spinAxis.multiplyScalar(1 / l), spin * dt);
      }
      glow = Math.max(0, glow - dt * 2.2);
      ballMat.uniforms.uGlow.value = glow;
      // floor shadow (room only)
      const h = pos.y - floorY;
      floorShadow.visible = visible && inRoom && pos.z > 0.08 && h < 2.6;
      if (floorShadow.visible) {
        const k = Math.max(0.25, 1 - h / 2.6);
        floorShadow.position.set(pos.x, floorY + 0.004, pos.z);
        floorShadow.scale.setScalar(BALL_R * 3.2 * k);
        shMat.opacity = k;
      }
      // sparks
      let any = false;
      for (let i = 0; i < FX; i++) {
        const f = fxs[i];
        if (f.life <= 0) continue;
        any = true;
        f.life -= dt;
        const a = Math.max(0, f.life / f.max);
        if (!f.ring) { f.vy -= 2.2 * dt; f.vx *= 0.96; f.vz *= 0.96; }
        f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt;
        tmpO.position.set(f.x, f.y, f.z);
        tmpO.scale.setScalar(f.life > 0 ? f.s1 + (f.s - f.s1) * (f.ring ? 1 - a : a) + 1e-4 : 0);
        if (f.ring) tmpO.scale.setScalar(f.s1 * (1 - a * 0.75) + 1e-4);
        tmpO.updateMatrix();
        fx.setMatrixAt(i, tmpO.matrix);
        fxCol.setXYZW(i, f.r, f.g, f.b, Math.min(1, a * 1.3) + (f.ring ? 2 : 0));
      }
      if (any) { fx.instanceMatrix.needsUpdate = true; fxCol.needsUpdate = true; }
    },
    dispose() {
      for (const o of own) o.dispose?.();
      ball.removeFromParent(); fx.removeFromParent(); floorShadow.removeFromParent();
    },
  };
}

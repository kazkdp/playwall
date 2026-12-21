import {
  Color, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, Object3D,
  PlaneGeometry, ShaderMaterial,
} from '@iwsdk/core';
import { across, clip, output } from './art.js';
import { clamp, FISH, HALF, NEAR, R, resting } from './rink.js';

// All contact shadows, diffuse reflections, snow tracks and puffs share
// one dynamic batch. Depth-test against the rink, never write over hands.
export function tracks(rink) {
  const capacity = 288;
  const geometry = new PlaneGeometry(2, 2);
  const fade = new InstancedBufferAttribute(new Float32Array(capacity), 1).setUsage(DynamicDrawUsage);
  geometry.setAttribute('fade', fade);
  const pair = across(rink, () => {
    const mesh = new InstancedMesh(geometry, new ShaderMaterial({
      transparent: true, depthWrite: false,
      vertexShader: `
        attribute float fade;
        varying float depth;
        varying vec2 st;
        varying vec4 rgba;
        void main() {
          vec4 local = instanceMatrix * vec4(position,1.);
          depth = -local.z; st = uv * 2. - 1.;
          rgba = vec4(instanceColor,fade);
          gl_Position = projectionMatrix * modelViewMatrix * local;
        }`,
      fragmentShader: clip + `
        varying vec2 st;
        varying vec4 rgba;
        void main(){
          cut();
          if (rgba.a < 0.) {
            // Mirrored round-ended strokes make a white-edged ice chevron.
            vec2 p = vec2(2.*abs(st.x), st.y - .40);
            vec2 v = vec2(1.46, -.78);
            float d = length(p - v * clamp(dot(p,v)/dot(v,v),0.,1.));
            vec3 col = mix(rgba.rgb,vec3(1.),smoothstep(.22,.32,d));
            gl_FragColor = vec4(col, -rgba.a * (1.-smoothstep(.37,.47,d)));
          } else {
            float alpha = max(0., 1.-dot(st,st));
            gl_FragColor = vec4(rgba.rgb, rgba.a * alpha * alpha);
          }
          ${output}
        }`,
    }), capacity);
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.setColorAt(0, new Color());
    return mesh;
  }, 1);
  const tmp = new Object3D(), col = new Color();
  let n = 0, cursor = 0;
  const marks = Array.from({ length: 220 }, () => ({ life: 0 }));
  function stamp(x, s, y, rx, rs, color, opacity, yaw = 0, up = false) {
    tmp.position.set(x, y, -s);
    tmp.rotation.set(up ? 0 : -Math.PI / 2, -yaw, 0, 'YXZ');
    tmp.scale.set(rx, rs, 1); tmp.updateMatrix();
    col.set(color);
    for (const m of pair) { m.setColorAt(n, col); m.setMatrixAt(n, tmp.matrix); }
    fade.setX(n++, opacity);
  }
  function spray(x, s, gold = false) {
    const count = gold ? 42 : 13;
    for (let i = 0; i < count; i++) {
      const a = i * 2.4, v = Math.random() * (gold ? .55 : .37);
      Object.assign(marks[cursor++ % marks.length], {
        x, s, y: .073, vx: v * Math.cos(a), vs: v * Math.sin(a), vy: (gold ? 1.42 : .42) + Math.random() * .52,
        life: gold ? 1.55 : .56, color: gold ? (i % 3 ? 0xffd138 : 0xfffcdb) : 0xffffff,
        radius: gold ? .024 : .014,
      });
    }
  }
  let trackTime = 0;
  function update(state, actors, dt, clock) {
    n = 0;
    trackTime -= dt;
    for (const [id, a] of actors.entries()) {
      const alpha = clamp(1 - a.y * 4);
      stamp(a.x, a.s, .002, .128, .135, 0x162d52, .52 * alpha);
      if (Math.abs(a.x) < HALF) {
        stamp(a.x, a.s - .044, .002, .103, .16, id < 3 ? 0x0046cc : 0xcf1642, .29 * alpha);
      }
    }
    if (trackTime <= 0 && state.phase === 'slide') {
      trackTime = .022;
      for (const b of state.board) if (!resting(b)) {
        const m = marks[cursor++ % marks.length];
        m.x = b.x; m.s = b.s; m.life = .87; m.y = 0; m.yaw = Math.atan2(b.vx, b.vs);
      }
    }
    for (const m of marks) {
      if (m.life <= 0) continue;
      m.life -= dt;
      if (m.y === 0) {
        stamp(m.x, m.s, .001, .065, .09, 0xebffff, clamp(m.life) * .39, m.yaw);
      } else {
        m.x += m.vx * dt; m.s += m.vs * dt; m.y += m.vy * dt; m.vy -= 2.7 * dt;
        if (m.y < .006) { m.life = 0; continue; }
        stamp(m.x, m.s, m.y, m.radius, m.radius, m.color, clamp(m.life * 5), 0, true);
      }
    }
    if (!state.winners.length) {
      const glint = Math.max(0, Math.cos(clock * 2.7)) ** 8;
      stamp(.039, FISH, .022, .048, .008, 0xfff4a9, glint, 0, true);
      stamp(.039, FISH, .022, .008, .066, 0xfffdc7, glint, 0, true);
    }
    if (state.phase === 'ready') {
      const a = state.active, theta = state.preview?.angle ?? 0;
      const reach = state.preview?.push ?? 0;
      if (!state.committed) {
        // Move the cue out from under the hand on contact. The dotted
        // path only appears when stopping will actually launch the bird.
        const behind = state.start.s - NEAR > .20;
        for (let i = 0; i < 2; i++) {
          if (state.armed) {
            const x = a.x + (i ? .198 : -.198);
            if (Math.abs(x) < HALF - .052) {
              const s = a.s + .034 - .042 * Math.cos(clock * 8);
              stamp(x, s, .013, .055, .026, 0x0088c9, -.98);
            }
          } else {
            const wave = (1 - Math.cos(clock * 6 - i * 1.4)) * .5;
            const s = state.start.s + (behind ? -.165 : .147) + .041 * i + .011 * wave;
            stamp(state.start.x, s, .013, .055, .024, 0x0753bd, -(.52 + .48 * wave));
          }
        }
      }
      let x = a.x, s = a.s, dx = .058 * Math.sin(theta), ds = .058 * Math.cos(theta);
      const dots = state.committed ? 11 + Math.floor(reach * 46) : 0;
      for (let i = 0; i < dots; i++) {
        x += dx; s += ds;
        if (Math.abs(x) > HALF - R) {
          x = Math.sign(x) * 2 * (HALF - R) - x; dx *= -.81;
        }
        if (state.board.some(b => Math.hypot(b.x - x, b.s - s) < 2 * R)) break;
        if (i < 2) continue;
        const light = .54 + .44 * Math.sin(i * .72 - 6 * clock);
        stamp(x, s, .003, .021, .036, 0x1e699b, .82, theta);
        stamp(x, s, .004, .016, .027, 0xfaffff, .48 + .52 * light, theta);
      }
    }
    fade.needsUpdate = true;
    for (const m of pair) {
      m.count = n; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true;
    }
  }
  return { update, spray, dispose() { for (const m of pair) m.dispose(); } };
}

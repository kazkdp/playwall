import {
  Color, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, Object3D,
  PlaneGeometry, ShaderMaterial,
} from '@iwsdk/core';
import { across, clip, output } from './art.js';
import { clamp, FISH, HALF, R, resting } from './rink.js';

// All contact shadows, diffuse reflections, snow tracks and puffs share
// one dynamic batch. Depth-test against the rink, never write over hands.
export function tracks(rink) {
  const capacity = 280;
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
          float alpha = max(0., 1.-dot(st,st));
          gl_FragColor = vec4(rgba.rgb, rgba.a * alpha * alpha);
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
    if (state.phase === 'ready' || state.phase === 'think') {
      const a = state.active, theta = state.preview?.angle ?? 0;
      const bright = state.armed || state.phase === 'think';
      const reach = state.preview?.push ?? 0;
      if (state.phase === 'ready' && !reach) {
        // A travelling pair of snow prints comes up to the waiting feet.
        for (const side of [-1, 1]) {
          stamp(a.x + side * .018, a.s - .17 + .066 * (clock % 1), .003,
            .025, .045, 0xffffff, state.armed ? .98 : .58);
        }
      }
      let x = a.x, s = a.s, dx = .058 * Math.sin(theta), ds = .058 * Math.cos(theta);
      for (let i = 0; i < 10 + Math.floor(reach * 46); i++) {
        x += dx; s += ds;
        if (Math.abs(x) > HALF - R) {
          x = Math.sign(x) * 2 * (HALF - R) - x; dx *= -.81;
        }
        if (state.board.some(b => Math.hypot(b.x - x, b.s - s) < 2 * R)) break;
        if (i < 2) continue;
        const light = .54 + .44 * Math.sin(i * .72 - 6 * clock);
        stamp(x, s, .003, .021, .036, 0x1e699b, bright ? .72 : .58 * light, theta);
        if (bright) stamp(x, s, .004, .016, .027, 0xfaffff, .48 + .52 * light, theta);
      }
    }
    fade.needsUpdate = true;
    for (const m of pair) {
      m.count = n; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true;
    }
  }
  return { update, spray, dispose() { for (const m of pair) m.dispose(); } };
}

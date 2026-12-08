// Floor is Lava: the basalt stepping stones and obsidian rafts, three
// instanced meshes for all of them (tops, pillars down into the magma, and a
// glowing rim that tells what a stone is doing):
//   slate-green rim = solid; amber, pulsing, trembling = cracking (sinks
//   after CRACK_T); cyan = a crystal waits above it; gold = a raft.
// Everything sits in the floor group (y = 0 is the real floor) and only draws
// inside the pit (stencil bit, chasm.js), so a stone rising out of the magma
// never shows through the real floor.
import {
  InstancedMesh, CylinderGeometry, RingGeometry, MeshStandardMaterial, MeshBasicMaterial, ShaderMaterial, AdditiveBlending, DoubleSide,
  Matrix4, Vector3, Quaternion, Color,
} from '@iwsdk/core';
import { canvasTex } from '../kit.js';
import { inPit, ORDER, PIT_DEPTH } from './chasm.js';

export const TOP_Y = 0.015;
const C = {
  solid: new Color(0x6fb08a), crack: new Color(0xff8a1c), crystal: new Color(0x5ef3ff), gold: new Color(0xffd24a),
  raft: new Color(0xffb347), rescue: new Color(0xb6ffb0),
};

function basaltTexture() {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#4a4744'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { const v = 50 + Math.random() * 50 | 0; g.fillStyle = `rgba(${v},${v - 4},${v - 6},.5)`; g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 4, 2 + Math.random() * 4); }
    // moss specks and soft lichen
    for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(${90 + Math.random() * 40 | 0},${130 + Math.random() * 40 | 0},80,.35)`; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 2 + Math.random() * 7, 0, 7); g.fill(); }
    // cracks
    g.strokeStyle = 'rgba(20,16,16,.8)'; g.lineWidth = 2;
    for (let i = 0; i < 7; i++) { let x = Math.random() * w, y = Math.random() * h; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (Math.random() - 0.5) * 60; y += (Math.random() - 0.5) * 60; g.lineTo(x, y); } g.stroke(); }
  });
}

export function createStoneMeshes(parent, max = 28) {
  // top: a chunky octagon slab, a little bevelled, its top at TOP_Y
  const topGeo = new CylinderGeometry(0.95, 1.0, 0.06, 8, 1);
  topGeo.translate(0, TOP_Y - 0.03, 0);
  const topTex = basaltTexture();
  const topMat = new MeshStandardMaterial({ map: topTex, roughness: 0.92, metalness: 0, color: 0xffffff });
  const tops = new InstancedMesh(topGeo, inPit(topMat), max);
  // pillar: jagged basalt column into the magma, glowing hotter as it goes down
  const pilGeo = new CylinderGeometry(0.97, 0.6, PIT_DEPTH + 0.1, 8, 6, true);
  pilGeo.translate(0, -0.03 - (PIT_DEPTH + 0.1) / 2, 0);
  const pp = pilGeo.attributes.position;
  for (let i = 0; i < pp.count; i++) {
    const y = pp.getY(i), a = Math.atan2(pp.getZ(i), pp.getX(i)), k = 1 + 0.08 * Math.sin(a * 3 + y * 7) + 0.05 * Math.sin(y * 13 + a);
    if (y < -0.05) { pp.setX(i, pp.getX(i) * k); pp.setZ(i, pp.getZ(i) * k); }
  }
  pilGeo.computeVertexNormals();
  // dark basalt lit from below by the magma (a small shader: the depth glow and facet shading)
  const pilMat = new ShaderMaterial({
    uniforms: { uDepth: { value: PIT_DEPTH } },
    vertexShader: `uniform float uDepth; varying float vH; varying float vS; varying vec3 vP;
      void main() {
        vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        vec3 n = normalize(normalMatrix * mat3(instanceMatrix) * normal);
        vS = 0.45 + 0.55 * abs(dot(n, normalize(-mv.xyz)));
        vH = clamp(-position.y / uDepth, 0.0, 1.0); vP = position;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `varying float vH; varying float vS; varying vec3 vP;
      void main() {
        float band = 0.85 + 0.15 * sin(vP.y * 40.0 + atan(vP.z, vP.x) * 3.0);
        vec3 rock = vec3(0.075, 0.062, 0.066) * vS * band;
        vec3 glow = vec3(1.0, 0.36, 0.06) * pow(vH, 3.0) * 1.3 + vec3(0.5, 0.12, 0.02) * pow(vH, 1.5) * 0.25;
        gl_FragColor = vec4(rock + glow, 1.0);
      }`,
  });
  const pillars = new InstancedMesh(pilGeo, inPit(pilMat), max);
  // rim glow on the top's edge
  const ringGeo = new RingGeometry(0.82, 1.0, 8, 1); ringGeo.rotateX(-Math.PI / 2); ringGeo.rotateY(Math.PI / 8); ringGeo.translate(0, TOP_Y + 0.002, 0);
  const ringMat = new MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, toneMapped: false });
  const rings = new InstancedMesh(ringGeo, inPit(ringMat), max);
  for (const m of [tops, pillars, rings]) { m.frustumCulled = false; m.count = 0; parent.add(m); }
  tops.renderOrder = pillars.renderOrder = ORDER.pit + 1; rings.renderOrder = 4;
  // per-instance colour buffers exist from the start
  const white = new Color(1, 1, 1);
  for (let i = 0; i < max; i++) { tops.setColorAt(i, white); rings.setColorAt(i, white); }

  const _m = new Matrix4(), _q = new Quaternion(), _p = new Vector3(), _s = new Vector3(), _c = new Color(), _up = new Vector3(0, 1, 0);
  let n = 0;
  return {
    begin() { n = 0; },
    // s: {x, z, r, y (offset down while rising/sinking), spin, state, role, crystal, tremble, glow}
    draw(s, t) {
      if (n >= max) return;
      const tr = s.tremble ? s.tremble * 0.008 : 0;
      _p.set(s.x + Math.sin(t * 47 + s.r * 90) * tr, s.y, s.z + Math.cos(t * 41 + s.r * 70) * tr);
      _q.setFromAxisAngle(_up, s.spin ?? 0);
      _s.set(s.r, 1, s.r); tops.setMatrixAt(n, _m.compose(_p, _q, _s)); pillars.setMatrixAt(n, _m);
      rings.setMatrixAt(n, _m);
      // colours
      let rim = C.solid, k = 0.55;
      if (s.state === 'crack') { rim = C.crack; k = 0.6 + 0.4 * Math.sin(t * (8 + 10 * (s.crackK ?? 0))); }
      else if (s.role === 'raft') { rim = C.raft; k = 0.7; }
      else if (s.golden) { rim = C.gold; k = 0.75 + 0.25 * Math.sin(t * 5); }
      else if (s.crystal) { rim = C.crystal; k = 0.7 + 0.3 * Math.sin(t * 4); }
      else if (s.rescue > 0) { rim = C.rescue; k = 0.6 + 0.4 * s.rescue; }
      if (s.under) k = Math.min(1.2, k + 0.25);
      rings.setColorAt(n, _c.copy(rim).multiplyScalar(k));
      if (s.state === 'crack') tops.setColorAt(n, _c.setRGB(1, 0.55 + 0.25 * (1 - (s.crackK ?? 0)), 0.4));
      else if (s.role === 'raft') tops.setColorAt(n, _c.setRGB(0.55, 0.5, 0.62));
      else tops.setColorAt(n, white);
      n++;
    },
    end() {
      for (const m of [tops, pillars, rings]) { m.count = n; m.instanceMatrix.needsUpdate = true; }
      tops.instanceColor.needsUpdate = true; rings.instanceColor.needsUpdate = true;
    },
    dispose() {
      for (const m of [tops, pillars, rings]) { m.removeFromParent(); m.dispose(); }
      topGeo.dispose(); pilGeo.dispose(); ringGeo.dispose(); topMat.dispose(); pilMat.dispose(); ringMat.dispose(); topTex.dispose();
    },
  };
}

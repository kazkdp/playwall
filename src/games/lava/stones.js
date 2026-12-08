// Floor is Lava: the stepping stones, four instanced meshes for all of them:
//   tops while they rise or sink (drawn only inside the pit, so a stone
//   coming up out of the depths never shows through the real floor),
//   tops once they are up (drawn anywhere, so a stone that overhangs the
//   pit's rim a little is still whole),
//   pillars down into the pit (inside the pit only), with a pulsing glow from
//   below on their lower bevel, and
//   a rim glow on the top's edge, only where it means something: the stone
//   under the player (soft warm glow), cracking stones (the world's warning
//   colour, pulsing faster as they go), the Sanctuary Stone (gold) and a
//   rescue stone (soft white).
// Colours come from the world's palette (setWorld); nothing is rebuilt.
import {
  InstancedMesh, CylinderGeometry, RingGeometry, MeshStandardMaterial, MeshBasicMaterial, ShaderMaterial, AdditiveBlending, DoubleSide,
  Matrix4, Vector3, Quaternion, Color,
} from '@iwsdk/core';
import { canvasTex } from '../kit.js';
import { inPit, ORDER, PIT_DEPTH } from './chasm.js';

export const TOP_Y = 0.015;
const GOLD = new Color(0xffd24a), RESCUE = new Color(0xeaffff);

// a grey stone texture; the world's colour tints it
function stoneTexture() {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#8a8784'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { const v = 100 + Math.random() * 90 | 0; g.fillStyle = `rgba(${v},${v},${v},.5)`; g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 4, 2 + Math.random() * 4); }
    for (let i = 0; i < 60; i++) { const v = 150 + Math.random() * 60 | 0; g.fillStyle = `rgba(${v},${v},${v},.3)`; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 2 + Math.random() * 7, 0, 7); g.fill(); }
    g.strokeStyle = 'rgba(40,40,40,.7)'; g.lineWidth = 2;
    for (let i = 0; i < 7; i++) { let x = Math.random() * w, y = Math.random() * h; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (Math.random() - 0.5) * 60; y += (Math.random() - 0.5) * 60; g.lineTo(x, y); } g.stroke(); }
    // a lighter rim so the edge reads from standing height
    const r = g.createRadialGradient(w / 2, h / 2, w * 0.3, w / 2, h / 2, w * 0.5);
    r.addColorStop(0, 'rgba(255,255,255,0)'); r.addColorStop(1, 'rgba(255,255,255,.25)'); g.fillStyle = r; g.fillRect(0, 0, w, h);
  });
}

export function createStoneMeshes(parent, max = 28) {
  // top: a chunky octagon slab, a little bevelled, its top at TOP_Y
  const topGeo = new CylinderGeometry(0.95, 1.0, 0.06, 8, 1);
  topGeo.translate(0, TOP_Y - 0.03, 0);
  const topTex = stoneTexture();
  const topMatPit = inPit(new MeshStandardMaterial({ map: topTex, roughness: 0.9, metalness: 0, color: 0xffffff }));
  const topMatUp = new MeshStandardMaterial({ map: topTex, roughness: 0.9, metalness: 0, color: 0xffffff });
  const topsPit = new InstancedMesh(topGeo, topMatPit, max), topsUp = new InstancedMesh(topGeo, topMatUp, max);
  // pillar: jagged column into the pit; dark sides lit from below, and a
  // pulsing band of under-light just below the top's bevel
  const pilGeo = new CylinderGeometry(0.97, 0.6, PIT_DEPTH + 0.1, 8, 7, true);
  pilGeo.translate(0, -0.03 - (PIT_DEPTH + 0.1) / 2, 0);
  const pp = pilGeo.attributes.position;
  for (let i = 0; i < pp.count; i++) {
    const y = pp.getY(i), a = Math.atan2(pp.getZ(i), pp.getX(i)), k = 1 + 0.08 * Math.sin(a * 3 + y * 7) + 0.05 * Math.sin(y * 13 + a);
    if (y < -0.05) { pp.setX(i, pp.getX(i) * k); pp.setZ(i, pp.getZ(i) * k); }
  }
  pilGeo.computeVertexNormals();
  const pu = { uDepth: { value: PIT_DEPTH }, uT: { value: 0 }, uSide: { value: new Color() }, uUnder: { value: new Color() } };
  const pilMat = inPit(new ShaderMaterial({
    uniforms: pu,
    vertexShader: `uniform float uDepth; varying float vH; varying float vD; varying float vS; varying vec3 vP; varying float vPh;
      void main() {
        vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        vec3 n = normalize(normalMatrix * mat3(instanceMatrix) * normal);
        vS = 0.45 + 0.55 * abs(dot(n, normalize(-mv.xyz)));
        vD = -position.y - 0.03; vH = clamp(vD / uDepth, 0.0, 1.0); vP = position;
        vPh = instanceMatrix[3].x * 7.0 + instanceMatrix[3].z * 5.0;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform float uT; uniform vec3 uSide, uUnder; varying float vH; varying float vD; varying float vS; varying vec3 vP; varying float vPh;
      void main() {
        float band = 0.85 + 0.15 * sin(vP.y * 40.0 + atan(vP.z, vP.x) * 3.0);
        vec3 rock = uSide * vS * band * 1.4;
        float lip = smoothstep(0.0, 0.03, vD) * (1.0 - smoothstep(0.05, 0.2, vD));
        vec3 glow = uUnder * (pow(vH, 3.0) * 1.2 + lip * (0.55 + 0.45 * sin(uT * 2.2 + vPh)) * 0.9);
        gl_FragColor = vec4(rock + glow, 1.0);
      }`,
  }));
  const pillars = new InstancedMesh(pilGeo, pilMat, max);
  // rim glow on the top's edge
  const ringGeo = new RingGeometry(0.8, 1.04, 8, 1); ringGeo.rotateX(-Math.PI / 2); ringGeo.rotateY(Math.PI / 8); ringGeo.translate(0, TOP_Y + 0.003, 0);
  const ringMat = new MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, toneMapped: false });
  const rings = new InstancedMesh(ringGeo, ringMat, max);
  for (const m of [topsPit, topsUp, pillars, rings]) { m.frustumCulled = false; m.count = 0; parent.add(m); }
  topsPit.renderOrder = pillars.renderOrder = ORDER.pit + 1; rings.renderOrder = 4;
  const white = new Color(1, 1, 1);
  for (let i = 0; i < max; i++) { topsPit.setColorAt(i, white); topsUp.setColorAt(i, white); rings.setColorAt(i, white); }

  const _m = new Matrix4(), _q = new Quaternion(), _p = new Vector3(), _s = new Vector3(), _c = new Color(), _up = new Vector3(0, 1, 0);
  const tint = new Color(1, 1, 1), active = new Color(), warn = new Color();
  let nPit = 0, nUp = 0, nP = 0, nR = 0, pilK = 1;
  return {
    setWorld(w) {
      const pal = w.palette;
      tint.set(pal.stoneTop); active.set(pal.activeRimGlow); warn.set(pal.crackWarnGlow);
      // the texture is mid grey: lift the tint so the stone keeps its colour
      tint.multiplyScalar(1.5);
      pu.uSide.value.set(pal.stoneSide); pu.uUnder.value.set(pal.pitUnderlight);
      pilK = (w.pillarDepth ?? PIT_DEPTH) / PIT_DEPTH;
    },
    begin() { nPit = nUp = nP = nR = 0; },
    // s: {x, z, r, y (offset down while rising/sinking), spin, state, crackK,
    // tremble, under, sanctuary, rescue}
    draw(s, t) {
      const tr = s.tremble ? s.tremble * 0.008 : 0;
      _p.set(s.x + Math.sin(t * 47 + s.r * 90) * tr, s.y, s.z + Math.cos(t * 41 + s.r * 70) * tr);
      _q.setFromAxisAngle(_up, s.spin ?? 0);
      _s.set(s.r, 1, s.r); _m.compose(_p, _q, _s);
      // top colour: the world's stone, warming as it cracks
      _c.copy(tint);
      if (s.state === 'crack') _c.lerp(warn, 0.35 + 0.35 * (s.crackK ?? 0));
      const up = s.y > -0.004 && s.state !== 'sink';
      if (up) { if (nUp < max) { topsUp.setMatrixAt(nUp, _m); topsUp.setColorAt(nUp, _c); nUp++; } }
      else if (nPit < max) { topsPit.setMatrixAt(nPit, _m); topsPit.setColorAt(nPit, _c); nPit++; }
      if (nP < max) { _s.set(s.r, pilK, s.r); pillars.setMatrixAt(nP++, _m.compose(_p, _q, _s)); _s.set(s.r, 1, s.r); }
      // the rim: only where it tells you something
      let k = 0;
      if (s.state === 'crack') { _c.copy(warn); k = 0.55 + 0.45 * Math.sin(t * (6 + 14 * (s.crackK ?? 0))); }
      else if (s.sanctuary) { _c.copy(GOLD); k = 0.8 + 0.2 * Math.sin(t * 4); }
      else if (s.under) { _c.copy(active); k = 0.32 + 0.06 * Math.sin(t * 2.5); }
      else if (s.rescue > 0) { _c.copy(RESCUE); k = 0.5 * s.rescue; }
      if (s.under && s.hot > 0) { _c.lerp(warn, Math.min(1, s.hot)); k = Math.max(k, 0.6 + 0.3 * Math.sin(t * 10)); }
      if (k > 0.01 && up && nR < max) { _s.set(s.r, 1, s.r); rings.setMatrixAt(nR, _m.compose(_p, _q, _s)); rings.setColorAt(nR, _c.multiplyScalar(k)); nR++; }
    },
    end(t) {
      pu.uT.value = t;
      topsPit.count = nPit; topsUp.count = nUp; pillars.count = nP; rings.count = nR;
      for (const m of [topsPit, topsUp, pillars, rings]) m.instanceMatrix.needsUpdate = true;
      topsPit.instanceColor.needsUpdate = topsUp.instanceColor.needsUpdate = rings.instanceColor.needsUpdate = true;
      // an empty instanced mesh still costs a draw call: hide it
      topsPit.visible = nPit > 0; topsUp.visible = nUp > 0; pillars.visible = nP > 0; rings.visible = nR > 0;
    },
    dispose() {
      for (const m of [topsPit, topsUp, pillars, rings]) { m.removeFromParent(); m.dispose(); }
      for (const d of [topGeo, pilGeo, ringGeo, topMatPit, topMatUp, pilMat, ringMat, topTex]) d.dispose();
    },
  };
}

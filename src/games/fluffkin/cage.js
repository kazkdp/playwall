// The bird cage the Flumpkins are put into (Kas, 2026-12-07: "grab them by
// hand and then put them in a bird cage"). Pure three.js, built from simple
// shapes: a round tray, golden bars that curve over into a dome, a hanging
// ring on top, a little front door on a hinge with a latch, a wooden hoop
// perch inside, and a tall stand with a round foot so it stands on the floor.
// A small wooden sign on the tray shows the count.
//
// Coordinates: the cage's origin is the middle of its floor; +z is the front
// (the door). The stand reaches down to y = -standH (the real floor).
import * as THREE from '@iwsdk/core';

export const CAGE_R = .25;      // bar radius
export const CAGE_H = .44;      // straight bars, floor to the top ring
export const DOME_K = .55;      // the dome's height as a share of CAGE_R
const BARS = 20;
const DOOR_W = .16, DOOR_Y0 = .035, DOOR_Y1 = .25;

// The 15 places inside: 7 on the floor (front ones first, so you see them),
// 8 on the hoop perch. {x, y, z, perch}
export const PERCH_Y = .215, PERCH_R = .158;
export function cageSlots() {
  const out = [];
  for (const k of [0, 1, 5, 2, 4, 3]) { const a = Math.PI / 2 + k * Math.PI / 3; out.push({ x: Math.cos(a) * .15, y: 0, z: Math.sin(a) * .15, perch: false }); }
  out.splice(3, 0, { x: 0, y: 0, z: 0, perch: false });
  for (const k of [0, 7, 1, 6, 2, 5, 3, 4]) { const a = Math.PI / 2 + Math.PI / 8 + k * Math.PI / 4; out.push({ x: Math.cos(a) * PERCH_R, y: PERCH_Y, z: Math.sin(a) * PERCH_R, perch: true }); }
  return out;
}
export function makeCage({ standH = .72 } = {}) {
  const root = new THREE.Group();
  const gold = new THREE.MeshStandardMaterial({ color: 0xf2c86e, roughness: .38, metalness: .45 });
  const tray = new THREE.MeshStandardMaterial({ color: 0xb9a3ff, roughness: .7 });
  const trim = new THREE.MeshStandardMaterial({ color: 0xff9ecb, roughness: .6 });
  const seed = new THREE.MeshStandardMaterial({ color: 0xfff0d2, roughness: .95 });
  const wood = new THREE.MeshStandardMaterial({ color: 0xd99a5b, roughness: .8 });
  const latchMat = new THREE.MeshBasicMaterial({ color: 0xffe9a8, toneMapped: false });
  const add = (geo, mat, x = 0, y = 0, z = 0, parent = root) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };

  // ---- tray and floor ----
  add(new THREE.CylinderGeometry(CAGE_R + .03, CAGE_R + .045, .05, 48), tray, 0, -.027);
  add(new THREE.TorusGeometry(CAGE_R + .032, .011, 10, 56).rotateX(Math.PI / 2), trim, 0, -.002);
  add(new THREE.CylinderGeometry(CAGE_R - .005, CAGE_R - .005, .006, 40), seed, 0, .001);

  // ---- bars (one instanced mesh), skipping the one the door covers ----
  const barGeo = new THREE.CylinderGeometry(.0045, .0045, CAGE_H, 6);
  const bars = new THREE.InstancedMesh(barGeo, gold, BARS);
  const m4 = new THREE.Matrix4();
  let n = 0;
  for (let i = 0; i < BARS; i++) {
    const a = i / BARS * Math.PI * 2;
    if (Math.abs(Math.cos(a)) < .2 && Math.sin(a) > 0) continue;  // the front bar: the door is there
    bars.setMatrixAt(n++, m4.makeTranslation(Math.cos(a) * CAGE_R, CAGE_H / 2, Math.sin(a) * CAGE_R));
  }
  bars.count = n; root.add(bars);
  // the front bar above the door
  add(new THREE.CylinderGeometry(.0045, .0045, CAGE_H - DOOR_Y1, 6), gold, 0, (CAGE_H + DOOR_Y1) / 2, CAGE_R);
  // rings round the bottom, the middle and the top
  const ringGeo = new THREE.TorusGeometry(CAGE_R, .006, 8, 64).rotateX(Math.PI / 2);
  add(ringGeo, gold, 0, .012); add(ringGeo, gold, 0, CAGE_H);

  // ---- the dome: half rings over the top, matching the bars ----
  const dome = new THREE.Group(); dome.position.y = CAGE_H; dome.scale.y = DOME_K; root.add(dome);
  const arcGeo = new THREE.TorusGeometry(CAGE_R, .0045, 6, 28, Math.PI);
  const arcs = new THREE.InstancedMesh(arcGeo, gold, BARS / 2);
  for (let i = 0; i < BARS / 2; i++) arcs.setMatrixAt(i, m4.makeRotationY(i / BARS * Math.PI * 2));
  dome.add(arcs);
  const topY = CAGE_H + CAGE_R * DOME_K;
  add(new THREE.SphereGeometry(.024, 16, 12), trim, 0, topY + .012);
  add(new THREE.TorusGeometry(.04, .008, 10, 32), gold, 0, topY + .068);

  // ---- the hoop perch, hung from the top by three golden wires ----
  add(new THREE.TorusGeometry(PERCH_R, .0075, 8, 48).rotateX(Math.PI / 2), wood, 0, PERCH_Y);
  const top = new THREE.Vector3(0, topY - .005, 0);
  for (let i = 0; i < 3; i++) {
    const a = i / 3 * Math.PI * 2 + Math.PI / 6;
    const p = new THREE.Vector3(Math.cos(a) * PERCH_R, PERCH_Y, Math.sin(a) * PERCH_R);
    const len = p.distanceTo(top);
    const w = add(new THREE.CylinderGeometry(.0018, .0018, len, 4), gold);
    w.position.copy(p).add(top).multiplyScalar(.5);
    w.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), top.clone().sub(p).normalize());
  }

  // ---- the door: a little barred panel on the front, hinged on its left ----
  const doorPivot = new THREE.Group(); doorPivot.position.set(-DOOR_W / 2, 0, CAGE_R + .006); root.add(doorPivot);
  const dh = DOOR_Y1 - DOOR_Y0;
  const rail = new THREE.CylinderGeometry(.005, .005, DOOR_W, 6).rotateZ(Math.PI / 2);
  const post = new THREE.CylinderGeometry(.005, .005, dh, 6);
  add(rail, gold, DOOR_W / 2, DOOR_Y0, 0, doorPivot); add(rail, gold, DOOR_W / 2, DOOR_Y1, 0, doorPivot);
  for (const x of [0, DOOR_W / 3, DOOR_W * 2 / 3, DOOR_W]) add(post, gold, x, (DOOR_Y0 + DOOR_Y1) / 2, 0, doorPivot);
  const latch = add(new THREE.SphereGeometry(.014, 14, 10), latchMat, DOOR_W + .012, (DOOR_Y0 + DOOR_Y1) / 2, .004, doorPivot);
  const latchGlow = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0xffd76a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  latchGlow.scale.setScalar(.09); latch.add(latchGlow);

  // ---- the stand: a pole down to a round foot on the floor ----
  const stand = new THREE.Group(); root.add(stand);
  const poleH = Math.max(.05, standH - .05);
  add(new THREE.CylinderGeometry(.016, .02, poleH, 14), gold, 0, -.05 - poleH / 2, 0, stand);
  add(new THREE.CylinderGeometry(.045, .03, .035, 20), tray, 0, -.065, 0, stand);
  add(new THREE.CylinderGeometry(.15, .17, .035, 36), tray, 0, -standH + .0175, 0, stand);
  add(new THREE.TorusGeometry(.16, .009, 8, 40).rotateX(Math.PI / 2), trim, 0, -standH + .035, 0, stand);

  // ---- the sign: a wooden tag hanging off the tray's front ----
  const canvas = document.createElement('canvas'); canvas.width = 384; canvas.height = 160;
  const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace;
  const sign = add(new THREE.PlaneGeometry(.22, .0917), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false }), 0, -.115, CAGE_R + .05);
  const cords = new THREE.CylinderGeometry(.0015, .0015, .07, 4);
  for (const s of [-1, 1]) { const c = add(cords, gold, s * .07, -.07, CAGE_R + .045); c.rotation.z = s * .25; }
  let shown = '';
  function drawSign(big, small = '') {
    if (shown === big + '|' + small) return;
    shown = big + '|' + small;
    const g = canvas.getContext('2d'), W = canvas.width, H = canvas.height;
    g.clearRect(0, 0, W, H);
    g.fillStyle = '#f6d9a8'; g.strokeStyle = '#b97a43'; g.lineWidth = 10;
    g.beginPath(); g.roundRect(8, 8, W - 16, H - 16, 34); g.fill(); g.stroke();
    g.fillStyle = '#5a3418'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `bold ${small ? 66 : 88}px system-ui, sans-serif`; g.fillText(big, W / 2, small ? H * .4 : H / 2 + 4);
    if (small) { g.font = 'bold 38px system-ui, sans-serif'; g.fillStyle = '#8a5a30'; g.fillText(small, W / 2, H * .76); }
    tex.needsUpdate = true;
  }

  // ---- motion ----
  const st = { door: 0, doorV: 0, doorOpenT: 0, wob: 0, wobV: 0, latch: 0, swing: 0 };
  function openDoor(secs = .7) { st.doorOpenT = Math.max(st.doorOpenT, secs); }
  function bump(k = 1) { st.wobV += 2.2 * k; }
  function update(dt, t) {
    // the door springs open while something goes in, then swings shut with a bounce
    st.doorOpenT -= dt;
    const want = st.doorOpenT > 0 ? 1.9 : 0;
    st.doorV += ((want - st.door) * 90 - st.doorV * 9) * dt; st.door += st.doorV * dt;
    if (st.door < 0) { st.door = 0; st.doorV = -st.doorV * .35; }
    doorPivot.rotation.y = -st.door;
    // the cage rocks a little when one goes in (and a lot at the party)
    st.wobV += (-st.wob * 70 - st.wobV * 5) * dt; st.wob += st.wobV * dt;
    root.rotation.z = st.wob * .05; root.rotation.x = st.wob * .025 * Math.sin(t * 3);
    // the latch glows when touching it will open the cage again
    latchGlow.material.opacity = st.latch * (.55 + .35 * Math.sin(t * 4));
    latch.scale.setScalar(1 + st.latch * .25 * (.5 + .5 * Math.sin(t * 4)));
  }
  const api = {
    root, doorPivot, latch, sign, drawSign, openDoor, bump, update, st,
    // the door's middle and the latch, in cage coordinates
    doorPoint: new THREE.Vector3(0, (DOOR_Y0 + DOOR_Y1) / 2, CAGE_R + .02),
    latchPoint: new THREE.Vector3(DOOR_W / 2 + .012, (DOOR_Y0 + DOOR_Y1) / 2, CAGE_R + .01),
    topY,
    setLatch(k) { st.latch = k; },
    dispose() { tex.dispose(); latchGlow.material.dispose(); },
  };
  drawSign('0');
  return api;
}

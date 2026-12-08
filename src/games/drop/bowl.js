// Terrarium Drop: the crystal bowl. An open-top glass cylinder with a glowing
// rim, an ornate brass collar holding a trapdoor floor, and three legs down
// to the real floor; plus the plumb-line aiming guide.
// Glass is Quest-safe: a low-opacity MeshPhysicalMaterial with clearcoat, NO
// transmission (transmission froze Quest 3, see docs/SDK.md), depthWrite off,
// and a small Fresnel edge added in the shader so the walls read as glass
// while the fruit inside stay crystal clear.
import {
  Group, Mesh, CylinderGeometry, TorusGeometry, LatheGeometry, RingGeometry, CircleGeometry, InstancedMesh,
  MeshPhysicalMaterial, MeshStandardMaterial, MeshBasicMaterial, Vector2, Matrix4, Quaternion, Vector3, Color,
  FrontSide, BackSide, AdditiveBlending, DoubleSide,
} from '@iwsdk/core';
import { textures } from '../kit.js';

export const BOWL_R = 0.24, BOWL_H = 0.50;
const COLLAR_H = 0.07;

function glassMaterial(side) {
  const m = new MeshPhysicalMaterial({
    color: 0xdff4ff, roughness: 0.04, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03,
    transmission: 0, transparent: true, opacity: 0.16, depthWrite: false, side,
  });
  m.onBeforeCompile = sh => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>', `#include <dithering_fragment>
  float fr = 1.0 - abs(dot(normalize(vViewPosition), normalize(normal)));
  fr = pow(fr, 3.0);
  gl_FragColor.rgb += vec3(0.65, 0.88, 1.0) * fr * 0.55;
  gl_FragColor.a = clamp(gl_FragColor.a + fr * 0.55, 0.0, 0.85);`);
  };
  m.customProgramCacheKey = () => 'drop-glass-' + side;
  return m;
}

export function createBowl() {
  const root = new Group();          // bowl-local origin: centre of the inside floor
  const R = BOWL_R, H = BOWL_H;

  // glass: back faces first, then the fruit, then the front faces
  const glassGeo = new CylinderGeometry(R, R, H, 48, 1, true); glassGeo.translate(0, H / 2, 0);
  const backMat = glassMaterial(BackSide), frontMat = glassMaterial(FrontSide);
  const back = new Mesh(glassGeo, backMat); back.renderOrder = 2;
  const front = new Mesh(glassGeo, frontMat); front.renderOrder = 7;
  root.add(back, front);

  // the glowing rim (its colour shows the slap cooldown recharging)
  const rimMat = new MeshBasicMaterial({ color: 0x9fe8ff, toneMapped: false });
  const rim = new Mesh(new TorusGeometry(R + 0.004, 0.008, 8, 64), rimMat);
  rim.rotation.x = Math.PI / 2; rim.position.y = H; root.add(rim);
  const haloMat = new MeshBasicMaterial({ map: textures().ring, color: 0x9fe8ff, transparent: true, opacity: 0.5, blending: AdditiveBlending, depthWrite: false, toneMapped: false, side: DoubleSide });
  const halo = new Mesh(new RingGeometry(R - 0.04, R + 0.07, 64), haloMat);
  halo.rotation.x = -Math.PI / 2; halo.position.y = H + 0.002; halo.renderOrder = 8; root.add(halo);

  // ornate brass collar (lathe profile) around the trapdoor
  const prof = [];
  const P = (r, y) => prof.push(new Vector2(r, y));
  P(R - 0.002, 0.03); P(R + 0.012, 0.03); P(R + 0.02, 0.018); P(R + 0.016, 0.006); P(R + 0.026, -0.008);
  P(R + 0.034, -0.026); P(R + 0.026, -0.044); P(R + 0.018, -0.05); P(R + 0.022, -0.06); P(R + 0.008, -0.066); P(R - 0.002, -0.066);
  const collarGeo = new LatheGeometry(prof, 56);
  const brass = new MeshStandardMaterial({ color: 0xc89a4a, roughness: 0.32, metalness: 0.85, emissive: 0x2a1a05, emissiveIntensity: 0.6 });
  const collar = new Mesh(collarGeo, brass); root.add(collar);

  // the trapdoor: hinged at -x, swings down to dump the fruit
  const hinge = new Group(); hinge.position.set(-R + 0.004, -0.012, 0); root.add(hinge);
  const doorGeo = new CylinderGeometry(R - 0.004, R - 0.004, 0.022, 48);
  const doorMat = new MeshStandardMaterial({ color: 0x2b3f3a, roughness: 0.55, metalness: 0.2, emissive: 0x0b2a22, emissiveIntensity: 0.6 });
  const door = new Mesh(doorGeo, doorMat); door.position.x = R - 0.004; hinge.add(door);
  // a soft glowing leaf pattern ring on top of the door
  const inlayMat = new MeshBasicMaterial({ map: textures().ring, color: 0x6fffc8, transparent: true, opacity: 0.35, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
  const inlay = new Mesh(new CircleGeometry(R * 0.9, 40), inlayMat);
  inlay.rotation.x = -Math.PI / 2; inlay.position.set(R - 0.004, 0.0115, 0); hinge.add(inlay);

  // three brass legs to the floor (instanced: one draw call)
  const legGeo = new CylinderGeometry(0.012, 0.007, 1, 8, 1); legGeo.translate(0, -0.5, 0);
  const legs = new InstancedMesh(legGeo, brass, 4);
  legs.count = 3; legs.frustumCulled = false; root.add(legs);
  const footGeo = new CylinderGeometry(0.03, 0.036, 0.012, 16); // little round feet share the leg mesh? no: own tiny mesh
  const feet = new InstancedMesh(footGeo, brass, 3); feet.frustumCulled = false; root.add(feet);
  const _m = new Matrix4(), _q = new Quaternion(), _a = new Vector3(), _b = new Vector3(), _d = new Vector3(), _s = new Vector3(), _up = new Vector3(0, 1, 0);
  function setFloor(floorLocal) {
    // legs from under the collar out to a wider footprint on the floor
    for (let i = 0; i < 3; i++) {
      const ang = Math.PI / 2 + i * Math.PI * 2 / 3;            // one leg straight towards the player
      _a.set(Math.cos(ang) * (R + 0.02), -0.05, Math.sin(ang) * (R + 0.02));
      _b.set(Math.cos(ang) * (R + 0.15), floorLocal + 0.012, Math.sin(ang) * (R + 0.15));
      _d.subVectors(_a, _b); const len = _d.length();
      _q.setFromUnitVectors(_up, _d.normalize());
      _m.compose(_a, _q, _s.set(1, len, 1)); legs.setMatrixAt(i, _m);
      _m.compose(_b.setY(floorLocal + 0.006), _q.identity(), _s.set(1, 1, 1)); feet.setMatrixAt(i, _m);
    }
    legs.instanceMatrix.needsUpdate = true; feet.instanceMatrix.needsUpdate = true;
  }

  // plumb line + landing ring
  const beamMat = new MeshBasicMaterial({ color: 0xbff6ff, transparent: true, opacity: 0.55, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
  const beamGeo = new CylinderGeometry(0.0035, 0.0035, 1, 8, 1, true); beamGeo.translate(0, -0.5, 0);
  const beam = new Mesh(beamGeo, beamMat); beam.visible = false; beam.renderOrder = 6; root.add(beam);
  const targetMat = new MeshBasicMaterial({ map: textures().ring, color: 0xbff6ff, transparent: true, opacity: 0.9, blending: AdditiveBlending, depthWrite: false, toneMapped: false, side: DoubleSide });
  const target = new Mesh(new RingGeometry(0.6, 1.25, 32), targetMat);
  target.rotation.x = -Math.PI / 2; target.visible = false; target.renderOrder = 6; root.add(target);

  const rimBase = new Color(0x9fe8ff), rimCol = new Color(), tmpC = new Color();
  let doorAngle = 0;
  return {
    root, rim, halo, hinge, door,
    setFloor,
    // the trapdoor angle (0 shut .. 1 wide open)
    setDoor(k) { doorAngle = k; hinge.rotation.z = -k * 1.75; },
    get doorAngle() { return doorAngle; },
    // the glowing inlay on the bowl floor (brightens on merges)
    setInlay(k, t) { inlayMat.opacity = 0.22 + 0.1 * Math.sin(t * 1.5) + 0.6 * k; inlay.rotation.z = t * 0.15; },
    // charge 0..1 (slap cooldown), flash 0..1 (white), warn 0..1 (amber-red), rainbow 0..1, t: time
    setRim(charge, flash, warn, rainbow, t) {
      rimCol.copy(rimBase).multiplyScalar(0.35 + 0.65 * charge);
      if (rainbow > 0) rimCol.lerp(tmpC.setHSL((t * 0.9) % 1, 1, 0.6), rainbow);
      if (warn > 0) rimCol.lerp(tmpC.setRGB(1, 0.35 + 0.25 * Math.sin(t * 6), 0.12), warn);
      if (flash > 0) rimCol.lerp(tmpC.setRGB(1, 1, 1), flash);
      rimMat.color.copy(rimCol);
      haloMat.color.copy(rimCol);
      haloMat.opacity = 0.18 + 0.35 * charge + 0.5 * Math.max(flash, rainbow, warn * 0.6);
    },
    // aim guide: from (x, y0, z) down to y1 (bowl-local), ring of radius r; null hides it
    aim(x, y0, z, y1, r, t) {
      if (x === null) { beam.visible = target.visible = false; return; }
      beam.visible = target.visible = true;
      beam.position.set(x, y0, z); beam.scale.set(1, Math.max(0.01, y0 - y1), 1);
      target.position.set(x, y1 + 0.002, z); target.scale.setScalar(r * (1 + 0.06 * Math.sin(t * 6)));
      beamMat.opacity = 0.4 + 0.15 * Math.sin(t * 8);
    },
    dispose() {
      for (const g of [glassGeo, collarGeo, doorGeo, legGeo, footGeo, beamGeo, rim.geometry, halo.geometry, inlay.geometry, target.geometry]) g.dispose();
      for (const m of [backMat, frontMat, rimMat, haloMat, brass, doorMat, inlayMat, beamMat, targetMat]) m.dispose();
      legs.dispose(); feet.dispose();
    },
  };
}

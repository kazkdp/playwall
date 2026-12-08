// Sand Carve: the things on the sand of one stage (Kas 2026-12-08, part 2).
// - Ledges: permanent stone slabs and timber planks the marbles roll along (one merged mesh).
// - Bouncy Mushroom Springs: chunky red-and-white mushrooms whose caps lean the way they boing;
//   they squash on every bounce (one InstancedMesh).
// - Air Draft Fans: a brass fan drum with spinning blades and a stream of air wisps along the
//   draft (three InstancedMeshes: drums, blades, wisps).
// - The funnel plug of a Deep Dig's first stage: a cork that glows as the funnel fills and pops
//   out into the room when it's full.
// During the Deep Dig pan the old stage's things slide up and away and the new stage's slide in
// from below; a shader patch hides whatever is outside the sand window (the wall stays upright,
// so a world-height clip is enough). Nothing is allocated per frame.
import {
  Group, Mesh, InstancedMesh, BoxGeometry, CylinderGeometry, SphereGeometry, TorusGeometry,
  RingGeometry, PlaneGeometry, CircleGeometry, Float32BufferAttribute, MeshStandardMaterial,
  MeshBasicMaterial, AdditiveBlending, Color, Object3D, Vector3,
} from '@iwsdk/core';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { textures } from '../kit.js';

const MAX_SPRINGS = 4;
const MAX_FANS = 4;
const WISPS_PER_FAN = 14;
const FAN_R = 0.04;

const paint = (geo, hex) => {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (g !== geo) geo.dispose();
  const c = new Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new Float32BufferAttribute(a, 3));
  if (g.attributes.uv) g.deleteAttribute('uv');
  return g;
};
const merge = parts => { const m = mergeGeometries(parts); for (const p of parts) p.dispose(); return m; };

// Hide fragments outside the sand window (world height), for things that slide during the pan
export function clipToSand(mat, clip) {
  mat.onBeforeCompile = sh => {
    sh.uniforms.uClipLo = clip.lo;
    sh.uniforms.uClipHi = clip.hi;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vClipY;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 cwp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          cwp = instanceMatrix * cwp;
        #endif
        vClipY = (modelMatrix * cwp).y;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vClipY;\nuniform float uClipLo;\nuniform float uClipHi;')
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vClipY < uClipLo || vClipY > uClipHi) discard;');
  };
  mat.customProgramCacheKey = () => 'sandcarve-clip';
  return mat;
}

function mushroomGeometry() {
  const parts = [];
  const cap = new SphereGeometry(1, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.95, 0.6).translate(0, -0.12, 0);
  parts.push(paint(cap, 0xff4d6d));
  const spots = [[0, 0.78, 0.18, 0.2], [-0.55, 0.52, 0.28, 0.16], [0.52, 0.5, 0.3, 0.17], [-0.25, 0.55, 0.45, 0.12], [0.28, 0.66, 0.38, 0.11]];
  for (const [x, y, z, r] of spots) parts.push(paint(new SphereGeometry(r, 10, 6).scale(1, 0.8, 0.5).translate(x, y - 0.12, z), 0xfff6ea));
  parts.push(paint(new CylinderGeometry(0.96, 0.9, 0.08, 20).scale(1, 1, 0.6).translate(0, -0.14, 0), 0xf6e3c4));
  parts.push(paint(new CylinderGeometry(0.34, 0.44, 0.85, 14).scale(1, 1, 0.65).translate(0, -0.58, 0), 0xf2dfbf));
  return merge(parts);
}

function fanDrumGeometry() {
  const parts = [];
  parts.push(paint(new TorusGeometry(FAN_R, FAN_R * 0.2, 8, 24), 0xd9a441));
  parts.push(paint(new CircleGeometry(FAN_R, 24).translate(0, 0, -0.006), 0x22303e));
  parts.push(paint(new CylinderGeometry(FAN_R * 0.22, FAN_R * 0.22, 0.012, 12).rotateX(Math.PI / 2).translate(0, 0, 0.004), 0xffe08a));
  // a little brass arrow on the rim pointing along the draft (+x before the instance rotation)
  parts.push(paint(new CylinderGeometry(0, FAN_R * 0.32, FAN_R * 0.42, 3).rotateZ(-Math.PI / 2).scale(1, 1, 0.4).translate(FAN_R * 1.42, 0, 0), 0xffd166));
  return merge(parts);
}

function fanBladeGeometry() {
  const parts = [];
  for (let b = 0; b < 4; b++) {
    const a = (b / 4) * Math.PI * 2;
    parts.push(paint(new BoxGeometry(FAN_R * 0.82, FAN_R * 0.34, 0.004).rotateX(0.35).translate(FAN_R * 0.46, 0, 0).rotateZ(a), 0xcff4ff));
  }
  return merge(parts);
}

function plugGeometry() {
  const parts = [];
  parts.push(paint(new CylinderGeometry(0.036, 0.029, 0.05, 18), 0xc58d55));
  parts.push(paint(new CylinderGeometry(0.0365, 0.0365, 0.008, 18).translate(0, 0.022, 0), 0xa06c3c));
  parts.push(paint(new TorusGeometry(0.033, 0.0045, 6, 20).rotateX(Math.PI / 2).translate(0, 0.006, 0), 0xe8b04a));
  return merge(parts);
}

export function createToys({ parent, layout, sim, zf }) {
  const { boardW, boardH, boardCenterY } = layout;
  const toWallX = u => (u - 0.5) * boardW;
  const toWallY = v => boardCenterY + (0.5 - v) * boardH;
  const boardBottomY = boardCenterY - boardH * 0.5;

  const clip = { lo: { value: -1e9 }, hi: { value: 1e9 } };
  const ledgeMat = clipToSand(new MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.05 }), clip);
  const springMat = clipToSand(new MeshStandardMaterial({ vertexColors: true, roughness: 0.45, emissive: 0x401018, emissiveIntensity: 0.25 }), clip);
  const drumMat = clipToSand(new MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.45 }), clip);
  const bladeMat = clipToSand(new MeshStandardMaterial({ vertexColors: true, roughness: 0.25, emissive: 0x2a6f8a, emissiveIntensity: 0.35 }), clip);
  const wispMat = clipToSand(new MeshBasicMaterial({ map: textures().glow, color: 0xd8f6ff, transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false }), clip);

  const springGeo = mushroomGeometry();
  const drumGeo = fanDrumGeometry();
  const bladeGeo = fanBladeGeometry();
  const wispGeo = new PlaneGeometry(1, 1);

  // A stage's things live in their own group, so the pan can slide two stages at once
  function makeStageSet() {
    const g = new Group();
    parent.add(g);
    const springs = new InstancedMesh(springGeo, springMat, MAX_SPRINGS);
    const drums = new InstancedMesh(drumGeo, drumMat, MAX_FANS);
    const blades = new InstancedMesh(bladeGeo, bladeMat, MAX_FANS);
    const wisps = new InstancedMesh(wispGeo, wispMat, MAX_FANS * WISPS_PER_FAN);
    for (const im of [springs, drums, blades, wisps]) { im.count = 0; im.frustumCulled = false; g.add(im); }
    wisps.renderOrder = 6;
    return { group: g, springs, drums, blades, wisps, ledge: null, springData: [], fanData: [], spin: 0 };
  }

  let cur = makeStageSet();
  let old = null;

  function clearSet(set) {
    if (!set) return;
    if (set.ledge) { set.ledge.geometry.dispose(); set.ledge.removeFromParent(); set.ledge = null; }
    set.springs.count = 0; set.drums.count = 0; set.blades.count = 0; set.wisps.count = 0;
    set.springData = []; set.fanData = [];
  }

  const q = new Object3D();
  const rand = (() => { let a = 12345; return () => ((a = (a * 1103515245 + 12345) >>> 0) / 4294967296); })();

  function buildLedges(set, rocks) {
    if (!rocks.length) return;
    const parts = [];
    const back = sim.wallZ - sim.marbleRadiusM * 1.2, front = zf + 0.009, depth = front - back;
    for (const rock of rocks) {
      const x0 = toWallX(rock.u0), y0 = toWallY(rock.v0), x1 = toWallX(rock.u1), y1 = toWallY(rock.v1);
      const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy), rM = rock.r * boardW;
      q.position.set((x0 + x1) * 0.5, (y0 + y1) * 0.5, (front + back) * 0.5);
      q.rotation.set(0, 0, Math.atan2(dy, dx));
      q.scale.set(1, 1, 1);
      q.updateMatrix();
      const timber = rock.kind === 'timber';
      const main = timber ? 0x9c6334 : 0x7f8a99, light = timber ? 0xc8894f : 0xaab4c2, dark = timber ? 0x6b3f1f : 0x5c6675;
      const bits = [
        paint(new BoxGeometry(len, rM * 2, depth), main),
        paint(new BoxGeometry(len, rM * 0.45, depth * 0.3).translate(0, rM * 0.8, depth * 0.36), light),
        paint(new CylinderGeometry(rM, rM, depth, 12).rotateX(Math.PI / 2).translate(-len / 2, 0, 0), dark),
        paint(new CylinderGeometry(rM, rM, depth, 12).rotateX(Math.PI / 2).translate(len / 2, 0, 0), dark),
      ];
      if (timber) {
        // plank seams and two brass nails
        for (const s of [-0.18, 0.2]) bits.push(paint(new BoxGeometry(len * 0.98, rM * 0.12, 0.002).translate(0, rM * s * 2, depth / 2 + 0.0008), dark));
        for (const t of [-0.38, 0.38]) bits.push(paint(new CylinderGeometry(rM * 0.22, rM * 0.22, 0.003, 8).rotateX(Math.PI / 2).translate(len * t, 0, depth / 2 + 0.001), 0xe0b45a));
      } else {
        // chiselled stone: a few darker chips along the slab
        const n = Math.max(2, Math.round(len / 0.09));
        for (let k = 0; k < n; k++) {
          const t = ((k + 0.5) / n - 0.5) * len * 0.9;
          bits.push(paint(new BoxGeometry(rM * (0.5 + rand() * 0.5), rM * 0.3, 0.002).translate(t, (rand() - 0.5) * rM, depth / 2 + 0.0008), dark));
        }
      }
      for (const b of bits) parts.push(b.applyMatrix4(q.matrix));
    }
    set.ledge = new Mesh(merge(parts), ledgeMat);
    set.group.add(set.ledge);
  }

  function build(stage) {
    clearSet(cur);
    buildLedges(cur, stage.rocks || []);
    cur.springData = (stage.springs || []).slice(0, MAX_SPRINGS).map(s => ({
      x: toWallX(s.u), y: toWallY(s.v), R: (s.r * boardW) / 0.85, lean: -s.dir * 0.3,
    }));
    cur.fanData = (stage.fans || []).slice(0, MAX_FANS).map(f => {
      const a = (f.angle * Math.PI) / 180;
      return { x: toWallX(f.u), y: toWallY(f.v), a, cx: Math.cos(a), cy: Math.sin(a), len: f.len * boardW, w: f.w * boardW };
    });
    cur.springs.count = cur.springData.length;
    cur.drums.count = cur.fanData.length;
    cur.blades.count = cur.fanData.length;
    cur.wisps.count = cur.fanData.length * WISPS_PER_FAN;
    cur.group.position.y = 0;
    // fan drums don't move: place them once
    cur.fanData.forEach((f, i) => {
      q.position.set(f.x, f.y, zf + 0.012);
      q.rotation.set(0, 0, f.a);
      q.scale.setScalar(1);
      q.updateMatrix();
      cur.drums.setMatrixAt(i, q.matrix);
    });
    cur.drums.instanceMatrix.needsUpdate = true;
  }

  // ---- The funnel plug (first stage of a Deep Dig) ----
  const plugGeo = plugGeometry();
  const plugMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.6 });
  const plug = new Mesh(plugGeo, plugMat);
  const glowMat = new MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
  const glow = new Mesh(new RingGeometry(0.03, 0.062, 32), glowMat);
  glow.renderOrder = 8;
  parent.add(plug, glow);
  const plugHome = new Vector3(0, boardBottomY + 0.004, zf - 0.004);
  const plugState = { on: false, fill: 0, shown: 0, pop: -1, vx: 0, vy: 0, vz: 0, spin: 0 };
  plug.visible = glow.visible = false;

  function setPlug(on, fill = 0) {
    plugState.on = on;
    plugState.fill = Math.max(0, Math.min(1, fill));
    if (on && plugState.pop < 0) {
      plug.position.copy(plugHome);
      plug.rotation.set(0, 0, 0);
      plug.scale.setScalar(1);
    }
    if (!on) plugState.pop = -1;
  }
  function popPlug() {
    if (!plugState.on) return;
    plugState.pop = 0;
    plugState.vx = 0.15; plugState.vy = 1.1; plugState.vz = 1.2;
  }

  function placeSet(set, dt, time) {
    for (let i = 0; i < set.springData.length; i++) {
      const s = set.springData[i];
      const hit = sim.springs[i] && set === cur ? sim.springs[i].hit : 0;
      q.position.set(s.x, s.y, zf + 0.004);
      q.rotation.set(0, 0, s.lean * (1 - hit * 0.5));
      q.scale.set(s.R * (1 + hit * 0.22), s.R * (1 - hit * 0.32), s.R * (1 + hit * 0.22));
      q.updateMatrix();
      set.springs.setMatrixAt(i, q.matrix);
    }
    if (set.springData.length) set.springs.instanceMatrix.needsUpdate = true;
    if (!set.fanData.length) return;
    set.spin += dt * 11;
    for (let i = 0; i < set.fanData.length; i++) {
      const f = set.fanData[i];
      q.position.set(f.x, f.y, zf + 0.016);
      q.rotation.set(0, 0, set.spin + i);
      q.scale.setScalar(1);
      q.updateMatrix();
      set.blades.setMatrixAt(i, q.matrix);
      for (let k = 0; k < WISPS_PER_FAN; k++) {
        const t = (time * 0.55 + k / WISPS_PER_FAN + i * 0.31) % 1;
        const lat = (((k * 7919) % 13) / 12 - 0.5) * f.w * 0.8;
        const d = FAN_R + t * (f.len - FAN_R);
        q.position.set(f.x + f.cx * d - f.cy * lat, f.y + f.cy * d + f.cx * lat, zf + 0.012);
        q.rotation.set(0, 0, f.a);
        const fade = Math.sin(t * Math.PI);
        q.scale.set(0.05 * fade + 0.001, 0.012 * fade + 0.001, 1);
        q.updateMatrix();
        set.wisps.setMatrixAt(i * WISPS_PER_FAN + k, q.matrix);
      }
    }
    set.blades.instanceMatrix.needsUpdate = true;
    set.wisps.instanceMatrix.needsUpdate = true;
  }

  const tmpV = new Vector3();
  return {
    build,
    // Deep Dig: keep the old stage's things to slide away, build the next stage's
    beginPan(nextStage) {
      if (old) { clearSet(old); old.group.removeFromParent(); for (const im of [old.springs, old.drums, old.blades, old.wisps]) im.dispose(); }
      old = cur;
      cur = makeStageSet();
      build(nextStage);
      this.setPan(0);
    },
    setPan(e) {
      if (old) old.group.position.y = e * boardH;
      cur.group.position.y = -(1 - e) * boardH;
    },
    endPan() {
      cur.group.position.y = 0;
      if (!old) return;
      clearSet(old);
      old.group.removeFromParent();
      for (const im of [old.springs, old.drums, old.blades, old.wisps]) im.dispose();
      old = null;
    },
    setPlug,
    popPlug,
    get draws() {
      let n = 0;
      for (const s of [cur, old]) if (s) n += (s.ledge ? 1 : 0) + (s.springs.count ? 1 : 0) + (s.drums.count ? 3 : 0);
      return n + (plug.visible ? 2 : 0);
    },
    update(dt, time) {
      // the sand window in world height (for the pan clip)
      parent.updateWorldMatrix(true, false);
      clip.lo.value = tmpV.set(0, boardBottomY, 0).applyMatrix4(parent.matrixWorld).y;
      clip.hi.value = tmpV.set(0, boardBottomY + boardH, 0).applyMatrix4(parent.matrixWorld).y;
      placeSet(cur, dt, time);
      if (old) placeSet(old, dt, time);

      // plug: glows brighter as the funnel fills, wobbles when nearly full, then pops
      const ps = plugState;
      ps.shown += (ps.fill - ps.shown) * Math.min(1, dt * 6);
      if (ps.pop >= 0) {
        ps.pop += dt;
        ps.vy -= 6.8 * dt;
        plug.position.x += ps.vx * dt; plug.position.y += ps.vy * dt; plug.position.z += ps.vz * dt;
        plug.rotation.x += dt * 9; plug.rotation.z += dt * 4;
        if (plug.position.y < layout.floorY + 0.03) { plug.position.y = layout.floorY + 0.03; ps.vy = Math.abs(ps.vy) * 0.35; ps.vx *= 0.7; ps.vz *= 0.7; }
        plug.scale.setScalar(Math.max(0.001, 1 - Math.max(0, ps.pop - 1.3) / 0.5));
        plug.visible = ps.pop < 1.8;
        glowMat.opacity = Math.max(0, 0.9 - ps.pop * 2.5);
        glow.visible = glowMat.opacity > 0.01;
        if (ps.pop >= 1.8) ps.on = false;
      } else {
        plug.visible = ps.on;
        glow.visible = ps.on && ps.shown > 0.01;
        if (ps.on) {
          const wob = ps.shown > 0.75 ? Math.sin(time * 26) * 0.08 * (ps.shown - 0.75) * 4 : 0;
          plug.rotation.set(0, 0, wob);
          glow.position.set(plugHome.x, plugHome.y, plugHome.z + 0.03);
          glow.scale.setScalar(0.7 + ps.shown * 0.5);
          glowMat.opacity = ps.shown * (0.55 + 0.25 * Math.sin(time * 5));
        }
      }
    },
    dispose() {
      for (const s of [cur, old]) {
        if (!s) continue;
        clearSet(s);
        s.group.removeFromParent();
        for (const im of [s.springs, s.drums, s.blades, s.wisps]) im.dispose();
      }
      plug.removeFromParent(); glow.removeFromParent();
      for (const g of [springGeo, drumGeo, bladeGeo, wispGeo, plugGeo, glow.geometry]) g.dispose();
      for (const m of [ledgeMat, springMat, drumMat, bladeMat, wispMat, plugMat, glowMat]) m.dispose();
    },
  };
}

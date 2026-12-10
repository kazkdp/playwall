// Slingshot Smash fort rendering: a few batched draw calls for a 25-45 piece fort.
//
// - fortShading(): one shader hook for every fort material: warm-sun key vs cool-sky fill on the block's
//   own normal, up to 3 swinging lanterns lighting nearby wood and stone through one vec4[3] uniform
//   (no PointLights), a soft Fresnel rim, crisp contact AO bands at the top / bottom edges of the
//   procedural blocks (aEdge attribute) and the crack overlay (per-instance alpha of the batch colour).
// - createBatchLayer(): procedural wood / stone blocks of any size in ONE BatchedMesh per material
//   (geometries baked at metric scale, so nothing stretches), plus a room copy for blocks that fly out
//   through the window (no stencil), made the first time one does.
// - createPropLayer(): one InstancedMesh per kit model (and a room copy), rebuilt compactly each frame.
// Every visual follows a plain Object3D proxy that the physics body moves (visuals stay separate from
// the simulation and the game state).
import {
  BatchedMesh, InstancedMesh, Matrix4, Vector4, Vector3, Color, DynamicDrawUsage,
} from '@iwsdk/core';

const _m = new Matrix4();
const _m2 = new Matrix4();
const _v4 = new Vector4();
const _col = new Color();

/** Shared uniforms (one set per game): lantern lights + sun direction. */
export function createFortUniforms() {
  return {
    uLanterns: { value: [new Vector4(), new Vector4(), new Vector4()] },
    uLanternColor: { value: new Color(0xffa040) },
    uLanternRange: { value: 0.5 },
    uSunDir: { value: new Vector3(0.45, 0.8, 0.4).normalize() },
  };
}

/**
 * Patch a MeshStandardMaterial with the fort look. opts:
 *   edgeAO: procedural blocks (needs the aEdge attribute), crack: sRGB hex of the crack lines (batched
 *   blocks: crack amount = 1 - instance alpha), rim: Fresnel rim strength, glow: lantern-glass mask,
 *   ice: glossy crystal / matte snow split, key: key/fill strength.
 */
export function fortShading(mat, uniforms, opts = {}) {
  const { edgeAO = false, crack = null, rim = 0.14, glow = false, ice = false, key = 1 } = opts;
  if ('transmission' in mat) mat.transmission = 0;
  const crackCol = crack === null ? null : new Color(crack);
  const key8 = `fort_${edgeAO ? 'e' : ''}${crack !== null ? 'c' : ''}${glow ? 'g' : ''}${ice ? 'i' : ''}_${rim}_${key}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uLanterns = uniforms.uLanterns;
    shader.uniforms.uLanternColor = uniforms.uLanternColor;
    shader.uniforms.uLanternRange = uniforms.uLanternRange;
    shader.uniforms.uSunDir = uniforms.uSunDir;
    if (crackCol) shader.uniforms.uCrackColor = { value: crackCol };
    if (edgeAO) {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>
          attribute vec2 aEdge;
          varying vec2 vEdge;
          varying float vSide;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vEdge = aEdge;
          vSide = 1.0 - step(0.6, abs(normal.y));`);
    }
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform vec4 uLanterns[3];
        uniform vec3 uLanternColor;
        uniform float uLanternRange;
        uniform vec3 uSunDir;
        ${edgeAO ? 'varying vec2 vEdge; varying float vSide;' : ''}
        ${crackCol ? `uniform vec3 uCrackColor;
        vec2 _ch(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
        float _crackEdge(vec2 p) {
          vec2 i = floor(p); vec2 f = fract(p);
          float d1 = 8.0; float d2 = 8.0;
          for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
            vec2 g = vec2(float(x), float(y));
            vec2 r = g + _ch(i + g) - f;
            float dd = dot(r, r);
            d2 = min(max(d1, dd), d2);
            d1 = min(d1, dd);
          }
          return 1.0 - smoothstep(0.0, 0.06, sqrt(d2) - sqrt(d1));
        }` : ''}`)
      .replace('#include <roughnessmap_fragment>', ice
        ? `#include <roughnessmap_fragment>
          // snow caps (bright, unsaturated) stay matte; the blue crystal is glossy and wet
          float _snow = smoothstep(0.72, 0.9, min(diffuseColor.r, diffuseColor.g)) * smoothstep(0.2, 0.06, diffuseColor.b - diffuseColor.r);
          roughnessFactor = mix(0.14, 0.62, _snow);`
        : '#include <roughnessmap_fragment>')
      .replace('#include <opaque_fragment>', `
        ${edgeAO ? `outgoingLight *= 1.0 - vSide * (0.15 * (1.0 - smoothstep(0.0, 0.022, vEdge.x)) + 0.11 * (1.0 - smoothstep(0.0, 0.016, vEdge.y)));` : ''}
        vec3 _sunV = normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz);
        float _kf = smoothstep(-0.35, 0.75, dot(normal, _sunV));
        outgoingLight *= mix(vec3(1.0), mix(vec3(0.84, 0.9, 1.05), vec3(1.1, 1.03, 0.9), _kf), ${key.toFixed(2)});
        vec3 _warm = vec3(0.0);
        for (int i = 0; i < 3; i++) {
          vec4 L = uLanterns[i];
          vec3 d = (viewMatrix * vec4(L.xyz, 1.0)).xyz + vViewPosition;
          float dist = length(d);
          float ndl = 0.3 + 0.7 * max(0.0, dot(normal, d / max(dist, 1e-4)));
          _warm += L.w * ndl * (1.0 - smoothstep(0.0, uLanternRange, dist)) / (1.0 + dist * dist * 30.0);
        }
        outgoingLight += diffuseColor.rgb * uLanternColor * _warm;
        float _rim = pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), ${ice ? '2.2' : '3.0'});
        outgoingLight += vec3(1.0, 0.97, 0.92) * _rim * ${rim.toFixed(3)};
        ${ice ? 'outgoingLight += vec3(0.55, 0.85, 1.0) * (1.0 - _snow) * (0.06 + _rim * 0.25);' : ''}
        ${glow ? `float _lum = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
          float _glass = smoothstep(0.5, 0.75, _lum) * smoothstep(0.08, 0.25, diffuseColor.r - diffuseColor.b);
          outgoingLight += vec3(1.0, 0.62, 0.22) * _glass * 1.6;` : ''}
        ${crackCol ? `float _cr = 1.0 - vColor.a;
          outgoingLight = mix(outgoingLight, uCrackColor, _crackEdge(vMapUv * 3.0 + vec2(0.37, 0.11)) * 0.85 * step(0.01, _cr));` : ''}
        #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => key8;
  return mat;
}

/**
 * Procedural blocks of one material in one BatchedMesh (portal) + a room copy made on demand.
 * entries: [{ geometry, proxy, tint: Color }]. The geometries must share their attributes.
 */
export function createBatchLayer({ parent, portalMat, roomMat, renderOrder = 0 }) {
  let portal = null;
  let room = null;
  let geos = [];
  let geoIds = [];
  const handles = [];

  function makeMesh(mat) {
    let verts = 0;
    for (const g of geos) verts += g.attributes.position.count;
    const m = new BatchedMesh(Math.max(1, handles.length), Math.max(3, verts), 0, mat);
    m.frustumCulled = false;
    m.sortObjects = false;
    m.perObjectFrustumCulled = false;
    m.renderOrder = renderOrder;
    const ids = geos.map(g => m.addGeometry(g));
    m.name = `fort-${mat.name || 'batch'}`;
    parent.add(m);
    return { m, ids };
  }

  function build(entries) {
    clear();
    if (!entries.length) return [];
    // blocks with the same size share one geometry (their tint makes each one different)
    const gi = new Map();
    for (const e of entries) {
      if (!gi.has(e.geometry)) { gi.set(e.geometry, geos.length); geos.push(e.geometry); }
      handles.push({ proxy: e.proxy, tint: e.tint.clone(), shade: 1, crack: 0, inRoom: false, removed: false, pid: -1, rid: -1, gi: gi.get(e.geometry), dirty: true });
    }
    const p = makeMesh(portalMat);
    portal = p.m; geoIds = p.ids;
    for (const h of handles) h.pid = portal.addInstance(geoIds[h.gi]);
    return handles.slice();
  }

  function ensureRoom() {
    if (room || !portal) return;
    const r = makeMesh(roomMat);
    room = r.m;
    handles.forEach((h) => {
      h.rid = room.addInstance(r.ids[h.gi]);
      room.setVisibleAt(h.rid, false);
      h.dirty = true;
    });
  }

  function writeColor(mesh, id, h) {
    _v4.set(h.tint.r * h.shade, h.tint.g * h.shade, h.tint.b * h.shade, 1 - h.crack);
    mesh.setColorAt(id, _v4);
  }

  /** Copy every live proxy's transform into the batch (call once a frame). */
  function sync() {
    if (!portal) return;
    let anyRoom = false;
    let anyPortal = false;
    for (let i = 0; i < handles.length; i++) {
      const h = handles[i];
      if (h.removed) continue;
      const p = h.proxy;
      _m.compose(p.position, p.quaternion, p.scale);
      const mesh = h.inRoom ? room : portal;
      const id = h.inRoom ? h.rid : h.pid;
      mesh.setMatrixAt(id, _m);
      if (h.dirty) {
        h.dirty = false;
        writeColor(mesh, id, h);
      }
      if (h.inRoom) anyRoom = true; else anyPortal = true;
    }
    portal.visible = anyPortal;
    if (room) room.visible = anyRoom;
  }

  function setRoom(h, inRoom) {
    if (h.removed || h.inRoom === inRoom) return;
    if (inRoom) ensureRoom();
    if (!room) return;
    h.inRoom = inRoom;
    portal.setVisibleAt(h.pid, !inRoom);
    room.setVisibleAt(h.rid, inRoom);
    h.dirty = true;
  }

  function setShade(h, k) { if (h.shade !== k) { h.shade = k; h.dirty = true; } }
  function setCrack(h, k) { if (h.crack !== k) { h.crack = k; h.dirty = true; } }

  function remove(h) {
    if (h.removed) return;
    h.removed = true;
    if (portal && h.pid >= 0) portal.setVisibleAt(h.pid, false);
    if (room && h.rid >= 0) room.setVisibleAt(h.rid, false);
  }

  function clear() {
    for (const m of [portal, room]) {
      if (!m) continue;
      m.removeFromParent();
      m.dispose();
    }
    portal = null; room = null;
    // geometries belong to the kit's size cache (reused next level); the kit disposes them
    geos = []; geoIds = [];
    handles.length = 0;
  }

  return {
    build, sync, setRoom, setShade, setCrack, remove, clear,
    get meshes() { return [portal, room].filter(Boolean); },
    /** triangles drawn by the live pieces */
    get triangles() {
      let t = 0;
      for (const h of handles) if (!h.removed) t += geos[h.gi].attributes.position.count / 3;
      return Math.round(t);
    },
  };
}

/**
 * One kit model as instances (portal + room copy). Each handle follows a proxy Object3D through a
 * fixed local offset (model origin -> collider centre) and the model's uniform scale; extra lets a
 * caller add a visual-only transform (breathing, trembling, swelling) per frame.
 */
export function createPropLayer({ parent, geometry, portalMat, roomMat, capacity = 16, renderOrder = 0 }) {
  const make = (mat) => {
    const m = new InstancedMesh(geometry, mat, capacity);
    m.instanceMatrix.setUsage(DynamicDrawUsage);
    m.count = 0;
    m.frustumCulled = false;
    m.renderOrder = renderOrder;
    m.visible = false;
    _col.setRGB(1, 1, 1);
    for (let i = 0; i < capacity; i++) m.setColorAt(i, _col);
    parent.add(m);
    return m;
  };
  const portal = make(portalMat);
  const room = make(roomMat);
  const handles = [];

  function add(proxy, offset, scale, tint = null) {
    const h = {
      proxy, offset: offset.clone(), scale, tint: tint ? tint.clone() : new Color(1, 1, 1), shade: 1,
      inRoom: false, removed: false, extra: null, slot: -1, slotRoom: false,
    };
    handles.push(h);
    return h;
  }

  /** world-from-instance matrix for a handle (proxy * offset * scale * extra) into out */
  function matrixOf(h, out) {
    const p = h.proxy;
    out.compose(p.position, p.quaternion, p.scale);
    out.multiply(h.offset);
    if (h.extra) out.multiply(h.extra);
    _m2.makeScale(h.scale, h.scale, h.scale);
    out.multiply(_m2);
    return out;
  }

  function sync() {
    let np = 0; let nr = 0;
    for (let i = 0; i < handles.length; i++) {
      const h = handles[i];
      if (h.removed) { h.slot = -1; continue; }
      const mesh = h.inRoom ? room : portal;
      const idx = h.inRoom ? nr++ : np++;
      if (idx >= capacity) { h.slot = -1; continue; }
      h.slot = idx; h.slotRoom = h.inRoom;
      mesh.setMatrixAt(idx, matrixOf(h, _m));
      _col.setRGB(h.tint.r * h.shade, h.tint.g * h.shade, h.tint.b * h.shade);
      mesh.setColorAt(idx, _col);
    }
    portal.count = Math.min(np, capacity); room.count = Math.min(nr, capacity);
    portal.visible = portal.count > 0; room.visible = room.count > 0;
    if (portal.count) { portal.instanceMatrix.needsUpdate = true; portal.instanceColor.needsUpdate = true; }
    if (room.count) { room.instanceMatrix.needsUpdate = true; room.instanceColor.needsUpdate = true; }
  }

  function clear() {
    handles.length = 0;
    portal.count = 0; room.count = 0;
    portal.visible = false; room.visible = false;
  }

  function dispose() {
    clear();
    for (const m of [portal, room]) { m.removeFromParent(); m.dispose(); }
  }

  return {
    portal, room, handles, add, sync, clear, dispose, matrixOf,
    setRoom(h, v) { h.inRoom = v; },
    setShade(h, k) { h.shade = k; },
    remove(h) { h.removed = true; },
  };
}

// Slingshot Smash fort rendering: a few batched draw calls for a 25-45 piece fort.
//
// - fortShading(): one shader hook for every fort material: warm-sun key vs cool-sky fill on the block's
//   own normal, up to 3 swinging lanterns lighting nearby wood and stone through one vec4[3] uniform
//   (no PointLights), a soft Fresnel rim, crisp contact AO bands at the top / bottom edges of the
//   procedural blocks (aEdge attribute) and the crack overlay (vertex colour alpha).
// - createBatchLayer(): procedural wood / stone blocks of any size merged into ONE plain Mesh per material
//   (geometries baked at metric scale, so nothing stretches), plus a room copy for blocks that fly out
//   through the window (no stencil), made the first time one does.
// - createPropLayer(): one InstancedMesh per kit model (and a room copy), rebuilt compactly each frame.
// Every visual follows a plain Object3D proxy that the physics body moves (visuals stay separate from
// the simulation and the game state).
import {
  BufferGeometry, Float32BufferAttribute, InstancedMesh, Matrix4, Mesh, Quaternion, Vector3, Vector4, Color, DynamicDrawUsage,
} from '@iwsdk/core';

const _m = new Matrix4();
const _m2 = new Matrix4();
const _q = new Quaternion();
const _n = new Vector3();
const _col = new Color();

/** Shared uniforms (one set per game): lantern lights + sun direction. */
export function createFortUniforms() {
  return {
    uLanterns: { value: [new Vector4(), new Vector4(), new Vector4()] },
    uLanternColor: { value: new Color(0xffa040) },
    uLanternRange: { value: 0.5 },
    uSunDir: { value: new Vector3(0.45, 0.8, 0.4).normalize() },
    uTime: { value: 0 },
  };
}

/**
 * Patch a MeshStandardMaterial with the fort look. opts:
 *   edgeAO: procedural blocks (needs the aEdge attribute), crack: sRGB hex of the crack lines (batched
 *   blocks: crack amount = 1 - instance alpha), rim: Fresnel rim strength, glow: lantern-glass mask,
 *   ice: glossy crystal / matte snow split, key: key/fill strength, sail: wind ripple on the upper sail
 *   (sky_sail.glb, model space: the mast foot at y = 0 stays still).
 */
export function fortShading(mat, uniforms, opts = {}) {
  const { edgeAO = false, crack = null, rim = 0.14, glow = false, ice = false, key = 1, sail = false } = opts;
  if ('transmission' in mat) mat.transmission = 0;
  const crackCol = crack === null ? null : new Color(crack);
  const key8 = `fort_${edgeAO ? 'e' : ''}${crack !== null ? 'c' : ''}${glow ? 'g' : ''}${ice ? 'i' : ''}${sail ? 's' : ''}_${rim}_${key}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uLanterns = uniforms.uLanterns;
    shader.uniforms.uLanternColor = uniforms.uLanternColor;
    shader.uniforms.uLanternRange = uniforms.uLanternRange;
    shader.uniforms.uSunDir = uniforms.uSunDir;
    if (crackCol) shader.uniforms.uCrackColor = { value: crackCol };
    if (sail) {
      shader.uniforms.uTime = uniforms.uTime;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>
          uniform float uTime;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          float _k = smoothstep(0.14, 0.7, position.y) * clamp(1.0 - abs(position.x) / 0.32, 0.0, 1.0);
          transformed.z += (0.018 + 0.016 * sin(uTime * 2.2 + position.y * 7.0 + position.x * 5.0)) * _k;
          transformed.x += 0.006 * sin(uTime * 1.7 + position.y * 9.0) * _k;`);
    }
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
 * Procedural blocks of one material merged into ONE plain Mesh (portal) + a room copy made on demand.
 * entries: [{ geometry, proxy, tint: Color }].
 *
 * Why not BatchedMesh: on Quest the game renders in multiview stereo, and BatchedMesh (multi-draw +
 * data textures uploaded inside the multiview pass) did not show there (Kas 2026-12-10) although it
 * did in the emulator. A merged mesh is the plainest draw there is: each block owns a vertex range,
 * and only blocks that moved (or changed tint / shade / crack) are re-transformed on the CPU, so a
 * sleeping fort costs nothing per frame. Hidden blocks collapse to zero-area triangles.
 */
export function createBatchLayer({ parent, portalMat, roomMat, renderOrder = 0 }) {
  let portal = null;
  let room = null;
  const handles = [];
  let total = 0;

  function makeMesh(mat) {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(new Float32Array(total * 3), 3).setUsage(DynamicDrawUsage));
    g.setAttribute('normal', new Float32BufferAttribute(new Float32Array(total * 3), 3).setUsage(DynamicDrawUsage));
    g.setAttribute('color', new Float32BufferAttribute(new Float32Array(total * 4), 4).setUsage(DynamicDrawUsage));
    const uv = new Float32Array(total * 2);
    const edge = new Float32Array(total * 2);
    for (const h of handles) {
      const src = h.geometry.attributes;
      uv.set(src.uv.array.subarray(0, h.count * 2), h.start * 2);
      if (src.aEdge) edge.set(src.aEdge.array.subarray(0, h.count * 2), h.start * 2);
    }
    g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    g.setAttribute('aEdge', new Float32BufferAttribute(edge, 2));
    const m = new Mesh(g, mat);
    m.frustumCulled = false;
    m.matrixAutoUpdate = false;
    m.renderOrder = renderOrder;
    m.name = `fort-${mat.name || 'blocks'}`;
    parent.add(m);
    return m;
  }

  function build(entries) {
    clear();
    if (!entries.length) return [];
    total = 0;
    for (const e of entries) {
      const g = e.geometry.index ? e.geometry.toNonIndexed() : e.geometry;
      const count = g.attributes.position.count;
      handles.push({
        geometry: g, ownsGeo: g !== e.geometry, start: total, count,
        proxy: e.proxy, tint: e.tint.clone(), shade: 1, crack: 0, inRoom: false, removed: false,
        dirty: true, lastPos: new Vector3(NaN, 0, 0), lastQuat: new Quaternion(), lastScale: new Vector3(),
      });
      total += count;
    }
    portal = makeMesh(portalMat);
    return handles.slice();
  }

  function ensureRoom() {
    if (room || !portal) return;
    room = makeMesh(roomMat);
    for (const h of handles) h.dirty = true;
  }

  function writeBlock(mesh, h, show) {
    const pos = mesh.geometry.attributes.position.array;
    const nor = mesh.geometry.attributes.normal.array;
    const col = mesh.geometry.attributes.color.array;
    const src = h.geometry.attributes;
    const sp = src.position.array; const sn = src.normal.array; const sc = src.color?.array ?? null;
    const cs = src.color?.itemSize ?? 3;
    const o3 = h.start * 3; const o4 = h.start * 4;
    if (!show) {
      pos.fill(0, o3, o3 + h.count * 3);
      return;
    }
    const p = h.proxy;
    _m.compose(p.position, p.quaternion, p.scale);
    const e = _m.elements;
    _q.copy(p.quaternion);
    const r = h.tint.r * h.shade; const gg = h.tint.g * h.shade; const b = h.tint.b * h.shade; const a = 1 - h.crack;
    for (let i = 0; i < h.count; i++) {
      const i3 = i * 3;
      const x = sp[i3]; const y = sp[i3 + 1]; const z = sp[i3 + 2];
      pos[o3 + i3] = e[0] * x + e[4] * y + e[8] * z + e[12];
      pos[o3 + i3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
      pos[o3 + i3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      _n.set(sn[i3], sn[i3 + 1], sn[i3 + 2]).applyQuaternion(_q);
      nor[o3 + i3] = _n.x; nor[o3 + i3 + 1] = _n.y; nor[o3 + i3 + 2] = _n.z;
      const i4 = o4 + i * 4; const ic = i * cs;
      col[i4] = (sc ? sc[ic] : 1) * r;
      col[i4 + 1] = (sc ? sc[ic + 1] : 1) * gg;
      col[i4 + 2] = (sc ? sc[ic + 2] : 1) * b;
      col[i4 + 3] = a;
    }
  }

  function flag(mesh, h) {
    const g = mesh.geometry;
    for (const [name, n] of [['position', 3], ['normal', 3], ['color', 4]]) {
      const at = g.attributes[name];
      at.addUpdateRange(h.start * n, h.count * n);
      at.needsUpdate = true;
    }
  }

  /** Re-transform the blocks whose proxy moved (or whose look changed) since last frame. */
  function sync() {
    if (!portal) return;
    let anyRoom = false;
    let anyPortal = false;
    for (let i = 0; i < handles.length; i++) {
      const h = handles[i];
      if (h.removed) continue;
      if (h.inRoom) anyRoom = true; else anyPortal = true;
      const p = h.proxy;
      const moved = !h.lastPos.equals(p.position) || !h.lastQuat.equals(p.quaternion) || !h.lastScale.equals(p.scale);
      if (!moved && !h.dirty) continue;
      h.lastPos.copy(p.position); h.lastQuat.copy(p.quaternion); h.lastScale.copy(p.scale);
      const target = h.inRoom ? room : portal;
      writeBlock(target, h, true);
      flag(target, h);
      if (h.dirty) {
        // the other copy keeps this block collapsed
        const other = h.inRoom ? portal : room;
        if (other) { writeBlock(other, h, false); flag(other, h); }
        h.dirty = false;
      }
    }
    portal.visible = anyPortal;
    if (room) room.visible = anyRoom;
  }

  function setRoom(h, inRoom) {
    if (h.removed || h.inRoom === inRoom) return;
    if (inRoom) ensureRoom();
    if (!room) return;
    h.inRoom = inRoom;
    h.dirty = true;
  }

  function setShade(h, k) { if (h.shade !== k) { h.shade = k; h.dirty = true; } }
  function setCrack(h, k) { if (h.crack !== k) { h.crack = k; h.dirty = true; } }

  function remove(h) {
    if (h.removed) return;
    h.removed = true;
    for (const m of [portal, room]) if (m) { writeBlock(m, h, false); flag(m, h); }
  }

  function clear() {
    for (const m of [portal, room]) {
      if (!m) continue;
      m.removeFromParent();
      m.geometry.dispose();
    }
    portal = null; room = null;
    // block geometries belong to the kit's size cache (reused next level); only drop our own copies
    for (const h of handles) if (h.ownsGeo) h.geometry.dispose();
    handles.length = 0;
    total = 0;
  }

  return {
    build, sync, setRoom, setShade, setCrack, remove, clear,
    get meshes() { return [portal, room].filter(Boolean); },
    /** triangles drawn by the live pieces */
    get triangles() {
      let t = 0;
      for (const h of handles) if (!h.removed) t += h.count / 3;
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

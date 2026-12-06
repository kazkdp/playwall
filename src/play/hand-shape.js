// The shape of a tracked hand, read from the SDK hand adapter's joint poses
// (XRHandVisualAdapter fills `jointTransforms` every frame with WebXR's 25
// joint matrices, relative to the grip space). Games get three numbers out of
// it: how curled the fingers are (0 open, 1 a fist; overall and per finger,
// index to pinky), where the middle of the
// palm is, and which way the palm faces. IWSDK 1.2.0 has pinch and poke but no
// fist or open-palm gesture, so this small reading is custom.
import { Matrix4, Vector3 } from '@iwsdk/core';

const FINGERS = ['index-finger', 'middle-finger', 'ring-finger', 'pinky-finger'];
const _m = new Matrix4(), _j = new Matrix4(), _p = new Vector3(), _q = new Vector3();

// joint position (grip-local) from the packed array
function at(arr, i, out) { return out.set(arr[i * 16 + 12], arr[i * 16 + 13], arr[i * 16 + 14]); }

// Straightness of a finger: distance from its first knuckle to its tip over the
// length of its bones; ~1 straight, ~.4 curled into a fist.
function straightness(arr, idx, name) {
  const ids = ['phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'].map(b => idx[`${name}-${b}`]);
  if (ids.some(i => i === undefined)) return null;
  const a = at(arr, ids[0], new Vector3());
  let len = 0;
  const prev = a.clone();
  for (let k = 1; k < 4; k++) { at(arr, ids[k], _p); len += _p.distanceTo(prev); prev.copy(_p); }
  return len > 1e-4 ? prev.distanceTo(a) / len : null;
}

const indexCache = new WeakMap();
function jointIndex(spaces) {
  let idx = indexCache.get(spaces);
  if (!idx || idx.n !== spaces.length) { idx = { n: spaces.length }; spaces.forEach((s, i) => { idx[s.jointName] = i; }); indexCache.set(spaces, idx); }
  return idx;
}

const _t = new Vector3(), _w = new Vector3();

// adapter: the SDK hand adapter; grip: the player's grip Object3D for that
// side; inv: world -> wall matrix. Returns null without joint data.
export function handShape(adapter, grip, inv) {
  const arr = adapter?.jointTransforms, spaces = adapter?.jointSpaces;
  if (!arr || !spaces?.length || !grip) return null;
  const idx = jointIndex(spaces);
  let sum = 0, n = 0;
  const fingers = [];
  for (const f of FINGERS) { const s = straightness(arr, idx, f); const c = s === null ? null : Math.min(1, Math.max(0, (.93 - s) / .45)); fingers.push(c); if (c !== null) { sum += c; n++; } }
  const mc = idx['middle-finger-metacarpal'], mp = idx['middle-finger-phalanx-proximal'];
  if (!n || mc === undefined || mp === undefined) return null;
  _m.multiplyMatrices(inv, grip.matrixWorld);
  // middle of the palm: between the middle finger's metacarpal joint and its knuckle
  at(arr, mc, _p); at(arr, mp, _q); _p.lerp(_q, .55).applyMatrix4(_m);
  // palm direction: WebXR joints have -Y pointing out of the palm side of the hand
  _j.fromArray(arr, mc * 16);
  _q.set(-_j.elements[4], -_j.elements[5], -_j.elements[6]).transformDirection(_m);

  // Fingertip pinch midpoint & strength (thumb-tip to index-finger-tip) + wrist position
  let tip = { x: _p.x, y: _p.y, z: _p.z }, pinch = 0;
  const tt = idx['thumb-tip'], it = idx['index-finger-tip'];
  if (tt !== undefined && it !== undefined) {
    at(arr, tt, _t).applyMatrix4(_m);
    at(arr, it, _w).applyMatrix4(_m);
    const d = _t.distanceTo(_w);
    pinch = Math.min(1, Math.max(0, (0.075 - d) / 0.048));
    _t.lerp(_w, 0.5);
    tip = { x: _t.x, y: _t.y, z: _t.z };
  }
  let wrist = { x: _p.x, y: _p.y, z: _p.z };
  const wr = idx['wrist'];
  if (wr !== undefined) {
    at(arr, wr, _w).applyMatrix4(_m);
    wrist = { x: _w.x, y: _w.y, z: _w.z };
  }

  return {
    curl: sum / n,
    fingers,
    palm: { x: _p.x, y: _p.y, z: _p.z },
    normal: { x: _q.x, y: _q.y, z: _q.z },
    tip,
    pinch,
    wrist,
  };
}

import { LIMITS } from './placement-math.js';
export const KEY = 'playwall.wall-anchor.v1';
export function decodeSaved(raw) {
  if (raw === null) return {kind:'empty'};
  try {
    const r = JSON.parse(raw);
    if (r?.schema !== 1 || typeof r.handle !== 'string' || !r.handle.trim() ||
      !Number.isFinite(r.width) || !Number.isFinite(r.height) ||
      r.width < LIMITS.minWidth || r.width > LIMITS.maxWidth ||
      r.height < LIMITS.minHeight || r.height > LIMITS.maxHeight) return {kind:'invalid'};
    return {kind:'saved',handle:r.handle,width:r.width,height:r.height};
  } catch {return {kind:'invalid'};}
}
export function readSaved(storage) {
  try {return decodeSaved(storage.getItem(KEY));} catch {return {kind:'unavailable'};}
}
export function saveWall(storage, handle, width, height) {
  const raw=JSON.stringify({schema:1,handle,width,height});
  if(decodeSaved(raw).kind!=='saved') return false;
  try {storage.setItem(KEY,raw);return true;} catch {return false;}
}
export function clearWall(storage) {
  try {storage.removeItem(KEY);return true;} catch {return false;}
}
export function usablePose(pose) {
  const t=pose?.transform, p=t?.position, q=t?.orientation;
  return Boolean(!pose?.emulatedPosition && p && q &&
    [p.x,p.y,p.z,q.x,q.y,q.z,q.w].every(Number.isFinite) &&
    Math.abs(Math.hypot(q.x,q.y,q.z,q.w)-1)<.02);
}

// A set wall must not move (Kas, 2026-12-07). Quest re-estimates every anchor
// all the time, so its pose wobbles by a few centimetres for a moment when you
// look away and back or move your hands in front of the cameras, then settles.
// Following that every frame made the whole wall (and every game on it) shift
// and settle. So the wall takes the anchor's pose once and then holds still in
// the room. It only follows the anchor again when the anchor has really moved
// (a re-localisation: far, and for a while, not a wobble), or straight after a
// reference-space reset or a tracking gap, where the room coordinates may have
// changed underneath it.
export const HOLD = Object.freeze({ moveM: 0.12, turnRad: 5 * Math.PI / 180, settleMs: 1200 });
// held: {x,y,z,yaw} the wall's pose now; seen: {x,y,z,yaw} the anchor's pose
// this frame. state: {since} kept between frames. Returns true to follow.
export function shouldFollow(held, seen, now, state, hold = HOLD) {
  const d = Math.hypot(seen.x - held.x, seen.y - held.y, seen.z - held.z);
  const turn = Math.abs(Math.atan2(Math.sin(seen.yaw - held.yaw), Math.cos(seen.yaw - held.yaw)));
  if (d < hold.moveM && turn < hold.turnRad) { state.since = null; return false; }
  state.since ??= now;
  if (now - state.since < hold.settleMs) return false;
  state.since = null;
  return true;
}

// A saved wall in another room (Kas, 2026-12-15: set in the living room, then
// a new boundary in the shed, and the wall never showed until he cleared the
// browser history). The Quest can hand back an old room's anchor at a spot
// that makes no sense here (metres away, through a real wall, under the
// floor). A restored wall is used only if it comes back within reach of the
// adult and at a sensible height (local-floor: y is height above the floor);
// otherwise setup starts fresh in front of them. The old save is replaced as
// soon as the new wall is set.
export const REACH = Object.freeze({ nearM: 4, minY: 0.3, maxY: 2.6, lostM: 8, lostMs: 5000 });
export function reachable(wall, viewer, reach = REACH) {
  const d = Math.hypot(wall.x - viewer.x, wall.z - viewer.z);
  return Number.isFinite(d) && d <= reach.nearM && wall.y >= reach.minY && wall.y <= reach.maxY;
}
// A set wall that ends up far out of reach for a while (a re-localisation into
// the wrong room) comes back in front of the adult to be placed again.
// state: {since} kept between frames. Returns true when it is lost.
export function wallLost(wall, viewer, now, state, reach = REACH) {
  const d = Math.hypot(wall.x - viewer.x, wall.z - viewer.z);
  const far = !(d <= reach.lostM) || wall.y < -1 || wall.y > 4;
  if (!far) { state.since = null; return false; }
  state.since ??= now;
  return now - state.since >= reach.lostMs;
}
// "Place the wall again" on the start page: forget the saved spot now, and
// remember its handle so the next session can delete the Quest's copy.
export const FORGET_KEY = 'playwall.wall-anchor.forget';
export function forgetWall(storage) {
  const saved = readSaved(storage);
  try {
    if (saved.kind === 'saved') storage.setItem(FORGET_KEY, saved.handle);
    storage.removeItem(KEY);
    return true;
  } catch { return false; }
}
// The handle to delete from the Quest (once, at the next session), or null.
export function takeForgotten(storage) {
  try {
    const id = storage.getItem(FORGET_KEY);
    storage.removeItem(FORGET_KEY);
    return typeof id === 'string' && id.trim() ? id : null;
  } catch { return null; }
}

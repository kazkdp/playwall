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

// Prefer the IWSDK input manager. Physical near-pinch fallback is intentionally
// scoped to setup handles, because trackedSources may not emit select events.
export function pinchActive(distance, previously) {
  return Number.isFinite(distance) && (previously ? distance < .036 : distance < .021);
}
export function activeSources(session, xr) {
  const byKey=new Map();
  for(const source of [...Array.from(session.trackedSources??[]), ...Array.from(session.inputSources??[])]) {
    if(!source) continue;
    byKey.set(source.handedness==='left'||source.handedness==='right' ? source.handedness+':'+(source.hand?'hand':'controller') : source,source);
  }
  for(const side of ['left','right']) {
    const source=xr?.getPrimaryInputSource?.(side);
    if(source) byKey.set(side+':'+(source.hand?'hand':'controller'),source);
  }
  return [...byKey.values()];
}
export function controllerDown(source) {
  return [0,1].some(i=>{const b=source.gamepad?.buttons?.[i];return b && (b.pressed||b.value>.55);});
}

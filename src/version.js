// Is this page older than the site? GitHub Pages replaces the whole site on
// every update and lets browsers keep pages for 10 minutes, so a Quest tab
// opened before an update kept running old code (and, before old files were
// kept online, could not load games at all). On Enter, a page that is behind
// reloads itself once with a fresh address (so no cached copy is used)
// before going into mixed reality.
/* global __BUILD_ID__ */
const BUILD = typeof __BUILD_ID__ === 'string' ? __BUILD_ID__ : 'dev';

export async function latestBuild(fetcher = globalThis.fetch) {
  try {
    const r = await fetcher(`./version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!r.ok) return null;
    const v = await r.json();
    return typeof v?.build === 'string' ? v.build : null;
  } catch { return null; }
}

// The newest build seen on the server (checked in the background, so pressing
// Enter never waits on the network: entering XR needs the tap to be fresh).
let newest = null;
export async function checkForUpdate(fetcher) {
  if (BUILD === 'dev' || BUILD.startsWith('local-')) return null;
  const latest = await latestBuild(fetcher);
  if (latest) newest = latest;
  return newest;
}
// Reloads (and returns true) if the site has a newer build than this page.
// Tries each new build once, so a slow server can never cause a reload loop.
export function reloadIfStale(win = globalThis.window, latest = newest) {
  if (!latest || latest === BUILD) return false;
  const key = 'playwall.reloaded-for';
  try { if (win.sessionStorage.getItem(key) === latest) return false; win.sessionStorage.setItem(key, latest); } catch {}
  // Keep what the visit asked for (?sharp=1 and the like, testing.js).
  const params = new URLSearchParams(win.location.search ?? '');
  params.set('v', latest);
  win.location.replace(`${win.location.pathname}?${params}`);
  return true;
}
export const thisBuild = BUILD;

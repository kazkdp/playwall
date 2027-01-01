import { World } from '@iwsdk/core';
import projectOptions from 'virtual:iwsdk-project';
import { WallSystem } from './wall/wall-system.js';
import { PlaySystem } from './play/play-system.js';
import { guardFrames } from './frame-guard.js';
import { checkForUpdate, reloadIfStale, thisBuild } from './version.js';
import { edges, readoutWanted, sharpness } from './testing.js';
import { startReadout } from './readout.js';
import { readSaved, forgetWall } from './wall/wall-anchor.js';

const el = id => document.getElementById(id);
const enter = el('enter'), status = el('status');

async function start() {
  const world = await World.create(el('scene'), projectOptions);
  // The wall is always loaded. PlaySystem runs the honeycomb and the games on it.
  world.registerSystem(WallSystem);
  world.registerSystem(PlaySystem, { priority: 1 });
  guardFrames(world, key => { (window.__frameErrors ??= []).push(key); });

  // The frame rate and what slows it, above every game (testing.js turns it off).
  if (readoutWanted()) startReadout(world, world.getSystem(PlaySystem), { build: thisBuild, sharp: sharpness(), edges: edges(), errors: () => window.__frameErrors ?? [] });

  // Sharper picture on Quest: render above the default resolution and blur the
  // edges of the view less (three.js WebXR settings; set before the session starts).
  world.renderer.xr.setFramebufferScaleFactor(sharpness());
  world.renderer.xr.setFoveation(edges());

  const supported = Boolean(await navigator.xr?.isSessionSupported('immersive-ar'));
  enter.disabled = !supported;
  // A saved wall reopens where it was set. In another room (or to move it),
  // the adult forgets that spot here, and setup starts fresh in front of them
  // (Kas, 2026-12-15: in a new room the wall never showed until he cleared
  // the browser history).
  const replace = el('replace');
  const store = (() => { try { return window.localStorage; } catch { return null; } })();
  replace.hidden = !(store && readSaved(store).kind === 'saved');
  replace.addEventListener('click', () => {
    if (store && forgetWall(store)) { replace.hidden = true; status.textContent = 'Done. You will place the wall again when you enter.'; }
  });
  status.textContent = supported ? 'Ready. Keep clear of the real wall and furniture.' : 'Open this page in Quest Browser for mixed reality.';
  enter.addEventListener('click', async () => {
    // A page loaded before the last site update reloads first (src/version.js).
    if (reloadIfStale()) { status.textContent = 'PlayWall was updated. Loading the new version…'; return; }
    try { await world.launchXR(); }
    catch (error) { status.textContent = 'Could not start mixed reality: ' + error.message; }
  });
  world.visibilityState.subscribe(value => {
    el('launch').hidden = value !== 'non-immersive';
    if (value === 'non-immersive') void checkForUpdate(); // back on the page: was the site updated?
  });
  void checkForUpdate();
  setInterval(() => { if (world.visibilityState.value === 'non-immersive') void checkForUpdate(); }, 60000);
}
start().catch(error => { console.error(error); status.textContent = 'Startup failed: ' + error.message; });

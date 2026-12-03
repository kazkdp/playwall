import './style.css';
import { World, SessionMode, ReferenceSpaceType } from '@iwsdk/core';
import { createWall } from './wall/create-wall.js';

const container = document.getElementById('scene-container');
const status = document.getElementById('status');
const enter = document.getElementById('enter');
const launch = document.getElementById('launch');

async function start() {
  const world = await World.create(container, {
    xr: {
      sessionMode: SessionMode.ImmersiveAR,
      referenceSpace: { type: ReferenceSpaceType.LocalFloor, required: true },
      offer: 'none',
      features: { handTracking: true, planeDetection: true, meshDetection: true, anchors: true },
    },
    features: { locomotion: false, grabbing: false, physics: false, sceneUnderstanding: { showWireFrame: false } },
    render: { camera: { position: [0, 1.35, 0.6], lookAt: [0, 1.35, -1.6] } },
  });
  const wall = createWall();
  world.createTransformEntity(wall);
  let supported = false;
  try { supported = Boolean(await navigator.xr?.isSessionSupported('immersive-ar')); }
  catch (error) { console.warn('AR support check failed', error); }
  status.textContent = supported ? 'Ready. Enter mixed reality to test the SDK.' : 'Desktop preview. Mixed reality is not available in this browser.';
  enter.disabled = !supported;
  // SDK owns the XR session. Never start a parallel renderer or session.
  enter.addEventListener('click', () => {
    try { world.launchXR(); status.textContent = 'Requesting mixed reality. Accept any headset prompts; retry if it does not start.'; }
    catch (error) { status.textContent = 'XR launch error: ' + String(error); }
  });
  world.visibilityState.subscribe(value => {
    launch.hidden = value !== 'non-immersive';
    if (!launch.hidden && supported) status.textContent = 'Ready. Enter mixed reality to test the SDK.';
  });
}
start().catch(error => {
  console.error(error);
  status.textContent = 'Startup failed: ' + String(error);
  enter.disabled = true;
});

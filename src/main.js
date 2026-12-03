import './style.css';
import { World, SessionMode, ReferenceSpaceType } from '@iwsdk/core';
import { installWallSetup } from './wall/setup-wall.js';

const container = document.getElementById('scene-container');
const status = document.getElementById('status');
const enter = document.getElementById('enter');
const launch = document.getElementById('launch');

async function start() {
  const world = await World.create(container, {
    xr: {
      sessionMode: SessionMode.ImmersiveAR,
      referenceSpace: { type: ReferenceSpaceType.LocalFloor, required: true },
      offer: 'once',
      features: { handTracking: true, planeDetection: true, meshDetection: true, anchors: true },
    },
    features: { locomotion: false, grabbing: false, physics: false, sceneUnderstanding: { showWireFrame: false } },
    render: { camera: { position: [0, 1.35, 0.6], lookAt: [0, 1.35, -1.6] } },
  });
  const reset=document.getElementById('reset-wall');
  const wallStatus=document.getElementById('wall-status');
  const setup=installWallSetup(world,{onStatus:message=>wallStatus.textContent=message});
  reset.addEventListener('click',()=>{if(confirm('Forget the saved wall position and set up again?')) setup.forgetSaved();});
  let supported = false;
  try { supported = Boolean(await navigator.xr?.isSessionSupported('immersive-ar')); }
  catch (error) { console.warn('AR support check failed', error); }
  status.textContent = supported ? 'Ready to enter your room.' : 'Open on your Quest to enter mixed reality.';
  enter.disabled = !supported;
  enter.addEventListener('click', () => {
    try { world.launchXR(); status.textContent = 'Requesting mixed reality. Accept any headset prompts; retry if it does not start.'; }
    catch (error) { status.textContent = 'XR launch error: ' + String(error); }
  });
  world.visibilityState.subscribe(value => {
    launch.hidden = value !== 'non-immersive';
    document.body.classList.toggle('immersive',launch.hidden);
    if (!launch.hidden && supported) status.textContent = 'Ready to enter your room.';
  });
}
start().catch(error => {
  console.error(error);
  status.textContent = 'Startup failed: ' + String(error);
  enter.disabled = true;
});

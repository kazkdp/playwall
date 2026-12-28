// Browser integration check for the near-plane mask and real IWER joint poses.
// The test runs in memory. No dev server, downloaded browser or XR hardware.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { build } from 'esbuild';

const executablePath=[chromium.executablePath(),'/usr/bin/google-chrome','/usr/bin/chromium']
  .find(path=>existsSync(path));

test('Quest 3 emulation renders a stereo aperture, surrounds on entry, exits and accepts a fingertip',
  {skip:executablePath?false:'Chrome not installed',timeout:60000},async t=>{
    const {outputFiles}=await build({
      stdin:{resolveDir:fileURLToPath(new URL('.',import.meta.url)),contents:`
        import * as T from 'three';
        import { XRDevice,metaQuest3 } from 'iwer';
        import game from './game.js';
        import { inRoom } from './search.js';
        import { places } from './nooks.js';
        window.exercise=()=> (${exercise.toString()})(T,XRDevice,metaQuest3,game,inRoom,places);
      `},
      bundle:true,format:'esm',write:false,platform:'browser',target:'chrome120',
      define:{'import.meta.env.DEV':'false'},logLevel:'silent'
    });
    const browser=await chromium.launch({executablePath,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
    try {
      const page=await browser.newPage();
      page.setDefaultTimeout(12000);
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
      await page.route('**/*',route=>{
        const path=new URL(route.request().url()).pathname;
        if(path==='/')return route.fulfill({contentType:'text/html',body:'<body><script type="module" src="/check.js"></script></body>'});
        if(path==='/check.js')return route.fulfill({contentType:'text/javascript',body:outputFiles[0].text});
        return route.abort();
      });
      await page.goto('https://peek.test/');
      assert.deepEqual(errors,[]);
      const result=await page.evaluate(()=>window.exercise());
      t.diagnostic(JSON.stringify(result));
      assert.deepEqual(errors,[]);
      assert.ok(result.stereo && result.hand);
      assert.ok(result.closed);
      assert.deepEqual(result.window,[true,true]);
      assert.ok(result.turns.every(Boolean) && result.turns.length===8);
      assert.deepEqual(result.inside,[true,true]);
      assert.ok(result.entered && result.withdrew);
      assert.ok(result.gapClosed);
      assert.ok(result.pushDistance<.04 && result.distance<.04 && result.revealed && result.hidden);
      assert.equal(result.found,1);
      assert.equal(result.glError,0);
    } finally {await browser.close();}
  });

async function exercise(T,XRDevice,metaQuest3,game,inRoom,places){
  const device=new XRDevice(metaQuest3);
  device.installRuntime({forceInstall:true});
  device.primaryInputMode='hand';
  device.hands.right.connected=true;
  device.position.set(0,1.55,0);
  const session=await navigator.xr.requestSession('immersive-ar',{requiredFeatures:['local-floor','hand-tracking']});
  const ref=await session.requestReferenceSpace('local-floor');
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=64;
  const xr=canvas.getContext('webgl2',{xrCompatible:true,stencil:true});
  session.updateRenderState({baseLayer:new XRWebGLLayer(session,xr)});
  const scene=new T.Scene(),head=new T.Group(),group=new T.Group();
  scene.add(head,group);
  const renderer=new T.WebGLRenderer({alpha:true,stencil:true,antialias:false});
  renderer.setSize(96,96);
  const gl=renderer.getContext(),pixel=new Uint8Array(4);
  let views,tip;
  function sample(){
    return new Promise((resolve,reject)=>session.requestAnimationFrame((_,frame)=>{
      try {
        const pose=frame.getViewerPose(ref);
        head.position.copy(pose.transform.position);
        head.quaternion.copy(pose.transform.orientation);
        views=pose.views.map(v=>v.transform);
        const right=Array.from(session.inputSources).find(s=>s.handedness==='right' && s.hand);
        if(right)tip=frame.getJointPose(right.hand.get('index-finger-tip'),ref)?.transform.position;
        resolve();
      } catch(e){reject(e);}
    }));
  }
  await sample();await sample();
  // Sampled poses advance at 20 ms per tick. Shader compilation and
  // synchronous GPU readback are not missing tracking samples.
  let ms=0;
  const inst=game.create({group,head,trackingClock:{now:()=>ms},room:{setPortal(){}},space:()=>({scanned:true,x0:-4,x1:4,z0:-4,z1:4})});
  const {state}=inst;
  inst.opened();
  const tick=(n,tips=[])=>{for(let i=0;i<n;i++){ms+=20;inst.update(.02,0,tips,[]);}};
  function render(full){
    return views.map(v=>{
      const camera=new T.PerspectiveCamera(80,1,.05,25);
      camera.position.copy(v.position);
      camera.quaternion.copy(v.orientation);
      renderer.render(scene,camera);
      function visible(x,y){
        gl.readPixels(x,y,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
        return pixel[3]>128;
      }
      return visible(48,48) && visible(12,88)===full;
    });
  }
  for(let i=0;i<900 && state.phase!=='search';i++)tick(1);
  Object.assign(state.search,{target:0,spot:2,bolt:false});
  state.search.themes[0]=5;
  tick(1);render(false);
  tick(160);
  const closed=state.active===-1 && !state.search.revealed && !state.search.seen.size;
  // The poses below assume the opening straight ahead.
  const gate=state.gates[0];
  async function move(z,x=0,yaw=0) {
    device.position.set(gate.x+x,1.55,gate.z+z);
    device.quaternion.set(0,Math.sin(yaw/2),0,Math.cos(yaw/2));
    await sample();tick(12);
  }
  for(const dz of [1,.68,.44,.33])await move(dz);
  const aperture=render(false);
  for(const dz of [.19,.09,.014,-.035])await move(dz);
  const entered=state.inside,inside=render(true);
  const turns=[];
  for(const side of [-1,1]){
    // A shallow turn moves the eyes back across the original plane.
    // Also look across the scene at the new maximum usable lean.
    await move(.09,.22*side,-side*Math.PI/2);
    turns.push(...render(true).map(ok=>ok && state.inside && state.active===state.search.target));
    await move(-.12);
    await move(-.294,.14*side,-side*Math.PI/2);
    turns.push(...render(true).map(ok=>ok && state.inside && state.active===state.search.target));
    await move(-.035);
  }
  await move(.18);
  const withdrew=!state.inside;
  await move(-.035);
  const reentered=state.inside;
  ms+=300;tick(1);
  const gapClosed=reentered && !state.inside && state.active===-1;
  await move(.18);
  const toy=group.getObjectByName('Peek');
  if(!tip)throw Error('Missing emulated right hand');
  const hidden=toy.visible && toy.position.z<gate.z-.6 && !state.search.revealed;
  const cover=inRoom(new T.Vector3(),gate,places(state.search.themes[0],state.search.visits[0])[2]);
  const hand=device.hands.right.position;
  async function touch(p){
    const offset=p.clone().sub(tip);
    hand.set(hand.x+offset.x,hand.y+offset.y,hand.z+offset.z);
    await sample();await sample();
    const distance=p.distanceTo(tip);
    tick(2,[{id:'right',x:tip.x,y:tip.y,d:tip.z}]);
    return distance;
  }
  const pushDistance=await touch(cover);
  tick(30);render(false);
  const revealed=state.search.revealed;
  const distance=await touch(toy.position);
  const glError=gl.getError();
  inst.dispose();renderer.dispose();await session.end();
  return {stereo:views.length===2,hand:!!tip,closed,turns,window:aperture,inside,entered,withdrew,gapClosed,hidden,pushDistance,distance,revealed,active:state.active,found:state.found,glError};
}

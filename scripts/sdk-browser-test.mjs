// Real Chromium + Meta IWER + actual IWSDK World. No synthetic app pointer events.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
const url='http://127.0.0.1:5178/interaction-lab/?iwer=1';
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','5178','--strictPort'],{stdio:'inherit'});
let browser;
try {
  for(let i=0;i<60;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,500));}
  browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
  const page=await browser.newPage({viewport:{width:1000,height:800}});
  const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error('BROWSER',e.message)});
  await page.goto(url);
  await page.locator('#enter:not([disabled])').waitFor({timeout:60000});
  await page.locator('#enter').click();
  await page.waitForFunction(()=>window.__labState?.().session,{timeout:30000});
  const state=()=>page.evaluate(()=>window.__labState());
  const hand=async(anchor,target,pinch=0)=>page.evaluate(({anchor,target,pinch})=>{
    const h=window.__labDevice.hands.right;
    h.updatePinchValue(pinch);h.setPin({anchor,target});
  },{anchor,target,pinch});
  await page.waitForTimeout(800);
  const before=await state();
  console.log('Initial SDK scene',JSON.stringify(before));
  // IWER drives a real WebXR hand. Target the grasp point and let the SDK
  // decide whether to grab. We assert actual transforms, never set them.
  await hand('grasp',[-.27,1.25,-.58],0);await page.waitForTimeout(700);
  await hand('grasp',[-.27,1.25,-.58],1);await page.waitForTimeout(800);
  await hand('grasp',[-.10,1.38,-.58],1);await page.waitForTimeout(800);
  const moved=await state();console.log('After near pinch',JSON.stringify(moved));
  await hand('grasp',[-.10,1.38,-.58],0);await page.waitForTimeout(500);
  assert.ok(moved.tiles['Near move'].grabFrames>0,'SDK did not acquire near hand pinch');
  assert.ok(Math.hypot(...moved.tiles['Near move'].position.map((v,i)=>v-before.tiles['Near move'].position[i]))>.05,'Near tile did not move');
  assert.equal((await state()).tiles['Near move'].grabbed,false,'Grab did not release');
  // Poke with open index from front through the button then withdraw.
  await page.evaluate(()=>{window.__labDevice.hands.right.poseId='point';});
  await hand('index-finger-tip',[0,.92,-.43],0);await page.waitForTimeout(350);
  await hand('index-finger-tip',[0,.92,-.58],0);await page.waitForTimeout(500);
  await hand('index-finger-tip',[0,.92,-.43],0);await page.waitForTimeout(350);
  const after=await state();console.log('After poke',JSON.stringify(after));
  assert.ok(after.tiles['Touch button'].presses>0,'SDK fingertip poke did not register');
  assert.deepEqual(errors,[]);
  await mkdir('test-evidence',{recursive:true});await page.screenshot({path:'test-evidence/sdk-lab.png'});
  console.log('PASS: actual IWER near pinch movement, release and fingertip press');
} finally {
  if(browser)await browser.close();
  server.kill();
}

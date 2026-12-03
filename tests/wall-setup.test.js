import test from 'node:test';
import assert from 'node:assert/strict';
import { installWallSetup } from '../src/wall/setup-wall.js';

const orientation={x:0,y:0,z:0,w:1};
function pose(x,y,z){return {transform:{position:{x,y,z},orientation},emulatedPosition:false};}
function fakeTarget(){
  const listeners=new Map();
  return {
    addEventListener(name,fn){if(!listeners.has(name))listeners.set(name,new Set());listeners.get(name).add(fn);},
    removeEventListener(name,fn){listeners.get(name)?.delete(fn);},
    emit(name,event){for(const fn of listeners.get(name)??[])fn(event);}
  };
}
function harness(){
  const oldDocument=globalThis.document;
  const oldStorage=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  const map=new Map();
  globalThis.document={createElement(){return {getContext(){return {fillRect(){},fillText(){}};}};}};
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)}});
  let frameCallback;
  const source={hand:new Map([['index-finger-tip',{}]]),targetRaySpace:{}};
  const session={...fakeTarget(),visibilityState:'visible',inputSources:[source]};
  let tip=pose(0,1.35,-.755),ray=pose(0,1.35,0);
  const frame={getViewerPose:()=>pose(0,1.53,0),getJointPose:()=>tip,getPose:()=>ray};
  const world={xrSession:session,xrReferenceSpace:fakeTarget(),createTransformEntity(){},onXRFrame(fn){frameCallback=fn;}};
  let status='';
  const {root}=installWallSetup(world,{onStatus:m=>{status=m;}});
  const tick=()=>frameCallback(frame);
  tick();tick();
  const start=()=>{session.emit('selectstart',{frame,inputSource:source});tick();};
  const end=()=>{session.emit('selectend',{frame,inputSource:source});tick();};
  return {root,source,session,tick,start,end,setTip:p=>{tip=p;},setRay:p=>{ray=p;},getStatus:()=>status,
    handle:type=>root.children.find(h=>h.userData.type===type),
    close(){session.emit('end',{});globalThis.document=oldDocument;if(oldStorage)Object.defineProperty(globalThis,'localStorage',oldStorage);else delete globalThis.localStorage;}};
}
function closeTo(actual,expected){assert.ok(Math.abs(actual-expected)<1e-6,`expected ${expected}, got ${actual}`);}
test('direct pinch on Move changes actual wall position and release stops movement',()=>{
  const h=harness();
  try {
    h.start();h.setTip(pose(.25,1.55,-.655));h.tick();
    closeTo(h.root.position.x,.25);closeTo(h.root.position.y,1.55);closeTo(h.root.position.z,-.75);
    h.end();h.setTip(pose(.55,1.55,-.655));h.tick();closeTo(h.root.position.x,.25);
  } finally {h.close();}
});
test('ray selection on Move can reposition the wall',()=>{
  const h=harness();
  try {
    h.setTip(null);h.start();h.setRay(pose(.3,1.35,0));h.tick();
    closeTo(h.root.position.x,.3);h.end();
  } finally {h.close();}
});
test('direct pinch rotates the wall',()=>{
  const h=harness();
  try {
    h.setTip(pose(0,1.92,-.755));h.start();h.setTip(pose(.2,1.92,-.755));h.tick();closeTo(h.root.rotation.y,.6);h.end();
  } finally {h.close();}
});
test('corner resize changes dimensions and keeps the opposite edge fixed',()=>{
  const h=harness();
  try {
    h.setTip(pose(.8,1.8,-.755));h.start();h.setTip(pose(1,1.9,-.755));h.tick();
    closeTo(h.root.position.x,.1);closeTo(h.root.position.y,1.4);
    closeTo(h.root.children[0].scale.x,1.8/1.6);closeTo(h.root.children[0].scale.y,1/.9);h.end();
  } finally {h.close();}
});
test('lock selection hides movement handles and rejects movement while locked',()=>{
  const h=harness();
  try {
    const p=h.handle('lock').getWorldPosition(h.root.position.clone());h.setTip(pose(p.x,p.y,p.z));h.start();h.tick();
    assert.match(h.getStatus(),/LOCKED/);assert.equal(h.handle('move').visible,false);assert.equal(h.handle('unlock').visible,true);
    h.end();h.setTip(pose(0,1.35,-.755));h.start();h.setTip(pose(.4,1.35,-.755));h.tick();closeTo(h.root.position.x,0);
  } finally {h.close();}
});

test('only lock location changes for low placement; original move remains functional',()=>{
  const h=harness();try{
    h.start();h.setTip(pose(0,.45,-.755));h.tick();h.end();
    closeTo(h.root.position.y,.45);
    const p=h.handle('lock').getWorldPosition(h.root.position.clone());assert.ok(p.y>=.99);closeTo(p.x,.34);
    h.setTip(pose(p.x,p.y,p.z));h.start();h.tick();assert.match(h.getStatus(),/LOCKED/);assert.equal(h.handle('move').visible,false);
  }finally{h.close();}
});

// Isolated lab: no setup-wall.js, custom hit testing, anchor storage, or input polling.
import { World, SessionMode, ReferenceSpaceType, RayInteractable, PokeInteractable, OneHandGrabbable, DistanceGrabbable, MovementMode, Grabbed, Hovered, Pressed, BoxGeometry, Mesh, MeshBasicMaterial, CanvasTexture, PlaneGeometry } from '@iwsdk/core';

const el=id=>document.getElementById(id);
const records={};
let world;
function makeTile(name,text,color,pos,w,h,depth=.06) {
  const mesh=new Mesh(new BoxGeometry(w,h,depth),new MeshBasicMaterial({color}));
  mesh.name=name; mesh.position.set(...pos);
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=256;
  const ctx=canvas.getContext('2d');ctx.fillStyle='#162b40';ctx.fillRect(0,0,512,256);
  ctx.fillStyle='#ffffff';ctx.font='bold 56px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,256,128,480);
  const face=new Mesh(new PlaneGeometry(w-.025,h-.025),new MeshBasicMaterial({map:new CanvasTexture(canvas)}));face.position.z=depth/2+.001;mesh.add(face);
  const entity=world.createTransformEntity(mesh);
  records[name]={entity,mesh,baseColor:color,presses:0,wasPressed:false,grabFrames:0};
  return entity;
}
function snapshot() {
  return Object.fromEntries(Object.entries(records).map(([name,r])=>[name,{position:r.mesh.position.toArray(),rotation:[r.mesh.rotation.x,r.mesh.rotation.y,r.mesh.rotation.z],grabbed:r.entity.hasComponent(Grabbed),pressed:r.entity.hasComponent(Pressed),hovered:r.entity.hasComponent(Hovered),presses:r.presses,grabFrames:r.grabFrames}]));
}
async function start(){
  // Development-only emulator; Vite removes this branch from deployed builds.
  if(import.meta.env.DEV && new URLSearchParams(location.search).has('iwer')) {
    const {XRDevice,metaQuest3}=await import('iwer');
    const device=new XRDevice(metaQuest3);device.installRuntime({forceInstall:true});device.position.set(0,1.6,0);
    device.primaryInputMode='hand';window.__labDevice=device;
  }
  world=await World.create(el('scene'),{
    xr:{sessionMode:SessionMode.ImmersiveAR,referenceSpace:{type:ReferenceSpaceType.LocalFloor,required:true},offer:'none',features:{handTracking:true}},
    features:{grabbing:{useHandPinchForGrab:true},locomotion:false,physics:false},
    render:{camera:{position:[0,1.4,.5],lookAt:[0,1.4,-.7]}}
  });
  // Each entity uses ONE SDK grabbing component. No competing custom handler.
  makeTile('Near move','PINCH & MOVE',0x65dfbd,[-.27,1.25,-.58],.35,.23)
    .addComponent(RayInteractable).addComponent(OneHandGrabbable,{translate:true,rotate:false});
  makeTile('Upright turn','PINCH & TURN',0x75b7ff,[.27,1.25,-.58],.35,.23)
    .addComponent(RayInteractable).addComponent(OneHandGrabbable,{translate:false,rotate:true,rotateMin:[0,-Math.PI,0],rotateMax:[0,Math.PI,0]});
  makeTile('Distance move','POINT & PINCH',0xb3a1e5,[.65,1.65,-1.65],.48,.29)
    .addComponent(RayInteractable).addComponent(DistanceGrabbable,{translate:true,rotate:false,scale:false,movementMode:MovementMode.MoveFromTarget});
  makeTile('Touch button','TOUCH ME',0xffcc54,[0,.92,-.58],.32,.19)
    .addComponent(PokeInteractable).addComponent(RayInteractable);
  world.onXRFrame(()=>{
    for(const r of Object.values(records)){
      const pressed=r.entity.hasComponent(Pressed),grabbed=r.entity.hasComponent(Grabbed),hovered=r.entity.hasComponent(Hovered);
      if(pressed&&!r.wasPressed)r.presses++;
      r.wasPressed=pressed;if(grabbed)r.grabFrames++;
      r.mesh.material.color.setHex(grabbed||pressed?0xffffff:hovered?0xd6f7ff:r.baseColor);
    }
  });
  // Read-only diagnostic state, only in dev. Tests observe actual SDK tags.
  if(import.meta.env.DEV)window.__labState=()=>({session:Boolean(world.xrSession),tiles:snapshot()});
  el('enter').disabled=!(await navigator.xr?.isSessionSupported('immersive-ar'));
  el('status').textContent=el('enter').disabled?'Open on Quest.':'Ready.';
  el('enter').addEventListener('click',()=>world.launchXR());
  world.visibilityState.subscribe(value=>{el('launch').hidden=value!=='non-immersive';});
}
start().catch(error=>{console.error(error);el('status').textContent='Startup failed: '+error.message;});

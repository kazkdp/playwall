import {
  BoxGeometry, CanvasTexture, LinearFilter, Mesh, MeshBasicMaterial, PlaneGeometry,
  PokeInteractable, Pressed, SRGBColorSpace,
} from '@iwsdk/core';
import { clamp } from './flight.js';

export const labels={
  relative:{letter:'A',name:'ORIGINAL',color:'#78f4ed',hint:'Hold pinch to recall'},
  assisted:{letter:'B',name:'ASSISTED',color:'#ffbc67',hint:'Hold pinch to recall'},
};

// Dock once within reach beside the clock, clear of the home ring.
// Only SDK pokes can press this panel. Pinching anywhere, including
// while pointing at it, remains a flight gesture.
export function modeButton(parent,world,width,height,glass){
  const w=.166,h=.066;
  const canvas=document.createElement('canvas');
  canvas.width=480;canvas.height=192;
  const ctx=canvas.getContext('2d'),map=new CanvasTexture(canvas);
  map.colorSpace=SRGBColorSpace;map.generateMipmaps=false;map.minFilter=LinearFilter;
  const face=new Mesh(new PlaneGeometry(w,h),
    new MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false}));
  face.name='Sky Noodle · flight mode';face.renderOrder=9;parent.add(face);
  face.visible=false;
  let target,placed=false,lastMode,lastAmount=-1,lastSettle;
  function place(eye){
    const depth=Math.min(.44,eye.z-glass-.09);
    const scale=depth/(eye.z-glass-.033);
    const left=(eye.x+Math.min(.41*width,.34))*scale+.096;
    const x=clamp(left,.225,.30);
    let y=clamp((height*.5+.036-eye.y)*scale,.01,.12);
    if(x<left)y=Math.min(.16,y+.04*scale+.05);
    face.position.set(eye.x-x,eye.y+y,eye.z-depth);
    placed=true;face.visible=true;
    if(world){
      const proxy=new Mesh(new BoxGeometry(w,h,.04),new MeshBasicMaterial({visible:false}));
      proxy.name='Sky Noodle · mode poke';
      target=world.createTransformEntity(proxy).addComponent(PokeInteractable);
    }
  }
  function read(eye,touches){
    if(!placed && eye.z>.46)place(eye);
    if(!target)return null;
    // The SDK entity lives in world space. Mirror the locked wall's
    // transform, including anchor corrections, without moving the wall.
    const proxy=target.object3D, p=face.position;
    face.getWorldPosition(proxy.position);
    face.getWorldQuaternion(proxy.quaternion);
    proxy.translateZ(-.02);
    if(eye.z<=.46 || !target.hasComponent(Pressed))return null;
    // Require a live tip at the surface for the whole hold. A stale
    // Pressed tag or a second hand cannot complete a half-finished poke.
    for(const t of touches){
      if(Math.abs(t.x-p.x)<w*.5+.015 && Math.abs(t.y-p.y)<h*.5+.015 &&
         Math.abs(t.d-p.z)<.075)return t.id;
    }
    return null;
  }
  function draw(trial){
    const mode=trial.state.flightMode, amount=Math.round(trial.progress*32);
    if(mode===lastMode && amount===lastAmount && trial.settling===lastSettle)return;
    lastMode=mode;lastAmount=amount;lastSettle=trial.settling;
    const {letter,name,color}=labels[mode];
    const next=mode==='relative'?'B':'A';
    ctx.clearRect(0,0,480,192);
    ctx.beginPath();ctx.roundRect(6,6,468,180,52);
    ctx.fillStyle='#111631';ctx.fill();ctx.lineWidth=7;ctx.strokeStyle=color;ctx.stroke();
    ctx.beginPath();ctx.arc(92,96,61,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();
    ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.font='900 92px sans-serif';ctx.fillStyle='#111631';ctx.fillText(letter,92,100);
    ctx.font='bold 54px sans-serif';ctx.fillStyle=color;ctx.fillText(name,304,69);
    ctx.font='bold 37px sans-serif';ctx.fillStyle='#fff6da';
    ctx.fillText(lastSettle?'Lower hand':amount?'New lap in '+next:'Hold to switch',304,130);
    if(amount){
      ctx.beginPath();ctx.arc(92,96,73,-Math.PI/2,Math.PI*(amount/16-.5));
      ctx.strokeStyle='#ffffff';ctx.lineWidth=10;ctx.stroke();
    }
    map.needsUpdate=true;
  }
  return {read,draw,dispose(){target?.dispose({disposeResources:true});}};
}

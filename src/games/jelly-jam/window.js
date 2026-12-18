import {
  AlwaysStencilFunc, EqualStencilFunc, Group, KeepStencilOp, Mesh,
  MeshBasicMaterial, ReplaceStencilOp, Shape, ShapeGeometry,
} from '@iwsdk/core';

import { originY } from './rides.js';

// The two branches use the same coordinate system. Only the park is
// stencilled, so a passenger can fly from a real hand through the window.
export function parkWindow(group,layout,w,h) {
  const {x,y,s,glass}=layout;
  const shape=new Shape(), r=Math.min(.05,.08*Math.min(w,h))-.004;
  const u=w/2-r-.004,v=h/2-r-.004;
  shape.moveTo(-u,-v-r);
  shape.absarc(u,-v,r,-Math.PI/2,0);
  shape.absarc(u,v,r,0,Math.PI/2);
  shape.absarc(-u,v,r,Math.PI/2,Math.PI);
  shape.absarc(-u,-v,r,Math.PI,Math.PI*1.5);
  const mask=new Mesh(new ShapeGeometry(shape,8),new MeshBasicMaterial({
    colorWrite:false,depthWrite:false,depthTest:false,stencilWrite:true,
    stencilRef:0x80,stencilFunc:AlwaysStencilFunc,stencilFail:ReplaceStencilOp,
    stencilZFail:ReplaceStencilOp,stencilZPass:ReplaceStencilOp,
  }));
  mask.position.z=glass;
  mask.renderOrder=-90;
  const inside=new Group(), front=new Group();
  for (const g of [inside,front]) {
    g.scale.setScalar(s);
    g.position.set(x,y+originY*s,glass);
  }
  group.add(mask,inside,front);
  return {inside,front,seal(){
    inside.traverse(o=>{
      if(o.material) Object.assign(o.material,{
        stencilWrite:true,stencilRef:0x80,stencilFunc:EqualStencilFunc,stencilFuncMask:0xff,
        stencilFail:KeepStencilOp,stencilZFail:KeepStencilOp,stencilZPass:KeepStencilOp,
      });
    });
  }};
}

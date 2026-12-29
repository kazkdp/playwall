import { AlwaysStencilFunc, EqualStencilFunc, Group, Mesh, MeshBasicMaterial,
  PlaneGeometry, ReplaceStencilOp } from 'three';
import { landscape } from './landscape.js';
import { profile } from './route.js';
import { roadFrame } from './road-frame.js';
import { wayside } from './wayside.js';
import { landmarks } from './landmarks.js';

export function midway(root) {
  const mask = new Mesh(new PlaneGeometry(.934,.45),new MeshBasicMaterial({
    colorWrite:false, depthWrite:false, depthTest:false,
    stencilWrite:true, stencilRef:0x80, stencilFunc:AlwaysStencilFunc, stencilZPass:ReplaceStencilOp,
  }));
  mask.renderOrder = -90;
  mask.position.y = -.02;
  const world = new Group(), road = new Group();
  root.add(mask,world);
  world.add(road);
  road.position.y = -.233;
  road.rotation.x = .055;
  const frame=roadFrame(road), shape={};
  const hills=landscape(world), verge=wayside(road), sights=landmarks(road,world);
  return {
    road,
    seal() {
      frame.install();
      world.traverse(o => {
        if (!o.material) return;
        o.material.stencilWrite = true;
        o.material.stencilRef = o.material.stencilFuncMask = 0x80;
        o.material.stencilFunc = EqualStencilFunc;
      });
    },
    update(time,s) {
      profile(shape,s);
      frame.update(shape,s,time);
      hills(time,shape.bend);
      verge(shape,s.lap,time);
      sights(shape,time);
      return shape.bend;
    },
  };
}

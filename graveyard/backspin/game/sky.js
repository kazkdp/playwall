import {
  AlwaysStencilFunc, EqualStencilFunc, ReplaceStencilOp, Shape, ShapeGeometry,
  Mesh, MeshBasicMaterial, PlaneGeometry, TextureLoader, SRGBColorSpace,
  MirroredRepeatWrapping,
} from '@iwsdk/core';
import { parts, enamel, pool, ivory, gilt, gold, brass, leather, red, pi } from './metal.js';
import { skyLayout } from './encounters.js';
import skyUrl from './sky.webp?url';

function airship() {
  const p=parts();
  p.oval(ivory,.12,0,0,0,79,31,31,18);
  p.oval(red,.24,-75,0,0,15,12,12);
  for (const i of [-2,-1,0,1,2]) {
    p.ring(i === 0 ? gold : brass,.41,i*24,0,0,30*Math.sqrt(1-(i*24/80)**2),1.4,0,pi/2);
  }
  p.oval(leather,.24,0,-40,0,39,9,11);
  p.box(gold,.4,0,-38,0,74,4,20);
  p.box(0x518f90,.4,0,-33,0,28,9,15);
  for (const d of [-1,1]) {
    p.box(gilt,.56,25*d,-29,0,2,16,2);
    p.box(red,.23,-66,d*20,0,26,18,3,0,0,-d*.32);
  }
  return p.finish();
}

export function skyWindow(group, room, w, h, eye) {
  const { width, centre, gate } = skyLayout(w, h, eye);
  const glass = room.glassZ, ref = 0x80;
  room.setPortal(false);
  const shape = new Shape(), x=w*.5-.002, y=h*.5-.002;
  const r=Math.min(.05,w*.08,h*.08);
  shape.moveTo(-x+r,-y); shape.lineTo(x-r,-y); shape.quadraticCurveTo(x,-y,x,-y+r);
  shape.lineTo(x,y-r); shape.quadraticCurveTo(x,y,x-r,y);
  shape.lineTo(-x+r,y); shape.quadraticCurveTo(-x,y,-x,y-r);
  shape.lineTo(-x,-y+r); shape.quadraticCurveTo(-x,-y,-x+r,-y);
  const mask = new Mesh(new ShapeGeometry(shape,6), new MeshBasicMaterial({
    colorWrite:false, depthWrite:false, depthTest:false, stencilWrite:true, stencilRef:ref,
    stencilFunc:AlwaysStencilFunc, stencilZPass:ReplaceStencilOp,
  }));
  mask.position.z=glass;
  mask.renderOrder=-90;
  const inside = {stencilWrite:true,stencilRef:ref,stencilFunc:EqualStencilFunc};
  let ready=false;
  const mat=new MeshBasicMaterial({color:0x7bd4fa, toneMapped:false, ...inside});
  const map=new TextureLoader().load(skyUrl, () => {
    mat.color.set(0xffffff);
    ready=true;
  },undefined,() => { mat.map=null; mat.needsUpdate=true; ready=true; });
  map.colorSpace=SRGBColorSpace;
  map.wrapS=map.wrapT=MirroredRepeatWrapping;
  map.repeat.set(5,5);
  mat.map=map;
  const backdrop=new Mesh(new PlaneGeometry(width*1.49*5,width*1.49*5*9/16),mat);
  backdrop.position.set(centre.x, centre.y, centre.z-.002);
  group.add(mask,backdrop);
  const ships=pool(group,airship(),Object.assign(enamel(),inside),2,'Sky ferries');
  const eyeX=eye.x, eyeY=eye.y;
  return {
    gate, get ready(){ return ready; },
    update(t) {
      ships.reset();
      for (const d of [-1,1]) {
        const f=d < 0 ? .24 : .13;
        const px=width*(.28*d+.137*Math.sin(t*.18+d*.76));
        const py=h*(d < 0 ? .16 : -.194)+width*.024*Math.sin(t*.54+d);
        ships.put(px*(1+f)-f*eyeX,py*(1+f)-f*eyeY,gate.z*f/.49,
          width*(d < 0 ? .00046 : .00066),.04,.39*d+(d>0?pi:0),.046*Math.sin(t*.84));
      }
    },
    dispose(){ ships.mesh.dispose(); if (!mat.map) map.dispose(); },
  };
}

import { PokeInteractable, Pressed } from '@iwsdk/core';
import { BoxGeometry, CanvasTexture, Group, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import { GOLD, INK, PALETTE, PI, paint } from './paint.js';

// Bake both labels at startup. Caps move independently of the SDK poke volumes.
function button(parent,world,x,name,color) {
  const base = new Group();
  base.position.set(x,0,.038);
  parent.add(base);
  const housing = paint();
  housing.drum(INK,0,0,-.018,.058,.039,PI/2);
  housing.ring(GOLD,0,0,0,.052,.004,0);
  housing.mesh(base);

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const g = canvas.getContext('2d');
  g.fillStyle=color;
  g.beginPath(); g.arc(128,128,126,0,2*PI); g.fill();
  g.lineWidth=6; g.strokeStyle='#ffffff88';
  g.beginPath(); g.arc(128,128,116,PI*1.1,PI*1.9); g.stroke();
  g.textAlign='center';
  g.font='italic 1000 67px sans-serif';
  for (const offset of [6,0]) {
    g.fillStyle=offset?'#271438':'#fffbed';
    g.fillText(name,125,151+offset,200);
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  const cap = new Mesh(new PlaneGeometry(.096,.096),new MeshBasicMaterial({map,alphaTest:.5,toneMapped:false}));
  base.add(cap);
  const proxy = new Mesh(new BoxGeometry(.09,.09,.035),new MeshBasicMaterial({visible:false}));
  proxy.position.y=-100;
  const entity = world?.createTransformEntity?.(proxy)?.addComponent(PokeInteractable);
  let down=false;
  return {
    base,
    read(tracked) {
      const pressed = !!entity?.hasComponent(Pressed);
      const edge = tracked && pressed && !down;
      down=pressed;
      return edge;
    },
    draw(ready,t) {
      base.updateWorldMatrix(true,false);
      base.matrixWorld.decompose(proxy.position,proxy.quaternion,proxy.scale);
      cap.position.z=down ? .002 : .012;
      cap.material.color.setScalar(ready ? 1.12+.2*Math.sin(t*9) : .43);
    },
    dispose() {
      entity?.dispose({disposeResources:false});
      proxy.geometry.dispose();
      proxy.material.dispose();
    },
  };
}

export function buttons(axis,world) {
  const boost=button(axis,world,0,'BOOST','#be3609');
  const zap=button(axis,world,-.249,'ZAP','#9023d4');
  const p=paint();
  p.box(INK,-.249,0,-.03,.085,.032,.06);
  p.box(INK,-.124,0,-.064,.276,.032,.022);
  p.box(GOLD,-.208,0,-.05,.07,.012,.008);
  p.mesh(axis);
  const q=paint();
  for (const side of [-1,1]) q.box(0xffffff,.008*side,0,0,.024,.009,.004,-side*.62);
  const arrow=q.mesh(zap.base);
  // Keep the direction readable even when the violet rival is targeted.
  const outline=paint();
  for (const side of [-1,1]) outline.box(0xffffff,.008*side,0,-.003,.028,.014,.002,-side*.62,false);
  outline.mesh(arrow);
  arrow.position.z=.016;
  return {
    read(wheel) {
      wheel.boost=boost.read(wheel.tracked);
      wheel.fire=zap.read(wheel.tracked);
    },
    draw(s,t) {
      boost.draw(s.bank,t);
      zap.draw(s.armed,t);
      const ahead=s.cars[s.target].d>=s.cars[0].d;
      arrow.visible=s.armed;
      arrow.position.y=ahead ? .026 : -.026;
      arrow.rotation.z=ahead?0:PI;
      arrow.material.color.setHex(PALETTE[s.target]);
    },
    dispose() { boost.dispose(); zap.dispose(); },
  };
}

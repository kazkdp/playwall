import { PokeInteractable, Pressed } from '@iwsdk/core';
import { BoxGeometry, CanvasTexture, Group, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import { BADGES } from './prizes.js';
import { target } from './arsenal.js';
import { ITEMS } from './course.js';
import { GOLD, INK, PALETTE, PI, paint } from './paint.js';

// Preprint each face. Switching items and filling the gauge only change UVs.
function faces(hub) {
  const canvas=document.createElement('canvas');
  const count=hub ? 11 : ITEMS.length+1;
  canvas.width=256*count;
  canvas.height=256;
  const g=canvas.getContext('2d');
  for (let i=0;i<count;i++) {
    const badge=hub ? null : BADGES[ITEMS[i-1]];
    const color=hub ? '#ef4122' : badge ? '#'+badge.color.toString(16).padStart(6,'0') : '#364260';
    g.save();
    g.translate(128+256*i,128);
    const enamel=g.createLinearGradient(0,-120,0,122);
    enamel.addColorStop(0,'#fffbdf');
    enamel.addColorStop(.15,color);
    enamel.addColorStop(.68,color);
    enamel.addColorStop(1,'#16112e');
    g.fillStyle=enamel;
    g.beginPath(); g.arc(0,0,125,0,PI*2); g.fill();
    g.lineWidth=7;
    g.strokeStyle='#fffeed99';
    g.beginPath(); g.arc(0,0,116,0,PI*2); g.stroke();
    if (hub) {
      for (let j=0;j<10;j++) {
        const a=PI*(.78+j*.146);
        g.lineWidth=16;
        g.strokeStyle=j<i ? '#fff99e' : '#642033';
        g.beginPath();g.arc(0,0,100,a,a+.34);g.stroke();
      }
      g.fillStyle='#fffeb6';
      for (const y of [55,77]) {
        g.beginPath();
        g.moveTo(-35,y);g.lineTo(0,y-17);g.lineTo(35,y);
        g.lineWidth=10;g.strokeStyle=g.fillStyle;g.stroke();
      }
    } else if (badge) {
      g.fillStyle='#fffbee';
      for (const path of badge.shapes) {
        g.beginPath();
        for (const [x,y] of path) g.lineTo(2.1*x,-39-2.1*y);
        g.closePath();g.fill();
      }
    }
    g.textAlign='center';
    g.font='italic 1000 61px sans-serif';
    for (const dy of [6,0]) {
      g.fillStyle=dy?'#271438':'#fffbed';
      g.fillText(hub?'BOOST':badge?.name??'ITEM',-3,(badge?64:20)+dy,hub?184:181);
    }
    g.restore();
  }
  const map=new CanvasTexture(canvas);
  map.colorSpace=SRGBColorSpace;
  map.repeat.x=1/count;
  return map;
}

function button(parent,world,x,hub) {
  const base = new Group();
  base.position.set(x,0,.038);
  parent.add(base);
  const housing = paint();
  housing.drum(INK,0,0,-.018,.058,.039,PI/2);
  housing.ring(GOLD,0,0,0,.052,.004,0);
  housing.mesh(base);

  const map=faces(hub);
  const cap = new Mesh(new PlaneGeometry(.096,.096),new MeshBasicMaterial({map,alphaTest:.5,toneMapped:false}));
  base.add(cap);
  const proxy = new Mesh(new BoxGeometry(.09,.09,.035),new MeshBasicMaterial({visible:false}));
  proxy.position.y=-100;
  const entity = world?.createTransformEntity?.(proxy)?.addComponent(PokeInteractable);
  const bezel=paint();
  for (let i=0;i<12;i++) {
    const a=i*PI/6;
    bezel.box(0xffffff,.054*Math.cos(a),.054*Math.sin(a),.004,.004,.013,.003,a,false);
  }
  const lamps=bezel.mesh(base);
  let down=false, wasReady=false, pressedAt=-1, readyAt=-1;
  return {
    base,
    read(tracked) {
      const pressed = !!entity?.hasComponent(Pressed);
      const edge = tracked && pressed && !down;
      down=pressed;
      return edge;
    },
    draw(frame,ready,t) {
      map.offset.x=frame*map.repeat.x;
      base.updateWorldMatrix(true,false);
      base.matrixWorld.decompose(proxy.position,proxy.quaternion,proxy.scale);
      if (down) pressedAt=t;
      if (!wasReady && ready) readyAt=t;
      wasReady=ready;
      const u=Math.min(1,(t-pressedAt)/.19), v=Math.min(1,(t-readyAt)/.37);
      cap.position.z=.012-.010*(1-u)*Math.cos(7*u);
      cap.scale.setScalar(1+.07*Math.sin(2*PI*v)*(1-v));
      lamps.visible=ready;
      if (ready) {
        lamps.rotation.z=t*.64+v*PI/3;
        lamps.material.color.setHex(hub?0xffe44a:BADGES[ITEMS[frame-1]].color);
        lamps.material.color.multiplyScalar(1.5+.5*Math.cos(t*10));
      }
      cap.material.color.setScalar(ready ? 1.12+.2*Math.sin(t*9) : frame ? .78 : .54);
    },
    dispose() {
      entity?.dispose({disposeResources:false});
      proxy.geometry.dispose();
      proxy.material.dispose();
    },
  };
}

export function buttons(axis,world) {
  const boost=button(axis,world,0,true);
  const item=button(axis,world,-.249,false);
  const p=paint();
  p.box(INK,-.249,0,-.03,.085,.032,.06);
  p.box(INK,-.124,0,-.064,.276,.032,.022);
  p.box(GOLD,-.208,0,-.05,.07,.012,.008);
  p.mesh(axis);
  const q=paint();
  for (const side of [-1,1]) q.box(0xffffff,.008*side,0,0,.024,.009,.004,-side*.62);
  const arrow=q.mesh(item.base);
  // Keep the direction readable even when the violet rival is targeted.
  const outline=paint();
  for (const side of [-1,1]) outline.box(0xffffff,.008*side,0,-.003,.028,.014,.002,-side*.62,false);
  outline.mesh(arrow);
  arrow.position.z=.016;
  return {
    read(wheel) {
      wheel.boost=boost.read(wheel.tracked);
      wheel.fire=item.read(wheel.tracked);
    },
    draw(s,t) {
      boost.draw(Math.floor(s.charge*10),s.charge>=1,t);
      item.draw(ITEMS.indexOf(s.item)+1,!!s.item,t);
      const victim=target(s,s.item);
      const ahead=s.cars[victim].d>=s.cars[0].d;
      arrow.visible=!!victim;
      arrow.position.y=ahead ? .038 : -.038;
      arrow.rotation.z=ahead?0:PI;
      arrow.material.color.setHex(PALETTE[victim]);
    },
    dispose() { boost.dispose(); item.dispose(); },
  };
}

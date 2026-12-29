import { Vector3, Box3 } from 'three';
import { clamp } from './settings.js';

export function furnitureBounds(list, inverse, floor) {
  const boxes=[];
  for(const b of list??[]){
    if(!b?.min||!b.max||b.min.length!==3||b.max.length!==3||
      ![...b.min,...b.max].every(Number.isFinite)||/floor|ceiling/i.test(b.label))continue;
    const box=new Box3(new Vector3(...b.min),new Vector3(...b.max));
    if(box.isEmpty())continue;
    box.applyMatrix4(inverse);
    if(box.max.y>floor+.035 && box.min.y<floor+1.5)
      boxes.push({x0:box.min.x-.065,x1:box.max.x+.065,z0:box.min.z-.065,z1:box.max.z+.065,
        top:box.max.y-floor,bottom:box.min.y-floor});
  }
  return boxes;
}

function inPolygon(p,x,z,r) {
  let inside=false;
  for(let i=0,j=p.length-1;i<p.length;j=i++){
    const a=p[i],b=p[j],dx=b.x-a.x,dz=b.z-a.z;
    if((a.z>z)!==(b.z>z)&&x<a.x+(z-a.z)*dx/dz)inside=!inside;
    const s=clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1));
    if((x-a.x-s*dx)**2+(z-a.z-s*dz)**2<r*r)return false;
  }
  return inside;
}

export function habitat(info, boxes=[], planes=[], width=1.1, eye={x:0,z:.9,y:.25}){
  const floor=Number.isFinite(info?.floorY)?info.floorY:-1.35;
  const measured=!!info?.scanned && [info.x0,info.x1,info.z0,info.z1].every(Number.isFinite)
    && info.x1>info.x0 && info.z1>info.z0;
  const around=measured&&info.mode==='around';
  const x0=measured?Math.max(-4,info.x0): -1.28, x1=measured?Math.min(4,info.x1):1.28;
  const z0=around?Math.max(-3,info.z0):Math.max(.16,measured?info.z0:0),z1=measured?Math.min(4,info.z1):1.88;
  let ceiling=Number.isFinite(info?.ceilY)?info.ceilY-floor:2.25;
  const obstacles=boxes.slice(), floors=[];
  for(const p of planes??[]){
    const pts=p.pts;
    if(!pts?.length||!pts.every(q=>isFinite(q.x+q.y+q.z)))continue;
    const xs=pts.map(q=>q.x),zs=pts.map(q=>q.z),ys=pts.map(q=>q.y-floor);
    const bottom=Math.min(...ys),top=Math.max(...ys);
    if(!p.vertical&&pts.length>=3&&(/floor/i.test(p.label)||(!p.label&&Math.abs(top)<.04))){
      floors.push(pts); continue;
    }
    if(/ceiling/i.test(p.label)){ceiling=Math.min(ceiling,bottom);continue;}
    if(top<.055||bottom>1.6)continue;
    if(p.vertical){
      // A diagonal wall's AABB could erase half the room. Reserve its edges.
      for(let i=0;i<pts.length;i++){
        const a=pts[i],b=pts[(i+1)%pts.length],n=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.15));
        for(let j=0;j<n;j++){
          const x=a.x+(b.x-a.x)*(j+.5)/n,z=a.z+(b.z-a.z)*(j+.5)/n;
          obstacles.push({x0:x-.11,x1:x+.11,z0:z-.11,z1:z+.11,bottom,top});
        }
      }
    }else obstacles.push({x0:Math.min(...xs)-.06,x1:Math.max(...xs)+.06,z0:Math.min(...zs)-.06,z1:Math.max(...zs)+.06,bottom:0,top});
  }
  obstacles.push({x0:-width/2-.09,x1:width/2+.2,z0:-.16,z1:.16,bottom:0,top:3});
  function clear(x,z,r,height=.12){
    if(x-r<x0||x+r>x1||z-r<z0||z+r>z1||height>ceiling-.1||!Number.isFinite(x+z+r+height))return false;
    if(floors.length&&!floors.some(p=>inPolygon(p,x,z,r+.04)))return false;
    for(let i=0;i<obstacles.length;i++){
      const b=obstacles[i];
      if(height>b.bottom-.06 && x+r>b.x0&&x-r<b.x1&&z+r>b.z0&&z-r<b.z1)return false;
    }
    return true;
  }
  let area=0;
  for(let x=x0+.11;x<x1;x+=.22)for(let z=z0+.11;z<z1;z+=.22)if(clear(x,z,.1,.5))area+=.0484;
  return {x0,x1,z0,z1,clear,floor,ceiling,obstacles,eye,area,measured,around};
}

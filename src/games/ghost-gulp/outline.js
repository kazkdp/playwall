import { Matrix4, SceneUnderstandingSystem, Vector3, XRPlane } from '@iwsdk/core';

// The play-space box is square to the PlayWall and covers every scanned
// room, so its corners can lie behind a real wall. The scanned floor is the
// true shape of the room. Ghosts stay inside the one the player stands in.
const transform=new Matrix4(),v=new Vector3();

export function inside(points,x,z) {
  let odd=false;
  for(let i=0,j=points.length-1;i<points.length;j=i++) {
    const a=points[i],b=points[j];
    if((a.z>z)!==(b.z>z) && x<(b.x-a.x)*(z-a.z)/(b.z-a.z)+a.x) odd=!odd;
  }
  return odd;
}

const near={x:0,z:0,d:0};
export function nearest(points,x,z) {
  near.d=Infinity;
  for(let i=0,j=points.length-1;i<points.length;j=i++) {
    const a=points[j],b=points[i],dx=b.x-a.x,dz=b.z-a.z;
    const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1)));
    const px=a.x+dx*t,pz=a.z+dz*t,d=Math.hypot(x-px,z-pz);
    if(d<near.d) {near.d=d;near.x=px;near.z=pz;}
  }
  return near;
}

// Move a point at least `margin` inside. A corner needs one push per wall.
export function contain(points,p,margin) {
  if(!points) return;
  for(let i=0;i<5;i++) {
    const within=inside(points,p.x,p.z),n=nearest(points,p.x,p.z);
    if(within && n.d>=margin-.0005) return;
    let dx=p.x-n.x,dz=p.z-n.z,d=Math.hypot(dx,dz);
    if(!within) {dx=-dx;dz=-dz;}
    if(d<.0005) {
      // Exactly on the line: head for the middle of the room.
      dx=points.cx-n.x;dz=points.cz-n.z;d=Math.hypot(dx,dz)||1;
    }
    p.x=n.x+dx/d*margin;p.z=n.z+dz/d*margin;
  }
}

// Does a straight run leave the room, for instance across an inner corner?
export function leaves(points,x0,z0,x1,z1) {
  if(!points) return false;
  const side=(ax,az,bx,bz,cx,cz)=>(bx-ax)*(cz-az)-(bz-az)*(cx-ax)>0;
  for(let i=0,j=points.length-1;i<points.length;j=i++) {
    const a=points[j],b=points[i];
    if(side(x0,z0,x1,z1,a.x,a.z)!==side(x0,z0,x1,z1,b.x,b.z) &&
       side(a.x,a.z,b.x,b.z,x0,z0)!==side(a.x,a.z,b.x,b.z,x1,z1)) return true;
  }
  return false;
}

// Choose the scanned floor under the player, or the closest one while they
// lean over its edge. The box shrinks to fit it.
export function outline(field,world,inverse) {
  field.outline=null;
  if(!field.scanned) return;
  const e=field.eye;
  let best=.6;
  for(const entity of world?.getSystem?.(SceneUnderstandingSystem)?.queries?.planeEntities?.entities??[]) {
    try {
      const plane=entity.getValue(XRPlane,'_plane'),mesh=entity.object3D;
      if(!mesh || !/^floor$/i.test(plane?.semanticLabel??'') || !(plane.polygon?.length>2)) continue;
      mesh.updateWorldMatrix(true,false);
      transform.multiplyMatrices(inverse,mesh.matrixWorld);
      const points=[];
      for(const q of plane.polygon) {
        v.set(q.x,q.y??0,q.z).applyMatrix4(transform);
        if(Number.isFinite(v.x+v.z)) points.push({x:v.x,y:v.y,z:v.z});
      }
      if(points.length<3) continue;
      const d=inside(points,e.x,e.z)?0:nearest(points,e.x,e.z).d;
      if(d<best) {best=d;field.outline=points;}
    } catch { /* The scan replaced this plane. */ }
  }
  const room=field.outline;
  if(!room) return;
  const xs=room.map(p=>p.x),zs=room.map(p=>p.z);
  room.cx=xs.reduce((a,b)=>a+b)/room.length;
  room.cz=zs.reduce((a,b)=>a+b)/room.length;
  field.left=Math.max(field.left,Math.min(...xs));
  field.right=Math.min(field.right,Math.max(...xs));
  field.back=Math.min(field.back,Math.max(...zs));
}

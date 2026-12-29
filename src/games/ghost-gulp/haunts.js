import { Matrix4, SceneUnderstandingSystem, Vector3, XRPlane } from '@iwsdk/core';
import { clamp } from './math.js';

// The play-space box describes extents, not actual surfaces. Only knock on
// a vertical SDK polygon. Intersect it at ghost height so the mitten lands
// on the face, even for a short or angled section of wall.
export function walls(field,world,inverse) {
  for(const w of field.walls) w.entity=null;
  field.walls.length=0;
  if(!field.scanned) return;
  const sys=world?.getSystem?.(SceneUnderstandingSystem);
  const eye=field.eye;
  const {transform,start,end,a,b,point}=field.scratch??={
    transform:new Matrix4(),start:new Vector3(),end:new Vector3(),
    a:new Vector3(),b:new Vector3(),point:new Vector3(),
  };
  for(const entity of sys?.queries?.planeEntities?.entities??[]) {
    try {
      const plane=entity.getValue(XRPlane,'_plane'), mesh=entity.object3D;
      if(!mesh || plane?.orientation!=='vertical' || !plane.polygon?.length ||
        !/^(wall|wall_face|unknown|)$/i.test(plane.semanticLabel??'')) continue;
      mesh.updateWorldMatrix(true,false);
      transform.multiplyMatrices(inverse,mesh.matrixWorld);
      const points=plane.polygon;
      const y=clamp(eye.y-.14,field.floor+.4,field.ceil-.28);
      const last=points[points.length-1];
      start.set(last.x,last.y??0,last.z).applyMatrix4(transform);
      let hits=0;
      for(const p of points) {
        end.set(p.x,p.y??0,p.z).applyMatrix4(transform);
        if((start.y<y)!==(end.y<y)) {
          (hits++?b:a).lerpVectors(start,end,(y-start.y)/(end.y-start.y));
        }
        start.copy(end);
      }
      if(hits!==2) continue;
      const span=a.distanceTo(b);
      if(!Number.isFinite(span) || span<.85) continue;
      let nx=(b.z-a.z)/span,nz=(a.x-b.x)/span;
      if((eye.x-a.x)*nx+(eye.z-a.z)*nz<0) {nx=-nx;nz=-nz;}
      for(const t of [.5,.25,.75]) {
        point.lerpVectors(a,b,t);
        const x=point.x+.39*nx,z=point.z+.39*nz;
        if(x<field.left+.09 || x>field.right-.09 || z<.24 || z>field.back-.09 ||
          Math.hypot(x-eye.x,z-eye.z)<.81 || Math.hypot(x,z)>4.8) continue;
        if(field.perches.some(b=>x>b.left-.14 && x<b.right+.14 &&
           z>b.edge-.14 && z<b.back+.14 && y<b.y+.2)) continue;
        const w=field.wallPool[field.walls.length]??={point:new Vector3()};
        w.x=x;w.y=y;w.z=z;w.entity=entity;w.point.copy(point);
        w.dx=nx;w.dy=0;w.dz=nz;
        field.walls.push(w);
        break;
      }
    } catch { /* SDK removal during a scan. Drop the missing plane. */ }
  }
}

// Take turns at the walls. A disappearing scan or a player walking up
// interrupts the bit. Two distinct impacts precede the puzzled look back.
export function visit(s,g,dt,events) {
  const f=s.field,e=f.eye;
  if(!g.wall) {
    if(!f.walls.length || s.elapsed<s.nextVisit || g.age<2.25 || g.age>9 ||
       g.hooked || g.reel || g.holding || g.helper || g.exit || g.fright>0 ||
       (g.state!=='roam' && g.state!=='perch') || g.act || g.notice || g.visited) return;
    const wall=f.walls[s.visits%f.walls.length];
    // Snapshot the contact while the next SDK refresh reuses its buffers.
    const w=g.contactWall??={point:new Vector3()};
    w.x=wall.x;w.y=wall.y;w.z=wall.z;w.entity=wall.entity;
    w.dx=wall.dx;w.dy=0;w.dz=wall.dz;w.point.copy(wall.point);
    g.wall=w;g.arriveBy=g.age+4.8;
    g.visited=true;
    g.state='wall';g.dwell=Infinity;
    g.tx=wall.x;g.ty=wall.y;g.tz=wall.z;
    g.knock=0;
    s.visits++;s.nextVisit=s.elapsed+6.8;
    events?.('escape',g);
  }
  const w=g.wall;
  if(g.exit || g.reel || g.hooked || g.fright>0 || g.holding || g.helper || g.state!=='wall' ||
     !f.walls.some(h=>h.entity===w.entity && h.point.distanceTo(w.point)<.24) ||
     Math.hypot(e.x-w.x,e.z-w.z)<.81 || (!g.knock && g.age>g.arriveBy)) {
    g.wall=null;
    if(g.state==='wall') g.dwell=0;
    return;
  }
  if(Math.hypot(g.x-w.x,g.y-w.y,g.z-w.z)>.065 && !g.knock) return;
  const before=g.knock;
  g.knock+=dt;
  if((before<.46 && g.knock>=.46) || (before<.92 && g.knock>=.92)) events?.('knock',g);
  if(before<1.46 && g.knock>=1.46) events?.('puzzled',g);
  if(g.knock>=2.35) {
    g.wall=null;
    g.dwell=0;
  }
}

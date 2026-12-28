import { Matrix4, SceneUnderstandingSystem, Vector3, XRPlane } from '@iwsdk/core';
import { clamp } from './math.js';

// The play-space box describes extents, not actual surfaces. Only knock on
// a vertical SDK polygon. Intersect it at ghost height so the mitten lands
// on the face, even for a short or angled section of wall.
export function walls(field,world,inverse) {
  field.walls.length=0;
  if(!field.scanned) return;
  const sys=world?.getSystem?.(SceneUnderstandingSystem);
  const transform=new Matrix4(), eye=field.eye;
  for(const entity of sys?.queries?.planeEntities?.entities??[]) {
    try {
      const plane=entity.getValue(XRPlane,'_plane'), mesh=entity.object3D;
      if(!mesh || plane?.orientation!=='vertical' || !plane.polygon?.length ||
        !/^(wall|wall_face|unknown|)$/i.test(plane.semanticLabel??'')) continue;
      mesh.updateWorldMatrix(true,false);
      transform.multiplyMatrices(inverse,mesh.matrixWorld);
      const points=Array.from(plane.polygon,p=>new Vector3(p.x,p.y??0,p.z).applyMatrix4(transform));
      const y=clamp(eye.y-.14,field.floor+.4,field.ceil-.28);
      const hits=[];
      for(let i=0;i<points.length;i++) {
        const a=points[i],b=points[(i+1)%points.length];
        if((a.y<y)!==(b.y<y)) hits.push(a.clone().lerp(b,(y-a.y)/(b.y-a.y)));
      }
      if(hits.length!==2) continue;
      const [a,b]=hits, span=a.distanceTo(b);
      if(!Number.isFinite(span) || span<.85) continue;
      let nx=(b.z-a.z)/span,nz=(a.x-b.x)/span;
      if((eye.x-a.x)*nx+(eye.z-a.z)*nz<0) {nx=-nx;nz=-nz;}
      for(const t of [.5,.25,.75]) {
        const point=a.clone().lerp(b,t);
        const x=point.x+.39*nx,z=point.z+.39*nz;
        if(x<field.left+.09 || x>field.right-.09 || z<.24 || z>field.back-.09 ||
          Math.hypot(x-eye.x,z-eye.z)<.81 || Math.hypot(x,z)>4.8) continue;
        if(field.perches.some(b=>x>b.left-.14 && x<b.right+.14 &&
           z>b.edge-.14 && z<b.back+.14 && y<b.y+.2)) continue;
        field.walls.push({x,y,z,point,entity,dx:nx,dy:0,dz:nz});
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
       g.strain || g.reel || g.holding || g.helper || g.exit || g.flee ||
       g.state==='bolt' || g.act || g.notice || g.visited) return;
    const wall=f.walls[s.visits%f.walls.length];
    g.wall=wall;g.arriveBy=g.age+4.8;
    g.visited=true;
    g.leader=-1;
    g.state='wall';g.dwell=Infinity;
    g.tx=wall.x;g.ty=wall.y;g.tz=wall.z;
    g.knock=0;
    s.visits++;s.nextVisit=s.elapsed+6.8;
    events?.('escape',g);
  }
  const w=g.wall;
  if(g.exit || g.reel || g.strain || g.holding || g.helper || g.state!=='wall' ||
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
    g.tired=1.45;
    g.dwell=0;
  }
}

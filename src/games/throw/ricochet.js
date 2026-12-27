import { SphereGeometry, BufferGeometry, BufferAttribute, Mesh, DoubleSide, Color, Vector3, MeshBasicMaterial, DynamicDrawUsage } from '@iwsdk/core';

// Special throws reuse the same grip, release, wash and scoring paths.
export function throwKind(sequence,random=Math.random) {
  if (sequence%8===0) return 'rainbow';
  if (sequence%11===0) return 'giant';
  // Rainbow and giant occupy 18 of 88 spawns. Roll on the remaining 70.
  if (random()<88/(70*12)) return 'ricochet';
  return null;
}

export const RICOCHET_RADIUS=.063;

// Bake the light into the pigment once. The dots and highlight stay
// legible in passthrough even when there is little directional light.
export function makeRicochetBall(pigment) {
  const sphere=new SphereGeometry(RICOCHET_RADIUS,32,24);
  const normals=sphere.getAttribute('normal');
  const colors=new Float32Array(normals.count*3);
  const light=new Vector3(-.48,.55,.68).normalize();
  const n=new Vector3(), dye=new Color(pigment), tint=new Color(), white=new Color(0xfff9ee);
  for(let i=0;i<normals.count;i++){
    n.fromBufferAttribute(normals,i);
    const lit=Math.max(0,n.dot(light));
    const rim=Math.pow(1-Math.abs(n.z),3);
    tint.copy(dye).multiplyScalar(.25+.8*lit).lerp(white,.16*rim+.88*Math.pow(lit,85));
    tint.toArray(colors,3*i);
  }
  sphere.setAttribute('color',new BufferAttribute(colors,3));
  return new Mesh(sphere,new MeshBasicMaterial({vertexColors:true,toneMapped:false}));
}

// Three white dots with ink rims sit on the curved face of the ball.
// Each impact shortens the same draw range by one dot.
export function makeDots(radius) {
  const vertices=[], colors=[], indices=[];
  const steps=20;
  function point(x,y,brightness) {
    vertices.push(x,y,Math.sqrt(radius*radius-x*x-y*y)+.0008);
    colors.push(brightness,brightness,brightness);
  }
  for(let i=0;i<3;i++){
    const angle=Math.PI/2+i*2*Math.PI/3;
    const x=.39*radius*Math.cos(angle), y=.39*radius*Math.sin(angle);
    const center=vertices.length/3;
    point(x,y,1);
    for(const [r,light] of [[.172,1],[.19,.025],[.235,.025]]){
      for(let j=0;j<steps;j++){
        const a=j*2*Math.PI/steps;
        point(x+radius*r*Math.cos(a),y+radius*r*Math.sin(a),light);
      }
    }
    for(let j=0;j<steps;j++){
      const a=center+1+j, b=center+1+(j+1)%steps;
      indices.push(center,a,b);
      for(const offset of [0,steps]){
        const u=a+offset, v=b+offset;
        indices.push(u,u+steps,v,v,u+steps,v+steps);
      }
    }
  }
  const geo=new BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute('position',new BufferAttribute(new Float32Array(vertices),3));
  geo.setAttribute('color',new BufferAttribute(new Float32Array(colors),3));
  return new Mesh(geo,new MeshBasicMaterial({vertexColors:true,toneMapped:false}));
}

const MAX_HOP=1.65;
const delta=new Vector3(), probe=new Vector3();

// Keep each automatic leg on one side of the book. Test the whole segment
// against the tracked head, including between frames. The room is convex.
export function clearLeg(start,end,head,room,floor) {
  if(start.z*end.z<=0 || Math.min(Math.abs(start.z),Math.abs(end.z))<.1) return false;
  for(const p of [start,end]){
    if(p.x<room.x0 || p.x>room.x1 || p.z<room.z0 || p.z>room.zMax ||
       p.y<floor+.015 || p.y>room.yCeil) return false;
  }
  delta.subVectors(end,start);
  const t=probe.subVectors(head,start).dot(delta)/Math.max(1e-8,delta.lengthSq());
  return probe.copy(start).addScaledVector(delta,Math.max(0,Math.min(1,t))).distanceToSquared(head)>=.7**2;
}

export function nextStrike(from,seen,targets,clear) {
  if(seen.length>=3) return null;
  let best=null, cost=Infinity;
  for(const hit of targets){
    const {f,pos}=hit;
    if(f.state!=='fly' || seen.includes(f) || f.kind==='plane' || f.kind==='shuriken') continue;
    const d=from.distanceTo(pos);
    if(d>MAX_HOP || !clear(from,pos)) continue;
    const score=d+(seen.at(-1).flockId===f.flockId ? 0 : MAX_HOP);
    if(score<cost){ best=hit; cost=score; }
  }
  return best;
}

// Reacquire the same unpainted patch as a wing, leg or ribbon moves.
// A competing strike invalidates the reservation, even on a four-hit hero.
export function trackStrike(leg,targets) {
  if(leg.f.state!=='fly' || leg.sections!==leg.f.sectionsHit) return null;
  let next=null, d=Infinity;
  for(const hit of targets){
    if(hit.f!==leg.f || hit.segIdx!==leg.segIdx) continue;
    const distance=hit.pos.distanceToSquared(leg.goal);
    if(distance<d){next=hit;d=distance;}
  }
  return next;
}

// A narrow, two-sided strip with a warm white crease and pigment edges.
// Fixed storage and one draw per flying ball, independent of flight time.
export function makeTrail(parent,color) {
  const size=32, geo=new BufferGeometry(), colors=[], indices=[];
  const pos=new BufferAttribute(new Float32Array(size*9),3).setUsage(DynamicDrawUsage);
  const dye=new Color(color);
  for(let i=0;i<size;i++){
    colors.push(dye.r,dye.g,dye.b,1,1,.93,dye.r,dye.g,dye.b);
    if(i) for(let side=0;side<2;side++){
      const j=i*3+side;
      indices.push(j-3,j-2,j,j,j-2,j+1);
    }
  }
  geo.setIndex(indices);
  geo.setAttribute('position',pos);
  geo.setAttribute('color',new BufferAttribute(new Float32Array(colors),3));
  geo.setDrawRange(0,0);
  const material=new MeshBasicMaterial({side:DoubleSide,vertexColors:true,toneMapped:false,
    transparent:true,opacity:.85,depthWrite:false,forceSinglePass:true});
  const mesh=new Mesh(geo,material);
  mesh.frustumCulled=false;
  parent.add(mesh);
  const side=new Vector3(),view=new Vector3();
  let count=0;
  function add(p,v,head){
    side.crossVectors(v,view.subVectors(head,p));
    if(side.lengthSq()<1e-6) side.set(1,0,0);
    side.setLength(.016);
    if(count===size){pos.array.copyWithin(0,9);count--;}
    for(let j=-1;j<=1;j++) pos.setXYZ(count*3+j+1,p.x+j*side.x,p.y+j*side.y,p.z+j*side.z);
    geo.setDrawRange(0,count++*12);
    pos.needsUpdate=true;
  }
  return {add,dispose(){mesh.removeFromParent();material.dispose();geo.dispose();}};
}

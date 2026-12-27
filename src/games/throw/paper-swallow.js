import { BufferGeometry, BufferAttribute, Mesh, MeshStandardMaterial, DoubleSide, Color, Vector3, MeshBasicMaterial, DynamicDrawUsage } from '@iwsdk/core';

// Special throws reuse the same grip, release, wash and scoring paths.
export function throwKind(sequence,random=Math.random) {
  if (sequence%8===0) return 'rainbow';
  if (sequence%11===0) return 'giant';
  // Rainbow and giant occupy 18 of 88 spawns. Roll on the remaining 70.
  if (random()<88/(70*12)) return 'paperSwallow';
  return null;
}

// Millimetres, beak along local +Z. The paper lining shows at the keel,
// wing creases and forked tail. All facets share one draw.
export function makeSwallow(pigment) {
  const positions=[], colors=[];
  const ink=new Color(pigment), lining=new Color(0xfff4d9);
  const wash=ink.clone().lerp(lining,.37), shade=ink.clone().multiplyScalar(.58);
  function fold(a,b,c,tint) {
    for (const point of [a,b,c]) {
      positions.push(point[0]/1000,point[1]/1000,point[2]/1000);
      colors.push(tint.r,tint.g,tint.b);
    }
  }
  const nose=[0,0,94], spine=[0,17,22], keel=[0,-14,12], rump=[0,1,-41];
  for (const sign of [-1,1]) {
    const shoulder=[sign*19,1,32], elbow=[sign*59,19,17];
    const wing=[sign*117,33,-54], notch=[sign*49,8,-19];
    const hip=[sign*12,2,-28], tail=[sign*37,12,-108];
    fold(nose,spine,shoulder,ink);
    fold(nose,shoulder,keel,lining);
    fold(shoulder,spine,rump,wash);
    fold(shoulder,rump,keel,shade);
    fold(shoulder,elbow,notch,wash);
    fold(elbow,wing,notch,ink);
    fold(shoulder,notch,hip,shade);
    fold(notch,wing,[sign*77,14,-41],lining);
    fold(hip,rump,tail,ink);
    fold(hip,tail,[sign*23,5,-54],wash);
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new BufferAttribute(new Float32Array(positions),3));
  geometry.setAttribute('color',new BufferAttribute(new Float32Array(colors),3));
  geometry.computeVertexNormals();
  const mesh=new Mesh(geometry,new MeshStandardMaterial({
    vertexColors:true,side:DoubleSide,roughness:.92,emissive:ink,emissiveIntensity:.13,
  }));
  mesh.rotation.y=Math.PI;
  return mesh;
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
// Fixed storage and one draw per flying bolt, independent of flight time.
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

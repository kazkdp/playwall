import * as T from 'three';

export const lathe=(path,steps=28)=>new T.LatheGeometry(path.map(([r,h])=>new T.Vector2(r,h)),steps);
// Voronoi cells on an ellipsoid, constructed by clipping the unit sphere
// against the bisectors of an asymmetric constellation of impact directions.
// Every face has an outer rind, a band of pale pith and an uneven red core.
function fruitPatch(k) {
  const sites=[
    [.23,.91,.31],[.26,-.94,-.26],[.88,.12,.41],[-.66,.36,.8],
    [-.95,-.27,-.18],[-.27,.13,-.95],[.75,.05,-.77],
  ].map(a=>new T.Vector3(...a).normalize());
  const centre=sites[k], vertices=[];
  const basis=new T.Vector3(0,1,0).cross(centre).normalize();
  const tangent=centre.clone().cross(basis);
  for(let i=0;i<sites.length;i++) for(let j=i+1;j<sites.length;j++) {
    if(i===k||j===k) continue;
    const v=centre.clone().sub(sites[i]).cross(centre.clone().sub(sites[j])).normalize();
    if(v.dot(centre)<0) v.negate();
    if(sites.some(s=>s.dot(v)>v.dot(centre)+1e-6)) continue;
    vertices.push(v);
  }
  const angle=v=>Math.atan2(v.dot(tangent),v.dot(basis));
  vertices.sort((a,b)=>angle(a)-angle(b));
  const coords=[], shades=[],pivot=centre.clone().multiplyScalar(.56);
  pivot.y*=.96;
  const lower=new T.Vector3(.06,-.09,.025);
  const tri=(a,b,c,shade)=>{
    for(const p of [a,b,c]) {
      coords.push(p.x-pivot.x,p.y*.96-pivot.y,p.z-pivot.z);
      shades.push(...new T.Color(shade).toArray());
    }
  };
  const ring=[];
  for(let i=0;i<vertices.length;i++) {
    const a=vertices[i],b=vertices[(i+1)%vertices.length];
    for(let j=0;j<6;j++){
      const v=a.clone().lerp(b,j/6).normalize();
      v.addScaledVector(centre,.039*Math.sin(41*v.x+28*v.z)).normalize();
      ring.push(v);
    }
  }
  for(let i=0;i<ring.length;i++) {
    const a=ring[i], b=ring[(i+1)%ring.length];
    const p=a.clone().multiplyScalar(.865);
    const q=b.clone().multiplyScalar(.865);
    const stripe=Math.sin(11*Math.atan2(a.x,a.z)+.24*Math.sin(21*a.y));
    const shell=stripe>.15?0x83bc39:0x196136;
    const middle=(v,t)=>v.clone().lerp(centre,t).normalize();
    for(let j=0;j<4;j++) {
      const c=middle(a,j/4),d=middle(b,j/4);
      const e=middle(a,(j+1)/4),f=middle(b,(j+1)/4);
      tri(c,d,e,shell); tri(e,d,f,shell);
    }
    tri(a,p,b,0xe8efbb); tri(b,p,q,0xfff5ce);
    {
      const mid=v=>v.clone().lerp(lower,.48).addScaledVector(centre,.072*Math.sin(v.x*37+v.z*25));
      const c=mid(p),d=mid(q);
      tri(p,c,q,0xf04350); tri(c,d,q,0xe93440); tri(c,lower,d,0xd92238);
      if(i%4===2) {
        const m=c.clone().lerp(p,.31), u=m.clone().lerp(q,.23);
        const tip=m.clone().lerp(lower,.136);
        m.addScaledVector(centre,-.045); u.addScaledVector(centre,-.045); tip.addScaledVector(centre,-.04);
        tri(m,tip,u,0x291527);
      }
    }
  }
  // A slightly inset convex skin lets neighbouring cut faces part
  // without the solver ejecting them from overlapping proxies.
  const hull=[];
  for(const v of [centre,lower,...ring])hull.push(v.x-pivot.x,v.y*.96-pivot.y,v.z-pivot.z);
  return {coords,shades,hull,pivot};
}
export const wedges=Array.from({length:7},(_,k)=>fruitPatch(k));
export function wedgeGeometry({coords,shades}){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(coords,3));
  g.setAttribute('color',new T.Float32BufferAttribute(shades,3));
  g.computeVertexNormals();
  return g;
}

import * as T from 'three';

// Values in radii. The shell, free surface and curved splinters share this
// profile, including the turned foot, shoulder and rolled return of the lip.
export const profiles = [
  [[.78,-2.16],[.96,-2.12],[1,-2],[1,.47],[.94,.73],[.53,1.17],[.44,1.32],[.42,1.89],[.51,1.94],[.5,2.06],[.35,2.08],[.34,1.9]],
  [[.68,-1.57],[.91,-1.46],[1,-1.18],[.98,.29],[.87,.63],[.53,.96],[.48,1.24],[.57,1.28],[.55,1.46],[.41,1.46],[.4,1.28]],
  [[.79,-1.24],[.96,-1.19],[1,-1.04],[1,.72],[.97,.82],[.83,.94],[.84,1.04],[.91,1.06],[.9,1.16],[.74,1.16],[.75,1.03]],
];
export const lathe=(path,steps=28)=>new T.LatheGeometry(path.map(([r,h])=>new T.Vector2(r,h)),steps);
export function bottleShape(i) {
  const a=profiles[i];
  return lathe([[0,a[0][1]+.04],...a,...a.slice(0,-4).reverse().map(([r,y])=>[r-.079,y+.102]),[0,a[0][1]+.16]]);
}
export function glassPatch(i) {
  const shape=Math.floor(i/6), piece=i%6;
  const g=lathe(profiles[shape],6);
  const v=g.attributes.position;
  const length=profiles[shape].length;
  const edge=(k,j)=>k*Math.PI/3+.21*Math.sin((k%6)*13+j*2.88)+.12*Math.sin(j*1.52);
  for(let j=0;j<v.count;j++) {
    const ring=j%length;
    const u=Math.floor(j/length)/6;
    const a=edge(piece,ring)*(1-u)+edge(piece+1,ring)*u;
    const [r,y]=profiles[shape][ring];
    v.setXYZ(j,r*Math.sin(a),y,r*Math.cos(a));
  }
  g.computeVertexNormals();
  return g.center();
}

// Voronoi cells on an ellipsoid, constructed by clipping the unit sphere
// against the bisectors of an asymmetric constellation of impact directions.
// Every face has an outer rind, a band of pale pith and an uneven red core.
export function fruitPatch(k,egg=false) {
  const sites=[
    [.23,.91,.31],[.26,-.94,-.26],[.88,.12,.41],[-.66,.36,.8],
    [-.95,-.27,-.18],[-.27,.13,-.95],[.75,.05,-.77],
  ].slice(0,egg?6:7).map(a=>new T.Vector3(...a).normalize());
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
  const coords=[], shades=[];
  const lower=new T.Vector3(.06,-.09,.025);
  const tri=(a,b,c,shade)=>{
    for(const p of [a,b,c]) {
      coords.push(p.x,p.y*(egg?1.34:.96),p.z);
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
    const p=a.clone().multiplyScalar(egg ? .96:.865);
    const q=b.clone().multiplyScalar(egg ? .96:.865);
    const shell=egg?0xfff2df:0x438e31;
    const middle=(v,t)=>v.clone().lerp(centre,t).normalize();
    for(let j=0;j<4;j++) {
      const c=middle(a,j/4),d=middle(b,j/4);
      const e=middle(a,(j+1)/4),f=middle(b,(j+1)/4);
      tri(c,d,e,shell); tri(e,d,f,shell);
    }
    tri(a,p,b,0xe8efbb); tri(b,p,q,0xfff5ce);
    if(egg) tri(p,centre.clone().multiplyScalar(.955),q,0xffedcf);
    else {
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
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(coords,3));
  g.setAttribute('color',new T.Float32BufferAttribute(shades,3));
  g.computeVertexNormals();
  return g.center();
}

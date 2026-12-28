import * as T from 'three';

// The same radial profiles drive the intact lathes and the broken walls.
// Each part is built once, in metres in the parent's local frame. Its
// recentered bounds also size the flat Havok proxy.
export const profiles={
  'paint-bottle':[[.84,-1],[.98,-.96],[1,-.89],[1,.31],[.95,.4],[.51,.62],[.47,.86],[.56,.9],[.56,.98],[.38,1],[.37,.9]],
  jug:[[.81,-1],[1,-.9],[1,.22],[.94,.46],[.67,.67],[.43,.72],[.43,.87],[.51,.89],[.51,.97],[.32,1]],
  cola:[[.7,-1],[.99,-.94],[1,-.68],[.86,-.38],[.96,-.16],[1,.37],[.95,.5],[.45,.77],[.41,.9],[.48,.94],[.45,1]],
  'marble-jar':[[.87,-1],[1,-.92],[1,.64],[.88,.77],[.84,.86],[.95,.91],[.95,1],[.76,1]],
};
export const mugProfile=[[0,-1],[.79,-1],[.96,-.89],[1,.96],[.96,1],[.87,1],[.85,-.76],[0,-.76]];
export const closures={
  cola:[.48,0xff1d13], 'marble-jar':[.97,0xffaf17],
  jug:[.55,0xe5ab56], 'paint-bottle':[.55,0xe5ab56],
};

function radius(path,y){
  for(let i=1;i<path.length;i++){
    const [r,h]=path[i], [a,b]=path[i-1];
    if(h>=y && h>b)return a+(r-a)*(y-b)/(h-b);
  }
  return 1;
}

// An open sector cut along two independent zigzag paths. Connect the
// curved inner and outer skins with a polished bevel at the fracture.
function wallPatch(type,m,j){
  const path=profiles[type]??mugProfile, thick=type==='mug'?.007:.003;
  const high=j?[.08,.31,.26,.45,.25,.29,.02]:[-.25,-.04,-.13,.11,.02,.17,-.18];
  const low=j?[-.15,-.25,-.18,-.48,-.29,-.36,-.21]:[-.43,-.8,-.69,-.84,-.55,-.65,-.29];
  const points=[], facet=[];
  function tri(a,b,c,rim=0){
    points.push(...a,...b,...c);facet.push(rim,rim,rim);
  }
  function edge(a,b){
    tri(a[0],a[1],b[0],1);tri(b[0],a[1],b[1],1);
  }
  let last;
  for(let i=0;i<high.length;i++){
    const col=[];
    for(let k=0;k<=4;k++){
      const v=k/4, y=low[i]+v*(high[i]-low[i]);
      const theta=(i-3)*(j?.176:.215)+.09*(v-.5)+.035*Math.sin(3*i+5*k);
      const r=radius(path,y)*m.r;
      const pt=d=>[Math.sin(theta)*d,m.half*y,Math.cos(theta)*d];
      const pair=[pt(r),pt(r-thick)];
      col.push(pair);
      if(k && (i===0||i===high.length-1))edge(col[k-1],pair);
      if(!last)continue;
      if(k===0||k===4)edge(last[k],pair);
      if(k)for(let side=0;side<2;side++){
        const a=last[k-1][side], b=col[k-1][side], c=last[k][side], d=pair[side];
        tri(a,b,c);tri(b,d,c);
      }
    }
    last=col;
  }
  return part(points,facet,j?Math.PI:0,m.material);
}
function part(points,facet,angle,material,color){
  const bounds=new T.Box3().setFromArray(points),size=bounds.getSize(new T.Vector3());
  const pivot=bounds.getCenter(new T.Vector3());
  for(let i=0;i<points.length;i+=3){
    points[i]-=pivot.x;points[i+1]-=pivot.y;points[i+2]-=pivot.z;
  }
  const q=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),angle);
  return {points,facet,size,pivot:pivot.applyQuaternion(q),q,material,color};
}
function closure(type,m){
  const [ratio,color]=closures[type], r=m.r*ratio, h=m.half*.069;
  const points=[],facet=[];
  // Crimped, torn lower edge and stamped top. A missing sector exposes
  // the thin lip on the jar. Cork stoppers have a splintered underside.
  const n=24, jar=type==='marble-jar', wood=type==='jug'||type==='paint-bottle';
  const top=[0,m.half+h,0],bottom=[0,m.half-h,0];
  function rim(i,y){
    const a=2*Math.PI*i/n, d=r*(i%2?.94:1);
    return [Math.cos(a)*d,m.half+y,Math.sin(a)*d];
  }
  for(let i=0;i<(jar?20:n);i++){
    const a=rim(i,h), b=rim(i+1,h);
    const u=rim(i,-h*(.8+.44*Math.sin(17*i))),v=rim(i+1,-h*(.8+.44*Math.sin(17*((i+1)%n))));
    points.push(...top,...b,...a,...a,...b,...u,...u,...b,...v);
    facet.push(0,0,0,1,1,1,1,1,1);
    if(wood){points.push(...bottom,...u,...v);facet.push(0,0,0);}
  }
  return part(points,facet,0,wood?'cork':'lid',color);
}
function handle(m){
  const arc=new T.TorusGeometry(1,.216,7,18,Math.PI*1.34);
  arc.rotateZ(-Math.PI*.67).scale(.484*m.r,.57*m.half,.52*m.r).translate(1.09*m.r,.12*m.half,0);
  const g=arc.toNonIndexed(),points=Array.from(g.attributes.position.array);
  arc.dispose();g.dispose();
  return part(points,new Array(points.length/3).fill(0),0,'ceramic');
}

export function brokenParts(type,m){
  return [wallPatch(type,m,0),wallPatch(type,m,1),type==='mug'?handle(m):closure(type,m)];
}
export function partGeometry({points,facet}){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  g.setAttribute('facet',new T.Float32BufferAttribute(facet,1));
  g.computeVertexNormals();
  return g;
}

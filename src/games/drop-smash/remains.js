import * as T from 'three';

// The same radial profiles drive the intact lathes and the broken pieces.
// Each piece is built once, in metres in the parent's local frame. Its
// recentred bounds also size the Havok proxy.
export const profiles={
  'paint-bottle':[[.84,-1],[.98,-.96],[1,-.89],[1,.31],[.95,.4],[.51,.62],[.47,.86],[.56,.9],[.56,.98],[.38,1],[.37,.9]],
  jug:[[.81,-1],[1,-.9],[1,.22],[.94,.46],[.67,.67],[.43,.72],[.43,.87],[.51,.89],[.51,.97],[.32,1]],
  cola:[[.7,-1],[.99,-.94],[1,-.68],[.86,-.38],[.96,-.16],[1,.37],[.95,.5],[.45,.77],[.41,.9],[.48,.94],[.45,1]],
  'marble-jar':[[.87,-1],[1,-.92],[1,.64],[.88,.77],[.84,.86],[.95,.91],[.95,1],[.76,1]],
};
export const mugProfile=[[0,-1],[.79,-1],[.96,-.89],[1,.96],[.96,1],[.87,1],[.85,-.76],[0,-.76]];
export const closures={
  cola:[.48,0xff1d13], 'marble-jar':[.97,0xffaf17],
  jug:[.55,0xe5ab56], 'paint-bottle':[.55,0xfaf6ea],
};
function radius(path,y){
  for(let i=1;i<path.length;i++){
    const [r,h]=path[i], [a,b]=path[i-1];
    if(h>=y && h>b)return a+(r-a)*(y-b)/(h-b);
  }
  return 1;
}

// A broken bottle leaves a ragged neck, a heavy base and a handful of
// curved, pointed shards. No sheet of wall is ever wider than a palm.
const outlines=[
  [[.1,-.75,-1,-.55,0],[.2,.45,1,.35,.1]],
  [[-1,-.85,-.6,-.2,.45],[-.9,.1,.75,1,.55]],
  [[-.5,-1,-.8,-1,-.35],[-.4,.15,1,.25,-.25]],
  [[-.1,-.35,-1,-.4,-.2],[0,.8,.35,1,-.1]],
];
function curved(type,m,columns,name,mass,capped=false){
  const path=profiles[type]??mugProfile, thick=type==='mug'?.006:.0038;
  const points=[], facet=[], round=[];
  const tri=(a,b,c,rim=0,side=0)=>{
    points.push(...a,...b,...c);facet.push(rim,rim,rim);
    // Curved faces shade smoothly, cut edges stay flat.
    for(const v of [a,b,c]){const d=Math.hypot(v[0],v[2])||1;round.push(side*v[0]/d,0,side*v[2]/d);}
  };
  const at=(theta,y,inset)=>{
    const r=radius(path,y)*m.r-inset;
    return [Math.sin(theta)*r,m.half*y,Math.cos(theta)*r];
  };
  let last;
  for(const [theta,lo,hi] of columns){
    const mid=(lo+hi)/2, col=[lo,mid,hi].map(y=>[at(theta,y,0),at(theta,y,thick)]);
    if(last){
      for(let k=0;k<2;k++){
        const [a,A]=last[k],[b,B]=col[k],[c,C]=last[k+1],[d,D]=col[k+1];
        tri(a,b,c,0,1);tri(b,d,c,0,1);tri(A,C,B,0,-1);tri(B,C,D,0,-1);
      }
      for(const k of [0,2]){
        tri(last[k][0],last[k][1],col[k][0],1);tri(col[k][0],last[k][1],col[k][1],1);
      }
      if(capped){
        const o=[0,-m.half,0],i=[0,-m.half+thick*1.6,0];
        tri(o,col[0][0],last[0][0]);tri(i,last[0][1],col[0][1]);
      }
    }else if(!capped)for(let k=0;k<2;k++){
      tri(col[k][0],col[k+1][0],col[k][1],1);tri(col[k][1],col[k+1][0],col[k+1][1],1);
    }
    last=col;
  }
  return {...part(points,facet,m.material,name,mass),round};
}
const jag=i=>.5*Math.sin(i*2.3)+.5*Math.sin(i*4.1+1);
function ring(type,m,name,mass,column,capped){
  const n=14;
  return curved(type,m,Array.from({length:n+1},(_,i)=>[i/n*2*Math.PI,...column(jag(i%n))]),name,mass,capped);
}
function shards(type,m,n,lo,hi){
  const width=Math.min(1.25,.078/m.r), rows=2;
  return Array.from({length:n},(_,i)=>{
    const [low,high]=outlines[i%outlines.length], row=i%rows;
    const middle=lo+(hi-lo)*(row+.5)/rows, reach=(hi-lo)/rows*.54, turn=(i+.4*row)/n*2*Math.PI;
    return {...curved(type,m,low.map((v,j)=>[turn+(j/4-.5)*width,middle+v*reach,middle+Math.max(high[j],v+.06)*reach]),
      'shard-'+i,.03),turn};
  });
}
function part(points,facet,material,name,mass,color){
  const bounds=new T.Box3().setFromArray(points),size=bounds.getSize(new T.Vector3());
  const pivot=bounds.getCenter(new T.Vector3());
  for(let i=0;i<points.length;i+=3){
    points[i]-=pivot.x;points[i+1]-=pivot.y;points[i+2]-=pivot.z;
  }
  return {points,facet,size,pivot,material,name,mass,color};
}
function closure(type,m){
  const [ratio,color]=closures[type], r=m.r*ratio, h=m.half*.069;
  const g=new T.CylinderGeometry(r,r,2*h,20).toNonIndexed().translate(0,m.half,0);
  const points=Array.from(g.attributes.position.array);g.dispose();
  return part(points,new Array(points.length/3).fill(0),type==='jug'?'cork':'lid','closure',.014,color);
}
function handle(m){
  const arc=new T.TorusGeometry(1,.216,7,18,Math.PI*1.34);
  arc.rotateZ(-Math.PI*.67).scale(.484*m.r,.57*m.half,.52*m.r).translate(1.09*m.r,.12*m.half,0);
  const g=arc.toNonIndexed(),points=Array.from(g.attributes.position.array);
  arc.dispose();g.dispose();
  return part(points,new Array(points.length/3).fill(0),'ceramic','handle',.03);
}
export function brokenParts(type,m){
  if(type==='cola')return [closure(type,m)];
  if(type==='mug')return [handle(m),ring(type,m,'base',.12,j=>[-.98,-.5+.16*j],true),...shards(type,m,5,-.45,.95)];
  const jar=type==='marble-jar', neck=jar?.7:.5;
  return [closure(type,m),ring(type,m,'neck',.09,j=>[neck+.1*j,.985]),
    ring(type,m,'base',.2,j=>[-.985,-.68+.11*j],true),...shards(type,m,type==='jug'?9:7,-.7,jar?.66:.42)];
}
export function partGeometry({points,facet,round}){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  g.setAttribute('facet',new T.Float32BufferAttribute(facet,1));
  g.computeVertexNormals();
  const n=g.attributes.normal;
  if(round)for(let i=0;i<n.count;i++)if(round[3*i]||round[3*i+2])n.setXYZ(i,round[3*i],0,round[3*i+2]);
  return g;
}

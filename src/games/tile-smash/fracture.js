import { Float32BufferAttribute } from 'three';
import { solid } from './geometry.js';

// Clip an octagonal crystal against the perpendicular bisectors of its seeds.
export function regions(pattern) {
  let seed=pattern*931+151;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  const sites=Array.from({length:8},(_,i)=>{
    const a=i*2.39996+pattern, r=Math.sqrt(i/8)*(.34+random()*.25);
    return [r*Math.cos(a),r*Math.sin(a)];
  });
  return sites.map(([x,y])=>{
    let poly=[[-.41,-.47],[.41,-.47],[.47,-.41],[.47,.41],[.41,.47],[-.41,.47],[-.47,.41],[-.47,-.41]];
    for(const [a,b] of sites) {
      if(a===x && b===y) continue;
      const side=([u,v])=>(u-(a+x)*.5)*(a-x)+(v-(b+y)*.5)*(b-y);
      const cut=[];
      poly.forEach((p,i)=>{
        const q=poly[(i+1)%poly.length], d=side(p), e=side(q);
        if(d<=0) cut.push(p);
        if((d<=0)!==(e<=0)) {
          const k=d/(d-e);
          cut.push([p[0]+(q[0]-p[0])*k,p[1]+(q[1]-p[1])*k]);
        }
      });
      poly=cut;
    }
    return poly;
  });
}

export function fracture(pattern) {
  const g=solid(), pivots=[];
  for(const poly of regions(pattern)) {
    const x=poly.reduce((sum,p)=>sum+p[0],0)/poly.length;
    const y=poly.reduce((sum,p)=>sum+p[1],0)/poly.length;
    const layer=(k,z)=>poly.map(([u,v])=>[x+(u-x)*k,y+(v-y)*k,z]);
    const face=layer(.94,.5), mid=layer(1,.38), back=layer(.87,-.47);
    g.cap(face,[x,y,.51],0xffffff,1);
    g.strip(face,mid,0xffffff,1.62);
    g.strip(mid,back,0xffffff,-1);
    g.cap(back,[x,y,-.47],0xffffff,-1);
    for(let i=0;i<poly.length*18;i++) pivots.push(x,y);
  }
  const geo=g.build();
  geo.setAttribute('pivot',new Float32BufferAttribute(pivots,2));
  return geo;
}

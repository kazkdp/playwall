import { spans } from './spans.js';
import { V } from './layout.js';

// Keep the two mechanisms level at their shared support. Divide spare
// length by growth allowance, or compress both equally in a tight scan.
export function fit(l,def){
  const specs=def.row.map(k=>spans[k]);
  const min=specs.reduce((n,p)=>n+p.min,0),max=specs.reduce((n,p)=>n+p.max,0);
  const share=Math.max(0,(l.span-min)/(max-min)),scale=Math.min(1,l.span/min);
  let z=l.sill;
  const nodes=[V(l.x,l.y,z)],edges=[];
  for(const [i,p] of specs.entries()){
    const count=def.parts[i].links?.length??1;
    const step=(p.min*scale+(p.max-p.min)*share)/count;
    for(let j=0;j<count;j++){
      const a=nodes.length-1;
      nodes.push(V(l.x,l.y,z+=step));
      edges.push([p.edge,a,a+1]);
    }
  }
  return {nodes,edges};
}

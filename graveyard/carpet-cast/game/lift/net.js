import {Mesh,DynamicDrawUsage} from 'three';
import {sculpt,tau} from '../geometry.js';
import {stock,V,cane,teal,brass,cord,bronze} from './workshop.js';
import {sag,onNet} from './shoal.js';

function bamboo(h,g){
  for(const side of [-1,1])for(const across of [false,true]){
    const point=x=>across?V(x,0,side*h):V(side*h,0,x);
    g.bar(point(-h-.018),point(h+.018),.013,cane);
    for(let i=-2;i<=2;i++){
      const d=i*h/3;
      g.bar(point(d-.005),point(d+.005),.0148,bronze,0,1,10);
      g.bar(point(d-.003),point(d+.004),.0154,cane,0,0,10);
    }
    for(const sign of [-1,1]){
      const p=point(sign*(h+.018));
      g.oval(p.x,p.y,p.z,.009,.009,.009,brass,1);
      for(let i=0;i<4;i++){
        const at=sign*(h-.021+i*.008);
        g.bar(point(at-.004),point(at+.004),.019+(i===1?.002:0),teal,0,3,10);
      }
    }
  }
  for(const x of [-h,h])for(const z of [-h,h]){
    g.patch(13,7,(u,v)=>{
      const a=tau*u,b=tau*v,r=.021+.005*Math.cos(b);
      const dx=Math.sin(a)*r,side=.005*Math.sin(b);
      return [x+(dx+side)*.707,Math.cos(a)*r,z+Math.sign(x*z)*(dx-side)*.707,teal,u,v,3];
    });
  }
}

// Closed pentagonal strands share a height grid. Alternate the over/under
// offset at every crossing. Each update only touches the dynamic Y values.
export function net(root,l,mat){
  const h=l.half,g=stock(),grid=sculpt(),n=14,N=n*2;
  bamboo(h,g);
  const rim=g.mesh(root,mat,'Bound split cane');
  const rows=[],heights=new Float32Array((N+1)**2);
  for(let axis=0;axis<2;axis++)for(let i=1;i<n;i++){
    grid.patch(N,5,(t,v)=>{
      const j=Math.round(t*N),x=axis?2*i:j,z=axis?j:2*i;
      const a=v*tau,d=.0023*Math.cos(a);
      const over=(axis?1:-1)*.0017*Math.cos((i+j/2)*Math.PI);
      const y=.0023*Math.sin(a)+over;
      rows.push(x*(N+1)+z);
      return [(x/n-1)*h+(axis?d:0),y,(z/n-1)*h+(axis?0:d),cord,t*h*2,v,2];
    },true);
  }
  const cloth=new Mesh(grid.finish(),mat),pos=cloth.geometry.attributes.position;
  const rest=pos.array.slice();
  cloth.name='Knotted hammock';cloth.frustumCulled=false;root.add(cloth);
  pos.setUsage(DynamicDrawUsage);
  const corner=V(),eye=V();
  return (s,rope)=>{
    rim.position.copy(s.net);rim.rotation.x=-s.tip;
    cloth.position.copy(rim.position);cloth.rotation.x=-s.tip;
    let k=0;
    for(let x=0;x<=N;x++)for(let z=0;z<=N;z++)heights[k++]=sag(s,h,x/n-1,z/n-1);
    for(let i=0;i<rows.length;i++)pos.array[i*3+1]=rest[i*3+1]+heights[rows[i]];
    pos.needsUpdate=true;
    eye.copy(s.net).y+=l.sling-.018;
    for(let i=0;i<4;i++){
      onNet(corner,s,h,i&1?1:-1,i&2?1:-1);
      rope(i+1,corner,eye,.0044);
    }
  };
}

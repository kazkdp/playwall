// Small joinery and plants shared by the Hollow and the Meadow: windows,
// lanterns, railed walks, doors, chimneys and their smoke.
import { ShaderMaterial } from 'three';
import { Clay,TAU } from './craft.js';
import { V } from './layout.js';

const {sin,cos,abs}=Math;
export const BARK=17,OAK=18,PANE=19,STUCCO=20,ROOF=21,TURF=22,BLADE=23,DEW=26;
const walnut=0x6a361b,rail=0x97512b,sap=0xd99247;

// A tangent frame on the main mushroom keeps the circular sash and
// awning flush with the compound curve instead of hovering out in front.
export function porthole(g,point,r,large=false){
  const n=large?20:8;
  const rings=[[1.22,-.28],[1.14,.12],[.98,.26],[.86,.18],[.8,.06]];
  g.tag=OAK;
  g.grid(n,4,(u,v,i,j)=>{
    const [k,t]=rings[j],p=point(r*k*cos(u*TAU),r*k*1.15*sin(u*TAU),r*t);
    g.vertex(p.x,p.y,p.z,j===2?rail:walnut);
  });
  g.tag=PANE;
  g.grid(n,2,(u,v)=>{
    const p=point(r*.83*v*cos(u*TAU),r*.96*v*sin(u*TAU),r*(.21-.15*v*v));
    g.vertex(p.x,p.y,p.z,0xffb73e,1.6-.89*v);
  });
  g.tag=OAK;
  for(const s of [0,1]){
    const a=[-1,0,1].map(t=>point(r*.91*t*s,r*1.03*t*(1-s),r*(.247-.083*abs(t))));
    g.cord(a,r*.092,walnut,large?6:4);
  }
  if(large)g.bean(...point(0,0,r*.27).toArray(),r*.18,r*.18,r*.15,sap,7,3);
}
export function lantern(g,p,r){
  const {x,y,z}=p;
  g.tag=OAK;
  g.lathe(x,y,z,[[-1.37*r,0],[-1.11*r,r*.96],[-.86*r,.71*r],[.94*r,r],
    [1.09*r,1.29*r],[1.86*r,.3*r],[2*r,0]],walnut,6);
  g.tag=PANE;
  g.lathe(x,y,z,[[-r,.73*r],[.83*r,1.07*r]],0xffba42,6);
  g.tag=OAK;
  for(let j=0;j<5;j++){
    const t=j*TAU/5;
    g.cord([V(x+r*.79*sin(t),y-r,z+r*.79*cos(t)),V(x+r*1.1*sin(t),y+r,z+r*1.1*cos(t))],.082*r,walnut,3);
  }
  g.cord([V(x,y+1.6*r,z),V(x,y+3.2*r,z)],r*.14,walnut,4);
}

function chimney(g,x,y,z,k){
  g.tag=OAK;
  g.lathe(x,y,z,[[-.17,.044],[.015,.047],[.076,.041],[.093,.062],[.117,.062],
    [.149,.031],[.151,0]].map(([h,r])=>[h*k,r*k,r*k,h>.076?walnut:0xb57141,h*.18*k]),rail,12,.04);
  for(let i=0;i<2;i++)for(let j=0;j<11;j++){
    const a=(j+i*.5)*TAU/11,r=(.057-i*.008)*k;
    g.bean(x+r*sin(a),y+(.105+i*.019)*k,z+r*cos(a)+.016*k,.017*k,.012*k,.016*k,j%2?0x8b4a23:0x784023,4,2);
  }
  g.cord([V(x,y+.136*k,z),V(x+.023*k,y+.186*k,z)],.008*k,walnut,5);
}

// One indexed strip per plank. Ropes share the exact trunk, stair and
// bridge endpoints. All the walkways are outside the gameplay route.
export function walk(g,points,width,railHeight,{steps=false,braces=false,cross=false,far=false}={}){
  const last=points.length-1;
  const paths=[[],[]];
  g.tag=OAK;
  for(let i=0;i<=last;i++){
    const d=points[Math.min(i+1,last)].clone().sub(points[Math.max(i-1,0)]);
    const side=V(-d.z,0,d.x).normalize();
    for(let j=0;j<2;j++){
      const p=points[i].clone().addScaledVector(side,width*(j-.5));
      paths[j].push(p);
      if(i%2===0||i===last){
        g.cord([p.clone().add(V(0,-.017,0)),p.clone().add(V(0,railHeight+.004,0))],far?.005:.0064,walnut,5);
      }
    }
  }
  const [a,b]=paths;
  for(let i=0;i<last;i++){
    const start=[a[i],b[i]],end=[a[i+1],b[i+1]];
    g.grid(4,1,(u,v,j,k)=>{
      const t=j===1||j===2?.984:.014;
      const p=start[k].clone().lerp(end[k],t);
      if(steps)p.y=start[k].y;
      const base=j>=2;
      g.vertex(p.x,p.y-(base?.016:0),p.z,base?walnut:i%2?0xc77b40:0xb8733b);
    });
    for(const edge of [a,b]){
      const y=edge[i].y;
      g.grid(1,1,(u,v,j,k)=>{
        const p=edge[i+j];
        g.vertex(p.x,(steps?y:p.y)-v*.016,p.z,rail);
      },false);
    }
    if(braces&&i%3===0){
      const high=b[i].clone(),low=a[i].clone();low.y-=.064;
      g.cord([high,low],.009,walnut,5);
    }
  }
  for(const line of paths){
    const top=line.map(p=>p.clone().add(V(0,railHeight,0)));
    g.cord(top,far?.0038:.0052,braces?rail:0xc28c51,5);
    g.cord(line,.006,walnut,4);
    if(cross)for(let i=0;i<last-1;i+=2){
      g.cord([line[i],top[i+2]],.0031,rail,4);
      g.cord([top[i],line[i+2]],.0031,rail,4);
    }
  }
}
export function doorway(g){
  // Hinge at the left jamb. The blank top corners of a rectangle would
  // hit the arch, so each board follows the curved cutout.
  g.tag=OAK;
  for(let i=0;i<9;i++){
    const x=.009+.018*i,h=.067+.098*Math.sqrt(1-((i-4)/4.55)**2);
    g.grid(4,1,(u,v,j)=>{
      const s=j<2?1:-1;
      g.vertex(x+s*.00881,h*v,j%3?-.008:.008,i%3?0x935022:0xac6533);
    });
    g.grid(1,1,(u,v)=>g.vertex(x-.009+.018*u,h,.008-.016*v,walnut),false);
  }
  porthole(g,(a,b,c)=>V(.081+a,.107+b,.012+c),.022,true);
  g.tag=OAK;
  const ring=[];
  for(let j=0;j<=12;j++)ring.push(V(.135+.01*cos(TAU*j/12),.054+.012*sin(TAU*j/12),.019));
  g.cord(ring,.0023,0xffb43c,5);
  g.bean(.135,.065,.017,.005,.006,.006,sap,8,4);
  for(const y of [.028,.105])g.cord([V(.002,y,.014),V(.046,y,.014)],[.006,.003],walnut,5);
}

// Two wisps share a single draw. Each is a swept volume that thins out
// toward the edge in each eye. Only the central curl needs to move.
export function roofVents(g,vents){
  for(const [x,y,z,k] of vents)chimney(g,x,y,z,k);
}

export function wisps(bank,x,u,test,chimneys){
  const g=new Clay();
  for(const [dx,y,z,k] of chimneys){
    g.grid(8,14,(a,t)=>{
      const r=(.014+.062*t)*k;
      g.tag=t;
      g.vertex(x+dx+r*sin(a*TAU),y+.14*k+.418*t,z+r*cos(a*TAU),0xffffff);
    });
  }
  const shader=new ShaderMaterial({
    uniforms:u,...test,depthWrite:false,transparent:true,
    vertexShader:`
      uniform float clock,wind;
      attribute float part;
      varying float mist;
      void main(){
        float t=part,flow=t*11.-clock*1.53;
        vec3 p=position;
        p.x+=t*(.064*sin(flow+position.z*8.)-.052-.144*wind);
        p.z+=t*.046*cos(flow);
        vec4 v=modelViewMatrix*vec4(p,1.);
        float edge=abs(dot(normalMatrix*normal,normalize(-v.xyz)));
        mist=edge*edge*smoothstep(0.,.14,t)*(1.-t)*(.105+.062*cos(flow*.73));
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader:`
      varying float mist;
      uniform float veil;
      uniform vec4 weather;
      void main(){
        gl_FragColor=vec4(1.,.88,.69,mist*(1.-veil)*smoothstep(4.,5.,weather.z));
        #include <colorspace_fragment>
      }`
  });
  return g.mesh(bank,shader);
}

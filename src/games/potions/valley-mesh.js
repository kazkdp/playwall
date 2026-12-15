// Build the static garden in named pieces for the artist, then batch by
// shader for the headset. Dimensions are already in wall-local metres.
const {sin,cos,PI} = Math;
export const mix=(a,b,t)=>a+(b-a)*t;
export const along=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];
const cross=([a,b,c],[d,e,f])=>[b*f-c*e,c*d-a*f,a*e-b*d];
const norm=v=>{ const length=Math.hypot(...v); return v.map(x=>x/length); };
const linear=new Map();
function pigment(hex) {
  if (!linear.has(hex)) linear.set(hex,[16,8,0].map(shift=>{
    const c=((hex>>shift)&255)/255;
    return c<.04045 ? c/12.92 : ((c+.055)/1.055)**2.4;
  }));
  return linear.get(hex);
}

export function valleyMesh() {
  const parts=[];
  let part,seed=1871;
  function rand() {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  }
  function start(name,material='land') {
    part={name,material,position:[],color:[],uv:[],index:[]};
    parts.push(part);
  }
  // A vertex stores linear colour and two context-specific shader values.
  function vertex(p,hex,brightness=1,u=0,v=0) {
    const c=pigment(hex);
    part.position.push(...p);
    part.color.push(c[0]*brightness,c[1]*brightness,c[2]*brightness);
    part.uv.push(u,v);
  }
  function grid(cols,rows,write) {
    for(let j=0;j<=rows;j++) for(let i=0;i<=cols;i++) {
      const k=part.position.length/3;
      write(i/cols,j/rows);
      if(i && j) part.index.push(k-cols-2,k-cols-1,k,k-cols-2,k,k-1);
    }
  }
  function quad(a,b,c,d,hex,light=1,glow=0) {
    const n=part.position.length/3;
    for(const p of [a,b,c,d]) vertex(p,hex,light,glow);
    part.index.push(n,n+1,n+2,n,n+2,n+3);
  }
  // Tapered timber, stems and railings. Close both ends.
  function pole(a,b,r,tip,hex,sides=6) {
    const axis=norm(b.map((x,i)=>x-a[i]));
    const right=norm(cross(axis,Math.abs(axis[1])>.9 ? [0,0,1] : [0,1,0]));
    const up=cross(axis,right);
    const n=part.position.length/3;
    grid(sides,1,(u,t)=>{
      const p=t ? b : a, k=t ? tip : r, angle=u*PI*2;
      const x=k*cos(angle),y=k*sin(angle);
      vertex(p.map((v,i)=>v+x*right[i]+y*up[i]),hex,.8+.34*(right[1]*cos(angle)+up[1]*sin(angle)-.55*cos(angle)));
    });
    const m=n+sides+1;
    for(let i=1;i<sides-1;i++) part.index.push(n,n+i+1,n+i,m,m+i,m+i+1);
  }
  // Uneven rings give individual stones, bushes and pillows of moss a
  // readable lit crown and a dark underside without another light pass.
  function mound([x,y,z],rx,ry,rz,hex,sides=7,wind=0) {
    const a=rand()*PI;
    const profile=[.62,1,.79,.24];
    const n=part.position.length/3;
    grid(sides,3,(u,t)=>{
      const theta=u*2*PI+a, f=Math.round(t*3);
      const jitter=.93+.14*sin(43*theta+f*9);
      const k=profile[f]*jitter;
      vertex([x+rx*k*cos(theta),y+ry*(t*2-1+.085*sin(theta*3+f)),z+rz*k*sin(theta)],
        hex,(.34+.83*t-.17*cos(theta))*jitter,0,wind*t);
    });
    const m=n+3*(sides+1);
    for(let i=1;i<sides-1;i++) part.index.push(n,n+i,n+i+1,m,m+i+1,m+i);
  }
  return {parts,rand,start,vertex,grid,quad,pole,mound};
}

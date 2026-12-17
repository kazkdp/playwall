// Offline source for oak-plates.webp. Run with Node and Sharp. A repeat
// covers about half a metre of oak. R stores the weathered face and
// occluded splits, GB the slopes of the chipped edges in grain space.
// Alpha is an independent, isotropic bed of moss and tiny lichen islands.
import sharp from 'sharp';

const {floor,min,max,abs,sin,sqrt,exp,PI}=Math;
const size=1024, count=size*size;
const clamp=x=>min(1,max(0,x));
const ease=x=>x*x*(3-2*x);
const mix=(a,b,t)=>a+(b-a)*t;
const wrap=(x,n)=>x-n*floor(x/n);
let seed=529;
const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
const table=Float32Array.from({length:count},()=>random()-.5);
function noise(u,v,cols,rows) {
  const x=wrap(u,1)*cols,y=wrap(v,1)*rows,i=floor(x),j=floor(y);
  const a=ease(x-i),b=ease(y-j),k=(i+1)%cols,m=j*size,n=(j+1)%rows*size;
  return mix(mix(table[i+m],table[k+m],a),mix(table[i+n],table[k+n],a),b);
}

// Stretch each cell along the limb. Lift the downhill edge over the
// next one and score tapered secondary splits into the projecting lip.
const cols=15,rows=5;
const cells=Array.from({length:cols*rows},()=>({
  x:.06+.88*random(),y:.06+.88*random(),lift:random(),
  tone:random()-.5,split:random()-.5,skew:random()-.5,
}));
const relief=new Float32Array(count),tone=new Float32Array(count);
for(let j=0;j<size;j++) for(let i=0;i<size;i++) {
  const u=i/size,v=j/size;
  const x=u+.031*noise(u,v,6,3)+.022*sin(2*PI*(v*2+u))+.014*noise(u,v,13,8);
  const y=v+.042*noise(x,v,10,4);
  const a=cols*(x+.008*noise(x,y,30,15)+.0029*noise(x,y,82,49)+.0013*noise(u,v,201,194));
  const b=rows*(y+.016*noise(x,y,42,20)+.011*noise(x,y,104,70)+.0043*noise(u,v,190,167));
  let d1=10,d2=10,dx,dy,c;
  for(let l=floor(b)-1;l<=floor(b)+1;l++) for(let k=floor(a)-1;k<=floor(a)+1;k++) {
    const cell=cells[wrap(l,rows)*cols+wrap(k,cols)];
    const s=a-k-cell.x,t=b-l-cell.y;
    const d=s*s+t*t;
    if(d<d1) {
      d2=d1; d1=d; dx=s; dy=t; c=cell;
    } else if(d<d2) d2=d;
  }
  const edge=sqrt(d2)-sqrt(d1);
  const lift=clamp(.38-dy)*(.24+.61*c.lift);
  const bevel=ease(clamp(edge/(.11+.21*lift)));
  const line=(dx-c.split*.68+.45*dy*c.skew+.025*sin(16*dy));
  const crack=exp(-line*line*1080)*ease(clamp((.13-dy)*2.1));
  const fibre=.119*noise(x,y,111,16)+.071*noise(x,y,243,48)+.047*noise(x,y,408,71);
  const grain=fibre+.049*noise(u,v,350,350);
  const k=i+j*size;
  relief[k]=(.17+.34*lift+.048*c.tone)*bevel+.11*edge+grain*.51-.136*crack;
  tone[k]=.54+.27*c.tone+.16*lift+.066*edge+grain*1.67-.33*crack
    -.48*exp(-edge*edge*137)+.091*bevel*(1-ease(clamp(edge/.43)));
}
const rgba=Buffer.alloc(4*count);
const height=(x,y)=>relief[wrap(x,size)+size*wrap(y,size)];
for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
  const i=x+size*y;
  let dx=0,dy=0,shade=0;
  for(const r of [1,3,7,13]) {
    const l=height(x-r,y),d=height(x+r,y),a=height(x,y+r),b=height(x,y-r);
    dx+=(l-d)/r;
    dy+=(b-a)/r;
    shade+=max(0,(l+d+a+b)*.25-relief[i]);
  }
  rgba[4*i]=255*clamp(tone[i]-.28*shade);
  rgba[4*i+1]=255*clamp(.5+1.62*dx);
  rgba[4*i+2]=255*clamp(.5+1.62*dy);
  const u=x/size,v=y/size;
  const soil=.44*noise(u,v,16,16)+.32*noise(u,v,41,41)+.24*noise(u,v,93,93);
  const tufts=.37*noise(u,v,191,191)+.33*noise(u,v,405,405);
  rgba[4*i+3]=16+224*clamp(.5+soil+tufts);
}
await sharp(rgba,{raw:{width:size,height:size,channels:4}})
  .webp({quality:96,alphaQuality:72,smartSubsample:true}).toFile(new URL('./art/oak-plates.webp',import.meta.url).pathname);

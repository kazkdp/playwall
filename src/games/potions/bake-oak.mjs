// Offline material source. Run with node bake-oak.mjs from this directory.
// Red is relief with cavity shading, green and blue are signed slopes.
// Tile in both directions so the cut can go on the back of each limb.
import sharp from 'sharp';

const {cos,sin,PI,floor,abs,sqrt,min,max,exp}=Math;
const size=1024, n=size*size, tau=2*PI;
const clamp=x=>min(1,max(0,x));
const ease=t=>t*t*(3-2*t);
const mix=(a,b,t)=>a+(b-a)*t;
const fract=t=>t-floor(t);
const sq=x=>x*x;
const at=(x,y)=>((x+size)%size)+size*((y+size)%size);
let seed=95;
const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
const values=Float32Array.from({length:n},()=>rand()-.5);
function field(u,v,w,h) {
  const x=fract(u)*w,y=fract(v)*h,i=floor(x),j=floor(y);
  const dx=ease(x-i),dy=ease(y-j);
  const a=j*size,b=((j+1)%h)*size,k=(i+1)%w;
  return mix(mix(values[a+i],values[a+k],dx),mix(values[b+i],values[b+k],dx),dy);
}

// Carve tapered splits along the grain. Staggered forklets reconnect
// with a parent furrow at one end only, leaving small lifted scales.
const grooves=Array.from({length:32},(_,i)=>{
  const list=[];
  for(let f=0;f<7;f++) list.push({
    y:rand(),length:.042+rand()*.22,offset:rand()-.5,
    width:.05+rand()*.12,depth:.06+rand()*.26,lean:rand()*1.18-.59,
  });
  return {phase:rand()*tau,rate:1+floor(3*rand()),offset:i+.13+.74*rand(),list};
});
function ridge(x,y) {
  let cut=0;
  for(let j=floor(x)-1;j<=floor(x)+1;j++) {
    const g=grooves[(32+j)%32];
    const a=g.phase+tau*y*g.rate;
    const s=fract((x-g.offset-.145*sin(a))/32+.5)*32-16;
    const width=.055+.064*(1+cos(a+1.3));
    cut=max(cut,(.32+.096*cos(3*a))*exp(-sq(s/width)));
    for(const b of g.list) {
      const t=(fract(y-b.y+.5)-.5)/b.length;
      if(abs(t)>=1) continue;
      const d=s-b.offset-b.lean*t*t-.028*sin(6*t);
      cut=max(cut,b.depth*sqrt(1-t*t)*exp(-sq(d/(b.width*(1-.74*t*t)))));
    }
  }
  return cut;
}

const knots=[[.19,.24,.038,.073],[.78,.73,.031,.059],[.51,.47,.022,.052],[.43,.91,.049,.084]];
const relief=new Float32Array(n);
for(let j=0;j<size;j++) for(let i=0;i<size;i++) {
  const u=i/size,v=j/size;
  let x=u+.048*field(u,v,5,3)+.014*field(u,v,9,7)+.021*sin(tau*(v*2+u));
  const y=v+.022*field(x,v,12,6);
  let scar=0;
  for(const [a,b,w,h] of knots) {
    const dy=(y-b)/h,dx=(x-a)/w+.24*dy;
    const r=sqrt(sq(dx)+sq(dy))+.07*field(x,y,37,29);
    if(r>2.8) continue;
    x-=dx*w*.94*exp(-r*r*.42);
    scar+=exp(-.98*r*r)*(-.48+.17*cos(16*r)+.11*sin(29*r))+.15*exp(-sq((r-1.05)*4));
  }
  x+=.006*field(x,y,27,13)+.002*field(x,y,91,55);
  const plate=.115*sin(x*tau*11+.85*sin(y*tau*2))+.26*field(x,y,20,6);
  const fibres=.103*field(x,y,74,11)+.085*field(x,y,173,33)+.057*field(x,y,340,59);
  relief[at(i,j)]=.619+plate+fibres+.089*field(u,v,200,195)+scar-ridge(32*x,y);
}
const data=Buffer.alloc(n*3);
for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
  const i=at(x,y);
  let cavity=0,s=0,t=0;
  for(const r of [1,3,7,14]) {
    const l=relief[at(x-r,y)],b=relief[at(x,y-r)],a=relief[at(x,y+r)],d=relief[at(x+r,y)];
    cavity+=max(0,(l+b+a+d)/4-relief[i])*.31;
    s+=(l-d)/r;
    t+=(b-a)/r;
  }
  data[3*i]=255*clamp(relief[i]-cavity);
  data[3*i+1]=255*clamp(.5+s*.97);
  data[3*i+2]=255*clamp(.5+t*1.46);
}
await sharp(data,{raw:{width:size,height:size,channels:3}}).webp({quality:93,smartSubsample:true}).toFile('art/oak-grain.webp');

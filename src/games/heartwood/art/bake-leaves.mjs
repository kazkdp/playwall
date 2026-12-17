// Run with Node to rebuild the linear data atlas. One padded tile per
// species. Coordinates follow the midrib and stretch to the real margin.
// R = mottled tissue and relief, G = vascular mask, B = cross-rib slope.
// The mip chain filters fine veins before they become stereo shimmer.
import { writeFileSync } from 'node:fs';
import { deflateSync, crc32 } from 'node:zlib';

const {abs,exp,floor,max,min,sin,cos}=Math;
const clamp=x=>min(1,max(0,x));
const mix=(a,b,t)=>a+(b-a)*t;
const ease=x=>clamp(x)**2*(3-2*clamp(x));
const bell=x=>exp(-x*x);
function hash(x,y) {
  let n=Math.imul(x,1619)^Math.imul(y,131071);
  n=Math.imul(n^(n>>>13),0x85ebca6b);
  return ((n^(n>>>16))>>>0)/4294967296;
}
function noise(x,y) {
  const i=floor(x),j=floor(y),u=ease(x-i),v=ease(y-j);
  return mix(mix(hash(i,j),hash(i+1,j),u),mix(hash(i,j+1),hash(i+1,j+1),u),v)-.5;
}
function cells(x,y) {
  let a=9,b=9;
  for(let i=floor(x)-1;i<=floor(x)+1;i++) for(let j=floor(y)-1;j<=floor(y)+1;j++) {
    const u=x-i-.13-.74*hash(i,j),v=y-j-.13-.74*hash(i,j+137);
    const r=u*u+v*v;
    if(r<a) { b=a; a=r; } else if(r<b) b=r;
  }
  return bell((Math.sqrt(b)-Math.sqrt(a))*13);
}
const W=320,H=448,width=W*3,height=H*2,pad=8;
const rgb=Buffer.alloc(height*(width*3+1));
function paint(k,x,y) {
  const s=abs(x),u=x+k*5.37;
  const broad=noise(u*3.2,y*5.1),grain=noise(u*47,y*107);
  const irregular=noise(12*u,23*y)+.34*noise(35*u,70*y);
  // Opposite rows depart the midrib at slightly different heights,
  // turn towards the tip and split into finer, alternating branches.
  const angle=[.23,.14,.29,.115,.17,.205][k];
  const count=[12,6,5,11,8,7][k];
  const t=y-.015*irregular-.012*grain*s;
  const sweep=(1-.36*y)*s*(angle*(1.25-.36*s)+.024*broad);
  const row=(t-sweep)*count+.17*sin(y*16+k)+.15*Math.sign(x)+.12;
  const d=row-Math.round(row);
  const rib=bell(x/(.013+.031*(1-y)**1.65));
  const side=bell(d/(.019+.004*count-.017*s))*(1-.63*s)*ease((y-sweep)*14);
  const off=(s-.31*abs(d)+.06*irregular)*8.65-.21*d;
  const fine=bell((off-Math.round(off))*18)*(1-abs(d)*1.9);
  const lace=cells(u*19+1.6*d,y*52+irregular);
  const edge=ease((s-.944)*18);
  const mottling=.14*broad+.083*irregular+.05*grain+.038*noise(116*u,y*295);
  const spot=ease((noise(u*19,y*31)+.56*grain-.41)*13);
  const shade=.49+.065*cos(6.283*d)+mottling+.036*lace+.065*fine
    +.036*cos(x*16+4*y)+.047*edge-.092*spot;
  const vein=max(rib,.81*side,.21*fine,.081*lace,.14*edge);
  const slope=.5+1.85*x/(.022+.019*(1-y))*rib*.42
    -d*side*16+.055*sin(d*6.283)+.07*grain+.032*irregular;
  return [shade,vein,slope];
}
for(let j=0;j<height;j++) for(let i=0;i<width;i++) {
  const x=2*clamp((i%W+.5-pad)/(W-2*pad))-1;
  const y=clamp((j%H+.5-pad)/(H-2*pad));
  const c=paint(floor(j/H)*3+floor(i/W),x,y);
  const offset=(width*3+1)*j+1+3*i;
  // Six bits retain the fine ribs without storing invisible noise.
  for(let n=0;n<3;n++) rgb[offset+n]=Math.round(255*Math.round(63*clamp(c[n]))/63);
}
function word(n) {
  const b=Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}
function chunk(type,bytes) {
  const body=Buffer.concat([Buffer.from(type),bytes]);
  return Buffer.concat([word(bytes.length),body,word(crc32(body))]);
}
writeFileSync(new URL('lamina.png',import.meta.url),Buffer.concat([
  Buffer.from([137,80,78,71,13,10,26,10]),
  chunk('IHDR',Buffer.concat([word(width),word(height),Buffer.from([8,2,0,0,0])])),
  chunk('IDAT',deflateSync(rgb,{level:9})),chunk('IEND',Buffer.alloc(0)),
]));

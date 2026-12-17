// Two independent height fields in a small, tileable RG8 texture. The
// riverbed stays fixed in the red channel. Only the green strokes drift.
// Filter both into mipmaps so thin marks vanish smoothly in the distance.
import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGFormat } from 'three';
import { rng } from './sky.js';

export function waterDetail() {
  const n=128,random=rng(31095);
  const ink=new Uint8Array(n*n*2).fill(128);
  function dab(x,z,w,h,slant,ripple,light) {
    const reach=Math.ceil(h+Math.abs(slant)*w+1);
    for(let i=-Math.ceil(w);i<=w;i++) {
      const u=i/w;
      const bend=slant*i+h*(.16*Math.sin(4*u+x)+.09*Math.sin(11*u-z));
      for(let j=-reach;j<=reach;j++) {
        const v=(j-bend)/h;
        const r=u*u+v*v;
        if(r>=1) continue;
        const k=2*(((z+j+n)%n)*n+(x+i+n)%n)+Number(ripple);
        const tone=ripple ? 1-2.3*Math.abs(v) : .45-.48*u+.87*v-.68*r;
        const opacity=Math.min(1,3*(1-r));
        const value=128+light*tone;
        ink[k]=Math.max(0,Math.min(255,ink[k]+(value-ink[k])*opacity));
      }
    }
  }
  // Leave clear water between a few groups of submerged stones.
  for(let i=0;i<13;i++) {
    const x=n*random(),z=n*random();
    for(let j=0;j<8;j++) {
      const w=2+random()**2*8;
      dab(Math.round(x+36*random()),Math.round(z+22*random()),w,
        w*(.47+.36*random()),.72*random()-.36,false,60+58*random());
    }
  }
  for(let i=0;i<68;i++) {
    dab(Math.floor(n*random()),Math.floor(n*random()),4+14*random(),
      1.3+2.8*random(),.28*random()-.14,true,45+96*random());
  }
  const tex=new DataTexture(ink,n,n,RGFormat);
  tex.name='Pebbles and moving brushstrokes';
  tex.wrapS=tex.wrapT=RepeatWrapping;
  tex.magFilter=LinearFilter;
  tex.minFilter=LinearMipmapLinearFilter;
  tex.generateMipmaps=true;
  tex.needsUpdate=true;
  return tex;
}

// Painted in a mirrored longitudinal chart. Use angular latitude to give
// dorsal markings as much texture space as the flanks when viewed from above.
import { Color, DataTexture, LinearFilter, LinearMipmapLinearFilter } from 'three';
import { clamp } from './placement.js';

const palette={
  clown:[0xffefbf,0xff7412,0xee3709], tang:[0x64deff,0x1460f8,0x150a72],
  angel:[0xfffbea,0xffdb48,0xff7e12], puff:[0xfffae0,0xffbd25,0x915122],
  whale:[0xfff7df,0x498db6,0x18376f], turtle:[0xf4e994,0x65b06c,0x176752],
  manta:[0xfff1d0,0x2868a1,0x0c214c],
};
const cream=new Color(0xfff7da),ink=new Color(0x140f25),blue=new Color(0x08103c);
const honey=new Color(0xffae32),aqua=new Color(0x47fff6),spot=new Color(0x63351c);
const ochre=new Color(0x99370d),darkShell=new Color(0x371221),ivory=new Color(0xffedbb);
const square=x=>x*x;
function feather(x){return 1/(1+x*x);}

// Nested honeycomb scutes with light seams, an outer run of narrow costals
// and amber crescents. The underside has a separate sculpted plastron.
function carapace(c,x,y){
  const z=(x-.65)/.327,w=(y-.5)*2,r=Math.hypot(z,w);
  const v=z*2.08+.5;
  const column=Math.floor(Math.abs(w)*2.45+.5);
  const a=Math.abs(v+column*.5-Math.floor(v+column*.5)-.5);
  const b=Math.abs(Math.abs(w)*2.45-column);
  const d=r>.84?Math.max((r-.84)*6,Math.abs(Math.sin(Math.atan2(z,w)*13))**7):
    Math.max(2*a,1.48*b+.84*a);
  c.copy(ochre).lerp(honey,.31*(1-d)+.12*feather((d-.68)*16)+.06*Math.cos(d*32));
  c.lerp(darkShell,clamp((d-.66)*2.68));
  if(d>.91)c.lerp(ivory,clamp(10*(d-.91)));
  if(Math.abs(r-.845)<.019 || r>.971)c.copy(ivory);
}

// Endpoints and pigments stay on the deformed surface. Nothing is repainted
// while swimming. Smaller details roll off automatically through the mip chain.
export function skin(kind){
  const width=256,height=128,data=new Uint8Array(width*height*4);
  const [low,mid,high]=palette[kind].map(n=>new Color(n)),c=new Color();
  let k=0;
  for(let j=0;j<height;j++){
    const y=(j+.5)/height, v=Math.sin((y-.5)*Math.PI);
    const row=Math.floor(y*14);
    for(let i=0;i<width;i++){
      const x=(i+.5)/width;
      c.copy(low).lerp(mid,clamp((v+.96)*1.32)).lerp(high,clamp((v-.02)*.95));
      const scales=Math.cos(103*x+Math.PI*row)*Math.sin(y*14*Math.PI)**2;
      const w=x+.009*Math.sin(v*4+x*22);
      const freckles=square((x*18+row*.51)%1-.5)+square(y*14%1-.5);
      if(kind==='clown'){
        const d=Math.min(Math.abs(w-.231+.045*v)-.045,
          Math.abs(w-.455+.051*feather((v-.03)*4))-.054,
          Math.abs(w-.726-.018*v)-.033);
        if(d<.015)c.copy(ink).lerp(cream,clamp(.56-d*230));
        else if(x<.178){
          c.lerp(cream,.29*feather((v+.37)*4.9));
          if(v<.04 && v>-.37 && freckles<.023)c.lerp(cream,.75);
        }else if(v>.57 && freckles<.014)c.lerp(honey,.32);
      }else if(kind==='tang'){
        const upper=.73-.5*square(2.75*(x-.39))+.038*Math.sin(10*x);
        const lower=.73-.8*(x-.14)-.24*Math.sin(7.5*(x-.14));
        if((x>.119 && x<.73 && v<upper+.17 && v>lower-.08 &&
           square((x-.399)/.146)+square((v-.38)/.19)>1) || (x>.51 && Math.abs(v-.02)<(x-.435)*1.47))c.copy(blue);
        if(v>.83)c.lerp(aqua,.41);
        if(x>.73+.04*Math.abs(v))c.copy(honey);
      }else if(kind==='angel'){
        const bar=Math.min(Math.abs(w-.121+.033*v)-.033,Math.abs(w-.33-.042*v)-.065,
          Math.abs(w-.575-.072*v)-.049,Math.abs(w-.739)-.019);
        if(bar<0)c.copy(ink).lerp(blue,.67);
        else if(bar<.012)c.lerp(aqua,.63);
        else c.lerp(cream,.57*feather((v+.15)*2));
      }else if(kind==='turtle' && x>.304){
        carapace(c,x,y);
      }else if(kind==='manta' && x>.195){
        // The leading edge and both wingtips have a pale blue blaze.
        const u=(x-.2)/.8;
        const edge=y+.22*Math.sin(u*3.5);
        c.copy(high).lerp(mid,.33+.17*Math.sin(7*u+6*y));
        if(edge>1 || y<.07)c.lerp(aqua,.34);
        if(freckles<.025+.018*Math.cos(57*x+14*y)&&u<.81&&y>.2&&y<.76)c.lerp(cream,.87);
        if(Math.abs(y-.76+.37*u)<.06&&u<.24)c.lerp(cream,.6);
      }else if(kind==='whale'||kind==='manta'){
        if(v<-.29+.056*Math.sin(x*13)){
          c.copy(cream).lerp(aqua,.13);
          if(x<.51)c.multiplyScalar(.94-.22*feather(Math.sin(55*y+4.5*x)*3.8));
        }else if(freckles<.025 && x>.19)c.lerp(cream,.13);
      }else{
        if(kind==='puff'){
          if(v<-.24+.048*Math.cos(x*14))c.copy(ivory);
          else if(x>.12 && freckles<.064+.045*Math.sin(x*46+row*4.))c.lerp(spot,.77);
        }else if(v>-.27){
          if(freckles<.103)c.lerp(blue,.28);
          else if(freckles<.158)c.lerp(ivory,.41);
        }
      }
      if(kind!=='turtle'&&kind!=='manta'&&kind!=='whale'){
        const gill=x-.186+.053*v*v;
        c.multiplyScalar(1-.33*feather(195*gill)*feather((v+.17)*3.9));
        c.multiplyScalar(.97+.032*scales);
      }
      c.multiplyScalar(.973+.024*Math.sin(64*x+y*16)*Math.cos(31*y));
      data[k++]=255*c.r;data[k++]=255*c.g;data[k++]=255*c.b;data[k++]=255;
    }
  }
  const map=new DataTexture(data,width,height);
  map.magFilter=LinearFilter;map.minFilter=LinearMipmapLinearFilter;
  map.generateMipmaps=true;map.needsUpdate=true;
  return map;
}

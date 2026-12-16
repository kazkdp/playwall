// Paint the far tree line once per visit. The plane is already part of
// the mountain pass. Reflections sample the same view in world metres.
import { canvasTex } from '../kit.js';

export const FOREST=/* glsl */ `
  uniform sampler2D forest;
  vec4 treeLine(vec2 p) {
    vec2 uv=p/vec2(16.,4.)+vec2(.5,.28);
    vec4 woods=texture2D(forest,uv);
    woods.a*=1.-smoothstep(.39,.5,abs(uv.x-.5));
    return woods;
  }
`;

export function forestTexture() {
  const texture=canvasTex(1536,384,(g,w,h)=>{
    let state=3571;
    const rand=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296);
    // Each tier has a crooked leader and irregular sweeps with upturned
    // tips. Backlight picks out just the upper edges of a few boughs.
    function spruce(x,y,height,width,tint,light) {
      const top=y-height, bend=(rand()-.5)*width*.48;
      g.fillStyle=tint;
      g.beginPath();
      g.moveTo(x-width*.07,y);
      g.lineTo(x+bend,top);
      g.lineTo(x+width*.07,y);
      g.fill();
      const tiers=9+Math.floor(rand()*6);
      for(let i=0;i<tiers;i++) for(const sign of [-1,1]) {
        const u=(i+.55*rand())/tiers;
        const cx=x+bend*(1-u),cy=top+u*height*.84;
        const span=sign*width*(.081+.92*u**.78)*(.68+rand()*.47);
        const drop=height*(.074+.09*u)*(.91+rand()*.39);
        g.beginPath();
        g.moveTo(cx,cy);
        g.quadraticCurveTo(cx+span*.52,cy+drop,cx+span,cy+drop*.64);
        for(let k=5;k>=0;k--) {
          const t=k/6;
          g.lineTo(cx+span*t,cy+drop*(1.22-.41*t+.19*rand()));
          g.lineTo(cx+span*(t+.02),cy+drop*(.91-.31*t));
        }
        g.lineTo(cx,cy);
        g.fillStyle=tint;
        g.fill();
        if(sign<0 && rand()<.62) {
          g.fillStyle=light;
          g.beginPath();
          g.moveTo(cx+span*.24,cy+drop*.36);
          g.quadraticCurveTo(cx+span*.52,cy+drop,cx+span,cy+drop*.64);
          g.quadraticCurveTo(cx+span*.61,cy+drop*1.08,cx+span*.24,cy+drop*.36);
          g.fill();
        }
      }
    }
    const layers=[['#85ada5','#c4cfa1'],['#558c81','#a6c385'],['#3b7463','#8fae60']];
    for(let i=0;i<3;i++) {
      const [cool,sun]=layers[i];
      const tint=g.createLinearGradient(0,86,0,h-35);
      tint.addColorStop(0,cool);
      tint.addColorStop(.65,cool);
      tint.addColorStop(1,i===2?'#859d56':'#a8bb98');
      for(let x=-10;x<w+25;x+=11+i*10+rand()*14) {
        const ridge=24*Math.sin(.019*x+i)+16*Math.sin(.036*x+2*i);
        const height=166-i*9+ridge+67*rand();
        spruce(x,h-45+i*23,height,(.10+.103*rand())*height,tint,sun);
      }
    }
  });
  texture.anisotropy=1;
  return texture;
}

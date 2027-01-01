import { PlaneGeometry,ShaderMaterial,Vector2 } from '@iwsdk/core';
import { mesh,finish } from './toys.js';
import { clamp } from './chart.js';

// The meniscus stays on the glass, behind the portion of the fish that's in
// the room. Two expanding crests follow the snout and the kick of the tail.
export function surface(root,w,h){
  const centre={value:new Vector2()},progress={value:0},radius={value:1};
  const pane=mesh(root,new PlaneGeometry(w,h),new ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{centre,progress,radius},
    vertexShader:`
      varying vec2 point;
      void main(){
        point=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform vec2 centre;
      uniform float progress,radius;
      varying vec2 point;
      float crest(float d,float t){
        float x=d-.12-.68*t;
        return smoothstep(0.,.13,t)*(1.-smoothstep(.43,1.,t))*
          (exp(-1200.*x*x)+.4*exp(-540.*(x+.07)*(x+.07)));
      }
      void main(){
        vec2 p=(point-centre)/radius;
        float d=length(p*vec2(1.,1.28));
        d+=.014*sin(p.x*33.+progress*7.)*cos(p.y*28.);
        float wave=crest(d,progress)+crest(d,progress-.36);
        gl_FragColor=vec4(.43,.96,1.,.52*wave);
        ${finish}
      }`,
  }),0,0,.004);
  pane.visible=false;
  return (position,length)=>{
    pane.visible=!!position&&position.z>=-.5*length&&position.z<.86*length;
    if(!pane.visible)return;
    const t=position.z/length+.5;
    centre.value.set(clamp(.5+position.x/w)*w-w*.5,position.y);
    progress.value=t;radius.value=length;
  };
}

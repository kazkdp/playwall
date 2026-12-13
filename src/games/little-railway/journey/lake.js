import * as T from 'three';

import {waterLevel} from './alpine.js';
export function landscape(land, painting, meadow) {
  const dusk={value:0},time={value:0};
  const sky=new T.ShaderMaterial({
    side:T.BackSide, uniforms:{
      pan:{value:painting},dusk,time
    },
    vertexShader:`
      varying vec3 location;
      void main(){
        location=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`

      uniform sampler2D pan;
      uniform float time,dusk;
      varying vec3 location;
      float hash(vec2 p){
        vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      void main(){
        // Fixed cylindrical panorama beyond the physical ridge.
        vec2 horizontal=location.xz-vec2(0.,1.6);
        float angle=atan(horizontal.x,-horizontal.y);
        vec2 uv=vec2(.5+.31*angle,.34+1.96*location.y/length(horizontal));
        uv.x=clamp(uv.x,.001,.999);
        vec3 c=texture2D(pan,vec2(uv.x,clamp(uv.y,.252,.997))).rgb;
        c=mix(c,vec3(.047,.38,.85),smoothstep(.89,.999,uv.y));
        if(dusk>0.){
          float luma=dot(c,vec3(.21,.72,.07));
          vec3 night=c*vec3(.054,.13,.32)+vec3(.013,.017,.067)*luma;
          float altitude=smoothstep(.53,.96,uv.y);
          night=mix(night,vec3(.011,.012,.076),altitude*.86);
          night+=vec3(.45,.104,.055)*exp(-abs(uv.y-.587)*9.)*luma;
          vec2 grid=uv*vec2(145.,61.);
          float star=hash(floor(grid));
          vec2 spot=fract(grid)-.5;
          night+=vec3(.73,.82,1.)*step(.912,star)*altitude*
            (1.-smoothstep(.025,.14,length(spot)))*(.72+.28*sin(46.*star+time*1.6));
          c=mix(c,night,dusk);
        }
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  // Keep the texture visible to the host's material prewarm and disposal.
  sky.map=painting;
  const dome=new T.Mesh(new T.BoxGeometry(14,14,14),sky);
  dome.renderOrder=-65;
  land.add(dome);
  const water=new T.ShaderMaterial({
    uniforms:{time,dusk,river:{value:meadow}},side:T.DoubleSide,
    vertexShader:`
      varying vec2 lake;
      void main(){
        lake=position.xz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 lake;
      uniform sampler2D river;
      uniform float time,dusk;
      void main(){
        float x=lake.x,z=lake.y;
        vec2 uv=vec2(.5+.25*x,1.+.25*z);
        float flow=sin(z*91.+x*15.-time*1.22+sin(24.*x+time*.54));
        float crossWave=sin(z*177.-x*26.-time*1.81+flow);
        vec2 drift=vec2(flow,crossWave)*.00092;
        vec3 water=texture2D(river,clamp(uv+drift,.002,.998)).rgb;
        float outer=smoothstep(.46,.5,max(abs(uv.x-.5),.5-uv.y));
        water=mix(water,vec3(.035,.23,.27),outer);
        float crest=flow+crossWave+.42*sin(293.*z+33.*x-time*2.2);
        float glint=smoothstep(1.83,2.37,crest);
        water+=vec3(.08,.21,.24)*(.18+.13*flow)+vec3(.51,.55,.48)*glint;
        water*=mix(vec3(1.),vec3(.07,.14,.32),dusk);
        gl_FragColor=vec4(water,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const plane=new T.PlaneGeometry(22,12).rotateX(-Math.PI/2).translate(0,waterLevel,-6);
  const lake=new T.Mesh(plane,water);lake.name='Alpine lake';land.add(lake);
  return (dt,light)=>{
    dusk.value=light;
    time.value+=dt;
  };
}
export async function valleyTexture(url){
 const texture=await new T.TextureLoader().loadAsync(url);
 texture.colorSpace=T.SRGBColorSpace;
 texture.wrapS=T.ClampToEdgeWrapping;
 return texture;
}

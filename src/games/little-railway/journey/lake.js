import * as T from 'three';

import {waterLevel} from './alpine.js';
export function landscape(land, painting, w, h) {
  const dusk={value:0},time={value:0}, railInv={value:new T.Matrix4()};
  const sky=new T.ShaderMaterial({
    side:T.BackSide, uniforms:{
      pan:{value:painting},dusk,time,railInv,
      extent:{value:Math.max(1,w/1.55,h/.93)}
    },
    vertexShader:`
      varying vec3 location;
      void main(){
        location=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform mat4 railInv;
      uniform sampler2D pan;
      uniform float time,extent,dusk;
      varying vec3 location;
      float hash(vec2 p){
        vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      void main(){
        vec3 eye=(railInv*vec4(cameraPosition,1.)).xyz;
        vec3 ray=normalize(location-eye);
        vec3 farPoint=eye+ray*((eye.z+2.8)/max(.08,-ray.z));
        vec2 uv=vec2(.50,.282)+vec2(farPoint.x/3.92,(farPoint.y+.15)/2.68)/extent;
        // The painted slopes wrap forward around the lake at both ends.
        // Use a shallower projection for the sides, retaining the same
        // horizon height, so a side view cannot duplicate the waterfall.
        float shoreX=eye.x+ray.x*((eye.z+1.48)/max(.08,-ray.z));
        float dx=shoreX/(3.58*extent);
        float excess=max(0.,abs(dx)-.396);
        uv.x=.5+sign(dx)*(min(.396,abs(dx))+.102*excess/(excess+.102));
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
  const dome=new T.Mesh(new T.BoxGeometry(64,64,64),sky);
  dome.renderOrder=-65;
  land.add(dome);
  const water=new T.ShaderMaterial({
    uniforms:{time,dusk},side:T.DoubleSide,
    vertexShader:`
      varying vec2 lake;
      void main(){
        lake=position.xz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 lake;
      uniform float time,dusk;
      void main(){
        float x=lake.x,z=lake.y;
        float v=sin(2.7*sin(6.*x+9.*z)+z*134.+x*17.+time*1.33+sin(x*18.-time))+
          sin(z*218.-x*13.+time*1.8)+.43*sin(z*430.+x*47.-time);
        float ripple=x+.017*v;
        float bank=abs(ripple)-.36;
        float edge=smoothstep(-.37,-.04,bank+max(0.,-z-.62));
        vec3 water=mix(vec3(.009,.21,.25),vec3(.075,.5,.46),.45+.106*v);
        water*=1.-.56*edge*smoothstep(-1.,-.45,z);
        float pier=abs(mod(ripple+.258,.258)-.129);
        float shadow=(1.-smoothstep(.02,.107,pier))*(1.-smoothstep(.1,.67,abs(z+1.93)));
        water=mix(water,vec3(.05,.132,.13),shadow*.83);
        water*=.58+.42*smoothstep(.08,.54,abs(z+1.93));
        water+=smoothstep(1.73,2.3,v)*vec3(.64,.57,.47);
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
    railInv.value.copy(land.parent.matrixWorld).invert();
    time.value+=dt;
  };
}
export async function valleyTexture(url){
 const texture=await new T.TextureLoader().loadAsync(url);
 texture.colorSpace=T.SRGBColorSpace;
 texture.wrapS=T.ClampToEdgeWrapping;
 return texture;
}

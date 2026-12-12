import * as T from 'three';

// Both surfaces share exactly the same projection at the far bank. A
// camera ray through the lake hits the panorama at z = -2.8. Only the
// samples below the shore move. The hills stay anchored in stereo.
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
        vec2 uv=vec2(.50,.282)+vec2(farPoint.x/3.92,(farPoint.y+.22)/1.57)/extent;
        // The painted slopes wrap forward around the lake at both ends.
        // Use a shallower projection for the sides, retaining the same
        // horizon height, so a side view cannot duplicate the waterfall.
        float shoreX=eye.x+ray.x*((eye.z+1.48)/max(.08,-ray.z));
        float dx=shoreX/(3.58*extent);
        float excess=max(0.,abs(dx)-.396);
        uv.x=.5+sign(dx)*(min(.396,abs(dx))+.102*excess/(excess+.102));
        vec3 c=texture2D(pan,vec2(uv.x,clamp(uv.y,.252,.997))).rgb;
        c=mix(c,vec3(.047,.38,.85),smoothstep(.94,1.18,uv.y));
        if(uv.y<.282 && ray.y<-.0001){
          vec3 p=eye+ray*((-.22-eye.y)/ray.y);
          float d=-p.z;
          float nearby=1.-smoothstep(1.0,2.8,d);
          float crest=sin(74.*p.z+sin(12.*p.x+time)*1.1+time*1.6)
                    +.51*sin(p.z*181.+p.x*24.-time*2.1);
          vec2 water=vec2(uv.x+crest*.003,.282-.275*clamp((2.8-d)/2.85,0.,1.));
          water.y=clamp(water.y+.004*crest,.006,.281);
          vec3 reflected=texture2D(pan,water).rgb;
          c=mix(reflected,vec3(.008,.26,.30),nearby*.50);
          // Near-shore shade below the banks and the horseshoe viaduct.
          float rail=abs(length(vec2(p.x,max(d-.85,0.)))-.36);
          c*=.62+.38*smoothstep(.04,.17,rail);
          c*=1.-.43*(1.-smoothstep(.46,.8,abs(p.x)))*(1.-smoothstep(.0,.4,d));
          c*=1.-.48*smoothstep(.51,.83,abs(p.x))*(1.-smoothstep(.77,1.7,d));
          float glint=hash(floor(vec2(p.x*22.,p.z*130.)));
          c+=vec3(.52,.62,.48)*smoothstep(1.13,1.5,crest)*smoothstep(.50,.94,glint)*nearby;
          c=mix(c,vec3(.008,.11,.15),1.-smoothstep(-.48,.02,d));
        }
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

import { DoubleSide, Mesh, PlaneGeometry, ShaderMaterial, TextureLoader } from 'three';

export const rng=seed=>()=>((seed=seed*16807%2147483647)/2147483647);

// Intersect the eye ray with the actual window, even for the boat's
// reflection, wake and lamp sprites. The trim hides the join at z = 0.
export const clip=`
 uniform vec2 size;
 uniform vec3 aperture;
 varying vec3 eye,wp;
 void edge(){
   vec2 uv=mix(eye.xy,wp.xy,eye.z/max(.001,eye.z-wp.z))/size;
   float a=uv.x/aperture.x;
   if(eye.z<=.01||abs(a)>1.||uv.y<-.5||uv.y>aperture.y-aperture.z*a*a) discard;
 }`;
export const localEye='eye=(inverse(modelViewMatrix)*vec4(0.,0.,0.,1.)).xyz;';

// The painting ends at a straight shoreline, 10% up the texture. The
// same two projection slopes place the hills and the wavering reflection.
// Keep the entire lake live, with no reflection camera or second render.
export function sky(parent,uniforms,url) {
  const loaded={value:0};
  const map=new TextureLoader().load(url,()=>{loaded.value=1;},undefined,()=>{loaded.value=0;});
  // Display-space gouache colours match the unlit wetland palette.
  const mat=new ShaderMaterial({
    uniforms:{...uniforms,painting:{value:map},loaded},
    depthWrite:false,side:DoubleSide,
    vertexShader:`
      varying vec3 eye,wp;
      void main(){
        ${localEye}
        wp=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(wp,1.);
        gl_Position.z=gl_Position.w*.999998;
      }`,
    fragmentShader:`
      ${clip}
      uniform sampler2D painting;
      uniform float level,clock,loaded;
      uniform vec3 metric,front,drink,ferry;
      vec3 mountain(vec2 uv) {
        // Retreat into cloud haze on a close, oblique look through the
        // jamb. Keep both the crest and upper sky free of tiling.
        float x=uv.x;
        float outer=max(0.,abs(x)-.391);
        x=sign(x)*(min(abs(x),.391)+.108*outer/(outer+.108));
        float pitch=uv.y;
        vec3 air=mix(vec3(.85,.908,.90),vec3(.338,.68,.95),smoothstep(.03,.47,pitch));
        float drift=.006*sin(.069*clock)*smoothstep(.18,.34,pitch);
        vec3 col=texture2D(painting,vec2(.5+x+drift,.103+1.97*pitch)).rgb;
        float distanceFade=1.-.25*smoothstep(.5,1.2,abs(uv.x));
        return mix(air,col,loaded*distanceFade*(1.-smoothstep(.402,.515,pitch)));
      }
      void main(){
        edge();
        vec2 slope=(wp.xy-eye.xy)/max(eye.z,.001);
        // Aim the far horizon at the end of the navigable lake. The
        // hills have gentler parallax than the physical banks and skiff.
        float x=(wp.x+7.*slope.x)/(size.x*(1.+7.*metric.z/1.60));
        float horizon=(wp.y-level+24.*slope.y)/(size.y*(1.+24.*metric.z/1.60));
        // Preserve open sky and water at unusually high/low eye levels.
        float y=clamp(horizon,wp.y/size.y-.195,wp.y/size.y+.075);
        vec3 c;
        if(y>=0.){
          c=mountain(vec2(x,y));
          c=mix(c,vec3(.79,.881,.849),.21*(1.-smoothstep(.0,.13,y)));
        }else{
          float depth=clamp((wp.y-level)/max(.0001,-slope.y),0.,24.);
          vec2 p=vec2(wp.x+slope.x*depth,-depth);
          float gust=abs(p.x*metric.x+p.y*metric.z*front.z-front.x);
          float blowing=abs(front.y)*(1.-smoothstep(.04,.85,gust));
          float a=44.*p.y+clock*1.29+sin(11.*p.x+4.2*p.y+.61*clock)+1.68*sin(7.*p.y-1.7*clock);
          float b=sin(a)+.37*sin(2.07*a+12.*p.x-clock)+.27*sin(.53*a+clock);
          float ripple=b*(1.-smoothstep(2.,10.,depth))*(.43+.44*blowing);
          vec3 echo=mountain(vec2(x+.004*ripple,max(.0,-y+.014*ripple)));
          float nearWater=smoothstep(.0,.245,-y);
          vec3 lake=mix(vec3(.49,.745,.787),vec3(.095,.37,.41),nearWater);
          c=mix(lake,echo,.38-.235*nearWater);
          c+=vec3(.055,.057,.042)*ripple;
          float west=1.-smoothstep(.016,.29,abs(x+.298+.041*ripple));
          c+=vec3(.67,.45,.16)*west*smoothstep(.53,1.16,ripple)*.62;
          c+=vec3(.055,.097,.045)*blowing*(.45+.45*b);
          float lane=abs(p.x-ferry.x-(p.y-ferry.z)*(eye.x-ferry.x)/max(1.,eye.z-ferry.z)+ripple*.036);
          c+=drink*exp(-14.*lane-2.9*abs(p.y-ferry.z))*smoothstep(-.23,1.05,ripple);
        }
        gl_FragColor=vec4(c,1.);
      }`,
  });
  const {x,y}=uniforms.size.value;
  const plane=new Mesh(new PlaneGeometry(x,y),mat);
  plane.name='Spring valley and lake';
  plane.renderOrder=5;
  parent.add(plane);
  return map;
}

import {DoubleSide,Float32BufferAttribute,Mesh,ShaderMaterial} from 'three';
import {clip,localEye} from './sky.js';
import {Landscape,INK} from './pigment.js';
import {course,EXIT} from './course.js';

// Share stations with both banks, including the disappearing turn past
// the arch. The wet edge is buried under the turf at every station.
export const rows=88;
export const depth=t=>.82+(EXIT+.34-.82)*t;
export function grid(b,m,n,point) {
  for(let j=0;j<=n;j++) for(let i=0;i<=m;i++) {
    const a=point(i/m,j/n);
    if(i && j) b.idx.push(a-m-2,a-m-1,a,a-m-2,a,a-1);
  }
}

export function river(parent,params,shadows) {
  const b=new Landscape(),uv=[];
  b.paper=INK;
  grid(b,12,rows,(u,t)=>{
    const d=depth(t),{x,width}=course(d);
    uv.push(u,d);
    return b.pt([x+(2*u-1)*width*1.045,params.level.value,-d],0xffffff);
  });
  b.shade(shadows);
  const g=b.geo();
  g.setAttribute('uv',new Float32BufferAttribute(uv,2));
  const m=new ShaderMaterial({side:DoubleSide,uniforms:params,
    vertexShader:`
      attribute vec3 dye;
      varying vec3 wp,eye,shade;
      varying vec2 stream;
      void main(){
        ${localEye}
        wp=position;
        stream=uv;
        shade=dye;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(wp,1.);
      }`,
    fragmentShader:`
      ${clip}
      uniform sampler2D swatches;
      uniform float clock,swatchesReady;
      uniform vec3 ferry,drink;
      varying vec3 shade;
      varying vec2 stream;
      void main(){
        edge();
        float d=stream.y,u=stream.x*2.-1.;
        float bank=smoothstep(.43,.97,abs(u));
        float wave=sin(12.*d+3.*u+sin(11.*u-d)+.8*clock);
        float ripple=sin(35.*d+2.*wave+sin(17.*u+d)+1.17*clock);
        // Paint the broad washes in place. Move just the ripple detail.
        vec2 paper=vec2(.442+.106*wp.x+.247*u+.005*wave,.166-.144*cos((d-.86)*.66)+.0015*ripple);
        vec3 water=texture2D(swatches,paper).rgb;
        vec3 base=mix(vec3(.12,.51,.55),water,swatchesReady);
        base*=mix(vec3(.84,.91,.98),vec3(1.04,1.,.83),bank);
        base+=vec3(.032,.085,.071)*(.57*wave+.28*ripple);
        float glint=smoothstep(.86,1.,ripple)*smoothstep(.63,.94,wave);
        base+=glint*vec3(.33,.31,.18)*(1.-bank);
        base*=shade*(1.-.42*smoothstep(.81,.99,abs(u)));
        base+=drink*max(0.,1.-length(wp.xz-ferry.xz)*2.)*.27;
        vec3 air=vec3(.62,.79,.76);
        gl_FragColor=vec4(mix(base,air,.87*smoothstep(5.,12.,d)),1.);
      }`,
  });
  const mesh=new Mesh(g,m);
  mesh.name='Glassvine river';
  parent.add(mesh);
}

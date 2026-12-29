import { Vector4 } from 'three';
import { DEPTH, PATCHES } from './route.js';

// Apply one road-space transform after skin/instance/model transforms, in
// both eyes. This also catches ribbons, particles and weapon endpoints.
// Only the ribbon receives local rubber deformation and finish glints.
function weight([a,b],edge) {
  return `(smoothstep(${(a-edge).toFixed(2)},${a.toFixed(2)},mark)
          *(1.-smoothstep(${b.toFixed(2)},${(b+edge).toFixed(2)},mark)))`;
}

const vertex=`
  mat4 frame=viewMatrix*valleyFrame;
  vec3 here=mvPosition.xyz-frame[3].xyz;
  float unitScale=1./dot(frame[0].xyz,frame[0].xyz);
  float x=dot(here,frame[0].xyz)*unitScale;
  float along=-dot(here,frame[2].xyz)*unitScale;
  float curve=smoothstep(.63,4.72,along);
  float shift=roadShape.x*curve;
  float rise=roadShape.y*smoothstep(.64,3.58,along)
             -roadShape.x*.061*curve*x-.23*smoothstep(3.7,5.64,along);
  float mark=roadShape.z+(along-${DEPTH})/roadShape.w;
  float tunnel=${weight(PATCHES.tunnel,.45)};
  float shade=${weight(PATCHES.forest,1.6)};
  float spots=sin(mark*5.2+x*5.)+.55*sin(mark*8.9-x*6.);
  valleyLight=vec3(1.-shade*.24*smoothstep(-.6,.8,spots)-.51*tunnel,
                   .62*smoothstep(2.68,5.48,along),0.);
  #ifdef VALLEY_RIBBON
    float rail=smoothstep(.35,.361,abs(x));
    float bow=1.-smoothstep(0.,.24,abs(along-rubber.y));
    shift+=rail*bow*rubber.x*.021*step(0.,rubber.x*x);
    rise-=rail*max(position.y,0.)*.46*${weight(PATCHES.bridge,1)};
    valleyLight.z=rail*rubber.z*(.48+.37*sin(along*12.+rubber.w));
  #endif
  #ifdef VALLEY_SPAN
    // Draw spans up from behind the distant crest. Splay the posts as
    // they pass the window, then clip the hidden portion at the glass.
    rise-=1.12*smoothstep(5.22,6.54,along);
    shift+=x*(1.-smoothstep(.025,.39,along));
    valleyLight.z=along;
  #endif
  mvPosition+=frame*vec4(shift,rise,0.,0.);
  gl_Position=projectionMatrix*mvPosition;
`;
export function roadFrame(road) {
  const params={
    valleyFrame:{value:road.matrixWorld}, roadShape:{value:new Vector4()},
    rubber:{value:new Vector4()},
  };
  function install() {
    const seen=new Set();
    road.traverse(node=>{
      const m=node.material;
      if (!m || seen.has(m)) return;
      seen.add(m);
      const deck=node.userData.ribbon, span=node.userData.span;
      m.customProgramCacheKey=()=>deck?'valley-belt':span?'valley-span':'valley-road';
      m.onBeforeCompile=shader=>{
        Object.assign(shader.uniforms,params);
        shader.vertexShader=(deck?'#define VALLEY_RIBBON\n':span?'#define VALLEY_SPAN\n':'')+`
          uniform mat4 valleyFrame;
          uniform vec4 roadShape,rubber;
          varying vec3 valleyLight;
        `+shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n'+vertex);
        shader.fragmentShader='varying vec3 valleyLight;\n'+shader.fragmentShader.replace(
          '#include <opaque_fragment>',`
            outgoingLight=mix(outgoingLight*valleyLight.x,vec3(.79,.48,.38),valleyLight.y);
            ${span?'if(valleyLight.z<.045) discard;':''}
            ${deck?'outgoingLight+=vec3(1.,.49,.08)*valleyLight.z;':''}
            #include <opaque_fragment>
          `);
      };
    });
  }
  return {
    install,
    update(shape,s,t) {
      params.roadShape.value.set(shape.bend,shape.grade,shape.d,shape.scale);
      const k=s.railTime/.38;
      params.rubber.value.set(s.railSide*k*Math.max(0,Math.sin(4.6*(1-k))),
        DEPTH-(s.cars[0].d-s.railAt),s.sprint,t*7);
    },
  };
}

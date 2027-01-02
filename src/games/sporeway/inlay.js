import { paint } from './craft.js';

// The part number is the fold, floe or key. Its fraction is the finish.
// One draw for the entire span, including the pieces hanging underneath.
export function inlay(u,motion,light){
  const bands=new Float32Array(16),heat=new Float32Array(16);
  const mat=paint({...u,bands:{value:bands},heat:{value:heat}},`
    uniform float bands[16], heat[16];
  `,`
    int i=int(floor(part));
    float kind=fract(part), h=heat[i], b=bands[i];
    ${motion}
  `,'',{},'',`
    vec3 eye=normalize(-mv.xyz);
    vec3 face=normalize(normalMatrix*n);
    vec3 sky=(vec4(reflect(-eye,face),0.)*viewMatrix).xyz;
    float rim=1.-abs(dot(eye,face));
    float shine=max(0.,dot(sky,normalize(vec3(-.45,.75,.4))));
    float sun=max(0.,dot(normalize(n),vec3(-.45,.75,.4)));
    vec3 base=pigment;
    pigment*=vec3(.59,.54,.57)+sun*.62;
    pigment+=base*(.18+rim*rim*.55)+vec3(1.,.88,.6)*pow(shine,24.)*.48;
    ${light}
  `);
  return {mat,bands,heat};
}

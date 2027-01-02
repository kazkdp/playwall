import { Mesh,ShaderMaterial,Vector4,ReplaceStencilOp } from 'three';

// Work in the XY plane of the (possibly mirrored) aperture, in metres.
// The stencil cut, the bright inner edge and the pieces on the *room* side
// of the glass all evaluate the same wave, independently for each eye.
const wave=`
  uniform vec4 iris;
  varying vec2 apertureXY;
  float distanceIn(){
    vec2 p=apertureXY-iris.xy;
    float d=length(p);
    float curl=sin(p.x*19.+iris.w*5.)*sin(p.y*17.-iris.w*3.);
    return iris.z-d+.014*curl*smoothstep(0.,.18,d);
  }
`;
const vertexShader=`
  varying vec2 apertureXY;
  void main(){
    apertureXY=position.xy;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`;

export function windowMask(iris){
  return new ShaderMaterial({uniforms:{iris},vertexShader,
    fragmentShader:wave+'void main(){if(distanceIn()<0.)discard;gl_FragColor=vec4(0.);}',
    colorWrite:false,depthWrite:false,depthTest:false,stencilWrite:true,stencilRef:128,
    stencilWriteMask:128,stencilZPass:ReplaceStencilOp});
}

export function rippleEdge(opening,iris){
  const mat=new ShaderMaterial({uniforms:{iris},vertexShader,depthWrite:false,
    fragmentShader:wave+`
      void main(){
        float d=distanceIn();
        if(d<0.||d>.042)discard;
        float flare=exp(-d*152.)+.39*exp(-abs(d-.026)*316.);
        gl_FragColor=vec4(mix(vec3(.14,.66,.85),vec3(1.,.96,.62),flare),.94*(1.-smoothstep(.026,.042,d)));
      }`,transparent:true});
  const edge=new Mesh(opening.geometry,mat);
  edge.name='Ripple';edge.renderOrder=32;opening.parent.add(edge);
  return edge;
}

// The original lip and frame protrude from the wall. Stencilling those
// would shave off their sides at an oblique view. Cut them in object space.
export function rimMaterial(mat,iris={value:new Vector4()}){
  mat.uniforms={...mat.uniforms,iris};
  mat.vertexShader='varying vec2 apertureXY;\n'+mat.vertexShader.replace('void main(){','void main(){apertureXY=position.xy;');
  mat.fragmentShader=wave+mat.fragmentShader.replace('void main(){','void main(){if(distanceIn()<0.)discard;');
  return mat;
}

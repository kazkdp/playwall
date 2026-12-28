import * as T from 'three';

// Only the chosen crack writes PlayWall's reserved game bit. A short
// flared throat behind the seam keeps the aperture visible at the near
// clipping plane, even when one eye reaches the rim before the other.
const BIT=0x80;
export function windowed(material,inside=false) {
  material.stencilWrite=true;
  material.stencilRef=BIT;
  material.stencilFuncMask=BIT;
  material.stencilWriteMask=0xff; // keep operations never change bits
  material.stencilFunc=inside?T.AlwaysStencilFunc:T.EqualStencilFunc;
  return material;
}

const deform=`
  uniform vec2 extent;
  uniform float spread, clock, seed, birth, hint, golden;
  varying vec2 v;
  void main(){
    float t=position.y;
    float h=max(0.,1.-abs(t));
    float zig=sin(t*16.+seed)*.021+sin(t*42.+seed)*.008+sin(t*75.)*.006;
    float dx=zig*(1.-.58*spread);
    float width=(.018+.004*sin(4.*clock+seed+t*8.))*pow(h,.64)
       +spread*(extent.x-.02)*pow(h,.37);
    width+=abs(zig)*.44*h;
    width+=hint*.056*h*(.7+.3*cos(t*16.-clock*6.));
    // The reward has a continuous, arched outline and a gold core.
    float arch=pow(max(0.,1.-t*t),.36);
    width=mix(width,(.092+spread*(extent.x-.092))*arch,golden);
    dx*=1.-golden;
    float side=position.x;
    float lip=position.z;
    float x=dx+side*(width+lip*pow(h,.29));
    vec3 p=vec3(x,t*extent.y*birth,.001);
    #ifdef OPENING
      // Same projected contour when the viewer is distant. The throat
      // expands to cover the peripheral field only when the face is close.
      vec3 eye=transpose(mat3(modelViewMatrix))*(-modelViewMatrix[3].xyz);
      float nearK=1.-smoothstep(.04,.23,eye.z);
      float back=.115*nearK;
      p.xy+=(p.xy-eye.xy)*back/max(.055,eye.z);
      p.z=-back;
    #endif
    v=uv;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    gl_Position.z=max(gl_Position.z,-.999*gl_Position.w);
  }`;

function strip(bands) {
  const p=[],uv=[],idx=[];
  for(const [left,right,a,b,u,v] of bands){
    for(let i=0;i<=64;i++){
      const t=i/32-1, n=p.length/3;
      p.push(left,t,a,right,t,b);uv.push(u,t,v,t);
      if(i)idx.push(n-2,n-1,n,n,n-1,n+1);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);
  return g;
}

export function fractures(parent,gates,sealShape) {
  const sheet=strip([[-1,1,0,0,0,1]]);
  const rim=strip([[-1,-1,.05,-.003,1,0],[1,1,-.003,.05,0,1]]);
  const clock={value:0};
  function add(group,geometry,options,order) {
    const mesh=new T.Mesh(geometry,new T.ShaderMaterial({
      side:T.DoubleSide,vertexShader:deform,depthWrite:false,...options
    }));
    mesh.renderOrder=order;mesh.frustumCulled=false;
    mesh.material.forceSinglePass=true; group.add(mesh);
    return mesh;
  }
  const gold=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  const list=Array.from({length:10},(_,i)=>{
    const gate=gates[i]||gates[0];
    const root=new T.Group();parent.add(root);
    const seal=new T.Mesh(sealShape,gold);
    seal.name='Expedition star';root.add(seal);seal.visible=false;
    const uniforms={extent:{value:new T.Vector2(gate.halfWidth,gate.halfHeight)},clock,golden:{value:0},hint:{value:0},seed:{value:i*7.2},birth:{value:0},spread:{value:0},
      ink:{value:new T.Color()},checked:{value:0}};
    const mask=add(root,sheet,{uniforms,defines:{OPENING:1},colorWrite:false,
      depthTest:false,stencilWrite:true,stencilRef:BIT,stencilWriteMask:BIT,
      stencilFunc:T.AlwaysStencilFunc,stencilZPass:T.ReplaceStencilOp,
      fragmentShader:'void main(){gl_FragColor=vec4(1.);}'},-90);
    const film=add(root,sheet,{uniforms,fragmentShader:`
      varying vec2 v; uniform vec3 ink; uniform float clock,seed,checked,hint,golden;
      void main(){
        float k=sin(8.*v.y+clock*1.4+seed+v.x*4.);
        float thread=pow(max(0.,cos(v.y*15.+v.x*2.-clock*2.)),14.);
        vec3 c=mix(vec3(.012,.009,.054),ink,.28+.19*k+.28*thread);
        c=mix(c,vec3(1.,.68,.22),hint*.84)*(1.-checked*.61);
        float ribbon=abs(v.x-.5+.15*sin(v.y*14.+clock*3.));
        if(golden>.5)c=mix(vec3(.59,.16,.009),vec3(1.,.9,.28),.26+.6*thread+.14*k+.32*ribbon);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`},1);
    const border=add(root,rim,{uniforms,transparent:true,fragmentShader:`
      varying vec2 v; uniform vec3 ink; uniform float clock,seed,checked,hint,golden;
      void main(){
        float wave=.5+.5*sin(8.*v.y+seed-clock*2.6);
        float beam=1.-smoothstep(.055,.153,v.x);
        float hot=pow(wave,6.)*.76;
        float flare=1.-smoothstep(.01,.14,abs(v.y-(mod(clock*.56+seed,2.5)-1.25)));
        vec3 c=mix(ink,vec3(1.),beam*(.56+hot*.44));
        float a=max(beam,pow(max(0.,1.-v.x),3.)*(.49+hot));
        c=mix(c,vec3(1.,.89,.64),.85*hint+.15*flare);
        if(golden>.5){
          c=mix(vec3(1.,.46,.024),vec3(1.,1.,.68),beam+.32*wave);
          a=max(a,.92*(1.-smoothstep(.25,.75,v.x)));
        }
        gl_FragColor=vec4(c,min(1.,a*(1.+flare+hint))*(1.-checked*.52));
        #include <colorspace_fragment>
      }`},5);
    return {root,mask,film,border,uniforms,seal};
  });
  function place(){
    list.forEach(({root,uniforms,seal,mask,border,film},i)=>{
      const g=gates[i];
      root.visible=mask.visible=seal.visible=false;
      if(!g)return;
      root.position.copy(g);root.rotation.y=g.yaw;
      uniforms.extent.value.set(g.halfWidth,g.halfHeight);
      uniforms.golden.value=uniforms.spread.value=uniforms.birth.value=uniforms.hint.value=uniforms.checked.value=0;
      border.visible=film.visible=true;
    });
  }
  place();
  return {list,clock,place};
}

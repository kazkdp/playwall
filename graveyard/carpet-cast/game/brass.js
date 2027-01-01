import { Mesh, DoubleSide, ShaderMaterial } from 'three';
import { sculpt, tau } from './geometry.js';
import { lightField } from './water.js';

// Machined rails, recessed teal enamel, compass cuts and a dark wet sleeve.
// All details live in one indexed mesh. The sleeve is clipped by the same
// eye ray as the creatures so its underside can't show through the carpet.
export function porthole(shared){
  const g=sculpt();
  const rings=[
    [.94,-.123,0x032336],[.94,-.079,0x104b50],[.94,-.07,0x46ece0],
    [.943,-.055,0x063850],[.946,-.015,0x39251e],[.951,.001,0x7e4727],
    [.957,.022,0xe39234],[.965,.031,0xffdd83],[.978,.034,0xffda7b],
    [.982,.028,0x955122],[.987,.02,0x3d2218],[.991,.023,0xfdb44d],
    [.996,.022,0x9f5620],[.999,.017,0x061e2e],[1.032,.017,0x0c5552],
    [1.036,.022,0x91512b],[1.043,.027,0xffd86c],[1.058,.024,0xf7a846],
    [1.068,.011,0x85421a],[1.069,.006,0x391e1a],[1.074,.001,0x101922]
  ];
  g.patch(rings.length-1,112,(u,v)=>{
    const [r,y,c]=rings[Math.round(u*(rings.length-1))],a=tau*v;
    return [r*Math.sin(a),y,r*Math.cos(a),c,u,v];
  },true);
  for(let i=0;i<16;i++){
    const a=tau*i/16,x=Math.sin(a),z=Math.cos(a);
    const profile=[[.027,.017,0x452111],[.022,.026,0xffbc52],[.017,.028,0x59341c],
      [.014,.033,0xd8892f],[.011,.035,0xffdd82],[0,.036,0xffcd63]];
    g.patch(5,10,(u,v)=>{
      const [r,y,c]=profile[Math.round(u*5)];
      return [1.015*x+r*Math.sin(tau*v),y,1.015*z+r*Math.cos(tau*v),c,u,v];
    },true);
    function inlay(angle,r,w,h,y,c,diamond){
      const X=Math.sin(angle),Z=Math.cos(angle);
      g.patch(diamond?2:1,1,(u,v)=>{
        const d=r+h*(u-.5),across=w*(v-.5)*(diamond?1-Math.abs(u*2-1):1);
        return [X*d+across*Z,y,Z*d-across*X,c,u,v];
      });
    }
    inlay(a,1.015,.021,.004,.0362,0x45231a,false);
    inlay(a+tau/32,1.015,.058,.029,.019,0xffd579,true);
    for(const j of [1,2,4,5])inlay(a+j*tau/96,1.016,.004,j%2?.017:.011,.0185,0xe5af4b,false);
  }
  const material=new ShaderMaterial({
    uniforms:shared,vertexColors:true,side:DoubleSide,
    vertexShader:`
      varying vec3 p,n,eye,base;
      void main(){
        p=position;n=normal; base=color;
        mat3 basis=mat3(modelViewMatrix);
        eye=(-modelViewMatrix[3].xyz*basis)/dot(basis[0],basis[0]);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:lightField+`
      varying vec3 p,n,eye,base;
      void main(){
        if(p.y<0. && length(mix(eye.xz,p.xz,eye.y/max(.0001,eye.y-p.y)))>1.)discard;
        vec3 V=normalize(eye-p),N=normalize(n);
        if(dot(N,V)<0.)N=-N;
        vec3 R=reflect(-V,N);
        vec3 grain=texture2D(water,p.xz*1.46).gba;
        float shine=pow(max(0.,dot(R,vec3(-.28,.86,-.42))),18.);
        float band=smoothstep(.42,.95,abs(R.x+.24*R.y+.44*R.z));
        float brass=smoothstep(.07,.47,base.r);
        vec3 c=base*(.59+.53*max(N.y,0.)+.18*grain.x+.11*grain.z);
        c+=vec3(1.,.82,.43)*(shine*.72+.43*band)*brass;
        c+=vec3(.042,.11,.11)*pow(1.-max(0.,dot(V,N)),3.);
        float wet=1.-smoothstep(-.07,.017,p.y);
        vec3 caustic=lightAt(p);
        c+=vec3(.033,.42,.41)*wet*caustic.x;
        float enamel=(1.-brass)*smoothstep(.999,1.006,length(p.xz));
        c+=vec3(.02,.55,.52)*enamel*(.22+caustic.x);
        c+=vec3(.62,.42,.18)*brass*caustic.x*(.19+.58*band);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  });
  return new Mesh(g.finish(),material);
}

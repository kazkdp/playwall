import { DoubleSide, Mesh, ShaderMaterial, MathUtils } from 'three';
import { inside, metalSurface, metalVertex, solid } from './geometry.js';

function loop(r,z,star=false,phase=0) {
  const n=star ? 10 : 48;
  return Array.from({length:n},(_,i)=>{
    const a=i*Math.PI*2/n+phase, d=r*(star && i%2 ? .52 : 1);
    return [-Math.sin(a)*d,Math.cos(a)*d,z];
  });
}
export function star(root,s) {
  const body=solid(), key=solid();
  let last=loop(1.32,-.55);
  for (const [r,z,c,light] of [
    [1.32,-.26,0x273659],[1.25,-.19,0x89adc5],[1.2,-.19,0x142844],
    [1.17,-.18,0xffbf25,1],[1.11,-.18,0x384b70],[1.07,-.22,0x0a1524],
  ]) {
    const next=loop(r,z);
    body.strip(last,next,c,light);
    last=next;
  }
  body.cap(last,[0,0,-.22],0x342343);
  for (let i=0;i<48;i+=3) {
    const arc=loop(1.155,-.161,false,i*Math.PI/24).slice(0,3);
    body.strip(arc,arc.map(([x,y,z])=>[x*.94,y*.94,z]),0xffed89,1,false);
  }
  last=loop(1,-.34,true);
  for (const [r,z,c,k] of [
    [1,-.06,0xc04a02,0],[.94,0,0xffb313,.36],[.9,.02,0xfff6a2,1],
    [.82,.02,0xff8c06,.34],[.77,.05,0xffd028,.6],
  ]) {
    const next=loop(r,z,true);
    key.strip(last,next,c,k);
    last=next;
  }
  key.cap(last,[0,0,.18],0xffb000,.6);
  const glow={value:.1};
  const material=new ShaderMaterial({
    ...inside,side:DoubleSide,vertexColors:true,uniforms:{beat:glow},
    vertexShader:metalVertex,fragmentShader:`
      ${metalSurface}
      uniform float beat;
      void main(){
        vec3 c=metal()+rgb*glow*(.57+beat);
        c+=vec3(1.,.48,.05)*(.22+beat)*max(0.,1.-length(p.xy)*.9);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  });
  const button=new Mesh(key.build(),material), base=new Mesh(body.build(),material);
  root.add(base,button);
  return state=>{
    const a=s.star, t=state.time, phase=state.phase;
    const press=phase==='press' ? MathUtils.smoothstep(t,0,.09) :
      phase==='charge' ? 1-MathUtils.smoothstep(t,0,.38) : 0;
    const jump=phase==='celebrate' ? Math.sin(12*t)*Math.exp(-t*3) : 0;
    const pulse=s.revealed ? .5+.5*Math.sin(s.age*4.2) : 0;
    glow.value=.08+.45*pulse+press+state.orb.charge;
    base.scale.setScalar(a.r);
    base.position.set(a.x,a.y,a.z);
    base.rotation.z=s.age*(s.revealed?.33:.08);
    button.scale.setScalar(a.r*(1+.04*pulse+.11*jump));
    button.position.set(a.x,a.y+jump*a.r*.38,a.z-.18*a.r*press);
    button.rotation.z=jump*.35;
  };
}

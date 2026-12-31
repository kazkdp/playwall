// Each parachute has a real axis and a shallow cup. The radial fibres
// are filtered in screen space. At a distance they resolve to their mean
// coverage, instead of flashing in and out as individual triangles.
import { DoubleSide,ShaderMaterial } from 'three';
import { Clay,TAU } from './craft.js';
import { V } from './layout.js';

export const sway=`
  uniform float wind;
  vec3 bend(vec3 p){
    float h=smoothstep(-.26,1.36,p.y);
    float wave=sin(clock*1.31+p.z*1.72+p.x*.89-.69*p.y);
    return h*vec3(.092*wind+(.019+.014*wind)*wave,-.013*wind,.014*wave);
  }
`;

export function silk(){
  const g=new Clay();
  // Use the colour channels as signed disc coordinates and a local tint.
  // Negative tint encodes the stalk. Positive part IDs are free seeds.
  function vertex(p,u,v,k){
    g.pos.push(p.x,p.y,p.z);g.colors.push(u,v,k);g.parts.push(g.tag);
  }
  function parachute(base,dir,length,radius,n,tint,flight=0){
    g.tag=flight;
    const a=V(0,0,1);
    if(Math.abs(dir.z)>.92)a.set(1,0,0);
    const b=V().crossVectors(dir,a).normalize();a.crossVectors(b,dir);
    const hub=base.clone().addScaledVector(dir,length);
    const p=V();
    // A triangular cross section stays visible when viewed edge-on.
    g.grid(3,1,(u,v)=>{
      const r=(v?.0024:.0032)*Math.min(1,radius*20);
      p.copy(v?hub:base).addScaledVector(a,r*Math.cos(u*TAU)).addScaledVector(b,r*Math.sin(u*TAU));
      vertex(p,0,v,-tint);
    });
    if(flight){
      g.grid(5,3,(u,v,i,j)=>{
        const w=radius*[.021,.104,.081,.018][j];
        p.copy(base).addScaledVector(a,w*Math.cos(u*TAU)).addScaledVector(b,w*Math.sin(u*TAU))
          .addScaledVector(dir,radius*(v-.96)*.47);
        vertex(p,0,-1,-1);
      });
    }
    const start=g.parts.length;
    vertex(hub,0,0,tint);
    for(let i=0;i<n;i++){
      const t=TAU*i/n,x=Math.cos(t),y=Math.sin(t);
      p.copy(hub).addScaledVector(a,x*radius).addScaledVector(b,y*radius)
        .addScaledVector(dir,radius*(.44+.1*Math.sin(3*t+hub.x*15)));
      vertex(p,x,y,tint);
      g.index.push(start,start+1+i,start+1+(i+1)%n);
    }
  }
  return {parachute,mesh(bank,uniforms,test){
    const mat=new ShaderMaterial({
      uniforms,...test,side:DoubleSide,transparent:true,forceSinglePass:true,depthWrite:false,vertexColors:true,
      vertexShader:`
        uniform float clock;
        ${sway}
        uniform vec3 launch,foot;
        uniform float season;
        attribute float part;
        varying vec3 disc;
        varying float visibility;
        void main(){
          vec3 p=position;
          disc=color;
          visibility=1.;
          if(part>0.){
            // The origin is the light end of a loose seed. The nut
            // swings below it, like the travellers' rescue parachutes.
            float t=clamp((season-8.04-part*.27)/6.9,0.,1.);
            float phase=t*14.+part*5.3;
            float angle=-.56+.47*sin(phase);
            p.xy=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*p.xy;
            float eddy=mix(-1.,1.,foot.y);
            p+=launch+vec3(eddy*t*(1.46+.104*part)+.094*sin(phase),
              .23*sin(4.4*t)-t*(.32+.06*part)+.067*cos(phase),
              .15*sin(phase*.6)+.038*part+.213*t);
            visibility=smoothstep(0.,.055,t)*(1.-smoothstep(.75,1.,t));
          }
          p+=bend(p);
          visibility*=1.-.58*smoothstep(1.8,6.,-p.z);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        }`,
      fragmentShader:`
        varying vec3 disc;
        varying float visibility;
        uniform float veil;
        void main(){
          float k=abs(disc.z);
          vec3 col=mix(vec3(.61,.82,.75),vec3(1.22,1.14,.87),k);
          float alpha;
          if(disc.y<-.999 && disc.z<0.){
            col=vec3(.48,.19,.048);alpha=1.;
          }else if(disc.z<0.){
            alpha=.42+.26*disc.y;
            col=mix(vec3(.52,.277,.077),col,smoothstep(.0,.32,disc.y));
          }else{
            float r=length(disc.xy);
            vec2 q=disc.xy+vec2(.0001);
            float angle=atan(q.y,q.x);
            float a=angle*24.+1.3*sin(angle*7.+k*13.)+2.1*r;
            float width=fwidth(a);
            float hair=pow(.5+.5*cos(a),6.);
            hair=mix(hair,.226,smoothstep(.65,3.1,width));
            float tip=1.-smoothstep(.72,1.,r);
            alpha=tip*(.33+.67*hair+.53*(1.-smoothstep(.02,.31,r)));
          }
          gl_FragColor=vec4(col,alpha*visibility*(1.-veil));
          #include <colorspace_fragment>
        }`
    });
    const mesh=g.mesh(bank,mat);
    mesh.frustumCulled=false;
    mesh.name='Parachute seeds';
    return mesh;
  }};
}

import * as T from 'three';
import { sculpt, tau, tint } from './geometry.js';
import { spill } from './spill.js';
import { lightField } from './water.js';

// Tide pools sit just above the carpet. Sand, basalt, starfish and the
// plants use a single indexed mesh, independent of the deep stencil.
function shelf(){
  const g=sculpt();
  for(let i=0;i<21;i++){
    const a=tau*i/21,w=.143+.034*Math.sin(3*a+1.3);
    const r=.843+.018*Math.cos(a*7),h=.161+.095*Math.cos(a*3.5)**2;
    g.patch(5,8,(u,v)=>{
      const b=tau*v,belt=Math.sin(Math.PI*u)**.46;
      const d=r+w*Math.cos(b)*belt,side=.164*Math.sin(b)*belt;
      const c=tint(0x17294a,i%3?0x78939b:0xb3b7aa,u*u);
      return [d*Math.cos(a)+side*Math.sin(a),.006+h*(1-Math.cos(u*Math.PI)),
        d*Math.sin(a)-side*Math.cos(a),c,u,v,1];
    },true);
    if(i%4===0)for(let j=-1;j<=1;j++){
      const b=a+j*.081;
      g.patch(5,2,(u,v)=>{
        const d=.74-.09*u+.046*Math.sin(6*u+i);
        const side=(v-.5)*.074*(1-u*u)+j*.095*u;
        return [d*Math.cos(b)+side*Math.sin(b),.14+u*(.39-.11*j*j),
          d*Math.sin(b)-side*Math.cos(b),tint(0x125976,0x89f489,u),u,v,2];
      });
    }
    if(i%3===1)g.oval(.666*Math.cos(a),.061,.666*Math.sin(a),.074,.06,.064,0xffc68c,2,4,6);
  }
  g.patch(1,56,(u,v)=>[u*.89*Math.cos(tau*v),.01,u*.89*Math.sin(tau*v),0xffffff],true);
  for(let i=0;i<5;i++){
    const a=i*tau/5+.5;
    g.patch(4,4,(u,v)=>{
      const d=.145*u,w=.106*(v-.5)*(1-u*u);
      return [-.41+d*Math.sin(a)+w*Math.cos(a),.016+.05*(1-u)*Math.sin(Math.PI*v),
        .346+d*Math.cos(a)-w*Math.sin(a),tint(0xff4b32,0xffbc6f,u),u,v,2];
    });
  }
  return g.finish();
}

export function tide(root,shared){
  const wash=spill(root,shared),rocks=shelf(),disc=new T.CircleGeometry(.86,56);
  const pools=Array.from({length:3},(_,i)=>{
    const group=new T.Group(),shadow={value:new T.Vector2()};
    const geo=new T.Mesh(rocks,new T.ShaderMaterial({
      side:T.DoubleSide,vertexColors:true,uniforms:{...shared,shadow},
      vertexShader:`
        varying vec3 p,n,c;
        varying float part;
        attribute vec2 joint;
        void main(){
          p=position;n=normal;c=color;part=joint.x;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        }`,
      fragmentShader:lightField+`
        varying vec3 p,n,c;
        varying float part;
        uniform vec2 shadow;
        void main(){
          vec3 l=lightAt(p*.67);
          float grit=texture2D(water,p.xz*1.99).a;
          vec3 col=c;
          if(part<.5){
            float d=length(p.xz);
            col=mix(vec3(.28,.92,.76),vec3(.005,.18,.32),smoothstep(.12,.77,d+.15*l.y));
            col+=vec3(.3,.52,.45)*l.x+.061*grit;
            col*=.49+.51*smoothstep(.02,.31,length(p.xz-shadow));
          }else{
            float sun=abs(dot(normalize(n),vec3(-.43,.81,.36)));
            col*=.42+.73*sun+.15*grit;
            col+=vec3(.02,.24,.24)*l.x*(1.-smoothstep(.2,.33,p.y));
            col+=vec3(.24,.35,.36)*pow(sun,18.);
          }
          gl_FragColor=vec4(col,1.);
          #include <colorspace_fragment>
        }`
    }));
    const water=new T.Mesh(disc,new T.ShaderMaterial({
      transparent:true,depthWrite:false,uniforms:shared,
      vertexShader:`varying vec2 q;
        void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:lightField+`
        varying vec2 q;
        void main(){
          vec3 w=texture2D(water,q*.48+time*vec2(.021,-.06)).rgb;
          float d=length(q)+w.g*.071;
          float foam=smoothstep(.705,.77,d)*(.46+.61*w.r);
          float ripple=pow(.5+.5*sin(41.*d+time*3.),9.);
          gl_FragColor=vec4(.29+foam+.53*w.r,.96,1.,.067+.22*w.r+.12*ripple+foam);
        }`
    }));
    water.position.y=.238;water.rotation.x=-Math.PI/2;
    group.add(geo,water);root.add(group);
    group.rotation.y=i*2.4;
    return {group,shadow};
  });
  return (scene,state,fish)=>{
    wash(scene,state);
    for(let i=0;i<3;i++){
      const {group,shadow}=pools[i],p=state.pools[i];
      group.visible=!!p&&p.fill>.001;
      if(!group.visible)continue;
      group.position.copy(p);group.scale.setScalar(p.r*p.fill);
      const f=fish.find(f=>f.pool===p&&f.state==='pool'&&f.mesh.visible);
      if(!f)shadow.value.set(3,3);
      else shadow.value.set(f.p.x-p.x,f.p.z-p.z).multiplyScalar(1/(p.r*p.fill))
        .rotateAround(origin,group.rotation.y);
    }
  };
}
const origin=new T.Vector2();

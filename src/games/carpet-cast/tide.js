import * as T from 'three';
import { sculpt, tau, tint } from './geometry.js';
import { spill } from './spill.js';
import { vertexSpace } from './portals.js';
import { highlights, lightField } from './water.js';

// A few patches of soft coral, each with a darker rooting cup and luminous
// tips. Only the ends sway. Keep their silhouette outside the swim lanes.
function garden(g,a,pink){
  const x=.805*Math.cos(a),z=.805*Math.sin(a);
  for(let i=0;i<10;i++){
    const b=i*2.4,h=.16+.095*Math.cos(7*i)**2;
    g.patch(4,5,(u,v)=>{
      const d=(.035+.071*u)*(i===0?0:1);
      const w=[.026,.018,.023,.031,.002][Math.round(u*4)];
      const c=tint(pink?0x690d67:0x054580,pink?0xff4596:0x62daca,u);
      if(u>.65)c.lerp(new T.Color(pink?0xffdf97:0xb4ffce),.79);
      return [x+d*Math.cos(b)+w*Math.cos(tau*v),.19+h*u,
        z+d*Math.sin(b)+w*Math.sin(tau*v),c,u,v,2,u*u];
    },true);
  }
}

// An uneven basalt rim, scalloped shells and a little star on a rippled
// sand bed. The three rotated coves share one indexed model.
function shelf(){
  const g=sculpt();
  for(let i=0;i<20;i++){
    const a=tau*i/20,w=.127+.027*Math.sin(3*a+1.3);
    const r=.844+.015*Math.cos(a*7),h=.245+.166*Math.cos(a*3.5)**2;
    const top=[0x5d91a4,0x406279,0xd2ab87,0x839dac,0x305375][i%5];
    g.patch(6,10,(u,v)=>{
      const b=tau*v,belt=Math.sin(Math.PI*u)**.41;
      const d=r+w*Math.cos(b)*belt,side=.181*Math.sin(b)*belt;
      const y=.006+h*(.5-.5*Math.cos(u*Math.PI))+.033*Math.sin(3*b+i)*belt;
      const c=tint(0x081d39,top,u*u);
      return [d*Math.cos(a)+side*Math.sin(a),y,d*Math.sin(a)-side*Math.cos(a),c,u,v,1];
    },true);
    if(i%5===1)for(let j=-1;j<=1;j++){
      const b=a+j*.081;
      g.patch(5,2,(u,v)=>{
        const d=.80-.058*u+.039*Math.sin(6*u+i);
        const side=(v-.5)*.102*(1-u*u)+j*.102*u;
        const c=tint(0x026265,0xacff66,u).multiplyScalar(v===.5?1.19:.71);
        return [d*Math.cos(b)+side*Math.sin(b),.16+u*(.37-.11*j*j),
          d*Math.sin(b)-side*Math.cos(b),c,u,v,2,u*u];
      });
    }
    if(i%5===3&&i!==8){
      g.patch(4,16,(u,v)=>{
        const b=(v-.5)*2.14+a,ridge=.5+.5*Math.cos(8*tau*v);
        const size=u*(.127+.013*ridge);
        return [.555*Math.cos(a)+size*Math.cos(b),.052+.05*Math.sin(u*Math.PI)+.008*ridge,
          .555*Math.sin(a)+size*Math.sin(b),tint(0xff806c,0xffefbf,.27+ridge*.55),u,v,3];
      });
      g.oval(.611*Math.cos(a+.19),.058,.611*Math.sin(a+.19),.037,.037,.037,0xffedd2,3,4,7);
    }
  }
  garden(g,1.28,true);garden(g,3.76,false);garden(g,5.61,true);
  g.patch(6,56,(u,v)=>{
    const d=.89*u;
    return [d*Math.cos(tau*v),.01+.084*u**4,d*Math.sin(tau*v),0xffffff];
  },true);
  for(let i=0;i<5;i++){
    const a=i*tau/5+.41;
    g.patch(5,4,(u,v)=>{
      const d=.184*u,w=.139*(v-.5)*(1-u**1.55);
      return [-.36+d*Math.sin(a)+w*Math.cos(a),.038+.058*(1-u)*Math.sin(Math.PI*v),
        .31+d*Math.cos(a)-w*Math.sin(a),tint(0xf63623,0xffb343,u),u,v,3];
    });
    for(let j=1;j<=3;j++)g.oval(-.36+.043*j*Math.sin(a),.1-j*.013,
      .31+.043*j*Math.cos(a),.012,.008,.012,0xffedb1,3,3,5);
  }
  return g.finish();
}

const bedVertex=vertexSpace+`
  varying vec3 p,n,c;
  varying float part;
  attribute vec2 joint;
  uniform float time;
  void main(){
    p=position;c=color;part=joint.x;
    p.xz+=joint.y*.042*vec2(sin(time*2.+p.z*5.),cos(time*1.3+p.x*6.));
    n=mat3(stage*modelMatrix)*normal;
    projectPoint(p);
  }`;

const bedFragment=lightField+`
  varying vec3 p,n,c,localP,eyeP;
  varying float part;
  uniform vec2 shadows[3];
  void main(){
    vec3 l=lightAt(localP*2.52);
    vec3 grain=texture2D(water,(p.xz+p.y*.7)*1.99).gba;
    vec3 col=c;
    if(part<.5){
      float d=length(p.xz);
      float sand=smoothstep(.37,.69,d+.12*grain.g+.04*sin(8.*p.x));
      float ripples=sin(p.x*47.+6.*grain.x+p.z*11.);
      col=mix(vec3(.002,.22,.36),vec3(.018,.74,.68),smoothstep(.06,.52,d+.21*l.y));
      col=mix(col,vec3(.95,.78,.41)*(.8+.085*ripples+.18*grain.z),sand*.69);
      col+=vec3(.48,.87,.79)*l.x;
      col*=1.-.68*smoothstep(.56,.79,d);
      float dist=min(length(p.xz-shadows[0]),min(length(p.xz-shadows[1]),length(p.xz-shadows[2])));
      col*=.43+.57*smoothstep(.01,.28,dist);
    }else{
      vec3 N=normalize(n),V=normalize(eyeP-localP);
      if(dot(N,V)<0.)N=-N;
      vec3 L=normalize(vec3(-.43,.81,.36));
      float sun=max(0.,dot(N,L));
      float wet=1.-smoothstep(.205,.35,p.y);
      float spec=pow(max(0.,dot(N,normalize(V+L))),32.);
      col*=.49+.73*sun+.18*grain.z;
      if(part<1.5){
        col*=.62+.51*grain.x+.27*grain.y;
        col+=vec3(.04,.28,.26)*wet*l.x;
        col+=vec3(.08,.19,.22)*pow(1.-max(0.,dot(V,N)),3.);
      }else col+=.16*l.x*wet;
      col+=vec3(.61,.85,.98)*spec*(.51+.61*wet);
    }
    gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
  }`;

const poolFragment=highlights+`
  varying vec2 q;
  uniform vec2 shadows[3];
  void main(){
    vec3 w=texture2D(water,q*.58+time*vec2(.021,-.06)).rgb;
    float d=length(q)+.063*(w.g-.5);
    float foam=smoothstep(.669,.752,d)*(.36+.54*w.r);
    float lip=1.-smoothstep(.003,.022,abs(d-.711));
    vec3 shine=sheen(1.78);
    float fish=min(length(q-shadows[0]),min(length(q-shadows[1]),length(q-shadows[2])));
    float trail=pow(.5+.5*cos(31.*fish-time*5.+w.g),7.)*(1.-smoothstep(.16,.54,fish));
    float sparkle=shine.y*.41+shine.z+trail*.16;
    vec3 color=mix(vec3(.065,.76,.92),vec3(.88,1.,1.),min(1.,sparkle*1.8+foam+lip));
    float alpha=.068+.50*shine.x+sparkle+foam+lip*.34;
    gl_FragColor=vec4(color,min(.86,alpha)*smoothstep(.02,.24,fish));
  }`;

export function tide(root,shared){
  const wash=spill(root,shared),rocks=shelf(),disc=new T.CircleGeometry(.86,56);
  const pools=Array.from({length:3},(_,i)=>{
    const group=new T.Group(),shadows=Array.from({length:3},()=>new T.Vector2());
    const uniforms={...shared,shadows:{value:shadows}};
    const geo=new T.Mesh(rocks,new T.ShaderMaterial({
      side:T.DoubleSide,vertexColors:true,uniforms,vertexShader:bedVertex,fragmentShader:bedFragment,
    }));
    const water=new T.Mesh(disc,new T.ShaderMaterial({
      transparent:true,depthWrite:false,uniforms,
      vertexShader:vertexSpace+`varying vec2 q;
        void main(){q=vec2(position.x,-position.y);projectPoint(position);}`,
      fragmentShader:poolFragment,
    }));
    water.position.y=.238;water.rotation.x=-Math.PI/2;
    group.add(geo,water);root.add(group);
    group.rotation.y=i*2.4;
    return {group,shadows};
  });
  return (scene,state,fish)=>{
    wash(scene,state);
    for(let i=0;i<3;i++){
      const {group,shadows}=pools[i],p=state.pools[i];
      group.visible=!!p&&p.fill>.001;
      if(!group.visible)continue;
      group.position.copy(p);group.scale.setScalar(p.r*p.fill);
      for(let j=0;j<3;j++){
        const f=fish[j];
        if(f.pool!==p||f.state!=='pool'||!f.mesh.visible)shadows[j].set(3,3);
        else shadows[j].set(f.p.x-p.x,f.p.z-p.z).multiplyScalar(1/(p.r*p.fill))
          .rotateAround(origin,group.rotation.y);
      }
    }
  };
}
const origin=new T.Vector2();

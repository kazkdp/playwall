import { Vector3 } from 'three';
import { sculpt, tint, tau } from './geometry.js';

// Each colony is one instanced shape. Branches share a fork, with five-sided
// sections tapering into a cap. The last weight is the sway, zero at the foot.
function antlers(g,fan){
  const base=fan?0x821451:0xbb1732,mid=fan?0xff477e:0xff5524,tip=fan?0xffb692:0xffdf74;
  function limb(x,y,z,dx,dy,dz,w,r,terminal){
    const ray=new Vector3(dx,dy,dz).normalize();
    const a=new Vector3(0,0,1).cross(ray).normalize(),b=ray.clone().cross(a);
    g.patch(terminal?2:1,5,(u,v)=>{
      const t=terminal&&u===.5?.82:u;
      const size=terminal&&u===.5?w*.94:w*(1-t)+r*t;
      const m=size*Math.cos(tau*v),n=size*Math.sin(tau*v);
      const light=Math.min(1,.15+(y+dy*t)*1.5);
      const c=terminal&&u===1?tip:tint(base,mid,light);
      return [x+dx*t+a.x*m+b.x*n,y+dy*t+a.y*m+b.y*n,z+dz*t+a.z*m+b.z*n,c,u,v,2,0];
    },true);
  }
  limb(0,-.08,0,0,.25,0,.087,.049,false);
  for(let j=-2;j<=2;j++){
    const dx=j*.157,dy=.29-.061*Math.abs(j),dz=Math.sin(5*j)*(fan?.048:.16);
    limb(0,.14,0,dx,dy,dz,.058,.032,false);
    for(let k=-1;k<=1;k++){
      const x=.103*k+dx*.24,y=.14+.043*Math.cos(j*11+k),z=.056*Math.sin(j+4*k);
      limb(dx,dy+.14,dz,x,y,z,.036,.018,false);
      for(const side of [-1,1]){
        limb(dx+x,dy+y+.14,dz+z,x*.36+.04*side,.119+.057*Math.cos(j+k+side),z*.33,.024,.009,true);
      }
    }
  }
}

function cups(g){
  for(let i=0;i<5;i++){
    const angle=i*2.4,offset=i?.157:0,h=[.52,.41,.31,.25,.44][i];
    g.patch(6,8,(u,v)=>{
      const j=Math.round(u*6),r=[.061,.091,.072,.09,.074,.049,.001][j];
      const y=h*[0,.38,.81,.97,1,.84,.53][j];
      const c=[0x381769,0x6639b3,0xb764eb,0xf79bfa,0xffcef7,0x461472,0x170831][j];
      return [(offset+y*.23)*Math.sin(angle)+r*Math.cos(v*tau),y,(offset+y*.21)*Math.cos(angle)+r*Math.sin(v*tau),c,u,v,2,0];
    },true);
  }
}

function plates(g){
  g.patch(1,6,(u,v)=>[.072*Math.sin(v*tau),.33*u-.06,.072*Math.cos(v*tau),0xb13744,u,v,2,0],true);
  for(let i=0;i<4;i++)g.patch(4,13,(u,v)=>{
    const a=v*tau,r=(.352-i*.044)*(1+.087*Math.sin(5*a+i))*u;
    return [r*Math.cos(a)+.107*Math.sin(i*4),.079*i+.082*u*u+.036*u*Math.cos(4*a+i),r*Math.sin(a),
      [0x791b36,0xb72e39,0xf05039,0xff8159,0xffdda3][u*4],u,v,2,.052*u];
  },true);
}

function blades(g,anemone){
  for(let i=0;i<11;i++)g.patch(5,2,(u,v)=>{
    const a=i*2.4,h=(.67+.26*Math.cos(i*3))*(anemone?.47:1);
    const r=.03+.26*u+.06*Math.sin(u*5+i),w=(v-.5)*.145*(1-u**5);
    const col=tint(anemone?0x8c185f:0x00445c,anemone?0xff8fad:0x92ef6c,u);
    const x=r*Math.cos(a)-w*Math.sin(a),z=r*Math.sin(a)+w*Math.cos(a);
    const y=h*u+.038*Math.sin(u*3.14)*Math.abs(v-.5);
    return [x,y,z,col.multiplyScalar(v===.5?1.14:.73),u,v,2,u*u];
  });
  if(anemone)for(let i=0;i<14;i++){
    const a=tau*i/14,r=.12+.04*Math.sin(i*5);
    g.patch(3,5,(u,v)=>{
      const w=[.021,.018,.034,.001][u*3];
      const y=(.33+.056*Math.sin(12*i))*[0,.81,.92,1][u*3];
      return [r*Math.cos(a)+w*Math.cos(tau*v),y,r*Math.sin(a)+w*Math.sin(tau*v),
        tint(0xc63997,0xffefad,u*u),u,v,2,u*u*.48];
    },true);
  }
}

function brain(g){
  g.patch(10,24,(u,v)=>{
    const a=v*tau,b=u*1.94,d=.5+.5*Math.sin(a*10+3*Math.sin(b*5));
    const r=(.31+.034*d)*Math.sin(b);
    return [r*Math.cos(a),.09+.28*Math.cos(b),r*Math.sin(a),tint(0xac491c,0xffdd47,d),u,v,2,0];
  },true);
}

export function colonies(){
  return [g=>antlers(g,false),g=>antlers(g,true),cups,plates,brain,g=>blades(g,false),g=>blades(g,true)]
    .map(build=>{const g=sculpt();build(g);return g.finish();});
}

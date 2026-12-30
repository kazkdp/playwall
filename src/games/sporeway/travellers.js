import { EqualStencilFunc,InstancedMesh,InstancedBufferAttribute,Object3D,DynamicDrawUsage } from 'three';
import { mushroom } from './mushrooms.js';
import { paint,Clay,TAU } from './craft.js';
import { V,ease,clamp } from './layout.js';
import { species } from './levels.js';

const head=`
attribute vec4 stepPose, gesture, balance;
mat2 turn(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
`;
const pose=`
  float stride=stepPose.x, moving=stepPose.y, bounce=stepPose.z, lean=stepPose.w;
  float wave=gesture.x, arms=gesture.y, blink=gesture.z, nod=gesture.w;
  float phase=balance.x, sit=balance.y, look=balance.z, tilt=balance.w;
  float side=1.-mod(part,2.)*2.;
  float swing=sin(stride)*moving;
  if(part==1.||part==2.){
    p.z-=side*swing*6.6;
    p.y+=max(0.,cos(stride)*side)*moving*5.;
    p.z+=sit*11.;
    p.y+=sit*1.;
  }else{
    if(part==3.||part==4.){
      float lift=side<0.?max(wave,arms):arms;
      p.yz=turn(-swing*.66*side-.49*sit)*(p.yz-vec2(27.,0.))+vec2(27.,0.);
      vec2 pivot=vec2(side*12.,27.);
      p.xy=turn(side*lift)*(p.xy-pivot)+pivot;
    }
    if(part==5.||part==8.||part==10.){
      p.xy=turn(.042*swing+.025*sin(phase*2.)+.12*tilt)*(p.xy-vec2(0.,48.))+vec2(0.,48.);
      p.y+=sin(stride*2.-.7)*moving*1.25+sin(phase*2.)*.42;
    }
    if(part==6.){
      p.z-=1.35*moving*cos(stride*2.)+1.6*arms;
      p.y+=1.55*moving*sin(stride*2.-1.2)+arms;
      p.x+=2.2*tilt;
      pigment*=.93+.16*sin(phase*.28);
    }
    if(part==7.) p.y=39.+(p.y-39.)*blink;
    float neck=smoothstep(29.,34.,p.y);
    p.yz=turn(nod*neck*.74)*(p.yz-vec2(32.,0.))+vec2(32.,0.);
    p.xz=turn(look*neck)*p.xz;
    p.y*=1.+bounce+.012*sin(phase*2.2);
    p.y+=abs(swing)*2.4-sit*4.8;
    p.x+=1.6*swing;
    p.xy=turn(tilt*.16)*p.xy;
    p.yz=turn(lean)*p.yz;
  }
`;
const finish=`
  float tag=floor(id+.5);
  float fibre=hash(floor(vec2((local.x+local.z*.28)*5.,local.y*.16)));
  c*=.951+.098*fibre;
  if(tag==7.||tag==10.) c=pigment*vec3(1.3,1.29,1.18);
  if(tag==9.) c+=vec3(.014,.012,.018);
  if(tag==5.){
    c+=.13*pow(max(0.,dot(n,normalize(vec3(-.42,.72,.54)))),12.);
    if(pigment.b>pigment.r) c+=pigment*.52;
  }
`;
function batch(root,geo,mat,count){
  const mesh=new InstancedMesh(geo,mat,count);
  mesh.frustumCulled=false;mesh.count=0;
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);root.add(mesh);
  return mesh;
}
function seed(){
  const g=new Clay();
  g.cord([V(0,48,0),V(4,79,0),V(1,112,0)],[.65,1,.73],0xdeb261);
  g.bean(1,112,0,4,7,3,0xad7030);
  for(let i=0;i<38;i++){
    const a=i*2.4,w=29+9*Math.sin(i*71),x=Math.sin(a)*w,z=Math.cos(a)*w;
    g.cord([V(1,113,0),V(x*.42,129,z*.42),V(x,132+4*Math.cos(i),z)],[.29,.43,.62],0xfffcdc,3);
    g.bean(x,132+4*Math.cos(i),z,1.68,1.1,1.68,0xfff9da,4,3);
  }
  return g.geometry();
}
export function travellers(root,uniforms){
  const mat=paint(uniforms,head,pose,finish),batches={},meshes=[];
  const behind=paint(uniforms,head,pose,finish,{
    stencilWrite:true,stencilWriteMask:0,stencilRef:128,stencilFuncMask:128,stencilFunc:EqualStencilFunc
  });
  const dummy=new Object3D(),point=V();
  for(const name in species){
    batches[name]=[false,true,false].map((close,layer)=>{
      const geo=mushroom(name,close);
      for(const a of ['stepPose','gesture','balance'])
        geo.setAttribute(a,new InstancedBufferAttribute(new Float32Array(28*4),4).setUsage(DynamicDrawUsage));
      const b=batch(root,geo,layer===2?behind:mat,28);meshes.push(b);return b;
    });
  }
  const seeds=batch(root,seed(),paint(uniforms),20);
  function put(s,type,p,yaw,scale,a,idx){
    const near=a?.hand || p.distanceToSquared(s.eye)<.56;
    const b=batches[type][p.z<0||p.z>s.layout.depth?2:near?1:0],i=b.count++,attr=b.geometry.attributes;
    const t=s.clock,f=t+idx*1.724,mode=a?.mode;
    const waiting=a?.wait>.15,carried=mode==='palm',dangle=mode==='fall'||mode==='return'||mode==='bird';
    const kind=a?.edge.kind,slide=kind==='spiral'||kind==='bank'||kind==='chute';
    const hop=mode==='flight',glide=hop&&type==='parasol';
    const hero=idx===0&&waiting,final=a?.bye>0,lookUp=carried||final||s.bird.mode==='call';
    const sitting=slide||type==='brown'&&waiting;
    const pace=a?a.pace*TAU:f*4,run=a?(!slide && mode==='walk'?Math.min(1,a.speed/.2):dangle?1:0):0;
    const turn=lookUp||waiting && idx%3===2;
    const eyeAngle=Math.atan2(s.eye.x-p.x,s.eye.z-p.z)-yaw;
    if(turn) yaw+=Math.atan2(Math.sin(eyeAngle),Math.cos(eyeAngle))*ease(carried?a.age*4:final?(1.28-a.bye)*4:a.wait*2);
    dummy.position.copy(p);
    if(a && a.wave>0 && !final) dummy.position.y+=.029*Math.abs(Math.sin(a.wave*10));
    dummy.rotation.set(0,yaw,0);
    dummy.scale.setScalar(.001*scale);dummy.updateMatrix();b.setMatrixAt(i,dummy.matrix);
    const tilt=carried?clamp(a.hand.acc.x*.15-a.hand.n.x,-1,1):dangle?.62*Math.sin(f*7):.14*Math.sin(pace)*run;
    const lean=(a?.lean||0)+(hero?.13:0)-(slide?.18:0)-(a?.slope||0)*.31;
    const blink=.075+.925*ease(Math.abs((f%3.49)-1.5)*12);
    const waving=!a||a.wave>0||waiting && idx%4===1||carried && a.age<.85;
    const lift=carried||glide?1.1:hop||dangle?1.86+.25*Math.sin(f*14):slide?.83:0;
    attr.stepPose.setXYZW(i,dangle?f*20:pace,run,-.14*(a?.squash||0)-(a?.charging>0?.12:0),lean);
    attr.gesture.setXYZW(i,waving?2.06+.46*Math.sin(f*11):hero&&t>7?1.28:0,lift,blink,
      lookUp?-.4:hero?.25:Math.sin(f*3)*.046);
    attr.balance.setXYZW(i,f,sitting?1:0,waiting?.41*Math.sin(f*1.8):.07*Math.sin(f*2),tilt);
    if((mode==='fall'&&a.age>.21)||mode==='return'){
      const k=mode==='return'?clamp((1.6-a.age)*3,0,1):ease((a.age-.21)*4);
      dummy.rotation.set(.06*Math.sin(t*5),f,.14*Math.sin(f*4));dummy.scale.set(.001*k,.001*(.5+.5*k),.001*k);
      dummy.updateMatrix();seeds.setMatrixAt(seeds.count++,dummy.matrix);
    }
  }
  return s=>{
    for(const m of meshes) m.count=0;
    seeds.count=0;
    for(const a of s.folk){
      if(a.mode==='done'||a.p.z<-.79||s.eye.z<0&&a.p.z<0||s.eye.z>s.layout.depth&&a.p.z>s.layout.depth) continue;
      const k=ease((a.p.z+.71)*10)*(a.edge===s.track.exit?ease((1-a.u)*6):1);
      put(s,a.type,a.p,a.yaw,k*(.96+.065*Math.sin(a.seed)),a,a.id);
    }
    const l=s.layout,end=s.track.exit.start;
    if(s.clock>(s.level===0?3.9:1.1)) for(let i=0;i<3;i++){
      point.set(end.x-l.sign*(.093+i*.076),end.y+.013*Math.abs(Math.sin(s.clock*4+i)),end.z+.097);
      put(s,i===1?'ink':'red',point,Math.PI,1,null,25+i);
    }
    for(const m of meshes){
      m.visible=!!m.count;if(!m.count) continue;
      m.instanceMatrix.needsUpdate=true;
      const attr=m.geometry.attributes;
      attr.stepPose.needsUpdate=attr.gesture.needsUpdate=attr.balance.needsUpdate=true;
    }
    seeds.visible=!!seeds.count;seeds.instanceMatrix.needsUpdate=true;
  };
}
